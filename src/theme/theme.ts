import { useUI } from '../context/UIContext';

export interface AppColors {
  navy: string;
  navy80: string;
  navyRow: string;
  navyLine: string;
  chatBg: string;
  chatLine: string;
  chatMuted: string;
  red: string;
  red10: string;
  bg: string;
  surface: string;
  input: string;
  inputBorder: string;
  line: string;
  g900: string;
  g700: string;
  g600: string;
  g500: string;
  g400: string;
  g300: string;
  success: string;
  successBg: string;
  warn: string;
  warnBg: string;
  white: string;
}

export const LIGHT_COLORS: AppColors = {
  navy: '#002b49',
  navy80: '#0a3a5e',
  navyRow: '#45556c',
  navyLine: '#364153',
  chatBg: '#eaf1f7',
  chatLine: '#c9d9e6',
  chatMuted: '#52677c',
  red: '#e30039',
  red10: '#fde8ed',
  bg: '#f5f7fa',
  surface: '#ffffff',
  input: '#e2e8f0',
  inputBorder: '#99a1af',
  line: '#e2e8f0',
  g900: '#101828',
  g700: '#364153',
  g600: '#4a5565',
  g500: '#6a7282',
  g400: '#99a1af',
  g300: '#d1d5dc',
  success: '#059669',
  successBg: '#ecfdf5',
  warn: '#b45309',
  warnBg: '#fffbeb',
  white: '#ffffff',
};

export const HIGH_CONTRAST_COLORS: AppColors = {
  ...LIGHT_COLORS,
  navy: '#001220',
  navy80: '#001e36',
  navyRow: '#2d3e55',
  navyLine: '#94a3b8',
  chatBg: '#f5f7fa',
  chatLine: '#64748b',
  chatMuted: '#334155',
  g600: '#1e293b',
  g500: '#334155',
  g400: '#cbd5e1',
  g300: '#f8fafc',
  line: '#64748b',
  inputBorder: '#475569',
};

export const RADII = {
  sm: 8,
  md: 12,
  lg: 14,
  xl: 22,
  pill: 9999,
};

export function useTheme() {
  const { settings } = useUI();
  const highContrast = settings.highContrast;
  const colors = highContrast ? HIGH_CONTRAST_COLORS : LIGHT_COLORS;
  const fontScale =
    settings.fontSizeScale === '130' ? 1.3 : settings.fontSizeScale === '115' ? 1.15 : 1;

  const fs = (size: number) => Math.round(size * fontScale * 10) / 10;

  return {
    colors,
    highContrast,
    fontScale,
    fs,
    reducedMotion: settings.reducedMotion,
    radii: RADII,
  };
}
