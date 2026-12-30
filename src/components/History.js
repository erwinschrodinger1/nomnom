import { useMemo, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { deleteEntry } from '../lib/db';
import { Button, C, F, Sheet, SheetTitle, T, atLeast, fmtDay, fmtTime } from '../lib/ui';
import ErrorSheet from './ErrorSheet';
import ExportSheet from './ExportSheet';

// limit: how many entries to show (latest first); onMore adds a page, onLess goes back to the first page.
export const FIRST_PAGE = 12;
export const PAGE = 30;
export default function History({ meals, reactions, myDishes, db, onDeleted, limit = FIRST_PAGE, onMore, onLess }) {
  const [exporting, setExporting] = useState(false);
  const items = useMemo(() => [
    ...meals.map(m => ({ ...m, table: 'meals', title: m.foods.join(', ') })),
    ...reactions.map(r => ({ ...r, table: 'reactions', title: `reaction · ${r.severity}`, sub: [r.symptoms.join(', '), r.note].filter(Boolean).join(' · ') })),
  ].sort((a, b) => b.t.localeCompare(a.t)), [meals, reactions]);

  const [confirming, setConfirming] = useState(null);
  const remove = setConfirming;

  const shown = items.slice(0, limit);
  const left = items.length - shown.length;

  return (
    <View style={{ paddingHorizontal: 8, paddingTop: 20 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text accessibilityRole="header" style={T.h2}>history</Text>
        <Pressable onPress={() => setExporting(true)} accessibilityRole="button" accessibilityLabel="export or import history" hitSlop={8}
          style={{ height: 36, paddingHorizontal: 16, borderRadius: 999, backgroundColor: C.card, justifyContent: 'center' }}>
          <Text style={{ fontFamily: F.regular, fontSize: 14, color: C.ink }}>backup</Text>
        </Pressable>
      </View>
      {!items.length && <Text style={[T.label, { marginTop: 12 }]}>nothing logged yet</Text>}
      {shown.map((item, i) => {
        const day = fmtDay(item.t), header = !i || fmtDay(shown[i - 1].t) !== day;
        const reaction = item.table === 'reactions';
        return (
          <View key={`${item.table}${item.id}`}>
            {header && <Text style={[T.label, { marginTop: 16, marginBottom: 4 }]}>{day}</Text>}
            <Pressable onLongPress={() => remove(item)} accessibilityHint="long press to delete"
              style={{ flexDirection: 'row', gap: 14, paddingVertical: 12, borderBottomWidth: 1, borderColor: C.line }}>
              <Text style={[T.mono, { width: 44, lineHeight: 22 }]}>{fmtTime(item.t)}</Text>
              <View style={{ width: 8, height: 8, borderRadius: 4, marginTop: 7, backgroundColor: reaction ? C.orange : 'transparent', borderWidth: reaction ? 0 : 1.5, borderColor: C.faint }} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ fontFamily: F.regular, fontSize: 16, lineHeight: 22, color: C.ink }}>{item.title}</Text>
                {!!item.sub && <Text style={T.label}>{item.sub}</Text>}
              </View>
            </Pressable>
          </View>
        );
      })}
      {(left > 0 || limit > FIRST_PAGE) && (
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          {left > 0 ? (
            <Pressable onPress={onMore} accessibilityRole="button" hitSlop={8} style={{ height: 44, justifyContent: 'center' }}>
              <Text style={[T.label, { color: C.ink }]}>load {Math.min(PAGE, left)} more · {left.toLocaleString()} left</Text>
            </Pressable>
          ) : <View />}
          {limit > FIRST_PAGE && (
            <Pressable onPress={onLess} accessibilityRole="button" hitSlop={8} style={{ height: 44, justifyContent: 'center' }}>
              <Text style={T.label}>show less</Text>
            </Pressable>
          )}
        </View>
      )}
      {!!items.length && <Text style={[T.label, { marginTop: 16 }]}>long press an entry to delete it</Text>}
      {exporting && <ExportSheet meals={meals} reactions={reactions} myDishes={myDishes} db={db} onClose={() => setExporting(false)} onImported={onDeleted} />}
      {confirming && <ConfirmDelete item={confirming} onKeep={() => setConfirming(null)}
        onDone={() => { setConfirming(null); onDeleted(); }} />}
    </View>
  );
}

function ConfirmDelete({ item, onKeep, onDone }) {
  const kind = item.table === 'reactions' ? 'reaction' : 'meal';
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState(null);
  const busy = useRef(false);

  const del = async dismiss => {
    if (busy.current) return;
    busy.current = true;
    setDeleting(true);
    try {
      await atLeast(deleteEntry(item.table, item.id));
      dismiss(onDone);
    } catch (e) {
      setError(String(e?.message || e));
    } finally {
      busy.current = false;
      setDeleting(false);
    }
  };

  if (error) return <ErrorSheet error={error} onClose={onKeep} onRetry={() => setError(null)} />;
  return (
    <Sheet onClose={onKeep} closeLabel="keep it">
      {dismiss => <>
      <SheetTitle label={`delete ${kind}`} title={`delete this ${kind}?`} />
      <View style={{ backgroundColor: C.paper, borderRadius: 20, padding: 16, gap: 4 }}>
        <Text style={T.body}>{item.title}</Text>
        {!!item.sub && <Text style={T.label}>{item.sub}</Text>}
        <Text style={[T.mono, { fontSize: 12, marginTop: 4 }]}>{fmtDay(item.t)} · {fmtTime(item.t)}</Text>
      </View>
      <Text style={[T.label, { fontSize: 15, lineHeight: 22 }]}>{"It's gone for good, and your suspects will be recalculated without it."}</Text>
      <View style={{ gap: 4, marginTop: 8 }}>
        <Button orange title={`delete ${kind}`} onPress={() => del(dismiss)} loading={deleting} />
        <Button ghost title="keep it" onPress={() => dismiss(onKeep)} disabled={deleting} />
      </View>
      </>}
    </Sheet>
  );
}
