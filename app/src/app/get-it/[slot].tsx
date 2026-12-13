import { useLocalSearchParams } from 'expo-router';
import { Linking, Platform, View } from 'react-native';

import { Button, Card, Header, Screen, T } from '@/components/ui';
import { DISHES } from '@/data/dishes';
import { SLOT_LABEL } from '@/domain/dates';
import { PLAN_SLOTS } from '@/domain/planner';
import type { Slot } from '@/domain/types';
import { useTomorrowPlan } from '@/hooks/use-plan';
import { C } from '@/theme';

export default function GetIt() {
  const { slot, dish: dishId } = useLocalSearchParams<{ slot: Slot; dish?: string }>();
  const { result, extra } = useTomorrowPlan();
  const dish = [...DISHES, ...extra].find((d) => d.id === dishId) ?? result.dishes[slot] ?? result.dishes.lunch;
  const time = PLAN_SLOTS.find((s) => s.slot === dish.slot)?.time ?? '';
  const query = dish.search ?? dish.name;

  const openMaps = () => {
    const q = encodeURIComponent(`${query} near me`);
    const url = Platform.OS === 'ios' ? `maps://?q=${q}` : Platform.OS === 'android' ? `geo:0,0?q=${q}` : `https://www.google.com/maps/search/?api=1&query=${q}`;
    Linking.openURL(url).catch(() => Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${q}`));
  };
  const openGoogle = () => Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`);
  const openDelivery = () => {
    // Grab and LINE MAN are the common delivery apps in Thailand; fall back to a web search.
    const q = encodeURIComponent(query);
    Linking.openURL(`grab://open?screenType=FOOD&searchParameter=${q}`).catch(() => Linking.openURL(`https://food.grab.com/th/en/restaurants?search=${q}`));
  };

  return (
    <Screen bottom={8}>
      <Header title="Get it nearby" />
      <Card style={{ gap: 4 }}>
        <T w="heavy" size={11} color={C.muted} style={{ letterSpacing: 1 }}>
          TOMORROW · {SLOT_LABEL[dish.slot].toUpperCase()} {time}
        </T>
        <T w="heavy" size={22}>
          {dish.name}
        </T>
        {dish.nameLocal ? (
          <T size={15} color={C.muted}>
            {dish.nameLocal}
          </T>
        ) : null}
        <T w="semibold" size={13} color={C.muted} style={{ marginTop: 4 }}>
          Planned: {dish.kcal} kcal · P {dish.protein} · C {dish.carbs} · F {dish.fat}
        </T>
      </Card>

      <Card style={{ gap: 10 }}>
        <T w="heavy" size={16}>
          Find a place
        </T>
        <T size={14} color={C.muted} style={{ lineHeight: 20 }}>
          Your maps app searches for “{query}” around where you are, with distance, opening hours and reviews.
        </T>
        <View style={{ gap: 8 }}>
          <Button label="Directions" icon="pin" onPress={openMaps} />
          {Platform.OS !== 'web' ? <Button label="Search in Google Maps" kind="secondary" onPress={openGoogle} /> : null}
          <Button label="Order delivery" kind="secondary" icon="bag" onPress={openDelivery} />
        </View>
      </Card>

      <T size={12} color={C.muted} style={{ lineHeight: 17 }}>
        Directions opens your maps app. Order delivery opens your delivery app with this dish searched, and you pay there. When it arrives, snap it and Food Lens logs it. Portions vary by shop, so the photo is what counts.
      </T>
    </Screen>
  );
}
