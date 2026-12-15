import { formatFieldValue, type FieldDef } from "@magpie/shared/api";
import { useRef, useState } from "react";
import { View } from "react-native";
import { Chip } from "@/components/chip";
import { SaveStatus } from "@/components/save-status";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Text } from "@/components/ui/text";
import { dateParts, durationParts, parseDate, parseDuration, parseNumber, todayParts } from "@/lib/field-input";
import { useAutosave, useSaveStatus } from "@/lib/use-autosave";
import type { ViewHandle } from "@/lib/use-scroll-into-view";

type Props = {
  def: FieldDef;
  value: unknown;
  /** `null` clears the value. Rejects when the server refuses it. */
  onChange: (value: unknown) => Promise<unknown>;
  reveal?: (view: ViewHandle | null) => void;
};

const SEP = "|";
const HTTP_URL = /^https?:\/\/\S+$/i;

function Frame({ label, status, children }: { label: string; status: React.ReactNode; children: React.ReactNode }) {
  return (
    <View className="gap-1.5">
      <View className="min-h-5 flex-row items-center justify-between gap-2">
        <Text className="text-sm text-muted-foreground">{label}</Text>
        {status}
      </View>
      {children}
    </View>
  );
}

function Problem({ text }: { text: string | null }) {
  return text ? <Text className="text-xs text-destructive">{text}</Text> : null;
}

/** Text, URL and number: one line that saves itself, with a message instead of silence when the text is not a value. */
function TextLike({ def, value, onChange, reveal }: Props) {
  const box = useRef<ViewHandle>(null);
  const [touched, setTouched] = useState(false);
  const field = useAutosave({
    saved: formatFieldValue(def.type, value),
    normalize: (t) => t.trim(),
    validate: (draft) => {
      const text = draft.trim();
      if (def.type === "number") {
        const n = parseNumber(text);
        return n.ok ? null : n.error;
      }
      if (def.type === "url" && text !== "" && !HTTP_URL.test(text)) return "Start with http:// or https://";
      return null;
    },
    save: (draft) => {
      const text = draft.trim();
      if (def.type === "number") {
        const n = parseNumber(text);
        return onChange(n.ok ? n.value : null);
      }
      return onChange(text === "" ? null : text);
    },
  });
  return (
    <View ref={box}>
      <Frame label={def.label} status={<SaveStatus state={field.state} message={field.message} onRetry={field.retry} />}>
        <Input
          clearable
          value={field.draft}
          onChangeText={field.setDraft}
          onFocus={() => {
            reveal?.(box.current);
          }}
          onBlur={() => {
            setTouched(true);
            field.flush();
          }}
          autoCapitalize="none"
          keyboardType={def.type === "number" ? "decimal-pad" : def.type === "url" ? "url" : "default"}
        />
        <Problem text={touched ? field.error : null} />
      </Frame>
    </View>
  );
}

/** Year, month and day in three boxes, with a Today shortcut; saves once it is a real date. */
function DateField({ def, value, onChange, reveal }: Props) {
  const box = useRef<ViewHandle>(null);
  const [touched, setTouched] = useState(false);
  const parts = dateParts(value);
  const join = (p: { year: string; month: string; day: string }) => [p.year, p.month, p.day].join(SEP);
  const split = (draft: string) => {
    const [year = "", month = "", day = ""] = draft.split(SEP);
    return { year, month, day };
  };
  const field = useAutosave({
    saved: join(parts),
    normalize: (t) => t.replaceAll(" ", ""),
    validate: (draft) => {
      const p = split(draft);
      const r = parseDate(p.year, p.month, p.day);
      return r.ok ? null : r.error;
    },
    save: (draft) => {
      const p = split(draft);
      const r = parseDate(p.year, p.month, p.day);
      return onChange(r.ok ? r.value : null);
    },
  });
  const current = split(field.draft);
  const set = (key: "year" | "month" | "day", text: string) => {
    field.setDraft(join({ ...current, [key]: text.replace(/\D/g, "") }));
  };
  const empty = current.year === "" && current.month === "" && current.day === "";
  return (
    <View ref={box}>
      <Frame label={def.label} status={<SaveStatus state={field.state} message={field.message} onRetry={field.retry} />}>
        <View className="flex-row items-center gap-2">
          <Input
            containerClassName="flex-[1.6] w-auto"
            value={current.year}
            onChangeText={(t) => {
              set("year", t);
            }}
            placeholder="Year"
            keyboardType="number-pad"
            maxLength={4}
            onFocus={() => {
              reveal?.(box.current);
            }}
            onBlur={() => {
              setTouched(true);
              field.flush();
            }}
          />
          <Input
            containerClassName="flex-1 w-auto"
            value={current.month}
            onChangeText={(t) => {
              set("month", t);
            }}
            placeholder="Month"
            keyboardType="number-pad"
            maxLength={2}
            onBlur={() => {
              setTouched(true);
              field.flush();
            }}
          />
          <Input
            containerClassName="flex-1 w-auto"
            value={current.day}
            onChangeText={(t) => {
              set("day", t);
            }}
            placeholder="Day"
            keyboardType="number-pad"
            maxLength={2}
            onBlur={() => {
              setTouched(true);
              field.flush();
            }}
          />
        </View>
        <View className="flex-row gap-2">
          <Button
            size="sm"
            variant="outline"
            onPress={() => {
              field.setDraft(join(todayParts()));
              field.flush();
            }}
          >
            <Text>Today</Text>
          </Button>
          {!empty ? (
            <Button
              size="sm"
              variant="ghost"
              onPress={() => {
                field.setDraft(join({ year: "", month: "", day: "" }));
                field.flush();
              }}
            >
              <Text>Clear</Text>
            </Button>
          ) : null}
        </View>
        <Problem text={touched ? field.error : null} />
      </Frame>
    </View>
  );
}

