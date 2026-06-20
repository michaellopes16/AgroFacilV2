import { Q } from '@nozbe/watermelondb';
import { database } from './database';

// ==========================================
// 🧑‍💻 0. AUTH & REGISTER: Cadastro de Produtores
// ==========================================
export const AuthAndRegistrationQueries = {
  // Registra o usuário no SQLite local após o primeiro login/cadastro
  createNewUser: async (name: string, email: string, propertyName?: string) => {
    return await database.write(async () => {
      return await database.collections.get('users').create((record: any) => {
        record.name = name;
        record.email = email;
        record.propertyName = propertyName || null;
      });
    });
  }
};

// ==========================================
// 🏠 1. TAB INÍCIO: HomeScreen Queries
// ==========================================
export const HomeScreenQueries = {
  // Observa os plantios de goiaba e maracujá ativos do produtor
  observeActiveCrops: (userId: string) => {
    return database.collections.get('crops').query(Q.where('user_id', userId)).observe();
  },

  // Cria um novo talhão/roça de cultivo direto pela interface principal
  createNewCrop: async (userId: string, propertyId: string, title: string, culture: 'Goiaba' | 'Maracujá', phase: string) => {
    await database.write(async () => {
      await database.collections.get('crops').create((record: any) => {
        record.userId = userId;
        record.propertyId = propertyId;
        record.title = title;
        record.culture = culture;
        record.phase = phase;
        record.progress = 0; // Inicializa em 0% de progresso do ciclo
      });
    });
  },

  // Observa e conta dinamicamente as tarefas pendentes agendadas para o dia corrente
  observeTodayTasksCount: (userId: string, todayDateString: string) => {
    return database.collections
      .get('tasks')
      .query(
        Q.where('user_id', userId), 
        Q.where('date_string', todayDateString),
        Q.where('status', 'pendente')
      )
      .observeCount();
  },

  // Monitora a atividade mais urgente para estampar no card principal
  observeNextUrgentTask: (userId: string, dateString: string) => {
    return database.collections
      .get('tasks')
      .query(Q.where('user_id', userId), Q.where('date_string', dateString), Q.take(1))
      .observe();
  }
};

// ==========================================
// 📅 2. TAB AGENDA: CalendarScreen Queries
// ==========================================
export const CalendarScreenQueries = {
  // Retorna manejos agendados para o dia focado na folha
  observeTasksByDay: (userId: string, dateString: string) => {
    return database.collections
      .get('tasks')
      .query(Q.where('user_id', userId), Q.where('date_string', dateString))
      .observe();
  },

  // Inserção atômica offline de nova atividade operacional
  createNewTask: async (userId: string, title: string, culture: 'Goiaba' | 'Maracujá', dateString: string, timeString?: string) => {
    await database.write(async () => {
      await database.collections.get('tasks').create((record: any) => {
        record.userId = userId;
        record.title = title;
        record.culture = culture;
        record.status = 'pendente';
        record.dateString = dateString;
        record.timeString = timeString || null;
      });
    });
  },

  // Inverte o status entre "Feito" ou "Pendente" salvando a data de alteração para o Sync
  toggleTaskStatus: async (taskId: string) => {
    try {
      const task = await database.collections.get('tasks').find(taskId);
      await database.write(async () => {
        await task.update((record: any) => {
          record.status = record.status === 'concluido' ? 'pendente' : 'concluido';
        });
      });
    } catch (e) {
      console.warn("Tarefa não localizada para inversão de status:", taskId);
    }
  },

  // Remove uma atividade da agenda
  deleteTask: async (taskId: string) => {
    try {
      const task = await database.collections.get('tasks').find(taskId);
      await database.write(async () => {
        await task.markAsDeleted(); 
      });
    } catch (e) {
      console.warn("Erro ao deletar tarefa inexistente:", taskId);
    }
  }
};

// ==========================================
// 📊 3. DRAWER/TAB BALANÇOS: ReportsScreen Queries
// ==========================================
export const ReportsScreenQueries = {
  // Coleta os relatórios para montagem de gráficos de barras e donut na interface
  observeAllReports: (userId: string) => {
    return database.collections.get('crop_reports').query(Q.where('user_id', userId)).observe();
  },

  // Registra o balanço de fechamento comercial de um ciclo de safra
  createNewReport: async (userId: string, cycle: string, culture: 'Goiaba' | 'Maracujá', location: string, totalYield: number, efficiency: number, pricePerKg: number) => {
    await database.write(async () => {
      await database.collections.get('crop_reports').create((record: any) => {
        record.userId = userId;
        record.cycle = cycle;
        record.culture = culture;
        record.locationName = location;
        record.totalYield = totalYield;
        record.efficiency = efficiency;
        record.pricePerKg = pricePerKg;
      });
    });
  }
};

