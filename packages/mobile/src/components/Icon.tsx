import React from 'react';
import { Text, TextStyle } from 'react-native';
import { colors } from '../ui/tokens';

export type IconName = 'spaces' | 'sparks' | 'leaderboard' | 'profile' | 'create' | 'join' | 'logout' | 'eye' | 'chevron';

interface IconProps {
  name: IconName;
  size?: number;
  color?: string;
  style?: TextStyle;
}

const labels: Record<IconName, string> = {
  spaces: '🏠',
  sparks: '✨',
  leaderboard: '🏆',
  profile: '👤',
  create: '+',
  join: '▶',
  logout: '←',
  eye: '👁',
  chevron: '›',
};

export function Icon({ name, size = 20, color, style }: IconProps) {
  return (
    <Text style={[{ fontSize: size, color: color ?? colors.text, textAlign: 'center', lineHeight: size * 1.2 }, style]}>
      {labels[name]}
    </Text>
  );
}

export default Icon;
