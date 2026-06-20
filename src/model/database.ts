// =========================================================
// 🌿 ARQUIVO COMPLETO: src/model/database.ts
// VERSÃO DE COMPATIBILIDADE ABSOLUTA (GETTERS & SETTERS PURIOS)
// =========================================================

import { Database, Model } from '@nozbe/watermelondb';
import LokiJSAdapter from '@nozbe/watermelondb/adapters/lokijs';
import * as Crypto from 'expo-crypto';
import { Platform } from 'react-native';
import { mySchema } from './schema';
// OBRIGA O WATERMELONDB A GERAR TODOS OS IDS COMO UUIDV4 ANTES DE DECORAR AS CLASSES
// @ts-ignore
Model.prototype.idGenerator = () => Crypto.randomUUID();

// =========================================================
// 1. MAPEAMENTO DOS MODELOS ORM (SINTAXE GET/SET)
// =========================================================

export class UserProfile extends Model {
  static table = 'users';
  get name(): string { return this._raw.name as string; }
  set name(value: string) { this._setRaw('name', value); }
  get email(): string { return this._raw.email as string; }
  set email(value: string) { this._setRaw('email', value); }
  get propertyName(): string | undefined { return this._raw.property_name as string | undefined; }
  set propertyName(value: string | undefined) { this._setRaw('property_name', value); }
  get document(): string | undefined { return this._raw.document as string | undefined; }
  set document(value: string | undefined) { this._setRaw('document', value); }
}

export class Property extends Model {
  static table = 'properties';
  
  get userId(): string { return this._raw.user_id as string; }
  set userId(value: string) { this._setRaw('user_id', value); }
  
  get name(): string { return this._raw.name as string; }
  set name(value: string) { this._setRaw('name', value); }
  
  get locationDescription(): string | undefined { return this._raw.location_description as string | undefined; }
  set locationDescription(value: string | undefined) { this._setRaw('location_description', value); }

  get area(): string | undefined { return this._raw.area as string | undefined; }
  set area(value: string | undefined) { this._setRaw('area', value); }

  get activeCrops(): string | undefined { return this._raw.active_crops as string | undefined; }
  set activeCrops(value: string | undefined) { this._setRaw('active_crops', value); }
}

// 🟢 CLASSE CROP ATUALIZADA PARA AGRICULTURA DE PRECISÃO
export class Crop extends Model {
  static table = 'crops';
  get userId(): string { return this._raw.user_id as string; }
  set userId(value: string) { this._setRaw('user_id', value); }
  get propertyId(): string { return this._raw.property_id as string; }
  set propertyId(value: string) { this._setRaw('property_id', value); }
  get title(): string { return this._raw.title as string; }
  set title(value: string) { this._setRaw('title', value); }
  get culture(): string { return this._raw.culture as string; }
  set culture(value: string) { this._setRaw('culture', value); }
  get phase(): string { return this._raw.phase as string; }
  set phase(value: string) { this._setRaw('phase', value); }
  get progress(): number { return this._raw.progress as number; }
  set progress(value: number) { this._setRaw('progress', value); }
  // 🟢 Getter corrigido para acessar a coluna do banco
  get plantCount(): number { return (this._raw.plant_count as number) || 0; }
  set plantCount(value: number) { this._setRaw('plant_count', value); }
}

export class Task extends Model {
  static table = 'tasks';
  get userId(): string { return this._raw.user_id as string; }
  set userId(value: string) { this._setRaw('user_id', value); }
  get title(): string { return this._raw.title as string; }
  set title(value: string) { this._setRaw('title', value); }
  get culture(): string { return this._raw.culture as string; }
  set culture(value: string) { this._setRaw('culture', value); }
  get status(): string { return this._raw.status as string; }
  set status(value: string) { this._setRaw('status', value); }
  get dateString(): string { return this._raw.date_string as string; }
  set dateString(value: string) { this._setRaw('date_string', value); }
  get timeString(): string | undefined { return this._raw.time_string as string | undefined; }
  set timeString(value: string | undefined) { this._setRaw('time_string', value); }
}

export class CropReport extends Model {
  static table = 'crop_reports';
  get userId(): string { return this._raw.user_id as string; }
  set userId(value: string) { this._setRaw('user_id', value); }

  get cycle(): string { return this._raw.cycle as string; }
  set cycle(value: string) { this._setRaw('cycle', value); }

  get culture(): string { return this._raw.culture as string; }
  set culture(value: string) { this._setRaw('culture', value); }

  get locationName(): string { return this._raw.location_name as string; }
  set locationName(value: string) { this._setRaw('location_name', value); }

  get totalYield(): number { return this._raw.total_yield as number; }
  set totalYield(value: number) { this._setRaw('total_yield', value); }

  get efficiency(): number { return this._raw.efficiency as number; }
  set efficiency(value: number) { this._setRaw('efficiency', value); }

  get pricePerKg(): number { return this._raw.price_per_kg as number; }
  set pricePerKg(value: number) { this._setRaw('price_per_kg', value); }
}

