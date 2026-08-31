import { colors, fontSizes, fontWeights, letterSpacing, radius, spacing } from './tokens';

export const theme = {
  colors,
  radius,
  spacing,
  fontSizes,
  fontWeights,
  letterSpacing,
  shadows: {
    none: '0px 0px 0px 0px rgba(0,0,0,0)',
  },
} as const;

export { colors, fontSizes, fontWeights, letterSpacing, radius, spacing };
