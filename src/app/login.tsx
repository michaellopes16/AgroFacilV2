// src/app/login.tsx
import { Eye, EyeOff } from '@tamagui/lucide-icons-2';
import { useRouter } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { useState } from 'react';
import { Alert, Image, Platform, StyleSheet, TextInput, useWindowDimensions } from 'react-native';
import { Button, Input, ScrollView, Separator, Spinner, Text, XStack, YStack } from 'tamagui';

// 🔌 Importações do Firebase Auth Real
import { auth } from '@/config/firebase';
import { signInWithEmailAndPassword } from 'firebase/auth';

// 🔌 Importação do Sincronismo para inicializar o banco no clique do login
import { sincronizarBanco } from '@/model/sync';

// 🟩 COMPONENTE ISOLADO FORA DO ESCOPO PRINCIPAL PARA EVITAR QUEBRA DE FOCO
interface LoginFormProps {
  email: string;
  setEmail: (text: string) => void;
  password: string;
  setPassword: (text: string) => void;
  isPasswordHidden: boolean;
  setIsPasswordHidden: (value: boolean) => void;
  handleLogin: () => void;
  handleGoogleLogin: () => void;
  GoogleIcon: () => JSX.Element;
  router: any;
  isLoggingIn: boolean; 
}

function LoginFormRender({
  email,
  setEmail,
  password,
  setPassword,
  isPasswordHidden,
  setIsPasswordHidden,
  handleLogin,
  handleGoogleLogin,
  GoogleIcon,
  router,
  isLoggingIn,
}: LoginFormProps) {
  return (
    <YStack 
      backgroundColor="white" 
      elevation="$3" 
      borderRadius="$4" 
      padding="$6" 
      width="100%" 
      maxWidth={400}
      shadowColor="$grafite"
      shadowRadius={12}
      shadowOpacity={0.06}
    >
      <YStack space="$5">
        
        {/* Bloco de Boas-vindas */}
        <YStack space="$2">
          <Text color="$grafite" fontSize="$7" fontWeight="700" mb="$4">
            Bem-vindo de volta!
          </Text>
        </YStack>

        {/* Bloco dos Campos de Entrada (E-mail e Senha) */}
        <YStack space="$4">
          
          {/* Campo: E-mail */}
          <YStack space="$2">
            <Text color="$grafite" fontWeight="600" fontSize="$3">E-mail</Text>
            <Input 
              placeholder="seuemail@agro.com" 
              placeholderTextColor="#A0A0A0"
              borderColor="$inputBorder"
              bg="$inputBg"
              color="$grafite"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              size="$4" 
              disabled={isLoggingIn} 
            />
          </YStack>

          {/* Campo: Senha */}
          <YStack space="$2">
            <Text color="$grafite" fontWeight="600" fontSize="$3">Senha</Text>
            
            <XStack 
              borderColor="$inputBorder"
              borderWidth={1}
              bg="$inputBg"
              borderRadius="$2"
              alignItems="center"
              paddingRight="$3"
              width="100%"
              opacity={isLoggingIn ? 0.6 : 1}
            >
              <YStack flex={1}>
                <TextInput 
                  style={styles.nativePasswordInput}
                  placeholder="Digite sua senha" 
                  placeholderTextColor="#A0A0A0"
                  secureTextEntry={isPasswordHidden}
                  value={password}
                  onChangeText={setPassword}
                  editable={!isLoggingIn} 
                />
              </YStack>
              
              <Button
                chromeless
                padding={0}
                height="auto"
                onPress={() => setIsPasswordHidden(!isPasswordHidden)}
                pressStyle={{ opacity: 0.7 }}
                color="$oliva"
                icon={isPasswordHidden ? EyeOff : Eye} 
                disabled={isLoggingIn}
              />
            </XStack>

            {/* Botão Esqueci a senha */}
            <XStack justifyContent="flex-end" width="100%" marginTop="$1">
              <Button 
                chromeless 
                padding={0} 
                height="auto"
                onPress={() => router.push('/forgot-password')}
                disabled={isLoggingIn}
              >
                <Text color="$terracota" fontSize="$2" fontWeight="500">
                  Esqueceu a senha?
                </Text>
              </Button>
            </XStack>
          </YStack>

        </YStack>
        
        {/* Botões de Ação */}
        <YStack space="$4">
          <Button 
            backgroundColor={isLoggingIn ? "$gray8" : "$brandGreen"} 
            color="white" 
            fontWeight="700"
            size="$4"
            onPress={handleLogin}
            pressStyle={{ opacity: 0.85 }}
            disabled={isLoggingIn} 
            icon={isLoggingIn ? <Spinner color="white" /> : undefined}
          >
            {isLoggingIn ? "Sincronizando Banco..." : "Entrar no Sistema"}
          </Button>

          {/* Divisor de seção */}
          <XStack alignItems="center" space="$3" paddingVertical="$1">
            <Separator borderColor="$inputBorder" flex={1} />
            <Text color="$gray9" fontSize="$2" fontWeight="500" mb="$2" mt="$2">
              ou entre com
            </Text>
            <Separator borderColor="$inputBorder" flex={1} />
          </XStack>

          {/* Botão Google */}
          <Button 
            backgroundColor="white"
            borderColor="$inputBorder"
            borderWidth={1}
            color="$grafite" 
            fontWeight="600"
            size="$4"
            icon={GoogleIcon}
            onPress={handleGoogleLogin}
            pressStyle={{ backgroundColor: '$gray2', opacity: 0.9 }}
            disabled={isLoggingIn}
          >
            Entrar com o Google
          </Button>
        </YStack>

        {/* Rodapé: Criar Conta */}
        <XStack justifyContent="center" alignItems="center" space="$1" marginTop="$2">
          <Text color="$gray10" fontSize="$3">Novo por aqui?</Text>
          <Button 
            chromeless 
            padding={0} 
            height="auto"
            onPress={() => router.push('/register')}
            disabled={isLoggingIn}
          >
            <Text color="$oliva" fontWeight="700" fontSize="$3">
              Criar uma conta
            </Text>
          </Button>
        </XStack>

      </YStack>
    </YStack>
  );
}