export class FarmMapping extends Model {
  static table = 'farm_mappings';
  get userId(): string { return this._raw.user_id as string; }
  set userId(value: string) { this._setRaw('user_id', value); }

  get cropId(): string { return this._raw.crop_id as string; }
  set cropId(value: string) { this._setRaw('crop_id', value); }

  get localImageUri(): string | undefined { return this._raw.local_image_uri as string | undefined; }
  set localImageUri(value: string | undefined) { this._setRaw('local_image_uri', value); }

  get remoteImageUrl(): string | undefined { return this._raw.remote_image_url as string | undefined; }
  set remoteImageUrl(value: string | undefined) { this._setRaw('remote_image_url', value); }

  get p1Lat(): number | undefined { return this._raw.p1_lat as number | undefined; }
  set p1Lat(value: number | undefined) { this._setRaw('p1_lat', value); }

  get p1Lon(): number | undefined { return this._raw.p1_lon as number | undefined; }
  set p1Lon(value: number | undefined) { this._setRaw('p1_lon', value); }

  get p2Lat(): number | undefined { return this._raw.p2_lat as number | undefined; }
  set p2Lat(value: number | undefined) { this._setRaw('p2_lat', value); }

  get p2Lon(): number | undefined { return this._raw.p2_lon as number | undefined; }
  set p2Lon(value: number | undefined) { this._setRaw('p2_lon', value); }

  get p3Lat(): number | undefined { return this._raw.p3_lat as number | undefined; }
  set p3Lat(value: number | undefined) { this._setRaw('p3_lat', value); }

  get p3Lon(): number | undefined { return this._raw.p3_lon as number | undefined; }
  set p3Lon(value: number | undefined) { this._setRaw('p3_lon', value); }

  get p4Lat(): number | undefined { return this._raw.p4_lat as number | undefined; }
  set p4Lat(value: number | undefined) { this._setRaw('p4_lat', value); }

  get p4Lon(): number | undefined { return this._raw.p4_lon as number | undefined; }
  set p4Lon(value: number | undefined) { this._setRaw('p4_lon', value); }
}

export class FieldBook extends Model {
  static table = 'field_books';
  get userId(): string { return this._raw.user_id as string; }
  set userId(value: string) { this._setRaw('user_id', value); }

  get cropId(): string { return this._raw.crop_id as string; }
  set cropId(value: string) { this._setRaw('crop_id', value); }

  get observation(): string { return this._raw.observation as string; }
  set observation(value: string) { this._setRaw('observation', value); }

  get activityType(): string { return this._raw.activity_type as string; }
  set activityType(value: string) { this._setRaw('activity_type', value); }

  get dateString(): string { return this._raw.date_string as string; }
  set dateString(value: string) { this._setRaw('date_string', value); }
}

export class Finance extends Model {
  static table = 'finances';
  get userId(): string { return this._raw.user_id as string; }
  set userId(value: string) { this._setRaw('user_id', value); }

  get description(): string { return this._raw.description as string; }
  set description(value: string) { this._setRaw('description', value); }

  get amount(): number { return this._raw.amount as number; }
  set amount(value: number) { this._setRaw('amount', value); }

  get type(): string { return this._raw.type as string; }
  set type(value: string) { this._setRaw('type', value); }

  get category(): string { return this._raw.category as string; }
  set category(value: string) { this._setRaw('category', value); }

  get dateString(): string { return this._raw.date_string as string; }
  set dateString(value: string) { this._setRaw('date_string', value); }
}

export class IaDiagnostic extends Model {
  static table = 'ia_diagnostics';
  get userId(): string { return this._raw.user_id as string; }
  set userId(value: string) { this._setRaw('user_id', value); }

  get culture(): string { return this._raw.culture as string; }
  set culture(value: string) { this._setRaw('culture', value); }

  get diagnosticResult(): string { return this._raw.diagnostic_result as string; }
  set diagnosticResult(value: string) { this._setRaw('diagnostic_result', value); }

  get confidenceScore(): number { return this._raw.confidence_score as number; }
  set confidenceScore(value: number) { this._setRaw('confidence_score', value); }

  get localPhotoUri(): string { return this._raw.local_photo_uri as string; }
  set localPhotoUri(value: string) { this._setRaw('local_photo_uri', value); }

  get dateString(): string { return this._raw.date_string as string; }
  set dateString(value: string) { this._setRaw('date_string', value); }
}

export class SoilAnalysis extends Model {
  static table = 'soil_analyses';
  
  get userId(): string { return this._raw.user_id as string; }
  set userId(value: string) { this._setRaw('user_id', value); }

  get propertyId(): string { return this._raw.property_id as string; }
  set propertyId(value: string) { this._setRaw('property_id', value); }

  get laboratorio(): string { return this._raw.laboratorio as string; }
  set laboratorio(value: string) { this._setRaw('laboratorio', value); }

  get phSolo(): number { return this._raw.ph_solo as number; }
  set phSolo(value: number) { this._setRaw('ph_solo', value); }

