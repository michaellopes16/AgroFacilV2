import { BarChart3, Calendar, ChevronDown, DollarSign, Edit3, FileDown, Plus, Trash2 } from '@tamagui/lucide-icons-2';
import * as Crypto from 'expo-crypto';
import * as Print from 'expo-print';
import * as SecureStore from 'expo-secure-store';
import * as Sharing from 'expo-sharing';
import { useEffect, useState } from 'react';
import { Alert, Platform, ScrollView, StyleSheet, useWindowDimensions } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { Button, Card, Input, Label, Select, Text, XStack, YStack } from 'tamagui';

import { Crop, CropReport, database } from '@/model/database';
import { sincronizarBanco } from '@/model/sync';
import { Q } from '@nozbe/watermelondb';

export default function ReportsScreen() {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 1024;

  const [userId, setUserId] = useState<string>('');
  const [reportsList, setReportsList] = useState<CropReport[]>([]);
  const [cropsList, setCropsList] = useState<Crop[]>([]);
  const [showMobileForm, setShowMobileForm] = useState(false);

  // 🟢 Controle de Edição
  const [editingReportId, setEditingReportId] = useState<string | null>(null);

  // Estados do formulário
  const [cycle, setCycle] = useState('');
  const [culture, setCulture] = useState<'Goiaba' | 'Maracujá'>('Goiaba');
  const [location, setLocation] = useState('');
  const [yieldValue, setYieldValue] = useState('');
  const [efficiencyValue, setEfficiencyValue] = useState('');
  const [priceValue, setPriceValue] = useState('');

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

  // 2. Ouve a tabela de Relatórios e as Roças (Talhões) em tempo real
  useEffect(() => {
    if (!userId) return;
    
    const reportsQuery = database.get<CropReport>('crop_reports').query(Q.where('user_id', userId));
    const subReports = reportsQuery.observe().subscribe(setReportsList);

    const cropsQuery = database.get<Crop>('crops').query(Q.where('user_id', userId));
    const subCrops = cropsQuery.observe().subscribe(setCropsList);

    return () => {
      subReports.unsubscribe();
      subCrops.unsubscribe();
    };
  }, [userId]);

  // 🟢 Constrói dinamicamente a lista de opções do Select
  const cropOptions = cropsList.length > 0 
    ? cropsList.map(c => c.title) 
    : ['Área Geral (Nenhuma roça cadastrada)'];

  // Garante valor inicial válido para o Select
  useEffect(() => {
    if (!location && cropOptions.length > 0) {
      setLocation(cropOptions[0]);
    }
  }, [cropOptions, location]);

  // ==========================================
  // 📊 CÁLCULOS DO PAINEL CONSOLIDADO
  // ==========================================
  const totalProduction = reportsList.reduce((acc, item) => acc + item.totalYield, 0);
  const maxYieldInList = Math.max(...reportsList.map(r => r.totalYield), 1);

  const faturamentoGoiaba = reportsList.filter(r => r.culture === 'Goiaba').reduce((acc, r) => acc + (r.totalYield * 1000 * r.pricePerKg), 0);
  const faturamentoMaracujá = reportsList.filter(r => r.culture === 'Maracujá').reduce((acc, r) => acc + (r.totalYield * 1000 * r.pricePerKg), 0);
  const faturamentoTotal = faturamentoGoiaba + faturamentoMaracujá;

  const pctGoiaba = faturamentoTotal > 0 ? (faturamentoGoiaba / faturamentoTotal) * 100 : 0;
  const pctMaracujá = faturamentoTotal > 0 ? (faturamentoMaracujá / faturamentoTotal) * 100 : 0;

  // ==========================================
  // 🛠️ AÇÕES DO CRUD
  // ==========================================
  const resetForm = () => {
    setEditingReportId(null);
    setCycle('');
    setCulture('Goiaba');
    setLocation(cropOptions.length > 0 ? cropOptions[0] : '');
    setYieldValue('');
    setEfficiencyValue('');
    setPriceValue('');
    setShowMobileForm(false);
  };

  const handleEditReport = (item: CropReport) => {
    setEditingReportId(item.id);
    setCycle(item.cycle || '');
    setCulture((item.culture as 'Goiaba' | 'Maracujá') || 'Goiaba');
    setLocation(item.locationName || cropOptions[0]);
    setYieldValue(item.totalYield ? item.totalYield.toString() : '');
    setEfficiencyValue(item.efficiency ? item.efficiency.toString() : '');
    setPriceValue(item.pricePerKg ? item.pricePerKg.toString() : '');
    setShowMobileForm(true);
  };

  const handleSaveReport = async () => {
    if (!cycle.trim() || !yieldValue.trim()) return;

    const yieldNum = parseFloat(yieldValue.replace(',', '.')) || 0;
    const effNum = parseFloat(efficiencyValue.replace(',', '.')) || 0;
    const priceNum = parseFloat(priceValue.replace(',', '.')) || 0;

    try {
      await database.write(async () => {
        if (editingReportId) {
          const itemToUpdate = await database.get<CropReport>('crop_reports').find(editingReportId);
          await itemToUpdate.update((report) => {
            report.cycle = cycle.trim();
            report.culture = culture;
            report.locationName = location;
            report.totalYield = yieldNum;
            report.efficiency = effNum;
            report.pricePerKg = priceNum;
            report._raw.updated_at = Date.now();
          });
        } else {
          await database.get<CropReport>('crop_reports').create((report) => {
            report._raw.id = Crypto.randomUUID();
            report.userId = userId;
            report.cycle = cycle.trim();
            report.culture = culture;
            report.locationName = location;
            report.totalYield = yieldNum;
            report.efficiency = effNum;
            report.pricePerKg = priceNum;
            report._raw.created_at = Date.now();
            report._raw.updated_at = Date.now();
          });
        }
      });

      resetForm();
      sincronizarBanco(userId).catch(console.error);
    } catch (error) {
      console.error('Erro ao salvar relatório:', error);
    }
  };

  const handleDeleteReport = async (item: CropReport) => {
    const executarDelecao = async () => {
      try {
        await database.write(async () => {
          await item.markAsDeleted();
        });
        sincronizarBanco(userId).catch(console.error);
      } catch (error) {
        console.error('Erro ao excluir relatório:', error);
      }
    };

    if (Platform.OS === 'web') {
      if (window.confirm(`Deseja excluir o fechamento "${item.cycle}"?`)) executarDelecao();
    } else {
      Alert.alert('Excluir Fechamento', `Deseja excluir o relatório "${item.cycle}"?`, [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Excluir', style: 'destructive', onPress: executarDelecao }
      ]);
    }
  };

  // ==========================================
  // 📝 GERADOR DE PDF
  // ==========================================
  const generatePDF = async () => {
    const totalProd = totalProduction.toFixed(1);
    const revenueFormatted = faturamentoTotal.toLocaleString('pt-BR', { minimumFractionDigits: 2 });
    
    const tableRows = reportsList.map(item => {
      const revenue = item.totalYield * 1000 * item.pricePerKg;
      return `
        <tr>
          <td style="padding: 12px; border-bottom: 1px solid #EEE;">${item.cycle}</td>
          <td style="padding: 12px; border-bottom: 1px solid #EEE; font-weight: bold; color: #3F4E39;">${item.culture}</td>
          <td style="padding: 12px; border-bottom: 1px solid #EEE; color: #555;">${item.locationName}</td>
          <td style="padding: 12px; border-bottom: 1px solid #EEE; font-weight: bold;">${item.totalYield} t</td>
          <td style="padding: 12px; border-bottom: 1px solid #EEE; color: #666;">${item.efficiency} t/ha</td>
          <td style="padding: 12px; border-bottom: 1px solid #EEE; color: #2E6930; font-weight: bold;">R$ ${revenue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
        </tr>
      `;
    }).join('');

    const chartBarsHtml = reportsList.map(item => {
      const barPercentage = (item.totalYield / maxYieldInList) * 100;
      const barColor = item.culture === 'Goiaba' ? '#3F4E39' : '#E05A47';
      return `
        <div style="margin-bottom: 12px;">
          <div style="display: flex; justify-content: space-between; font-size: 12px; margin-bottom: 4px; font-weight: 600;">
            <span>${item.cycle} — ${item.culture}</span>
            <span>${item.totalYield} t</span>
          </div>
          <div style="height: 12px; background-color: #F3EBDE; border-radius: 6px; width: 100%; overflow: hidden;">
            <div style="width: ${barPercentage}%; background-color: ${barColor}; height: 100%; border-radius: 6px;"></div>
          </div>
        </div>
      `;
    }).join('');

    const htmlContent = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <title>Relatório de Safra — AgroFácil</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 40px; color: #2B2E35; line-height: 1.6; background: #fff; }
            .header { border-bottom: 3px solid #3F4E39; padding-bottom: 15px; margin-bottom: 25px; }
            .title { color: #3F4E39; margin: 0; font-size: 26px; font-weight: bold; }
            .description { background: #FDFBF7; padding: 15px; border-radius: 4px; border: 1px solid #E6DEC9; margin-bottom: 25px; font-size: 14px; color: #444; }
            .kpis { display: flex; gap: 20px; margin-bottom: 25px; }
            .card { flex: 1; background: #FFF; padding: 18px; border-radius: 4px; border: 1px solid #E6DEC9; }
            .card-title { color: #A0A0A0; font-size: 11px; font-weight: bold; text-transform: uppercase; }
            .card-value { font-size: 22px; font-weight: bold; margin-top: 5px; }
            .charts-container { display: flex; gap: 20px; margin-bottom: 30px; }
            .chart-box { flex: 1; background: #FFF; padding: 18px; border-radius: 4px; border: 1px solid #E6DEC9; min-width: 280px; }
            .chart-title { font-size: 14px; font-weight: bold; color: #3F4E39; margin-bottom: 15px; border-bottom: 1px solid #F4F4F4; padding-bottom: 5px; }
            .donut-simulation { display: flex; align-items: center; gap: 20px; }
            .legend-item { display: flex; align-items: center; gap: 8px; font-size: 12px; margin-bottom: 6px; font-weight: 600; }
            table { width: 100%; border-collapse: collapse; margin-top: 20px; }
            th, td { padding: 12px; text-align: left; border-bottom: 1px solid #EEE; font-size: 13px; }
            th { background-color: #F3EBDE; font-weight: bold; }
          </style>
        </head>
        <body>
          <div class="header">
            <h1 class="title">AgroFácil - Relatório Balanço de Safra</h1>
          </div>
          <div class="description">
            <strong>Resumo Analítico da Propriedade:</strong><br>
            O volume total acumulado colhido nos talhões monitorados soma <strong>${totalProd} toneladas</strong>, gerando um faturamento bruto estimado de 
            <strong>R$ ${revenueFormatted}</strong>. O cultivo de Goiaba responde por ${pctGoiaba.toFixed(0)}% do montante arrecadado, enquanto a cultura do Maracujá representa ${pctMaracujá.toFixed(0)}%.
          </div>
          <div class="kpis">
            <div class="card"><div class="card-title">Volume Total Colhido</div><div class="card-value">${totalProd} t</div></div>
            <div class="card"><div class="card-title">Faturamento Bruto</div><div class="card-value" style="color:#2E6930;">R$ ${revenueFormatted}</div></div>
          </div>
          <div class="charts-container">
            <div class="chart-box">
              <div class="chart-title">Volume por Ciclo (Toneladas)</div>
              ${chartBarsHtml}
            </div>
            <div class="chart-box">
              <div class="chart-title">Distribuição do Faturamento</div>
              <div class="donut-simulation">
                <svg width="80" height="80" viewBox="0 0 42 42" style="transform: rotate(-90deg); flex-shrink: 0;">
                  <circle cx="21" cy="21" r="15.915" fill="transparent" stroke="#E05A47" stroke-width="6"></circle>
                  <circle cx="21" cy="21" r="15.915" fill="transparent" stroke="#3F4E39" stroke-width="6" 
                          stroke-dasharray="${pctGoiaba} ${100 - pctGoiaba}" stroke-dashoffset="0"></circle>
                </svg>
                <div>
                  <div class="legend-item">
                    <div style="width: 12px; height: 12px; background-color: #3F4E39; border-radius: 2px;"></div>
                    <span>Goiaba: ${pctGoiaba.toFixed(0)}%</span>
                  </div>
                  <div class="legend-item">
                    <div style="width: 12px; height: 12px; background-color: #E05A47; border-radius: 2px;"></div>
                    <span>Maracujá: ${pctMaracujá.toFixed(0)}%</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <table>
            <thead>
              <tr><th>Ciclo</th><th>Cultura</th><th>Localização / Área</th><th>Volume</th><th>Produtividade</th><th>Total Arrecadado</th></tr>
            </thead>
            <tbody>${tableRows}</tbody>
          </table>
        </body>
      </html>
    `;

    if (Platform.OS === 'web') {
      const printWindow = window.open('', '_blank');
      if (printWindow) {
        printWindow.document.open();
        printWindow.document.write(htmlContent);
        printWindow.document.close();
        printWindow.setTimeout(() => { printWindow.print(); }, 300);
      }
    } else {
      try {
        const { uri } = await Print.printToFileAsync({ html: htmlContent });
        await Sharing.shareAsync(uri);
      } catch (error) {
        console.error(error);
      }
    }
  };

  // 🟢 FORMULÁRIO BLINDADO CONTRA PERDA DE FOCO
  const renderFormFields = () => (
    <YStack space="$3">
      <YStack space="$1">
        <Label color="$grafite" fontWeight="600" fontSize="$2">Ciclo Produtivo / Ano</Label>
        <Input placeholder="Ex: Safra 2026" value={cycle} onChangeText={setCycle} backgroundColor="$inputBg" color="$grafite" borderRadius="$4" />
      </YStack>

      <YStack space="$1">
        <Label color="$grafite" fontWeight="600" fontSize="$2">Cultura Fechada</Label>
        <XStack space="$2">
          <Button flex={1} size="$3" bg={culture === 'Goiaba' ? '#3F4E39' : '$inputBg'} color={culture === 'Goiaba' ? 'white' : '$grafite'} onPress={() => setCulture('Goiaba')} borderRadius="$4">
            <Text color={culture === 'Goiaba' ? 'white' : '$grafite'} fontWeight="700">Goiaba</Text>
          </Button>
          <Button flex={1} size="$3" bg={culture === 'Maracujá' ? '#3F4E39' : '$inputBg'} color={culture === 'Maracujá' ? 'white' : '$grafite'} onPress={() => setCulture('Maracujá')} borderRadius="$4">
            <Text color={culture === 'Maracujá' ? 'white' : '$grafite'} fontWeight="700">Maracujá</Text>
          </Button>
        </XStack>
      </YStack>

      <YStack space="$1">
        <Label color="$grafite" fontWeight="600" fontSize="$2">Área de Colheita</Label>
        <Select value={location} onValueChange={setLocation}>
          <Select.Trigger backgroundColor="$inputBg" iconAfter={ChevronDown} borderRadius="$4">
            <Select.Value color="$grafite" />
          </Select.Trigger>
          <Select.Content backgroundColor="white" borderRadius="$4" elevation="$2">
            <Select.Viewport padding="$2">
              {cropOptions.map((item, index) => (
                <Select.Item index={index} key={index.toString()} value={item} padding="$2" borderRadius="$2">
                  <Select.ItemText color="$grafite">{item}</Select.ItemText>
                </Select.Item>
              ))}
            </Select.Viewport>
          </Select.Content>
        </Select>
      </YStack>

      <XStack space="$3">
        <YStack flex={1} space="$1">
          <Label color="$grafite" fontWeight="600" fontSize="$2">Total Colhido (t)</Label>
          <Input placeholder="Ex: 14.2" value={yieldValue} onChangeText={setYieldValue} keyboardType="numeric" backgroundColor="$inputBg" color="$grafite" borderRadius="$4" />
        </YStack>
        <YStack flex={1} space="$1">
          <Label color="$grafite" fontWeight="600" fontSize="$2">Produtividade (t/ha)</Label>
          <Input placeholder="Ex: 18.5" value={efficiencyValue} onChangeText={setEfficiencyValue} keyboardType="numeric" backgroundColor="$inputBg" color="$grafite" borderRadius="$4" />
        </YStack>
      </XStack>

      <YStack space="$1">
        <Label color="$grafite" fontWeight="600" fontSize="$2">Preço Médio (R$ por kg)</Label>
        <Input placeholder="Ex: 3.50" value={priceValue} onChangeText={setPriceValue} keyboardType="numeric" backgroundColor="$inputBg" color="$grafite" borderRadius="$4" />
      </YStack>

      <Button backgroundColor="#3F4E39" color="white" fontWeight="700" marginTop="$2" icon={editingReportId ? undefined : Plus} onPress={handleSaveReport} borderRadius="$4">
        <Text color="white" fontWeight="700">{editingReportId ? 'Atualizar Fechamento' : 'Registrar Fechamento'}</Text>
      </Button>

      {editingReportId && (
        <Button bg="$inputBg" color="$grafite" fontWeight="600" onPress={resetForm} borderRadius="$4">
          Cancelar Edição
        </Button>
      )}
    </YStack>
  );

  return (
    <XStack flex={1} backgroundColor="#F3EBDE">
      <ScrollView style={styles.container} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <YStack space="$5" width="100%" maxWidth={isDesktop ? 650 : undefined} alignSelf="center">
          
          <XStack justifyContent="space-between" alignItems="center" flexWrap="wrap" space="$2">
            <YStack space="$1">
              <Text color="$grafite" fontSize="$5" fontWeight="700">Relatórios de Safra</Text>
              <Text color="$gray10" fontSize="$2">Acompanhe o rendimento físico e financeiro do pomar</Text>
            </YStack>
            <XStack space="$2">
              <Button size="$3" backgroundColor="#2B2E35" color="white" icon={FileDown} onPress={generatePDF} borderRadius="$4">
                <Text color="white" fontWeight="700">PDF</Text>
              </Button>
              {!isDesktop && (
                <Button size="$3" backgroundColor="#3F4E39" color="white" onPress={showMobileForm ? resetForm : () => setShowMobileForm(true)} borderRadius="$4">
                  <Text color="white" fontWeight="700">{showMobileForm ? 'Ver Desempenho' : '+ Lançar'}</Text>
                </Button>
              )}
            </XStack>
          </XStack>

          {(!isDesktop && showMobileForm) && (
            <Card backgroundColor="white" padding="$5" borderRadius="$4" elevation="$1">
              <Text color="$grafite" fontSize="$4" fontWeight="700" marginBottom="$2">
                {editingReportId ? 'Editar Fechamento' : 'Novo Fechamento'}
              </Text>
              {renderFormFields()}
            </Card>
          )}

          {(isDesktop || !showMobileForm) && (
            <YStack space="$4">
              <XStack space="$4" flexWrap="wrap" alignItems="stretch">
                <Card flex={1} minWidth={180} backgroundColor="white" padding="$4" borderRadius="$4" elevation="$1" mb="$2" mr="$2">
                  <YStack space="$1">
                    <Text color="$gray10" fontSize="$1" fontWeight="600">PRODUÇÃO TOTAL</Text>
                    <Text color="$grafite" fontSize="$5" fontWeight="800">{totalProduction.toFixed(1)} Toneladas</Text>
                  </YStack>
                </Card>
                <Card flex={1} minWidth={180} backgroundColor="white" padding="$4" borderRadius="$4" elevation="$1" mb="$2">
                  <YStack space="$1">
                    <Text color="$gray10" fontSize="$1" fontWeight="600">FATURAMENTO BRUTO</Text>
                    <XStack space="$1.5" alignItems="center">
                      <DollarSign size={16} color="#2E6930" />
                      <Text color="#2E6930" fontSize="$5" fontWeight="800">
                        R$ {faturamentoTotal.toLocaleString('pt-BR', { maximumFractionDigits: 0 })}
                      </Text>
                    </XStack>
                  </YStack>
                </Card>
              </XStack>

              {/* GRÁFICOS */}
              <XStack space="$4" flexWrap="wrap" alignItems="stretch" width="100%">
                <Card flex={1} minWidth={290} backgroundColor="white" padding="$4" borderRadius="$4" elevation="$1" mb="$2" mr={isDesktop ? "$2" : "0"}>
                  <YStack space="$3">
                    <Text color="$grafite" fontSize="$2" fontWeight="700">Volume por Ciclo (t)</Text>
                    <YStack space="$3" marginTop="$1">
                      {reportsList.length === 0 && <Text color="$gray10" fontSize="$2">Sem dados registrados.</Text>}
                      {reportsList.map((item) => {
                        const barPercentage = (item.totalYield / maxYieldInList) * 100;
                        return (
                          <YStack key={`bar-${item.id}`} space="$1">
                            <XStack justifyContent="space-between">
                              <Text color="$grafite" fontSize="$1" fontWeight="600">{item.cycle} ({item.culture[0]})</Text>
                              <Text color="$grafite" fontSize="$1" fontWeight="700">{item.totalYield} t</Text>
                            </XStack>
                            <XStack height={10} backgroundColor="$inputBg" borderRadius={10} overflow="hidden">
                              <YStack width={`${barPercentage}%`} backgroundColor={item.culture === 'Goiaba' ? '#3F4E39' : '#E05A47'} height="100%" borderRadius={10} />
                            </XStack>
                          </YStack>
                        );
                      })}
                    </YStack>
                  </YStack>
                </Card>

                {/* GRÁFICO DE PIZZA */}
                <Card flex={1} minWidth={290} backgroundColor="white" padding="$4" borderRadius="$4" elevation="$1" mb="$2">
                  <YStack space="$3" alignItems="center">
                    <Text color="$grafite" fontSize="$2" fontWeight="700" width="100%" textAlign="left">Faturamento por Cultura</Text>
                    <XStack space="$4" alignItems="center" justifyContent="center" marginTop="$2" width="100%">
                      
                      {Platform.OS === 'web' ? (
                        <svg width="100" height="100" viewBox="0 0 42 42" style={{ transform: 'rotate(-90deg)' }}>
                          <circle cx="21" cy="21" r="15.915" fill="transparent" stroke="#E05A47" strokeWidth="6" />
                          <circle cx="21" cy="21" r="15.915" fill="transparent" stroke="#3F4E39" strokeWidth="6" 
                                  strokeDasharray={`${pctGoiaba} ${100 - pctGoiaba}`} strokeDashoffset="0" />
                        </svg>
                      ) : (
                        <Svg width="100" height="100" viewBox="0 0 42 42" style={{ transform: [{ rotate: '-90deg' }] }}>
                          <Circle cx="21" cy="21" r="15.915" fill="transparent" stroke="#E05A47" strokeWidth="6" />
                          <Circle cx="21" cy="21" r="15.915" fill="transparent" stroke="#3F4E39" strokeWidth="6" 
                                  strokeDasharray={`${pctGoiaba} ${100 - pctGoiaba}`} strokeDashoffset={0} />
                        </Svg>
                      )}

                      <YStack space="$2" flex={1}>
                        <YStack space="$0.5">
                          <XStack alignItems="center" space="$2">
                            <YStack width={10} height={10} backgroundColor="#3F4E39" borderRadius={2} mr="$2"/>
                            <Text fontSize="$1" fontWeight="600" color="$grafite">Goiaba ({pctGoiaba.toFixed(0)}%)</Text>
                          </XStack>
                          <Text fontSize="$2" fontWeight="700" color="#3F4E39" pl="$4">R$ {faturamentoGoiaba.toLocaleString('pt-BR', { maximumFractionDigits: 0 })}</Text>
                        </YStack>
                        <YStack space="$0.5">
                          <XStack alignItems="center" space="$2">
                            <YStack width={10} height={10} backgroundColor="#E05A47" borderRadius={2} mr="$2"/>
                            <Text fontSize="$1" fontWeight="600" color="$grafite">Maracujá ({pctMaracujá.toFixed(0)}%)</Text>
                          </XStack>
                          <Text fontSize="$2" fontWeight="700" color="#E05A47" pl="$4">R$ {faturamentoMaracujá.toLocaleString('pt-BR', { maximumFractionDigits: 0 })}</Text>
                        </YStack>
                      </YStack>
                    </XStack>
                  </YStack>
                </Card>
              </XStack>

              {/* Histórico */}
              <Text color="$grafite" fontSize="$3" fontWeight="700" marginTop="$2">Histórico de Ciclos</Text>
              {reportsList.map((item) => {
                const itemRevenue = item.totalYield * 1000 * item.pricePerKg;
                return (
                  <Card key={item.id} backgroundColor="white" padding="$5" borderRadius="$4" elevation="$1" mb="$2">
                    <YStack space="$3">
                      <XStack justifyContent="space-between" alignItems="flex-start">
                        <XStack space="$2.5" alignItems="center">
                          <Calendar size={16} color="#E05A47" />
                          <YStack>
                            <Text color="$grafite" fontWeight="700" fontSize="$4">{item.cycle}</Text>
                            <Text color="$gray10" fontSize="$2">{item.locationName}</Text>
                          </YStack>
                        </XStack>
                        <XStack space="$2" alignItems="center">
                          <Text color="$oliva" fontWeight="600" fontSize="$1" backgroundColor="$inputBg" paddingHorizontal={10} paddingVertical={3} borderRadius={4}>{item.culture}</Text>
                          <Button size="$3" circular chromeless backgroundColor="$inputBg" icon={<Edit3 size={16} color="#3F4E39" />} onPress={() => handleEditReport(item)} />
                          <Button size="$3" circular chromeless backgroundColor="#FDF2E9" icon={<Trash2 size={16} color="#E05A47" />} onPress={() => handleDeleteReport(item)} />
                        </XStack>
                      </XStack>
                      
                      <XStack borderTopWidth={1} borderColor="#F4F4F4" paddingTop="$3" justifyContent="space-between">
                        <YStack space="$1">
                          <Text color="$gray9" fontSize="$1" fontWeight="600">VOLUME / RENDIMENTO</Text>
                          <Text color="$grafite" fontSize="$2" fontWeight="700">{item.totalYield} t <Text color="$gray10" fontWeight="500">({item.efficiency} t/ha)</Text></Text>
                        </YStack>
                        <YStack alignItems="flex-end" space="$1">
                          <Text color="$gray9" fontSize="$1" fontWeight="600">VALOR ARRECADADO</Text>
                          <Text color="#3F4E39" fontSize="$3" fontWeight="800">R$ {itemRevenue.toLocaleString('pt-BR', { maximumFractionDigits: 0 })}</Text>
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

      {/* COLUNA DE REGISTRO FIXA (WEB) */}
      {isDesktop && (
        <YStack width={350} backgroundColor="white" padding="$5" space="$4" borderLeftWidth={1} borderColor="#E6DEC9" height="100%">
          <XStack space="$2" alignItems="center" marginBottom="$2">
            <BarChart3 size={20} color="#3F4E39" />
            <Text color="$grafite" fontSize="$4" fontWeight="700">
              {editingReportId ? 'Modificar Fechamento' : 'Fechar Ciclo'}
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