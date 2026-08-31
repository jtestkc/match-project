import React from 'react';
import { View } from 'react-native';

export function SparksLogo({ size = 64 }: { size?: number }) {
  const barWidth = size * 0.14;
  const gap = size * 0.09;
  const heights = [0.45, 0.85, 1, 0.65, 0.35];
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.3,
        backgroundColor: '#3cffd0',
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'row',
      }}
    >
      {heights.map((h, i) => (
        <View
          key={i}
          style={{
            width: barWidth,
            height: size * h,
            borderRadius: barWidth / 2,
            backgroundColor: '#131313',
            marginHorizontal: gap / 2,
          }}
        />
      ))}
    </View>
  );
}
