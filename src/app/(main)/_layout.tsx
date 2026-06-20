import { DrawerContentScrollView, DrawerItemList } from '@react-navigation/drawer'; // 🟢 Importações necessárias para customizar o conteúdo
import { Activity, BarChart3, ClipboardList, Cpu, DollarSign, FileText, Home, Landmark, Map, User } from '@tamagui/lucide-icons-2';
import { Drawer } from 'expo-router/drawer';
import { Image, Platform, StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Text, YStack } from 'tamagui'; // 🟢 Componentes do Tamagui para a Logo

// 🎨 Componente customizado que desenha o cabeçalho com a logo antes dos botões de navegação
function CustomDrawerContent(props: any) {
  return (
    <DrawerContentScrollView {...props} contentContainerStyle={styles.drawerScroll}>
      
      {/* 🌾 CABEÇALHO DO AGROFÁCIL (Identidade idêntica à da Home) */}
      <YStack 
        space="$2" 
        alignItems="center" 
        paddingVertical="$5" 
        borderBottomWidth={1} 
        borderColor="#E6DEC9"
        backgroundColor="#F3EBDE" // Fundo bege original do app
        marginBottom="$3"
      >
        <Image 
          source={require('../../assets/logo.png')} 
          style={{ width: 65, height: 65 }} 
          resizeMode="contain" 
        />
        <Text color="#3F4E39" fontWeight="800" fontSize="$4" marginTop="$1">
          AgroFácil
        </Text>
        <Text color="$gray10" fontSize="$1" fontWeight="600" letterSpacing={0.5}>
          PAINEL DO PRODUTOR
        </Text>
      </YStack>

      {/* Renderiza dinamicamente a sua lista original de telas com seus respectivos ícones */}
      <DrawerItemList {...props} />
    </DrawerContentScrollView>
  );
}

export default function MainDrawerLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <Drawer
        // 🟢 Passa o cabeçalho customizado para o componente do Drawer
        drawerContent={(props) => <CustomDrawerContent {...props} />}
        screenOptions={{
          headerShown: false,
          drawerType: Platform.OS === 'web' ? 'front' : 'slide', 
          drawerStyle: {
            backgroundColor: "#F3EBDE" ,
            width: 280,
          },
          drawerActiveTintColor: '#3F4E39',
          drawerInactiveTintColor: '#A0A0A0',
          drawerLabelStyle: {
            fontWeight: '600',
            fontSize: 15,
          },
        }}
      >
        {/* 🗂️ Toda a sua listagem de telas e configurações foi mantida exatamente igual */}
        <Drawer.Screen
          name="(tabs)"
          options={{
            drawerLabel: 'Início',
            drawerIcon: ({ color }) => <Home color={color} size={22} />,
          }}
        />
        
        <Drawer.Screen
          name="properties"
          options={{
            drawerLabel: 'Gerenciar Propriedades',
            headerShown: true,
            title: 'Suas Propriedades',
            headerStyle: { backgroundColor: '#F3EBDE' },
            headerTitleStyle: { color: '#2B2E35', fontWeight: '700' },
            drawerIcon: ({ color }) => <Landmark color={color} size={22} />,
          }}
        />

        <Drawer.Screen
          name="soil-analysis"
          options={{
            drawerLabel: 'Análises de Solo',
            headerShown: true,
            title: 'Laudos de Solo e Água',
            headerStyle: { backgroundColor: '#F3EBDE' },
            headerTitleStyle: { color: '#2B2E35', fontWeight: '700' },
            drawerIcon: ({ color }) => <FileText color={color} size={22} />,
          }}
        />

        <Drawer.Screen
          name="reports"
          options={{
            drawerLabel: 'Relatórios de Safra',
            headerShown: true,
            title: 'Desempenho e Produtividade',
            headerStyle: { backgroundColor: '#F3EBDE' },
            headerTitleStyle: { color: '#2B2E35', fontWeight: '700' },
            drawerIcon: ({ color }) => <BarChart3 color={color} size={22} />,
          }}
        />
        <Drawer.Screen
          name="phases"
          options={{
            drawerLabel: 'Fases Produtivas',
            headerShown: true,
            title: 'Fases Produtivas',
            headerStyle: { backgroundColor: '#F3EBDE' },
            headerTitleStyle: { color: '#2B2E35', fontWeight: '700' },
            drawerIcon: ({ color }) => <Activity color={color} size={22} />,
          }}
        />
        <Drawer.Screen
          name="field-book"
          options={{
            drawerLabel: 'Caderno de Campo',
            headerShown: true,
            title: 'Caderno de Campo Digital',
            headerStyle: { backgroundColor: '#F3EBDE' },
            headerTitleStyle: { color: '#2B2E35', fontWeight: '700' },
            drawerIcon: ({ color }) => <ClipboardList color={color} size={22} />,
          }}
        />

        <Drawer.Screen
          name="finances"
          options={{
            drawerLabel: 'Fluxo de Caixa',
            headerShown: true,
            title: 'Gestão Financeira do Sítio',
            headerStyle: { backgroundColor: '#F3EBDE' },
            headerTitleStyle: { color: '#2B2E35', fontWeight: '700' },
            drawerIcon: ({ color }) => <DollarSign color={color} size={22} />,
          }}
        />
        <Drawer.Screen
          name="ia-identification"
          options={{
            drawerLabel: 'Identificação por IA',
            headerShown: true,
            title: 'Diagnóstico por Visão Computacional',
            headerStyle: { backgroundColor: '#F3EBDE' },
            headerTitleStyle: { color: '#2B2E35', fontWeight: '700' },
            drawerIcon: ({ color }) => <Cpu color={color} size={22} />,
          }}
        />
        <Drawer.Screen
          name="farm-mapping"
          options={{
            drawerLabel: 'Mapear Roça (GPS)',
            headerShown: true,
            title: 'Mapeamento Topográfico',
            headerStyle: { backgroundColor: '#F3EBDE' },
            headerTitleStyle: { color: '#2B2E35', fontWeight: '700' },
            drawerIcon: ({ color }) => <Map color={color} size={22} />,
          }}
        />
        <Drawer.Screen
          name="profile"
          options={{
            drawerLabel: 'Meu Perfil / Sítio',
            headerShown: true,
            title: 'Configurações de Conta',
            headerStyle: { backgroundColor: '#F3EBDE' },
            headerTitleStyle: { color: '#2B2E35', fontWeight: '700' },
            drawerIcon: ({ color }) => <User color={color} size={22} />,
          }}
        />
      </Drawer>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  drawerScroll: {
    paddingTop: 0, // Zera o preenchimento superior para colar na barra de status do dispositivo
  },
});