import { AlertCircle, Calendar, Camera, CheckCircle, Cpu, FlaskConical, Leaf, RefreshCw, Trash2, Upload } from '@tamagui/lucide-icons-2';
import * as Crypto from 'expo-crypto';
import * as ImagePicker from 'expo-image-picker';
import * as SecureStore from 'expo-secure-store';
import { useEffect, useState } from 'react';
import { Alert, Image, Platform, ScrollView, StyleSheet, useWindowDimensions } from 'react-native';
import { Button, Card, Spinner, Text, XStack, YStack } from 'tamagui';

import { database, IaDiagnostic } from '@/model/database';
import { sincronizarBanco } from '@/model/sync';
import { Q } from '@nozbe/watermelondb';

interface IADataResult {
  culture: string;
  detectedPhase: string;
  confidence: string;
  recommendation: string;
  fertilizerType: string;
  fertilizerAmount: string;
  insecticideType: string;
}

export default function IAIdentificationScreen() {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 1024;

  const [userId, setUserId] = useState<string>('');
  const [historyList, setHistoryList] = useState<IaDiagnostic[]>([]);

  const [imageUri, setImageUri] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<IADataResult | null>(null);

  // 1. Carrega o usuário logado
  useEffect(() => {
    async function loadUser() {
      const id = Platform.OS === 'web' 
        ? localStorage.getItem('AGROFACIL_USER_ID') 
        : await SecureStore.getItemAsync('AGROFACIL_USER_ID');
      setUserId(id || 'd8e7a334-3d7b-497d-b941-6c2e4c2ed3e8');
    }
    loadUser();
  }, []);

  // 2. Ouve a tabela de diagnósticos em tempo real
  useEffect(() => {
    if (!userId) return;
    const historyQuery = database.get<IaDiagnostic>('ia_diagnostics').query(Q.where('user_id', userId));
    const sub = historyQuery.observe().subscribe(setHistoryList);
    return () => sub.unsubscribe();
  }, [userId]);

  // 📸 Captura Híbrida
  const handlePickImage = async () => {
    setResult(null);
    let pickerResult;

    if (Platform.OS === 'web') {
      pickerResult = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        quality: 1,
      });
    } else {
      const permissionResult = await ImagePicker.requestCameraPermissionsAsync();
      if (!permissionResult.granted) {
        alert('Precisamos da permissão da câmera para realizar a captura em campo!');
        return;
      }
      pickerResult = await ImagePicker.launchCameraAsync({
        allowsEditing: true,
        aspect: [4, 3],
        quality: 1,
      });
    }

    if (!pickerResult.canceled && pickerResult.assets && pickerResult.assets.length > 0) {
      setImageUri(pickerResult.assets[0].uri);
    }
  };

  // 🤖 Simulação de IA + Salvamento no Banco
  const handleAnalyzeImage = () => {
    if (!imageUri) return;
    setLoading(true);

    setTimeout(async () => {
      setLoading(false);
      
      const analysisData: IADataResult = {
        culture: 'Goiaba',
        detectedPhase: 'Florescimento (Botão Floral)',
        confidence: '94.8%',
        fertilizerType: 'Sulfato de Amônio + Cloreto de Potássio',
        fertilizerAmount: '150g por planta (diluído ou projeção da copa)',
        insecticideType: 'Ciproconazol / Azoxistrobina (Preventivo polinizadores)',
        recommendation: 'Fase crítica para prevenção de ferrugem e cercosporiose. Evite produtos altamente tóxicos de amplo espectro nesta janela para não repelir ou afetar as abelhas polinizadoras.',
      };

      setResult(analysisData);

      // 🟢 SALVANDO NO BANCO DE DADOS
      try {
        const today = new Date();
        const formattedDate = `${String(today.getDate()).padStart(2, '0')}/${String(today.getMonth() + 1).padStart(2, '0')}/${today.getFullYear()}`;
        
        await database.write(async () => {
          await database.get<IaDiagnostic>('ia_diagnostics').create((record) => {
            record._raw.id = Crypto.randomUUID();
            record._raw.user_id = userId;
            record._raw.culture = analysisData.culture;
            record._raw.confidence_score = 94.8;
            record._raw.local_photo_uri = imageUri;
            record._raw.date_string = formattedDate;
            
            // Empacota todos os detalhes ricos em JSON dentro de diagnostic_result
            record._raw.diagnostic_result = JSON.stringify(analysisData);
            
            record._raw.created_at = Date.now();
            record._raw.updated_at = Date.now();
          });
        });

        sincronizarBanco(userId).catch(console.error);
      } catch (error) {
        console.error('Erro ao salvar diagnóstico:', error);
      }
    }, 2500);
  };

  const handleReset = () => {
    setImageUri(null);
    setResult(null);
  };

  // 🟢 DELETAR DO HISTÓRICO
  const handleDeleteHistory = async (item: IaDiagnostic) => {
    const executarDelecao = async () => {
      try {
        await database.write(async () => {
          await item.markAsDeleted();
        });
        sincronizarBanco(userId).catch(console.error);
      } catch (error) {
        console.error('Erro ao excluir histórico:', error);
      }
    };

    if (Platform.OS === 'web') {
      if (window.confirm('Deseja remover este diagnóstico do histórico?')) executarDelecao();
    } else {
      Alert.alert('Excluir Diagnóstico', 'Deseja remover do histórico?', [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Excluir', style: 'destructive', onPress: executarDelecao }
      ]);
    }
  };

  // Ordena histórico do mais recente
  const sortedHistory = [...historyList].sort((a, b) => {
    return ((b as any)._raw.created_at || 0) - ((a as any)._raw.created_at || 0);
  });

  return (
    <XStack flex={1} backgroundColor="#F3EBDE">
      <ScrollView style={styles.container} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <YStack space="$5" width="100%" maxWidth={isDesktop ? 700 : undefined} alignSelf="center">
          
          <YStack space="$1">
            <Text color="$grafite" fontSize="$5" fontWeight="700">Diagnóstico Inteligente (IA)</Text>
            <Text color="$gray10" fontSize="$2">Identifique a fenofase por foto e obtenha o manejo recomendado na hora</Text>
          </YStack>

          {/* ÁREA DE CAPTURA */}
          {!imageUri ? (
            <Card backgroundColor="white" padding="$8" borderRadius="$4" elevation="$1" alignItems="center" justifyContent="center" borderStyle="dashed" borderWidth={2} borderColor="#E6DEC9" minHeight={300} onPress={handlePickImage} pressStyle={{ opacity: 0.8 }}>
              <YStack space="$3" alignItems="center">
                <YStack backgroundColor="$inputBg" padding="$4" borderRadius={50}>
                  {Platform.OS === 'web' ? <Upload size={32} color="#3F4E39" /> : <Camera size={32} color="#3F4E39" />}
                </YStack>
                <Text color="$grafite" fontWeight="700" fontSize="$4" textAlign="center">
                  {Platform.OS === 'web' ? 'Clique para carregar uma imagem' : 'Toque para abrir a câmera'}
                </Text>
                <Text color="$gray10" fontSize="$2" textAlign="center">Tire uma foto limpa das folhas ou frutos do pomar</Text>
              </YStack>
            </Card>
          ) : (
            <YStack space="$4" width="100%">
              <Card backgroundColor="white" padding="$3" borderRadius="$4" elevation="$1" overflow="hidden">
                <Image source={{ uri: imageUri }} style={styles.previewImage} resizeMode="cover" />
              </Card>

              {!loading && !result && (
                <XStack space="$3" width="100%">
                  <Button flex={1} size="$4" backgroundColor="$inputBg" color="$grafite" icon={RefreshCw} onPress={handlePickImage} borderRadius="$4">
                    Tirar Outra
                  </Button>
                  <Button flex={2} size="$4" backgroundColor="#3F4E39" color="white" fontWeight="700" icon={Cpu} onPress={handleAnalyzeImage} borderRadius="$4">
                    Analisar Imagem com IA
                  </Button>
                </XStack>
              )}

              {loading && (
                <Card backgroundColor="white" padding="$5" borderRadius="$4" alignItems="center" space="$3">
                  <Spinner size="large" color="#3F4E39" />
                  <Text color="$gray10" fontWeight="600" fontSize="$2">A IA está processando o padrão fitossanitário...</Text>
                </Card>
              )}

              {/* RESULTADO IMEDIATO DA IA */}
              {result && (
                <Card backgroundColor="white" padding="$5" borderRadius="$4" elevation="$2" borderLeftWidth={4} borderColor="#2E6930" space="$4">
                  <XStack justifyContent="space-between" alignItems="center" borderBottomWidth={1} borderColor="#F4F4F4" paddingBottom="$3">
                    <XStack space="$2" alignItems="center">
                      <CheckCircle size={18} color="#2E6930" />
                      <Text color="$grafite" fontWeight="800" fontSize="$4">Diagnóstico Concluído</Text>
                    </XStack>
                    <Text color="#2E6930" fontWeight="700" fontSize="$2" backgroundColor="#F3EBDE" paddingHorizontal={8} paddingVertical={2} borderRadius={4}>
                      Confiança: {result.confidence}
                    </Text>
                  </XStack>

                  <XStack flexWrap="wrap" gap="$5" rowGap="$4" width="100%">
                    <YStack minWidth={180} flex={1} space="$1.5">
                      <Text color="$gray9" fontSize="$1" fontWeight="700" letterSpacing={0.5}>CULTURA DETECTADA</Text>
                      <Text color="$grafite" fontSize="$3" fontWeight="700">{result.culture}</Text>
                    </YStack>
                    <YStack minWidth={260} flex={1} space="$1.5">
                      <Text color="$gray9" fontSize="$1" fontWeight="700" letterSpacing={0.5}>ESTÁGIO ATUAL</Text>
                      <Text color="#3F4E39" fontSize="$3" fontWeight="700">{result.detectedPhase}</Text>
                    </YStack>
                  </XStack>

                  {/* NOVO GRID: RECOMENDAÇÕES DE INSUMOS DA FASE */}
                  <XStack flexWrap="wrap" gap="$5" rowGap="$4" width="100%" borderTopWidth={1} borderColor="#F4F4F4" paddingTop="$3">
                    <YStack minWidth={240} flex={1} space="$1.5">
                      <XStack space="$1.5" alignItems="center">
                        <Leaf size={14} color="#3F4E39" />
                        <Text color="$gray9" fontSize="$1" fontWeight="700" letterSpacing={0.5}>ADUBO RECOMENDADO</Text>
                      </XStack>
                      <Text color="$grafite" fontSize="$2" fontWeight="600" pl="$5">{result.fertilizerType}</Text>
                      <Text color="$oliva" fontSize="$2" fontWeight="700" pl="$5">Qtd: {result.fertilizerAmount}</Text>
                    </YStack>
                    
                    <YStack minWidth={240} flex={1} space="$1.5">
                      <XStack space="$1.5" alignItems="center">
                        <FlaskConical size={14} color="#E05A47" />
                        <Text color="$gray9" fontSize="$1" fontWeight="700" letterSpacing={0.5}>DEFENSIVO / INSETICIDA</Text>
                      </XStack>
                      <Text color="$grafite" fontSize="$2" fontWeight="600" pl="$5">{result.insecticideType}</Text>
                    </YStack>
                  </XStack>

                  {/* Recomendações Gerais Técnicas */}
                  <YStack space="$2" backgroundColor="#FDFBF7" padding="$4" borderRadius="$3" borderLeftWidth={3} borderColor="#3F4E39" marginTop="$2">
                    <XStack space="$2" alignItems="center">
                      <AlertCircle size={14} color="#3F4E39" />
                      <Text fontSize="$1" fontWeight="700" color="$oliva" textTransform="uppercase">Manejo Operacional e Alertas</Text>
                    </XStack>
                    <Text color="$gray10" fontSize="$2" pl="$5" lineHeight={22}>{result.recommendation}</Text>
                  </YStack>

                  <Button size="$3.5" backgroundColor="$inputBg" color="$grafite" icon={RefreshCw} onPress={handleReset} borderRadius="$4" marginTop="$2">
                    Nova Identificação
                  </Button>
                </Card>
              )}

            </YStack>
          )}

          {/* 🟢 HISTÓRICO DE PREDIÇÕES (Retrocompatível) */}
          <YStack space="$3" marginTop="$4">
            <Text color="$grafite" fontSize="$3" fontWeight="700">Histórico de Diagnósticos</Text>
            
            {sortedHistory.length === 0 && (
              <Card backgroundColor="white" padding="$5" borderRadius="$4" alignItems="center">
                <Text color="$gray10" fontWeight="600">Seu histórico de análises da IA aparecerá aqui.</Text>
              </Card>
            )}

            {sortedHistory.map((item) => {
              const rawDiagnostic = (item as any)._raw.diagnostic_result;
              let parsedData: IADataResult | null = null;
              let simpleTextResult: string | null = null;

              // 🟢 Lógica Híbrida: Tenta decodificar o JSON novo. Se falhar, usa o texto simples antigo.
              try {
                parsedData = JSON.parse(rawDiagnostic);
              } catch (e) {
                simpleTextResult = rawDiagnostic;
              }

              // Tratamento inteligente da confiança (0.92 vs 94.8)
              const rawConfidence = (item as any)._raw.confidence_score || 0;
              const displayConfidence = rawConfidence <= 1 ? (rawConfidence * 100).toFixed(0) : rawConfidence.toFixed(1);
              
              const photoUri = (item as any)._raw.local_photo_uri;

              return (
                <Card key={item.id} backgroundColor="white" padding="$5" borderRadius="$4" elevation="$1" mb="$2">
                  <YStack space="$4">
                    <XStack justifyContent="space-between" alignItems="flex-start">
                      <XStack space="$3" alignItems="center" flex={1}>
                        {photoUri && photoUri !== '' && (
                          <Image source={{ uri: photoUri }} style={{ width: 60, height: 60, borderRadius: 6 }} />
                        )}
                        <YStack space="$1">
                          <XStack space="$2" alignItems="center">
                            <Calendar size={12} color="#A0A0A0" />
                            <Text color="$gray10" fontSize="$2" fontWeight="600">{(item as any)._raw.date_string}</Text>
                            <Text color="#2E6930" fontSize="$1" fontWeight="700" backgroundColor="#F3EBDE" paddingHorizontal={6} paddingVertical={2} borderRadius={4}>
                              {displayConfidence}% Acc
                            </Text>
                          </XStack>
                          <Text color="$grafite" fontSize="$4" fontWeight="700">{(item as any)._raw.culture}</Text>
                        </YStack>
                      </XStack>
                      
                      <Button size="$3" circular chromeless backgroundColor="#FDF2E9" icon={<Trash2 size={16} color="#E05A47" />} onPress={() => handleDeleteHistory(item)} />
                    </XStack>

                    {/* 🟢 Renderização Híbrida */}
                    {parsedData ? (
                      <YStack space="$3" borderTopWidth={1} borderColor="#F4F4F4" paddingTop="$3">
                        <XStack flexWrap="wrap" gap="$4" width="100%">
                          <YStack flex={1} minWidth={150}>
                            <XStack space="$1" alignItems="center" mb="$1">
                              <Leaf size={12} color="#3F4E39" />
                              <Text color="$gray9" fontSize="$1" fontWeight="700">Fase / Nutrição</Text>
                            </XStack>
                            <Text color="$grafite" fontSize="$2" fontWeight="600">{parsedData.detectedPhase}</Text>
                            <Text color="$gray10" fontSize="$1">{parsedData.fertilizerType}</Text>
                          </YStack>
                          <YStack flex={1} minWidth={150}>
                            <XStack space="$1" alignItems="center" mb="$1">
                              <FlaskConical size={12} color="#E05A47" />
                              <Text color="$gray9" fontSize="$1" fontWeight="700">Defensivo Sugerido</Text>
                            </XStack>
                            <Text color="$grafite" fontSize="$2" fontWeight="600">{parsedData.insecticideType}</Text>
                          </YStack>
                        </XStack>

                        <YStack backgroundColor="#FDFBF7" padding="$3" borderRadius="$3" borderLeftWidth={2} borderColor="#3F4E39">
                          <Text color="$gray10" fontSize="$1" lineHeight={16}>{parsedData.recommendation}</Text>
                        </YStack>
                      </YStack>
                    ) : simpleTextResult ? (
                      <YStack borderTopWidth={1} borderColor="#F4F4F4" paddingTop="$3">
                         <YStack backgroundColor="#FDFBF7" padding="$3" borderRadius="$3" borderLeftWidth={2} borderColor="#E05A47">
                            <Text color="$gray10" fontSize="$2" lineHeight={18}>{simpleTextResult}</Text>
                         </YStack>
                      </YStack>
                    ) : null}

                  </YStack>
                </Card>
              );
            })}
          </YStack>

        </YStack>
      </ScrollView>
    </XStack>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F3EBDE' },
  scrollContent: { padding: 24, paddingBottom: 40 },
  previewImage: { width: '100%', height: 320, borderRadius: 4 },
});