import { View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { C } from '@/theme';
import { T } from './ui';

/** Calorie ring from the Today screen: shows kcal left (or over). */
export function CalorieRing({ eaten, target, size = 140 }: { eaten: number; target: number; size?: number }) {
  const r = 70;
  const circ = 2 * Math.PI * r;
  const pct = target > 0 ? Math.min(1, eaten / target) : 0;
  const over = eaten > target;
  const left = Math.round(Math.abs(target - eaten));
  return (
    <View style={{ width: size, height: size }} accessible accessibilityRole="image" accessibilityLabel={`${Math.round(eaten)} of ${target} kcal eaten, ${left} ${over ? 'over' : 'left'}`}>
      <Svg width={size} height={size} viewBox="0 0 160 160">
        <Circle cx={80} cy={80} r={r} fill="none" stroke={C.ring} strokeWidth={14} />
        <Circle
          cx={80}
          cy={80}
          r={r}
          fill="none"
          stroke={over ? C.over : C.accent}
          strokeWidth={14}
          strokeLinecap="round"
          strokeDasharray={`${circ * pct} ${circ}`}
          transform="rotate(-90 80 80)"
        />
      </Svg>
      <View style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center' }}>
        <T w="heavy" size={30} style={{ letterSpacing: -0.6 }}>
          {left.toLocaleString('en-US')}
        </T>
        <T w="semibold" size={12} color={over ? C.carbs : C.muted}>
          {over ? 'kcal over' : 'kcal left'}
        </T>
      </View>
    </View>
  );
}
