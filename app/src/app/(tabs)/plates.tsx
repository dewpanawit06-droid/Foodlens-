import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/icons';
import { Button, Card, Screen, T } from '@/components/ui';
import { plateLine } from '@/domain/plates';
import { useStore } from '@/store';
import { C } from '@/theme';

const STEPS = [
  'Put the empty plate on a table with any bank-style card next to it.',
  'Take one photo from straight above. The card’s known size gives the scale.',
  'Give it a name. Or skip the photo and type the size in cm.',
];

export default function Plates() {
  const plates = useStore((s) => s.plates);
  return (
    <Screen bottom={8}>
      <View style={{ gap: 6 }}>
        <T w="heavy" size={28} style={{ letterSpacing: -0.6 }} accessibilityRole="header">
          My plates
        </T>
        <T size={14} color={C.muted} style={{ lineHeight: 20 }}>
          Measure each plate once. Food Lens uses it as a ruler to judge how much food is on it.
        </T>
      </View>

      <View style={{ gap: 8 }}>
        {plates.map((p) => (
          <Pressable
            key={p.id}
            accessibilityRole="button"
            accessibilityLabel={`${p.name}, ${plateLine(p)}${p.isDefault ? ', default' : ''}. Edit`}
            onPress={() => router.push({ pathname: '/plate/[id]', params: { id: p.id } })}
            style={({ pressed }) => ({ backgroundColor: C.card, borderRadius: 16, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 12, opacity: pressed ? 0.85 : 1 })}
          >
            <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: C.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
              <View style={{ width: p.shape === 'bowl' ? 30 : 40, height: p.shape === 'bowl' ? 30 : 40, borderRadius: 20, borderWidth: p.shape === 'bowl' ? 5 : 3, borderColor: C.accent }} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <T w="bold" size={15}>
                {p.name}
              </T>
              <T size={13} color={C.muted}>
                {plateLine(p)}
              </T>
            </View>
            {p.isDefault ? (
              <View style={{ backgroundColor: C.accentSoft, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 }}>
                <T w="heavy" size={10} color={C.accent}>
                  DEFAULT
                </T>
              </View>
            ) : null}
            <Icon name="chevron" size={18} color={C.faint} />
          </Pressable>
        ))}
      </View>

      <Card style={{ gap: 12 }}>
        <T w="heavy" size={16}>
          Add a plate or bowl
        </T>
        {STEPS.map((t, i) => (
          <View key={i} style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
            <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center' }}>
              <T w="heavy" size={12} color={C.white}>
                {i + 1}
              </T>
            </View>
            <T size={14} color={C.ink} style={{ flex: 1, lineHeight: 20 }}>
              {t}
            </T>
          </View>
        ))}
        <Button label="Measure a new plate" icon="card" onPress={() => router.push({ pathname: '/plate/[id]', params: { id: 'new' } })} />
      </Card>
    </Screen>
  );
}
