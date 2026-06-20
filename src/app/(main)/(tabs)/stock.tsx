// src/app/(main)/(tabs)/stock.tsx
import { AlertTriangle, Edit3, Plus, Trash2 } from '@tamagui/lucide-icons-2';
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { useEffect, useMemo, useState } from 'react';
import { Alert, Platform, ScrollView, StyleSheet } from 'react-native';
import { Button, Card, Dialog, Input, Label, Progress, Text, XStack, YStack } from 'tamagui';

import { Crop, database, InsumoStock } from '@/model/database';
import { sincronizarBanco } from '@/model/sync';
import { Q } from '@nozbe/watermelondb';

export default function StockScreen() {
  const [userId, setUserId] = useState<string>('');
  const [stockItems, setStockItems] = useState<InsumoStock[]>([]);
  const [activeCrops, setActiveCrops] = useState<Crop[]>([]);
  const [loading, setLoading] = useState(true);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [itemName, setItemName] = useState('');
  const [category, setCategory] = useState('');
  const [quantity, setQuantity] = useState('');
  const [unit, setUnit] = useState('kg');
  const [consumptionPerPlant, setConsumptionPerPlant] = useState('');

  useEffect(() => {
    async function loadData() {
      const id = (Platform.OS === 'web' ? localStorage.getItem('AGROFACIL_USER_ID') : await SecureStore.getItemAsync('AGROFACIL_USER_ID')) || 'd8e7a334-3d7b-497d-b941-6c2e4c2ed3e8';
      setUserId(id);
      if (id) {
        sincronizarBanco(id).catch(err => console.error('Erro sync inicial:', err));
      }
    }
    loadData();
  }, []);

  useEffect(() => {
    if (!userId) return;
    const stockQuery = database.get<InsumoStock>('insumos_stock').query(Q.where('user_id', userId));
    const cropsQuery = database.get<Crop>('crops').query(Q.where('user_id', userId));
    
    const subStock = stockQuery.observe().subscribe(setStockItems);
    const subCrops = cropsQuery.observe().subscribe((crops) => {
      setActiveCrops(crops.filter(c => c.userId === userId));
    });
    
    setLoading(false);
    return () => { subStock.unsubscribe(); subCrops.unsubscribe(); };
  }, [userId]);

  const totalPlantas = useMemo(() => {
    return activeCrops.reduce((acc, crop) => {
      const count = Number((crop as any)._raw.plant_count) || 0;
      return acc + count;
    }, 0);
  }, [activeCrops]);

  const fecharModal = () => {
    setIsModalOpen(false);
    setEditingItemId(null);
    setItemName(''); 
    setCategory(''); 
    setQuantity(''); 
    setConsumptionPerPlant('');
  };

  const handleOpenNewItem = () => {
    fecharModal(); 
    setIsModalOpen(true);
  };

  const handleEditItem = (item: InsumoStock) => {
    setEditingItemId(item.id);
    setItemName(item.itemName);
    setCategory(item.category || '');
    setQuantity(item.quantity.toString());
    setUnit(item.unit);
    setConsumptionPerPlant(item.consumptionPerPlant ? item.consumptionPerPlant.toString() : '');
    setIsModalOpen(true);
  };
  
  const handleSaveItem = async () => {
    if (!itemName.trim() || !quantity.trim()) return;

    const quantidadeValida = parseFloat(quantity) || 0;
    const consumoValido = parseFloat(consumptionPerPlant) || 0;

    try {
      await database.write(async () => {
        if (editingItemId) {
          // EDIÇÃO
          const itemToUpdate = await database.get<InsumoStock>('insumos_stock').find(editingItemId);
          await itemToUpdate.update((item) => {
            item.itemName = itemName.trim();
            item.category = category || 'Geral';
            item.quantity = quantidadeValida;
            item.unit = unit;
            item.consumptionPerPlant = consumoValido;
          });
        } else {
          // CRIAÇÃO BLINDADA COM UUID FORÇADO
          await database.get<InsumoStock>('insumos_stock').create((item) => {
            item._raw.id = Crypto.randomUUID(); // 🟢 Resolve o erro 22P02 do Postgres
            item.userId = userId;
            item.itemName = itemName.trim();
            item.category = category || 'Geral';
            item.quantity = quantidadeValida;
            item.unit = unit;
            item.consumptionPerPlant = consumoValido;
          });
        }
      });

      fecharModal();
      sincronizarBanco(userId).catch(console.error);
    } catch (error) {
      console.error('Erro ao salvar insumo:', error);
    }
  };

  const handleDeleteItem = async (item: InsumoStock) => {
    const executarDelecao = async () => {
      try {
        await database.write(async () => {
          await item.markAsDeleted();
        });
        sincronizarBanco(userId).catch(console.error);
      } catch (error) {
        console.error('Erro ao excluir insumo:', error);
      }
    };

    if (Platform.OS === 'web') {
      if (window.confirm(`Deseja realmente excluir "${item.itemName}"?`)) executarDelecao();
    } else {
      Alert.alert('Excluir Insumo', `Deseja realmente excluir "${item.itemName}"?`, [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Excluir', style: 'destructive', onPress: executarDelecao }
      ]);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.scrollContent}>
      <YStack space="$5" width="100%" maxWidth={1000} alignSelf="center">
        <XStack justifyContent="space-between" alignItems="center" mb="$4">
          <YStack>
            <Text color="$grafite" fontSize="$5" fontWeight="700">Controle de Insumos</Text>
            <Text color="$gray10" fontSize="$2">Calculado para {totalPlantas} plantas vivas</Text>
          </YStack>
          
          <Button backgroundColor="#3F4E39" color="white" icon={Plus} fontWeight="700" borderRadius="$4" onPress={handleOpenNewItem}>
            Novo Item
          </Button>

          <Dialog open={isModalOpen} onOpenChange={(open) => { if (!open) fecharModal(); else setIsModalOpen(true); }}>
            <Dialog.Portal>
              <Dialog.Overlay animation="quick" opacity={0.5} backgroundColor="black" />
              <Dialog.Content backgroundColor="white" borderRadius="$4" padding="$6" width="90%" maxWidth={480} alignSelf="center">
                <Dialog.Title fontWeight="700" fontSize="$5" color="$grafite">
                  {editingItemId ? 'Editar Insumo' : 'Cadastrar Novo Insumo'}
                </Dialog.Title>
                
                <YStack space="$4" marginTop="$2">
                  <YStack space="$1.5"><Label>Nome do Item</Label><Input value={itemName} onChangeText={setItemName} backgroundColor="$inputBg" /></YStack>
                  <YStack space="$1.5"><Label>Quantidade em Estoque</Label><Input keyboardType="numeric" value={quantity} onChangeText={setQuantity} backgroundColor="$inputBg" /></YStack>
                  <YStack space="$1.5">
                    <Label>Consumo TOTAL do Ciclo/Planta (g/ml)</Label>
                    <Input keyboardType="numeric" value={consumptionPerPlant} onChangeText={setConsumptionPerPlant} placeholder="Ex: 430" backgroundColor="$inputBg" />
                  </YStack>
                </YStack>
                <XStack space="$3" justifyContent="flex-end" marginTop="$4">
                  <Button bg="$inputBg" color="$grafite" onPress={fecharModal}>Cancelar</Button>
                  <Button bg="#3F4E39" color="white" fontWeight="700" onPress={handleSaveItem}>
                    {editingItemId ? 'Atualizar Item' : 'Salvar Item'}
                  </Button>
                </XStack>
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog>
        </XStack>

        <YStack space="$4">
          {loading ? <Text textAlign="center" color="#3F4E39">Carregando...</Text> : stockItems.map((item) => {
            
            const consumoCicloGramas = item.consumptionPerPlant || 0;
            const demandaTotalCicloKg = (totalPlantas * consumoCicloGramas) / 1000;
            const tetoMaximoComFolga = demandaTotalCicloKg > 0 ? (demandaTotalCicloKg * 1.10) : 120; 
            
            const porcentagemBarra = (item.quantity / tetoMaximoComFolga) * 100;
            const progressoVisual = Math.min(porcentagemBarra, 100);
            const isLow = demandaTotalCicloKg > 0 && item.quantity < (demandaTotalCicloKg * 0.40);

            return (
              <Card key={item.id} backgroundColor="white" mb="$2" padding="$5" borderRadius="$4" elevation="$1">
                <XStack justifyContent="space-between" alignItems="flex-start" mb="$2">
                  <YStack space="$1" flex={1}>
                    <Text color="$grafite" fontWeight="700" fontSize="$4">{item.itemName}</Text>
                    <Text color="$gray10" fontSize="$2">{item.category}</Text>
                  </YStack>
                  
                  <XStack space="$2">
                    <Button size="$3" circular chromeless backgroundColor="$inputBg" icon={<Edit3 size={16} color="#3F4E39" />} onPress={() => handleEditItem(item)} />
                    <Button size="$3" circular chromeless backgroundColor="#FDF2E9" icon={<Trash2 size={16} color="#E05A47" />} onPress={() => handleDeleteItem(item)} />
                  </XStack>
                </XStack>

                <XStack justifyContent="space-between" alignItems="center" flexWrap="wrap" gap="$3">
                  {isLow && (
                    <XStack space="$1" alignItems="center" backgroundColor="#FDF2E9" px="$2" py="$1" borderRadius={4}>
                      <AlertTriangle size={14} color="#E05A47" />
                      <Text color="#E05A47" fontSize="$1" fontWeight="700">Abaixo do Seguro</Text>
                    </XStack>
                  )}
                  
                  <YStack width="100%" marginTop="$2" space="$1">
                    <XStack justifyContent="space-between" alignItems="flex-end" mb="$1">
                      <Text color="$brandGreen" fontSize="$2" fontWeight="700">Estoque: {item.quantity} {item.unit}</Text>
                      {demandaTotalCicloKg > 0 && (
                        <Text color="$gray10" fontSize="$2">Ideal p/ Safra: {tetoMaximoComFolga.toFixed(1)} {item.unit}</Text>
                      )}
                    </XStack>
                    
                    <Progress value={progressoVisual} width="100%" height={10} backgroundColor="$inputBg">
                      <Progress.Indicator backgroundColor={isLow ? '#E05A47' : '#3F4E39'} />
                    </Progress>
                  </YStack>
                </XStack>
              </Card>
            );
          })}
        </YStack>
      </YStack>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F3EBDE' },
  scrollContent: { padding: 24, paddingBottom: 40 },
});