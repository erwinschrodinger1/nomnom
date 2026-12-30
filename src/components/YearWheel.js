import { useMemo } from 'react';
import { Text, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, Line, Text as SvgText } from 'react-native-svg';
import { C, Card, F, T } from '../lib/ui';

const CX = 171, CY = 150, R0 = 78, R1 = 128;
const weekOf = t => { const d = new Date(t); return Math.min(51, Math.floor((d - new Date(d.getFullYear(), 0, 1)) / (7 * 864e5))); };

// One tick per week of this year; reaction weeks get an orange dot, further out = worse.
export default function YearWheel({ meals, reactions }) {
  const size = Math.min(342, useWindowDimensions().width - 72); // card inner width on this phone
  const year = new Date().getFullYear();
  const { worst, logged, count } = useMemo(() => {
    const worst = {}, logged = new Set();
    let count = 0;
    for (const r of reactions) if (new Date(r.t).getFullYear() === year) { count++; const w = weekOf(r.t); worst[w] = Math.max(worst[w] || 0, r.severity); }
    for (const m of meals) if (new Date(m.t).getFullYear() === year) logged.add(weekOf(m.t));
    return { worst, logged, count };
  }, [meals, reactions, year]);

  const at = (w, r) => { const a = -Math.PI / 2 + (2 * Math.PI * w) / 52; return [CX + r * Math.cos(a), CY + r * Math.sin(a)]; };
  const marks = [];
  for (let w = 0; w < 52; w++) {
    const [x0, y0] = at(w, R0), [x1, y1] = at(w, R1);
    marks.push(<Line key={`t${w}`} x1={x0} y1={y0} x2={x1} y2={y1} stroke="#d9d9d4" strokeWidth={1.5} />);
    if (logged.has(w)) { const [x, y] = at(w, 72); marks.push(<Circle key={`l${w}`} cx={x} cy={y} r={1.6} fill={C.faint} />); }
    if (worst[w]) {
      const [x, y] = at(w, 80 + worst[w] * 11);
      marks.push(<Line key={`s${w}`} x1={x0} y1={y0} x2={x} y2={y} stroke={C.orange} strokeWidth={2} />, <Circle key={`d${w}`} cx={x} cy={y} r={5} fill={C.orange} />);
    }
  }
  'jfmamjjasond'.split('').forEach((m, i) => {
    const a = -Math.PI / 2 + (2 * Math.PI * (i + 0.5)) / 12;
    marks.push(<SvgText key={`m${i}`} x={CX + 142 * Math.cos(a)} y={CY + 142 * Math.sin(a) + 4} textAnchor="middle" fontSize={11} fontFamily={F.regular} fill={C.muted}>{m}</SvgText>);
  });

  return (
    <Card style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <Text accessibilityRole="header" style={T.h2}>this year</Text>
        <Text style={T.label}>one line per week</Text>
      </View>
      <View style={{ alignItems: 'center', paddingVertical: 8 }} accessible accessibilityLabel={`${count} reactions in ${year}`}>
        <Svg viewBox="0 0 342 300" width={size} height={(size * 300) / 342}>
          {marks}
          <SvgText x={CX} y={CY + 8} textAnchor="middle" fontSize={52} fontFamily={F.light} fill={C.ink}>{count}</SvgText>
          <SvgText x={CX} y={CY + 30} textAnchor="middle" fontSize={12} fontFamily={F.regular} fill={C.muted}>{count === 1 ? 'reaction' : 'reactions'}</SvgText>
        </Svg>
      </View>
      <Text style={[T.label, { lineHeight: 20 }]}>Orange dots are reactions; the further out, the worse. Busy in spring? Compare it with pollen season.</Text>
    </Card>
  );
}
