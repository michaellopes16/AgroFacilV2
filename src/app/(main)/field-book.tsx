import DateTimePicker from '@react-native-community/datetimepicker';
import { Calendar, ChevronDown, ClipboardList, Edit3, FileText, Plus, Trash2 } from '@tamagui/lucide-icons-2';
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { useEffect, useState } from 'react';
import { Alert, Platform, ScrollView, StyleSheet, useWindowDimensions } from 'react-native';
import { Button, Card, Input, Label, Text, XStack, YStack } from 'tamagui';

import { Crop, database, FieldBook } from '@/model/database';
import { sincronizarBanco } from '@/model/sync';
import { Q } from '@nozbe/watermelondb';

const CULTURAS = ['Goiaba', 'Maracujá', 'Manga'];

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
  const [culture, setCulture] = useState<string>('Goiaba');
  const [date, setDate] = useState('');
  const [operation, setOperation] = useState('');
  const [insumo, setInsumo] = useState('');

  // 🟢 Estados dos Dropdowns e DatePicker
  const [showTalhaoDropdown, setShowTalhaoDropdown] = useState(false);
  const [showCultureDropdown, setShowCultureDropdown] = useState(false);
  const [dateValue, setDateValue] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);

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
    
    // Lista os talhões dinamicamente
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
    
    const hoje = new Date();
    setDateValue(hoje);
    const dia = String(hoje.getDate()).padStart(2, '0');
    const mes = String(hoje.getMonth() + 1).padStart(2, '0');
    setDate(`${dia}/${mes}/${hoje.getFullYear()}`);
    
    setOperation('');
    setInsumo('');
    setShowMobileForm(false);
    setShowCultureDropdown(false);
    setShowTalhaoDropdown(false);
  };

  const handleEditEntry = (item: FieldBook) => {
    setEditingEntryId(item.id);
    setTalhao(item.cropId || cropOptions[0]); 
    setCulture((item as any)._raw.culture || 'Goiaba');
    
    const dStr = item.dateString || '';
    setDate(dStr);
    if (dStr && dStr.includes('/')) {
      const [d, m, y] = dStr.split('/');
      setDateValue(new Date(parseInt(y), parseInt(m) - 1, parseInt(d)));
    }

    setOperation(item.activityType || '');
    setInsumo(item.observation || '');
    setShowMobileForm(true);
  };

  const handleSaveEntry = async () => {
    if (!operation.trim() || !date.trim()) {
      Alert.alert('Atenção', 'Preencha a operação e a data.');
      return;
    }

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

  // 🟢 Manipulador do DatePicker
  const handleDateChange = (event: any, selectedDate?: Date) => {
    setShowDatePicker(Platform.OS === 'ios');
    if (selectedDate) {
      setDateValue(selectedDate);
      const dia = String(selectedDate.getDate()).padStart(2, '0');
      const mes = String(selectedDate.getMonth() + 1).padStart(2, '0');
      const ano = selectedDate.getFullYear();
      setDate(`${dia}/${mes}/${ano}`);
    }
  };

  // 🟢 Componente de formulário blindado
  const renderFormFields = () => (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 20 }}>
      <YStack space="$3">
        
        {/* 🟢 DROPDOWN SEGURO PARA TALHÃO */}
        <YStack space="$1">
          <Label color="$grafite" fontWeight="600" fontSize="$2">Selecione o Talhão</Label>
          <Button
            backgroundColor="white"
            borderColor="$inputBorder"
            borderWidth={1}
            borderRadius="$4"
            justifyContent="space-between"
            iconAfter={ChevronDown}
            onPress={() => {
              setShowTalhaoDropdown(!showTalhaoDropdown);
              setShowCultureDropdown(false);
            }}
          >
            <Text color="$grafite" fontWeight="600">
              {talhao || 'Selecione o talhão...'}
            </Text>
          </Button>

          {showTalhaoDropdown && (
            <Card backgroundColor="white" elevation={2} mt="$1" borderRadius="$4" padding="$2">
              <YStack space="$2">
                {cropOptions.map((item, index) => (
                  <Button
                    key={index}
                    size="$3"
                    chromeless
                    justifyContent="flex-start"
                    backgroundColor={talhao === item ? '#3F4E39' : 'transparent'}
                    onPress={() => {
                      setTalhao(item);
                      setShowTalhaoDropdown(false);
                    }}
                  >
                    <Text color={talhao === item ? 'white' : '$grafite'} fontWeight="500">
                      {item}
                    </Text>
                  </Button>
                ))}
              </YStack>
            </Card>
          )}
        </YStack>

        {/* 🟢 DROPDOWN SEGURO PARA CULTURA */}
        <YStack space="$1">
          <Label color="$grafite" fontWeight="600" fontSize="$2">Cultura</Label>
          <Button
            backgroundColor="white"
            borderColor="$inputBorder"
            borderWidth={1}
            borderRadius="$4"
            justifyContent="space-between"
            iconAfter={ChevronDown}
            onPress={() => {
              setShowCultureDropdown(!showCultureDropdown);
              setShowTalhaoDropdown(false);
            }}
          >
            <Text color="$grafite" fontWeight="600">
              {culture || 'Selecione a cultura...'}
            </Text>
          </Button>

          {showCultureDropdown && (
            <Card backgroundColor="white" elevation={2} mt="$1" borderRadius="$4" padding="$2">
              <YStack space="$2">
                {CULTURAS.map((cult) => (
                  <Button
                    key={cult}
                    size="$3"
                    chromeless
                    justifyContent="flex-start"
                    backgroundColor={culture === cult ? '#3F4E39' : 'transparent'}
                    onPress={() => {
                      setCulture(cult);
                      setShowCultureDropdown(false);
                    }}
                  >
                    <Text color={culture === cult ? 'white' : '$grafite'} fontWeight="500">
                      {cult}
                    </Text>
                  </Button>
                ))}
              </YStack>
            </Card>
          )}
        </YStack>

        {/* 🟢 DATEPICKER NATIVO */}
        <YStack space="$1">
          <Label color="$grafite" fontWeight="600" fontSize="$2">Data da Operação</Label>
          {Platform.OS === 'web' ? (
            <Input 
              type="date" 
              value={date ? date.split('/').reverse().join('-') : ''} 
              onChangeText={(t) => {
                if (t.includes('-')) {
                  const [y, m, d] = t.split('-');
                  setDate(`${d}/${m}/${y}`);
                } else setDate(t);
              }}
              backgroundColor="$inputBg" 
              color="$grafite" 
              borderRadius="$4" 
            />
          ) : (
            <>
              <Button 
                backgroundColor="$inputBg" 
                color="$grafite" 
                borderRadius="$4" 
                justifyContent="flex-start"
                onPress={() => setShowDatePicker(true)}
              >
                <Text color="$grafite">{date || 'Selecione a data'}</Text>
              </Button>
              {showDatePicker && (
                <DateTimePicker
                  value={dateValue}
                  mode="date"
                  display="default"
                  onChange={handleDateChange}
                />
              )}
            </>
          )}
        </YStack>

        <YStack space="$1">
          <Label color="$grafite" fontWeight="600" fontSize="$2">Operação Realizada</Label>
          <Input 
            placeholder="Ex: Adubação, Poda, Trator..." 
            placeholderTextColor="#A0A0A0"
            value={operation} 
            onChangeText={setOperation} 
            backgroundColor="$inputBg" 
            color="$grafite" 
            borderRadius="$4" 
          />
        </YStack>

        <YStack space="$1">
          <Label color="$grafite" fontWeight="600" fontSize="$2">Insumo Utilizado / Dosagem</Label>
          <Input 
            placeholder="Ex: Cloreto de Potássio, Ativo..." 
            placeholderTextColor="#A0A0A0"
            value={insumo} 
            onChangeText={setInsumo} 
            backgroundColor="$inputBg" 
            color="$grafite" 
            borderRadius="$4" 
          />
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
              <Button size="$3" backgroundColor="#3F4E39" color="white" onPress={showMobileForm ? resetForm : () => { resetForm(); setShowMobileForm(true); }} borderRadius="$4">
                {showMobileForm ? 'Ver Registros' : '+ Nova Entrada'}
              </Button>
            )}
          </XStack>

          {(!isDesktop && showMobileForm) && (
            <Card backgroundColor="white" padding="$5" borderRadius="$4" elevation={2}>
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
                <Card backgroundColor="white" padding="$5" borderRadius="$4" alignItems="center" elevation={1}>
                  <Text color="$gray10" fontWeight="600">O caderno de campo está vazio.</Text>
                </Card>
              )}

              {sortedLogs.map((log) => {
                const logCulture = (log as any)._raw.culture || 'Goiaba';

                return (
                  <Card key={log.id} backgroundColor="white" padding="$5" borderRadius="$4" elevation={2} mb="$2">
                    <YStack space="$2.5">
                      
                      <XStack justifyContent="space-between" alignItems="flex-start">
                        <XStack space="$2" alignItems="center" mb="$2">
                          <Calendar size={14} color="#A0A0A0" />
                          <Text color="$gray10" fontSize="$2" fontWeight="600">{log.dateString}</Text>
                        </XStack>
                        
                        <XStack space="$2" alignItems="center">
                          <Text color="$oliva" fontWeight="600" fontSize="$1" backgroundColor="$inputBg" paddingHorizontal={8} paddingVertical={2} borderRadius={4}>
                            {logCulture.toUpperCase()}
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