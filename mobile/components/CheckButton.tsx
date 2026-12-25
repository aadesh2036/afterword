import { Pressable, Text } from 'react-native';

type Props = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
};

export function CheckButton({ label, onPress, disabled }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      className="rounded-xl bg-primary px-4 py-3 active:opacity-80 disabled:opacity-40">
      <Text className="text-center font-heading text-base text-background">{label}</Text>
    </Pressable>
  );
}
