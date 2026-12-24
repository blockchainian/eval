import * as Haptics from 'expo-haptics';

export function triggerSelectionHaptic(): void {
  void Haptics.selectionAsync().catch(() => {
    // Ignore unsupported haptic environments.
  });
}

export function triggerImpactHaptic(
  style: Haptics.ImpactFeedbackStyle = Haptics.ImpactFeedbackStyle.Light,
): void {
  void Haptics.impactAsync(style).catch(() => {
    // Ignore unsupported haptic environments.
  });
}
