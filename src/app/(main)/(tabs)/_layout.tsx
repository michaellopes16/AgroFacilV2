// src/app/(main)/(tabs)/_layout.tsx
import { DrawerActions } from '@react-navigation/native';
import { Bell, Calendar, Home, Menu, Package } from '@tamagui/lucide-icons-2';
import { Tabs, useNavigation } from 'expo-router';
import { createContext, useContext, useEffect, useState } from 'react';
import { Platform, useWindowDimensions } from 'react-native';
import { Button } from 'tamagui';

// 🟢 NOVOS IMPORTS: Conectando o Layout ao Banco de Dados
import { database } from '@/model/database';
import { Q } from '@nozbe/watermelondb';
import * as SecureStore from 'expo-secure-store';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { categorizarData } from './alerts';

const AlertsContext = createContext({
  count: 0,
  setCount: (value: number) => {},
});

export const useAlertsBadge = () => useContext(AlertsContext);

export default function TabsLayout() {
  const [alertsCount, setAlertsCount] = useState(0);
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  
  const { width } = useWindowDimensions();
  const isMobile = width < 1024;

  const handleOpenDrawer = () => {
    navigation.dispatch(DrawerActions.openDrawer());
  };

  // 🟢 RADAR GLOBAL: Lê o banco de dados mesmo sem abrir a aba de alertas
  useEffect(() => {
    let subscription: any = null;

    async function monitorarAlertasGlobais() {
      try {
        const idLocal = Platform.OS === 'web' 
          ? localStorage.getItem('AGROFACIL_USER_ID') 
          : await SecureStore.getItemAsync('AGROFACIL_USER_ID');
          
        const userId = idLocal || 'd8e7a334-3d7b-497d-b941-6c2e4c2ed3e8';

        const tasksQuery = database.get('tasks').query(Q.where('user_id', userId));
        
        subscription = tasksQuery.observe().subscribe(tasksList => {
          // Filtra e conta apenas as tarefas que importam
          const urgentes = tasksList.filter(t => {
            const raw = (t as any)._raw;
            if (raw.status === 'Concluído') return false; // Ignora as concluídas
            
            const periodo = categorizarData(raw.date_string);
            return periodo === 'atraso' || periodo === 'hoje'; // Só conta as que gritam
          }).length;

          setAlertsCount(urgentes);
        });
      } catch (error) {
        console.error('Erro no radar global de alertas:', error);
      }
    }

    monitorarAlertasGlobais();

    // Desliga o radar se o componente for destruído para não vazar memória
    return () => {
      if (subscription) subscription.unsubscribe();
    };
  }, []);

  return (
    <AlertsContext.Provider value={{ count: alertsCount, setCount: setAlertsCount }}>
      <Tabs
        screenOptions={{
          tabBarActiveTintColor: '#3F4E39',   
          tabBarInactiveTintColor: '#A0A0A0', 
          tabBarStyle: {
            backgroundColor: '#FFFFFF',
            borderTopWidth: 1,
            borderTopColor: '#F4F4F4',
            paddingTop: 5,
            height: Platform.OS === 'android' ? 65 + insets.bottom : 65,
            paddingBottom: Platform.OS === 'android' ? insets.bottom + 5 : 5,
          },
          tabBarLabelStyle: {
            fontSize: 12,
            fontWeight: '600',
          },
          headerShown: isMobile,
          headerStyle: { backgroundColor: '#F3EBDE', elevation: 0, shadowOpacity: 0 },
          headerTitleStyle: { color: '#2B2E35', fontWeight: '700', fontSize: 16 },
          headerLeft: () => (
            <Button 
              chromeless 
              onPress={handleOpenDrawer} 
              paddingLeft="$4"
              backgroundColor="transparent"
              icon={<Menu color="#2B2E35" size={24} />} 
            />
          ),
        }}
      >
        <Tabs.Screen
          name="home"
          options={{
            title: 'Início',
            headerTitle: 'Painel AgroFácil',
            tabBarIcon: ({ color }) => <Home color={color} size={22} />,
          }}
        />

        <Tabs.Screen
          name="calendar"
          options={{
            title: 'Agenda',
            headerTitle: 'Cronograma Agrícola',
            tabBarIcon: ({ color }) => <Calendar color={color} size={22} />,
          }}
        />

        <Tabs.Screen
          name="stock"
          options={{
            title: 'Estoque',
            headerTitle: 'Controle de Insumos',
            tabBarIcon: ({ color }) => <Package color={color} size={22} />,
          }}
        />

        <Tabs.Screen
          name="alerts"
          options={{
            title: 'Alertas',
            headerTitle: 'Notificações Urgentes',
            tabBarIcon: ({ color }) => <Bell color={color} size={22} />,
            // 🟢 Exibe o número apenas se for maior que zero
            tabBarBadge: alertsCount > 0 ? alertsCount : undefined,
            tabBarBadgeStyle: {
              backgroundColor: '#E05A47',
              color: 'white',
              fontSize: 11,
              fontWeight: '700',
            },
          }}
        />
      </Tabs>
    </AlertsContext.Provider>
  );
}