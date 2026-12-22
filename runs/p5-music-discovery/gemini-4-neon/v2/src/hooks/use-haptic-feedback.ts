import * as Haptics from 'expo-haptics';

export function triggerSelectionHaptic(): void {
  void Haptics.selectionAsync().catch(() => {
    // Ignore haptics failures on unsupported devices or test runtimes.
  });
}

export function triggerLightImpactHaptic(): void {
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {
    // Ignore haptics failures on unsupported devices or test runtimes.
  });
}

export function triggerMediumImpactHaptic(): void {
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {
    // Ignore haptics failures on unsupported devices or test runtimes.
  });
}
