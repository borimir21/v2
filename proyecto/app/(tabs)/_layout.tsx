import { Tabs } from 'expo-router';
import { COLORS } from '@/constants/theme';

export function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown:             false,
        tabBarActiveTintColor:   COLORS.accent,
        tabBarInactiveTintColor: COLORS.textMuted,
        tabBarStyle: {
          backgroundColor: COLORS.bgCard,
          borderTopWidth:  0.5,
          borderTopColor:  COLORS.border,
          height:          60,
          paddingBottom:   8,
        },
        tabBarLabelStyle: {
          fontSize:   9,
          fontWeight: '500',
        },
      }}
    >
      <Tabs.Screen name="index"   options={{ title: 'Inicio'  }} />
      <Tabs.Screen name="gastos"  options={{ title: 'Gastos'  }} />
      <Tabs.Screen name="cuotas"  options={{ title: 'Cuotas'  }} />
      <Tabs.Screen name="simular" options={{ title: 'Simular' }} />
      <Tabs.Screen name="metas"   options={{ title: 'Metas'   }} />
    </Tabs>
  );
}

export default TabsLayout;