import { Pressable, StyleSheet, Text } from 'react-native';

import { colors } from './theme';

type Props = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  danger?: boolean;
  accessibilityLabel?: string;
};

export function TextButton({ label, onPress, disabled, danger, accessibilityLabel }: Props) {
  return (
    <Pressable
      style={({ pressed }) => [styles.button, (pressed || disabled) && styles.faded]}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
    >
      <Text style={[styles.label, danger && { color: colors.danger }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { minWidth: 44, minHeight: 44, justifyContent: 'center', alignItems: 'center' },
  label: { fontSize: 17, color: colors.accent },
  faded: { opacity: 0.35 },
});
