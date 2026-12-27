import { SymbolView } from 'expo-symbols';
import { StyleSheet, View, type ColorValue } from 'react-native';

export interface TabBarIconProps {
  color: ColorValue;
  isFocused: boolean;
}

export function HomeTabIcon({ color, isFocused }: TabBarIconProps) {
  return (
    <SymbolView
      name={isFocused ? 'house.fill' : 'house'}
      tintColor={color}
      size={24}
      weight="medium"
    />
  );
}

/** Magnifier whose lens is filled with a dot while the tab is active. */
export function SearchTabIcon({ color, isFocused }: TabBarIconProps) {
  return (
    <View style={styles.frame}>
      <View style={[styles.lens, { borderColor: color }]}>
        {isFocused ? (
          <View style={[styles.lensDot, { backgroundColor: color }]} />
        ) : null}
      </View>
      <View style={[styles.lensHandle, { backgroundColor: color }]} />
    </View>
  );
}

/** Two upright spines and one outlined book with a slanted top. */
export function LibraryTabIcon({ color }: TabBarIconProps) {
  const lineColor = { backgroundColor: color };

  return (
    <View style={styles.frame}>
      <View style={[styles.spine, lineColor, { left: 2 }]} />
      <View style={[styles.spine, lineColor, { left: 9 }]} />
      <View style={[styles.spine, lineColor, { left: 14 }]} />
      <View style={[styles.bookRightEdge, lineColor]} />
      <View style={[styles.bookTopEdge, lineColor]} />
      <View style={[styles.bookBottomEdge, lineColor]} />
    </View>
  );
}

export function CreateTabIcon({ color }: TabBarIconProps) {
  return <SymbolView name="plus" tintColor={color} size={23} />;
}

const styles = StyleSheet.create({
  frame: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lens: {
    position: 'absolute',
    left: 2,
    top: 2,
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lensDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  lensHandle: {
    position: 'absolute',
    left: 18,
    top: 16,
    width: 2.5,
    height: 8,
    borderRadius: 1.25,
    transform: [{ rotate: '-45deg' }],
  },
  spine: {
    position: 'absolute',
    top: 2,
    width: 2,
    height: 20,
    borderRadius: 1,
  },
  bookRightEdge: {
    position: 'absolute',
    left: 20,
    top: 6,
    width: 2,
    height: 16,
    borderRadius: 1,
  },
  bookTopEdge: {
    position: 'absolute',
    left: 14,
    top: 3,
    width: 8,
    height: 2,
    transform: [{ rotate: '32deg' }],
  },
  bookBottomEdge: {
    position: 'absolute',
    left: 14,
    top: 20,
    width: 8,
    height: 2,
  },
});
