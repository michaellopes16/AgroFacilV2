import { AlertTriangle, BellOff, Calendar, Check, Trash2 } from '@tamagui/lucide-icons-2';
import * as SecureStore from 'expo-secure-store';
import { useEffect, useState } from 'react';
import { Platform, ScrollView, StyleSheet, useWindowDimensions } from 'react-native';
import { Button, Card, Text, XStack, YStack } from 'tamagui';

import { database, Task } from '@/model/database';
import { sincronizarBanco } from '@/model/sync';
import { Q } from '@nozbe/watermelondb';
import { useAlertsBadge } from './_layout';

import * as Notifications from 'expo-notifications';

// 🟢 Helper para interpretar datas e classificá-las
export const categorizarData = (dateString: string | undefined): 'atraso' | 'hoje' | 'amanha' | 'futuro' => {
  if (!dateString) return 'futuro';
  const lower = dateString.toLowerCase();
  
  if (lower === 'hoje') return 'hoje';
  if (lower === 'amanhã' || lower === 'amanha') return 'amanha';
  if (lower === 'ontem') return 'atraso';

  const parts = dateString.split('/');
  if (parts.length === 3) {
    const day = parseInt(parts[0], 10);
    const month = parseInt(parts[1], 10) - 1;
    const year = parseInt(parts[2], 10);
    
    const taskDate = new Date(year, month, day);
    taskDate.setHours(0, 0, 0, 0);
    
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const diffTime = taskDate.getTime() - today.getTime();
    const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));
    
    if (diffDays < 0) return 'atraso';
    if (diffDays === 0) return 'hoje';
    if (diffDays === 1) return 'amanha';
  }
  
  return 'futuro';
};

interface CategorizedTask {
  model: Task;
  raw: any;
  period: 'atraso' | 'hoje' | 'amanha';
}

