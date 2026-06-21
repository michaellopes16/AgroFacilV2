import { Edit3, LogOut, Plus, Save, Trash2, TreePine, User } from '@tamagui/lucide-icons-2';
import * as Crypto from 'expo-crypto';
import { useRouter } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { useEffect, useMemo, useState } from 'react';
import { Alert, Platform, ScrollView, StyleSheet, useWindowDimensions } from 'react-native';
import { Button, Card, Input, Label, Text, XStack, YStack } from 'tamagui';

import { Crop, database, Property } from '@/model/database';
import { sincronizarBanco } from '@/model/sync';

// 🟢 Matriz Oficial de Fenofases (A mesma da Home)
const FENOFASE_OPCOES = [
  { id: 'poda', name: 'Poda de Frutificação Realizada Hoje (Marco Zero)', dapInicio: 0 },
  { id: 'brotacao', name: 'Fase 1: Brotação e Crescimento Vegetativo', dapInicio: 14 },
  { id: 'antese', name: 'Fase 2: Florescimento (Antese)', dapInicio: 56 },
  { id: 'queda_fruto', name: 'Fase 3: Queda Fisiológica/Frutos Jovens', dapInicio: 112 },
  { id: 'maturacao', name: 'Fase 7: Início da Maturação de Frutos', dapInicio: 172 },
];

