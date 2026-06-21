import DateTimePicker from '@react-native-community/datetimepicker';
import { ArrowDownLeft, ArrowUpRight, Calendar, DollarSign, Edit3, Plus, Trash2 } from '@tamagui/lucide-icons-2';
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { useEffect, useState } from 'react';
import { Alert, Platform, ScrollView, StyleSheet, useWindowDimensions } from 'react-native';
import { Button, Card, Input, Label, Text, XStack, YStack } from 'tamagui';

import { database, Finance } from '@/model/database';
import { sincronizarBanco } from '@/model/sync';
import { Q } from '@nozbe/watermelondb';

export default function FinancesScreen() {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 1024;

  const [userId, setUserId] = useState<string>('');
  const [transactionsList, setTransactionsList] = useState<Finance[]>([]);
  const [showMobileForm, setShowMobileForm] = useState(false);

  // 🟢 Controle de Edição
  const [editingTxId, setEditingTxId] = useState<string | null>(null);

  // Estados do formulário
  const [description, setDescription] = useState('');
  const [type, setType] = useState<'RECEITA' | 'DESPESA'>('RECEITA');
  const [category, setCategory] = useState('');
  const [valueStr, setValueStr] = useState('');
  const [date, setDate] = useState('');

  // 🟢 Estados do DatePicker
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

  // 2. Ouve a tabela de finanças em tempo real
  useEffect(() => {
    if (!userId) return;
    
    const financesQuery = database.get<Finance>('finances').query(Q.where('user_id', userId));
    const sub = financesQuery.observe().subscribe(setTransactionsList);

    return () => sub.unsubscribe();
  }, [userId]);

  // 🟢 AÇÕES DE CRUD
  const resetForm = () => {
    setEditingTxId(null);
    setDescription('');
    setType('RECEITA');
    setCategory('');
    setValueStr('');
    
    const hoje = new Date();
    setDateValue(hoje);
    const dia = String(hoje.getDate()).padStart(2, '0');
    const mes = String(hoje.getMonth() + 1).padStart(2, '0');
    setDate(`${dia}/${mes}/${hoje.getFullYear()}`);
    
    setShowMobileForm(false);
  };

  const handleEditTransaction = (item: Finance) => {
    setEditingTxId(item.id);
    setDescription(item.description || '');
    setType((item.type?.toUpperCase() === 'DESPESA' ? 'DESPESA' : 'RECEITA') as 'RECEITA' | 'DESPESA');
    setCategory(item.category || '');
    setValueStr(item.amount ? item.amount.toString() : '');
    
    const dStr = item.dateString || '';
    setDate(dStr);
    if (dStr && dStr.includes('/')) {
      const [d, m, y] = dStr.split('/');
      setDateValue(new Date(parseInt(y), parseInt(m) - 1, parseInt(d)));
    }
    
    setShowMobileForm(true);
  };

  const handleSaveTransaction = async () => {
    if (!description.trim() || !valueStr.trim() || !date.trim()) {
      Alert.alert('Atenção', 'Preencha a descrição, o valor e a data.');
      return;
    }

    const amountNum = parseFloat(valueStr.replace(',', '.')) || 0;

    try {
      await database.write(async () => {
        if (editingTxId) {
          const itemToUpdate = await database.get<Finance>('finances').find(editingTxId);
          await itemToUpdate.update((tx) => {
            tx.description = description.trim();
            tx.type = type;
            tx.category = category.trim() || 'Geral';
            tx.amount = amountNum;
            tx.dateString = date.trim();
            tx._raw.updated_at = Date.now();
          });
        } else {
          await database.get<Finance>('finances').create((tx) => {
            tx._raw.id = Crypto.randomUUID();
            tx.userId = userId;
            tx.description = description.trim();
            tx.type = type;
            tx.category = category.trim() || 'Geral';
            tx.amount = amountNum;
            tx.dateString = date.trim();
            tx._raw.created_at = Date.now();
            tx._raw.updated_at = Date.now();
          });
        }
      });

      resetForm();
      sincronizarBanco(userId).catch(console.error);
    } catch (error) {
      console.error('Erro ao salvar transação:', error);
    }
  };

  const handleDeleteTransaction = async (item: Finance) => {
    const executarDelecao = async () => {
      try {
        await database.write(async () => {
          await item.markAsDeleted();
        });
        sincronizarBanco(userId).catch(console.error);
      } catch (error) {
        console.error('Erro ao excluir transação:', error);
      }
    };

    if (Platform.OS === 'web') {
      if (window.confirm(`Deseja excluir o lançamento "${item.description}"?`)) executarDelecao();
    } else {
      Alert.alert('Excluir Lançamento', `Deseja excluir "${item.description}"?`, [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Excluir', style: 'destructive', onPress: executarDelecao }
      ]);
    }
  };

  // 🟢 Manipulador do DatePicker Nativo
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

  const totalEntradas = transactionsList
    .filter(t => t.type?.toUpperCase() === 'RECEITA')
    .reduce((acc, t) => acc + (t.amount || 0), 0);

  const totalSaidas = transactionsList
    .filter(t => t.type?.toUpperCase() === 'DESPESA')
    .reduce((acc, t) => acc + (t.amount || 0), 0);

  const saldoLíquido = totalEntradas - totalSaidas;

  const sortedTransactions = [...transactionsList].sort((a, b) => {
    const dateA = a.dateString?.split('/').reverse().join('') || '';
    const dateB = b.dateString?.split('/').reverse().join('') || '';
    return dateB.localeCompare(dateA);
  });

  const renderFormFields = () => (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 20 }}>
      <YStack space="$3">
        <YStack space="$1">
          <Label color="$grafite" fontWeight="600" fontSize="$2">Tipo de Movimentação</Label>
          <XStack space="$2">
            <Button flex={1} size="$3" bg={type === 'RECEITA' ? '#2E6930' : '$inputBg'} color={type === 'RECEITA' ? 'white' : '$grafite'} onPress={() => setType('RECEITA')} borderRadius="$4">Receita (+)</Button>
            <Button flex={1} size="$3" bg={type === 'DESPESA' ? '#E05A47' : '$inputBg'} color={type === 'DESPESA' ? 'white' : '$grafite'} onPress={() => setType('DESPESA')} borderRadius="$4">Despesa (-)</Button>
          </XStack>
        </YStack>

        <YStack space="$1">
          <Label color="$grafite" fontWeight="600" fontSize="$2">Descrição do Lançamento</Label>
          <Input 
            placeholder="Ex: Venda de caixa, Compra de adubo..." 
            placeholderTextColor="#A0A0A0"
            value={description} 
            onChangeText={setDescription} 
            backgroundColor="$inputBg" 
            color="$grafite" 
            borderRadius="$4" 
          />
        </YStack>

        {/* 🟢 DATEPICKER NATIVO */}
        <YStack space="$1">
          <Label color="$grafite" fontWeight="600" fontSize="$2">Data da Transação</Label>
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

        <XStack space="$3">
          <YStack flex={1} space="$1">
            <Label color="$grafite" fontWeight="600" fontSize="$2">Categoria</Label>
            <Input 
              placeholder="Ex: Insumos" 
              placeholderTextColor="#A0A0A0"
              value={category} 
              onChangeText={setCategory} 
              backgroundColor="$inputBg" 
              color="$grafite" 
              borderRadius="$4" 
            />
          </YStack>

          <YStack flex={1} space="$1">
            <Label color="$grafite" fontWeight="600" fontSize="$2">Valor (R$)</Label>
            <Input 
              placeholder="Ex: 450.00" 
              placeholderTextColor="#A0A0A0"
              value={valueStr} 
              onChangeText={setValueStr} 
              keyboardType="numeric" 
              backgroundColor="$inputBg" 
              color="$grafite" 
              borderRadius="$4" 
            />
          </YStack>
        </XStack>

        <Button backgroundColor="#3F4E39" color="white" fontWeight="700" marginTop="$2" icon={editingTxId ? undefined : Plus} onPress={handleSaveTransaction} borderRadius="$4">
          {editingTxId ? 'Atualizar Transação' : 'Lançar Transação'}
        </Button>

        {editingTxId && (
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
        <YStack space="$5" width="100%" maxWidth={isDesktop ? 650 : undefined} alignSelf="center">
          
          <XStack justifyContent="space-between" alignItems="center" flexWrap="wrap" space="$2">
            <YStack space="$1">
              <Text color="$grafite" fontSize="$5" fontWeight="700">Fluxo de Caixa</Text>
              <Text color="$gray10" fontSize="$2">Controle de receitas, custos operacionais e margem de lucro</Text>
            </YStack>
            {!isDesktop && (
              <Button size="$3" backgroundColor="#3F4E39" color="white" onPress={showMobileForm ? resetForm : () => setShowMobileForm(true)} borderRadius="$4">
                {showMobileForm ? 'Ver Extrato' : '+ Novo Movimento'}
              </Button>
            )}
          </XStack>

          {/* Cards de Métricas Rápidas */}
          {(!isDesktop && showMobileForm) ? null : (
            <XStack space="$3" flexWrap="wrap" width="100%">
              <Card flex={1} minWidth={180} backgroundColor="white" padding="$4" borderRadius="$4" elevation={2} mb="$2">
                <Text color="$gray10" fontSize="$1" fontWeight="600">SALDO LÍQUIDO GERAL</Text>
                <Text color={saldoLíquido >= 0 ? '#2E6930' : '#E05A47'} fontSize="$5" fontWeight="800">
                  R$ {saldoLíquido.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                </Text>
              </Card>
            </XStack>
          )}

          {(!isDesktop && showMobileForm) && (
            <Card backgroundColor="white" padding="$5" borderRadius="$4" elevation={2}>
              <Text color="$grafite" fontSize="$4" fontWeight="700" marginBottom="$2">
                {editingTxId ? 'Editar Movimento' : 'Novo Movimento'}
              </Text>
              {renderFormFields()}
            </Card>
          )}

          {(isDesktop || !showMobileForm) && (
            <YStack space="$2" marginTop="$2">
              <Text color="$grafite" fontSize="$3" fontWeight="700">Extrato Financeiro</Text>
              
              {sortedTransactions.length === 0 && (
                <Card backgroundColor="white" padding="$5" borderRadius="$4" alignItems="center" elevation={1}>
                  <Text color="$gray10" fontWeight="600">Nenhuma movimentação registrada.</Text>
                </Card>
              )}

              {sortedTransactions.map((t) => {
                const isReceita = t.type?.toUpperCase() === 'RECEITA';
                return (
                  <Card key={t.id} backgroundColor="white" padding="$4" borderRadius="$4" elevation={2} mb="$2">
                    <YStack space="$3">
                      <XStack justifyContent="space-between" alignItems="flex-start" space="$3">
                        <XStack space="$3" alignItems="center" flex={1}>
                          <YStack backgroundColor="$inputBg" padding="$2.5" borderRadius="$3">
                            {isReceita ? <ArrowUpRight size={20} color="#2E6930" /> : <ArrowDownLeft size={20} color="#E05A47" />}
                          </YStack>
                          <YStack space="$0.5" flex={1}>
                            <Text color="$grafite" fontWeight="700" fontSize="$4" numberOfLines={1}>{t.description}</Text>
                            <XStack space="$2" alignItems="center">
                              <Calendar size={12} color="#A0A0A0" />
                              <Text color="$gray10" fontSize="$2">{t.dateString}</Text>
                              <Text color="$oliva" fontWeight="600" fontSize="$1" backgroundColor="$inputBg" paddingHorizontal={6} paddingVertical={2} borderRadius={4}>
                                {t.category || 'Geral'}
                              </Text>
                            </XStack>
                          </YStack>
                        </XStack>

                        <YStack alignItems="flex-end" space="$2">
                          <Text color={isReceita ? '#2E6930' : '#E05A47'} fontWeight="800" fontSize="$4">
                            {isReceita ? '+' : '-'} R$ {(t.amount || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                          </Text>
                          <XStack space="$2">
                            <Button size="$2" circular chromeless backgroundColor="$inputBg" icon={<Edit3 size={14} color="#3F4E39" />} onPress={() => handleEditTransaction(t)} />
                            <Button size="$2" circular chromeless backgroundColor="#FDF2E9" icon={<Trash2 size={14} color="#E05A47" />} onPress={() => handleDeleteTransaction(t)} />
                          </XStack>
                        </YStack>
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
            <DollarSign size={20} color="#3F4E39" />
            <Text color="$grafite" fontSize="$4" fontWeight="700">
              {editingTxId ? 'Modificar Lançamento' : 'Novo Lançamento'}
            </Text>
          </XStack>
          {renderFormFields()}
        </YStack>
      )}
    </XStack>
  );
}

const styles = StyleSheet.create({ container: { flex: 1, backgroundColor: '#F3EBDE' }, scrollContent: { padding: 24, paddingBottom: 40 } });