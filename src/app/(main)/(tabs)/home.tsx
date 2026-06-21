import { Activity, BarChart3, CalendarDays, CheckCircle2, ChevronRight, ClipboardList, CloudSun, Cpu, DollarSign, FileText, Home, Info, Landmark, Map, Plus, Sprout, User } from '@tamagui/lucide-icons-2';
import * as Crypto from 'expo-crypto';
import * as Location from 'expo-location';
import { useRouter } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { useEffect, useMemo, useState } from 'react';
import { Alert, Image, Platform, ScrollView, StyleSheet, useWindowDimensions } from 'react-native';
import { Button, Card, Dialog, Input, Text, XStack, YStack } from 'tamagui';

import { Crop, database, Task } from '@/model/database';
import { sincronizarBanco } from '@/model/sync';
import { sincronizarNotificacoesDeManejo } from '@/services/notifications';
import { Q } from '@nozbe/watermelondb';

const GPS_FALLBACK_LAT = -7.2341; 
const GPS_FALLBACK_LON = -39.4122;
const METEOROLOGIA_DEFAULT_CIDADE = 'PROPRIEDADE REGIONAL';

const FENOFASE_OPCOES = [
  { id: 'poda', name: 'Poda de Frutificação Realizada Hoje (Marco Zero)', dapInicio: 0 },
  { id: 'brotacao', name: 'Fase 1: Brotação e Crescimento Vegetativo', dapInicio: 14 },
  { id: 'antese', name: 'Fase 2: Florescimento (Antese)', dapInicio: 56 },
  { id: 'queda_fruto', name: 'Fase 3: Queda Fisiológica/Frutos Jovens', dapInicio: 112 },
  { id: 'maturacao', name: 'Fase 7: Início da Maturação de Frutos', dapInicio: 172 },
];