export default function ProfileScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 1024;

  const [currentUserId, setCurrentUserId] = useState('');
  const [propertyRecord, setPropertyRecord] = useState<Property | null>(null);
  const [userRecord, setUserRecord] = useState<any>(null); 

  const [userName, setUserName] = useState('Carregando...');
  const [document, setDocument] = useState('Carregando...');
  const [fazendaName, setFazendaName] = useState('Carregando...');
  const [location, setLocation] = useState('Carregando...');

  const [talhoes, setTalhoes] = useState<Crop[]>([]);
  
  // Estados do Formulário de Roças
  const [editingTalhaoId, setEditingTalhaoId] = useState<string | null>(null);
  const [newTalhaoName, setNewTalhaoName] = useState('');
  const [newTalhaoCulture, setNewTalhaoCulture] = useState<string>('goiaba');
  const [newTalhaoSize, setNewTalhaoSize] = useState('');
  const [newTalhaoFenofaseId, setNewTalhaoFenofaseId] = useState('poda'); // 🟢 Estado da Fenofase

  const fenoFaseNomeSelecionado = useMemo(() => {
    return FENOFASE_OPCOES.find(f => f.id === newTalhaoFenofaseId)?.name || 'Selecione a fase...';
  }, [newTalhaoFenofaseId]);

  useEffect(() => {
    async function inicializarDadosPerfil() {
      try {
        const userId = Platform.OS === 'web'
          ? localStorage.getItem('AGROFACIL_USER_ID')
          : await SecureStore.getItemAsync('AGROFACIL_USER_ID');

        if (!userId) {
          router.replace('/login');
          return;
        }
        setCurrentUserId(userId);

        const propQuery = database.get<Property>('properties').query();
        const propSubscription = propQuery.observe().subscribe({
          next: (properties) => {
            if (properties.length > 0) {
              const p = properties[0];
              setPropertyRecord(p);
              setFazendaName(p.name || '');
              setLocation(p.locationDescription || '');
            }
          }
        });

        database.get('users').find(userId).then((uRecord: any) => {
          setUserRecord(uRecord);
          setUserName(uRecord.name || '');
          setDocument(uRecord.document || '');
        }).catch(() => {
          setUserName('Produtor AgroFácil');
          setDocument('');
        });

        const cropsSubscription = database.get<Crop>('crops').query().observe().subscribe({
          next: (cropsList) => setTalhoes(cropsList),
          error: (err) => console.error('Erro ao listar talhões no perfil:', err)
        });

        return () => {
          propSubscription.unsubscribe();
          cropsSubscription.unsubscribe();
        };

      } catch (err) {
        console.error('Erro ao ler credenciais de sessão de perfil:', err);
      }
    }

    inicializarDadosPerfil();
  }, []);

  const resetTalhaoForm = () => {
    setEditingTalhaoId(null);
    setNewTalhaoName('');
    setNewTalhaoCulture('goiaba');
    setNewTalhaoSize('');
    setNewTalhaoFenofaseId('poda');
  };

  const handleEditTalhaoClick = (t: Crop) => {
    setEditingTalhaoId(t.id);
    setNewTalhaoName(t.title || '');
    setNewTalhaoCulture(t.culture || 'goiaba');
    setNewTalhaoSize(t.plantCount ? t.plantCount.toString() : '');
    
    // Tenta encontrar o ID da fenofase através do nome salvo
    const matchedPhase = FENOFASE_OPCOES.find(f => f.name === t.phase);
    setNewTalhaoFenofaseId(matchedPhase ? matchedPhase.id : 'poda');
  };

  const handleSaveTalhao = async () => {
    if (!newTalhaoName.trim()) {
      Alert.alert('Atenção', 'Preencha o nome do talhão.');
      return;
    }

    try {
      const timestampAtual = Date.now();
      const plantCountNum = parseInt(newTalhaoSize.replace(/\D/g, ''), 10) || 0;
      
      let phaseChanged = false;

      // Verifica se a fenofase foi alterada para disparar a automação de tarefas
      if (editingTalhaoId) {
        const talhaoAtual = await database.get<Crop>('crops').find(editingTalhaoId);
        if (talhaoAtual.phase !== fenoFaseNomeSelecionado) phaseChanged = true;
      } else {
        phaseChanged = true;
      }

      // 🟢 Lógica de Automação de Tarefas
      const fenoFaseEscolhida = FENOFASE_OPCOES.find(f => f.id === newTalhaoFenofaseId);
      const dapAtual = fenoFaseEscolhida ? fenoFaseEscolhida.dapInicio : 0;
      
      const calcularDataPeloDapAlvo = (dapAlvo: number) => {
        const diasAteAtividade = dapAlvo - dapAtual;
        const dataAlvo = new Date();
        dataAlvo.setDate(dataAlvo.getDate() + diasAteAtividade);
        return dataAlvo.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
      };

      const listaManejosAutomatizados: Array<{ title: string; dapAlvo: number }> = [];

      if (newTalhaoCulture === 'goiaba') {
        if (14 >= dapAtual) listaManejosAutomatizados.push({ title: `Análise de Solo: Coleta de amostras (${newTalhaoName})`, dapAlvo: 14 });
        if (30 >= dapAtual) listaManejosAutomatizados.push({ title: `Fertilizante de Cobertura Foliar: Zinco e Boro (${newTalhaoName})`, dapAlvo: 30 });
        if (37 >= dapAtual) listaManejosAutomatizados.push({ title: `Repetição Foliar Semanal: Zinco e Boro (${newTalhaoName})`, dapAlvo: 37 });
        if (70 >= dapAtual) listaManejosAutomatizados.push({ title: `Tratamento Fitossanitário: Cúprico contra Ferrugem (${newTalhaoName})`, dapAlvo: 84 });
        if (112 >= dapAtual) {
          listaManejosAutomatizados.push({ title: `Adubação KCl Fase I (200g/planta) - ${newTalhaoName}`, dapAlvo: 112 });
          listaManejosAutomatizados.push({ title: `Adubação KCl Fase II (150g/planta) - ${newTalhaoName}`, dapAlvo: 112 + 27 });
          listaManejosAutomatizados.push({ title: `Adubação KCl Fase III (50g/planta) - ${newTalhaoName}`, dapAlvo: 112 + 27 + 27 });
        }
        if (120 >= dapAtual) listaManejosAutomatizados.push({ title: `Manejo: Ensacamento físico dos frutos jovens (${newTalhaoName})`, dapAlvo: 120 });
        if (182 >= dapAtual) {
          listaManejosAutomatizados.push({ title: `Colheita Comercial: Início do recolhimento (${newTalhaoName})`, dapAlvo: 182 });
          listaManejosAutomatizados.push({ title: `Poda de Limpeza e Condução pós-colheita (${newTalhaoName})`, dapAlvo: 205 });
        }
      } else {
        listaManejosAutomatizados.push({ title: `Manejo Padrão: Inspeção fitossanitária e rega (${newTalhaoName})`, dapAlvo: dapAtual + 15 });
        listaManejosAutomatizados.push({ title: `Trato Cultural: Adubação NPK de manutenção (${newTalhaoName})`, dapAlvo: dapAtual + 45 });
      }

      await database.write(async () => {
        // Salva a Roça
        if (editingTalhaoId) {
          const talhaoToUpdate = await database.get<Crop>('crops').find(editingTalhaoId);
          await talhaoToUpdate.update((crop: any) => {
            crop.title = newTalhaoName.trim();
            crop.culture = newTalhaoCulture;
            crop.phase = fenoFaseNomeSelecionado;
            crop.plantCount = plantCountNum;
            crop.updatedAt = timestampAtual;
          });
        } else {
          await database.get('crops').create((novoCultivo: any) => {
            novoCultivo._raw.id = Crypto.randomUUID();
            novoCultivo.userId = currentUserId;
            novoCultivo.propertyId = propertyRecord?.id || '22222222-2222-2222-2222-222222222222';
            novoCultivo.title = newTalhaoName.trim();
            novoCultivo.culture = newTalhaoCulture;
            novoCultivo.phase = fenoFaseNomeSelecionado;
            novoCultivo.progress = 0.0;
            novoCultivo.plantCount = plantCountNum;
            novoCultivo.createdAt = timestampAtual;
            novoCultivo.updatedAt = timestampAtual;
          });
        }

        // Se a fase for diferente, desdobra as novas tarefas na agenda
        if (phaseChanged) {
          for (const manejo of listaManejosAutomatizados) {
            await database.get('tasks').create((novaTarefa: any) => {
              novaTarefa._raw.id = Crypto.randomUUID();
              novaTarefa.userId = currentUserId; 
              novaTarefa.title = manejo.title;
              novaTarefa.culture = newTalhaoCulture;
              novaTarefa.status = 'Pendente';
              novaTarefa.dateString = calcularDataPeloDapAlvo(manejo.dapAlvo); 
              novaTarefa.createdAt = timestampAtual;
              novaTarefa.updatedAt = timestampAtual;
            });
          }
        }
      });

      if (phaseChanged && editingTalhaoId) {
        if (Platform.OS !== 'web') Alert.alert("Sucesso", "Fenofase alterada. Uma nova agenda de tratos culturais foi inserida em suas tarefas pendentes.");
      }

      resetTalhaoForm();
      sincronizarBanco(currentUserId).catch((err) => console.error(err));

    } catch (error) {
      console.error('Erro ao salvar talhão:', error);
    }
  };

  const handleRemoveTalhao = async (id: string) => {
    try {
      await database.write(async () => {
        const item = await database.get<Crop>('crops').find(id);
        await item.markAsDeleted();
      });
      sincronizarBanco(currentUserId).catch((err) => console.error(err));
    } catch (error) {
      console.error('Erro ao remover talhão:', error);
    }
  };

  const handleUpdateProfile = async () => {
    if (!userName.trim() || !fazendaName.trim()) {
      Alert.alert('Atenção', 'O nome do produtor e da propriedade são obrigatórios.');
      return;
    }

    try {
      await database.write(async () => {
        if (propertyRecord) {
          const p = await database.get<Property>('properties').find(propertyRecord.id);
          await p.update(() => {
            p.name = fazendaName.trim();
            p.locationDescription = location.trim();
          });
        }
        
        if (userRecord) {
          const u = await database.get('users').find(userRecord.id);
          await u.update((user: any) => {
            user.name = userName.trim();
            user.document = document.trim();
          });
        }
      });
      
      Alert.alert('Sucesso!', 'Dados do produtor e da propriedade atualizados localmente.');
      sincronizarBanco(currentUserId).catch((err) => console.error(err));
      
    } catch (error) {
      console.error('Erro ao atualizar dados gerais:', error);
    }
  };

  const handleLogout = async () => {
    if (Platform.OS === 'web') {
      const confirmarWeb = window.confirm("Deseja realmente encerrar a sessão offline neste aparelho?");
      if (confirmarWeb) {
        localStorage.removeItem('AGROFACIL_USER_ID');
        router.replace('/login');
      }
      return;
    }

    Alert.alert('Sair da Conta', 'Deseja realmente encerrar a sessão offline neste aparelho?', [
      { text: 'Cancelar', style: 'cancel' },
      { 
        text: 'Sair', 
        style: 'destructive',
        onPress: async () => {
          await SecureStore.deleteItemAsync('AGROFACIL_USER_ID');
          router.replace('/login');
        }
      }
    ]);
  };

  return (
    <XStack flex={1} backgroundColor="#F3EBDE">
      <ScrollView style={styles.container} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <YStack space="$5" width="100%" maxWidth={750} alignSelf="center">
          
          <XStack justifyContent="space-between" alignItems="flex-start" width="100%">
            <YStack space="$1" flex={1}>
              <Text color="$grafite" fontSize="$5" fontWeight="700">Perfil da Propriedade</Text>
              <Text color="$gray10" fontSize="$2">Gerencie suas informações pessoais, dados do sítio e delimitação de talhões</Text>
            </YStack>
            
            <Button size="$3" backgroundColor="$terracota" color="white" fontWeight="600" icon={LogOut} onPress={handleLogout} pressStyle={{ opacity: 0.85 }}>
              Sair
            </Button>
          </XStack>

          <Card backgroundColor="white" padding="$5" borderRadius="$4" elevation={2} mb="$2">
            <YStack space="$4">
              <XStack space="$2" alignItems="center" borderBottomWidth={1} borderColor="#F4F4F4" paddingBottom="$2">
                <User size={18} color="#3F4E39" />
                <Text color="$grafite" fontWeight="700" fontSize="$4">Dados Gerais</Text>
              </XStack>

              <XStack gap="$4" flexWrap="wrap" width="100%">
                <YStack flex={2} minWidth={240} space="$1">
                  <Label color="$grafite" fontWeight="600" fontSize="$2">Nome do Produtor</Label>
                  <Input value={userName} onChangeText={setUserName} backgroundColor="$inputBg" color="$grafite" borderRadius="$4" />
                </YStack>
                <YStack flex={1} minWidth={200} space="$1">
                  <Label color="$grafite" fontWeight="600" fontSize="$2">CPF / CNPJ</Label>
                  <Input placeholder="Apenas números..." keyboardType="numeric" value={document} onChangeText={setDocument} backgroundColor="$inputBg" color="$grafite" borderRadius="$4" />
                </YStack>
              </XStack>

              <XStack gap="$4" flexWrap="wrap" width="100%">
                <YStack flex={1} minWidth={240} space="$1">
                  <Label color="$grafite" fontWeight="600" fontSize="$2">Nome da Fazenda / Sítio</Label>
                  <Input value={fazendaName} onChangeText={setFazendaName} backgroundColor="$inputBg" color="$grafite" borderRadius="$4" />
                </YStack>
                <YStack flex={2} minWidth={240} space="$1">
                  <Label color="$grafite" fontWeight="600" fontSize="$2">Localização / Município</Label>
                  <Input value={location} onChangeText={setLocation} backgroundColor="$inputBg" color="$grafite" borderRadius="$4" />
                </YStack>
              </XStack>

              <Button backgroundColor="#3F4E39" color="white" fontWeight="700" alignSelf="flex-end" icon={Save} borderRadius="$4" marginTop="$2" onPress={handleUpdateProfile}>
                Salvar Alterações
              </Button>
            </YStack>
          </Card>

          <Card backgroundColor="white" padding="$5" borderRadius="$4" elevation={2}>
            <YStack space="$4">
              <XStack space="$2" alignItems="center" borderBottomWidth={1} borderColor="#F4F4F4" paddingBottom="$2">
                <TreePine size={18} color="#3F4E39" />
                <Text color="$grafite" fontWeight="700" fontSize="$4">Seus Talhões / Áreas Monitoradas</Text>
              </XStack>

              <YStack space="$3" backgroundColor="$inputBg" padding="$4" borderRadius="$4">
                <Text color="$grafite" fontWeight="700" fontSize="$2">
                  {editingTalhaoId ? 'Modificar Talhão' : 'Novo Talhão'}
                </Text>
                
                <XStack gap="$4" flexWrap="wrap" alignItems="flex-end" mb="$2">
                  <YStack flex={2} minWidth={200} space="$1">
                    <Label fontSize="$1" color="$gray10" fontWeight="600">Identificação / Nome</Label>
                    <Input placeholder="Ex: Talhão Sul - Setor B" value={newTalhaoName} onChangeText={setNewTalhaoName} backgroundColor="white" color="$grafite" borderRadius="$4" />
                  </YStack>
                  <YStack flex={1} minWidth={120} space="$1">
                    <Label fontSize="$1" color="$gray10" fontWeight="600">Qtd. de Plantas</Label>
                    <Input placeholder="Ex: 120" value={newTalhaoSize} onChangeText={setNewTalhaoSize} keyboardType="numeric" backgroundColor="white" color="$grafite" borderRadius="$4" />
                  </YStack>
                </XStack>

                {/* 🟢 Lista Direta de Fenofases (Substitui o Select/Sheet quebrado) */}
                <YStack space="$1.5" mb="$2">
                  <Label fontSize="$1" color="$gray10" fontWeight="600">Fenofase Atual</Label>
                  <YStack space="$2" mt="$1">
                    {FENOFASE_OPCOES.map((item) => (
                      <Button
                        key={item.id}
                        size="$3"
                        justifyContent="flex-start"
                        backgroundColor={newTalhaoFenofaseId === item.id ? '#3F4E39' : 'white'}
                        borderColor={newTalhaoFenofaseId === item.id ? '#3F4E39' : '#E6DEC9'}
                        borderWidth={1}
                        onPress={() => setNewTalhaoFenofaseId(item.id)}
                        borderRadius="$4"
                      >
                        <Text 
                          color={newTalhaoFenofaseId === item.id ? 'white' : '$grafite'} 
                          fontSize="$2" 
                          fontWeight={newTalhaoFenofaseId === item.id ? "700" : "500"}
                          flexShrink={1}
                        >
                          {item.name}
                        </Text>
                      </Button>
                    ))}
                  </YStack>
                </YStack>

                <XStack justifyContent="space-between" alignItems="center" marginTop="$1" flexWrap="wrap" gap="$3">
                  <XStack space="$2">
                    <Button size="$2.5" bg={newTalhaoCulture === 'goiaba' ? '#3F4E39' : 'white'} color={newTalhaoCulture === 'goiaba' ? 'white' : '$grafite'} onPress={() => setNewTalhaoCulture('goiaba')} borderRadius="$4">Goiaba</Button>
                    <Button size="$2.5" bg={newTalhaoCulture === 'maracuja' ? '#3F4E39' : 'white'} color={newTalhaoCulture === 'maracuja' ? 'white' : '$grafite'} onPress={() => setNewTalhaoCulture('maracuja')} borderRadius="$4">Maracujá</Button>
                    <Button size="$2.5" bg={newTalhaoCulture === 'manga' ? '#3F4E39' : 'white'} color={newTalhaoCulture === 'manga' ? 'white' : '$grafite'} onPress={() => setNewTalhaoCulture('manga')} borderRadius="$4">Manga</Button>
                  </XStack>
                  
                  <XStack space="$2">
                    {editingTalhaoId && (
                      <Button size="$2.5" backgroundColor="transparent" color="$gray10" fontWeight="600" onPress={resetTalhaoForm}>
                        Cancelar
                      </Button>
                    )}
                    <Button size="$2.5" backgroundColor="#2B2E35" color="white" icon={editingTalhaoId ? undefined : Plus} onPress={handleSaveTalhao} borderRadius="$4">
                      {editingTalhaoId ? 'Atualizar' : 'Adicionar'}
                    </Button>
                  </XStack>
                </XStack>
              </YStack>

              <YStack space="$2" marginTop="$2">
                {talhoes.map((t) => (
                  <XStack mb="$2" key={t.id} backgroundColor="white" borderWidth={1} borderColor="#E6DEC9" padding="$3" borderRadius="$4" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap="$3">
                    <YStack space="$2" flex={1} minWidth={200}>
                      <Text color="$grafite" fontWeight="700" fontSize="$3">{t.title}</Text>
                      <XStack alignItems="center" flexWrap="wrap" gap="$2">
                        <Text color="$oliva" fontWeight="600" fontSize="$1" backgroundColor="$inputBg" paddingHorizontal={6} paddingVertical={2} borderRadius={4}>
                          {t.culture ? t.culture.charAt(0).toUpperCase() + t.culture.slice(1) : 'Cultura'}
                        </Text>
                        <Text color="$gray10" fontSize="$1">Fase: <Text fontWeight="700" color="$brandGreen">{t.phase}</Text></Text>
                        {t.plantCount ? <Text color="$gray10" fontSize="$1">• {t.plantCount} Plantas</Text> : null}
                      </XStack>
                    </YStack>
                    
                    <XStack space="$2" alignItems="center">
                      <Button size="$2" circular chromeless backgroundColor="$inputBg" icon={<Edit3 size={16} color="#3F4E39" />} onPress={() => handleEditTalhaoClick(t)} />
                      <Button size="$2" circular chromeless backgroundColor="#FDF2E9" icon={<Trash2 size={16} color="#E05A47" />} onPress={() => handleRemoveTalhao(t.id)} />
                    </XStack>
                  </XStack>
                ))}
              </YStack>

            </YStack>
          </Card>

        </YStack>
      </ScrollView>
    </XStack>
  );
}

const styles = StyleSheet.create({ 
  container: { flex: 1, backgroundColor: '#F3EBDE' }, 
  scrollContent: { padding: 24, paddingBottom: 40 } 
});