import crypto from 'crypto';
import postgres from 'postgres';

const DATABASE_URL = 'postgresql://neondb_owner:npg_KQLj7SXUH5pl@ep-purple-dream-atlxblnu-pooler.c-9.us-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require';

const sql = postgres(DATABASE_URL, { 
  ssl: 'require',
  connect_timeout: 15,
  max_lifetime: 60,
  idle_timeout: 20,
  prepare: false 
});

const obterTimestampValido = (timestamp: number | undefined) => {
  if (!timestamp) return Date.now();
  return Math.floor(timestamp);
};

const formatarLinhaParaOApp = (linha: any) => {
  const formatado = { ...linha };
  
  formatado.created_at = linha.created_at ? Number(linha.created_at) : Date.now();
  formatado.updated_at = linha.updated_at ? Number(linha.updated_at) : Date.now();

  if (linha.ph_solo !== undefined && linha.ph_solo !== null) formatado.ph_solo = Number(linha.ph_solo);
  if (linha.materia_organica !== undefined && linha.materia_organica !== null) formatado.materia_organica = Number(linha.materia_organica);
  if (linha.p !== undefined && linha.p !== null) formatado.p = Number(linha.p);
  if (linha.k !== undefined && linha.k !== null) formatado.k = Number(linha.k);
  if (linha.quantity !== undefined && linha.quantity !== null) formatado.quantity = Number(linha.quantity);
  if (linha.consumption_per_plant !== undefined && linha.consumption_per_plant !== null) formatado.consumption_per_plant = Number(linha.consumption_per_plant);
  if (linha.plant_count !== undefined && linha.plant_count !== null) formatado.plant_count = Number(linha.plant_count);
  if (linha.progress !== undefined && linha.progress !== null) formatado.progress = Number(linha.progress);
  if (linha.amount !== undefined && linha.amount !== null) formatado.amount = Number(linha.amount);
  
  if (linha.total_yield !== undefined && linha.total_yield !== null) formatado.total_yield = Number(linha.total_yield);
  if (linha.efficiency !== undefined && linha.efficiency !== null) formatado.efficiency = Number(linha.efficiency);
  if (linha.price_per_kg !== undefined && linha.price_per_kg !== null) formatado.price_per_kg = Number(linha.price_per_kg);
  if (linha.confidence_score !== undefined && linha.confidence_score !== null) formatado.confidence_score = Number(linha.confidence_score);

  if (linha.p1_lat !== undefined && linha.p1_lat !== null) formatado.p1_lat = Number(linha.p1_lat);
  if (linha.p1_lon !== undefined && linha.p1_lon !== null) formatado.p1_lon = Number(linha.p1_lon);
  if (linha.p2_lat !== undefined && linha.p2_lat !== null) formatado.p2_lat = Number(linha.p2_lat);
  if (linha.p2_lon !== undefined && linha.p2_lon !== null) formatado.p2_lon = Number(linha.p2_lon);
  if (linha.p3_lat !== undefined && linha.p3_lat !== null) formatado.p3_lat = Number(linha.p3_lat);
  if (linha.p3_lon !== undefined && linha.p3_lon !== null) formatado.p3_lon = Number(linha.p3_lon);
  if (linha.p4_lat !== undefined && linha.p4_lat !== null) formatado.p4_lat = Number(linha.p4_lat);
  if (linha.p4_lon !== undefined && linha.p4_lon !== null) formatado.p4_lon = Number(linha.p4_lon);

  return formatado;
};