// ==========================================
// 📐 4. DRAWER MAPEAMENTO: FarmMappingScreen Queries
// ==========================================
export const FarmMappingScreenQueries = {
  // Busca o arquivo físico do mapa perimetral associado à roça
  observeMappingForCrop: (userId: string, cropId: string) => {
    return database.collections
      .get('farm_mappings')
      .query(Q.where('user_id', userId), Q.where('crop_id', cropId))
      .observe();
  },

  // Persiste as coordenadas geodésicas coletadas pelo sinal de GPS e a imagem gerada
  saveMappingLocally: async (userId: string, cropId: string, localUri: string, points: { latitude: number, longitude: number }[]) => {
    const collection = database.collections.get('farm_mappings');
    const existing = await collection.query(Q.where('user_id', userId), Q.where('crop_id', cropId)).fetch();
    
    await database.write(async () => {
      if (existing.length > 0) {
        await existing[0].update((record: any) => {
          record.localImageUri = localUri;
          record.p1Lat = points[0].latitude; record.p1Lon = points[0].longitude;
          record.p2Lat = points[1].latitude; record.p2Lon = points[1].longitude;
          record.p3Lat = points[2].latitude; record.p3Lon = points[2].longitude;
          record.p4Lat = points[3].latitude; record.p4Lon = points[3].longitude;
        });
      } else {
        await collection.create((record: any) => {
          record.userId = userId;
          record.cropId = cropId;
          record.localImageUri = localUri;
          record.p1Lat = points[0].latitude; record.p1Lon = points[0].longitude;
          record.p2Lat = points[1].latitude; record.p2Lon = points[1].longitude;
          record.p3Lat = points[2].latitude; record.p3Lon = points[2].longitude;
          record.p4Lat = points[3].latitude; record.p4Lon = points[3].longitude;
        });
      }
    });
  }
};

// ==========================================
// 💰 5. DRAWER FINANÇAS: FinancesScreen Queries
// ==========================================
export const FinancesScreenQueries = {
  // Escuta o livro caixa em tempo real, ordenando por lançamentos recentes
  observeTransactions: (userId: string) => {
    return database.collections
      .get('finances')
      .query(Q.where('user_id', userId), Q.sortBy('date_string', Q.desc))
      .observe();
  },

  // Registra entrada ou saída de caixa na contabilidade da fazenda
  registerTransaction: async (userId: string, description: string, amount: number, type: 'receita' | 'despesa', category: string, dateString: string) => {
    await database.write(async () => {
      await database.collections.get('finances').create((record: any) => {
        record.userId = userId;
        record.description = description;
        record.amount = amount;
        record.type = type;
        record.category = category;
        record.dateString = dateString;
      });
    });
  },

  // Remove lançamento financeiro
  deleteTransaction: async (id: string) => {
    try {
      const item = await database.collections.get('finances').find(id);
      await database.write(async () => {
        await item.markAsDeleted();
      });
    } catch (e) {
      console.warn("Erro ao deletar transação inexistente:", id);
    }
  }
};

// ==========================================
// 📓 6. DRAWER CADERNO DE CAMPO: FieldBookQueries
// ==========================================
export const FieldBookQueries = {
  // Observa anotações fitossanitárias e de manejo por cultura selecionada
  observeNotesByCrop: (userId: string, cropId: string) => {
    return database.collections
      .get('field_books')
      .query(Q.where('user_id', userId), Q.where('crop_id', cropId), Q.sortBy('date_string', Q.desc))
      .observe();
  },

  // Grava uma nova observação diária no histórico do talhão
  writeDailyNote: async (userId: string, cropId: string, activityType: string, observation: string, dateString: string) => {
    await database.write(async () => {
      await database.collections.get('field_books').create((record: any) => {
        record.userId = userId;
        record.cropId = cropId;
        record.activityType = activityType;
        record.observation = observation;
        record.dateString = dateString;
      });
    });
  }
};

// ==========================================
// 🤖 7. DRAWER INTELIGÊNCIA ARTIFICIAL: IAQueries
// ==========================================
export const IAQueries = {
  // Recupera o histórico de diagnósticos de pragas/doenças por foto
  observeDiagnosticHistory: (userId: string) => {
    return database.collections
      .get('ia_diagnostics')
      .query(Q.where('user_id', userId), Q.sortBy('date_string', Q.desc))
      .observe();
  },

  // Registra um laudo emitido pela análise de imagem
  saveDiagnosticResult: async (userId: string, culture: string, result: string, confidence: number, photoUri: string, dateString: string) => {
    await database.write(async () => {
      await database.collections.get('ia_diagnostics').create((record: any) => {
        record.userId = userId;
        record.culture = culture;
        record.diagnosticResult = result;
        record.confidenceScore = confidence;
        record.localPhotoUri = photoUri;
        record.dateString = dateString;
      });
    });
  }
};

// ==========================================
// 🏠 8. DRAWER SÍTIOS: PropertyQueries
// ==========================================
export const PropertyQueries = {
  observeUserProperties: (userId: string) => {
    return database.collections.get('properties').query(Q.where('user_id', userId)).observe();
  },
  
  createProperty: async (userId: string, name: string, description?: string) => {
    await database.write(async () => {
      await database.collections.get('properties').create((record: any) => {
        record.userId = userId;
        record.name = name;
        record.locationDescription = description || null;
      });
    });
  }
};

