import * as Haptics from 'expo-haptics';

export function triggerSelectionHaptic(): void {
  void Haptics.selectionAsync().catch(() => {
    // Ignore haptics errors on unsupported devices or test runtimes.
  });
}

export function triggerImpactHaptic(
  style: Haptics.ImpactFeedbackStyle = Haptics.ImpactFeedbackStyle.Light,
): void {
  void Haptics.impactAsync(style).catch(() => {
    // Ignore haptics errors on unsupported devices or test runtimes.
  });
}
