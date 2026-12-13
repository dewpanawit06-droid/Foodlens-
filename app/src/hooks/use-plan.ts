import { useEffect, useMemo } from 'react';

import { DISHES } from '@/data/dishes';
import { addDays, dayKey } from '@/domain/dates';
import { dayMacros } from '@/domain/nutrition';
import { makePlan } from '@/domain/planner';
import { recipeDishes } from '@/domain/recipes';
import { mealsOn, useStore } from '@/store';

/** Tomorrow's plan, shared by the Tomorrow tab, the shopping list and "Get it nearby". */
export function useTomorrowPlan() {
  const today = dayKey();
  const tomorrow = addDays(today, 1);
  const meals = useStore((s) => s.meals);
  const targets = useStore((s) => s.targets);
  const recipes = useStore((s) => s.recipes);
  const plan = useStore((s) => s.plan);
  const setPlan = useStore((s) => s.setPlan);

  // A new day starts a fresh plan.
  useEffect(() => {
    if (plan.forDay !== tomorrow) {
      setPlan({ forDay: tomorrow, locked: {}, seed: Math.floor(Math.random() * 1000) });
      useStore.setState({ shoppingDone: {} });
    }
  }, [plan.forDay, tomorrow, setPlan]);

  const todayTotals = useMemo(() => dayMacros(mealsOn(meals, today)), [meals, today]);
  const loggedToday = todayTotals.kcal > 0;
  const proteinGap = loggedToday ? Math.round(targets.protein - todayTotals.protein) : 0;
  const kcalOver = loggedToday ? Math.round(todayTotals.kcal - targets.kcal) : 0;
  const extra = useMemo(() => recipeDishes(recipes), [recipes]);
  const avoid = useMemo(() => {
    const recent = new Set(meals.filter((m) => m.day >= addDays(today, -2)).map((m) => m.title.toLowerCase()));
    return [...DISHES, ...extra].filter((d) => recent.has(d.name.toLowerCase())).map((d) => d.id);
  }, [meals, today, extra]);

  const result = useMemo(
    () => makePlan({ targets, budget: plan.budget, where: plan.where, proteinGap, kcalOver, seed: plan.seed, locked: plan.locked, extra, avoid }),
    [targets, plan.budget, plan.where, plan.seed, plan.locked, proteinGap, kcalOver, extra, avoid],
  );

  return { today, tomorrow, plan, setPlan, result, extra, proteinGap, kcalOver, loggedToday };
}
