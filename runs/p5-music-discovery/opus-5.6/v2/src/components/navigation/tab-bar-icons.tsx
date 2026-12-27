import { StyleSheet, View, type ColorValue } from 'react-native';
import { SymbolView } from 'expo-symbols';

const TAB_ICON_SIZE = 22;
const LIBRARY_STROKE_WIDTH = 2.3;

export interface TabIconProps {
  color: ColorValue;
}

export function HomeTabIcon({ color }: TabIconProps) {
  return <SymbolView name="house" size={TAB_ICON_SIZE} tintColor={color} />;
}

export interface SearchTabIconProps extends TabIconProps {
  isFocused: boolean;
}

export function SearchTabIcon({ color, isFocused }: SearchTabIconProps) {
  return (
    <View>
      <SymbolView
        name="magnifyingglass"
        size={TAB_ICON_SIZE}
        tintColor={color}
      />
      {isFocused && (
        <View style={[styles.searchLensDisc, { backgroundColor: color }]} />
      )}
    </View>
  );
}

export function LibraryTabIcon({ color }: TabIconProps) {
  return (
    <View style={styles.library}>
      <View style={[styles.libraryBar, { backgroundColor: color }]} />
      <View style={[styles.libraryBar, { backgroundColor: color }]} />

      <View style={styles.libraryBox}>
        <View style={[styles.libraryBoxSlantedFrame, { borderColor: color }]} />
        <View style={[styles.libraryBoxBase, { backgroundColor: color }]} />
      </View>
    </View>
  );
}

export function CreateTabIcon({ color }: TabIconProps) {
  return (
    <SymbolView
      name="plus"
      size={TAB_ICON_SIZE}
      tintColor={color}
      weight="light"
    />
  );
}

const styles = StyleSheet.create({
  searchLensDisc: {
    position: 'absolute',
    top: 4.6,
    left: 4.6,
    width: 9.4,
    height: 9.4,
    borderRadius: 4.7,
  },
  library: {
    flexDirection: 'row',
    gap: 3.7,
    height: 20,
  },
  libraryBar: {
    width: LIBRARY_STROKE_WIDTH,
    borderRadius: LIBRARY_STROKE_WIDTH / 2,
  },
  libraryBox: {
    width: 8.3,
    borderRadius: 1,
    overflow: 'hidden',
  },
  // Skewing slants the top edge while keeping both sides vertical; the skewed
  // bottom edge falls outside the clipped box and is replaced by a flat base.
  libraryBoxSlantedFrame: {
    position: 'absolute',
    top: 2,
    right: 0,
    left: 0,
    height: 30,
    borderWidth: LIBRARY_STROKE_WIDTH,
    transform: [{ skewY: '26deg' }],
  },
  libraryBoxBase: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    left: 0,
    height: LIBRARY_STROKE_WIDTH,
  },
});
