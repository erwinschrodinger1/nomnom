import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { WINDOWS, makeCompoundsOf, score } from '../lib/analysis';
import { C, Card, Chip, F, Seg, T } from '../lib/ui';

const TICKS = 40;

function Ticks({ lift, strong }) {
  const lit = Math.min(TICKS, Math.round(lift * 10));
  return (
    <View style={{ flexDirection: 'row', gap: 4 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {Array.from({ length: TICKS }, (_, i) =>
        <View key={i} style={{ width: 2, height: 12, borderRadius: 1, backgroundColor: i < lit ? (strong ? C.orange : C.faint) : C.line }} />)}
    </View>
  );
}

export default function Suspects({ meals, reactions, db }) {
  const [win, setWin] = useState('fast');
  const [level, setLevel] = useState('food');
  // Look at one kind of reaction at a time: e.g. hives for food allergy, headache for histamine,
  // so hay-fever days (nose / eyes) don't blur everything else.
  const [symptom, setSymptom] = useState('all');
  const symptoms = useMemo(() => [...new Set(reactions.flatMap(r => r.symptoms))].sort(), [reactions]);
  const active = symptoms.includes(symptom) ? symptom : 'all'; // the picked symptom may have been deleted
  const picked = useMemo(() => (active === 'all' ? reactions : reactions.filter(r => r.symptoms.includes(active))), [reactions, active]);
  const nR = picked.length;

  // Scoring a big history takes a moment, so it never runs inside a tap. Results are cached per view
  // (window × level × symptom) and the four views of the current symptom are scored in the background,
  // one per tick, starting with the one on screen. Switching 2h/48h or foods/compounds is then instant.
  // The cache is keyed on the `reactions` array, which is new after every save/delete/import.
  const compoundsOf = useMemo(() => makeCompoundsOf(db.foods), [db]);
  const [store] = useState(() => new WeakMap()); // reactions array -> Map(view key -> { rows, p0 })
  const [, rendered] = useState(0);
  const SEP = '\u0001';
  const keyFor = (w, l) => [w, l, active, db.version].join(SEP);
  const current = keyFor(win, level);
  const result = store.get(reactions)?.get(current);

  useEffect(() => {
    let stop = false, timer;
    const views = [[win, level], ['fast', 'food'], ['delayed', 'food'], ['fast', 'group'], ['delayed', 'group']];
    const next = () => {
      if (stop) return;
      if (!store.has(reactions)) store.set(reactions, new Map());
      const cache = store.get(reactions);
      const todo = views.find(([w, l]) => !cache.has([w, l, active, db.version].join(SEP)));
      if (!todo) return;
      const [w, l] = todo;
      cache.set([w, l, active, db.version].join(SEP), score(meals, picked, WINDOWS[w], l === 'food' ? f => [f] : compoundsOf));
      rendered(n => n + 1);
      timer = setTimeout(next, 0); // yield between views so taps and scrolling stay responsive
    };
    timer = setTimeout(next, 0);
    return () => { stop = true; clearTimeout(timer); };
  }, [store, reactions, meals, picked, compoundsOf, active, db.version, win, level, SEP]);

  const tab = (k, label) => (
    <Pressable onPress={() => setLevel(k)} accessibilityRole="button" accessibilityState={{ selected: level === k }}
      style={{ height: 32, justifyContent: 'center', borderBottomWidth: 1.5, borderColor: level === k ? C.ink : 'transparent' }}>
      <Text style={{ fontFamily: F.regular, fontSize: 14, color: level === k ? C.ink : C.muted }}>{label}</Text>
    </Pressable>
  );

  return (
    <Card style={{ gap: 12, paddingBottom: 8 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text accessibilityRole="header" style={T.h2}>suspects</Text>
        <Seg options={[['fast', '2h'], ['delayed', '48h']]} value={win} onChange={setWin} />
      </View>
      <View style={{ flexDirection: 'row', gap: 20 }}>{tab('food', 'foods')}{tab('group', 'compounds')}</View>
      {symptoms.length > 1 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}>
          {['all', ...symptoms].map(x => (
            <Chip key={x} label={x === 'all' ? 'all reactions' : x} kind={active === x ? 'on' : 'off'} onPress={() => setSymptom(x)} a11y={`only reactions with ${x}`} />
          ))}
        </ScrollView>
      )}

      {!result ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 20 }} accessibilityLiveRegion="polite">
          <ActivityIndicator color={C.orange} />
          <Text style={T.label}>crunching {meals.length.toLocaleString()} meals and {nR.toLocaleString()} reactions…</Text>
        </View>
      ) : !result.p0 ? <Text style={[T.label, { paddingBottom: 12 }]}>nothing yet. suspects appear once a reaction follows a meal.</Text> :
        result.rows.slice(0, 8).map((r, i) => {
          const strong = r.lift >= 1.5 && r.k >= 2;
          return (
            <View key={r.key} style={{ paddingVertical: 16, gap: 10, borderTopWidth: i ? 1 : 0, borderColor: '#ecece8' }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', gap: 12 }}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={[T.body, !strong && { color: C.muted }]}>{r.key.toLowerCase()}</Text>
                  <Text style={T.label}>before {r.covered} of {nR} reactions · eaten {r.n}×</Text>
                </View>
                <Text style={{ fontFamily: F.light, fontSize: 30, letterSpacing: -0.6, color: strong ? C.ink : C.muted }}>
                  <Text style={{ fontSize: 16, color: C.muted }}>×</Text>{r.lift.toFixed(1)}
                </Text>
              </View>
              <Ticks lift={r.lift} strong={strong} />
            </View>
          );
        })}
    </Card>
  );
}
