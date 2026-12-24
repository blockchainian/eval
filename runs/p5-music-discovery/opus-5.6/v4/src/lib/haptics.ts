import * as Haptics from 'expo-haptics';

function ignoreUnavailableHaptics() {
  // Haptics are optional feedback and are missing on some devices.
}

export function playSelectionHaptic() {
  Haptics.selectionAsync().catch(ignoreUnavailableHaptics);
}

export function playImpactHaptic() {
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
    ignoreUnavailableHaptics,
  );
}

export function playErrorHaptic() {
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(
    ignoreUnavailableHaptics,
  );
}