// ==========================================
// 👤 9. DRAWER PERFIL: UserProfileQueries
// ==========================================
export const UserProfileQueries = {
  // Monitora os dados do produtor logado
  observeCurrentProfile: (email: string) => {
    return database.collections.get('users').query(Q.where('email', email), Q.take(1)).observe();
  },

  // Altera ou completa o cadastro do sítio principal no perfil offline
  updateProfileDetails: async (userId: string, name: string, propertyName: string) => {
    try {
      const collection = database.collections.get('users');
      const existing = await collection.find(userId);
      
      await database.write(async () => {
        await existing.update((record: any) => {
          record.name = name;
          record.propertyName = propertyName;
        });
      });
    } catch (e) {
      console.warn("Perfil não localizado para atualização:", userId);
    }
  }
};

// ==========================================
// 🌿 10. TELA: PhasesScreen Queries (Fases Produtivas)
// ==========================================
export const PhasesScreenQueries = {
  // Observa as fases de cada roça para gerenciar cronograma de podas/floração
  observeCropsPhases: (userId: string) => {
    return database.collections.get('crops').query(Q.where('user_id', userId)).observe();
  },
  // Avança ou altera a fase fenológica da roça (Goiaba/Maracujá) diretamente pelo painel
  updateCropPhase: async (cropId: string, currentPhase: string, progress: number) => {
    try {
      const crop = await database.collections.get('crops').find(cropId);
      await database.write(async () => {
        await crop.update((record: any) => {
          record.phase = currentPhase;
          record.progress = progress;
        });
      });
    } catch (e) {
      console.warn("Cultivo não encontrado para mudar fase fenológica:", cropId);
    }
  }
};

// ==========================================
// 🧪 11. TELA: SoilAnalysisQueries (Laudos de Solo)
// ==========================================
export const SoilAnalysisQueries = {
  // Retorna o histórico de análises de solo cadastradas
  observeAnalyses: (userId: string) => {
    return database.collections.get('soil_analyses').query(Q.where('user_id', userId), Q.sortBy('date_string', Q.desc)).observe();
  },
  // Grava o laudo laboratorial para cálculo de calagem/adubação
  registerSoilAnalysis: async (userId: string, propertyId: string, laboratorio: string, ph: number, mo: number, recomendacao?: string) => {
    await database.write(async () => {
      await database.collections.get('soil_analyses').create((record: any) => {
        record.userId = userId;
        record.propertyId = propertyId;
        record.laboratorio = laboratorio;
        record.phSolo = ph;
        record.materiaOrganica = mo;
        record.recomendacaoCalcario = recomendacao || null;
        record.dateString = new Date().toISOString().split('T')[0];
      });
    });
  }
};

// ==========================================
// 📦 12. TELA: StockScreen Queries (Estoque de Insumos)
// ==========================================
export const StockScreenQueries = {
  // Monitora o almoxarifado/galpão de insumos reativamente
  observeInventory: (userId: string) => {
    return database.collections.get('insumos_stock').query(Q.where('user_id', userId)).observe();
  },
  // Atualiza saldo (baixa por uso na roça ou entrada por compra)
  updateStockQuantity: async (itemId: string, newQuantity: number) => {
    try {
      const item = await database.collections.get('insumos_stock').find(itemId);
      await database.write(async () => {
        await item.update((record: any) => {
          record.quantity = newQuantity;
        });
      });
    } catch (e) {
      console.warn("Item do almoxarifado não localizado para alteração de saldo:", itemId);
    }
  },
  // Adiciona novo insumo ao estoque
  registerNewItem: async (userId: string, name: string, category: string, qty: number, unit: string) => {
    await database.write(async () => {
      await database.collections.get('insumos_stock').create((record: any) => {
        record.userId = userId;
        record.itemName = name;
        record.category = category;
        record.quantity = qty;
        record.unit = unit;
      });
    });
  }
};

// ==========================================
// 🔔 13. TELA: AlertsScreen Queries (Painel de Alertas)
// ==========================================
export const AlertsScreenQueries = {
  // Coleta os alertas ativos (filtrando severidade ou não lidos)
  observeActiveAlerts: (userId: string) => {
    return database.collections.get('system_alerts').query(Q.where('user_id', userId), Q.sortBy('date_string', Q.desc)).observe();
  },
  // Conta notificações não lidas para colocar o badge vermelho no menu lateral
  observeUnreadCount: (userId: string) => {
    return database.collections.get('system_alerts').query(Q.where('user_id', userId), Q.where('is_read', 0)).observeCount();
  },
  // Marca o alerta como visualizado pelo produtor
  markAsRead: async (alertId: string) => {
    try {
      const alert = await database.collections.get('system_alerts').find(alertId);
      await database.write(async () => {
        await alert.update((record: any) => {
          record.isRead = 1;
        });
      });
    } catch (e) {
      console.warn("Alerta de sistema não encontrado:", alertId);
    }
  }
};