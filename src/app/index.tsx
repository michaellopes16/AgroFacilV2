import { useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Animated, Dimensions, Image, StyleSheet } from 'react-native';
import { Text, YStack } from 'tamagui';

const { width } = Dimensions.get('window');

export default function SplashScreen() {
  const router = useRouter();
  
  // Valores iniciais para as animações (Opacidade e Escala)
  const fadeAnim = useRef(new Animated.Value(0)).current;  // Começa invisível (0)
  const scaleAnim = useRef(new Animated.Value(0.85)).current; // Começa 15% menor

  useEffect(() => {
    // Executa a animação de Fade-In e Escala em paralelo
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 1200, // 1.2 segundos para surgir completamente
        useNativeDriver: true,
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 5, // Controla o "amortecimento" do efeito de crescimento
        useNativeDriver: true,
      }),
    ]).start();

    // Aguarda os 3 segundos solicitados e navega para a tela de Login
    const timer = setTimeout(() => {
      // Substitui a rota atual para que o usuário não consiga "voltar" para a Splash pelo botão físico do celular
      router.replace('/login'); 
    }, 5000);

    return () => clearTimeout(timer);
  }, []);

  return (
    <YStack 
      flex={1} 
      bg="$bgBege" // Usa o mesmo fundo bege oficial do seu app
      alignItems="center" 
      justifyContent="center"
      padding="$4"
    >
      {/* Container animado que envolve a logo e o texto */}
      <Animated.View 
        style={[
          styles.animatedContainer, 
          { 
            opacity: fadeAnim, 
            transform: [{ scale: scaleAnim }] 
          }
        ]}
      >
        <Image 
          source={require('../assets/logo.png')} 
          style={styles.logo}
          resizeMode="contain"
        />
        
        <Text 
          color="$oliva" 
          fontWeight="700" 
          fontSize="$6" 
          letterSpacing={1}
          marginTop="$4"
          textAlign="center"
        >
          AgroFácil
        </Text>
        
        <Text 
          color="$gray10" 
          fontSize="$2" 
          fontWeight="500"
          marginTop="$1"
          letterSpacing={0.5}
        >
          Planejamento que dá frutos
        </Text>
      </Animated.View>
    </YStack>
  );
}

const styles = StyleSheet.create({
  animatedContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    width: width * 0.8,
  },
  logo: {
    width: 200,
    height: 200,
  },
});