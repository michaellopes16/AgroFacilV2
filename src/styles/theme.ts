import { defaultConfig } from '@tamagui/config/v5';
import { createTamagui, createTokens } from 'tamagui';

const config = createTamagui(defaultConfig)
// 1. Isolamos as cores da sua paleta para evitar referências nulas
const agroColors = {
  bgBege: '#F3EBDE',       // Fundo principal (Predominante 60%)
  grafite: '#2B2E35',      // Texto principal e alto contraste
  oliva: '#3F4E39',        // Identidade estrutural e secundária
  terracota: '#9E614E',    // Alertas sutis e links secundários
  brandGreen: '#008B45',   // Verde de Destaque/Ação (extraído da logo)
  inputBg: '#F9F6F0',      // Fundo suave para inputs
  inputBorder: '#E6DEC9',  // Borda sutil para inputs
};

// 2. Mesclamos seus tokens de cor de forma segura
const tokens = createTokens({
  ...config.tokens,
  color: {
    ...config.tokens?.color,
    ...agroColors,
  },
});

export const appTheme = createTamagui({
  ...config,
  tokens,
  // Na v5, precisamos garantir que o tema padrão herde ou use as novas propriedades de cor
  themes: {
    ...config.themes,
    light: {
      ...config.themes?.light,
      background: agroColors.bgBege,
      color: agroColors.grafite,
    },
  },
});

export type AppConfig = typeof appTheme;
declare module 'tamagui' {
  interface TamaguiCustomConfig extends AppConfig {}
}