import { Calendar, ChevronDown, ClipboardList, Edit3, FileText, Plus, Trash2 } from '@tamagui/lucide-icons-2';
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { useEffect, useState } from 'react';
import { Alert, Platform, ScrollView, StyleSheet, useWindowDimensions } from 'react-native';
import { Button, Card, Input, Label, Select, Text, XStack, YStack } from 'tamagui';

import { Crop, database, FieldBook } from '@/model/database';
import { sincronizarBanco } from '@/model/sync';
import { Q } from '@nozbe/watermelondb';

export default function FieldBookScreen() {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 1024;

  const [userId, setUserId] = useState<string>('');
  const [logsList, setLogsList] = useState<FieldBook[]>([]);
  const [cropsList, setCropsList] = useState<Crop[]>([]);
  const [showMobileForm, setShowMobileForm] = useState(false);

  // 🟢 Controle de Edição
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);

  // Estados do formulário
  const [talhao, setTalhao] = useState('');
  const [culture, setCulture] = useState<'Goiaba' | 'Maracujá'>('Goiaba');
  const [date, setDate] = useState('');
  const [operation, setOperation] = useState('');
  const [insumo, setInsumo] = useState('');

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

  // 2. Ouve o Caderno de Campo e as Roças em tempo real
  useEffect(() => {
    if (!userId) return;
    
    // Lista os registros ordenando os mais recentes primeiro
    const logsQuery = database.get<FieldBook>('field_books').query(Q.where('user_id', userId));
    const subLogs = logsQuery.observe().subscribe(setLogsList);
    
    // Lista os talhões dinamicamente para o Select
    const cropsQuery = database.get<Crop>('crops').query(Q.where('user_id', userId));
    const subCrops = cropsQuery.observe().subscribe(setCropsList);

    return () => {
      subLogs.unsubscribe();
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

  // 🟢 AÇÕES DE CRUD
  const resetForm = () => {
    setEditingEntryId(null);
    setTalhao(cropOptions.length > 0 ? cropOptions[0] : '');
    setCulture('Goiaba');
    setDate('');
    setOperation('');
    setInsumo('');
    setShowMobileForm(false);
  };

  const handleEditEntry = (item: FieldBook) => {
    setEditingEntryId(item.id);
    setTalhao(item.cropId || cropOptions[0]); // Reaproveitando cropId oficial para guardar o Talhão
    setCulture((item as any)._raw.culture || 'Goiaba');
    setDate(item.dateString || '');
    setOperation(item.activityType || '');
    setInsumo(item.observation || '');
    setShowMobileForm(true);
  };

  const handleSaveEntry = async () => {
    if (!operation.trim() || !date.trim()) return;

    try {
      await database.write(async () => {
        if (editingEntryId) {
          const itemToUpdate = await database.get<FieldBook>('field_books').find(editingEntryId);
          await itemToUpdate.update((entry) => {
            entry.cropId = talhao; 
            entry._raw.culture = culture;
            entry.dateString = date.trim();
            entry.activityType = operation.trim();
            entry.observation = insumo.trim() || 'Nenhum';
            entry._raw.updated_at = Date.now();
          });
        } else {
          await database.get<FieldBook>('field_books').create((entry) => {
            entry._raw.id = Crypto.randomUUID();
            entry.userId = userId;
            entry.cropId = talhao;
            entry._raw.culture = culture;
            entry.dateString = date.trim();
            entry.activityType = operation.trim();
            entry.observation = insumo.trim() || 'Nenhum';
            entry._raw.created_at = Date.now();
            entry._raw.updated_at = Date.now();
          });
        }
      });

      resetForm();
      sincronizarBanco(userId).catch(console.error);
    } catch (error) {
      console.error('Erro ao salvar no caderno:', error);
    }
  };

  const handleDeleteEntry = async (item: FieldBook) => {
    const executarDelecao = async () => {
      try {
        await database.write(async () => {
          await item.markAsDeleted();
        });
        sincronizarBanco(userId).catch(console.error);
      } catch (error) {
        console.error('Erro ao excluir do caderno:', error);
      }
    };

    if (Platform.OS === 'web') {
      if (window.confirm(`Deseja excluir o registro de "${item.activityType}"?`)) executarDelecao();
    } else {
      Alert.alert('Excluir Registro', `Deseja excluir o registro de "${item.activityType}"?`, [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Excluir', style: 'destructive', onPress: executarDelecao }
      ]);
    }
  };

  // 🟢 DatePicker Inteligente (Nativo no Web, Auto-Máscara no Mobile)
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

  // 🟢 Componente de formulário blindado
  const renderFormFields = () => (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 20 }}>
      <YStack space="$3">
        <YStack space="$1">
          <Label color="$grafite" fontWeight="600" fontSize="$2">Selecione o Talhão</Label>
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
          <Label color="$grafite" fontWeight="600" fontSize="$2">Cultura</Label>
          <XStack space="$2">
            <Button flex={1} size="$3" bg={culture === 'Goiaba' ? '#3F4E39' : '$inputBg'} color={culture === 'Goiaba' ? 'white' : '$grafite'} onPress={() => setCulture('Goiaba')} borderRadius="$4">Goiaba</Button>
            <Button flex={1} size="$3" bg={culture === 'Maracujá' ? '#3F4E39' : '$inputBg'} color={culture === 'Maracujá' ? 'white' : '$grafite'} onPress={() => setCulture('Maracujá')} borderRadius="$4">Maracujá</Button>
          </XStack>
        </YStack>

        <YStack space="$1">
          <Label color="$grafite" fontWeight="600" fontSize="$2">Data da Operação</Label>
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

        <YStack space="$1">
          <Label color="$grafite" fontWeight="600" fontSize="$2">Operação Realizada</Label>
          <Input placeholder="Ex: Adubação, Poda, Trator..." value={operation} onChangeText={setOperation} backgroundColor="$inputBg" color="$grafite" borderRadius="$4" />
        </YStack>

        <YStack space="$1">
          <Label color="$grafite" fontWeight="600" fontSize="$2">Insumo Utilizado / Dosagem</Label>
          <Input placeholder="Ex: Cloreto de Potássio, Ativo..." value={insumo} onChangeText={setInsumo} backgroundColor="$inputBg" color="$grafite" borderRadius="$4" />
        </YStack>

        <Button backgroundColor="#3F4E39" color="white" fontWeight="700" marginTop="$2" icon={editingEntryId ? undefined : Plus} onPress={handleSaveEntry} borderRadius="$4">
          {editingEntryId ? 'Atualizar Caderno' : 'Gravar no Caderno'}
        </Button>

        {editingEntryId && (
          <Button bg="$inputBg" color="$grafite" fontWeight="600" onPress={resetForm} borderRadius="$4">
            Cancelar Edição
          </Button>
        )}
      </YStack>
    </ScrollView>
  );

  // Ordena os logs pela data (do mais recente para o mais antigo)
  const sortedLogs = [...logsList].sort((a, b) => {
    const dateA = a.dateString.split('/').reverse().join('');
    const dateB = b.dateString.split('/').reverse().join('');
    return dateB.localeCompare(dateA);
  });

  return (
    <XStack flex={1} backgroundColor="#F3EBDE">
      <ScrollView style={styles.container} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <YStack space="$5" width="100%" maxWidth={isDesktop ? 650 : undefined} alignSelf="center">
          
          <XStack justifyContent="space-between" alignItems="center" flexWrap="wrap" space="$2">
            <YStack space="$1">
              <Text color="$grafite" fontSize="$5" fontWeight="700">Caderno de Campo Digital</Text>
              <Text color="$gray10" fontSize="$2">Histórico oficial de tratamentos e intervenções práticas</Text>
            </YStack>
            {!isDesktop && (
              <Button size="$3" backgroundColor="#3F4E39" color="white" onPress={showMobileForm ? resetForm : () => setShowMobileForm(true)} borderRadius="$4">
                {showMobileForm ? 'Ver Registros' : '+ Nova Entrada'}
              </Button>
            )}
          </XStack>

          {(!isDesktop && showMobileForm) && (
            <Card backgroundColor="white" padding="$5" borderRadius="$4" elevation="$1">
              <Text color="$grafite" fontSize="$4" fontWeight="700" marginBottom="$2">
                {editingEntryId ? 'Editar Entrada' : 'Nova Entrada'}
              </Text>
              {renderFormFields()}
            </Card>
          )}

          {(isDesktop || !showMobileForm) && (
            <YStack space="$3" marginTop="$2">
              <Text color="$grafite" fontSize="$3" fontWeight="700">Operações Registradas</Text>
              
              {sortedLogs.length === 0 && (
                <Card backgroundColor="white" padding="$5" borderRadius="$4" alignItems="center">
                  <Text color="$gray10" fontWeight="600">O caderno de campo está vazio.</Text>
                </Card>
              )}

              {sortedLogs.map((log) => {
                const logCulture = (log as any)._raw.culture || 'Goiaba';

                return (
                  <Card key={log.id} backgroundColor="white" padding="$5" borderRadius="$4" elevation="$1" mb="$2">
                    <YStack space="$2.5">
                      
                      <XStack justifyContent="space-between" alignItems="flex-start">
                        <XStack space="$2" alignItems="center" mb="$2">
                          <Calendar size={14} color="#A0A0A0" />
                          <Text color="$gray10" fontSize="$2" fontWeight="600">{log.dateString}</Text>
                        </XStack>
                        
                        <XStack space="$2" alignItems="center">
                          <Text color="$oliva" fontWeight="600" fontSize="$1" backgroundColor="$inputBg" paddingHorizontal={8} paddingVertical={2} borderRadius={4}>
                            {logCulture}
                          </Text>
                          <Button size="$3" circular chromeless backgroundColor="$inputBg" icon={<Edit3 size={16} color="#3F4E39" />} onPress={() => handleEditEntry(log)} />
                          <Button size="$3" circular chromeless backgroundColor="#FDF2E9" icon={<Trash2 size={16} color="#E05A47" />} onPress={() => handleDeleteEntry(log)} />
                        </XStack>
                      </XStack>

                      <YStack space="$1" marginTop="$-2">
                        <Text color="$grafite" fontSize="$4" fontWeight="700">{log.activityType}</Text>
                        <Text color="$gray10" fontSize="$2">{log.cropId || 'Área Geral'}</Text>
                      </YStack>
                      
                      <XStack borderTopWidth={1} borderColor="#F4F4F4" paddingTop="$3" space="$2" alignItems="center" mt="$1">
                        <FileText size={14} color="#3F4E39" />
                        <Text color="$grafite" fontSize="$2">Insumo / Dose: <Text fontWeight="700">{log.observation}</Text></Text>
                      </XStack>

                    </YStack>
                  </Card>
                );
              })}
            </YStack>
          )}
        </YStack>
      </ScrollView>

      {isDesktop && (
        <YStack width={350} backgroundColor="white" padding="$5" space="$4" borderLeftWidth={1} borderColor="#E6DEC9" height="100%">
          <XStack space="$2" alignItems="center" marginBottom="$2">
            <ClipboardList size={20} color="#3F4E39" />
            <Text color="$grafite" fontSize="$4" fontWeight="700">
              {editingEntryId ? 'Modificar Registro' : 'Nova Entrada'}
            </Text>
          </XStack>
          {renderFormFields()}
        </YStack>
      )}
    </XStack>
  );
}

const styles = StyleSheet.create({ container: { flex: 1, backgroundColor: '#F3EBDE' }, scrollContent: { padding: 24, paddingBottom: 40 } });