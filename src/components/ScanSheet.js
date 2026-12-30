import { useRef, useState } from 'react';
import { ActivityIndicator, Image, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { lookup } from '../lib/openfoodfacts';
import { makeCompoundsOf } from '../lib/analysis';
import { Button, C, Card, Chip, Chips, F, T } from '../lib/ui';

const TYPES = ['ean13', 'ean8', 'upc_a', 'upc_e'];

// Full-screen barcode flow: camera (or typed number) → Open Food Facts → pick ingredients → onAdd(foods).
export default function ScanSheet({ visible, onClose, onAdd, db }) {
  const insets = useSafeAreaInsets();
  const [perm, requestPerm] = useCameraPermissions();
  const [state, setState] = useState('camera'); // camera | loading | result | notfound | error
  const [product, setProduct] = useState(null);
  const [dropped, setDropped] = useState([]);
  const [code, setCode] = useState('');
  const busy = useRef(false); // the camera fires many scans per second; look up only the first

  const reset = () => { busy.current = false; setState('camera'); setProduct(null); setDropped([]); setCode(''); };
  const close = () => { reset(); onClose(); };

  const find = async c => {
    if (busy.current || !/^\d{6,14}$/.test(c)) return;
    busy.current = true;
    setState('loading'); setCode(c);
    try {
      const p = await lookup(c);
      if (p) { setProduct(p); setDropped([]); setState('result'); } else setState('notfound');
    } catch {
      setState('error');
    }
  };

  const kept = product ? product.ingredients.filter(i => !dropped.includes(i)) : [];
  const matches = [...new Set(kept.flatMap(makeCompoundsOf(db.foods)))];

  const add = () => { onAdd([product.name, ...kept]); close(); };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="fullScreen" onRequestClose={close} statusBarTranslucent navigationBarTranslucent>
      {state === 'result' ? (
        <ScrollView style={{ backgroundColor: C.paper }} contentContainerStyle={{ padding: 16, paddingTop: insets.top + 24, paddingBottom: insets.bottom + 32, gap: 12 }}>
          <Card>
            <View style={{ flexDirection: 'row', gap: 16, alignItems: 'center' }}>
              <View style={{ width: 72, height: 72, borderRadius: 16, backgroundColor: C.paper, overflow: 'hidden' }}>
                {product.image && <Image source={{ uri: product.image }} style={{ width: 72, height: 72 }} resizeMode="contain" accessibilityLabel={product.name} />}
              </View>
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={T.label}>found · Open Food Facts</Text>
                <Text accessibilityRole="header" style={{ fontFamily: F.regular, fontSize: 22, color: C.ink }}>{product.name}</Text>
                <Text style={[T.mono, { fontSize: 12 }]}>{product.code}</Text>
              </View>
            </View>
            {!!matches.length && (
              <View style={{ gap: 10 }}>
                <Text style={T.label}>matches in your database</Text>
                <Chips>{matches.map(m => <Chip key={m} label={m.toLowerCase()} kind="orange" />)}</Chips>
              </View>
            )}
            <View style={{ gap: 10 }}>
              <Text style={T.label}>{product.ingredients.length ? 'ingredients · tap to drop one' : 'no ingredient list for this product yet'}</Text>
              <Chips>{product.ingredients.map(i => {
                const off = dropped.includes(i);
                return <Chip key={i} label={i} kind={off ? 'off' : 'on'} onPress={() => setDropped(off ? dropped.filter(x => x !== i) : [...dropped, i])} />;
              })}</Chips>
            </View>
            <Button title="add to meal" onPress={add} />
          </Card>
          <Button ghost title="scan again" onPress={reset} />
        </ScrollView>
      ) : (
        <View style={{ flex: 1, backgroundColor: '#1b1b1a' }}>
          {perm?.granted && state === 'camera' && (
            <CameraView style={StyleSheet.absoluteFill} barcodeScannerSettings={{ barcodeTypes: TYPES }}
              onBarcodeScanned={({ data }) => find(data)} />
          )}
          <View style={{ position: 'absolute', top: insets.top + 16, left: 16, right: 16, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Pressable onPress={close} accessibilityRole="button" accessibilityLabel="close" style={s.round}><Text style={{ color: C.white, fontSize: 18 }}>×</Text></Pressable>
            <Text style={{ fontFamily: F.regular, fontSize: 15, color: C.white }}>scan a barcode</Text>
            <View style={{ width: 44 }} />
          </View>

          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 24 }} pointerEvents="box-none">
            {state === 'loading' ? <ActivityIndicator color={C.white} /> : (
              <View style={{ width: 300, height: 190, borderRadius: 16, borderWidth: 2, borderColor: C.white, justifyContent: 'center' }} pointerEvents="none">
                <View style={{ height: 2, marginHorizontal: 20, backgroundColor: C.orange }} />
              </View>
            )}
            <Text style={{ fontFamily: F.regular, fontSize: 15, color: '#d9d9d4', textAlign: 'center', paddingHorizontal: 32 }}>
              {{ camera: perm?.granted ? 'hold steady over the barcode' : 'nomnom needs the camera to read barcodes',
                 loading: 'looking it up…',
                 notfound: `${code} isn't in Open Food Facts yet. type the food in instead.`,
                 error: "couldn't reach Open Food Facts. check your connection." }[state]}
            </Text>
            {state === 'camera' && perm && !perm.granted && <Chip label="allow camera" kind="orange" onPress={requestPerm} />}
            {(state === 'notfound' || state === 'error') && <Chip label="try again" kind="orange" onPress={reset} />}
          </View>

          <Card style={{ position: 'absolute', left: 16, right: 16, bottom: insets.bottom + 24, gap: 12 }}>
            <Text style={T.label} nativeID="codeLabel">or type the number under it</Text>
            <TextInput accessibilityLabelledBy="codeLabel" accessibilityLabel="barcode number" keyboardType="number-pad" returnKeyType="search"
              placeholder="e.g. 8901058000290" placeholderTextColor={C.faint} onSubmitEditing={e => find(e.nativeEvent.text.trim())}
              style={{ fontFamily: F.mono, fontSize: 18, color: C.ink, paddingVertical: 8, borderBottomWidth: 1, borderColor: C.line }} />
            <Text style={[T.label, { fontSize: 12 }]}>Ingredients come from Open Food Facts, a free public product database.</Text>
          </Card>
        </View>
      )}
    </Modal>
  );
}

const s = StyleSheet.create({
  round: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' },
});
