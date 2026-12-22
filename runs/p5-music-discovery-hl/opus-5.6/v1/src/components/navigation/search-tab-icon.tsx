import { StyleSheet, View, type ColorValue } from 'react-native';
import { SymbolView } from 'expo-symbols';

export interface SearchTabIconProps {
  color: ColorValue;
  isActive: boolean;
}

/** Magnifying glass whose lens fills in while the Search tab is active. */
export function SearchTabIcon({ color, isActive }: SearchTabIconProps) {
  return (
    <View>
      <SymbolView
        name="magnifyingglass"
        size={25}
        weight={isActive ? 'semibold' : 'regular'}
        tintColor={color}
      />
      {isActive ? (
        <View style={[styles.lensFill, { backgroundColor: color }]} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  lensFill: {
    position: 'absolute',
    top: 6,
    left: 6,
    width: 9,
    height: 9,
    borderRadius: 5,
  },
});
