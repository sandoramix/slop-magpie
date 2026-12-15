import { buildFolderTree, flattenFolderTree, type ItemDetail } from "@magpie/shared/api";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { CircleSlash, ExternalLink, Heart, RefreshCw, Star, Trash2 } from "lucide-react-native";
import { useMemo, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, View } from "react-native";
import { alert } from "@/lib/alert";
import { Chip } from "@/components/chip";
import { EditableText } from "@/components/editable-text";
import { FieldEditor } from "@/components/field-editor";
import { OptionPicker } from "@/components/option-picker";
import { Image, SafeAreaView } from "@/components/styled";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Text } from "@/components/ui/text";
import { MediaCarousel } from "@/components/media-carousel";
import { SectionCard } from "@/components/section-card";
import { SharedCommentCard } from "@/components/shared-comment-card";
import { SharePanel } from "@/components/share-panel";
import { useSaverCount } from "@/lib/social-queries";
import { useScrollIntoView } from "@/lib/use-scroll-into-view";
import { WORKFLOW_META, WORKFLOW_ORDER } from "@/lib/workflow";
import {
  useCreateFolder,
  useCreateTag,
  useDeleteItem,
  useFields,
  useFolders,
  useItem,
  useRefetchItem,
  useSetItemFolders,
  useSetItemTags,
  useSuggestionsAction,
  useTags,
  useUpdateItem,
} from "@/lib/queries";

function Media({ item }: { item: ItemDetail }) {
  if (item.fetchStatus === "pending" || item.fetchStatus === "fetching") {
    return (
      <View className="aspect-video items-center justify-center gap-2 bg-muted">
        <ActivityIndicator />
        <Text className="text-sm text-muted-foreground">Downloading…</Text>
      </View>
    );
  }
  if (item.media.length === 0) {
    return item.thumbUrl ? (
      <Image source={{ uri: item.thumbUrl }} className="aspect-video w-full bg-muted" contentFit="cover" />
    ) : null;
  }
  return <MediaCarousel media={item.media} fallbackRatio={item.aspectRatio} />;
}

export default function ItemScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const query = useItem(id);
  const item = query.data;

  if (!item) {
    return (
      <View className="flex-1 items-center justify-center bg-background p-8">
        {query.isError ? (
          <>
            <Text className="mb-3 text-center text-muted-foreground">{query.error.message}</Text>
            <Button
              variant="outline"
              onPress={() => {
                void query.refetch();
              }}
            >
              <Text>Retry</Text>
            </Button>
          </>
        ) : (
          <ActivityIndicator />
        )}
      </View>
    );
  }
  return <Detail item={item} onDeleted={() => { router.back(); }} />;
}

