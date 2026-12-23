import * as Haptics from 'expo-haptics';

export function triggerSelectionHaptic(): void {
  void Haptics.selectionAsync().catch(() => {
    // Ignore haptic errors on unsupported platforms or test environments.
  });
}

export function triggerImpactHaptic(
  style: Haptics.ImpactFeedbackStyle = Haptics.ImpactFeedbackStyle.Light,
): void {
  void Haptics.impactAsync(style).catch(() => {
    // Ignore haptic errors on unsupported platforms or test environments.
  });
}
