import * as Haptics from 'expo-haptics';

/** Light selection tick for toggles, chips and tabs. */
export function playSelectionHaptic(): void {
  Haptics.selectionAsync().catch(() => undefined);
}

/** Firmer tap for primary actions such as play, follow and save. */
export function playImpactHaptic(): void {
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
}
