import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { C, F, R } from '@/theme';
import { Icon } from './icons';

type Weight = 'regular' | 'medium' | 'semibold' | 'bold' | 'heavy';

export function T({ w = 'regular', size = 14, color = C.ink, style, ...rest }: TextProps & { w?: Weight; size?: number; color?: string }) {
  return <Text {...rest} style={[{ fontFamily: F[w], fontSize: size, color }, style]} />;
}

export function Screen({ children, scroll = true, padded = true, bottom = 0, bg = C.bg }: { children: ReactNode; scroll?: boolean; padded?: boolean; bottom?: number; bg?: string }) {
  const insets = useSafeAreaInsets();
  const pad: ViewStyle = { paddingTop: insets.top + 12, paddingBottom: bottom + insets.bottom + 16, paddingHorizontal: padded ? 20 : 0, gap: 14 };
  if (!scroll) return <View style={[{ flex: 1, backgroundColor: bg }, pad]}>{children}</View>;
  return (
    <ScrollView style={{ flex: 1, backgroundColor: bg }} contentContainerStyle={pad} keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  );
}

export function Header({ title, subtitle, right, onBack }: { title: string; subtitle?: string; right?: ReactNode; onBack?: () => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginLeft: -8 }}>
      <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/')))} style={s.iconBtn} hitSlop={6}>
        <Icon name="back" size={22} color={C.ink} />
      </Pressable>
      <View style={{ flex: 1 }}>
        <T w="heavy" size={20} accessibilityRole="header">
          {title}
        </T>
        {subtitle ? (
          <T w="semibold" size={12} color={C.muted}>
            {subtitle}
          </T>
        ) : null}
      </View>
      {right}
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[s.card, style]}>{children}</View>;
}

export function Button({
  label,
  onPress,
  kind = 'primary',
  disabled,
  loading,
  icon,
  style,
}: {
  label: string;
  onPress: () => void;
  kind?: 'primary' | 'secondary' | 'danger' | 'ghost';
  disabled?: boolean;
  loading?: boolean;
  icon?: Parameters<typeof Icon>[0]['name'];
  style?: StyleProp<ViewStyle>;
}) {
  const k = {
    primary: { bg: C.accent, fg: C.white, border: C.accent },
    secondary: { bg: C.white, fg: C.ink, border: C.line },
    danger: { bg: C.white, fg: C.danger, border: C.dangerLine },
    ghost: { bg: 'transparent', fg: C.accent, border: 'transparent' },
  }[kind];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        s.btn,
        { backgroundColor: k.bg, borderColor: k.border, opacity: disabled ? 0.5 : pressed ? 0.85 : 1, minHeight: kind === 'primary' ? 52 : 48 },
        style,
      ]}
    >
      {loading ? <ActivityIndicator color={k.fg} /> : icon ? <Icon name={icon} size={20} color={k.fg} /> : null}
      <T w={kind === 'primary' ? 'heavy' : 'bold'} size={kind === 'primary' ? 16 : 15} color={k.fg}>
        {label}
      </T>
    </Pressable>
  );
}

export function Stepper({ value, onDec, onInc, label, width = 54 }: { value: string; onDec: () => void; onInc: () => void; label: string; width?: number }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Less ${label}`} onPress={onDec} style={s.step}>
        <T w="bold" size={20}>
          −
        </T>
      </Pressable>
      <T w="bold" size={14} style={{ width, textAlign: 'center' }}>
        {value}
      </T>
      <Pressable accessibilityRole="button" accessibilityLabel={`More ${label}`} onPress={onInc} style={s.step}>
        <T w="bold" size={20}>
          +
        </T>
      </Pressable>
    </View>
  );
}

export function Chips<V extends string | number>({ options, value, onChange, style }: { options: { value: V; label: string }[]; value: V; onChange: (v: V) => void; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }, style]} accessibilityRole="radiogroup">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={String(o.value)}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(o.value)}
            style={[s.chip, { backgroundColor: on ? C.accent : C.white, borderColor: on ? C.accent : C.line }]}
          >
            <T w="bold" size={13} color={on ? C.white : C.ink}>
              {o.label}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

export function MacroTriplet({ p, c, f, onLight = false }: { p: number; c: number; f: number; onLight?: boolean }) {
  const sub = onLight ? '#334155' : C.muted;
  const cell = (v: number, label: string, color: string) => (
    <View style={{ alignItems: 'center', flex: 1 }}>
      <T w="heavy" size={15} color={color}>
        {Math.round(v)} g
      </T>
      <T size={12} color={sub}>
        {label}
      </T>
    </View>
  );
  return (
    <View style={{ flexDirection: 'row' }}>
      {cell(p, 'Protein', C.proteinText)}
      {cell(c, 'Carbs', C.carbs)}
      {cell(f, 'Fat', C.fat)}
    </View>
  );
}

export function MacroBar({ label, value, target, color, track }: { label: string; value: number; target: number; color: string; track: string }) {
  const pct = target > 0 ? Math.min(1, value / target) : 0;
  return (
    <View style={{ gap: 6 }} accessible accessibilityLabel={`${label} ${Math.round(value)} of ${target} grams`}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <T w="bold" size={13}>
          {label}
        </T>
        <T w="semibold" size={13} color={C.muted}>
          {Math.round(value)} / {target} g
        </T>
      </View>
      <View style={{ height: 8, borderRadius: 4, backgroundColor: track }}>
        <View style={{ width: `${pct * 100}%`, height: 8, borderRadius: 4, backgroundColor: color }} />
      </View>
    </View>
  );
}

export function SectionTitle({ title, right }: { title: string; right?: ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
      <T w="heavy" size={17} accessibilityRole="header">
        {title}
      </T>
      {right}
    </View>
  );
}

export function Banner({ tone = 'warn', title, body, action }: { tone?: 'warn' | 'info' | 'danger'; title: string; body?: string; action?: ReactNode }) {
  const t = {
    warn: { bg: C.warnBg, line: C.warnLine, ink: C.warnInk },
    info: { bg: C.accentSoft, line: C.accentSoftLine, ink: C.accentDark },
    danger: { bg: '#FEF2F2', line: C.dangerLine, ink: C.danger },
  }[tone];
  return (
    <View style={{ backgroundColor: t.bg, borderColor: t.line, borderWidth: 1, borderRadius: R.row, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <View style={{ flex: 1, gap: 2 }}>
        <T w="bold" size={14}>
          {title}
        </T>
        {body ? (
          <T size={12} color={t.ink}>
            {body}
          </T>
        ) : null}
      </View>
      {action}
    </View>
  );
}

export function Divider() {
  return <View style={{ height: 1, backgroundColor: C.divider }} />;
}

export const s = StyleSheet.create({
  card: { backgroundColor: C.card, borderRadius: R.card, padding: 16 },
  iconBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  btn: { borderRadius: R.row, borderWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 16 },
  step: { width: 44, height: 44, borderRadius: R.control, borderWidth: 1, borderColor: C.line, backgroundColor: C.white, alignItems: 'center', justifyContent: 'center' },
  chip: { minHeight: 44, paddingHorizontal: 14, borderRadius: R.control, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  input: { minHeight: 48, borderRadius: R.control, borderWidth: 1, borderColor: C.line, backgroundColor: C.white, paddingHorizontal: 14, fontFamily: F.medium, fontSize: 15, color: C.ink },
  label: { fontFamily: F.bold, fontSize: 13, color: C.muted } as TextStyle,
});
