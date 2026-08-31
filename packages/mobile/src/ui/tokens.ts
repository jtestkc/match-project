export const colors = {
  canvas: '#0d0f12',
  canvasAlt: '#131313',
  surface: '#171a1f',
  surfaceAlt: '#1f232a',
  field: '#1f232a',
  fieldFocus: '#2a2f38',
  border: '#2b3038',
  borderDark: '#262626',
  mint: '#3cffd0',
  ultraviolet: '#5200ff',
  text: '#f4f6f8',
  textSecondary: '#9aa3ad',
  textMuted: '#5a626c',
  white: '#ffffff',
  danger: '#ff5b6a',
  warning: '#ffd54f',
  overlay: 'rgba(0,0,0,0.33)',
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 20,
  xl: 24,
  xxl: 40,
  round: 999,
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 48,
} as const;

export const fontSizes = {
  xs: 10,
  sm: 11,
  caption: 12,
  footnote: 13,
  body: 15,
  bodyLarge: 16,
  label: 17,
  button: 17,
  subhead: 19,
  callout: 20,
  title3: 24,
  title2: 28,
  title1: 34,
  display: 60,
} as const;

export const fontWeights = {
  regular: '400' as const,
  medium: '500' as const,
  semibold: '600' as const,
  bold: '700' as const,
  black: '800' as const,
  heavy: '900' as const,
} as const;

export const letterSpacing = {
  tight: -0.16,
  normal: 0,
  label: 1.8,
} as const;
