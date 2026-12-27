import { SymbolView } from 'expo-symbols';
import { StyleSheet, View, type ColorValue } from 'react-native';

export type TabBarIconName = 'home' | 'search' | 'library' | 'create';

export interface TabBarIconProps {
  iconName: TabBarIconName;
  color: ColorValue;
  isFocused: boolean;
}

export function TabBarIcon({ iconName, color, isFocused }: TabBarIconProps) {
  if (iconName === 'library') {
    return (
      <View style={styles.frame}>
        <View style={[styles.libraryBar, { backgroundColor: color }]} />
        <View style={[styles.libraryBar, { backgroundColor: color }]} />
        <View style={[styles.libraryBook, { borderColor: color }]} />
      </View>
    );
  }

  if (iconName === 'search') {
    return (
      <View style={styles.frame}>
        <View
          style={[
            styles.searchLens,
            { borderColor: color, borderWidth: isFocused ? 3 : 2 },
          ]}
        >
          {isFocused ? (
            <View style={[styles.searchLensFill, { backgroundColor: color }]} />
          ) : null}
        </View>
        <View style={[styles.searchHandle, { backgroundColor: color }]} />
      </View>
    );
  }

  if (iconName === 'home') {
    return (
      <View style={styles.frame}>
        <View style={[styles.homeRoof, { borderColor: color }]} />
        <View style={[styles.homeWalls, { borderColor: color }]}>
          <View style={[styles.homeDoor, { borderColor: color }]} />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.frame}>
      <SymbolView name="plus" tintColor={color} size={23} />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    width: 26,
    height: 26,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  libraryBar: {
    width: 2.5,
    height: 21,
    borderRadius: 1,
  },
  libraryBook: {
    width: 9,
    height: 21,
    borderWidth: 2,
    borderRadius: 1,
  },
  searchLens: {
    position: 'absolute',
    top: 2,
    left: 2,
    width: 19,
    height: 19,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchLensFill: {
    width: 9,
    height: 9,
    borderRadius: 5,
  },
  searchHandle: {
    position: 'absolute',
    top: 19,
    left: 17,
    width: 8,
    height: 2.5,
    borderRadius: 1,
    transform: [{ rotate: '45deg' }],
  },
  homeRoof: {
    position: 'absolute',
    top: 5,
    width: 15,
    height: 15,
    borderTopWidth: 2,
    borderLeftWidth: 2,
    transform: [{ rotate: '45deg' }],
  },
  homeWalls: {
    position: 'absolute',
    top: 11,
    width: 20,
    height: 13,
    borderWidth: 2,
    borderTopWidth: 0,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  homeDoor: {
    width: 8,
    height: 8,
    borderWidth: 2,
    borderBottomWidth: 0,
  },
});
