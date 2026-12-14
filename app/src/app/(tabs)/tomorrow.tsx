import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/icons';
import { Banner, Button, Card, Chips, Screen, T } from '@/components/ui';
import { dayKey, longDate, SLOT_LABEL } from '@/domain/dates';
import { nextOption, PLAN_SLOTS, shoppingList, summarize, type WhereFilter } from '@/domain/planner';
import { useTomorrowPlan } from '@/hooks/use-plan';
import { isNewStamp } from '@/domain/streak';
import type { Slot } from '@/domain/types';
import { useStore } from '@/store';
import { C } from '@/theme';

const BUDGETS = [200, 350, 600, 0];

export default function Tomorrow() {
  const { today, tomorrow, plan, setPlan, result, extra, proteinGap, kcalOver, loggedToday } = useTomorrowPlan();
  const meals = useStore((s) => s.meals);
  const targets = useStore((s) => s.targets);
  const cur = useStore((s) => s.settings.currency);
  const buffet = useStore((s) => s.buffet);

  const swap = (slot: Slot) => {
    const next = nextOption(slot, result.dishes[slot].id, { where: plan.where, extra });
    setPlan({ locked: { ...plan.locked, [slot]: next.id } });
  };
  const shuffle = () => setPlan({ seed: plan.seed + 1 + Math.floor(Math.random() * 5), locked: {} });
  const setBudget = (b: number) => setPlan({ budget: b, locked: {} });
  const setWhere = (w: WhereFilter) => setPlan({ where: w, locked: {} });

  const p = summarize(result.dishes, plan.budget, result.kcalTarget);
  const spare = plan.budget - p.cost;
  const shopping = shoppingList(Object.values(p.dishes));
  const kcalPct = Math.min(100, Math.round((p.kcal / Math.max(1, targets.kcal)) * 100));

  let note = '';
  if (loggedToday && proteinGap > 20) note = `${proteinGap} g short on protein today, so this plan is protein-rich.`;
  else if (kcalOver > 150) note = `${kcalOver} kcal over today, so tomorrow goes about ${Math.min(300, Math.round(kcalOver / 2))} kcal lighter.`;
  else if (buffet && dayKey(new Date(buffet.startedAt)) === today) note = 'Buffet day today. Tomorrow’s plan is balanced to even it out.';

  return (
    <Screen bottom={8}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <View style={{ gap: 2 }}>
          <T w="semibold" size={13} color={C.muted}>
            {longDate(tomorrow)}
          </T>
          <T w="heavy" size={28} style={{ letterSpacing: -0.6 }} accessibilityRole="header">
            Tomorrow
          </T>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Shuffle the whole plan" onPress={shuffle} style={{ minHeight: 44, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: C.line, backgroundColor: C.white, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Icon name="shuffle" size={18} color={C.accent} />
          <T w="bold" size={14} color={C.accent}>
            Shuffle
          </T>
        </Pressable>
      </View>

      {note ? <Banner tone="info" title={note} /> : null}

      <View style={{ gap: 8 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <T w="bold" size={13} color={C.muted}>
            Budget
          </T>
          <T size={12} color={C.faint}>
            per day
          </T>
        </View>
        <Chips value={plan.budget} onChange={setBudget} options={BUDGETS.map((b) => ({ value: b, label: b ? `${cur}${b}` : 'No limit' }))} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 }}>
          <T w="bold" size={13} color={C.muted}>
            Where
          </T>
        </View>
        <Chips
          value={plan.where}
          onChange={setWhere}
          options={[
            { value: 'mix', label: 'Mix' },
            { value: 'out', label: 'Eat out' },
            { value: 'home', label: 'Cook' },
          ]}
        />
      </View>

      <Card style={{ gap: 10 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <T w="heavy" size={22}>
            {p.kcal.toLocaleString('en-US')}{' '}
            <T w="semibold" size={13} color={C.muted}>
              / {targets.kcal.toLocaleString('en-US')} kcal
            </T>
          </T>
          <T w="heavy" size={16}>
            {cur}
            {p.cost}{' '}
            <T w="semibold" size={13} color={C.muted}>
              {plan.budget ? `/ ${cur}${plan.budget}` : ''}
            </T>
          </T>
        </View>
        <View style={{ height: 8, borderRadius: 4, backgroundColor: C.ring, overflow: 'hidden' }}>
          <View style={{ width: `${kcalPct}%`, height: 8, backgroundColor: C.accent, borderRadius: 4 }} />
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <T w="bold" size={13} color={C.proteinText}>
            Protein {p.protein} g{' '}
            <T size={13} color={C.muted}>
              · target {targets.protein}
            </T>
          </T>
          {plan.budget ? (
            <T w="bold" size={13} color={spare < 0 ? C.danger : C.accent}>
              {spare < 0 ? `${cur}${-spare} over budget` : `${cur}${spare} to spare`}
            </T>
          ) : null}
        </View>
      </Card>

      <View style={{ gap: 8 }}>
        {PLAN_SLOTS.slice()
          .sort((a, b) => a.time.padStart(5, '0').localeCompare(b.time.padStart(5, '0')))
          .map(({ slot, time }) => {
            const d = p.dishes[slot];
            const fresh = isNewStamp(meals, { id: '', cuisine: d.cuisine }) && d.cuisine !== 'OTH';
            return (
              <Card key={slot} style={{ gap: 6, padding: 14 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <T w="heavy" size={11} color={C.muted} style={{ letterSpacing: 1 }}>
                    {SLOT_LABEL[slot].toUpperCase()} · {time}
                  </T>
                  {fresh ? (
                    <View style={{ backgroundColor: C.stampBg, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 }}>
                      <T w="heavy" size={10} color={C.stampInk}>
                        NEW STAMP
                      </T>
                    </View>
                  ) : null}
                  <Pressable accessibilityRole="button" accessibilityLabel={`Swap ${SLOT_LABEL[slot]}`} onPress={() => swap(slot)} hitSlop={8} style={{ marginLeft: 'auto', minHeight: 32, paddingHorizontal: 10, borderRadius: 999, backgroundColor: C.accentSoft, flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    <Icon name="swap" size={14} color={C.accent} />
                    <T w="bold" size={12} color={C.accent}>
                      Swap
                    </T>
                  </Pressable>
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${d.name}. ${d.where === 'out' ? 'Find it nearby' : 'See what to buy'}`}
                  onPress={() => (d.where === 'out' ? router.push({ pathname: '/get-it/[slot]', params: { slot, dish: d.id } }) : router.push('/shopping'))}
                  style={{ gap: 3 }}
                >
                  <T w="heavy" size={16}>
                    {d.name} <T color={C.faint}>›</T>
                  </T>
                  {d.nameLocal ? (
                    <T size={13} color={C.muted}>
                      {d.nameLocal}
                    </T>
                  ) : null}
                  <T w="semibold" size={13} color={C.muted}>
                    {d.whereLabel}
                    {d.price ? ` · ${cur}${d.price}` : ''}
                                      </T>
                  <T size={12} color={C.faint}>
                    {d.kcal} kcal · P {d.protein} · C {d.carbs} · F {d.fat}
                  </T>
                </Pressable>
              </Card>
            );
          })}
      </View>

      {shopping.length ? <Button label={`Shopping list · ${shopping.length} items`} kind="secondary" icon="bag" onPress={() => router.push('/shopping')} /> : null}
      <Button label="My menu" kind="ghost" onPress={() => router.push('/my-menu')} />
    </Screen>
  );
}
