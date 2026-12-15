import { type ComponentRef, useRef } from "react";
import { View } from "react-native";
import { SaveStatus } from "@/components/save-status";
import { Input } from "@/components/ui/input";
import { Text } from "@/components/ui/text";
import type { ViewHandle } from "@/lib/use-scroll-into-view";
import { useAutosave } from "@/lib/use-autosave";
import { cn } from "@/lib/utils";

type Props = {
  label?: string;
  /** What the server has; empty string for none. */
  value: string;
  placeholder: string;
  /** Receives the text, or null for an empty field. */
  onSave: (next: string | null) => Promise<unknown>;
  maxLength?: number;
  /** Classes for the input (size, weight); the field grows with its text. */
  className?: string;
  /** Enter finishes the edit instead of adding a line (titles). */
  singleParagraph?: boolean;
  hint?: string | undefined;
  /** Called with the field's wrapper when it gets focus, to scroll it above the keyboard. */
  reveal?: (view: ViewHandle | null) => void;
};

const trimmed = (text: string) => text.trim();

/** A text field that wraps and grows, saves itself, and says whether it did. */
export function EditableText({ label, value, placeholder, onSave, maxLength, className, singleParagraph = false, hint, reveal }: Props) {
  const box = useRef<ComponentRef<typeof View>>(null);
  const field = useAutosave({
    saved: value,
    normalize: trimmed,
    save: (draft) => onSave(draft.trim() === "" ? null : draft),
  });

  return (
    <View ref={box} className="gap-1.5">
      {label || field.state !== "idle" ? (
        <View className="min-h-5 flex-row items-center justify-between gap-2">
          <Text className="text-sm text-muted-foreground">{label ?? ""}</Text>
          <SaveStatus state={field.state} message={field.message} onRetry={field.retry} />
        </View>
      ) : null}
      <Input
        value={field.draft}
        onChangeText={field.setDraft}
        onFocus={() => {
          reveal?.(box.current);
        }}
        onBlur={field.flush}
        placeholder={placeholder}
        multiline
        maxLength={maxLength}
        textAlignVertical="top"
        {...(singleParagraph ? { submitBehavior: "blurAndSubmit" as const } : {})}
        className={cn("h-auto min-h-12 py-3", className)}
      />
      {maxLength !== undefined && field.draft.length > maxLength * 0.8 ? (
        <Text className="text-right text-xs text-muted-foreground">
          {field.draft.length} / {maxLength}
        </Text>
      ) : null}
      {hint ? <Text className="text-xs text-muted-foreground">{hint}</Text> : null}
    </View>
  );
}
