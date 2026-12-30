import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, Text, View, useWindowDimensions } from 'react-native';
import { GestureDetector, GestureHandlerRootView, usePanGesture } from 'react-native-gesture-handler';
import Reanimated, { Easing, Extrapolation, interpolate, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// Design tokens from the nomnom design canvas.
export const C = {
  paper: '#f4f4f2', card: '#ffffff', ink: '#111110', muted: '#6b6b66', line: '#e4e4e0', faint: '#b8b8b2',
  orange: '#ff5b1f', onOrange: '#2b0d00', white: '#ffffff',
};
// Custom fonts carry their weight in the family name (fontWeight breaks them on Android).
export const F = { light: 'Geist_300Light', regular: 'Geist_400Regular', medium: 'Geist_500Medium', mono: 'GeistMono_400Regular' };

export const T = {
  label: { fontFamily: F.regular, fontSize: 13, color: C.muted },
  body: { fontFamily: F.regular, fontSize: 17, color: C.ink },
  h2: { fontFamily: F.medium, fontSize: 17, color: C.ink },
  mono: { fontFamily: F.mono, fontSize: 13, color: C.muted },
};

export const Card = ({ style, children }) =>
  <View style={[{ backgroundColor: C.card, borderRadius: 28, padding: 20, gap: 16 }, style]}>{children}</View>;

const SPRING = { damping: 20, stiffness: 240, mass: 0.8 };

// Segmented control with a black pill that slides to the picked option.
// Animated on the UI thread, so it stays smooth even while the JS thread is busy (scoring suspects).
// Follows the phone's Reduce Motion setting (reanimated's default).
export function Seg({ options, value, onChange }) {
  const [boxes, setBoxes] = useState({});
  const x = useSharedValue(0);
  const w = useSharedValue(0);
  const placed = useSharedValue(0);
  const box = boxes[value];

  useEffect(() => {
    if (!box) return;
    if (!placed.get()) { x.set(box.x); w.set(box.width); placed.set(1); return; } // first layout: no slide
    x.set(withSpring(box.x, SPRING));
    w.set(withSpring(box.width, SPRING));
  }, [box, x, w, placed]);

  const pill = useAnimatedStyle(() => ({ left: x.get(), width: w.get(), opacity: placed.get() }));

  return (
    <View style={{ flexDirection: 'row', padding: 4, borderRadius: 999, backgroundColor: C.paper, gap: 4, alignSelf: 'flex-start' }}>
      <Reanimated.View style={[{ position: 'absolute', top: 4, bottom: 4, borderRadius: 999, backgroundColor: C.ink }, pill]} />
      {options.map(([k, label]) => (
        <Pressable key={k} onPress={() => onChange(k)} accessibilityRole="button" accessibilityState={{ selected: value === k }}
          onLayout={e => { const { x: bx, width } = e.nativeEvent.layout; setBoxes(b => ({ ...b, [k]: { x: bx, width } })); }}
          style={{ height: 36, paddingHorizontal: 16, borderRadius: 999, justifyContent: 'center' }}>
          <Text style={{ fontFamily: F.regular, fontSize: 14, color: value === k ? C.white : C.muted }}>{label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

// kind: 'on' (ink), 'off' (outline), 'orange', 'soft' (paper fill), 'dashed'
export function Chip({ label, kind = 'off', onPress, onLongPress, a11y, selected = kind === 'on' }) {
  const s = {
    on: [C.ink, C.ink, C.white], off: [C.card, C.line, C.muted], orange: [C.orange, C.orange, C.onOrange],
    soft: [C.paper, C.paper, C.ink], dashed: ['transparent', '#c9c9c3', C.muted],
  }[kind];
  return (
    <Pressable onPress={onPress} onLongPress={onLongPress} accessibilityRole="button" accessibilityLabel={a11y}
      accessibilityState={{ selected }}
      style={{ height: 40, paddingHorizontal: 16, borderRadius: 999, justifyContent: 'center', backgroundColor: s[0], borderWidth: 1, borderColor: s[1], borderStyle: kind === 'dashed' ? 'dashed' : 'solid' }}>
      <Text style={{ fontFamily: F.regular, fontSize: 15, color: s[2] }}>{label}</Text>
    </Pressable>
  );
}

export const Chips = ({ children }) => <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{children}</View>;

// Saves take a few ms locally; keep the spinner up long enough to read as "saving", not a flicker.
export const atLeast = (work, ms = 350) => Promise.all([work, new Promise(r => setTimeout(r, ms))]).then(([v]) => v);

// loading: spinner in place of the title, taps ignored (no double saves).
export function Button({ title, onPress, disabled, ghost, orange, loading }) {
  const bg = ghost ? 'transparent' : orange ? C.orange : C.ink;
  const fg = ghost ? C.muted : orange ? C.onOrange : C.white;
  return (
    <Pressable onPress={onPress} disabled={disabled || loading} accessibilityRole="button" accessibilityLabel={title}
      accessibilityState={{ disabled: !!(disabled || loading), busy: !!loading }}
      style={{ height: ghost ? 48 : 56, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: bg, opacity: disabled ? 0.35 : 1 }}>
      {loading ? <ActivityIndicator color={fg} /> :
        <Text style={{ fontFamily: ghost ? F.regular : F.medium, fontSize: ghost ? 15 : 16, color: fg }}>{title}</Text>}
    </Pressable>
  );
}

export const fmtTime = t => new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
export const fmtDay = t => {
  const d = new Date(t), today = new Date(), y = new Date(Date.now() - 864e5);
  if (d.toDateString() === today.toDateString()) return 'today';
  if (d.toDateString() === y.toDateString()) return 'yesterday';
  return d.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' }).toLowerCase();
};

// Bottom sheet: slides up from the bottom; drag it down (or tap the backdrop / press back) to close.
// The drag runs on the UI thread (gesture-handler + reanimated), so it tracks the finger without lag,
// cancels any button it started on, and loses to sideways scrolls (calendar hour/minute rows).
// children may be a function: (dismiss) => ..., where dismiss(after) slides the sheet away, then calls after.
// Animations follow the phone's Reduce Motion setting (reanimated's default).
// locked: ignore drag/backdrop/back while something important runs (an import).
export function Sheet({ onClose, closeLabel = 'close', bleed, locked, children }) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const y = useSharedValue(height);
  const closing = useSharedValue(false);

  useEffect(() => { y.set(withSpring(0, SPRING)); }, [y]);

  const dismiss = useCallback(after => {
    if (closing.get() || locked) return;
    closing.set(true);
    const done = typeof after === 'function' ? after : onClose;
    y.set(withTiming(height, { duration: 220, easing: Easing.in(Easing.cubic) }, finished => { if (finished) scheduleOnRN(done); }));
  }, [y, closing, height, onClose, locked]);

  const pan = usePanGesture({
    enabled: !locked,
    activeOffsetY: 10, // only a downward pull starts it
    failOffsetX: [-20, 20], // sideways wins (horizontal scrolls inside)
    onUpdate: e => { 'worklet'; y.set(Math.max(0, e.translationY)); },
    onDeactivate: e => {
      'worklet';
      if (e.translationY > 100 || e.velocityY > 800) scheduleOnRN(dismiss);
      else y.set(withSpring(0, SPRING));
    },
  });

  const panel = useAnimatedStyle(() => ({ transform: [{ translateY: y.get() }] }));
  const backdrop = useAnimatedStyle(() => ({ opacity: interpolate(y.get(), [0, height], [1, 0], Extrapolation.CLAMP) }));

  return (
    <Modal visible transparent animationType="none" onRequestClose={() => dismiss()} statusBarTranslucent navigationBarTranslucent>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <Reanimated.View style={[{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, backgroundColor: 'rgba(17,17,16,0.45)' }, backdrop]}>
          <Pressable style={{ flex: 1 }} onPress={() => dismiss()} accessibilityLabel={closeLabel} />
        </Reanimated.View>
        <View style={{ flex: 1 }} pointerEvents="box-none" />
        <GestureDetector gesture={pan}>
          <Reanimated.View accessibilityViewIsModal
            style={[{ backgroundColor: C.card, borderTopLeftRadius: 32, borderTopRightRadius: 32, paddingHorizontal: bleed ? 0 : 24, paddingTop: 12, paddingBottom: insets.bottom + 32, gap: 16 }, panel]}>
            <View style={{ width: 36, height: 4, borderRadius: 2, backgroundColor: C.line, alignSelf: 'center', marginBottom: 12 }} accessibilityHint="drag down to close" />
            {typeof children === 'function' ? <RenderWith fn={children} dismiss={dismiss} /> : children}
          </Reanimated.View>
        </GestureDetector>
      </GestureHandlerRootView>
    </Modal>
  );
}

const RenderWith = ({ fn, dismiss }) => fn(dismiss);

export const SheetTitle = ({ label, title }) => (
  <>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: C.orange }} />
      <Text style={T.label}>{label}</Text>
    </View>
    <Text accessibilityRole="header" style={{ fontFamily: F.light, fontSize: 30, letterSpacing: -0.6, color: C.ink }}>{title}</Text>
  </>
);
