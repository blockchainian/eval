import { StyleSheet, View, type ColorValue } from 'react-native';
import { SymbolView } from 'expo-symbols';

export interface TabIconProps {
  color: ColorValue;
  focused: boolean;
}

export function HomeTabIcon({ color, focused }: TabIconProps) {
  return <SymbolView name={focused ? 'house.fill' : 'house'} tintColor={color} size={24} />;
}

export function SearchTabIcon({ color, focused }: TabIconProps) {
  return (
    <View style={styles.frame}>
      <View style={[styles.lens, { borderColor: color }]}>
        {focused && <View style={[styles.lensDot, { backgroundColor: color }]} />}
      </View>
      <View style={[styles.handle, { backgroundColor: color }]} />
    </View>
  );
}

export function LibraryTabIcon({ color }: TabIconProps) {
  return (
    <View style={styles.frame}>
      <View style={[styles.book, { left: 2, backgroundColor: color }]} />
      <View style={[styles.book, { left: 8, backgroundColor: color }]} />
      <View style={[styles.slantedBook, { borderColor: color }]} />
    </View>
  );
}

export function CreateTabIcon({ color }: TabIconProps) {
  return <SymbolView name="plus" tintColor={color} size={24} />;
}

const styles = StyleSheet.create({
  frame: {
    width: 24,
    height: 24,
  },
  lens: {
    position: 'absolute',
    top: 1,
    left: 1,
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lensDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  handle: {
    position: 'absolute',
    left: 14,
    top: 18,
    width: 9,
    height: 2.5,
    transform: [{ rotate: '45deg' }],
  },
  book: {
    position: 'absolute',
    top: 2,
    width: 2.5,
    height: 20,
  },
  slantedBook: {
    position: 'absolute',
    top: 2,
    left: 14,
    width: 8,
    height: 20,
    borderWidth: 2.2,
    borderTopRightRadius: 3,
  },
});
