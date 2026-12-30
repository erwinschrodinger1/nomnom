import { useState } from 'react';
import { Text, View } from 'react-native';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { makeCompoundsOf } from '../lib/analysis';
import { fileStamp, parseBackup, toBackup, toCsv } from '../lib/export';
import { importBackup } from '../lib/db';
import { Button, C, F, Sheet, SheetTitle, T, atLeast } from '../lib/ui';

// Writes the file to the app's cache, then opens the share sheet (save to Files/Drive, email, etc).
async function share(name, content, mimeType, UTI) {
  const file = new File(Paths.cache, name);
  file.create({ overwrite: true });
  await file.write(content);
  if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing is not available on this device.');
  await Sharing.shareAsync(file.uri, { mimeType, UTI, dialogTitle: 'export nomnom history' });
}

export default function ExportSheet({ meals, reactions, myDishes, db, onClose, onImported }) {
  const [busy, setBusy] = useState(null); // 'csv' | 'json' | 'import'
  const [error, setError] = useState(null);
  const [imported, setImported] = useState(null);
  const [progress, setProgress] = useState(null); // { stage, done?, total? } while importing

  const run = async kind => {
    if (busy) return;
    setBusy(kind);
    setError(null);
    try {
      if (kind === 'csv') await share(`nomnom-history-${fileStamp()}.csv`, toCsv(meals, reactions, makeCompoundsOf(db.foods)), 'text/csv', 'public.comma-separated-values-text');
      else await share(`nomnom-backup-${fileStamp()}.json`, toBackup(meals, reactions, myDishes, db.version), 'application/json', 'public.json');
    } catch (e) {
      setError(String(e?.message || e));
    } finally {
      setBusy(null);
    }
  };

  // Pick a nomnom-backup-….json (from Files, Drive, email…) and merge it in. Nothing is deleted or overwritten.
  const runImport = async () => {
    if (busy) return;
    setBusy('import');
    setError(null);
    setImported(null);
    try {
      const pick = await File.pickFileAsync({ mimeTypes: ['application/json', 'text/plain', 'application/octet-stream'] });
      if (pick.canceled) return;
      setProgress({ stage: 'reading' });
      const parsed = await atLeast(pick.result.text().then(parseBackup), 500);
      setProgress({ stage: 'checking', total: parsed.meals.length + parsed.reactions.length + Object.keys(parsed.dishes).length });
      const result = await atLeast(importBackup(parsed, setProgress), 600);
      setProgress({ stage: 'recalculating' });
      await atLeast(Promise.resolve().then(onImported), 500);
      setImported({ ...result, skipped: parsed.skipped });
    } catch (e) {
      setError(String(e?.message || e));
    } finally {
      setProgress(null);
      setBusy(null);
    }
  };

  const n = (x, one, many = `${one}s`) => `${x} ${x === 1 ? one : many}`;
  const empty = !meals.length && !reactions.length;

  return (
    <Sheet onClose={onClose} locked={busy === 'import'}>
      {dismiss => <>
        <SheetTitle label="backup" title="your history, your file" />
        <Text style={[T.label, { fontSize: 15, lineHeight: 22 }]}>
          {empty ? 'Nothing logged yet.' : `${n(meals.length, 'meal')} and ${n(reactions.length, 'reaction')}. The file stays yours: save it, email it, or open it in a spreadsheet.`}
        </Text>
        {progress ? <ImportProgress {...progress} /> : (
        <View style={{ backgroundColor: C.paper, borderRadius: 20, padding: 16, gap: 10 }}>
          <View style={{ gap: 2 }}>
            <Text style={T.body}>spreadsheet · csv</Text>
            <Text style={T.label}>one row per meal or reaction, with date, time, foods, compounds, severity, symptoms and note. Opens in Excel, Google Sheets, Numbers.</Text>
          </View>
          <View style={{ gap: 2 }}>
            <Text style={T.body}>full backup · json</Text>
            <Text style={T.label}>everything, including your own dishes, for keeping, moving to a new phone, or coding your own analysis.</Text>
          </View>
          <View style={{ gap: 2 }}>
            <Text style={T.body}>import a backup</Text>
            <Text style={T.label}>{"adds anything from a nomnom backup that isn't here yet. Nothing already here is changed or deleted."}</Text>
          </View>
        </View>
        )}
        {!!error && <Text style={[T.mono, { fontSize: 12, color: C.orange }]} selectable>{error}</Text>}
        {!!imported && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: C.orange }} />
            <Text style={[T.body, { flex: 1, fontSize: 15 }]}>
              imported {n(imported.meals, 'meal')}, {n(imported.reactions, 'reaction')}, {n(imported.dishes, 'dish', 'dishes')}
              {imported.duplicates ? ` · ${imported.duplicates} already here` : ''}{imported.skipped ? ` · ${imported.skipped} unreadable, skipped` : ''}
            </Text>
          </View>
        )}
        <View style={{ gap: 8, marginTop: 8 }}>
          <Button title="export spreadsheet" onPress={() => run('csv')} loading={busy === 'csv'} disabled={empty || !!busy} />
          <Button orange title="export full backup" onPress={() => run('json')} loading={busy === 'json'} disabled={empty || !!busy} />
          <Button title="import a backup" onPress={runImport} loading={busy === 'import'} disabled={!!busy} />
          <Button ghost title="close" onPress={() => dismiss(onClose)} disabled={!!busy} />
        </View>
      </>}
    </Sheet>
  );
}

const STAGES = {
  reading: () => 'reading your backup…',
  checking: ({ total }) => `checking ${total.toLocaleString()} entries…`,
  meals: () => 'adding meals',
  reactions: () => 'adding reactions',
  dishes: () => 'adding your dishes',
  recalculating: () => 'recalculating your suspects…',
};
const TICKS = 40;

function ImportProgress({ stage, done, total }) {
  const counting = done != null && total;
  const lit = counting ? Math.round((done / total) * TICKS) : 0;
  return (
    <View style={{ backgroundColor: C.paper, borderRadius: 20, padding: 20, gap: 12 }} accessibilityLiveRegion="polite"
      accessibilityLabel={`${STAGES[stage]({ total })}${counting ? ` ${done} of ${total}` : ''}`}>
      <Text style={{ fontFamily: F.light, fontSize: 48, lineHeight: 52, letterSpacing: -1.5, color: C.ink }}>
        {counting ? done.toLocaleString() : '…'}
        {counting && <Text style={{ fontSize: 20, letterSpacing: 0, color: C.muted }}> / {total.toLocaleString()}</Text>}
      </Text>
      <View style={{ flexDirection: 'row', gap: 4 }} importantForAccessibility="no-hide-descendants">
        {Array.from({ length: TICKS }, (_, i) =>
          <View key={i} style={{ width: 2, height: 12, borderRadius: 1, backgroundColor: i < lit ? C.orange : C.line }} />)}
      </View>
      <Text style={T.body}>{STAGES[stage]({ total })}</Text>
      <Text style={T.label}>nothing already in your history is changed. you can keep the app open.</Text>
    </View>
  );
}
