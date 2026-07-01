// src/model/sync.ts
import { synchronize } from '@nozbe/watermelondb/sync';
import { Platform } from 'react-native';
import { database } from './database';

const SYNC_API_URL = Platform.OS === 'web' 
  ? '/api/sync' 
  : 'https://agro-facil-978udwhb6-mlb-9478s-projects.vercel.app/api/sync'; 

export async function sincronizarBanco(userId: string) {
  try {
    await synchronize({
      database,
      pullChanges: async ({ lastPulledAt, schemaVersion }) => {
        const response = await fetch(
          `${SYNC_API_URL}?userId=${userId}&lastPulledAt=${lastPulledAt || 0}&schemaVersion=${schemaVersion}`,
          {
            method: 'GET',
            headers: {
              'Cache-Control': 'no-cache',
              'Pragma': 'no-cache',
              'Expires': '0',
            }
          }
        );
        
        // 🟢 A MÁGICA DO DIAGNÓSTICO ESTÁ AQUI
        if (!response.ok) {
          const errorText = await response.text();
          throw new Error(`\n🚨 Erro no Servidor (PULL):\nStatus: ${response.status}\nDetalhe: ${errorText}`);
        }

        const { changes, timestamp } = await response.json();
        return { changes, timestamp };
      },
      pushChanges: async ({ changes, lastPulledAt }) => {
        console.log('🌿 Enviando pra nuvem...!', changes);
        const response = await fetch(`${SYNC_API_URL}?userId=${userId}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ changes, lastPulledAt }),
        });

        // 🟢 DIAGNÓSTICO DO PUSH
        if (!response.ok) {
          const errorText = await response.text();
          throw new Error(`\n🚨 Erro no Servidor (PUSH):\nStatus: ${response.status}\nDetalhe: ${errorText}`);
        }
      },
      migrationsKey: __DEV__ ? 'development' : 'production',
    });
    
    console.log('🌿 Sincronização concluída com sucesso!');
  } catch (error) {
    console.error('❌ Erro na sincronização:', error);
    throw error; 
  }
}