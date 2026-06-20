// src/app/register.tsx
import { ChevronLeft, Eye, EyeOff } from '@tamagui/lucide-icons-2';
import * as Crypto from 'expo-crypto';
import { useRouter } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { useState } from 'react';
import { Alert, Image, Platform, StyleSheet, TextInput, TouchableOpacity } from 'react-native';
import { Button, Input, ScrollView, Spinner, Text, XStack, YStack } from 'tamagui';

// 🔌 Importações do Firebase Auth Real
import { auth } from '@/config/firebase';
import { createUserWithEmailAndPassword } from 'firebase/auth';

// 🔌 Importações do Banco de Dados e Sincronismo
import { database } from '@/model/database';
import { sincronizarBanco } from '@/model/sync';

interface Culture {
  id: string;
  name: string;
  image: any; 
}

const AVAILABLE_CULTURES: Culture[] = [
  { id: 'goiaba', name: 'Goiaba', image: require('../assets/logo.png') },
  { id: 'maracuja', name: 'Maracujá', image: require('../assets/logo.png') },
  { id: 'manga', name: 'Manga', image: require('../assets/logo.png') },
];

export default function RegisterScreen() {
  const router = useRouter();

  // Estados dos Campos
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [document, setDocument] = useState(''); 
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [farmName, setFarmName] = useState('');
  const [selectedCulture, setSelectedCulture] = useState<string>(AVAILABLE_CULTURES[0]?.id || '');

  // Estados de visibilidade das senhas e loader
  const [isPasswordHidden, setIsPasswordHidden] = useState(true);
  const [isConfirmPasswordHidden, setIsConfirmPasswordHidden] = useState(true);
  const [isRegistering, setIsRegistering] = useState(false);

  // 📢 Função Auxiliar para Alertas Híbridos (Web e Mobile)
  const exibirAlerta = (titulo: string, mensagem: string) => {
    if (Platform.OS === 'web') {
      window.alert(`${titulo}: ${mensagem}`);
    } else {
      Alert.alert(titulo, mensagem);
    }
  };

  // 📝 Core da Persistência Isolada Conectada ao Firebase Auth
  async function executarCadastroReal() {
    // 1. Validações básicas de preenchimento
    if (!username.trim() || !email.trim() || !password.trim() || !farmName.trim() || !document.trim()) {
      exibirAlerta('Atenção', 'Por favor, preencha todos os campos obrigatórios.');
      return;
    }

    if (password !== confirmPassword) {
      exibirAlerta('Erro', 'As senhas digitadas não coincidem.');
      return;
    }

    if (password.length < 6) {
      exibirAlerta('Atenção', 'A senha deve conter no mínimo 6 caracteres.');
      return;
    }

    setIsRegistering(true);
    const emailLimpo = email.toLowerCase().trim();

    try {
      console.log('🔥 [AgroFácil Auth] Criando conta no Firebase para:', emailLimpo);
      
      // 1. Cria as credenciais na nuvem segura do Firebase
      const userCredential = await createUserWithEmailAndPassword(auth, emailLimpo, password);
      
      // 🌟 Capturamos o UID real gerado pelo Firebase para servir de ID Primário
      const idUsuarioUID = userCredential.user.uid;
      console.log('✅ [AgroFácil Auth] Conta criada na nuvem. UID atribuído:', idUsuarioUID);

      const timestampAtual = Date.now();
      const idPropriedadeUUID = Crypto.randomUUID();
      const idCultivoUUID = Crypto.randomUUID();

      console.log('🌿 [AgroFácil] Inicializando transação estrutural no banco local com chaves Snake_Case...');

      // 2. Executa a escrita atômica local vinculando tudo ao UID mapeado pelo schema
      await database.write(async () => {
        // Perfil do Usuário
        await database.get('users').create((novoPerfil: any) => {
          novoPerfil._raw.id = idUsuarioUID; 
          novoPerfil.name = username.trim();
          novoPerfil.email = emailLimpo;
          novoPerfil.property_name = farmName.trim(); 
          novoPerfil.document = document.trim();
          novoPerfil.createdAt = timestampAtual;
          novoPerfil.updatedAt = timestampAtual;
        });

        // Propriedade vinculada
        await database.get('properties').create((novaPropriedade: any) => {
          novaPropriedade._raw.id = idPropriedadeUUID;
          novaPropriedade.user_id = idUsuarioUID; 
          novaPropriedade.name = farmName.trim();
          novaPropriedade.location_description = 'Cadastrado no login inicial'; 
          novaPropriedade.createdAt = timestampAtual;
          novaPropriedade.updatedAt = timestampAtual;
        });

        // Cultivo Inicial automatizado
        await database.get('crops').create((novoCultivo: any) => {
          novoCultivo._raw.id = idCultivoUUID;
          novoCultivo.user_id = idUsuarioUID; 
          novoCultivo.property_id = idPropriedadeUUID; 
          novoCultivo.title = `Plantio Inicial de ${AVAILABLE_CULTURES.find(c => c.id === selectedCulture)?.name || 'Cultura'}`;
          novoCultivo.culture = selectedCulture;
          novoCultivo.phase = 'Implantação';
          novoCultivo.progress = 0.0;
          novoCultivo.createdAt = timestampAtual;
          novoCultivo.updatedAt = timestampAtual;
        });
      });

      console.log('✅ [AgroFácil] Sucesso na gravação do SQLite local.');

      // 3. Consolida o cache da sessão local baseado na plataforma
      if (Platform.OS === 'web') {
        localStorage.setItem('AGROFACIL_USER_ID', idUsuarioUID);
      } else {
        await SecureStore.setItemAsync('AGROFACIL_USER_ID', idUsuarioUID);
      }
      console.log('📱 [AgroFácil] Cache de sessão offline consolidado.');

      // 4. 🔥 Dispara a sincronização e aguarda a conclusão do Push antes de mudar de tela
      console.log('📤 [AgroFácil Sync] Enviando dados estruturais iniciais para o Neon...');
      try {
        await sincronizarBanco(idUsuarioUID);
        console.log('✅ [AgroFácil Sync] Sincronização de cadastro finalizada com sucesso!');
        
        exibirAlerta('Sucesso!', 'Sua conta foi configurada. Pronto para planejar os plantios!');
        router.replace('/(main)/(tabs)/home');
      } catch (syncError: any) {
        console.error('⚠️ Falha no Push inicial do Neon:', syncError);
        
        // 🛡️ Segunda Camada de Proteção: Trata erro de e-mail duplicado vindo da constraint do Postgres (Neon)
        if (
          syncError?.message?.includes('23505') || 
          syncError?.message?.includes('already exists') || 
          JSON.stringify(syncError).includes('23505')
        ) {
          exibirAlerta('E-mail já cadastrado', 'Este endereço de e-mail já está associado a outra propriedade no nosso sistema.');
        } else {
          // Se for apenas um erro comum de falta de internet (offline), o pilar offline-first herda o fluxo
          console.warn('Produtor registrou sem sinal de internet. Prosseguindo em modo offline...');
          exibirAlerta('Sucesso!', 'Sua conta foi configurada localmente. Os dados serão sincronizados assim que houver internet!');
          router.replace('/(main)/(tabs)/home');
        }
      }

    } catch (error: any) {
      console.error('❌ Erro detectado no escopo de cadastro:', error);
      
      let mensagemErro = 'Não foi possível concluir seu cadastro.';
      
      // 🛡️ Primeira Camada de Proteção: Trava nativa do Firebase Auth
      if (error?.code === 'auth/email-already-in-use' || error?.message?.includes('email-already-in-use')) {
        mensagemErro = 'Este endereço de e-mail já está sendo utilizado por outra conta de produtor.';
      } else if (error?.code === 'auth/invalid-email') {
        mensagemErro = 'O formato do e-mail digitado não é válido.';
      } else if (error?.code === 'auth/weak-password') {
        mensagemErro = 'Escolha uma senha mais forte (mínimo 6 caracteres).';
      }

      exibirAlerta('Falha no Cadastro', mensagemErro);
    } finally {
      setIsRegistering(false);
    }
  }

  const handleRegister = () => {
    console.log('Button clicado - Iniciando cadastro real...');
    executarCadastroReal();
  };

  return (
    <ScrollView 
      flex={1} 
      backgroundColor="$bgBege"
      contentContainerStyle={styles.scrollContainer}
      showsVerticalScrollIndicator={false}
    >
      <YStack flex={1} alignItems="center" justifyContent="center" padding="$4" paddingVertical="$6">
        
        {/* Botão de Voltar */}
        <XStack width="100%" maxWidth={400} justifyContent="flex-start" marginBottom="$3" mb="$6">
          <Button 
            chromeless 
            padding={0} 
            icon={ChevronLeft} 
            color="$oliva"
            onPress={() => router.back()}
            disabled={isRegistering}
          >
            <Text color="$oliva" fontWeight="600">Voltar para o Login</Text>
          </Button>
        </XStack>

        {/* Formulário de Cadastro */}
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
          opacity={isRegistering ? 0.8 : 1}
        >
          <YStack space="$5">
            
            {/* Cabeçalho Interno */}
            <YStack space="$1">
              <Text color="$grafite" fontSize="$6" fontWeight="700">
                Criar Nova Conta
              </Text>
              <Text color="$gray10" fontSize="$3">
                Insira os dados da sua propriedade para começar.
              </Text>
            </YStack>

            {/* Campos do Formulário */}
            <YStack space="$4">
              
              {/* Campo: Nome de usuário */}
              <YStack space="$1.5">
                <Text color="$grafite" fontWeight="600" fontSize="$3">Nome de usuário</Text>
                <Input 
                  placeholder="Seu nome ou apelido" 
                  placeholderTextColor="#A0A0A0"
                  borderColor="$inputBorder"
                  backgroundColor="$inputBg"
                  color="$grafite"
                  value={username}
                  onChangeText={setUsername}
                  disabled={isRegistering}
                />
              </YStack>

              {/* Campo: E-mail */}
              <YStack space="$1.5">
                <Text color="$grafite" fontWeight="600" fontSize="$3">E-mail</Text>
                <Input 
                  placeholder="seuemail@agro.com" 
                  placeholderTextColor="#A0A0A0"
                  borderColor="$inputBorder"
                  backgroundColor="$inputBg"
                  color="$grafite"
                  value={email}
                  onChangeText={setEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  disabled={isRegistering}
                />
              </YStack>

              {/* Campo: CPF ou CNPJ */}
              <YStack space="$1.5">
                <Text color="$grafite" fontWeight="600" fontSize="$3">CPF ou CNPJ</Text>
                <Input 
                  placeholder="000.000.000-00" 
                  placeholderTextColor="#A0A0A0"
                  borderColor="$inputBorder"
                  backgroundColor="$inputBg"
                  color="$grafite"
                  value={document}
                  onChangeText={setDocument}
                  keyboardType="numeric"
                  disabled={isRegistering}
                />
              </YStack>

              {/* Campo: Senha */}
              <YStack space="$1.5">
                <Text color="$grafite" fontWeight="600" fontSize="$3">Senha</Text>
                <XStack borderColor="$inputBorder" borderWidth={1} backgroundColor="$inputBg" borderRadius="$2" alignItems="center" paddingRight="$3" width="100%">
                  <YStack flex={1}>
                    <TextInput 
                      style={styles.nativePasswordInput}
                      placeholder="Crie uma senha forte" 
                      placeholderTextColor="#A0A0A0"
                      secureTextEntry={isPasswordHidden}
                      value={password}
                      onChangeText={setPassword}
                      editable={!isRegistering}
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
                    disabled={isRegistering}
                  />
                </XStack>
              </YStack>

              {/* Campo: Repetir senha */}
              <YStack space="$1.5">
                <Text color="$grafite" fontWeight="600" fontSize="$3">Repetir senha</Text>
                <XStack borderColor="$inputBorder" borderWidth={1} backgroundColor="$inputBg" borderRadius="$2" alignItems="center" paddingRight="$3" width="100%">
                  <YStack flex={1}>
                    <TextInput 
                      style={styles.nativePasswordInput}
                      placeholder="Confirme sua senha" 
                      placeholderTextColor="#A0A0A0"
                      secureTextEntry={isConfirmPasswordHidden}
                      value={confirmPassword}
                      onChangeText={setConfirmPassword}
                      editable={!isRegistering}
                    />
                  </YStack>
                  <Button
                    chromeless
                    padding={0}
                    height="auto"
                    onPress={() => setIsConfirmPasswordHidden(!isConfirmPasswordHidden)}
                    pressStyle={{ opacity: 0.7 }}
                    color="$oliva"
                    icon={isConfirmPasswordHidden ? EyeOff : Eye} 
                    disabled={isRegistering}
                  />
                </XStack>
              </YStack>

              {/* Campo: Nome do plantio - Fazenda */}
              <YStack space="$1.5">
                <Text color="$grafite" fontWeight="600" fontSize="$3">Nome do plantio - Fazenda</Text>
                <Input 
                  placeholder="Ex: Sítio Coqueiros / Fazenda Mandacaru" 
                  placeholderTextColor="#A0A0A0"
                  borderColor="$inputBorder"
                  backgroundColor="$inputBg"
                  color="$grafite"
                  value={farmName}
                  onChangeText={setFarmName}
                  disabled={isRegistering}
                />
              </YStack>

              {/* Campo: Cultura Inicial */}
              <YStack space="$2.5">
                <Text color="$grafite" fontWeight="600" fontSize="$3">Cultura inicial</Text>
                
                <XStack space="$4" flexWrap="wrap" justifyContent="flex-start" alignItems="center" paddingVertical="$2">
                  {AVAILABLE_CULTURES.map((culture) => {
                    const isSelected = selectedCulture === culture.id;
                    
                    return (
                      <TouchableOpacity 
                        key={culture.id}
                        style={styles.radioOption} 
                        onPress={() => !isRegistering && setSelectedCulture(culture.id)}
                        activeOpacity={0.8}
                        disabled={isRegistering}
                      >
                        <YStack style={[styles.radioButtonOuter, isSelected && styles.radioSelectedOuter]}>
                          {isSelected && <YStack style={styles.radioButtonInner} />}
                        </YStack>
                        <Image source={culture.image} style={styles.cultureIcon} resizeMode="contain" />
                        <Text color="$grafite" fontWeight="600" fontSize="$3">{culture.name}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </XStack>
              </YStack>

            </YStack>

            {/* Botão Cadastrar */}
            <Button 
              backgroundColor={isRegistering ? "$gray8" : "$brandGreen"} 
              color="white" 
              fontWeight="700"
              size="$4"
              marginTop="$2"
              onPress={handleRegister}
              pressStyle={{ opacity: 0.85 }}
              disabled={isRegistering}
              icon={isRegistering ? <Spinner color="white" /> : undefined}
            >
              {isRegistering ? "Configurando Conta..." : "Cadastrar"}
            </Button>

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
  nativePasswordInput: {
    flex: 1,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 16,
    color: '#2B2E35', 
  },
  radioOption: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    marginRight: 4,
  },
  radioButtonOuter: {
    height: 20,
    width: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#E6DEC9', 
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  radioSelectedOuter: {
    borderColor: '#3F4E39', 
  },
  radioButtonInner: {
    height: 10,
    width: 10,
    borderRadius: 5,
    backgroundColor: '#3F4E39', 
  },
  cultureIcon: {
    width: 32,
    height: 32,
    marginRight: 6,
  },
});