import { useMemo } from 'react';
import { Text, View } from 'react-native';
import { WINDOWS, score } from '../lib/analysis';
import { C, F } from '../lib/ui';

// Orange card: the strongest fast-window food suspect, or how far along the diary is.
export default function Hero({ meals, reactions }) {
  const top = useMemo(() =>
    score(meals, reactions, WINDOWS.fast).rows.find(r => r.k >= 2 && r.lift >= 1.5), [meals, reactions]);
  const n = reactions.length;
  const small = { fontFamily: F.regular, fontSize: 13, color: C.onOrange };

  return (
    <View style={{ backgroundColor: C.orange, borderRadius: 28, padding: 24, gap: 4 }}>
      <Text style={small}>{top ? 'top suspect · within 2h' : 'no suspect yet'}</Text>
      <Text accessibilityRole="header" style={{ fontFamily: F.regular, fontSize: 26, color: C.onOrange }}>{top ? top.key : `${n} reaction${n === 1 ? '' : 's'} logged`}</Text>
      <Text style={{ marginTop: 16, fontFamily: F.light, fontSize: 112, lineHeight: 112, letterSpacing: -5, color: C.white }}>
        {top ? <><Text style={{ fontSize: 44, letterSpacing: 0 }}>×</Text>{top.lift.toFixed(1)}</> : n}
      </Text>
      <Text style={{ marginTop: 12, fontFamily: F.regular, fontSize: 15, lineHeight: 22, color: C.onOrange }}>
        {top ? `A reaction follows ${top.key} ${top.lift.toFixed(1)}× as often as your average meal. Worth asking an allergist about.`
          : 'Keep logging meals and reactions. Suspects show up after about 5 reactions.'}
      </Text>
    </View>
  );
}
