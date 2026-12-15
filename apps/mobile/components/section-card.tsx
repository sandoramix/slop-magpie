import { View } from "react-native";
import { Text } from "@/components/ui/text";

/** A titled block of the item screen: one card, small-caps heading, optional action on the right. */
export function SectionCard({ title, right, children }: { title: string; right?: React.ReactNode; children: React.ReactNode }) {
  return (
    <View className="gap-3 rounded-xl border border-border bg-card p-4">
      <View className="min-h-6 flex-row items-center justify-between gap-2">
        <Text className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{title}</Text>
        {right}
      </View>
      {children}
    </View>
  );
}
