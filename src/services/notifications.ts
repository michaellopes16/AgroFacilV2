// src/model/notifications.ts
import { Task } from '@/model/database';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

// Como a notificação se comporta se o usuário estiver com o app ABERTO na hora
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true, // Mostra o card na tela
    shouldPlaySound: false, // 🟢 Mantém silencioso
    shouldSetBadge: true, // Coloca a "bolinha" vermelha no ícone do app
  }),
});

export async function solicitarPermissaoNotificacao() {
  if (Platform.OS === 'web') return false;
  
  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;
  
  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }
  
  return finalStatus === 'granted';
}

// 🟢 FUNÇÃO INTELIGENTE DE SINCRONIZAÇÃO (Silenciosa e Visual)
export async function sincronizarNotificacoesDeManejo(tarefasPendentes: Task[]) {
  if (Platform.OS === 'web') return;

  const permissao = await solicitarPermissaoNotificacao();
  if (!permissao) return;

  // 1. Limpa as notificações antigas para evitar avisos de tarefas que já foram feitas
  await Notifications.cancelAllScheduledNotificationsAsync();

  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);

  // 2. Analisa cada tarefa pendente
  for (const tarefa of tarefasPendentes) {
    if (!tarefa.dateString) continue;

    const [dia, mes, ano] = tarefa.dateString.split('/');
    const dataTarefa = new Date(Number(ano), Number(mes) - 1, Number(dia));
    dataTarefa.setHours(0, 0, 0, 0);

    const diferencaTempo = dataTarefa.getTime() - hoje.getTime();
    const diferencaDias = Math.ceil(diferencaTempo / (1000 * 3600 * 24));

    if (diferencaDias < 0) continue;

    // 3. Regras de Disparo (Hoje, Amanhã ou em 3 dias)
    let diasParaOAlarme = null;
    let prefixoMensagem = '';

    if (diferencaDias === 0) {
      diasParaOAlarme = 0; 
      prefixoMensagem = '🚨 É HOJE!';
    } else if (diferencaDias === 1) {
      diasParaOAlarme = 1; 
      prefixoMensagem = '⚠️ É AMANHÃ!';
    } else if (diferencaDias === 3) {
      diasParaOAlarme = 3; 
      prefixoMensagem = '📅 FALTAM 3 DIAS:';
    }

    // 4. Se a tarefa se enquadra, envia a Notificação Push
    if (diasParaOAlarme !== null) {
    //   const dataDaNotificacao = new Date(hoje);
    //   dataDaNotificacao.setDate(hoje.getDate() + diasParaOAlarme);
    //   dataDaNotificacao.setHours(6, 0, 0, 0); // 🟢 Envia a notificação exatamente às 06:00
    // Pega a data/hora de AGORA e adiciona 15 segundos
    const dataDaNotificacao = new Date(Date.now() + 15000);  
      // Só agenda se o horário das 06:00 ainda não tiver passado no dia atual
      if (dataDaNotificacao.getTime() > Date.now()) {
        await Notifications.scheduleNotificationAsync({
          content: {
            title: '🌱 AgroFácil: Manejo Pendente',
            body: `${prefixoMensagem} ${tarefa.title} (${tarefa.culture})`,
            // Som foi removido para ser apenas um aviso visual na barra do celular
          },
          trigger: {
            date: dataDaNotificacao,
          },
        });
      }
    }
  }
}