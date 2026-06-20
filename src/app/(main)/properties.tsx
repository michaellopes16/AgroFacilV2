// src/app/(main)/(tabs)/properties.tsx
import { Edit3, Landmark, MapPin, Plus, Trash2, Trees } from '@tamagui/lucide-icons-2';
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { useEffect, useState } from 'react';
import { Alert, Platform, ScrollView, StyleSheet, useWindowDimensions } from 'react-native';
import { Button, Card, Input, Label, Text, XStack, YStack } from 'tamagui';

import { database, Property } from '@/model/database';
import { sincronizarBanco } from '@/model/sync';
import { Q } from '@nozbe/watermelondb';

export default function PropertiesScreen() {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 1024;

  const [userId, setUserId] = useState<string>('');
  const [propertiesList, setPropertiesList] = useState<Property[]>([]);
  const [showMobileForm, setShowMobileForm] = useState(false);

  // 🟢 Controle de Estado de Edição
  const [editingPropertyId, setEditingPropertyId] = useState<string | null>(null);

  // Estados do formulário
  const [name, setName] = useState('');
  const [location, setLocation] = useState('');
  const [area, setArea] = useState('');
  const [crops, setCrops] = useState('');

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

  // 2. Ouve a tabela de propriedades em tempo real
  useEffect(() => {
    if (!userId) return;
    
    const propQuery = database.get<Property>('properties').query(Q.where('user_id', userId));
    const sub = propQuery.observe().subscribe(setPropertiesList);

    return () => sub.unsubscribe();
  }, [userId]);

  // 🟢 Limpa o formulário e redefine estados
  const resetForm = () => {
    setName('');
    setLocation('');
    setArea('');
    setCrops('');
    setEditingPropertyId(null);
    setShowMobileForm(false);
  };

  // 🟢 Abre o formulário pronto para criação
  const handleOpenNewProperty = () => {
    resetForm();
    setShowMobileForm(true);
  };

  // 🟢 Carrega os dados para edição
  const handleEditProperty = (item: Property) => {
    setEditingPropertyId(item.id);
    setName(item.name);
    setLocation(item.locationDescription || '');
    setArea(item.area || '');
    setCrops(item.activeCrops || '');
    setShowMobileForm(true); // Força a exibição se estiver no mobile
  };

  // 🟢 AÇÃO: Salvar ou Atualizar Propriedade
  const handleSaveProperty = async () => {
    if (!name.trim() || !location.trim()) return;

    try {
      await database.write(async () => {
        if (editingPropertyId) {
          // 🟢 ATUALIZAÇÃO NATIVA
          const itemToUpdate = await database.get<Property>('properties').find(editingPropertyId);
          await itemToUpdate.update((prop) => {
            prop.name = name.trim();
            prop.locationDescription = location.trim();
            prop.area = area.trim() || 'Não informada';
            prop.activeCrops = crops.trim() || 'Nenhuma cultura registrada';
            prop._raw.updated_at = Date.now();
          });
        } else {
          // 🟢 CRIAÇÃO NATIVA
          await database.get<Property>('properties').create((prop) => {
            prop._raw.id = Crypto.randomUUID(); 
            prop._raw.created_at = Date.now();
            prop._raw.updated_at = Date.now();
            
            prop.userId = userId;
            prop.name = name.trim();
            prop.locationDescription = location.trim();
            prop.area = area.trim() || 'Não informada';
            prop.activeCrops = crops.trim() || 'Nenhuma cultura registrada';
          });
        }
      });

      resetForm();
      sincronizarBanco(userId).catch(console.error);
    } catch (error) {
      console.error('Erro ao salvar propriedade:', error);
    }
  };

  // 🟢 AÇÃO: Deletar Propriedade
  const handleDeleteProperty = async (item: Property) => {
    const executarDelecao = async () => {
      try {
        await database.write(async () => {
          await item.markAsDeleted();
        });
        sincronizarBanco(userId).catch(console.error);
      } catch (error) {
        console.error('Erro ao excluir propriedade:', error);
      }
    };

    if (Platform.OS === 'web') {
      if (window.confirm(`Deseja realmente excluir o sítio "${item.name}"?`)) executarDelecao();
    } else {
      Alert.alert('Excluir Propriedade', `Deseja realmente excluir "${item.name}"?`, [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Excluir', style: 'destructive', onPress: executarDelecao }
      ]);
    }
  };

  // 🟢 AJUSTE DE FOCO: Mudou de Componente Funcional para Função Auxiliar de Renderização
  const renderFormFields = () => (
    <YStack space="$3">
      <YStack>
        <Label color="$grafite" fontWeight="600" fontSize="$2" marginBottom="$2">Nome da Propriedade / Sítio</Label>
        <Input placeholder="Ex: Sítio São José" value={name} onChangeText={setName} backgroundColor="$inputBg" color="$grafite" borderRadius="$4" />
      </YStack>

      <YStack>
        <Label color="$grafite" fontWeight="600" fontSize="$2" marginBottom="$2">Localização / Distrito</Label>
        <Input placeholder="Ex: Crato - Lameiro" value={location} onChangeText={setLocation} backgroundColor="$inputBg" color="$grafite" borderRadius="$4" />
      </YStack>

      <YStack>
        <Label color="$grafite" fontWeight="600" fontSize="$2" marginBottom="$2">Área Total</Label>
        <Input placeholder="Ex: 15 Hectares" value={area} onChangeText={setArea} backgroundColor="$inputBg" color="$grafite" borderRadius="$4" />
      </YStack>

      <YStack>
        <Label color="$grafite" fontWeight="600" fontSize="$2" marginBottom="$2">Culturas Ativas Atuais</Label>
        <Input placeholder="Ex: Goiaba e Maracujá" value={crops} onChangeText={setCrops} backgroundColor="$inputBg" color="$grafite" borderRadius="$4" />
      </YStack>

      <Button bg="#3F4E39" color="white" fontWeight="700" mt="$3" icon={editingPropertyId ? undefined : Plus} onPress={handleSaveProperty} borderRadius="$4">
        {editingPropertyId ? 'Atualizar Área' : 'Cadastrar Propriedade'}
      </Button>

      {editingPropertyId && (
        <Button bg="$inputBg" color="$grafite" fontWeight="600" onPress={resetForm} borderRadius="$4">
          Cancelar Edição
        </Button>
      )}
    </YStack>
  );

  return (
    <XStack flex={1} backgroundColor="#F3EBDE">
      
      {/* 🏡 COLUNA DA ESQUERDA: LISTAGEM DE PROPRIEDADES */}
      <ScrollView style={styles.container} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <YStack space="$5" width="100%" maxWidth={isDesktop ? 650 : undefined} alignSelf="center">
          
          <XStack justifyContent="space-between" alignItems="center" flexWrap="wrap" space="$2">
            <YStack>
              <Text color="$grafite" fontSize="$5" fontWeight="700">Minhas Propriedades</Text>
              <Text color="$gray10" fontSize="$2">Gerencie as áreas de produção e perímetros rurais</Text>
            </YStack>
            {!isDesktop && (
              <Button size="$3" backgroundColor="#3F4E39" color="white" onPress={showMobileForm ? resetForm : handleOpenNewProperty} borderRadius="$4">
                {showMobileForm ? 'Ver Lista' : '+ Nova'}
              </Button>
            )}
          </XStack>

          {/* FORMULÁRIO RESPONSIVO EM CARD (MOBILE) */}
          {(!isDesktop && showMobileForm) && (
            <Card backgroundColor="white" padding="$5" borderRadius="$4" elevation="$1" mt="$1">
              <Text color="$grafite" fontSize="$4" fontWeight="700" marginBottom="$3">
                {editingPropertyId ? 'Editar Área' : 'Nova Propriedade'}
              </Text>
              {renderFormFields()}
            </Card>
          )}

          {/* LISTAGEM DOS CARDS */}
          {(isDesktop || !showMobileForm) && (
            <YStack space="$4">
              {propertiesList.map((item) => {
                const propArea = item.area || 'Não informada';
                const propCrops = item.activeCrops || 'Nenhuma cultura registrada';

                return (
                  <Card key={item.id} backgroundColor="white" padding="$5" borderRadius="$4" elevation="$1" mt="$2">
                    <XStack justifyContent="space-between" alignItems="flex-start" mb="$2">
                      <XStack space="$3" alignItems="center" flex={1}>
                        <YStack backgroundColor="$inputBg" padding="$2.5" borderRadius="$4">
                          <Landmark size={24} color="#3F4E39" />
                        </YStack>
                        <YStack space="$0.5">
                          <Text color="$grafite" fontWeight="700" fontSize="$4">{item.name}</Text>
                          <XStack space="$1.5" alignItems="center">
                            <MapPin size={12} color="#A0A0A0" />
                            <Text color="$gray10" fontSize="$2">{item.locationDescription}</Text>
                          </XStack>
                        </YStack>
                      </XStack>
                      
                      {/* 🟢 BOTÕES DE EXCLUSÃO E EDICÃO CONECTADOS */}
                      <XStack space="$2">
                        <Button 
                          size="$3" 
                          circular 
                          chromeless 
                          backgroundColor="$inputBg"
                          icon={<Edit3 size={16} color="#3F4E39" />} 
                          onPress={() => handleEditProperty(item)}
                        />
                        <Button 
                          size="$3" 
                          circular 
                          chromeless 
                          backgroundColor="#FDF2E9"
                          icon={<Trash2 size={16} color="#E05A47" />} 
                          onPress={() => handleDeleteProperty(item)}
                        />
                      </XStack>
                    </XStack>

                    <XStack space="$4" borderTopWidth={1} borderColor="#F4F4F4" paddingTop="$3" mt="$2">
                      <YStack mr="$4">
                        <Text color="$gray9" fontSize="$1" fontWeight="600">ÁREA TOTAL</Text>
                        <Text color="$grafite" fontSize="$2" fontWeight="700">{propArea}</Text>
                      </YStack>
                      <YStack>
                        <Text color="$gray9" fontSize="$1" fontWeight="600">CULTIVOS ATIVOS</Text>
                        <XStack space="$1.5" alignItems="center">
                          <Trees size={12} color="#3F4E39" />
                          <Text color="#3F4E39" fontSize="$2" fontWeight="700">{propCrops}</Text>
                        </XStack>
                      </YStack>
                    </XStack>
                  </Card>
                );
              })}
            </YStack>
          )}

        </YStack>
      </ScrollView>

      {/* 🖥️ COLUNA DA DIREITA: CADASTRO FIXO (WEB) */}
      {isDesktop && (
        <YStack width={350} backgroundColor="white" padding="$5" space="$4" borderLeftWidth={1} borderColor="#E6DEC9" height="100%">
          <Text color="$grafite" fontSize="$4" fontWeight="700" marginBottom="$2">
            {editingPropertyId ? 'Modificar Área' : 'Cadastrar Nova Área'}
          </Text>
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