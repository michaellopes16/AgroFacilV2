// src/app/(main)/(tabs)/calendar.tsx
import DateTimePicker from '@react-native-community/datetimepicker';
import { AlertCircle, Calendar as CalendarIcon, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, Plus, X } from '@tamagui/lucide-icons-2';
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { useEffect, useMemo, useState } from 'react';
import { Alert, Platform, ScrollView, StyleSheet, useWindowDimensions } from 'react-native';
import { Button, Card, Dialog, Input, Label, Text, XStack, YStack } from 'tamagui';

import { database, Task } from '@/model/database';
import { sincronizarBanco } from '@/model/sync';
import { Q } from '@nozbe/watermelondb';

const CULTURAS = [
  { id: 'goiaba', name: 'Goiaba' },
  { id: 'maracuja', name: 'Maracujá' },
  { id: 'manga', name: 'Manga' },
];

export default function CalendarScreen() {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 1024;

  const [userId, setUserId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  
  const [currentDate, setCurrentDate] = useState(new Date()); 
  const [allTasks, setAllTasks] = useState<Task[]>([]);

  // Estados do Modal de Nova Tarefa
  const [open, setOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newCulture, setNewCulture] = useState<string>('goiaba');
  const [showCultureDropdown, setShowCultureDropdown] = useState(false); // 🟢 Controle do Dropdown seguro

  // Estados do DatePicker Nativo
  const [newDateString, setNewDateString] = useState('');
  const [dateValue, setDateValue] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);

  // Estados do Modal do Calendário Mensal
  const [isMonthCalendarOpen, setIsMonthCalendarOpen] = useState(false);
  const [viewMonthDate, setViewMonthDate] = useState(new Date());

  const dispararAviso = (titulo: string, mensagem: string) => {
    if (Platform.OS === 'web') {
      window.alert(`${titulo}: ${mensagem}`);
    } else {
      Alert.alert(titulo, mensagem);
    }
  };

  const formatarDataParaStringBanco = (date: Date) => {
    const dia = String(date.getDate()).padStart(2, '0');
    const mes = String(date.getMonth() + 1).padStart(2, '0');
    const ano = date.getFullYear();
    return `${dia}/${mes}/${ano}`;
  };

  const converterDatePickerParaPadraoBanco = (dateStr: string) => {
    if (!dateStr || !dateStr.includes('-')) return '';
    const [ano, mes, dia] = dateStr.split('-');
    return `${dia}/${mes}/${ano}`;
  };

  const dataAlvoFormatada = formatarDataParaStringBanco(currentDate);

  const activeTasks = allTasks.filter(task => {
    const rawDate = (task as any)._raw.date_string;
    return rawDate === dataAlvoFormatada;
  });

  const diasComTarefas = useMemo(() => {
    const dias = new Set<string>();
    allTasks.forEach(task => {
      const rawDate = (task as any)._raw.date_string;
      if (rawDate) dias.add(rawDate);
    });
    return dias;
  }, [allTasks]);

  useEffect(() => {
    async function carregarSessaoSegura() {
      try {
        let idUsuarioLogado = Platform.OS === 'web' ? localStorage.getItem('AGROFACIL_USER_ID') || '' : await SecureStore.getItemAsync('AGROFACIL_USER_ID') || '';
        if (!idUsuarioLogado) {
          idUsuarioLogado = 'd8e7a334-3d7b-497d-b941-6c2e4c2ed3e8';
        }
        setUserId(idUsuarioLogado);
      } catch (err) {
        console.error('Erro ao ler sessão no calendário:', err);
      }
    }
    carregarSessaoSegura();
  }, []);

  useEffect(() => {
    if (!userId) return;
    const tasksQuery = database.get<Task>('tasks').query(Q.where('user_id', userId));
    const tasksSubscription = tasksQuery.observe().subscribe({
      next: (tasksList) => {
        setAllTasks(tasksList);
        setLoading(false);
      },
      error: (err) => console.error('Erro ao observar tarefas:', err)
    });
    return () => tasksSubscription.unsubscribe();
  }, [userId]);

  const handlePrevDay = () => {
    const newDate = new Date(currentDate);
    newDate.setDate(currentDate.getDate() - 1);
    setCurrentDate(newDate);
  };

  const handleNextDay = () => {
    const newDate = new Date(currentDate);
    newDate.setDate(currentDate.getDate() + 1);
    setCurrentDate(newDate);
  };

  const toggleTaskStatus = async (task: Task) => {
    try {
      const currentRawStatus = (task as any)._raw.status;
      const novoStatus = currentRawStatus === 'Concluído' ? 'Pendente' : 'Concluído';
      
      setAllTasks(prev => prev.map(t => {
        if (t.id === task.id) {
          (t as any)._raw.status = novoStatus;
        }
        return t;
      }));

      await database.write(async () => {
        await task.update((t: any) => {
          t._setRaw('status', novoStatus);
          t._setRaw('updated_at', Date.now());
        });
      });
      
      sincronizarBanco(userId).catch(err => console.error('Erro sync:', err));
    } catch (err) {
      console.error('Falha ao atualizar status da tarefa:', err);
    }
  };

  const handleOpenModal = () => {
    // Sincroniza o DatePicker com o dia que o usuário está visualizando na tela
    setDateValue(currentDate);
    const ano = currentDate.getFullYear();
    const mes = String(currentDate.getMonth() + 1).padStart(2, '0');
    const dia = String(currentDate.getDate()).padStart(2, '0');
    setNewDateString(`${ano}-${mes}-${dia}`); 
    
    setOpen(true);
    setShowCultureDropdown(false);
  };

  // 🟢 MANIPULADOR DO DATEPICKER
  const handleDateChange = (event: any, selectedDate?: Date) => {
    setShowDatePicker(Platform.OS === 'ios'); // iOS mantém aberto, Android fecha automaticamente
    if (selectedDate) {
      setDateValue(selectedDate);
      const ano = selectedDate.getFullYear();
      const mes = String(selectedDate.getMonth() + 1).padStart(2, '0');
      const dia = String(selectedDate.getDate()).padStart(2, '0');
      setNewDateString(`${ano}-${mes}-${dia}`);
    }
  };

  const handleSaveManejo = async () => {
    if (!newTitle.trim() || !newDateString) {
      dispararAviso('Atenção', 'Insira uma descrição e selecione uma data válida.');
      return;
    }

    const dataPadraoBanco = converterDatePickerParaPadraoBanco(newDateString);
    const timestampAtual = Date.now();

    try {
      await database.write(async () => {
        await database.get('tasks').create((novaTarefa: any) => {
          novaTarefa._raw.id = Crypto.randomUUID();
          novaTarefa._raw.user_id = userId; 
          novaTarefa._raw.title = newTitle.trim();
          novaTarefa._raw.culture = newCulture;
          novaTarefa._raw.status = 'Pendente';
          novaTarefa._raw.date_string = dataPadraoBanco; 
          novaTarefa._raw.created_at = timestampAtual;
          novaTarefa._raw.updated_at = timestampAtual;
        });
      });
      
      const [dia, mes, ano] = dataPadraoBanco.split('/');
      setCurrentDate(new Date(parseInt(ano, 10), parseInt(mes, 10) - 1, parseInt(dia, 10)));
      setNewTitle('');
      setOpen(false);
      sincronizarBanco(userId).catch(err => console.error('Erro sync:', err));

    } catch (error: any) {
      console.error('Erro ao salvar manejo manual:', error);
      dispararAviso('Erro Crítico', 'Não foi possível registrar o manejo na agenda.');
    }
  };

  const handleOpenMonthCalendar = () => {
    setViewMonthDate(new Date(currentDate));
    setIsMonthCalendarOpen(true);
  };

  const changeMonth = (direction: number) => {
    const newDate = new Date(viewMonthDate);
    newDate.setMonth(viewMonthDate.getMonth() + direction);
    setViewMonthDate(newDate);
  };

  const selectDateFromMonth = (day: number) => {
    const newSelectedDate = new Date(viewMonthDate.getFullYear(), viewMonthDate.getMonth(), day);
    setCurrentDate(newSelectedDate);
    setIsMonthCalendarOpen(false);
  };

  const renderMonthDays = () => {
    const year = viewMonthDate.getFullYear();
    const month = viewMonthDate.getMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const firstDayIndex = new Date(year, month, 1).getDay();

    const daysArray = [];
    for (let i = 0; i < firstDayIndex; i++) daysArray.push(null);
    for (let i = 1; i <= daysInMonth; i++) daysArray.push(i);

    return daysArray.map((day, index) => {
      const isSelectedDay = day === currentDate.getDate() && month === currentDate.getMonth() && year === currentDate.getFullYear();
      
      let hasTask = false;
      if (day) {
        const dateStr = `${String(day).padStart(2, '0')}/${String(month + 1).padStart(2, '0')}/${year}`;
        hasTask = diasComTarefas.has(dateStr);
      }
      
      return (
        <XStack key={index} width="14.28%" justifyContent="center" alignItems="center" paddingVertical="$2">
          {day ? (
            <Button
              circular
              size="$3.5"
              backgroundColor={isSelectedDay ? '#3F4E39' : 'transparent'}
              onPress={() => selectDateFromMonth(day)}
              position="relative"
            >
              <YStack alignItems="center" justifyContent="center" height="100%" width="100%">
                <Text color={isSelectedDay ? 'white' : '$grafite'} fontWeight={isSelectedDay ? '700' : '500'}>
                  {day}
                </Text>
                
                {hasTask && (
                  <YStack
                    position="absolute"
                    bottom={3}
                    width={5}
                    height={5}
                    borderRadius={3}
                    backgroundColor={isSelectedDay ? 'white' : '#E05A47'}
                  />
                )}
              </YStack>
            </Button>
          ) : (
            <Text color="transparent">00</Text> 
          )}
        </XStack>
      );
    });
  };

  return (
    <XStack flex={1} backgroundColor="#F3EBDE">
      <ScrollView style={styles.container} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <YStack space="$5" width="100%" maxWidth={isDesktop ? 750 : undefined} alignSelf="center">
          
          <XStack justifyContent="space-between" alignItems="center" flexWrap="wrap" gap="$3">
            <YStack space="$0.5" flex={1} minWidth={240}>
              <Text color="$grafite" fontSize="$5" fontWeight="700">Agenda de Manejo Sincronizada</Text>
              <Text color="$gray10" fontSize="$2">Planejamento técnico operacional integrado ao banco de dados do pomar</Text>
            </YStack>

            <Dialog open={open} onOpenChange={setOpen}>
              <Dialog.Trigger asChild>
                <Button backgroundColor="#3F4E39" icon={Plus} borderRadius="$4" size="$3.5" onPress={handleOpenModal}>
                  <Text color="white" fontWeight="700" fontSize="$2">Novo Manejo</Text>
                </Button>
              </Dialog.Trigger>

              <Dialog.Portal>
                <Dialog.Overlay key="overlay" animation="quick" opacity={0.5} backgroundColor="black" />
                <Dialog.Content key="content" backgroundColor="white" borderRadius="$4" padding="$5" space="$4" width={width > 500 ? 450 : '90%'} alignSelf="center" elevation={5}>
                  <XStack justifyContent="space-between" alignItems="center" borderBottomWidth={1} borderColor="#F4F4F4" paddingBottom="$2">
                    <Dialog.Title color="$grafite" fontWeight="700" fontSize="$4">Agendar Atividade Manual</Dialog.Title>
                    <Dialog.Close asChild>
                      <Button chromeless icon={X} size="$2" circular />
                    </Dialog.Close>
                  </XStack>

                  <YStack space="$3" marginTop="$2">
                    <YStack space="$1">
                      <Label color="$grafite" fontWeight="600" fontSize="$2">Descrição da Atividade</Label>
                      <Input placeholder="Ex: Adubação fracionada de Cloreto de Potássio" value={newTitle} onChangeText={setNewTitle} backgroundColor="$inputBg" color="$grafite" borderRadius="$4" />
                    </YStack>

                    {/* 🟢 SUBSTITUIÇÃO DO DATEPICKER NATIVO */}
                    <YStack space="$1">
                      <Label color="$grafite" fontWeight="600" fontSize="$2">Data do Manejo</Label>
                      {Platform.OS === 'web' ? (
                        <Input type="date" value={newDateString} onChangeText={setNewDateString} backgroundColor="$inputBg" color="$grafite" borderRadius="$4" />
                      ) : (
                        <>
                          <Button 
                            backgroundColor="$inputBg" 
                            color="$grafite" 
                            borderRadius="$4" 
                            justifyContent="flex-start"
                            onPress={() => setShowDatePicker(true)}
                          >
                            <Text color="$grafite">{dateValue.toLocaleDateString('pt-BR')}</Text>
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

                    {/* 🟢 SUBSTITUIÇÃO: LISTA SUSPENSA (DROPDOWN SEGURO) */}
                    <YStack space="$1">
                      <Label color="$grafite" fontWeight="600" fontSize="$2">Cultura Atendida</Label>
                      <Button
                        backgroundColor="white"
                        borderColor="$inputBorder"
                        borderWidth={1}
                        borderRadius="$4"
                        justifyContent="space-between"
                        iconAfter={ChevronDown}
                        onPress={() => setShowCultureDropdown(!showCultureDropdown)}
                      >
                        <Text color="$grafite" fontWeight="600">
                          {CULTURAS.find(c => c.id === newCulture)?.name || 'Selecione a cultura...'}
                        </Text>
                      </Button>

                      {showCultureDropdown && (
                        <Card backgroundColor="white" elevation={2} mt="$1" borderRadius="$4" padding="$2">
                          <YStack space="$2">
                            {CULTURAS.map((cult) => (
                              <Button
                                key={cult.id}
                                size="$3"
                                chromeless
                                justifyContent="flex-start"
                                backgroundColor={newCulture === cult.id ? '#3F4E39' : 'transparent'}
                                onPress={() => {
                                  setNewCulture(cult.id);
                                  setShowCultureDropdown(false);
                                }}
                              >
                                <Text color={newCulture === cult.id ? 'white' : '$grafite'} fontWeight="500">
                                  {cult.name}
                                </Text>
                              </Button>
                            ))}
                          </YStack>
                        </Card>
                      )}
                    </YStack>
                  </YStack>

                  <XStack space="$3" justifyContent="flex-end" marginTop="$3">
                    <Dialog.Close asChild>
                      <Button size="$3.5" backgroundColor="$inputBg" color="$grafite" borderRadius="$4">
                        <Text color="$grafite" fontWeight="600">Cancelar</Text>
                      </Button>
                    </Dialog.Close>
                    <Button size="$3.5" backgroundColor="#3F4E39" color="white" fontWeight="700" onPress={handleSaveManejo} borderRadius="$4">
                      <Text color="white" fontWeight="700">Salvar Atividade</Text>
                    </Button>
                  </XStack>
                </Dialog.Content>
              </Dialog.Portal>
            </Dialog>
          </XStack>

          <Card backgroundColor="white" padding="$4" borderRadius="$4" elevation={2}>
            <XStack justifyContent="space-between" alignItems="center">
              <Button chromeless icon={ChevronLeft} onPress={handlePrevDay} circular size="$3.5" />
              
              <Button chromeless onPress={handleOpenMonthCalendar} borderRadius="$4">
                <XStack space="$2" alignItems="center">
                  <CalendarIcon size={16} color="#3F4E39" />
                  <Text color="$grafite" fontWeight="700" fontSize="$4" textAlign="center" hoverStyle={{ color: '#3F4E39' }}>
                    {currentDate.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }).toUpperCase()}
                  </Text>
                </XStack>
              </Button>

              <Button chromeless icon={ChevronRight} onPress={handleNextDay} circular size="$3.5" />
            </XStack>
          </Card>

          <Dialog open={isMonthCalendarOpen} onOpenChange={setIsMonthCalendarOpen}>
            <Dialog.Portal>
              <Dialog.Overlay key="overlay" animation="quick" opacity={0.5} backgroundColor="black" />
              <Dialog.Content key="content" backgroundColor="white" borderRadius="$4" padding="$5" width={width > 400 ? 380 : '90%'} alignSelf="center" elevation={5}>
                
                <XStack justifyContent="space-between" alignItems="center" borderBottomWidth={1} borderColor="#F4F4F4" paddingBottom="$3" marginBottom="$3">
                  <Button chromeless icon={ChevronLeft} size="$3" onPress={() => changeMonth(-1)} />
                  <Text color="$grafite" fontWeight="700" fontSize="$5" textTransform="capitalize">
                    {viewMonthDate.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}
                  </Text>
                  <Button chromeless icon={ChevronRight} size="$3" onPress={() => changeMonth(1)} />
                </XStack>

                <XStack width="100%" justifyContent="space-between" marginBottom="$2">
                  {['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map(dia => (
                    <Text key={dia} width="14.28%" textAlign="center" color="$gray10" fontWeight="600" fontSize="$2">{dia}</Text>
                  ))}
                </XStack>

                <XStack width="100%" flexWrap="wrap">
                  {renderMonthDays()}
                </XStack>

                <Button marginTop="$4" backgroundColor="$inputBg" color="$grafite" fontWeight="600" onPress={() => setIsMonthCalendarOpen(false)} borderRadius="$4">
                  Fechar
                </Button>
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog>

          <YStack space="$3">
            <Text color="$grafite" fontSize="$3" fontWeight="700">Atividades Programadas para o Dia</Text>

            {loading ? (
              <Text color="$gray10" textAlign="center" mt="$4">Conectando ao banco de dados...</Text>
            ) : activeTasks.length === 0 ? (
              <Card backgroundColor="white" padding="$6" borderRadius="$4" alignItems="center" space="$2" elevation={2}>
                <AlertCircle size={32} color="#A0A0A0" />
                <Text color="$gray10" fontWeight="500" textAlign="center">Nenhum manejo agendado para este dia.</Text>
              </Card>
            ) : (
              activeTasks.map((task) => {
                const rawTask = (task as any)._raw;
                const isConcluido = rawTask.status === 'Concluído';
                
                return (
                  <Card key={rawTask.id} mb="$2" backgroundColor="white" padding="$4" borderRadius="$4" elevation={1} borderColor={isConcluido ? '#E6DEC9' : 'transparent'} borderWidth={1}>
                    <XStack justifyContent="space-between" alignItems="center" flexWrap="wrap" gap="$3">
                      <YStack space="$1.5" flex={1} minWidth={200}>
                        <XStack space="$2" alignItems="center">
                          <Text color="$gray10" fontSize="$1" fontWeight="700">📆 OPERAÇÃO OPERACIONAL</Text>
                          <Text color="$oliva" fontWeight="600" fontSize="$1" backgroundColor="$inputBg" paddingHorizontal={8} paddingVertical={2} borderRadius={4}>
                            {String(rawTask.culture || 'Geral').toUpperCase()}
                          </Text>
                        </XStack>
                        
                        <Text color={isConcluido ? '$gray9' : '$grafite'} fontWeight="700" fontSize="$3" textDecorationLine={isConcluido ? 'line-through' : 'none'} style={{ wordBreak: 'break-word' }}>
                          {rawTask.title}
                        </Text>
                      </YStack>

                      <Button size="$3" backgroundColor={isConcluido ? '$inputBg' : '#3F4E39'} onPress={() => toggleTaskStatus(task)} borderRadius="$4" icon={isConcluido ? <CheckCircle2 size={16} color="#2E6930" /> : undefined}>
                        <Text color={isConcluido ? '#2E6930' : 'white'} fontWeight="700" fontSize="$2">
                          {isConcluido ? 'Feito' : 'Concluir'}
                        </Text>
                      </Button>
                    </XStack>
                  </Card>
                );
              })
            )}
          </YStack>

        </YStack>
      </ScrollView>
    </XStack>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F3EBDE' },
  scrollContent: { padding: 24, paddingBottom: 40 },
});