import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Button, C, Chip, F, Sheet, T, fmtDay, fmtTime } from '../lib/ui';

const DAYS = ['m', 't', 'w', 't', 'f', 's', 's'];
const HOURS = Array.from({ length: 24 }, (_, i) => i);
const MINUTES = Array.from({ length: 12 }, (_, i) => i * 5);
const pad = n => String(n).padStart(2, '0');
const sameDay = (a, b) => a.toDateString() === b.toDateString();

// In-app date + time picker in nomnom's style (no system dialog). Never lets you pick the future.
export default function DateTimeSheet({ value, onDone, onClose }) {
  const now = new Date();
  const [d, setD] = useState(new Date(value));
  const [month, setMonth] = useState(new Date(value.getFullYear(), value.getMonth(), 1));
  const hourRow = useRef(null);

  // Start the hour chips scrolled to the picked hour.
  useEffect(() => { hourRow.current?.scrollTo({ x: Math.max(0, d.getHours() - 2) * 60, animated: false }); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (patch) => { const n = new Date(d); patch(n); setD(n); };
  const quick = (dismiss, label, ms) => <Chip key={label} label={label} kind="soft" onPress={() => dismiss(() => onDone(new Date(Date.now() - ms)))} />;

  const first = month;
  const offset = (first.getDay() + 6) % 7; // weeks start on monday
  const days = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const cells = [...Array(offset).fill(null), ...Array.from({ length: days }, (_, i) => new Date(first.getFullYear(), first.getMonth(), i + 1))];
  const canNext = new Date(first.getFullYear(), first.getMonth() + 1, 1) <= now;
  const label = first.toLocaleDateString([], { month: 'long', year: 'numeric' }).toLowerCase();

  const arrow = (txt, onPress, disabled, a11y) => (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={a11y}
      style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: C.paper, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.3 : 1 }}>
      <Text style={{ fontFamily: F.regular, fontSize: 18, color: C.ink }}>{txt}</Text>
    </Pressable>
  );

  const pill = (n, on, onPress, a11y) => (
    <Pressable key={n} onPress={onPress} accessibilityRole="button" accessibilityLabel={a11y} accessibilityState={{ selected: on }}
      style={{ width: 52, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? C.ink : C.paper }}>
      <Text style={{ fontFamily: F.mono, fontSize: 15, color: on ? C.white : C.ink }}>{pad(n)}</Text>
    </Pressable>
  );

  return (
    <Sheet onClose={onClose} bleed>
      {dismiss => <>
        <View style={{ paddingHorizontal: 24, gap: 12 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <Text style={T.label}>when</Text>
            <Text style={{ fontFamily: F.light, fontSize: 30, letterSpacing: -0.6, color: C.ink }}>
              {sameDay(d, now) ? 'today' : d.toLocaleDateString([], { day: 'numeric', month: 'short' }).toLowerCase()} · {pad(d.getHours())}:{pad(d.getMinutes())}
            </Text>
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {quick(dismiss, 'now', 0)}{quick(dismiss, '1h ago', 36e5)}{quick(dismiss, '3h ago', 3 * 36e5)}{quick(dismiss, 'yesterday', 864e5)}
          </View>
        </View>

        <View style={{ paddingHorizontal: 24, gap: 8 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            {arrow('‹', () => setMonth(new Date(first.getFullYear(), first.getMonth() - 1, 1)), false, 'previous month')}
            <Text style={T.body}>{label}</Text>
            {arrow('›', () => setMonth(new Date(first.getFullYear(), first.getMonth() + 1, 1)), !canNext, 'next month')}
          </View>
          <View style={{ flexDirection: 'row' }}>
            {DAYS.map((x, i) => <Text key={i} style={[T.label, { flex: 1, textAlign: 'center', fontSize: 12 }]}>{x}</Text>)}
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {cells.map((day, i) => {
              if (!day) return <View key={`e${i}`} style={{ width: `${100 / 7}%`, height: 44 }} />;
              const on = sameDay(day, d), today = sameDay(day, now), future = day > now;
              return (
                <View key={i} style={{ width: `${100 / 7}%`, height: 44, alignItems: 'center', justifyContent: 'center' }}>
                  <Pressable disabled={future} onPress={() => set(n => n.setFullYear(day.getFullYear(), day.getMonth(), day.getDate()))}
                    accessibilityRole="button" accessibilityLabel={day.toDateString()} accessibilityState={{ selected: on, disabled: future }}
                    style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center',
                      backgroundColor: on ? C.ink : 'transparent', borderWidth: today && !on ? 1.5 : 0, borderColor: C.orange }}>
                    <Text style={{ fontFamily: on ? F.medium : F.regular, fontSize: 15, color: on ? C.white : future ? C.line : C.ink }}>{day.getDate()}</Text>
                  </Pressable>
                </View>
              );
            })}
          </View>
        </View>

        <View style={{ gap: 8 }}>
          <Text style={[T.label, { paddingHorizontal: 24 }]}>hour</Text>
          <ScrollView ref={hourRow} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 24, gap: 8 }}>
            {HOURS.map(h => pill(h, d.getHours() === h, () => set(n => n.setHours(h)), `${h} hours`))}
          </ScrollView>
          <Text style={[T.label, { paddingHorizontal: 24 }]}>minute</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 24, gap: 8 }}>
            {MINUTES.map(m => pill(m, Math.floor(d.getMinutes() / 5) * 5 === m, () => set(n => n.setMinutes(m)), `${m} minutes`))}
          </ScrollView>
        </View>

        <View style={{ paddingHorizontal: 24 }}>
          <Button title="done" onPress={() => dismiss(() => onDone(d > new Date() ? new Date() : d))} />
        </View>
      </>}
    </Sheet>
  );
}

// The "today · 21:40" button that opens the sheet.
export function TimeField({ value, onChange }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable onPress={() => setOpen(true)} hitSlop={8} accessibilityRole="button" accessibilityLabel="change time" style={{ height: 44, justifyContent: 'center' }}>
        <Text style={{ fontFamily: F.regular, fontSize: 14, color: C.muted }}>{fmtDay(value)} · {fmtTime(value)}</Text>
      </Pressable>
      {open && <DateTimeSheet value={value} onClose={() => setOpen(false)} onDone={d => { setOpen(false); onChange(d); }} />}
    </>
  );
}
