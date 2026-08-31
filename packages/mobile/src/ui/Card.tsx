import React from 'react';
import { View, ViewStyle } from 'react-native';
import { colors, radius } from '../ui/tokens';

export type CardPadding = 'sm' | 'md' | 'lg';

interface CardProps {
  children?: React.ReactNode;
  padding?: CardPadding;
  style?: ViewStyle;
  border?: boolean;
  elevated?: boolean;
}

const paddingValues: Record<CardPadding, number> = {
  sm: 12,
  md: 16,
  lg: 24,
};

export function Card({ children, padding = 'md', style, border = true, elevated = false }: CardProps) {
  return (
    <View
      style={[
        {
          backgroundColor: colors.surface,
          borderRadius: radius.lg,
          padding: paddingValues[padding],
          borderWidth: border ? 1 : 0,
          borderColor: colors.border,
          elevation: elevated ? 4 : 0,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export default Card;
