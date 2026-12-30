import Svg, { Circle, G, Path } from 'react-native-svg';
import { C } from '../lib/ui';

// "Swallow" wordmark: the first m has eaten the n (they share a stroke). Drawn on a 7-unit stroke grid.
export function Wordmark({ width = 96, color = C.ink }) {
  return (
    <Svg viewBox="0 -3 706 108" width={width} height={(width * 108) / 706} accessibilityRole="image" accessibilityLabel="nomnom">
      <G fill="none" stroke={color} strokeWidth={14}>
        <Path d="M7 100V45A38 38 0 0 1 83 45V100" />
        <Circle cx={157} cy={50} r={45} />
        <Path d="M231 100V39A32 32 0 0 1 295 39V100M295 39A32 32 0 0 1 359 39V100M359 39A32 32 0 0 1 423 39V100" />
        <Circle cx={497} cy={50} r={45} />
        <Path d="M571 100V39A32 32 0 0 1 635 39V100M635 39A32 32 0 0 1 699 39V100" />
      </G>
    </Svg>
  );
}

export function ScanIcon({ size = 22, color = C.ink }) {
  return (
    <Svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke={color} strokeWidth={1.6} strokeLinecap="round">
      <Path d="M3 8V5a2 2 0 0 1 2-2h3M16 3h3a2 2 0 0 1 2 2v3M21 16v3a2 2 0 0 1-2 2h-3M8 21H5a2 2 0 0 1-2-2v-3M7 8v8M10 8v8M13 8v8M17 8v8" />
    </Svg>
  );
}
