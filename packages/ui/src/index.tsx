// Shared components on React Native primitives. react-native-web renders them on web + desktop too.
import type { ReactNode } from 'react';
import { Pressable, Text } from 'react-native';

export const colors = {
  court: '#1F7A4D',
  ball: '#D7F205',
  ink: '#14201A',
  paper: '#F7FAF5',
} as const;

export function Title({ children }: { children: ReactNode }) {
  return <Text style={{ fontSize: 32, fontWeight: '800', color: colors.ink }}>{children}</Text>;
}

export function Button({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={{ backgroundColor: colors.court, paddingVertical: 12, paddingHorizontal: 20, borderRadius: 999 }}
    >
      <Text style={{ color: colors.paper, fontWeight: '700' }}>{label}</Text>
    </Pressable>
  );
}
