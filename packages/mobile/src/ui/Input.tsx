import React, { useState, useCallback, useRef } from 'react';
import { Animated, Text, TextInput, View, TextInputProps, StyleSheet } from 'react-native';
import { colors, radius, fontSizes, fontWeights } from '../ui/tokens';

interface InputProps extends TextInputProps {
  label: string;
  error?: string;
  right?: React.ReactNode;
}

export function Input({ label, error, secureTextEntry, right, onFocus, onBlur, ...rest }: InputProps) {
  const [focused, setFocused] = useState(false);
  const glow = useRef(new Animated.Value(0)).current;

  const handleFocus = useCallback(
    (e: any) => {
      setFocused(true);
      Animated.timing(glow, { toValue: 1, duration: 120, useNativeDriver: false }).start();
      onFocus?.(e);
    },
    [glow, onFocus],
  );

  const handleBlur = useCallback(
    (e: any) => {
      setFocused(false);
      Animated.timing(glow, { toValue: 0, duration: 150, useNativeDriver: false }).start();
      onBlur?.(e);
    },
    [glow, onBlur],
  );

  const borderColor = error ? colors.danger : focused ? colors.mint : colors.border;
  const glowOpacity = glow.interpolate({ inputRange: [0, 1], outputRange: [0, 0.25] });

  return (
    <View style={{ marginBottom: 16 }}>
      <Text style={styles.label}>{label}</Text>
      <View style={{ position: 'relative' }}>
        <Animated.View
          style={[
            styles.glowRing,
            { borderColor: focused && !error ? colors.mint : 'transparent', opacity: glowOpacity },
          ]}
          pointerEvents="none"
        />
        <TextInput
          placeholderTextColor={colors.textMuted}
          secureTextEntry={secureTextEntry}
          onFocus={handleFocus}
          onBlur={handleBlur}
          style={[
            styles.input,
            {
              backgroundColor: focused ? (error ? 'rgba(255,91,106,0.06)' : colors.fieldFocus) : colors.field,
              borderColor,
              paddingRight: right ? 88 : 16,
            },
          ]}
          {...rest}
        />
        {right ? <View style={styles.rightSlot}>{right}</View> : null}
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  label: { color: colors.textSecondary, fontSize: fontSizes.caption, fontWeight: fontWeights.semibold, marginBottom: 8 },
  input: {
    backgroundColor: colors.field,
    borderRadius: radius.md,
    paddingVertical: 15,
    paddingHorizontal: 16,
    color: colors.text,
    fontSize: fontSizes.body,
    minHeight: 56,
    borderWidth: 1,
  },
  rightSlot: { position: 'absolute', right: 12, top: 38, height: 24, justifyContent: 'center' },
  error: { color: colors.danger, fontSize: 11, fontWeight: fontWeights.semibold, marginTop: 4 },
  glowRing: {
    position: 'absolute',
    top: -4,
    left: -4,
    right: -4,
    bottom: -4,
    borderRadius: 16,
    borderWidth: 2,
  },
});

export default Input;