  get materiaOrganica(): number { return this._raw.materia_organica as number; }
  set materiaOrganica(value: number) { this._setRaw('materia_organica', value); }

  get recomendacaoCalcario(): string | undefined { return this._raw.recomendacao_calcario as string | undefined; }
  set recomendacaoCalcario(value: string | undefined) { this._setRaw('recomendacao_calcario', value); }

  get dateString(): string { return this._raw.date_string as string; }
  set dateString(value: string) { this._setRaw('date_string', value); }

  // 🟢 NOVOS MÉTODOS OFICIAIS
  get talhao(): string | undefined { return this._raw.talhao as string | undefined; }
  set talhao(value: string | undefined) { this._setRaw('talhao', value); }

  get culture(): string | undefined { return this._raw.culture as string | undefined; }
  set culture(value: string | undefined) { this._setRaw('culture', value); }

  get p(): number { return (this._raw.p as number) || 0; }
  set p(value: number) { this._setRaw('p', value); }

  get k(): number { return (this._raw.k as number) || 0; }
  set k(value: number) { this._setRaw('k', value); }

  get status(): string | undefined { return this._raw.status as string | undefined; }
  set status(value: string | undefined) { this._setRaw('status', value); }
}

export class InsumoStock extends Model {
  static table = 'insumos_stock';
  get userId(): string { return this._raw.user_id as string; }
  set userId(value: string) { this._setRaw('user_id', value); }

  get itemName(): string { return this._raw.item_name as string; }
  set itemName(value: string) { this._setRaw('item_name', value); }

  get category(): string { return this._raw.category as string; }
  set category(value: string) { this._setRaw('category', value); }

  get quantity(): number { return this._raw.quantity as number; }
  set quantity(value: number) { this._setRaw('quantity', value); }

  get unit(): string { return this._raw.unit as string; }
  set unit(value: string) { this._setRaw('unit', value); }

  // 🟢 NOVO CAMPO DE PRECISÃO
  get consumptionPerPlant(): number { return (this._raw.consumption_per_plant as number) || 0; }
  set consumptionPerPlant(value: number) { this._setRaw('consumption_per_plant', value); }
}

export class SystemAlert extends Model {
  static table = 'system_alerts';
  get userId(): string { return this._raw.user_id as string; }
  set userId(value: string) { this._setRaw('user_id', value); }

  get title(): string { return this._raw.title as string; }
  set title(value: string) { this._setRaw('title', value); }

  get message(): string { return this._raw.message as string; }
  set message(value: string) { this._setRaw('message', value); }

  get severity(): string { return this._raw.severity as string; }
  set severity(value: string) { this._setRaw('severity', value); }

  get isRead(): number { return this._raw.is_read as number; }
  set isRead(value: number) { this._setRaw('is_read', value); }

  get dateString(): string { return this._raw.date_string as string; }
  set dateString(value: string) { this._setRaw('date_string', value); }
}

export class Phenophase extends Model {
  static table = 'phenophases';
  
  get userId(): string { return this._raw.user_id as string; }
  set userId(value: string) { this._setRaw('user_id', value); }

  get culture(): string { return this._raw.culture as string; }
  set culture(value: string) { this._setRaw('culture', value); }

  get phenophase(): string { return this._raw.phenophase as string; }
  set phenophase(value: string) { this._setRaw('phenophase', value); }

  get target(): string | undefined { return this._raw.target as string | undefined; }
  set target(value: string | undefined) { this._setRaw('target', value); }

  get product(): string | undefined { return this._raw.product as string | undefined; }
  set product(value: string | undefined) { this._setRaw('product', value); }

  get dose(): string | undefined { return this._raw.dose as string | undefined; }
  set dose(value: string | undefined) { this._setRaw('dose', value); }

  get obs(): string | undefined { return this._raw.obs as string | undefined; }
  set obs(value: string | undefined) { this._setRaw('obs', value); }
}

// =========================================================
// 🔌 2. CONTEXTO DE ADAPTADOR SEGURO E DINÂMICO (LokiJS)
// =========================================================

const createAdapter = () => {
  if (Platform.OS === 'web') {
    return new LokiJSAdapter({
      schema: mySchema,
      useWebWorker: false,
      useIncrementalIndexedDB: false, 
    });
  } else {
    return new LokiJSAdapter({
      schema: mySchema,
      useWebWorker: false,
      useIncrementalIndexedDB: true, 
      onSetUpError: (error) => console.error('Erro no banco mobile:', error),
    });
  }
};

// =========================================================
// 🚀 3. INICIALIZAÇÃO DA INSTÂNCIA DO BANCO
// =========================================================

export const database = new Database({
  adapter: createAdapter(),
  modelClasses: [
    UserProfile,
    Property,
    Crop,
    Task,
    CropReport,
    FarmMapping,
    FieldBook,
    Finance,
    IaDiagnostic,
    SoilAnalysis,
    InsumoStock,
    SystemAlert,
    Phenophase
  ],
});