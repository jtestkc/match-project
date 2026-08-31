import React, { useCallback, useRef } from 'react';
import { Animated, Text, TouchableOpacity, ActivityIndicator, GestureResponderEvent, TextStyle, View, ViewStyle } from 'react-native';
import { colors, radius, fontSizes, fontWeights } from '../ui/tokens';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost';
export type ButtonSize = 'sm' | 'md' | 'lg';

interface PrimaryButtonProps {
  title: string;
  onPress?: (e: GestureResponderEvent) => void;
  disabled?: boolean;
  loading?: boolean;
  variant?: ButtonVariant;
  size?: ButtonSize;
  style?: ViewStyle;
  textStyle?: TextStyle;
  leftIcon?: React.ReactNode;
}

const sizeConfig: Record<ButtonSize, { paddingVertical: number; fontSize: number; minHeight: number }> = {
  sm: { paddingVertical: 8, fontSize: fontSizes.caption, minHeight: 40 },
  md: { paddingVertical: 12, fontSize: fontSizes.body, minHeight: 48 },
  lg: { paddingVertical: 16, fontSize: fontSizes.button, minHeight: 56 },
};

export function PrimaryButton({
  title,
  onPress,
  disabled,
  loading,
  variant = 'primary',
  size = 'lg',
  style,
  textStyle,
  leftIcon,
}: PrimaryButtonProps) {
  const scale = useRef(new Animated.Value(1)).current;

  const sizeCfg = sizeConfig[size];

  const handlePressIn = useCallback(() => {
    Animated.timing(scale, {
      toValue: 0.95,
      duration: 80,
      useNativeDriver: true,
    }).start();
  }, [scale]);

  const handlePressOut = useCallback(() => {
    Animated.timing(scale, {
      toValue: 1,
      duration: 120,
      useNativeDriver: true,
    }).start();
  }, [scale]);

  const bg =
    variant === 'primary'
      ? colors.mint
      : variant === 'secondary'
      ? colors.surfaceAlt
      : variant === 'outline'
      ? 'transparent'
      : 'transparent';

  const textColor =
    variant === 'primary'
      ? colors.canvasAlt
      : variant === 'secondary'
      ? colors.text
      : variant === 'outline'
      ? colors.mint
      : colors.textSecondary;

  const borderColor =
    variant === 'outline' ? colors.mint : variant === 'secondary' ? colors.border : 'transparent';

  const isDisabled = disabled || loading;

  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <TouchableOpacity
        onPress={onPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        disabled={isDisabled}
        activeOpacity={0.8}
        style={[
          {
            backgroundColor: bg,
            borderRadius: radius.xl,
            paddingVertical: sizeCfg.paddingVertical,
            minHeight: sizeCfg.minHeight,
            alignItems: 'center',
            justifyContent: 'center',
            flexDirection: 'row',
            borderWidth: variant === 'outline' ? 1 : 0,
            borderColor,
          },
          style,
          isDisabled && { opacity: 0.6 },
        ]}
      >
        {loading ? (
          <ActivityIndicator color={textColor} size="small" style={{ marginRight: leftIcon ? 8 : 0 }} />
        ) : null}
        {leftIcon && !loading ? <View style={{ marginRight: 8 }}>{leftIcon}</View> : null}
        <Text
          style={[
            {
              color: textColor,
              fontSize: sizeCfg.fontSize,
              fontWeight: fontWeights.heavy,
            },
            textStyle,
          ]}
        >
          {title}
        </Text>
      </TouchableOpacity>
    </Animated.View>
  );
}

export default PrimaryButton;