// 🟩 COMPONENTE DA TELA PRINCIPAL
export default function LoginScreen() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isPasswordHidden, setIsPasswordHidden] = useState(true);
  const [isLoggingIn, setIsLoggingIn] = useState(false); 

  const { width } = useWindowDimensions();
  const isMobileLayout = width < 768;

  // 📢 Função Auxiliar para Disparar Alertas de Forma Híbrida (Web e Mobile)
  const exibirAlerta = (titulo: string, mensagem: string) => {
    if (Platform.OS === 'web') {
      window.alert(`${titulo}: ${mensagem}`);
    } else {
      Alert.alert(titulo, mensagem);
    }
  };

  // 🔐 Autenticação e Sincronismo Real por ID Único do Firebase Auth
  const handleLogin = async () => {
    if (!email.trim() || !password.trim()) {
      exibirAlerta('Atenção', 'Por favor, preencha todos os campos.');
      return;
    }

    const emailLimpo = email.toLowerCase().trim();
    console.log('🌿 [AgroFácil] Iniciando login real via Firebase Auth para:', emailLimpo);

    setIsLoggingIn(true);

    try {
      // 1. 🔥 Valida o e-mail e a senha diretamente nos servidores do Firebase
      const userCredential = await signInWithEmailAndPassword(auth, emailLimpo, password);
      
      // 2. Captura o UID legítimo e definitivo retornado pelo provedor de identidade
      const userIdObtido = userCredential.user.uid;
      console.log('✅ [AgroFácil Auth] Autenticado com sucesso. UID:', userIdObtido);

      // 3. Escreve a sessão local de forma híbrida e resiliente (Web / Mobile)
      if (Platform.OS === 'web') {
        localStorage.setItem('AGROFACIL_USER_ID', userIdObtido);
      } else {
        await SecureStore.setItemAsync('AGROFACIL_USER_ID', userIdObtido);
      }
      console.log('📱 [AgroFácil] Cache de sessão offline consolidado.');
      
      // 4. 📥 Dispara a sincronização descendente baseada estritamente nesse ID para atualizar o SQLite local
      // 🟢 AJUSTE: Protegendo a sincronização para não bloquear o acesso em caso de erro de rede
      try {
        console.log('📥 [AgroFácil Sync] Roteando pull relacional do Neon...');
        await sincronizarBanco(userIdObtido);
      } catch (syncError) {
        console.warn('⚠️ Sincronização offline ou servidor inacessível, entrando em modo cache.', syncError);
      }

      // 5. Redireciona o produtor para a Home limpa
      router.replace('/(main)/(tabs)/home');

    } catch (error: any) {
      console.error('❌ Erro no fluxo de autenticação/sincronismo:', error);
      
      // Tratamento amigável das exceções estruturais do Firebase Auth
      let mensagemErro = 'Falha interna ao tentar processar o acesso.';
      
      if (
        error?.code === 'auth/invalid-credential' || 
        error?.code === 'auth/wrong-password' || 
        error?.code === 'auth/user-not-found'
      ) {
        mensagemErro = 'E-mail ou senha incorretos.';
      } else if (error?.code === 'auth/invalid-email') {
        mensagemErro = 'O formato do e-mail digitado é inválido.';
      } else if (error?.code === 'auth/user-disabled') {
        mensagemErro = 'Esta conta de produtor foi suspensa pelo administrador.';
      } else if (error?.message && error.message.includes('fetch')) {
        mensagemErro = 'Falha de rede. Verifique sua conexão com a internet.';
      }

      exibirAlerta('Erro de Acesso', mensagemErro);
      console.log('🛑 DETALHES DO ERRO FIREBASE:', JSON.stringify(error, null, 2));
      console.log('🛑 MENSAGEM DO ERRO:', error.message);
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleGoogleLogin = () => {
    console.log('Autenticando com o Google');
  };

  const GoogleIcon = () => (
    <Image 
      source={require('../assets/google.png')} 
      style={styles.googleIconImage}
      resizeMode="contain"
    />
  );

  if (isMobileLayout) {
    return (
      <ScrollView 
        flex={1} 
        backgroundColor="$bgBege"
        contentContainerStyle={styles.scrollContainer}
        showsVerticalScrollIndicator={false}
      >
        <YStack flex={1} alignItems="center" justifyContent="center" padding="$4" paddingVertical="$8">
          <YStack alignItems="center" space="$3" marginBottom="$6">
            <Image 
              source={require('../assets/logo.png')} 
              style={styles.brandLogo}
              resizeMode="contain"
            />
            <Text color="$oliva" fontWeight="600" fontSize="$4" letterSpacing={0.5}>
              Planejamento que dá frutos
            </Text>
          </YStack>

          <LoginFormRender 
            email={email} setEmail={setEmail}
            password={password} setPassword={setPassword}
            isPasswordHidden={isPasswordHidden} setIsPasswordHidden={setIsPasswordHidden}
            handleLogin={handleLogin} handleGoogleLogin={handleGoogleLogin}
            GoogleIcon={GoogleIcon} router={router}
            isLoggingIn={isLoggingIn} 
          />
        </YStack>
      </ScrollView>
    );
  }

  return (
    <XStack flex={1} style={styles.desktopContainer} backgroundColor="$bgBege">
      <YStack flex={1.2} backgroundColor="$oliva" padding="$8" justifyContent="center" alignItems="center" position="relative" overflow="hidden">
        <Image source={require('../assets/imagebg.png')} style={styles.webBannerBackground} resizeMode="cover" />
        <YStack position="absolute" top={0} left={0} right={0} bottom={0} backgroundColor="rgba(63, 78, 57, 0.85)" zIndex={1} />
        <YStack space="$4" maxWidth={480} alignItems="center" zIndex={10}>
          <Text color="white" fontSize="$9" fontWeight="800" letterSpacing={1} textAlign="center">AgroFácil</Text>
          <Text color="#F3EBDE" fontSize="$4" textAlign="center" opacity={0.9} lineHeight={26}>
            Gerencie sua propriedade com inteligência. Controle as fases fenológicas, otimize o manejo nutricional e maximize a produtividade de seus plantios de Goiaba e Maracujá de forma simplificada.
          </Text>
        </YStack>
      </YStack>

      <YStack flex={1} justifyContent="center" alignItems="center" padding="$6" backgroundColor="$bgBege">
        <Image source={require('../assets/logo.png')} style={{ width: 90, height: 90, marginBottom: 20 }} resizeMode="contain" />
        <LoginFormRender 
          email={email} setEmail={setEmail}
          password={password} setPassword={setPassword}
          isPasswordHidden={isPasswordHidden} setIsPasswordHidden={setIsPasswordHidden}
          handleLogin={handleLogin} handleGoogleLogin={handleGoogleLogin}
          GoogleIcon={GoogleIcon} router={router}
          isLoggingIn={isLoggingIn} 
        />
      </YStack>
    </XStack>
  );
}

const styles = StyleSheet.create({
  scrollContainer: {
    flexGrow: 1, 
    justifyContent: 'center',
  },
  brandLogo: {
    width: 160, 
    height: 160,
  },
  googleIconImage: {
    width: 20, 
    height: 20, 
    marginRight: 8,
  },
  nativePasswordInput: {
    flex: 1,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 16,
    color: '#2B2E35', 
  },
  webBannerBackground: {
    width: '100%',
    height: '100%',
    position: 'absolute',
    top: 0,
    left: 0,
    opacity: 0.9,
  },
  desktopContainer: {
    height: Platform.OS === 'web' ? '100vh' : '100%',
  }
});