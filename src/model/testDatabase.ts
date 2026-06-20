import { CURRENT_USER_ID } from '../services/authMock';
import { database } from './database';
import { CalendarScreenQueries, FarmMappingScreenQueries } from './queries';

export async function rodarTestesDeBancada() {
  console.log('🧪 [AGROFÁCIL BD] Iniciando testes de persistência local...');

  try {
    // 📝 1. Testando a tabela de Plantios (Crops) e Query da HomeScreen
    console.log('📝 Testando inserção de Plantios...');
    await database.write(async () => {
      await database.collections.get('crops').create((record: any) => {
        record.userId = CURRENT_USER_ID;
        record.propertyId = 'prop-sitio-01';
        record.title = 'Talhão Teste - Goiaba Prata';
        record.culture = 'Goiaba';
        record.phase = 'Poda de Formação';
        record.progress = 25;
      });
    });

    // 🟢 CORREÇÃO: Usando .fetch() em vez de .observe().take(1) para ler os dados imediatamente
    const plantiosAtivos = await database.collections.get('crops').query().fetch();
    console.log(`✅ Query HomeScreen: Encontrados ${plantiosAtivos.length} plantios ativos no banco local.`);

    // 📅 2. Testando a tabela de Agenda (Tasks)
    console.log('📝 Testando inserção e alteração na Agenda...');
    const dataHoje = '2026-06-15';
    
    await CalendarScreenQueries.createNewTask(
      CURRENT_USER_ID,
      'Adubação de Fundação com NPK',
      'Maracujá',
      dataHoje,
      '07:30'
    );

    const tarefasDoDia = await database.collections.get('tasks').query().fetch();
    console.log(`✅ Query Agenda: Encontradas ${tarefasDoDia.length} tarefas no total.`);

    if (tarefasDoDia.length > 0) {
      const tarefaId = tarefasDoDia[0].id;
      await CalendarScreenQueries.toggleTaskStatus(tarefaId);
      console.log('✅ Query Agenda: Inversão de status executada com sucesso.');
    }

    // 📦 3. Testando a nova tabela de Estoque (Stock)
    console.log('📝 Testando inserção no Almoxarifado/Estoque...');
    await database.write(async () => {
      await database.collections.get('insumos_stock').create((record: any) => {
        record.userId = CURRENT_USER_ID;
        record.itemName = 'Calcário Dolomítico';
        record.category = 'Fertilizante';
        record.quantity = 500;
        record.unit = 'kg';
      });
    });
    
    const estoque = await database.collections.get('insumos_stock').query().fetch();
    console.log(`✅ Query Estoque: Item '${estoque[0]?.itemName}' lido com saldo de ${estoque[0]?.quantity}${estoque[0]?.unit}.`);

    // 📐 4. Testando a tabela de Mapeamento (Farm Mappings)
    console.log('📝 Testando persistência de coordenadas GPS...');
    const pontosMockados = [
      { latitude: -7.2341, longitude: -39.4144 },
      { latitude: -7.2342, longitude: -39.4145 },
      { latitude: -7.2343, longitude: -39.4146 },
      { latitude: -7.2344, longitude: -39.4147 },
    ];
    
    await FarmMappingScreenQueries.saveMappingLocally(
      CURRENT_USER_ID,
      'crop-talhao-norte-id',
      'file:///cache/mapa.png',
      pontosMockados
    );
    console.log('✅ Query Mapeamento: Polígono perimetral gravado com sucesso.');

    console.log('🎉 [AGROFÁCIL BD] Todos os testes locais passaram com sucesso absoluto!');
  } catch (error) {
    console.error('❌ [AGROFÁCIL BD] Falha crítica no teste de bancada:', error);
  }
}