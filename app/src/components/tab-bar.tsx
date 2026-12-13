import { router } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/tabs';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { C } from '@/theme';
import { Icon, type IconName } from './icons';
import { T } from './ui';

const TABS: Record<string, { label: string; icon: IconName }> = {
  index: { label: 'Today', icon: 'home' },
  tomorrow: { label: 'Tomorrow', icon: 'calendar' },
  plates: { label: 'Plates', icon: 'plate' },
  history: { label: 'History', icon: 'chart' },
};

/** Bottom bar from the canvas: 4 tabs with a raised Snap button in the middle. */
export function TabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const routes = state.routes.filter((r) => TABS[r.name]);
  const left = routes.slice(0, 2);
  const right = routes.slice(2);

  const tab = (r: (typeof routes)[number]) => {
    const i = state.routes.findIndex((x) => x.key === r.key);
    const on = state.index === i;
    const t = TABS[r.name];
    return (
      <Pressable
        key={r.key}
        accessibilityRole="tab"
        accessibilityState={{ selected: on }}
        accessibilityLabel={t.label}
        onPress={() => {
          const e = emitter.emit({ type: 'tabPress', target: r.key, canPreventDefault: true });
          if (!on && !e.defaultPrevented) navigateToTab(r.key);
        }}
        style={{ width: 64, minHeight: 48, alignItems: 'center', justifyContent: 'center', gap: 3 }}
      >
        <Icon name={t.icon} size={22} color={on ? C.accent : C.muted} />
        <T w={on ? 'bold' : 'semibold'} size={11} color={on ? C.accent : C.muted}>
          {t.label}
        </T>
      </Pressable>
    );
  };

  return (
    <View
      style={{
        height: 76 + insets.bottom,
        paddingBottom: insets.bottom + 4,
        backgroundColor: C.white,
        borderTopWidth: 1,
        borderTopColor: C.navLine,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-around',
        paddingHorizontal: 8,
      }}
    >
      {left.map(tab)}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Snap a meal"
        onPress={() => router.push('/snap')}
        style={({ pressed }) => ({
          width: 64,
          height: 64,
          marginTop: -30,
          borderRadius: 32,
          backgroundColor: C.accent,
          alignItems: 'center',
          justifyContent: 'center',
          borderWidth: 4,
          borderColor: C.bg,
          shadowColor: C.accent,
          shadowOpacity: 0.35,
          shadowRadius: 8,
          shadowOffset: { width: 0, height: 6 },
          elevation: 6,
          transform: [{ scale: pressed ? 0.95 : 1 }],
        })}
      >
        <Icon name="camera" size={28} color={C.white} />
      </Pressable>
      {right.map(tab)}
    </View>
  );
}