function Detail({ item, onDeleted }: { item: ItemDetail; onDeleted: () => void }) {
  const update = useUpdateItem(item.id);
  const setFolders = useSetItemFolders(item.id);
  const setTags = useSetItemTags(item.id);
  const accept = useSuggestionsAction(item.id, "accept");
  const dismiss = useSuggestionsAction(item.id, "dismiss");
  const refetch = useRefetchItem(item.id);
  const remove = useDeleteItem();
  const folders = useFolders();
  const tags = useTags();
  const fields = useFields();
  const createFolder = useCreateFolder();
  const createTag = useCreateTag();
  const [picking, setPicking] = useState<"folders" | "tags" | null>(null);
  const { scrollRef, onScroll, reveal } = useScrollIntoView();

  const folderOptions = useMemo(
    () => flattenFolderTree(buildFolderTree(folders.data ?? [])).map((f) => ({ id: f.id, label: f.name, depth: f.depth })),
    [folders.data],
  );
  const tagOptions = useMemo(() => (tags.data ?? []).map((t) => ({ id: t.id, label: t.name })), [tags.data]);

  const fail = (e: Error) => {
    alert("Failed", e.message);
  };
  // text edits report their own "Saved / Couldn't save · Retry"; taps (favorite, rating, workflow) alert on failure
  const save = (body: Parameters<typeof update.mutateAsync>[0]) => update.mutateAsync(body);
  const patch = (body: Parameters<typeof update.mutate>[0]) => {
    update.mutate(body, { onError: fail });
  };

  const savers = useSaverCount(item.id, item.visibility === "public");
  const confirmDelete = () => {
    const n = savers.data ?? 0;
    alert(
      "Delete this item?",
      n > 0
        ? `It is shared and ${n} ${n === 1 ? "person has" : "people have"} saved it. It disappears for them too and they are told. The item and its downloaded files are removed.`
        : "The item and its downloaded files are removed.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => {
            remove.mutate(item.id, { onSuccess: onDeleted, onError: fail });
          },
        },
      ],
    );
  };

  const hasSuggestions = item.suggestions.folders.length + item.suggestions.tags.length > 0;
  const saved = new Date(item.savedAt).toLocaleDateString();
  const posted = item.postedAt ? new Date(item.postedAt).toLocaleDateString() : null;
  const who = item.authorName && item.authorHandle ? `${item.authorName} (@${item.authorHandle})` : item.authorHandle ? `@${item.authorHandle}` : item.authorName;

  return (
    <SafeAreaView edges={["bottom"]} className="flex-1 bg-background">
      <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView
          ref={scrollRef}
          onScroll={onScroll}
          scrollEventThrottle={16}
          className="flex-1"
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "on-drag"}
        >
          <Stack.Screen options={{ title: item.authorHandle ? `@${item.authorHandle}` : item.source }} />
          <Media item={item} />

          <View className="gap-4 p-4 pb-16">
            {item.fetchStatus === "failed" && item.availability !== "gone" && (
              <View className="gap-2 rounded-xl border border-destructive p-4">
                <Text className="font-medium text-destructive">Download failed</Text>
                {item.fetchError ? <Text className="text-sm text-muted-foreground">{item.fetchError}</Text> : null}
                <Button
                  variant="outline"
                  disabled={refetch.isPending}
                  onPress={() => {
                    refetch.mutate(undefined, { onError: fail });
                  }}
                >
                  <Icon as={RefreshCw} />
                  <Text>Try again</Text>
                </Button>
              </View>
            )}
            {item.availability === "gone" && (
              <View className="flex-row items-start gap-3 rounded-xl border border-border bg-muted p-4">
                <Icon as={CircleSlash} size={20} className="mt-0.5 text-muted-foreground" />
                <View className="flex-1 gap-1">
                  <Text className="font-medium">No longer available</Text>
                  <Text className="text-sm text-muted-foreground">
                    {item.media.length > 0
                      ? "The original post was removed. Your archived copy is kept."
                      : (item.fetchError ?? "The original post was removed, and nothing was downloaded before that.")}
                  </Text>
                </View>
              </View>
            )}

            <View className="gap-2">
              <EditableText
                value={item.title ?? ""}
                placeholder="Add a title"
                maxLength={500}
                singleParagraph
                className="text-xl font-semibold"
                reveal={reveal}
                onSave={(next) => save({ title: next })}
              />
              <Text className="text-sm text-muted-foreground">
                {[who, item.source, posted ? `posted ${posted}` : null, `saved ${saved}`].filter(Boolean).join(" · ")}
              </Text>
              <View className="flex-row gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="flex-1"
                  onPress={() => {
                    patch({ favorite: !item.favorite });
                  }}
                >
                  <Icon as={Heart} size={18} className={item.favorite ? "fill-primary text-primary" : ""} />
                  <Text>{item.favorite ? "Favorite" : "Add to favorites"}</Text>
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="flex-1"
                  onPress={() => {
                    void Linking.openURL(item.sourceUrl);
                  }}
                >
                  <Icon as={ExternalLink} size={18} />
                  <Text>Open original</Text>
                </Button>
              </View>
              <View className="flex-row items-center gap-3">
                <View className="flex-row gap-1">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Pressable
                      key={n}
                      hitSlop={6}
                      accessibilityRole="button"
                      accessibilityLabel={`Rate ${String(n)} of 5`}
                      onPress={() => {
                        patch({ rating: item.rating === n ? null : n });
                      }}
                    >
                      <Icon as={Star} size={26} className={(item.rating ?? 0) >= n ? "fill-primary text-primary" : "text-muted-foreground"} />
                    </Pressable>
                  ))}
                </View>
                <Text className="text-xs text-muted-foreground">{item.rating ? "Tap your rating again to clear it" : "Rate it"}</Text>
              </View>
            </View>

            <SectionCard title="About">
              <EditableText
                label="Caption"
                value={item.caption ?? ""}
                placeholder="No caption. Tap to write one"
                maxLength={10_000}
                reveal={reveal}
                hint={item.captionEdited ? "Edited by you. Downloading the post again keeps your text." : undefined}
                onSave={(next) => save({ caption: next })}
              />
              {item.sharedComment ? <SharedCommentCard comment={item.sharedComment} /> : null}
              <EditableText
                label="Notes"
                value={item.notes ?? ""}
                placeholder="Your notes. Only you can see them"
                maxLength={10_000}
                className="min-h-28"
                reveal={reveal}
                onSave={(next) => save({ notes: next })}
              />
            </SectionCard>

            <SectionCard title="Organize">
              <View className="gap-2">
                <Text className="text-sm text-muted-foreground">What is it for?</Text>
                <View className="flex-row flex-wrap gap-2">
                  {WORKFLOW_ORDER.map((w) => (
                    <Chip
                      key={w}
                      label={WORKFLOW_META[w].label}
                      active={item.workflow === w}
                      onPress={() => {
                        patch({ workflow: w });
                      }}
                    />
                  ))}
                </View>
                <Text className="text-xs text-muted-foreground">{WORKFLOW_META[item.workflow].hint}</Text>
              </View>

              {hasSuggestions && (
                <View className="gap-2 rounded-lg bg-muted p-3">
                  <Text className="text-sm font-medium">Suggestions</Text>
                  <View className="flex-row flex-wrap gap-2">
                    {item.suggestions.folders.map((s) => (
                      <Chip
                        key={s.id}
                        label={`📁 ${s.name} ${Math.round(s.confidence * 100)}%`}
                        onPress={() => {
                          accept.mutate({ folderIds: [s.id], tagIds: [] }, { onError: fail });
                        }}
                      />
                    ))}
                    {item.suggestions.tags.map((s) => (
                      <Chip
                        key={s.id}
                        label={`# ${s.name} ${Math.round(s.confidence * 100)}%`}
                        onPress={() => {
                          accept.mutate({ folderIds: [], tagIds: [s.id] }, { onError: fail });
                        }}
                      />
                    ))}
                  </View>
                  <View className="flex-row gap-2">
                    <Button
                      size="sm"
                      onPress={() => {
                        accept.mutate({}, { onError: fail });
                      }}
                    >
                      <Text>Accept all</Text>
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onPress={() => {
                        dismiss.mutate({}, { onError: fail });
                      }}
                    >
                      <Text>Dismiss all</Text>
                    </Button>
                  </View>
                  <Text className="text-xs text-muted-foreground">Tap a suggestion to accept it.</Text>
                </View>
              )}

              <View className="gap-2">
                <View className="flex-row items-center justify-between">
                  <Text className="text-sm text-muted-foreground">Folders</Text>
                  <Pressable
                    hitSlop={8}
                    onPress={() => {
                      setPicking("folders");
                    }}
                  >
                    <Text className="text-sm text-primary">{item.folders.length > 0 ? "Edit" : "Add"}</Text>
                  </Pressable>
                </View>
                {item.folders.length > 0 ? (
                  <View className="flex-row flex-wrap gap-2">
                    {item.folders.map((f) => (
                      <Chip
                        key={f.id}
                        label={f.assignedBy === "auto" ? `${f.name} (auto)` : f.name}
                        active
                        onPress={() => {
                          setPicking("folders");
                        }}
                      />
                    ))}
                  </View>
                ) : (
                  <Text className="text-sm text-muted-foreground">Not in a folder yet.</Text>
                )}
              </View>

              <View className="gap-2">
                <View className="flex-row items-center justify-between">
                  <Text className="text-sm text-muted-foreground">Tags</Text>
                  <Pressable
                    hitSlop={8}
                    onPress={() => {
                      setPicking("tags");
                    }}
                  >
                    <Text className="text-sm text-primary">{item.tags.length > 0 ? "Edit" : "Add"}</Text>
                  </Pressable>
                </View>
                {item.tags.length > 0 ? (
                  <View className="flex-row flex-wrap gap-2">
                    {item.tags.map((t) => (
                      <Chip
                        key={t.id}
                        label={`#${t.name}`}
                        active
                        onPress={() => {
                          setPicking("tags");
                        }}
                      />
                    ))}
                  </View>
                ) : (
                  <Text className="text-sm text-muted-foreground">No tags yet.</Text>
                )}
              </View>
            </SectionCard>

            <SectionCard title="Sharing">
              <SharePanel item={item} />
            </SectionCard>

            {(fields.data?.length ?? 0) > 0 && (
              <SectionCard title="Details">
                <View className="gap-4">
                  {fields.data?.map((def) => (
                    <FieldEditor
                      key={def.id}
                      def={def}
                      value={item.custom[def.key]}
                      reveal={reveal}
                      onChange={(value) => save({ custom: { [def.key]: value } })}
                    />
                  ))}
                </View>
              </SectionCard>
            )}

            {item.keywords.length > 0 && (
              <SectionCard title="Keywords">
                <Text className="text-sm text-muted-foreground">{item.keywords.map((k) => k.keyword).join(" · ")}</Text>
              </SectionCard>
            )}

            <View className="mt-2 flex-row gap-2">
              <Button
                variant="outline"
                className="flex-1"
                disabled={refetch.isPending}
                onPress={() => {
                  refetch.mutate(undefined, { onError: fail });
                }}
              >
                <Icon as={RefreshCw} />
                <Text>Download again</Text>
              </Button>
              <Button variant="outline" className="flex-1" onPress={confirmDelete}>
                <Icon as={Trash2} className="text-destructive" />
                <Text className="text-destructive">Delete</Text>
              </Button>
            </View>
          </View>

          {picking === "folders" && (
            <OptionPicker
              visible
              multiple
              title="Folders"
              options={folderOptions}
              selected={item.folders.map((f) => f.id)}
              onCreate={async (name) => (await createFolder.mutateAsync({ name })).id}
              onClose={() => {
                setPicking(null);
              }}
              onDone={(ids) => {
                setPicking(null);
                setFolders.mutate(ids, { onError: fail });
              }}
            />
          )}
          {picking === "tags" && (
            <OptionPicker
              visible
              multiple
              title="Tags"
              options={tagOptions}
              selected={item.tags.map((t) => t.id)}
              onCreate={async (name) => {
                const { id } = await createTag.mutateAsync({ name });
                // a tag made from an item belongs on it right away, without waiting for "Done"
                await setTags.mutateAsync([...item.tags.map((t) => t.id), id]);
                return id;
              }}
              onClose={() => {
                setPicking(null);
              }}
              onDone={(ids) => {
                setPicking(null);
                setTags.mutate(ids, { onError: fail });
              }}
            />
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
