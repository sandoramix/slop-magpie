import { HardDrive, TriangleAlert } from "lucide-react-native";
import { View } from "react-native";
import { ProgressBar } from "@/components/progress-bar";
import { storageFraction } from "@/components/storage-meter";
import { Icon } from "@/components/ui/icon";
import { Text } from "@/components/ui/text";
import { formatBytes } from "@/lib/media";
import { useMe } from "@/lib/queries";
import { cn } from "@/lib/utils";

/** How full the library is and what happens at the limit, on top of Settings where it can't be missed. */
export function StorageCard() {
  const me = useMe();
  const storage = me.data?.storage;
  // servers from before storage limits send nothing: no card instead of an empty one
  if (!storage) return null;

  const fraction = storageFraction(storage);
  const limit = storage.limitBytes;
  const full = fraction !== null && fraction >= 1;
  const nearly = fraction !== null && fraction >= 0.9 && !full;
  const free = limit === null ? null : Math.max(0, limit - storage.usedBytes);

  return (
    <View className="gap-3 rounded-xl border border-border bg-card p-4">
      <View className="flex-row items-center gap-2">
        <Icon as={HardDrive} size={18} className="text-muted-foreground" />
        <Text className="flex-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Storage</Text>
        {fraction !== null ? (
          <Text className={cn("text-sm font-semibold", full || nearly ? "text-destructive" : "text-foreground")}>{Math.min(100, Math.round(fraction * 100))}% used</Text>
        ) : (
          <Text className="text-sm text-muted-foreground">No limit</Text>
        )}
      </View>

      <View className="flex-row items-baseline gap-1.5">
        <Text className="text-3xl font-bold">{formatBytes(storage.usedBytes)}</Text>
        <Text className="text-base text-muted-foreground">{limit === null ? "used" : `of ${formatBytes(limit)}`}</Text>
      </View>

      {fraction !== null ? (
        <ProgressBar fraction={fraction} trackClassName="bg-muted" fillClassName={fraction >= 0.9 ? "bg-destructive" : "bg-primary"} />
      ) : null}

      <View className="flex-row">
        <View className="flex-1">
          <Text className="text-xs text-muted-foreground">Used</Text>
          <Text className="font-medium">{formatBytes(storage.usedBytes)}</Text>
        </View>
        <View className="flex-1">
          <Text className="text-xs text-muted-foreground">Free</Text>
          <Text className="font-medium">{free === null ? "Unlimited" : formatBytes(free)}</Text>
        </View>
        <View className="flex-1">
          <Text className="text-xs text-muted-foreground">Limit</Text>
          <Text className="font-medium">{limit === null ? "None" : formatBytes(limit)}</Text>
        </View>
      </View>

      {full || nearly ? (
        <View className="flex-row items-start gap-2 rounded-lg bg-destructive/10 p-3">
          <Icon as={TriangleAlert} size={16} className="mt-0.5 text-destructive" />
          <Text className="flex-1 text-sm text-destructive">
            {full
              ? "Storage is full. New saves are refused until you delete items or an admin raises the limit."
              : "Almost full. Delete items you don't need, or ask an admin to raise the limit."}
          </Text>
        </View>
      ) : null}
      <Text className="text-xs text-muted-foreground">Counts the original photos and videos you saved. Thumbnails are not counted.</Text>
    </View>
  );
}
