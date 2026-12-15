import { Check } from "lucide-react-native";
import { ActivityIndicator, Pressable, View } from "react-native";
import { Icon } from "@/components/ui/icon";
import { Text } from "@/components/ui/text";
import type { SaveState } from "@/lib/use-autosave";

/** "Saving… / Saved / Couldn't save · Retry": the answer to "did my edit go through?". Nothing while idle. */
export function SaveStatus({ state, message, onRetry }: { state: SaveState; message?: string | null; onRetry?: () => void }) {
  if (state === "idle") return null;
  if (state === "saving") {
    return (
      <View className="flex-row items-center gap-1.5" accessibilityLiveRegion="polite">
        <ActivityIndicator size="small" />
        <Text className="text-xs text-muted-foreground">Saving…</Text>
      </View>
    );
  }
  if (state === "saved") {
    return (
      <View className="flex-row items-center gap-1" accessibilityLiveRegion="polite">
        <Icon as={Check} size={14} className="text-primary" />
        <Text className="text-xs text-primary">Saved</Text>
      </View>
    );
  }
  return (
    <Pressable onPress={onRetry} disabled={!onRetry} hitSlop={8} accessibilityRole="button" accessibilityLiveRegion="polite">
      <Text className="text-xs text-destructive" numberOfLines={2}>
        Couldn't save{message ? `: ${message}` : ""}{onRetry ? " · Retry" : ""}
      </Text>
    </Pressable>
  );
}
