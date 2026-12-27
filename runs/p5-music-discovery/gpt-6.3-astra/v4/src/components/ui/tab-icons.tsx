import { StyleSheet, View, type ColorValue } from 'react-native';

type TabIconProps = { color: ColorValue; focused: boolean };

export function SearchIcon({ color, focused }: TabIconProps) {
  return (
    <View style={styles.icon}>
      <View style={[styles.lens, { borderColor: color }]}>
        {focused && <View style={[styles.center, { backgroundColor: color }]} />}
      </View>
      <View style={[styles.handle, { backgroundColor: color }]} />
    </View>
  );
}

export function LibraryIcon({ color, focused }: TabIconProps) {
  return (
    <View style={styles.books}>
      <View style={[styles.spine, { backgroundColor: color }]} />
      <View style={[styles.spine, { backgroundColor: color }]} />
      <View style={[styles.book, { borderColor: color }, focused && { backgroundColor: color }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  icon: { width: 22, height: 22 },
  lens: {
    width: 18, height: 18, borderRadius: 9, borderWidth: 2,
    alignItems: 'center', justifyContent: 'center',
  },
  center: { width: 10, height: 10, borderRadius: 5 },
  handle: {
    position: 'absolute', top: 14, left: 17, width: 2, height: 8,
    borderRadius: 1, transform: [{ rotate: '-45deg' }],
  },
  books: { flexDirection: 'row', gap: 4, height: 20 },
  spine: { width: 2, borderRadius: 1 },
  book: { width: 8, height: 18, marginTop: 2, borderWidth: 2, transform: [{ skewY: '20deg' }] },
});
