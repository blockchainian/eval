import * as Haptics from 'expo-haptics';

export function triggerSelectionHaptic(): void {
  try {
    void Haptics.selectionAsync();
  } catch {
    // Ignore haptic failures on unsupported platforms or test environments.
  }
}

export function triggerImpactHaptic(): void {
  try {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  } catch {
    // Ignore haptic failures on unsupported platforms or test environments.
  }
}