export default function AlertsScreen() {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 1024;
  
  const [userId, setUserId] = useState<string>('');
  const [tasks, setTasks] = useState<CategorizedTask[]>([]);
  
  const { setCount } = useAlertsBadge(); 

  // 🟢 FUNÇÃO DE AGENDAMENTO MATINAL AUTOMÁTICO
  const agendarNotificacaoDiaria = async (quantidade: number) => {
    try {
      // 1. Busca todos os alarmes ativos e cancela o lembrete matinal antigo
      const agendadas = await Notifications.getAllScheduledNotificationsAsync();
      for (const notif of agendadas) {
        if (notif.content.title === "🌿 AgroFácil - Lembrete Matinal") {
          await Notifications.cancelScheduledNotificationAsync(notif.identifier);
        }
      }

      // 2. Se não tem pendências, não agenda nada novo.
      if (quantidade === 0) return;

      // 3. Agenda o novo despertador para as 06:00 da manhã, repetindo diariamente
      await Notifications.scheduleNotificationAsync({
        content: {
          title: "🌿 AgroFácil - Lembrete Matinal",
          body: `Bom dia! Você tem ${quantidade} manejo(s) precisando de atenção na roça hoje.`,
          sound: true,
          priority: Notifications.AndroidNotificationPriority.HIGH,
        },
        trigger: {
          hour: 6,
          minute: 0,
          repeats: true,
        },
      });
    } catch (error) {
      console.warn("Não foi possível configurar o lembrete matinal automático.", error);
    }
  };

  useEffect(() => {
    async function loadUser() {
      const id = Platform.OS === 'web' ? localStorage.getItem('AGROFACIL_USER_ID') : await SecureStore.getItemAsync('AGROFACIL_USER_ID');
      setUserId(id || 'd8e7a334-3d7b-497d-b941-6c2e4c2ed3e8');
    }
    loadUser();
  }, []);

  useEffect(() => {
    if (!userId) return;
    
    const tasksQuery = database.get<Task>('tasks').query(Q.where('user_id', userId));
    const sub = tasksQuery.observe().subscribe(tasksList => {
      const pendingTasks = tasksList.filter(t => (t as any)._raw.status !== 'Concluído');
      
      const categorized = pendingTasks.map(t => {
        const raw = (t as any)._raw;
        const period = categorizarData(raw.date_string);
        return { model: t, raw, period };
      }).filter(t => t.period !== 'futuro'); 
      
      setTasks(categorized as CategorizedTask[]);
    });

    return () => sub.unsubscribe();
  }, [userId]);

  useEffect(() => {
    const urgentes = tasks.filter(t => t.period === 'atraso' || t.period === 'hoje').length;
    setCount(urgentes);
    agendarNotificacaoDiaria(urgentes); // 🟢 Atualiza a notificação das 6h sempre que a lista mudar
  }, [tasks]);

  const handleClearAlert = async (taskModel: Task) => {
    setTasks(prev => prev.filter(t => t.model.id !== taskModel.id));

    try {
      await database.write(async () => {
        await taskModel.update((t: any) => {
          t._setRaw('status', 'Concluído');
          t._setRaw('updated_at', Date.now()); 
        });
      });
      sincronizarBanco(userId).catch(console.warn);
    } catch (error) {
      console.error('Erro ao concluir tarefa:', error);
    }
  };

  const handleClearAllAlerts = async () => {
    if (tasks.length === 0) return;

    setTasks([]);

    try {
      await database.write(async () => {
        const batchOps = tasks.map(t => 
          t.model.prepareUpdate((taskToUpdate: any) => {
            taskToUpdate._setRaw('status', 'Concluído');
            taskToUpdate._setRaw('updated_at', Date.now());
          })
        );
        await database.batch(...batchOps);
      });
      sincronizarBanco(userId).catch(console.warn);
    } catch (error) {
      console.error('Erro ao limpar todas as tarefas:', error);
    }
  };

  const atrasados = tasks.filter(t => t.period === 'atraso');
  const hoje = tasks.filter(t => t.period === 'hoje');
  const amanha = tasks.filter(t => t.period === 'amanha');

  const renderAlertCard = (item: CategorizedTask) => (
    <Card 
      key={item.raw.id} 
      backgroundColor="white" 
      padding="$4" 
      borderRadius="$4" 
      elevation={2} 
      mb="$2"
      borderColor={item.period === 'atraso' ? '#E05A47' : 'transparent'}
      borderWidth={item.period === 'atraso' ? 1 : 0}
    >
      <XStack justifyContent="space-between" alignItems="center" flexWrap="wrap" space="$3">
        <YStack space="$1.5" flex={1} minWidth={240}>
          <XStack space="$2" alignItems="center">
            {item.period === 'atraso' ? (
              <AlertTriangle size={14} color="#E05A47" />
            ) : (
              <Calendar size={14} color="#3F4E39" />
            )}
            <Text color={item.period === 'atraso' ? '$terracota' : '$gray10'} fontWeight="700" fontSize="$1" textTransform="uppercase">
              {item.period === 'atraso' ? '⚠️ EM ATRASO' : item.raw.time_string ? `HOJE ÀS ${item.raw.time_string}` : item.period.toUpperCase()}
            </Text>
          </XStack>
          <Text color="$grafite" fontWeight="700" fontSize="$3">{item.raw.title}</Text>
          <Text color="$gray10" fontSize="$2">{item.raw.date_string}</Text>
          <XStack space="$2" marginTop="$1">
            <Text color="$oliva" fontWeight="600" fontSize="$1" backgroundColor="$inputBg" paddingHorizontal={8} paddingVertical={2} borderRadius={4}>
              {String(item.raw.culture || 'Geral').toUpperCase()}
            </Text>
          </XStack>
        </YStack>
        <Button 
          size="$3" 
          backgroundColor="$inputBg" 
          chromeless 
          onPress={() => handleClearAlert(item.model)}
          borderRadius="$4"
          icon={<Check size={16} color="#3F4E39" />}
        />
      </XStack>
    </Card>
  );

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
      <YStack space="$5" width="100%" maxWidth={isDesktop ? 700 : undefined} alignSelf="center">
        
        <XStack flex={1} justifyContent="space-between" alignItems="center" space="$2">
          <YStack space="$1">
            <Text color="$grafite" fontSize="$5" fontWeight="700">Alertas e Notificações</Text>
            <Text color="$gray10" fontSize="$2">Manejos urgentes e cronograma operacional</Text>
          {tasks.length > 0 && (
            <Button size="$3" backgroundColor="#E05A47" color="white" fontWeight="700" icon={Trash2} onPress={handleClearAllAlerts} borderRadius="$4">
              Limpar Tudo
            </Button>
          )}
          </YStack>
        </XStack>

        {tasks.length === 0 ? (
          <Card backgroundColor="white" padding="$6" borderRadius="$4" alignItems="center" space="$3" elevation={2} mt="$4">
            <BellOff size={36} color="#A0A0A0" />
            <Text color="$gray10" textAlign="center" fontWeight="500">Tudo limpo por aqui! Nenhuma notificação pendente.</Text>
          </Card>
        ) : (
          <YStack space="$4">
            {atrasados.length > 0 && (
              <YStack space="$2">
                <Text color="$terracota" fontWeight="700" fontSize="$2" letterSpacing={0.5}>CRÍTICOS EM ATRASO ({atrasados.length})</Text>
                {atrasados.map(renderAlertCard)}
              </YStack>
            )}
            {hoje.length > 0 && (
              <YStack space="$2" marginTop="$2">
                <Text color="#3F4E39" fontWeight="700" fontSize="$2" letterSpacing={0.5}>PROGRAMADOS PARA HOJE ({hoje.length})</Text>
                {hoje.map(renderAlertCard)}
              </YStack>
            )}
            {amanha.length > 0 && (
              <YStack space="$2" marginTop="$2">
                <Text color="$gray10" fontWeight="700" fontSize="$2" letterSpacing={0.5}>PRÓXIMO DIA ({amanha.length})</Text>
                {amanha.map(renderAlertCard)}
              </YStack>
            )}
          </YStack>
        )}
      </YStack>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F3EBDE' },
  scrollContent: { padding: 24, paddingBottom: 40 },
});