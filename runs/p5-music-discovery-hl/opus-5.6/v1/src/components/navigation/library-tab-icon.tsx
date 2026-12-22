import { StyleSheet, View, type ColorValue } from 'react-native';

export interface LibraryTabIconProps {
  color: ColorValue;
}

/** Two book spines beside an open cover; SF Symbols has no equivalent. */
export function LibraryTabIcon({ color }: LibraryTabIconProps) {
  return (
    <View style={styles.icon}>
      <View style={[styles.spine, { backgroundColor: color }]} />
      <View style={[styles.spine, { backgroundColor: color }]} />
      <View style={styles.cover}>
        <View style={[styles.coverTop, { backgroundColor: color }]} />
        <View style={[styles.coverSides, { borderColor: color }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  icon: {
    height: 21,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 4,
  },
  spine: {
    width: 2,
    height: 21,
    borderRadius: 1,
  },
  cover: {
    width: 9,
    height: 21,
    justifyContent: 'flex-end',
  },
  coverTop: {
    position: 'absolute',
    top: 2,
    left: 0,
    width: 9,
    height: 2,
    borderRadius: 1,
    transform: [{ skewY: '28deg' }],
  },
  coverSides: {
    height: 17,
    borderWidth: 2,
    borderTopWidth: 0,
    borderBottomLeftRadius: 1,
    borderBottomRightRadius: 1,
  },
});
