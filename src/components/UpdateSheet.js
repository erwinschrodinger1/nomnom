import { Text, View } from 'react-native';
import { Button, Sheet, SheetTitle, T } from '../lib/ui';

export default function UpdateSheet({ update, current, onApply, onLater }) {
  if (!update) return null;
  const n = o => Object.keys(o?.foods || {}).length + Object.keys(o?.dishes || {}).length;
  return (
    <Sheet onClose={onLater} closeLabel="later">
      {dismiss => <>
      <SheetTitle label="database update" title={`version ${update.version} is ready`} />
      {!!update.notes && <Text style={[T.label, { fontSize: 15, lineHeight: 22 }]}>{update.notes} Your suspects will be recalculated.</Text>}
      <Text style={[T.mono, { fontSize: 12 }]}>{n(current)} → {n(update)} foods and dishes</Text>
      <View style={{ gap: 4, marginTop: 8 }}>
        <Button title="update" onPress={() => dismiss(onApply)} />
        <Button ghost title="later" onPress={() => dismiss(onLater)} />
      </View>
      </>}
    </Sheet>
  );
}