// 🟢 O formato nativo que a Vercel reconhece instantaneamente
export default async function handler(req: any, res: any) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  if (req.method === 'GET') {
    try {
      const userId = req.query.userId;
      const lastPulledAtMs = parseInt(req.query.lastPulledAt || '0', 10);

      if (!userId) return res.status(400).json({ error: 'userId é obrigatório' });

      const [rawsUsers, rawsProperties, rawsFinances, rawsTasks, rawsInsumos, rawsCrops, rawsSoil, rawsReports, rawsPheno, rawsFieldBooks, rawsIa, rawsFarmMappings] = await Promise.all([
        sql`SELECT id, name, email, property_name, document, created_at, updated_at FROM users WHERE id = ${userId}`,
        sql`SELECT id, user_id, name, location_description, area, active_crops, created_at, updated_at FROM properties WHERE user_id = ${userId}`,
        sql`SELECT id, user_id, description, amount, type, category, date_string, created_at, updated_at FROM finances WHERE user_id = ${userId}`,
        sql`SELECT id, user_id, title, culture, status, date_string, time_string, created_at, updated_at FROM tasks WHERE user_id = ${userId}`,
        sql`SELECT id, user_id, item_name, category, quantity, unit, consumption_per_plant, created_at, updated_at FROM insumos_stock WHERE user_id = ${userId}`,
        sql`SELECT id, user_id, property_id, title, culture, phase, progress, plant_count, latitude, longitude, created_at, updated_at FROM crops WHERE user_id = ${userId}`,
        sql`SELECT id, user_id, property_id, laboratorio, ph_solo, materia_organica, recomendacao_calcario, date_string, talhao, culture, p, k, status, created_at, updated_at FROM soil_analyses WHERE user_id = ${userId}`,
        sql`SELECT id, user_id, cycle, culture, location_name, total_yield, efficiency, price_per_kg, created_at, updated_at FROM crop_reports WHERE user_id = ${userId}`,
        sql`SELECT id, user_id, culture, phenophase, target, product, dose, obs, created_at, updated_at FROM phenophases`,
        sql`SELECT id, user_id, crop_id, observation, activity_type, date_string, created_at, updated_at FROM field_books WHERE user_id = ${userId}`,
        sql`SELECT id, user_id, culture, diagnostic_result, confidence_score, local_photo_uri, date_string, created_at, updated_at FROM ia_diagnostics WHERE user_id = ${userId}`,
        sql`SELECT id, user_id, crop_id, local_image_uri, remote_image_url, p1_lat, p1_lon, p2_lat, p2_lon, p3_lat, p3_lon, p4_lat, p4_lon, created_at, updated_at FROM farm_mappings WHERE user_id = ${userId}`
      ]);

      const categorizarMudancas = (rows: any[]) => {
        const created: any[] = [];
        const updated: any[] = [];
        
        rows.forEach(row => {
          const formatted = formatarLinhaParaOApp(row);
          if (lastPulledAtMs === 0) {
            created.push(formatted);
          } else if (formatted.updated_at > lastPulledAtMs) {
            if (formatted.created_at > lastPulledAtMs) created.push(formatted);
            else updated.push(formatted);
          }
        });
        return { created, updated, deleted: [] };
      };

      const databaseChanges = {
        changes: {
          users: categorizarMudancas(rawsUsers),
          properties: categorizarMudancas(rawsProperties),
          crops: categorizarMudancas(rawsCrops),
          finances: categorizarMudancas(rawsFinances),
          tasks: categorizarMudancas(rawsTasks),
          insumos_stock: categorizarMudancas(rawsInsumos),
          soil_analyses: categorizarMudancas(rawsSoil),
          crop_reports: categorizarMudancas(rawsReports),
          phenophases: categorizarMudancas(rawsPheno),
          field_books: categorizarMudancas(rawsFieldBooks),
          ia_diagnostics: categorizarMudancas(rawsIa),
          farm_mappings: categorizarMudancas(rawsFarmMappings),
          system_alerts: { created: [], updated: [], deleted: [] }
        },
        timestamp: Date.now()
      };

      return res.status(200).json(databaseChanges);
    } catch (error: any) {
      console.error('❌ Erro no GET:', error);
      return res.status(500).json({ error: error?.message || 'Erro no PULL' });
    }
  }

  if (req.method === 'POST') {
    try {
      const userId = req.query.userId;
      const changes = req.body.changes;

      if (!userId || !changes) return res.status(400).json({ error: 'Dados insuficientes' });

      await sql.begin(async (sqlTransaction) => {
        if (changes.users && changes.users.created.length > 0) {
          for (const entry of changes.users.created) {
            const idLimpo = (entry.id && entry.id.trim() !== '') ? entry.id : userId;
            await sqlTransaction`
              INSERT INTO users (id, name, email, property_name, document, created_at, updated_at)
              VALUES (${idLimpo}, ${entry.name}, ${entry.email}, ${entry.property_name}, ${entry.document}, ${obterTimestampValido(entry.created_at)}, ${obterTimestampValido(entry.updated_at)})
              ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, property_name = EXCLUDED.property_name, document = EXCLUDED.document, updated_at = EXCLUDED.updated_at
            `;
          }
        }

        const propsData = [...(changes.properties?.created || []), ...(changes.properties?.updated || [])];
        if (propsData.length > 0) {
          for (const entry of propsData) {
            const idPropriedade = (entry.id && entry.id.trim() !== '') ? entry.id : crypto.randomUUID();
            await sqlTransaction`
              INSERT INTO properties (id, user_id, name, location_description, area, active_crops, created_at, updated_at)
              VALUES (${idPropriedade}, ${userId}, ${entry.name}, ${entry.location_description}, ${entry.area || null}, ${entry.active_crops || null}, ${obterTimestampValido(entry.created_at)}, ${obterTimestampValido(entry.updated_at)})
              ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, location_description = EXCLUDED.location_description, area = EXCLUDED.area, active_crops = EXCLUDED.active_crops, updated_at = EXCLUDED.updated_at
            `;
          }
        }
        if (changes.properties?.deleted?.length > 0) {
          for (const id of changes.properties.deleted) {
            await sqlTransaction`DELETE FROM properties WHERE id = ${id}`;
          }
        }

        const soilData = [...(changes.soil_analyses?.created || []), ...(changes.soil_analyses?.updated || [])];
        if (soilData.length > 0) {
          for (const entry of soilData) {
            const idSoil = (entry.id && entry.id.trim() !== '') ? entry.id : crypto.randomUUID();
            const propId = entry.property_id || 'fb9cd090-16aa-4467-87f8-985a7ff193d1';
            await sqlTransaction`
              INSERT INTO soil_analyses (id, user_id, property_id, laboratorio, ph_solo, materia_organica, recomendacao_calcario, date_string, talhao, culture, p, k, status, created_at, updated_at)
              VALUES (${idSoil}, ${userId}, ${propId}, ${entry.laboratorio || 'Não informado'}, ${entry.ph_solo || 0}, ${entry.materia_organica || 0}, ${entry.recomendacao_calcario || null}, ${entry.date_string}, ${entry.talhao || null}, ${entry.culture || null}, ${entry.p || 0}, ${entry.k || 0}, ${entry.status || null}, ${obterTimestampValido(entry.created_at)}, ${obterTimestampValido(entry.updated_at)})
              ON CONFLICT (id) DO UPDATE SET
                laboratorio = EXCLUDED.laboratorio, ph_solo = EXCLUDED.ph_solo, materia_organica = EXCLUDED.materia_organica,
                recomendacao_calcario = EXCLUDED.recomendacao_calcario, date_string = EXCLUDED.date_string, talhao = EXCLUDED.talhao,
                culture = EXCLUDED.culture, p = EXCLUDED.p, k = EXCLUDED.k, status = EXCLUDED.status, updated_at = EXCLUDED.updated_at
            `;
          }
        }
        if (changes.soil_analyses?.deleted?.length > 0) {
          for (const id of changes.soil_analyses.deleted) {
            await sqlTransaction`DELETE FROM soil_analyses WHERE id = ${id}`;
          }
        }

        const cropsData = [...(changes.crops?.created || []), ...(changes.crops?.updated || [])];
        if (cropsData.length > 0) {
          for (const entry of cropsData) {
            const idCrop = (entry.id && entry.id.trim() !== '') ? entry.id : crypto.randomUUID();
            const idPropriedade = (entry.property_id && entry.property_id.trim() !== '') ? entry.property_id : 'fb9cd090-16aa-4467-87f8-985a7ff193d1';
            await sqlTransaction`
              INSERT INTO crops (id, user_id, property_id, title, culture, phase, progress, plant_count, latitude, longitude, created_at, updated_at)
              VALUES (${idCrop}, ${userId}, ${idPropriedade}, ${entry.title}, ${entry.culture}, ${entry.phase}, ${entry.progress}, ${entry.plant_count || 0}, ${entry.latitude || null}, ${entry.longitude || null}, ${obterTimestampValido(entry.created_at)}, ${obterTimestampValido(entry.updated_at)})
              ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title, culture = EXCLUDED.culture, phase = EXCLUDED.phase, progress = EXCLUDED.progress, plant_count = EXCLUDED.plant_count, latitude = EXCLUDED.latitude, longitude = EXCLUDED.longitude, updated_at = EXCLUDED.updated_at
            `;
          }
        }

        const tasksData = [...(changes.tasks?.created || []), ...(changes.tasks?.updated || [])];
        if (tasksData.length > 0) {
          for (const entry of tasksData) {
            const idTask = (entry.id && entry.id.trim() !== '') ? entry.id : crypto.randomUUID();
            await sqlTransaction`
              INSERT INTO tasks (id, user_id, title, culture, status, date_string, time_string, created_at, updated_at)
              VALUES (${idTask}, ${userId}, ${entry.title}, ${entry.culture}, ${entry.status}, ${entry.date_string}, ${entry.time_string || null}, ${obterTimestampValido(entry.created_at)}, ${obterTimestampValido(entry.updated_at)})
              ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title, status = EXCLUDED.status, date_string = EXCLUDED.date_string, updated_at = EXCLUDED.updated_at
            `;
          }
        }

        const insumosData = [...(changes.insumos_stock?.created || []), ...(changes.insumos_stock?.updated || [])];
        if (insumosData.length > 0) {
          for (const entry of insumosData) {
            const idInsumo = (entry.id && entry.id.trim() !== '') ? entry.id : crypto.randomUUID();
            await sqlTransaction`
              INSERT INTO insumos_stock (id, user_id, item_name, category, quantity, unit, consumption_per_plant, created_at, updated_at)
              VALUES (${idInsumo}, ${userId}, ${entry.item_name}, ${entry.category}, ${entry.quantity}, ${entry.unit}, ${entry.consumption_per_plant || 0}, ${obterTimestampValido(entry.created_at)}, ${obterTimestampValido(entry.updated_at)})
              ON CONFLICT (id) DO UPDATE SET item_name = EXCLUDED.item_name, category = EXCLUDED.category, quantity = EXCLUDED.quantity, unit = EXCLUDED.unit, consumption_per_plant = EXCLUDED.consumption_per_plant, updated_at = EXCLUDED.updated_at
            `;
          }
        }
        if (changes.insumos_stock?.deleted?.length > 0) {
          for (const id of changes.insumos_stock.deleted) {
            await sqlTransaction`DELETE FROM insumos_stock WHERE id = ${id}`;
          }
        }

        const financesData = [...(changes.finances?.created || []), ...(changes.finances?.updated || [])];
        if (financesData.length > 0) {
          for (const entry of financesData) {
            const idFinance = (entry.id && entry.id.trim() !== '') ? entry.id : crypto.randomUUID();
            await sqlTransaction`
              INSERT INTO finances (id, user_id, description, amount, type, category, date_string, created_at, updated_at)
              VALUES (${idFinance}, ${userId}, ${entry.description}, ${entry.amount}, ${entry.type}, ${entry.category}, ${entry.date_string}, ${obterTimestampValido(entry.created_at)}, ${obterTimestampValido(entry.updated_at)})
              ON CONFLICT (id) DO UPDATE SET amount = EXCLUDED.amount, date_string = EXCLUDED.date_string, updated_at = EXCLUDED.updated_at
            `;
          }
        }
        if (changes.finances?.deleted?.length > 0) {
          for (const id of changes.finances.deleted) {
            await sqlTransaction`DELETE FROM finances WHERE id = ${id}`;
          }
        }

        const reportsData = [...(changes.crop_reports?.created || []), ...(changes.crop_reports?.updated || [])];
        if (reportsData.length > 0) {
          for (const entry of reportsData) {
            const idReport = (entry.id && entry.id.trim() !== '') ? entry.id : crypto.randomUUID();
            await sqlTransaction`
              INSERT INTO crop_reports (id, user_id, cycle, culture, location_name, total_yield, efficiency, price_per_kg, created_at, updated_at)
              VALUES (${idReport}, ${userId}, ${entry.cycle || 'Sem Ciclo'}, ${entry.culture || 'Geral'}, ${entry.location_name || 'Geral'}, ${entry.total_yield || 0}, ${entry.efficiency || 0}, ${entry.price_per_kg || 0}, ${obterTimestampValido(entry.created_at)}, ${obterTimestampValido(entry.updated_at)})
              ON CONFLICT (id) DO UPDATE SET
                cycle = EXCLUDED.cycle, culture = EXCLUDED.culture, location_name = EXCLUDED.location_name,
                total_yield = EXCLUDED.total_yield, efficiency = EXCLUDED.efficiency, price_per_kg = EXCLUDED.price_per_kg, updated_at = EXCLUDED.updated_at
            `;
          }
        }
        if (changes.crop_reports?.deleted?.length > 0) {
          for (const id of changes.crop_reports.deleted) {
            await sqlTransaction`DELETE FROM crop_reports WHERE id = ${id}`;
          }
        }

        const phenoData = [...(changes.phenophases?.created || []), ...(changes.phenophases?.updated || [])];
        if (phenoData.length > 0) {
          for (const entry of phenoData) {
            const idPheno = (entry.id && entry.id.trim() !== '') ? entry.id : crypto.randomUUID();
            await sqlTransaction`
              INSERT INTO phenophases (id, user_id, culture, phenophase, target, product, dose, obs, created_at, updated_at)
              VALUES (${idPheno}, ${userId}, ${entry.culture}, ${entry.phenophase}, ${entry.target || null}, ${entry.product || null}, ${entry.dose || null}, ${entry.obs || null}, ${obterTimestampValido(entry.created_at)}, ${obterTimestampValido(entry.updated_at)})
              ON CONFLICT (id) DO UPDATE SET
                culture = EXCLUDED.culture, phenophase = EXCLUDED.phenophase, target = EXCLUDED.target,
                product = EXCLUDED.product, dose = EXCLUDED.dose, obs = EXCLUDED.obs, updated_at = EXCLUDED.updated_at
            `;
          }
        }
        if (changes.phenophases?.deleted?.length > 0) {
          for (const id of changes.phenophases.deleted) {
            await sqlTransaction`DELETE FROM phenophases WHERE id = ${id}`;
          }
        }

        const fieldBookData = [...(changes.field_books?.created || []), ...(changes.field_books?.updated || [])];
        if (fieldBookData.length > 0) {
          for (const entry of fieldBookData) {
            const idFieldBook = (entry.id && entry.id.trim() !== '') ? entry.id : crypto.randomUUID();
            await sqlTransaction`
              INSERT INTO field_books (id, user_id, crop_id, observation, activity_type, date_string, created_at, updated_at)
              VALUES (${idFieldBook}, ${userId}, ${entry.crop_id || 'Geral'}, ${entry.observation || 'Nenhuma'}, ${entry.activity_type || 'Operação Geral'}, ${entry.date_string}, ${obterTimestampValido(entry.created_at)}, ${obterTimestampValido(entry.updated_at)})
              ON CONFLICT (id) DO UPDATE SET
                crop_id = EXCLUDED.crop_id, observation = EXCLUDED.observation, activity_type = EXCLUDED.activity_type, date_string = EXCLUDED.date_string, updated_at = EXCLUDED.updated_at
            `;
          }
        }
        if (changes.field_books?.deleted?.length > 0) {
          for (const id of changes.field_books.deleted) {
            await sqlTransaction`DELETE FROM field_books WHERE id = ${id}`;
          }
        }

        const iaData = [...(changes.ia_diagnostics?.created || []), ...(changes.ia_diagnostics?.updated || [])];
        if (iaData.length > 0) {
          for (const entry of iaData) {
            const idIa = (entry.id && entry.id.trim() !== '') ? entry.id : crypto.randomUUID();
            await sqlTransaction`
              INSERT INTO ia_diagnostics (id, user_id, culture, diagnostic_result, confidence_score, local_photo_uri, date_string, created_at, updated_at)
              VALUES (${idIa}, ${userId}, ${entry.culture || 'Geral'}, ${entry.diagnostic_result || ''}, ${entry.confidence_score || 0}, ${entry.local_photo_uri || ''}, ${entry.date_string || ''}, ${obterTimestampValido(entry.created_at)}, ${obterTimestampValido(entry.updated_at)})
              ON CONFLICT (id) DO UPDATE SET
                culture = EXCLUDED.culture, diagnostic_result = EXCLUDED.diagnostic_result, confidence_score = EXCLUDED.confidence_score, local_photo_uri = EXCLUDED.local_photo_uri, date_string = EXCLUDED.date_string, updated_at = EXCLUDED.updated_at
            `;
          }
        }
        if (changes.ia_diagnostics?.deleted?.length > 0) {
          for (const id of changes.ia_diagnostics.deleted) {
            await sqlTransaction`DELETE FROM ia_diagnostics WHERE id = ${id}`;
          }
        }

        const farmMappingsData = [...(changes.farm_mappings?.created || []), ...(changes.farm_mappings?.updated || [])];
        if (farmMappingsData.length > 0) {
          for (const entry of farmMappingsData) {
            const idMap = (entry.id && entry.id.trim() !== '') ? entry.id : crypto.randomUUID();
            await sqlTransaction`
              INSERT INTO farm_mappings (id, user_id, crop_id, local_image_uri, remote_image_url, p1_lat, p1_lon, p2_lat, p2_lon, p3_lat, p3_lon, p4_lat, p4_lon, created_at, updated_at)
              VALUES (${idMap}, ${userId}, ${entry.crop_id || ''}, ${entry.local_image_uri || null}, ${entry.remote_image_url || null}, ${entry.p1_lat || null}, ${entry.p1_lon || null}, ${entry.p2_lat || null}, ${entry.p2_lon || null}, ${entry.p3_lat || null}, ${entry.p3_lon || null}, ${entry.p4_lat || null}, ${entry.p4_lon || null}, ${obterTimestampValido(entry.created_at)}, ${obterTimestampValido(entry.updated_at)})
              ON CONFLICT (id) DO UPDATE SET
                crop_id = EXCLUDED.crop_id, local_image_uri = EXCLUDED.local_image_uri, remote_image_url = EXCLUDED.remote_image_url, p1_lat = EXCLUDED.p1_lat, p1_lon = EXCLUDED.p1_lon, p2_lat = EXCLUDED.p2_lat, p2_lon = EXCLUDED.p2_lon, p3_lat = EXCLUDED.p3_lat, p3_lon = EXCLUDED.p3_lon, p4_lat = EXCLUDED.p4_lat, p4_lon = EXCLUDED.p4_lon, updated_at = EXCLUDED.updated_at
            `;
          }
        }
        if (changes.farm_mappings?.deleted?.length > 0) {
          for (const id of changes.farm_mappings.deleted) {
            await sqlTransaction`DELETE FROM farm_mappings WHERE id = ${id}`;
          }
        }
      });

      return res.status(200).json({ success: true });
    } catch (error: any) {
      console.error('❌ Erro no POST:', error);
      return res.status(500).json({ error: error?.message || 'Erro relacional' });
    }
  }

  return res.status(405).json({ error: 'Método Não Permitido' });
}