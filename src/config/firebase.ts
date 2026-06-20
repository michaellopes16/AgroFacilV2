// src/config/firebase.ts
import { getApp, getApps, initializeApp } from "firebase/app";
import { browserLocalPersistence, getAuth, initializeAuth } from "firebase/auth";
import { Platform } from "react-native";

// 🔑 Configuração Oficial do seu Projeto no Firebase
const firebaseConfig = {
  apiKey: "AIzaSyCzPW0JTTHeaEVjEO-D7IwrR5x8OHwVvso",
  authDomain: "agrofacil-6f67e.firebaseapp.com",
  projectId: "agrofacil-6f67e",
  storageBucket: "agrofacil-6f67e.firebasestorage.app",
  messagingSenderId: "439581891471",
  appId: "1:439581891471:web:db1a278c55cf5f7b1049fa",
  measurementId: "G-ETREFMC7KQ"
};

// Inicializa o Firebase garantindo que não criará instâncias duplicadas em Fast Refresh
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

// 🔐 Inicialização Híbrida e Resiliente do Motor de Autenticação
let auth: any;

if (Platform.OS === 'web') {
  // Na Web, inicializa forçando explicitamente a persistência de LocalStorage do Navegador
  auth = initializeAuth(app, {
    persistence: browserLocalPersistence,
  });
} else {
  // No Celular, o getAuth() padrão do Firebase já herda os ciclos de vida estáveis
  // do ambiente nativo gerenciado pelo Expo, eliminando o require modular problemático.
  auth = getAuth(app);
}

export { app, auth };
