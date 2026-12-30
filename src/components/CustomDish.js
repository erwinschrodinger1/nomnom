import { useRef, useState } from 'react';
import { Modal, Platform, Pressable, ScrollView, Switch, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { saveDish } from '../lib/db';
import { Button, C, Card, Chip, Chips, F, T, atLeast } from '../lib/ui';
import ErrorSheet from './ErrorSheet';

// Make your own dish: name + ingredients, saved on the phone and shown under "your usuals".
// Mounted only while open, so every opening starts fresh.
export default function CustomDish({ visible, initialName = '', onClose, onSaved }) {
  const insets = useSafeAreaInsets();
  // iOS shows this as a card below the notch; Android opens it full screen, under the status bar and notch.
  const top = Platform.OS === 'ios' ? 16 : insets.top + 16;
  const [name, setName] = useState(initialName);
  const [draft, setDraft] = useState('');
  const [ings, setIngs] = useState([]);
  const [addNow, setAddNow] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const busy = useRef(false);

  const addIng = v => {
    const x = v.trim().toLowerCase();
    if (x && !ings.includes(x)) setIngs([...ings, x]);
    setDraft('');
  };

  const save = async () => {
    if (busy.current) return;
    busy.current = true;
    setSaving(true);
    const n = name.trim().toLowerCase();
    try {
      await atLeast(saveDish(n, ings)); // same name replaces, so a double save can't duplicate
      onSaved(n, ings, addNow);
    } catch (e) {
      setError(String(e?.message || e));
    } finally {
      busy.current = false;
      setSaving(false);
    }
  };

  const input = { fontFamily: F.light, fontSize: 20, color: C.ink, paddingVertical: 8, borderBottomWidth: 1, borderColor: C.line };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <ScrollView style={{ backgroundColor: C.paper }} keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: 16, paddingTop: top, paddingBottom: insets.bottom + 32, gap: 12 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 8 }}>
          <Pressable onPress={onClose} accessibilityRole="button" style={{ height: 44, justifyContent: 'center' }}><Text style={[T.body, { color: C.muted, fontSize: 15 }]}>cancel</Text></Pressable>
          <Text style={[T.body, { fontSize: 15 }]}>new dish</Text>
          <View style={{ width: 44 }} />
        </View>
        <Text accessibilityRole="header" style={{ fontFamily: F.light, fontSize: 34, letterSpacing: -0.7, color: C.ink, marginHorizontal: 8, marginVertical: 12 }}>something you eat a lot?</Text>
        <Card style={{ gap: 20 }}>
          <View style={{ gap: 6 }}>
            <Text style={T.label} nativeID="dname">name</Text>
            <TextInput accessibilityLabelledBy="dname" accessibilityLabel="dish name" value={name} onChangeText={setName}
              placeholder="e.g. mum's chicken curry" placeholderTextColor={C.faint} autoCapitalize="none" style={input} />
          </View>
          <View style={{ gap: 10 }}>
            <Text style={T.label} nativeID="ding">what goes in it</Text>
            <TextInput accessibilityLabelledBy="ding" accessibilityLabel="add an ingredient" value={draft} onChangeText={setDraft}
              onSubmitEditing={() => addIng(draft)} submitBehavior="submit" returnKeyType="done"
              placeholder="add an ingredient, press enter" placeholderTextColor={C.faint} autoCapitalize="none" style={[input, { fontSize: 17, fontFamily: F.regular }]} />
            <Chips>{ings.map(i => <Chip key={i} label={`${i} ×`} kind="on" a11y={`remove ${i}`} onPress={() => setIngs(ings.filter(x => x !== i))} />)}</Chips>
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={[T.body, { fontSize: 15 }]}>also add to this meal</Text>
            <Switch value={addNow} onValueChange={setAddNow} trackColor={{ true: C.ink, false: C.line }} thumbColor={C.white} accessibilityLabel="also add to this meal" />
          </View>
          <Button title="save dish" onPress={save} loading={saving} disabled={!name.trim() || !ings.length} />
        </Card>
        <Text style={[T.label, { marginHorizontal: 8, lineHeight: 20 }]}>Saved dishes live on your phone and show up under your usuals. Their ingredients are scored like any other food.</Text>
      </ScrollView>
      <ErrorSheet error={error} onClose={() => setError(null)} onRetry={() => { setError(null); save(); }} />
    </Modal>
  );
}
