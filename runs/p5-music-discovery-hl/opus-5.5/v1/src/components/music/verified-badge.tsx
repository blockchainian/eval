import { SymbolView } from 'expo-symbols';
import { colors } from '@/theme';

export function VerifiedBadge({ size = 16 }: { size?: number }) {
  return (
    <SymbolView
      name="checkmark.seal.fill"
      type="palette"
      colors={[colors.textPrimary, colors.verifiedBlue]}
      size={size}
      accessibilityLabel="Verified artist"
    />
  );
}
