import React from 'react';
import { KeyboardAvoidingView, Platform, SafeAreaView, ScrollView, StatusBar, ViewStyle } from 'react-native';
import { colors } from '../ui/tokens';

interface ScreenProps {
  children?: React.ReactNode;
  barBg?: string;
  scroll?: boolean;
  centered?: boolean;
  style?: ViewStyle;
}

export function Screen({ children, barBg, scroll = false, centered = false, style }: ScreenProps) {
  return (
    <SafeAreaView style={[{ flex: 1, backgroundColor: colors.canvasAlt }, style]}>
      <StatusBar barStyle={barBg ? 'light-content' : 'light-content'} backgroundColor={barBg ?? colors.canvasAlt} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {scroll ? (
          <ScrollView
            contentContainerStyle={centered ? { flexGrow: 1, justifyContent: 'center', alignItems: 'center' } : undefined}
            showsVerticalScrollIndicator={false}
          >
            {children}
          </ScrollView>
        ) : (
          children
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export default Screen;
