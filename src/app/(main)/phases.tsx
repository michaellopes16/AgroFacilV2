import { Activity, ChevronDown, ChevronUp, Edit3, Eye, FlaskConical, Gauge, Plus, ShieldAlert, Trash2 } from '@tamagui/lucide-icons-2';
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { useEffect, useState } from 'react';
import { Alert, Platform, ScrollView, StyleSheet, useWindowDimensions } from 'react-native';
import { Button, Card, Input, Label, Text, TextArea, XStack, YStack } from 'tamagui';

import { database, Phenophase } from '@/model/database';
import { sincronizarBanco } from '@/model/sync';

export default function PhasesScreen() {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 1024;

  const [userId, setUserId] = useState<string>('');
  const [phenophasesList, setPhenophasesList] = useState<Phenophase[]>([]);
  const [showMobileForm, setShowMobileForm] = useState(false);
  
  // 🟢 Visualização Ativa (Goiaba ou Maracujá)
  const [activeCultureTab, setActiveCultureTab] = useState<'Goiaba' | 'Maracujá'>('Goiaba');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  
  // Controle de Edição
  const [editingPhaseId, setEditingPhaseId] = useState<string | null>(null);

  // Estados do formulário
  const [formCulture, setFormCulture] = useState<'Goiaba' | 'Maracujá'>('Goiaba');
  const [phenophase, setPhenophase] = useState('');
  const [target, setTarget] = useState('');
  const [product, setProduct] = useState('');
  const [dose, setDose] = useState('');
  const [obs, setObs] = useState('');

  // 1. Carrega o usuário logado (Apenas para o Push/Sync)
  useEffect(() => {
    async function loadUser() {
      const id = Platform.OS === 'web' 
        ? localStorage.getItem('AGROFACIL_USER_ID') 
        : await SecureStore.getItemAsync('AGROFACIL_USER_ID');
      setUserId(id || 'd8e7a334-3d7b-497d-b941-6c2e4c2ed3e8');
    }
    loadUser();
  }, []);

  // 2. Ouve a tabela de Fenofases em tempo real (SEM FILTRO DE USUÁRIO)
  useEffect(() => {
    // 🟢 Busca TODAS as fenofases do banco, independente de quem criou
    const phaseQuery = database.get<Phenophase>('phenophases').query();
    const sub = phaseQuery.observe().subscribe(setPhenophasesList);

    return () => sub.unsubscribe();
  }, []);

  const togglePhase = (id: string) => {
    setExpandedId(expandedId === id ? null : id);
  };

  const resetForm = () => {
    setEditingPhaseId(null);
    setFormCulture(activeCultureTab);
    setPhenophase('');
    setTarget('');
    setProduct('');
    setDose('');
    setObs('');
    setShowMobileForm(false);
  };

  const handleEditPhase = (item: Phenophase) => {
    setEditingPhaseId(item.id);
    setFormCulture((item.culture as 'Goiaba' | 'Maracujá') || 'Goiaba');
    setPhenophase(item.phenophase || '');
    setTarget(item.target || '');
    setProduct(item.product || '');
    setDose(item.dose || '');
    setObs(item.obs || '');
    setShowMobileForm(true);
    setExpandedId(item.id);
  };

  const handleSavePhase = async () => {
    if (!phenophase.trim()) return;

    try {
      await database.write(async () => {
        if (editingPhaseId) {
          const itemToUpdate = await database.get<Phenophase>('phenophases').find(editingPhaseId);
          await itemToUpdate.update((phase) => {
            phase.culture = formCulture;
            phase.phenophase = phenophase.trim();
            phase.target = target.trim();
            phase.product = product.trim();
            phase.dose = dose.trim();
            phase.obs = obs.trim();
            phase._raw.updated_at = Date.now();
          });
        } else {
          await database.get<Phenophase>('phenophases').create((phase) => {
            phase._raw.id = Crypto.randomUUID();
            phase.userId = 'global'; // 🟢 Marca explícita de dado comunitário
            phase.culture = formCulture;
            phase.phenophase = phenophase.trim();
            phase.target = target.trim();
            phase.product = product.trim();
            phase.dose = dose.trim();
            phase.obs = obs.trim();
            phase._raw.created_at = Date.now();
            phase._raw.updated_at = Date.now();
          });
        }
      });

      setActiveCultureTab(formCulture);
      resetForm();
      if (userId) sincronizarBanco(userId).catch(console.error);
    } catch (error) {
      console.error('Erro ao salvar fenofase:', error);
    }
  };

  const handleDeletePhase = async (item: Phenophase) => {
    const executarDelecao = async () => {
      try {
        await database.write(async () => {
          await item.markAsDeleted();
        });
        if (userId) sincronizarBanco(userId).catch(console.error);
      } catch (error) {
        console.error('Erro ao excluir fenofase:', error);
      }
    };

    if (Platform.OS === 'web') {
      if (window.confirm(`Deseja excluir a fase "${item.phenophase}" de todos os usuários?`)) executarDelecao();
    } else {
      Alert.alert('Excluir Fase Global', `Deseja excluir a fase "${item.phenophase}"? Isso afetará todos.`, [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Excluir', style: 'destructive', onPress: executarDelecao }
      ]);
    }
  };

  // Filtra as fases baseadas na aba ativa
  const displayedPhases = phenophasesList.filter(p => p.culture === activeCultureTab);

  const renderFormFields = () => (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 20 }}>
      <YStack space="$3">
        <YStack space="$1">
          <Label color="$grafite" fontWeight="600" fontSize="$2">Cultura da Fenofase</Label>
          <XStack space="$2">
            <Button flex={1} size="$3" bg={formCulture === 'Goiaba' ? '#3F4E39' : '$inputBg'} color={formCulture === 'Goiaba' ? 'white' : '$grafite'} onPress={() => setFormCulture('Goiaba')} borderRadius="$4">Goiaba</Button>
            <Button flex={1} size="$3" bg={formCulture === 'Maracujá' ? '#3F4E39' : '$inputBg'} color={formCulture === 'Maracujá' ? 'white' : '$grafite'} onPress={() => setFormCulture('Maracujá')} borderRadius="$4">Maracujá</Button>
          </XStack>
        </YStack>

        <YStack space="$1">
          <Label color="$grafite" fontWeight="600" fontSize="$2">Estágio / Fenofase</Label>
          <Input placeholder="Ex: Florescimento" value={phenophase} onChangeText={setPhenophase} backgroundColor="$inputBg" color="$grafite" borderRadius="$4" />
        </YStack>

        <YStack space="$1">
          <Label color="$grafite" fontWeight="600" fontSize="$2">Alvo / Fitossanidade</Label>
          <Input placeholder="Ex: Ferrugem, Mosca-das-frutas" value={target} onChangeText={setTarget} backgroundColor="$inputBg" color="$grafite" borderRadius="$4" />
        </YStack>

        <XStack space="$3">
          <YStack flex={1} space="$1">
            <Label color="$grafite" fontWeight="600" fontSize="$2">Produto Base</Label>
            <Input placeholder="Ex: Ciproconazol" value={product} onChangeText={setProduct} backgroundColor="$inputBg" color="$grafite" borderRadius="$4" mr="$2" />
          </YStack>
          <YStack flex={1} space="$1">
            <Label color="$grafite" fontWeight="600" fontSize="$2">Dosagem Sugerida</Label>
            <Input placeholder="Ex: 0.2ml / L" value={dose} onChangeText={setDose} backgroundColor="$inputBg" color="$grafite" borderRadius="$4"/>
          </YStack>
        </XStack>

        <YStack space="$1">
          <Label color="$grafite" fontWeight="600" fontSize="$2">Observações e Recomendações</Label>
          <TextArea placeholder="Ex: Evitar horários de alta radiação..." value={obs} onChangeText={setObs} backgroundColor="$inputBg" color="$grafite" borderRadius="$4" minHeight={80} />
        </YStack>

        <Button backgroundColor="#3F4E39" color="white" fontWeight="700" marginTop="$2" icon={editingPhaseId ? undefined : Plus} onPress={handleSavePhase} borderRadius="$4">
          {editingPhaseId ? 'Atualizar Fenofase Global' : 'Cadastrar Fenofase Global'}
        </Button>

        {editingPhaseId && (
          <Button bg="$inputBg" color="$grafite" fontWeight="600" onPress={resetForm} borderRadius="$4">
            Cancelar Edição
          </Button>
        )}
      </YStack>
    </ScrollView>
  );

  return (
    <XStack flex={1} backgroundColor="#F3EBDE">
      <ScrollView style={styles.container} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <YStack space="$5" width="100%" maxWidth={isDesktop ? 800 : undefined} alignSelf="center">
          
          <XStack justifyContent="space-between" alignItems="center" flexWrap="wrap" space="$2">
            <YStack space="$1">
              <Text color="$grafite" fontSize="$5" fontWeight="700">Calendário de Fenofases</Text>
              <Text color="$gray10" fontSize="$2">Catálogo compartilhado de manejo por estágio produtivo</Text>
            </YStack>
            {!isDesktop && (
              <Button size="$3" backgroundColor="#3F4E39" color="white" onPress={showMobileForm ? resetForm : () => { setFormCulture(activeCultureTab); setShowMobileForm(true); }} borderRadius="$4">
                {showMobileForm ? 'Ver Guia' : '+ Nova Fase'}
              </Button>
            )}
          </XStack>

          {/* 🟢 ABAS DE SELEÇÃO DE CULTURA */}
          {(!showMobileForm || isDesktop) && (
            <XStack space="$2" paddingBottom="$2" borderBottomWidth={1} borderColor="#E6DEC9">
              <Button flex={1} size="$3" chromeless={activeCultureTab !== 'Goiaba'} bg={activeCultureTab === 'Goiaba' ? 'white' : 'transparent'} color={activeCultureTab === 'Goiaba' ? '#3F4E39' : '$gray10'} fontWeight="700" onPress={() => setActiveCultureTab('Goiaba')} borderRadius="$4" elevation={activeCultureTab === 'Goiaba' ? '$1' : 0}>
                Tratos da Goiaba
              </Button>
              <Button flex={1} size="$3" chromeless={activeCultureTab !== 'Maracujá'} bg={activeCultureTab === 'Maracujá' ? 'white' : 'transparent'} color={activeCultureTab === 'Maracujá' ? '#3F4E39' : '$gray10'} fontWeight="700" onPress={() => setActiveCultureTab('Maracujá')} borderRadius="$4" elevation={activeCultureTab === 'Maracujá' ? '$1' : 0}>
                Tratos do Maracujá
              </Button>
            </XStack>
          )}

          {(!isDesktop && showMobileForm) && (
            <Card backgroundColor="white" padding="$5" borderRadius="$4" elevation="$1">
              <Text color="$grafite" fontSize="$4" fontWeight="700" marginBottom="$2">
                {editingPhaseId ? 'Editar Fase Técnica' : 'Nova Fase Técnica'}
              </Text>
              {renderFormFields()}
            </Card>
          )}

          {(isDesktop || !showMobileForm) && (
            <YStack space="$3">
              {displayedPhases.length === 0 && (
                <Card backgroundColor="white" padding="$5" borderRadius="$4" alignItems="center">
                  <Text color="$gray10" fontWeight="600">Nenhum protocolo cadastrado para {activeCultureTab}.</Text>
                </Card>
              )}
              
              {displayedPhases.map((phase) => {
                const isExpanded = expandedId === phase.id;
                
                return (
                  <Card key={phase.id} backgroundColor="white" borderRadius="$4" mb="$2" elevation="$1" overflow="hidden" borderWidth={isExpanded ? 1 : 0} borderColor="#3F4E39">
                    {/* Cabeçalho Clicável */}
                    <Button backgroundColor={isExpanded ? "#F3EBDE" : "white"} padding="$4" height={60} chromeless borderRadius={0} onPress={() => togglePhase(phase.id)} justifyContent="space-between" alignItems="center" pressStyle={{ backgroundColor: '#F4F4F4' }}>
                      <XStack space="$3" alignItems="center">
                        <YStack backgroundColor={isExpanded ? "#3F4E39" : "$inputBg"} padding="$2" borderRadius="$3">
                          <Activity size={18} color={isExpanded ? "white" : "#3F4E39"} />
                        </YStack>
                        <Text color="$grafite" fontWeight="700" fontSize="$4">
                          {phase.phenophase}
                        </Text>
                      </XStack>
                      {isExpanded ? <ChevronUp size={20} color="#3F4E39" /> : <ChevronDown size={20} color="#A0A0A0" />}
                    </Button>

                    {/* Conteúdo Expandido */}
                    {isExpanded && (
                      <YStack padding="$5" space="$4" borderTopWidth={1} borderColor="#E6DEC9" backgroundColor="#FFF">
                        
                        <XStack justifyContent="flex-end" space="$2" mb="$2">
                          <Button size="$3" circular chromeless backgroundColor="$inputBg" icon={<Edit3 size={16} color="#3F4E39" />} onPress={() => handleEditPhase(phase)} />
                          <Button size="$3" circular chromeless backgroundColor="#FDF2E9" icon={<Trash2 size={16} color="#E05A47" />} onPress={() => handleDeletePhase(phase)} />
                        </XStack>

                        <XStack flexWrap="wrap" gap="$5" rowGap="$4" width="100%">
                          <YStack minWidth={260} flex={1} space="$1.5">
                            <XStack space="$1.5" alignItems="center">
                              <ShieldAlert size={14} color="#E05A47" />
                              <Label fontSize="$1" fontWeight="700" color="$gray9" textTransform="uppercase" padding={0} height="auto">Alvo / Fitossanidade</Label>
                            </XStack>
                            <Text color="$grafite" fontSize="$3" fontWeight="600" pl="$5">{phase.target || 'Não informado'}</Text>
                          </YStack>

                          <YStack minWidth={260} flex={1} space="$1.5">
                            <XStack space="$1.5" alignItems="center">
                              <FlaskConical size={14} color="#3F4E39" />
                              <Label fontSize="$1" fontWeight="700" color="$gray9" textTransform="uppercase" padding={0} height="auto">Produto / Princípio Ativo</Label>
                            </XStack>
                            <Text color="$grafite" fontSize="$3" fontWeight="600" pl="$5">{phase.product || 'Não informado'}</Text>
                          </YStack>
                        </XStack>

                        <YStack space="$1.5" marginTop="$2">
                          <XStack space="$1.5" alignItems="center">
                            <Gauge size={14} color="#3F4E39" mr="$1" />
                            <Label fontSize="$1" fontWeight="700" color="$gray9" textTransform="uppercase" padding={0} height="auto">Dosagem Sugerida</Label>
                          </XStack>
                          <Text color="#3F4E39" fontSize="$3" fontWeight="700" pl="$5">{phase.dose || 'Não informada'}</Text>
                        </YStack>

                        {phase.obs ? (
                          <YStack space="$2" backgroundColor="#FDFBF7" padding="$4" borderRadius="$3" borderLeftWidth={3} borderColor="#3F4E39" marginTop="$3">
                            <XStack space="$2" alignItems="center">
                              <Eye size={14} color="#3F4E39" />
                              <Text fontSize="$1" fontWeight="700" color="$oliva" textTransform="uppercase">Recomendações e Observações</Text>
                            </XStack>
                            <Text color="$gray10" fontSize="$2" pl="$5" lineHeight={14.5}>{phase.obs}</Text>
                          </YStack>
                        ) : null}

                      </YStack>
                    )}
                  </Card>
                );
              })}
            </YStack>
          )}

        </YStack>
      </ScrollView>

      {/* 🖥️ COLUNA DA DIREITA: FORMULÁRIO DE ENTRADA (WEB) */}
      {isDesktop && (
        <YStack width={350} backgroundColor="white" padding="$5" space="$4" borderLeftWidth={1} borderColor="#E6DEC9" height="100%">
          <XStack space="$2" alignItems="center" marginBottom="$2">
            <Activity size={20} color="#3F4E39" />
            <Text color="$grafite" fontSize="$4" fontWeight="700">
              {editingPhaseId ? 'Modificar Fenofase' : 'Adicionar Fenofase'}
            </Text>
          </XStack>
          {renderFormFields()}
        </YStack>
      )}

    </XStack>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F3EBDE' },
  scrollContent: { padding: 24, paddingBottom: 40 },
});