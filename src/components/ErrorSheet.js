import { Text, View } from 'react-native';
import { Button, C, Sheet, SheetTitle, T } from '../lib/ui';

// Replaces the system "could not save" alert. Nothing was lost: the form keeps what you typed.
export default function ErrorSheet({ error, onRetry, onClose }) {
  if (!error) return null;
  return (
    <Sheet onClose={onClose}>
      {dismiss => <>
      <SheetTitle label="something went wrong" title="couldn't save that" />
      <Text style={[T.label, { fontSize: 15, lineHeight: 22 }]}>Nothing you typed is lost. Try again, and if it keeps happening, restart the app.</Text>
      <View style={{ backgroundColor: C.paper, borderRadius: 20, padding: 16 }}>
        <Text style={[T.mono, { fontSize: 12 }]} selectable>{error}</Text>
      </View>
      <View style={{ gap: 4, marginTop: 8 }}>
        {onRetry && <Button title="try again" onPress={() => dismiss(onRetry)} />}
        <Button ghost title="close" onPress={() => dismiss(onClose)} />
      </View>
      </>}
    </Sheet>
  );
}
