import React from 'react';
import { Text, TextStyle, ViewStyle } from 'react-native';
import { colors, fontSizes, fontWeights, letterSpacing } from '../ui/tokens';

interface CaptionProps {
  children: string;
  variant?: 'caption' | 'label' | 'eyebrow';
  color?: string;
  align?: 'left' | 'center' | 'right';
  style?: TextStyle | ViewStyle;
}

export function Caption({ children, variant = 'caption', color, align = 'left', style }: CaptionProps) {
  const variantStyle: TextStyle = {
    caption: { fontSize: fontSizes.caption, color: colors.textSecondary },
    label: { fontSize: fontSizes.subhead, color: colors.textSecondary, fontWeight: fontWeights.bold, letterSpacing: letterSpacing.label },
    eyebrow: { fontSize: fontSizes.xs, color: colors.textMuted, fontWeight: fontWeights.medium },
  }[variant];
  return (
    <Text style={[{ textAlign: align, lineHeight: undefined }, variantStyle, color ? { color } : undefined, style]}>
      {children}
    </Text>
  );
}

export default Caption;
