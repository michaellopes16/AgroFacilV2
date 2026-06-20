import { Beaker, Calendar, ChevronDown, Edit3, FlaskConical, Plus, Trash2 } from '@tamagui/lucide-icons-2';
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { useEffect, useState } from 'react';
import { Alert, Platform, ScrollView, StyleSheet, useWindowDimensions } from 'react-native';
import { Button, Card, Input, Label, Select, Text, TextArea, XStack, YStack } from 'tamagui';

import { Crop, database, SoilAnalysis } from '@/model/database';
import { sincronizarBanco } from '@/model/sync';
import { Q } from '@nozbe/watermelondb';

export default function SoilAnalysisScreen() {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 1024;

  const [userId, setUserId] = useState<string>('');
  const [analysesList, setAnalysesList] = useState<SoilAnalysis[]>([]);
  const [cropsList, setCropsList] = useState<Crop[]>([]);
  const [showMobileForm, setShowMobileForm] = useState(false);

  const [editingAnalysisId, setEditingAnalysisId] = useState<string | null>(null);

  // Estados do formulário
  const [talhao, setTalhao] = useState('');
  const [culture, setCulture] = useState<'Goiaba' | 'Maracujá'>('Goiaba');
  const [date, setDate] = useState('');
  const [laboratorio, setLaboratorio] = useState('');
  const [recomendacao, setRecomendacao] = useState('');
  const [ph, setPh] = useState('');
  const [mo, setMo] = useState('');
  const [p, setP] = useState('');
  const [k, setK] = useState('');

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

  // 2. Ouve as Análises e Roças em tempo real
  useEffect(() => {
    if (!userId) return;
    
    const analysisQuery = database.get<SoilAnalysis>('soil_analyses').query(Q.where('user_id', userId));
    const subAnalyses = analysisQuery.observe().subscribe(setAnalysesList);
    
    const cropsQuery = database.get<Crop>('crops').query(Q.where('user_id', userId));
    const subCrops = cropsQuery.observe().subscribe(setCropsList);

    return () => {
      subAnalyses.unsubscribe();
      subCrops.unsubscribe();
    };
  }, [userId]);

  const cropOptions = cropsList.length > 0 
    ? cropsList.map(c => c.title) 
    : ['Área Geral (Nenhuma roça cadastrada)'];

  useEffect(() => {
    if (!talhao && cropOptions.length > 0) {
      setTalhao(cropOptions[0]);
    }
  }, [cropOptions, talhao]);

  const resetForm = () => {
    setEditingAnalysisId(null);
    setTalhao(cropOptions.length > 0 ? cropOptions[0] : '');
    setCulture('Goiaba');
    setDate('');
    setLaboratorio('');
    setRecomendacao('');
    setPh('');
    setMo('');
    setP('');
    setK('');
    setShowMobileForm(false);
  };

  const handleEditAnalysis = (item: SoilAnalysis) => {
    setEditingAnalysisId(item.id);
    setTalhao(item.talhao || cropOptions[0]);
    setCulture((item.culture as 'Goiaba' | 'Maracujá') || 'Goiaba');
    setDate(item.dateString || '');
    setLaboratorio(item.laboratorio || '');
    setRecomendacao(item.recomendacaoCalcario || '');
    setPh(item.phSolo ? item.phSolo.toString() : '');
    setMo(item.materiaOrganica ? item.materiaOrganica.toString() : '');
    setP(item.p ? item.p.toString() : '');
    setK(item.k ? item.k.toString() : '');
    setShowMobileForm(true);
  };

  const handleSaveAnalysis = async () => {
    if (!date.trim() || !ph.trim()) return;

    const phNum = parseFloat(ph.replace(',', '.')) || 0;
    const moNum = parseFloat(mo.replace(',', '.')) || 0;
    const pNum = parseFloat(p.replace(',', '.')) || 0;
    const kNum = parseFloat(k.replace(',', '.')) || 0;

    let diagnosis = 'Ideal';
    if (phNum < 5.5) diagnosis = 'Corrigir Acidez';
    else if (pNum < 10) diagnosis = 'Baixo Fósforo';

    try {
      await database.write(async () => {
        if (editingAnalysisId) {
          const itemToUpdate = await database.get<SoilAnalysis>('soil_analyses').find(editingAnalysisId);
          await itemToUpdate.update((analysis) => {
            analysis.talhao = talhao;
            analysis.culture = culture;
            analysis.dateString = date.trim();
            analysis.laboratorio = laboratorio.trim() || 'Não informado';
            analysis.recomendacaoCalcario = recomendacao.trim() || '';
            analysis.phSolo = phNum;
            analysis.materiaOrganica = moNum;
            analysis.p = pNum;
            analysis.k = kNum;
            analysis.status = diagnosis;
            analysis._raw.updated_at = Date.now();
          });
        } else {
          await database.get<SoilAnalysis>('soil_analyses').create((analysis) => {
            analysis._raw.id = Crypto.randomUUID();
            analysis.userId = userId;
            analysis.propertyId = 'fb9cd090-16aa-4467-87f8-985a7ff193d1';
            analysis.talhao = talhao;
            analysis.culture = culture;
            analysis.dateString = date.trim();
            analysis.laboratorio = laboratorio.trim() || 'Não informado';
            analysis.recomendacaoCalcario = recomendacao.trim() || '';
            analysis.phSolo = phNum;
            analysis.materiaOrganica = moNum;
            analysis.p = pNum;
            analysis.k = kNum;
            analysis.status = diagnosis;
            analysis._raw.created_at = Date.now();
            analysis._raw.updated_at = Date.now();
          });
        }
      });

      resetForm();
      sincronizarBanco(userId).catch(console.error);
    } catch (error) {
      console.error('Erro ao salvar análise:', error);
    }
  };

  const handleDeleteAnalysis = async (item: SoilAnalysis) => {
    const executarDelecao = async () => {
      try {
        await database.write(async () => {
          await item.markAsDeleted();
        });
        sincronizarBanco(userId).catch(console.error);
      } catch (error) {
        console.error('Erro ao excluir análise:', error);
      }
    };

    if (Platform.OS === 'web') {
      if (window.confirm(`Deseja excluir a análise de "${item.dateString}"?`)) executarDelecao();
    } else {
      Alert.alert('Excluir Laudo', `Deseja excluir a análise de "${item.dateString}"?`, [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Excluir', style: 'destructive', onPress: executarDelecao }
      ]);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'Ideal': return { bg: '#EBF5EB', text: '#2E6930' };
      case 'Corrigir Acidez': return { bg: '#FDF2F2', text: '#C81E1E' };
      default: return { bg: '#FEF6EE', text: '#B43403' };
    }
  };

  const handleDateChange = (text: string) => {
    if (Platform.OS === 'web') {
      if (text.includes('-')) {
        const [y, m, d] = text.split('-');
        setDate(`${d}/${m}/${y}`);
      } else {
        setDate(text);
      }
    } else {
      let formatted = text.replace(/\D/g, '');
      if (formatted.length > 2) formatted = formatted.replace(/^(\d{2})(\d)/, '$1/$2');
      if (formatted.length > 5) formatted = formatted.replace(/^(\d{2})\/(\d{2})(\d)/, '$1/$2/$3');
      setDate(formatted.substring(0, 10));
    }
  };

  const renderFormFields = () => (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 20 }}>
      <YStack space="$3">
        
        <YStack space="$1">
          <Label color="$grafite" fontWeight="600" fontSize="$2">Talhão / Área Amostrada</Label>
          <Select value={talhao} onValueChange={setTalhao}>
            <Select.Trigger backgroundColor="$inputBg" iconAfter={ChevronDown} borderRadius="$4">
              <Select.Value color="$grafite" />
            </Select.Trigger>
            <Select.Content backgroundColor="white" borderRadius="$4" elevation="$2">
              <Select.Viewport padding="$2">
                {cropOptions.map((item, index) => (
                  <Select.Item index={index} key={index.toString()} value={item} padding="$2" borderRadius="$2" pressStyle={{ backgroundColor: '$inputBg' }}>
                    <Select.ItemText color="$grafite">{item}</Select.ItemText>
                  </Select.Item>
                ))}
              </Select.Viewport>
            </Select.Content>
          </Select>
        </YStack>

        <YStack space="$1">
          <Label color="$grafite" fontWeight="600" fontSize="$2">Cultura Destinada</Label>
          <XStack space="$2">
            <Button flex={1} size="$3" bg={culture === 'Goiaba' ? '#3F4E39' : '$inputBg'} color={culture === 'Goiaba' ? 'white' : '$grafite'} onPress={() => setCulture('Goiaba')} borderRadius="$4">Goiaba</Button>
            <Button flex={1} size="$3" bg={culture === 'Maracujá' ? '#3F4E39' : '$inputBg'} color={culture === 'Maracujá' ? 'white' : '$grafite'} onPress={() => setCulture('Maracujá')} borderRadius="$4">Maracujá</Button>
          </XStack>
        </YStack>

        <XStack space="$3">
          <YStack flex={1} space="$1">
            <Label color="$grafite" fontWeight="600" fontSize="$2">Data da Coleta</Label>
            {/* 🟢 DatePicker Centralizado Verticalmente */}
            <Input 
              {...(Platform.OS === 'web' ? { type: 'date' } as any : {})}
              placeholder="DD/MM/YYYY" 
              value={Platform.OS === 'web' && date ? date.split('/').reverse().join('-') : date} 
              onChangeText={handleDateChange} 
              keyboardType="numeric"
              backgroundColor="$inputBg" 
              color="$grafite" 
              borderRadius="$4" 
              justifyContent="center"
              alignItems="center"
              paddingVertical={Platform.OS === 'web' ? 8 : undefined}
            />
          </YStack>
          <YStack flex={1} space="$1">
            <Label color="$grafite" fontWeight="600" fontSize="$2">Laboratório</Label>
            <Input placeholder="Ex: LabSolo" value={laboratorio} onChangeText={setLaboratorio} backgroundColor="$inputBg" color="$grafite" borderRadius="$4"/>
          </YStack>
        </XStack>

        <XStack space="$3">
          <YStack flex={1} space="$1">
            <Label color="$grafite" fontWeight="600" fontSize="$2">pH (Água)</Label>
            <Input placeholder="Ex: 6.0" value={ph} onChangeText={setPh} keyboardType="numeric" backgroundColor="$inputBg" color="$grafite" borderRadius="$4" />
          </YStack>
          <YStack flex={1} space="$1">
            <Label color="$grafite" fontWeight="600" fontSize="$2">M.O. (%)</Label>
            <Input placeholder="Ex: 2.5" value={mo} onChangeText={setMo} keyboardType="numeric" backgroundColor="$inputBg" color="$grafite" borderRadius="$4"/>
          </YStack>
        </XStack>

        <XStack space="$3">
          <YStack flex={1} space="$1">
            <Label color="$grafite" fontWeight="600" fontSize="$2">Fósforo (P)</Label>
            <Input placeholder="mg/dm³" value={p} onChangeText={setP} keyboardType="numeric" backgroundColor="$inputBg" color="$grafite" borderRadius="$4" />
          </YStack>
          <YStack flex={1} space="$1">
            <Label color="$grafite" fontWeight="600" fontSize="$2">Potássio (K)</Label>
            <Input placeholder="mg/dm³" value={k} onChangeText={setK} keyboardType="numeric" backgroundColor="$inputBg" color="$grafite" borderRadius="$4" />
          </YStack>
        </XStack>

        <YStack space="$1">
          <Label color="$grafite" fontWeight="600" fontSize="$2">Recomendação Técnica</Label>
          <TextArea 
            placeholder="Ex: Aplicar 2 t/ha de calcário..." 
            value={recomendacao} 
            onChangeText={setRecomendacao} 
            backgroundColor="$inputBg" 
            color="$grafite" 
            borderRadius="$4" 
            minHeight={80}
          />
        </YStack>

        <Button backgroundColor="#3F4E39" color="white" fontWeight="700" marginTop="$2" icon={editingAnalysisId ? undefined : Plus} onPress={handleSaveAnalysis} borderRadius="$4">
          {editingAnalysisId ? 'Atualizar Análise' : 'Salvar Análise'}
        </Button>

        {editingAnalysisId && (
          <Button bg="$inputBg" color="$grafite" fontWeight="600" onPress={resetForm} borderRadius="$4">
            Cancelar Edição
          </Button>
        )}
      </YStack>
    </ScrollView>
  );

  return (
    <XStack flex={1} backgroundColor="#F3EBDE">
      
      {/* 🧪 COLUNA DA ESQUERDA: LAUDOS REGISTRADOS */}
      <ScrollView style={styles.container} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <YStack space="$5" width="100%" maxWidth={isDesktop ? 650 : undefined} alignSelf="center">
          
          <XStack justifyContent="space-between" alignItems="center" flexWrap="wrap" space="$2">
            <YStack space="$1">
              <Text color="$grafite" fontSize="$5" fontWeight="700">Análises de Solo</Text>
              <Text color="$gray10" fontSize="$2">Monitore a fertilidade, acidez e necessidade de calagem</Text>
            </YStack>
            {!isDesktop && (
              <Button size="$3" backgroundColor="#3F4E39" color="white" onPress={showMobileForm ? resetForm : () => setShowMobileForm(true)} borderRadius="$4">
                {showMobileForm ? 'Ver Histórico' : '+ Nova'}
              </Button>
            )}
          </XStack>

          {(!isDesktop && showMobileForm) && (
            <Card backgroundColor="white" padding="$5" borderRadius="$4" elevation="$1" maxHeight={600}>
              <Text color="$grafite" fontSize="$4" fontWeight="700" marginBottom="$2">
                {editingAnalysisId ? 'Editar Laudo Técnico' : 'Novo Laudo Técnico'}
              </Text>
              {renderFormFields()}
            </Card>
          )}

          {(isDesktop || !showMobileForm) && (
            <YStack space="$4">
              {analysesList.map((item) => {
                const itemStatus = item.status || 'Ideal';
                const colors = getStatusColor(itemStatus);
                
                return (
                  <Card key={item.id} backgroundColor="white" padding="$5" borderRadius="$4" elevation="$1" mb="$2">
                    <YStack space="$4">
                      
                      <XStack justifyContent="space-between" alignItems="flex-start" space="$3" >
                        <YStack space="$1" flex={1} mb="$2" mr="$2">
                          <XStack space="$2" alignItems="center">
                            <FlaskConical size={16} color="#3F4E39" />
                            <Text color="$grafite" fontWeight="700" fontSize="$4">{item.talhao || 'Geral'}</Text>
                          </XStack>
                          <XStack space="$3" alignItems="center" marginTop="$1">
                            <Text color="$oliva" fontWeight="600" fontSize="$1" backgroundColor="$inputBg" paddingHorizontal={10} paddingVertical={3} borderRadius={4}>
                              {item.culture || 'Não definida'}
                            </Text>
                            <XStack space="$1" alignItems="center">
                              <Calendar size={12} color="#A0A0A0" />
                              <Text color="$gray10" fontSize="$2">{item.dateString}</Text>
                            </XStack>
                          </XStack>
                          {item.laboratorio && item.laboratorio !== 'Não informado' && (
                            <Text color="$gray10" fontSize="$2" mt="$1">Lab: {item.laboratorio}</Text>
                          )}
                        </YStack>
                        
                        <XStack space="$2" alignItems="center">
                          <Text backgroundColor={colors.bg} color={colors.text} fontWeight="700" fontSize="$1" paddingHorizontal={10} paddingVertical={4} borderRadius={20}>
                            {itemStatus}
                          </Text>
                          <Button size="$3" circular chromeless backgroundColor="$inputBg" icon={<Edit3 size={16} color="#3F4E39" />} onPress={() => handleEditAnalysis(item)} />
                          <Button size="$3" circular chromeless backgroundColor="#FDF2E9" icon={<Trash2 size={16} color="#E05A47" />} onPress={() => handleDeleteAnalysis(item)} />
                        </XStack>
                      </XStack>

                      <XStack backgroundColor="#FDFBF7" padding="$3" borderRadius="$3" justifyContent="space-between" flexWrap="wrap" gap="$3">
                        <YStack alignItems="center" minWidth={50} space="$1">
                          <Text color="$gray10" fontSize="$1" fontWeight="600">pH</Text>
                          <Text color="$grafite" fontSize="$3" fontWeight="700">{item.phSolo}</Text>
                        </YStack>
                        <YStack alignItems="center" minWidth={50} space="$1">
                          <Text color="$gray10" fontSize="$1" fontWeight="600">M.O.</Text>
                          <Text color="$grafite" fontSize="$3" fontWeight="700">{item.materiaOrganica}%</Text>
                        </YStack>
                        <YStack alignItems="center" minWidth={50} space="$1">
                          <Text color="$gray10" fontSize="$1" fontWeight="600">Fósforo (P)</Text>
                          <Text color="$grafite" fontSize="$3" fontWeight="700">{item.p}</Text>
                        </YStack>
                        <YStack alignItems="center" minWidth={50} space="$1">
                          <Text color="$gray10" fontSize="$1" fontWeight="600">Potássio (K)</Text>
                          <Text color="$grafite" fontSize="$3" fontWeight="700">{item.k}</Text>
                        </YStack>
                      </XStack>

                      {/* 🟢 Exibe a recomendação se existir */}
                      {item.recomendacaoCalcario ? (
                        <YStack backgroundColor="#FDF2E9" padding="$3" borderRadius="$3" mt="$1">
                          <Text color="#B43403" fontSize="$1" fontWeight="700" mb="$1">RECOMENDAÇÃO TÉCNICA</Text>
                          <Text color="$grafite" fontSize="$2">{item.recomendacaoCalcario}</Text>
                        </YStack>
                      ) : null}

                    </YStack>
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
            <Beaker size={20} color="#3F4E39" />
            <Text color="$grafite" fontSize="$4" fontWeight="700">
              {editingAnalysisId ? 'Modificar Laudo' : 'Adicionar Laudo'}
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