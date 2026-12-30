import { useMemo, useRef, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { addMeal, addReaction } from '../lib/db';
import { Button, C, Card, Chip, Chips, F, Seg, T, atLeast } from '../lib/ui';
import { TimeField } from './DateTimeSheet';
import { ScanIcon } from './Wordmark';
import ScanSheet from './ScanSheet';
import CustomDish from './CustomDish';
import ErrorSheet from './ErrorSheet';

const SYMPTOMS = ['skin / hives', 'itchy mouth', 'swelling', 'gut', 'breathing', 'nose / eyes', 'headache'];

export default function LogCard({ meals, db, myDishes, onSaved, onFocus }) {
  const [mode, setMode] = useState('meal');
  const [t, setT] = useState(new Date());
  const [foods, setFoods] = useState([]);
  const [draft, setDraft] = useState('');
  const [dish, setDish] = useState(null); // { name, ingredients, dropped: [] } while picking what was in it
  const [scanning, setScanning] = useState(false);
  const [making, setMaking] = useState(null); // initial name for the custom dish sheet
  const [severity, setSeverity] = useState(2);
  const [symptoms, setSymptoms] = useState([]);
  const [note, setNote] = useState('');
  const [status, setStatus] = useState('idle'); // idle | saving | saved | duplicate
  const [error, setError] = useState(null);
  const busy = useRef(false); // a second tap while saving does nothing

  // Yours win over the database's when names clash.
  const dishes = useMemo(() => ({ ...(db.dishes || {}), ...myDishes }), [db, myDishes]);
  const cuisineOf = useMemo(() => Object.fromEntries(Object.entries(db.cuisines || {}).flatMap(([c, ds]) => ds.map(d => [d, c]))), [db]);
  // Reusing previous names keeps "shrimp" and "shrimps" from splitting the stats.
  const known = useMemo(() => [...new Set(meals.flatMap(m => m.foods))], [meals]);
  const q = draft.trim().toLowerCase();
  const dishHits = q ? Object.keys(dishes).filter(d => d.includes(q))
    .sort((a, b) => b.startsWith(q) - a.startsWith(q) || a.length - b.length).slice(0, 5) : [];
  const foodHits = q ? known.filter(f => f.includes(q) && !foods.includes(f) && !dishes[f]).slice(0, 5) : [];

  const addFoods = fs => setFoods(prev => [...new Set([...prev, ...fs.map(f => f.trim().toLowerCase()).filter(Boolean)])]);
  const addTyped = () => { if (q) addFoods([q]); setDraft(''); };
  const openDish = name => { setDish({ name, ingredients: dishes[name], dropped: [] }); setDraft(''); };
  const addDish = () => { addFoods([dish.name, ...dish.ingredients.filter(i => !dish.dropped.includes(i))]); setDish(null); };

  const save = async () => {
    if (busy.current || (mode === 'meal' && !foods.length)) return;
    busy.current = true;
    setStatus('saving');
    setError(null);
    try {
      const added = await atLeast(mode === 'meal' ? addMeal(t, foods) : addReaction(t, severity, symptoms, note.trim()));
      // A duplicate is already in history, so clear the form either way.
      if (mode === 'meal') setFoods([]); else { setSymptoms([]); setNote(''); setSeverity(2); }
      setT(new Date());
      setStatus(added ? 'saved' : 'duplicate');
      setTimeout(() => setStatus('idle'), 1600);
      onSaved();
    } catch (e) {
      setStatus('idle');
      setError(String(e?.message || e));
    } finally {
      busy.current = false;
    }
  };
  const saveTitle = what => ({ saved: 'saved', duplicate: 'already saved' }[status] || `save ${what}`);

  const row = (label, meta, onPress, color = C.ink) => (
    <Pressable key={label} onPress={onPress} accessibilityRole="button"
      style={{ minHeight: 48, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderBottomWidth: 1, borderColor: '#ecece8' }}>
      <Text style={[T.body, { color }]}>{label}</Text>
      <Text style={T.label}>{meta}</Text>
    </Pressable>
  );

  return (
    <Card>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Seg options={[['meal', 'meal'], ['reaction', 'reaction']]} value={mode} onChange={setMode} />
        <TimeField value={t} onChange={setT} />
      </View>

      {mode === 'meal' ? (
        <>
          <View style={{ gap: 6 }}>
            <Text style={T.label} nativeID="foodLabel">what did you eat</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: 1, borderColor: C.line }}>
              <TextInput accessibilityLabelledBy="foodLabel" accessibilityLabel="food or dish" value={draft} onChangeText={setDraft} onFocus={onFocus} onPressIn={onFocus}
                onSubmitEditing={addTyped} submitBehavior="submit" returnKeyType="done" autoCapitalize="none"
                placeholder="a food, a dish or a barcode" placeholderTextColor={C.faint}
                style={{ flex: 1, fontFamily: F.light, fontSize: 20, color: C.ink, paddingVertical: 10 }} />
              <Pressable onPress={() => setScanning(true)} accessibilityRole="button" accessibilityLabel="scan a barcode"
                style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: C.paper, alignItems: 'center', justifyContent: 'center', marginBottom: 6 }}>
                <ScanIcon />
              </Pressable>
            </View>
          </View>

          {!!q && (
            <View style={{ marginTop: -8 }}>
              {dishHits.map(d => row(d, `${myDishes[d] ? 'your dish' : cuisineOf[d] || 'dish'} · ${dishes[d].length} ingredients`, () => openDish(d)))}
              {foodHits.map(f => row(f, 'eaten before', () => { addFoods([f]); setDraft(''); }))}
              {row(`+ make "${q}" a dish`, 'saved to your usuals', () => setMaking(q), C.orange)}
            </View>
          )}

          {dish && (
            <View style={{ backgroundColor: C.paper, borderRadius: 20, padding: 16, gap: 10 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
                <Text style={T.body}>{dish.name}</Text>
                <Text style={T.label}>{dish.ingredients.length - dish.dropped.length} of {dish.ingredients.length} kept</Text>
              </View>
              <Text style={[T.label, { lineHeight: 19 }]}>{"Everyone makes it differently. Tap anything that wasn't in yours."}</Text>
              <Chips>{dish.ingredients.map(i => {
                const off = dish.dropped.includes(i);
                return <Chip key={i} label={i} kind={off ? 'off' : 'on'}
                  onPress={() => setDish({ ...dish, dropped: off ? dish.dropped.filter(x => x !== i) : [...dish.dropped, i] })} />;
              })}</Chips>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Chip label={`add ${dish.name}`} kind="on" selected={false} onPress={addDish} />
                <Chip label="cancel" kind="dashed" onPress={() => setDish(null)} />
              </View>
            </View>
          )}

          {!q && !dish && !!Object.keys(myDishes).length && (
            <View style={{ gap: 8 }}>
              <Text style={T.label}>your usuals</Text>
              <Chips>{Object.keys(myDishes).slice(0, 6).map(d => <Chip key={d} label={d} kind="soft" onPress={() => openDish(d)} />)}</Chips>
            </View>
          )}

          {!!foods.length && (
            <Chips>{foods.map(f => <Chip key={f} label={`${f} ×`} kind="on" a11y={`remove ${f}`} onPress={() => setFoods(foods.filter(x => x !== f))} />)}</Chips>
          )}
          {!q && !dish && !Object.keys(myDishes).length && !foods.length && (
            <Chip label="+ make your own dish" kind="dashed" onPress={() => setMaking('')} />
          )}

          <Button title={saveTitle('meal')} onPress={save} loading={status === 'saving'} disabled={!foods.length && status === 'idle'} />
        </>
      ) : (
        <>
          <View style={{ gap: 10 }}>
            <Text style={T.label}>how bad is it</Text>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              {[1, 2, 3, 4, 5].map(n => (
                <Pressable key={n} onPress={() => setSeverity(n)} accessibilityRole="button" accessibilityLabel={`severity ${n}`} accessibilityState={{ selected: severity === n }}
                  style={{ width: 54, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center', backgroundColor: severity === n ? C.orange : C.card, borderWidth: severity === n ? 0 : 1, borderColor: C.line }}>
                  <Text style={{ fontFamily: F.light, fontSize: 20, color: severity === n ? C.onOrange : C.ink }}>{n}</Text>
                </Pressable>
              ))}
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Text style={[T.label, { fontSize: 12 }]}>mild</Text><Text style={[T.label, { fontSize: 12 }]}>severe</Text></View>
          </View>
          <View style={{ gap: 10 }}>
            <Text style={T.label}>symptoms</Text>
            <Chips>{SYMPTOMS.map(s => <Chip key={s} label={s} kind={symptoms.includes(s) ? 'on' : 'off'}
              onPress={() => setSymptoms(symptoms.includes(s) ? symptoms.filter(x => x !== s) : [...symptoms, s])} />)}</Chips>
          </View>
          <View style={{ gap: 6 }}>
            <Text style={T.label} nativeID="noteLabel">note</Text>
            <TextInput accessibilityLabelledBy="noteLabel" accessibilityLabel="note" value={note} onChangeText={setNote} onFocus={onFocus} onPressIn={onFocus} multiline
              placeholder="optional" placeholderTextColor={C.faint}
              style={{ fontFamily: F.regular, fontSize: 17, color: C.ink, paddingVertical: 8, borderBottomWidth: 1, borderColor: C.line }} />
          </View>
          <Button title={saveTitle('reaction')} onPress={save} loading={status === 'saving'} />
        </>
      )}

      <ErrorSheet error={error} onClose={() => setError(null)} onRetry={() => { setError(null); save(); }} />
      <ScanSheet visible={scanning} db={db} onClose={() => setScanning(false)} onAdd={addFoods} />
      {making !== null && <CustomDish visible initialName={making} onClose={() => setMaking(null)}
        onSaved={(name, ings, addNow) => { setMaking(null); setDraft(''); if (addNow) addFoods([name, ...ings]); onSaved(); }} />}
    </Card>
  );
}
