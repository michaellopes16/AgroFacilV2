import { PortalProvider } from '@tamagui/portal';
import { Slot, useRouter } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { Platform, StatusBar } from 'react-native';
import { TamaguiProvider, Theme } from 'tamagui';
import { appTheme } from '../styles/theme';

// Impede que a Splash Screen nativa suma sozinha antes da hora
SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const router = useRouter();
  const [isVerifying, setIsVerifying] = useState(true);
  
  useEffect(() => {
    // Esconde a Splash nativa assim que o layout do React Native for montado
    SplashScreen.hideAsync().catch((err) => {
      console.warn("Erro ao esconder a splash nativa:", err);
    });

    async function verificarSessao() {
      try {
        // Busca o ID do usuário guardado no cofre do aparelho
        const usuarioLogado = await SecureStore.getItemAsync('AGROFACIL_USER_ID');
        let storedUserId = null;

            // 🟢 BLINDAGEM MULTIPLATAFORMA
            if (Platform.OS === 'web') {
              // Se for navegador, usa o LocalStorage padrão da Web
              storedUserId = localStorage.getItem('AGROFACIL_USER_ID');
            } else {
              // Se for Celular, usa o cofre nativo
              storedUserId = await SecureStore.getItemAsync('AGROFACIL_USER_ID');
            }
        if (usuarioLogado) {
          console.log('📱 [AgroFácil] Sessão ativa localizada offline:', usuarioLogado);
          // Usuário já logou no passado! Pula o login e vai direto pra Home
          router.replace('/(main)/(tabs)/home');
        } else {
          console.log('📱 [AgroFácil] Nenhuma sessão ativa. Indo para a tela de Login.');
          router.replace('/login');
        }
      } catch (error) {
        console.error('Erro ao ler cofre seguro:', error);
      } finally {
        setIsVerifying(false);
      }
    }
    verificarSessao();
   }, []);

  return (
    <TamaguiProvider config={appTheme}>
      <Theme name="light">
        <StatusBar barStyle="dark-content" backgroundColor="#F3EBDE" />     
        <PortalProvider>
           <Slot />
        </PortalProvider>
      </Theme>
    </TamaguiProvider>
  );
}