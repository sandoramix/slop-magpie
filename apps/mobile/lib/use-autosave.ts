import { useCallback, useEffect, useRef, useState } from "react";

export type SaveState = "idle" | "saving" | "saved" | "error";

/** Where a save is, for the "Saving… / Saved / Couldn't save" line; "Saved" fades back to idle by itself. */
export function useSaveStatus() {
  const [state, setState] = useState<SaveState>("idle");
  const [message, setMessage] = useState<string | null>(null);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    if (state !== "saved") return;
    const timer = setTimeout(() => {
      setState("idle");
    }, 2000);
    return () => {
      clearTimeout(timer);
    };
  }, [state]);

  const run = useCallback(async (fn: () => Promise<unknown>): Promise<boolean> => {
    setState("saving");
    setMessage(null);
    try {
      await fn();
      if (mounted.current) setState("saved");
      return true;
    } catch (e) {
      if (mounted.current) {
        setState("error");
        setMessage(e instanceof Error ? e.message : "Something went wrong");
      }
      return false;
    }
  }, []);

  const reset = useCallback(() => {
    setState("idle");
    setMessage(null);
  }, []);

  return { state, message, run, reset };
}

type Options = {
  /** The value the server has, as the field shows it. */
  saved: string;
  save: (draft: string) => Promise<unknown>;
  /** A message while the draft is not a value yet; nothing is saved until it returns null. */
  validate?: (draft: string) => string | null;
  /** Drafts that normalize the same count as unchanged (trailing spaces, empty vs blank). */
  normalize?: (text: string) => string;
  /** Quiet time after the last keystroke before saving. */
  delay?: number;
};

const same = (text: string) => text;

/**
 * A text field that saves itself: after a pause in typing, when the field loses focus (`flush`) and when the screen is left
 * with unsaved text. The server's value only replaces the draft when the draft has no changes of its own.
 */
export function useAutosave({ saved, save, validate, normalize = same, delay = 900 }: Options) {
  const [draft, setDraftState] = useState(saved);
  const status = useSaveStatus();
  const { run: track, reset } = status;
  const draftRef = useRef(saved);
  const committed = useRef(saved);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const busy = useRef(false);
  const again = useRef(false);
  const latest = useRef({ save, validate, normalize });
  const runRef = useRef<() => Promise<void>>(() => Promise.resolve());

  useEffect(() => {
    latest.current = { save, validate, normalize };
  });

  useEffect(() => {
    runRef.current = async () => {
      if (busy.current) {
        again.current = true;
        return;
      }
      const { save: doSave, validate: check, normalize: norm } = latest.current;
      const value = draftRef.current;
      if (norm(value) === norm(committed.current) || check?.(value)) return;
      busy.current = true;
      const ok = await track(() => doSave(value));
      if (ok) committed.current = value;
      busy.current = false;
      if (again.current) {
        again.current = false;
        void runRef.current();
      }
    };
  }, [track]);

  // the server changed the value under us (another device, a refetch): take it unless there is unsaved text
  useEffect(() => {
    const norm = latest.current.normalize;
    const dirty = norm(draftRef.current) !== norm(committed.current);
    committed.current = saved;
    if (!dirty && norm(draftRef.current) !== norm(saved)) {
      draftRef.current = saved;
      setDraftState(saved);
    }
  }, [saved]);

  // leaving the screen with text that was not saved yet: send it now
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
      const { save: doSave, validate: check, normalize: norm } = latest.current;
      const value = draftRef.current;
      if (norm(value) !== norm(committed.current) && !check?.(value)) void doSave(value).catch(() => undefined);
    },
    [],
  );

  const setDraft = useCallback(
    (next: string) => {
      draftRef.current = next;
      setDraftState(next);
      reset();
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        void runRef.current();
      }, delay);
    },
    [delay, reset],
  );

  const flush = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    void runRef.current();
  }, []);

  return { draft, setDraft, flush, retry: flush, state: status.state, message: status.message, error: validate?.(draft) ?? null };
}
