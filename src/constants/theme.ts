import { useColorScheme } from 'react-native';

/** Kolory przegródek 1-5: od „często” (ciepłe) do „rzadko” (chłodne). Te same ma renderer grafik. */
export const PAINT = ['#F47B3E', '#FBC233', '#9DCB45', '#3FB57F', '#4EA8E0'] as const;
/** Kolor fiszek nauczonych, które wyszły z pudełka. */
export const LEARNED_COLOR = '#0F6FBF';

export const light = {
  scheme: 'light' as 'light' | 'dark',
  /** blat, na którym stoi pudełko */
  table: '#CFE5F3',
  ink: '#0F2A3F',
  soft: '#36556B',
  /** jasna plama na blacie: listy, pola, przyciski drugiego planu */
  sheet: '#E6F2F9',
  line: '#A9C8DB',
  accent: '#0A5AA8',
  onAccent: '#FFFFFF',
  good: '#136440',
  bad: '#A92D1B',
  paper: '#FCFDFD',
  paperInk: '#0F2A3F',
  paperSoft: '#4A6478',
  rule: '#D3E4EE',
  shadow: 'rgba(12, 44, 70, 0.30)',
};
export type Theme = typeof light;

export const dark: Theme = {
  scheme: 'dark',
  table: '#10283A',
  ink: '#EAF3F9',
  soft: '#A6C0D1',
  sheet: '#1B3A50',
  line: '#2F5268',
  accent: '#7CC4F2',
  onAccent: '#0B2233',
  good: '#8EDDB0',
  bad: '#FF9F8D',
  paper: '#DFE8ED',
  paperInk: '#0F2A3F',
  paperSoft: '#42586A',
  rule: '#C3D3DD',
  shadow: 'rgba(0, 0, 0, 0.55)',
};

export function useTheme(): Theme {
  return useColorScheme() === 'dark' ? dark : light;
}

/** Kolory tekstu stanu na papierze: papier jest jasny także w ciemnym motywie. */
export const ON_PAPER = { good: light.good, bad: light.bad, accent: light.accent };

export const FONT = {
  regular: 'Gabarito_400Regular',
  medium: 'Gabarito_500Medium',
  semibold: 'Gabarito_600SemiBold',
  bold: 'Gabarito_700Bold',
} as const;

/** Zaokrąglenia: przyciski i pola, papier, małe znaczniki. */
export const RADIUS = { control: 14, paper: 10, chip: 7 } as const;
/** Od tej szerokości pudełko stoi obok treści, a nie nad nią. */
export const WIDE = 900;
