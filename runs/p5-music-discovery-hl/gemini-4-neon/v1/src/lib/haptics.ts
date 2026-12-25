import * as Haptics from 'expo-haptics';

export function triggerLightHaptic(): void {
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {
    // Ignore haptic errors on unsupported environments or simulators.
  });
}

export function triggerSelectionHaptic(): void {
  Haptics.selectionAsync().catch(() => {
    // Ignore haptic errors on unsupported environments or simulators.
  });
}