export default function HomeScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 1024;
  const isRetrato = width < 600;

  const [userId, setUserId] = useState<string>('');
  const [propertyId, setPropertyId] = useState<string>('');

  const [activeCrops, setActiveCrops] = useState<Crop[]>([]);
  const [todayTasks, setTodayTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);

  // Estados para o Modal de Novo Plantio
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newCropTitle, setNewCropTitle] = useState('');
  const [newCropCulture, setNewCropCulture] = useState('goiaba');
  const [newCropFenofaseId, setNewCropFenofaseId] = useState('poda'); 
  const [newCropProgress, setNewCropProgress] = useState<number>(5); 
  const [newCropPlantCount, setNewCropPlantCount] = useState<string>(''); 

  // Estados para o Modal de Detalhes da Roça
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);
  const [selectedCrop, setSelectedCrop] = useState<Crop | null>(null);

  const [weatherData, setWeatherData] = useState({
    cidade: 'Carregando...',
    temperatura: '--',
    condicao: 'Buscando satélite...',
  });

  const dispararAviso = (titulo: string, message: string) => {
    if (Platform.OS === 'web') {
      window.alert(`${titulo}: ${message}`);
    } else {
      Alert.alert(titulo, message);
    }
  };

  const fenoFaseNomeSelecionado = useMemo(() => {
    return FENOFASE_OPCOES.find(f => f.id === newCropFenofaseId)?.name || 'Selecione a fase...';
  }, [newCropFenofaseId]);

  const garantirPropriedadeExistente = async (idUsuario: string): Promise<string> => {
    try {
      const existentes = await database.get('properties').query(Q.where('user_id', idUsuario)).fetch();
      if (existentes.length > 0) {
        return existentes[0].id || (existentes[0] as any)._raw?.id;
      }
      const qualquerProp = await database.get('properties').query().fetch();
      if (qualquerProp.length > 0) {
        return qualquerProp[0].id;
      }
      const novoPropertyUUID = Crypto.randomUUID();
      const timestamp = Date.now();
      await database.write(async () => {
        await database.get('properties').create((novaProp: any) => {
          novaProp._raw.id = novoPropertyUUID;
          novaProp.userId = idUsuario; 
          novaProp.name = 'Meu Sítio Principal';
          novaProp.locationDescription = 'Gerado automaticamente na Home'; 
          novaProp.createdAt = timestamp;
          novaProp.updatedAt = timestamp;
        });
      });
      return novoPropertyUUID;
    } catch (err) {
      console.error(err);
      return '';
    }
  };

  useEffect(() => {
    async function inicializarSessaoEClima() {
      try {
        let idUsuarioLogado = '';
        if (Platform.OS === 'web') {
          idUsuarioLogado = localStorage.getItem('AGROFACIL_USER_ID') || '';
        } else {
          idUsuarioLogado = await SecureStore.getItemAsync('AGROFACIL_USER_ID') || '';
        }
        if (!idUsuarioLogado) {
          idUsuarioLogado = 'd8e7a334-3d7b-497d-b941-6c2e4c2ed3e8';
          if (Platform.OS === 'web') {
            localStorage.setItem('AGROFACIL_USER_ID', idUsuarioLogado);
          }
        }
        setUserId(idUsuarioLogado);
        const idProp = await garantirPropriedadeExistente(idUsuarioLogado);
        setPropertyId(idProp);

        sincronizarBanco(idUsuarioLogado)
          .then(() => console.log('✅ Home: Sincronização automática concluída'))
          .catch(err => console.warn('⚠️ Home: Sincronização offline. Banco de dados não alcançado.'));

      } catch (err) {
        console.error(err);
      }
    }

    async function obterClimaTempoReal() {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') {
          await buscarClimaPorCoordenadas(GPS_FALLBACK_LAT, GPS_FALLBACK_LON);
          return;
        }
        const location = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        await buscarClimaPorCoordenadas(location.coords.latitude, location.coords.longitude);
      } catch (error) {
        setWeatherData({ cidade: METEOROLOGIA_DEFAULT_CIDADE, temperatura: '28', condicao: 'Offline' });
      }
    }

    async function buscarClimaPorCoordenadas(lat: number, lon: number) {
      try {
        const apiKey = process.env.EXPO_PUBLIC_WEATHER_KEY || '6de759d5c3804e2fb07220950261606'; 
        const response = await fetch(`https://api.weatherapi.com/v1/current.json?key=${apiKey}&q=${lat},${lon}&lang=pt`);
        if (response.ok) {
          const data = await response.json();
          setWeatherData({
            cidade: `${data.location.name.toUpperCase()} - ${data.location.region.substring(0, 2).toUpperCase()}`,
            temperatura: Math.round(data.current.temp_c).toString(),
            condicao: data.current.condition.text,
          });
        }
      } catch (err) { console.error(err); }
    }

    inicializarSessaoEClima();
    obterClimaTempoReal();
  }, []);

  useEffect(() => {
    if (!userId) return;
    const cropsQuery = database.get<Crop>('crops').query(Q.where('user_id', userId));
    const cropsSubscription = cropsQuery.observe().subscribe({
      next: (cropsList) => { setActiveCrops(cropsList); setLoading(false); }
    });
    const tasksQuery = database.get<Task>('tasks').query(Q.where('user_id', userId), Q.where('status', Q.notEq('Concluído')));
    const tasksSubscription = tasksQuery.observe().subscribe({
      next: (tasksList) => { 
        setTodayTasks(tasksList); 
        sincronizarNotificacoesDeManejo(tasksList).catch(console.warn);
      }
    });
    return () => { cropsSubscription.unsubscribe(); tasksSubscription.unsubscribe(); };
  }, [userId]);

  const handleSaveNewCrop = async () => {
    if (!newCropTitle.trim()) {
      dispararAviso('Atenção', 'Insira uma descrição/identificação para o talhão.');
      return;
    }

    const idUsuarioAtual = userId;
    let idPropriedadeAtual = propertyId;

    if (!idPropriedadeAtual || !idUsuarioAtual) {
      dispararAviso('Erro', 'Sessão relacional inválida.');
      return;
    }

    const decimalProgress = newCropProgress / 100; 

    try {
      const timestampAtual = Date.now();
      const novoCropUUID = Crypto.randomUUID();

      const fenoFaseEscolhida = FENOFASE_OPCOES.find(f => f.id === newCropFenofaseId);
      const dapAtual = fenoFaseEscolhida ? fenoFaseEscolhida.dapInicio : 0;

      const calcularDataPeloDapAlvo = (dapAlvo: number) => {
        const diasAteAtividade = dapAlvo - dapAtual;
        const dataAlvo = new Date();
        dataAlvo.setDate(dataAlvo.getDate() + diasAteAtividade);
        return dataAlvo.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
      };

      const listaManejosAutomatizados: Array<{ title: string; dapAlvo: number }> = [];

      if (newCropCulture === 'goiaba') {
        if (14 >= dapAtual) listaManejosAutomatizados.push({ title: 'Análise de Solo: Coleta e monitoramento preventivo de macronutrientes', dapAlvo: 14 });
        if (30 >= dapAtual) listaManejosAutomatizados.push({ title: 'Fertilizante de Cobertura: Aplicação Foliar Semanal de Micronutrientes (Zinco e Boro)', dapAlvo: 30 });
        if (37 >= dapAtual) listaManejosAutomatizados.push({ title: 'Fertilizante de Cobertura: Repetição Foliar Semanal (Zinco e Boro)', dapAlvo: 37 });
        if (70 >= dapAtual) listaManejosAutomatizados.push({ title: 'Tratamento Fitossanitário: Pulverização Cúprica preventiva contra Ferrugem (Puccinia psidii)', dapAlvo: 84 });
        if (112 >= dapAtual) {
          listaManejosAutomatizados.push({ title: 'Adubação de Frutificação (Fase I): Cloreto de Potássio - 200g por planta', dapAlvo: 112 });
          listaManejosAutomatizados.push({ title: 'Adubação de Frutificação (Fase II): Cloreto de Potássio - 150g por planta', dapAlvo: 112 + 27 });
          listaManejosAutomatizados.push({ title: 'Adubação de Frutificação (Fase III): Cloreto de Potássio - 50g por planta', dapAlvo: 112 + 27 + 27 });
        }
        if (120 >= dapAtual) listaManejosAutomatizados.push({ title: 'Manejo de Proteção: Ensacamento físico dos frutos jovens contra mosca-das-frutas', dapAlvo: 120 });
        if (182 >= dapAtual) {
          listaManejosAutomatizados.push({ title: 'Colheita Comercial: Início do recolhimento concentrado da safra Paluma', dapAlvo: 182 });
          listaManejosAutomatizados.push({ title: 'Poda de Limpeza e Condução: Retirada de ramos ladrões e limpeza pós-colheita', dapAlvo: 205 });
        }
      } else {
        listaManejosAutomatizados.push({ title: 'Manejo Padrão: Inspeção fitossanitária e rega de cobertura', dapAlvo: dapAtual + 15 });
        listaManejosAutomatizados.push({ title: 'Trato Cultural: Adubação NPK de manutenção', dapAlvo: dapAtual + 45 });
      }

      await database.write(async () => {
        await database.get('crops').create((novoCultivo: any) => {
          novoCultivo._raw.id = novoCropUUID;
          novoCultivo.userId = idUsuarioAtual;       
          novoCultivo.propertyId = idPropriedadeAtual;  
          novoCultivo.title = newCropTitle.trim();
          novoCultivo.culture = newCropCulture;
          novoCultivo.phase = fenoFaseNomeSelecionado; 
          novoCultivo.progress = decimalProgress; 
          novoCultivo.plantCount = parseInt(newCropPlantCount) || 0;
          novoCultivo.createdAt = timestampAtual;
          novoCultivo.updatedAt = timestampAtual;
        });
      });

      await database.write(async () => {
        for (const manejo of listaManejosAutomatizados) {
          await database.get('tasks').create((novaTarefa: any) => {
            novaTarefa._raw.id = Crypto.randomUUID();
            novaTarefa.userId = idUsuarioAtual; 
            novaTarefa.title = manejo.title;
            novaTarefa.culture = newCropCulture;
            novaTarefa.status = 'Pendente';
            novaTarefa.dateString = calcularDataPeloDapAlvo(manejo.dapAlvo); 
            novaTarefa.createdAt = timestampAtual;
            novaTarefa.updatedAt = timestampAtual;
          });
        }
      });

      setIsModalOpen(false);
      setNewCropTitle('');
      setNewCropPlantCount('');
      setNewCropFenofaseId('poda');
      setNewCropProgress(5); 

      setTimeout(() => {
        sincronizarBanco(idUsuarioAtual).catch((err) => console.warn('Erro sync offline:', err));
      }, 500);

    } catch (error: any) {
      console.error('Erro:', error);
      dispararAviso('Erro Crítico', 'Falha ao processar matriz de manejos.');
    }
  };

  const formatarData = (timestamp: number) => {
    if (!timestamp) return 'Sem data';
    const d = new Date(timestamp);
    return d.toLocaleDateString('pt-BR');
  };

  const proximaAtividade = todayTasks.length > 0 ? todayTasks[0] : null;

  return (
    <XStack flex={1} backgroundColor="#F3EBDE">
      {isDesktop && (
        <YStack width={280} backgroundColor="white" padding="$5" space="$4" borderRightWidth={1} borderColor="#E6DEC9" height="100%">
          <YStack space="$2" marginBottom="$4" alignItems="center" paddingVertical="$2">
            <Image source={require('../../../assets/logo.png')} style={{ width: 60, height: 60 }} resizeMode="contain" />
            <Text color="$oliva" fontWeight="700" fontSize="$4" marginTop="$2">AgroFácil Menu</Text>
          </YStack>
          <Button bg="$inputBg" color="#3F4E39" chromeless justifyContent="flex-start" icon={<Home color="#3F4E39" size={20} />}><Text fontWeight="700" color="#3F4E39">Início</Text></Button>
          <Button chromeless justifyContent="flex-start" icon={<Landmark color="#A0A0A0" size={20} />} onPress={() => router.push('/properties')}><Text fontWeight="600" color="$grafite">Gerenciar Propriedades</Text></Button>
          <Button chromeless justifyContent="flex-start" icon={<FileText color="#A0A0A0" size={20} />} onPress={() => router.push('/soil-analysis')}><Text fontWeight="600" color="$grafite">Análises de Solo</Text></Button>
          <Button chromeless justifyContent="flex-start" icon={<BarChart3 color="#A0A0A0" size={20} />} onPress={() => router.push('/reports')}><Text fontWeight="600" color="$grafite">Relatórios de Safra</Text></Button>
          <Button chromeless justifyContent="flex-start" icon={<Activity color="#A0A0A0" size={20} />} onPress={() => router.push('/phases')}><Text fontWeight="600" color="$grafite">Fases Produtivas</Text></Button>
          <Button chromeless justifyContent="flex-start" icon={<ClipboardList color="#A0A0A0" size={20} />} onPress={() => router.push('/field-book')}><Text fontWeight="600" color="$grafite">Caderno de Campo</Text></Button>
          <Button chromeless justifyContent="flex-start" icon={<DollarSign color="#A0A0A0" size={20} />} onPress={() => router.push('/finances')}><Text fontWeight="600" color="$grafite">Fluxo de Caixa</Text></Button>
          <Button chromeless justifyContent="flex-start" icon={<Cpu color="#A0A0A0" size={20} />} onPress={() => router.push('/ia-identification')}><Text fontWeight="600" color="$grafite">Identificação por IA</Text></Button>
          <Button chromeless justifyContent="flex-start" icon={<Map color="#A0A0A0" size={20} />} onPress={() => router.push('/farm-mapping')}><Text fontWeight="600" color="$grafite">Mapear Roça (GPS)</Text></Button>
          <Button chromeless justifyContent="flex-start" icon={<User color="#A0A0A0" size={20} />} onPress={() => router.push('/profile')}><Text fontWeight="600" color="$grafite">Meu Perfil / Sítio</Text></Button>
        </YStack>
      )}

      <ScrollView style={styles.container} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <YStack space="$6" width="100%" maxWidth={isDesktop ? 900 : undefined} alignSelf="center">
          
          <XStack flexDirection={isRetrato ? 'column' : 'row'} width="100%" minHeight={120} alignItems="stretch">
            <Card flex={1} backgroundColor="white" padding="$5" mr={isRetrato ? 0 : "$3"} mb="$3" borderRadius="$4" elevation={2}>
              <XStack justifyContent="space-between" alignItems="center" width="100%">
                <YStack space="$2">
                  <Text color="$gray10" fontSize="$2" fontWeight="600">{weatherData.cidade}</Text>
                  <Text color="$grafite" fontSize="$7" fontWeight="800">{weatherData.temperatura}°C</Text>
                  <Text color="$gray9" fontSize="$2">{weatherData.condicao}</Text>
                </YStack>
                <CloudSun size={44} color="#3F4E39" />
              </XStack>
            </Card>

            <Card flex={1} backgroundColor="white" padding="$5" mb="$3" borderRadius="$4" elevation={2}>
              <XStack justifyContent="space-between" alignItems="center">
                <YStack flex={1} space="$2">
                  <Text color="$gray10" fontSize="$2" fontWeight="600">MANEJOS PENDENTES</Text>
                  <Text color="$grafite" fontSize="$7" fontWeight="800">{todayTasks.length}</Text>
                  <Text color="$brandGreen" fontSize="$2" fontWeight="600" flexShrink={1}>
                    {proximaAtividade ? `Próximo: ${proximaAtividade.title}` : 'Nenhuma atividade ativa'}
                  </Text>
                </YStack>
                <CheckCircle2 size={44} color="#3F4E39" />
              </XStack>
            </Card>
          </XStack>

          <YStack width="100%" mt="$2">
            <Text color="$grafite" fontSize="$5" fontWeight="700" letterSpacing={0.3}>Sua Agenda Automática de Manejos</Text>
            <Card backgroundColor="white" padding="$5" mt="$3" mb="$2" borderRadius="$4" elevation={2} width="100%">
              <YStack space="$2" width="100%">
                {todayTasks.length === 0 ? (
                  <Text color="$gray10" fontSize="$3" textAlign="center" py="$2">Nenhum manejo agendado localmente.</Text>
                ) : (
                  todayTasks.slice(0, 5).map((task) => (
                    <XStack key={task.id} justifyContent="space-between" alignItems="center" paddingVertical="$2" borderBottomWidth={1} borderColor="#F0E8D5" flexWrap="wrap" gap="$2">
                      <YStack space="$1" style={{ flex: 1, minWidth: isRetrato ? '100%' : 220 }}>
                        {/* 🟢 CORREÇÃO: fontSize="$3.5" substituído por fontSize="$4" */}
                        <Text color="$grafite" fontWeight="700" fontSize="$4" style={{ wordBreak: 'break-word' }}>{task.title}</Text>
                        <Text color="$gray10" fontSize="$2">Cultura vinculada: <Text fontWeight="600" color="$oliva">{task.culture.toUpperCase()}</Text></Text>
                      </YStack>
                      <YStack backgroundColor="$inputBg" paddingHorizontal={10} paddingVertical={5} borderRadius={4} minWidth={100} alignItems="center">
                        {/* 🟢 CORREÇÃO: fontSize="$2.5" substituído por fontSize="$3" */}
                        <Text color="$terracota" fontWeight="700" fontSize="$3">{task.dateString}</Text>
                      </YStack>
                    </XStack>
                  ))
                )}
              </YStack>
            </Card>
          </YStack>

          <YStack width="100%" mt="$2">
            <XStack justifyContent="space-between" alignItems="center" width="100%">
              <Text color="$grafite" fontSize="$5" fontWeight="700" letterSpacing={0.3}>Seus Plantios Ativos</Text>
              
              <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
                <Dialog.Trigger asChild>
                  <Button size="$3" backgroundColor="$brandGreen" color="white" fontWeight="700" icon={Plus}>Novo Plantio</Button>
                </Dialog.Trigger>
                <Dialog.Portal>
                  <Dialog.Overlay key="overlay" animation="quick" opacity={0.5} backgroundColor="black" />
                  <Dialog.Content key="content" animateOnly={['transform', 'opacity']} animation={[ 'quick', { opacity: { overshootClamping: true } } ]} backgroundColor="white" borderRadius="$4" padding="$6" space="$4" width="90%" maxWidth={480} alignSelf="center">
                    <Dialog.Title fontWeight="700" fontSize="$5" color="$grafite">Adicionar Novo Talhão</Dialog.Title>
                    <Dialog.Description color="$gray10" fontSize="$3">Selecione a fase. O AgroFácil desdobrará todo o plano de manejos.</Dialog.Description>
                    
                    <YStack space="$4" marginTop="$2">
                      <YStack space="$1.5">
                        <Text color="$grafite" fontWeight="600" fontSize="$3">Identificação do Talhão</Text>
                        <Input placeholder="Ex: Quadra Norte - Goiabeira Paluma" value={newCropTitle} onChangeText={setNewCropTitle} backgroundColor="$inputBg" color="$grafite" borderColor="$inputBorder" />
                      </YStack>

                      <YStack space="$1.5">
                        <Text color="$grafite" fontWeight="600" fontSize="$3">Quantidade de Plantas</Text>
                        <Input placeholder="Ex: 155" value={newCropPlantCount} onChangeText={setNewCropPlantCount} keyboardType="numeric" backgroundColor="$inputBg" color="$grafite" borderColor="$inputBorder" />
                      </YStack>

                      <YStack space="$1.5">
                        <Text color="$grafite" fontWeight="600" fontSize="$3">Cultura</Text>
                        <XStack space="$2">
                          <Button flex={1} mr="$2" backgroundColor={newCropCulture === 'goiaba' ? '$brandGreen' : '$inputBg'} color={newCropCulture === 'goiaba' ? 'white' : '$grafite'} onPress={() => setNewCropCulture('goiaba')}>Goiaba</Button>
                          <Button flex={1} mr="$2" backgroundColor={newCropCulture === 'maracuja' ? '$brandGreen' : '$inputBg'} color={newCropCulture === 'maracuja' ? 'white' : '$grafite'} onPress={() => setNewCropCulture('maracuja')}>Maracujá</Button>
                        </XStack>
                      </YStack>

                      <YStack space="$1.5">
                        <Text color="$grafite" fontWeight="600" fontSize="$3">Fenofase Identificada no Cadastro</Text>
                        <YStack space="$2" mt="$1">
                          {FENOFASE_OPCOES.map((item) => (
                            <Button
                              key={item.id}
                              size="$3"
                              justifyContent="flex-start"
                              backgroundColor={newCropFenofaseId === item.id ? '#3F4E39' : 'white'}
                              borderColor={newCropFenofaseId === item.id ? '#3F4E39' : '#E6DEC9'}
                              borderWidth={1}
                              onPress={() => setNewCropFenofaseId(item.id)}
                              borderRadius="$4"
                            >
                              <Text 
                                color={newCropFenofaseId === item.id ? 'white' : '$grafite'} 
                                fontSize="$2" 
                                fontWeight={newCropFenofaseId === item.id ? "700" : "500"}
                                flexShrink={1}
                              >
                                {item.name}
                              </Text>
                            </Button>
                          ))}
                        </YStack>
                      </YStack>
                      
                    </YStack>
                    
                    <XStack space="$3" justifyContent="flex-end" marginTop="$4">
                      <Dialog.Close asChild><Button bg="$inputBg" mr="$2" color="$grafite">Cancelar</Button></Dialog.Close>
                      <Button bg="$brandGreen" color="white" fontWeight="700" onPress={handleSaveNewCrop}>Instanciar e Desdobrar</Button>
                    </XStack>
                  </Dialog.Content>
                </Dialog.Portal>
              </Dialog>
            </XStack>
            
            <YStack mt="$3">
              {loading ? (
                <Text color="$gray10" fontSize="$3" textAlign="center">Carregando plantios...</Text>
              ) : activeCrops.length === 0 ? (
                <Text color="$gray10" fontSize="$3" textAlign="center">Nenhum plantio cadastrado ativo.</Text>
              ) : (
                activeCrops.map((crop) => (
                  <Card 
                    key={crop.id} 
                    mt="$3" 
                    backgroundColor="white" 
                    padding="$5" 
                    borderRadius="$4" 
                    elevation={2} 
                    onPress={() => {
                      setSelectedCrop(crop);
                      setIsDetailsModalOpen(true);
                    }}
                    pressStyle={{ opacity: 0.8 }}
                  >
                    <XStack justifyContent="space-between" alignItems="center" space="$4">
                      <XStack space="$4" alignItems="center" flex={1}>
                        <Image source={require('../../../assets/logo.png')} style={{ width: 48, height: 48 }} resizeMode="contain" />
                        <YStack space="$2" flex={1}>
                          <Text color="$grafite" fontWeight="700" fontSize="$4">{crop.title}</Text>
                          <XStack space="$3" alignItems="center" flexWrap="wrap">
                            <YStack backgroundColor="$inputBg" paddingHorizontal={10} paddingVertical={3} borderRadius={4}>
                              <Text color="$oliva" fontWeight="600" fontSize="$2">{crop.culture.toUpperCase()}</Text>
                            </YStack>
                            <Text color="$gray10" fontSize="$2">Estádio: <Text fontWeight="700" color="$brandGreen">{crop.phase}</Text></Text>
                          </XStack>
                        </YStack>
                      </XStack>
                      <ChevronRight size={22} color="#A0A0A0" />
                    </XStack>
                  </Card>
                ))
              )}
            </YStack>

          </YStack>

        </YStack>
      </ScrollView>

      {/* MODAL DE DETALHES DA ROÇA */}
      <Dialog open={isDetailsModalOpen} onOpenChange={setIsDetailsModalOpen}>
        <Dialog.Portal>
          <Dialog.Overlay key="overlay-details" animation="quick" opacity={0.5} backgroundColor="black" />
          <Dialog.Content key="content-details" animateOnly={['transform', 'opacity']} animation={[ 'quick', { opacity: { overshootClamping: true } } ]} backgroundColor="white" borderRadius="$4" padding="$6" space="$4" width="90%" maxWidth={400} alignSelf="center">
            {selectedCrop ? (
              <>
                <Dialog.Title fontWeight="800" fontSize="$6" color="$grafite" borderBottomWidth={1} borderColor="#F4F4F4" paddingBottom="$3">
                  Resumo do Plantio
                </Dialog.Title>
                
                <YStack space="$4" marginTop="$2">
                  <YStack space="$1">
                    <XStack space="$2" alignItems="center">
                      <Info size={16} color="#A0A0A0" />
                      <Text fontWeight="700" color="$gray10" fontSize="$2" textTransform="uppercase">Identificação</Text>
                    </XStack>
                    <Text color="$grafite" fontWeight="700" fontSize="$4">{selectedCrop.title}</Text>
                  </YStack>

                  <XStack space="$4" flexWrap="wrap">
                    <YStack space="$1" flex={1}>
                      <XStack space="$2" alignItems="center">
                        <Sprout size={16} color="#A0A0A0" />
                        <Text fontWeight="700" color="$gray10" fontSize="$2" textTransform="uppercase">Cultura</Text>
                      </XStack>
                      <Text color="$oliva" fontWeight="800" fontSize="$3">{selectedCrop.culture.toUpperCase()}</Text>
                    </YStack>

                    <YStack space="$1" flex={1}>
                      <XStack space="$2" alignItems="center">
                        <Activity size={16} color="#A0A0A0" />
                        <Text fontWeight="700" color="$gray10" fontSize="$2" textTransform="uppercase">Qtd. Plantas</Text>
                      </XStack>
                      <Text color="$grafite" fontWeight="700" fontSize="$3">{selectedCrop.plantCount || 0}</Text>
                    </YStack>
                  </XStack>

                  <YStack space="$1" backgroundColor="#FDFBF7" padding="$3" borderRadius="$3" borderLeftWidth={3} borderColor="#3F4E39">
                    <Text fontWeight="700" color="$gray10" fontSize="$2" textTransform="uppercase" mb="$1">Fenofase Atual Registrada</Text>
                    <Text color="$brandGreen" fontWeight="800" fontSize="$3" lineHeight={20}>{selectedCrop.phase}</Text>
                  </YStack>

                  <YStack space="$1">
                    <XStack space="$2" alignItems="center">
                      <CalendarDays size={16} color="#A0A0A0" />
                      <Text fontWeight="700" color="$gray10" fontSize="$2" textTransform="uppercase">Data do Cadastro</Text>
                    </XStack>
                    <Text color="$grafite" fontWeight="600" fontSize="$3">{formatarData((selectedCrop as any)._raw.created_at)}</Text>
                  </YStack>

                </YStack>

                <XStack justifyContent="flex-end" marginTop="$4" borderTopWidth={1} borderColor="#F4F4F4" paddingTop="$4">
                  <Dialog.Close asChild>
                    <Button bg="$inputBg" color="$grafite" fontWeight="700" borderRadius="$4">Fechar Janela</Button>
                  </Dialog.Close>
                </XStack>
              </>
            ) : null}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog>

    </XStack>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F3EBDE' },
  scrollContent: { padding: 20, paddingBottom: 40 },
});