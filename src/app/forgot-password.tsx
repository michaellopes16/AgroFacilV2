import { ChevronLeft } from '@tamagui/lucide-icons-2';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Image, NativeSyntheticEvent, StyleSheet, TextInput, TextInputKeyPressEvent } from 'react-native';
import { Button, Input, ScrollView, Text, XStack, YStack } from 'tamagui';

export default function ForgotPasswordScreen() {
  const router = useRouter();
  
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [email, setEmail] = useState('');
  
  const [code, setCode] = useState(['', '', '', '']);
  
  const inputRefs = [
    useRef<TextInput>(null),
    useRef<TextInput>(null),
    useRef<TextInput>(null),
    useRef<TextInput>(null),
  ];

  const handleSendEmail = () => {
    if (email.trim() === '') return;
    console.log('Enviando código de recuperação para:', email);
    setStep('code');
  };

  const handleVerifyCode = () => {
    const fullCode = code.join('');
    console.log('Verificando código digitado:', fullCode);
  };

  const handleCodeChange = (text: string, index: number) => {
    const newCode = [...code];
    newCode[index] = text.slice(-1);
    setCode(newCode);

    if (text !== '' && index < 3) {
      inputRefs[index + 1].current?.focus();
    }
  };

  const handleKeyPress = (e: NativeSyntheticEvent<TextInputKeyPressEvent>, index: number) => {
    if (e.nativeEvent.key === 'Backspace' && code[index] === '' && index > 0) {
      inputRefs[index - 1].current?.focus();
    }
  };

  return (
    <ScrollView 
      flex={1} 
      backgroundColor="$bgBege"
      contentContainerStyle={styles.scrollContainer}
      showsVerticalScrollIndicator={false}
    >
      <YStack 
        flex={1} 
        alignItems="center" 
        justifyContent="center" 
        padding="$4" 
        paddingVertical="$8" 
      >
        
        <XStack width="100%" maxWidth={400} justifyContent="flex-start" marginBottom="$4">
          <Button 
            chromeless 
            padding={0} 
            icon={ChevronLeft} 
            color="$oliva"
            onPress={() => {
              if (step === 'code') {
                setStep('email');
              } else {
                router.back();
              }
            }}
          >
            <Text color="$oliva" fontWeight="600" fontSize="$3">Voltar</Text>
          </Button>
        </XStack>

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
          <YStack space="$6"> 
            
            <YStack space="$3" alignItems="center"> 
              <Image 
                source={require('../assets/logo.png')} 
                style={styles.brandLogo} 
                resizeMode="contain" 
              />
              <Text color="$grafite" fontSize="$6" fontWeight="700" textAlign="center" marginTop="$2">
                {step === 'email' ? 'Recuperar Senha' : 'Digite o Código'}
              </Text>
              <Text color="$gray10" fontSize="$3" textAlign="center" lineHeight={22}>
                {step === 'email' 
                  ? 'Insira o e-mail cadastrado na sua conta para receber o código de verificação.' 
                  : `Enviamos um código de 4 dígitos para o e-mail:\n${email}`
                }
              </Text>
            </YStack>

            {step === 'email' && (
              <YStack space="$5"> 
                <YStack space="$2">
                  <Text color="$grafite" fontWeight="600" fontSize="$3">E-mail</Text>
                  <Input 
                    placeholder="seuemail@agro.com" 
                    placeholderTextColor="#A0A0A0"
                    borderColor="$inputBorder"
                    backgroundColor="$inputBg"
                    color="$grafite"
                    value={email}
                    mt='$2'
                    mb='$4'
                    onChangeText={setEmail}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    size="$4"
                  />
                </YStack>

                <Button 
                  backgroundColor="$brandGreen" 
                  color="white" 
                  fontWeight="700"
                  size="$4"
                  onPress={handleSendEmail}
                  pressStyle={{ opacity: 0.85 }}
                >
                  Enviar Código
                </Button>
              </YStack>
            )}

            {step === 'code' && (
              <YStack space="$6"> 
                
                <XStack space="$5" justifyContent="center" width="100%" paddingVertical="$2">
                  {code.map((digit, index) => (
                    <TextInput
                      key={index}
                      ref={inputRefs[index]}
                      style={[
                        styles.otpInput,
                        digit !== '' ? styles.otpInputActive : styles.otpInputInactive
                      ]}
                      placeholder="0"
                      placeholderTextColor="#D0D0D0"
                      keyboardType="number-pad"
                      maxLength={1}
                      value={digit}
                      onChangeText={(text) => handleCodeChange(text, index)}
                      onKeyPress={(e) => handleKeyPress(e, index)}
                      selectTextOnFocus
                    />
                  ))}
                </XStack>

                <YStack space="$4">
                  <Button 
                    backgroundColor="$brandGreen" 
                    color="white" 
                    fontWeight="700"
                    size="$4"
                    onPress={handleVerifyCode}
                    disabled={code.includes('')}
                    opacity={code.includes('') ? 0.5 : 1}
                    pressStyle={{ opacity: 0.85 }}
                  >
                    Verificar Código
                  </Button>

                  <XStack justifyContent="center" alignItems="center" space="$1" marginTop="$1">
                    <Text color="$gray10" fontSize="$2">Não recebeu o código?</Text>
                    <Button chromeless padding={0} height="auto" onPress={handleSendEmail}>
                      <Text color="$oliva" fontWeight="700" fontSize="$2">Reenviar</Text>
                    </Button>
                  </XStack>
                </YStack>

              </YStack>
            )}

          </YStack>
        </YStack>
      </YStack>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scrollContainer: {
    flexGrow: 1, 
    justifyContent: 'center',
  },
  brandLogo: {
    width: 110, 
    height: 110,
  },
  otpInput: {
    width: 58,
    height: 58,
    borderRadius: 8,
    borderWidth: 2,
    backgroundColor: '#F9F8F4',
    textAlign: 'center',
    fontSize: 24,
    fontWeight: '700',
    color: '#2B2E35',
    marginHorizontal: 4,
  },
  otpInputInactive: {
    borderColor: '#E6DEC9',
  },
  otpInputActive: {
    borderColor: '#3F4E39',
  }
});