/** Hours and minutes in two boxes; stored as seconds. */
function DurationField({ def, value, onChange, reveal }: Props) {
  const box = useRef<ViewHandle>(null);
  const [touched, setTouched] = useState(false);
  const parts = durationParts(value);
  const join = (p: { hours: string; minutes: string }) => [p.hours, p.minutes].join(SEP);
  const split = (draft: string) => {
    const [hours = "", minutes = ""] = draft.split(SEP);
    return { hours, minutes };
  };
  const field = useAutosave({
    saved: join(parts),
    validate: (draft) => {
      const p = split(draft);
      const r = parseDuration(p.hours, p.minutes);
      return r.ok ? null : r.error;
    },
    save: (draft) => {
      const p = split(draft);
      const r = parseDuration(p.hours, p.minutes);
      return onChange(r.ok ? r.value : null);
    },
  });
  const current = split(field.draft);
  const set = (key: "hours" | "minutes", text: string) => {
    field.setDraft(join({ ...current, [key]: text.replace(/\D/g, "") }));
  };
  return (
    <View ref={box}>
      <Frame label={def.label} status={<SaveStatus state={field.state} message={field.message} onRetry={field.retry} />}>
        <View className="flex-row items-center gap-2">
          <Input
            containerClassName="flex-1 w-auto"
            value={current.hours}
            onChangeText={(t) => {
              set("hours", t);
            }}
            placeholder="Hours"
            keyboardType="number-pad"
            maxLength={3}
            onFocus={() => {
              reveal?.(box.current);
            }}
            onBlur={() => {
              setTouched(true);
              field.flush();
            }}
          />
          <Input
            containerClassName="flex-1 w-auto"
            value={current.minutes}
            onChangeText={(t) => {
              set("minutes", t);
            }}
            placeholder="Minutes"
            keyboardType="number-pad"
            maxLength={2}
            onBlur={() => {
              setTouched(true);
              field.flush();
            }}
          />
        </View>
        <Problem text={touched ? field.error : null} />
      </Frame>
    </View>
  );
}

/** Yes/No and option chips: each tap saves at once and says so. */
function ChoiceField({ def, value, onChange }: Props) {
  const status = useSaveStatus();
  const options = def.options ?? [];
  const commit = (next: unknown) => {
    void status.run(() => onChange(next));
  };
  const current = Array.isArray(value) ? (value as unknown[]).map(String) : [];
  return (
    <Frame label={def.label} status={<SaveStatus state={status.state} message={status.message} />}>
      <View className="flex-row flex-wrap gap-2">
        {def.type === "boolean" ? (
          <>
            <Chip label="Yes" active={value === true} onPress={() => { commit(value === true ? null : true); }} />
            <Chip label="No" active={value === false} onPress={() => { commit(value === false ? null : false); }} />
          </>
        ) : def.type === "select" ? (
          options.map((o) => <Chip key={o} label={o} active={value === o} onPress={() => { commit(value === o ? null : o); }} />)
        ) : (
          options.map((o) => {
            const on = current.includes(o);
            return (
              <Chip
                key={o}
                label={o}
                active={on}
                onPress={() => {
                  const next = on ? current.filter((v) => v !== o) : [...current, o];
                  commit(next.length > 0 ? next : null);
                }}
              />
            );
          })
        )}
      </View>
    </Frame>
  );
}

/** One custom field, by type. Text-like and date fields save themselves; choices save on tap. */
export function FieldEditor(props: Props) {
  switch (props.def.type) {
    case "date":
      return <DateField {...props} />;
    case "duration":
      return <DurationField {...props} />;
    case "boolean":
    case "select":
    case "multiselect":
      return <ChoiceField {...props} />;
    default:
      return <TextLike {...props} />;
  }
}
