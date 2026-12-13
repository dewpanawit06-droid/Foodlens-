import { Pressable, Share, View } from 'react-native';

import { Icon } from '@/components/icons';
import { Button, Card, Header, Screen, T } from '@/components/ui';
import { AISLE_LABEL, shoppingList, type ShoppingItem } from '@/domain/planner';
import { useTomorrowPlan } from '@/hooks/use-plan';
import { useStore } from '@/store';
import { C } from '@/theme';

export default function Shopping() {
  const { result, tomorrow } = useTomorrowPlan();
  const done = useStore((s) => s.shoppingDone);
  const toggle = useStore((s) => s.toggleShopping);
  const cur = useStore((s) => s.settings.currency);

  const list = shoppingList(Object.values(result.dishes));
  const keyOf = (it: ShoppingItem) => `${tomorrow}:${it.key}`;
  const left = list.filter((it) => !done[keyOf(it)]);
  const cost = left.reduce((s, it) => s + it.price, 0);
  const groups = (Object.keys(AISLE_LABEL) as ShoppingItem['aisle'][]).map((a) => ({ aisle: a, items: list.filter((it) => it.aisle === a) })).filter((g) => g.items.length);

  const share = () => {
    const text = ['Shopping list (Food Lens)', ...groups.flatMap((g) => [``, AISLE_LABEL[g.aisle], ...g.items.map((it) => `${done[keyOf(it)] ? '✓' : '•'} ${it.name}: ${it.qty}`)])].join('\n');
    Share.share({ message: text }).catch(() => {});
  };

  return (
    <Screen bottom={8}>
      <Header title="Shopping list" subtitle="For tomorrow’s cook-at-home meals" />
      {list.length === 0 ? (
        <Card style={{ gap: 6 }}>
          <T w="bold" size={15}>
            Nothing to buy
          </T>
          <T size={14} color={C.muted}>
            Tomorrow’s plan is all eating out. Switch “Where” to Cook or Mix to plan home meals.
          </T>
        </Card>
      ) : (
        <>
          <Card style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <T w="heavy" size={20}>
              {left.length} to buy
            </T>
            <T w="bold" size={14} color={C.muted}>
              about {cur}
              {cost}
            </T>
          </Card>
          {groups.map((g) => (
            <View key={g.aisle} style={{ gap: 6 }}>
              <T w="heavy" size={11} color={C.muted} style={{ letterSpacing: 1, marginTop: 4 }}>
                {AISLE_LABEL[g.aisle]}
              </T>
              <Card style={{ paddingVertical: 2 }}>
                {g.items.map((it, i) => {
                  const on = !!done[keyOf(it)];
                  return (
                    <Pressable key={it.key} accessibilityRole="checkbox" accessibilityState={{ checked: on }} onPress={() => toggle(keyOf(it))} style={{ minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: i === g.items.length - 1 ? 0 : 1, borderBottomColor: C.divider }}>
                      <View style={{ width: 26, height: 26, borderRadius: 8, borderWidth: 2, borderColor: on ? C.accent : C.line, backgroundColor: on ? C.accent : C.white, alignItems: 'center', justifyContent: 'center' }}>
                        {on ? <Icon name="check" size={16} color={C.white} /> : null}
                      </View>
                      <View style={{ flex: 1 }}>
                        <T w="bold" size={15} color={on ? C.faint : C.ink} style={on ? { textDecorationLine: 'line-through' } : undefined}>
                          {it.name}
                        </T>
                        <T size={12} color={C.muted}>
                          {it.qty} · for {it.dishes.join(', ')}
                        </T>
                      </View>
                    </Pressable>
                  );
                })}
              </Card>
            </View>
          ))}
          <Button label="Share list" kind="secondary" icon="share" onPress={share} />
        </>
      )}
    </Screen>
  );
}
