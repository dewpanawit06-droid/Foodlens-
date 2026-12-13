import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Button, Card, Header, Screen, T } from '@/components/ui';
import { recipePerServing } from '@/domain/recipes';
import { cuisineName } from '@/domain/streak';
import { useStore } from '@/store';
import { C, CUISINE_TINT } from '@/theme';

export default function MyMenu() {
  const recipes = useStore((s) => s.recipes);
  return (
    <Screen bottom={8}>
      <Header title="My menu" subtitle="Dishes you cook, ready to log in one tap" />
      {recipes.length === 0 ? (
        <Card style={{ gap: 8 }}>
          <T w="bold" size={15}>
            No dishes yet
          </T>
          <T size={14} color={C.muted} style={{ lineHeight: 20 }}>
            Add the ingredients once with their weights. Food Lens works out each serving, adds the dish to tomorrow’s plan and to your shopping list.
          </T>
        </Card>
      ) : (
        <View style={{ gap: 8 }}>
          {recipes.map((r) => {
            const m = recipePerServing(r);
            return (
              <Pressable
                key={r.id}
                accessibilityRole="button"
                onPress={() => router.push({ pathname: '/my-menu/[id]', params: { id: r.id } })}
                style={({ pressed }) => ({ backgroundColor: C.card, borderRadius: 16, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 12, opacity: pressed ? 0.85 : 1 })}
              >
                <View style={{ width: 48, height: 48, borderRadius: 12, backgroundColor: CUISINE_TINT[r.cuisine] ?? CUISINE_TINT.OTH, alignItems: 'center', justifyContent: 'center' }}>
                  <T w="heavy" size={11} color="#334155">
                    {r.cuisine}
                  </T>
                </View>
                <View style={{ flex: 1 }}>
                  <T w="bold" size={15} numberOfLines={1}>
                    {r.name}
                  </T>
                  <T size={12} color={C.muted}>
                    {r.ingredients.length} ingredients · makes {r.servings} · {cuisineName(r.cuisine)}
                  </T>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <T w="heavy" size={15}>
                    {Math.round(m.kcal)}
                  </T>
                  <T size={11} color={C.muted}>
                    kcal / serving
                  </T>
                </View>
              </Pressable>
            );
          })}
        </View>
      )}
      <Button label="New dish" icon="plus" onPress={() => router.push({ pathname: '/my-menu/[id]', params: { id: 'new' } })} />
    </Screen>
  );
}
