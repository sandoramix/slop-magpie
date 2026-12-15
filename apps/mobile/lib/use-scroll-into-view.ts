import { type ComponentRef, useEffect, useRef } from "react";
import { Dimensions, Keyboard, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollView, type View } from "react-native";

export type ViewHandle = ComponentRef<typeof View>;

const MARGIN = 24;

/** Scrolls a focused field above the keyboard: `reveal(view)` on focus, `onScroll` and `scrollRef` on the ScrollView. */
export function useScrollIntoView() {
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const offset = useRef(0);
  const keyboard = useRef(0);

  useEffect(() => {
    const show = Keyboard.addListener("keyboardDidShow", (e) => {
      keyboard.current = e.endCoordinates.height;
    });
    const hide = Keyboard.addListener("keyboardDidHide", () => {
      keyboard.current = 0;
    });
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    offset.current = e.nativeEvent.contentOffset.y;
  };

  // the keyboard animates in; measure after it has
  const reveal = (view: ViewHandle | null) => {
    if (!view) return;
    setTimeout(() => {
      view.measureInWindow((_x, y, _w, height) => {
        const bottom = Dimensions.get("window").height - keyboard.current - MARGIN;
        if (y + height > bottom) scrollRef.current?.scrollTo({ y: offset.current + (y + height - bottom), animated: true });
        else if (y < 80) scrollRef.current?.scrollTo({ y: Math.max(0, offset.current - (80 - y)), animated: true });
      });
    }, 300);
  };

  return { scrollRef, onScroll, reveal };
}
