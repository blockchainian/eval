import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { Tabs, usePathname } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '@/theme';

type TabBarProps = Parameters<
  NonNullable<ComponentProps<typeof Tabs>['tabBar']>
>[0];

type SymbolName = ComponentProps<typeof SymbolView>['name'];

interface TabIconConfig {
  active: SymbolName;
  inactive: SymbolName;
  fallback: string;
}

const TAB_ICONS: Record<string, TabIconConfig> = {
  home: { active: 'house.fill', inactive: 'house', fallback: 'H' },
  search: {
    active: 'magnifyingglass',
    inactive: 'magnifyingglass',
    fallback: 'S',
  },
  library: {
    active: 'books.vertical.fill',
    inactive: 'books.vertical',
    fallback: 'L',
  },
  create: { active: 'plus', inactive: 'plus', fallback: '+' },
};

export function MusicTabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
}: TabBarProps) {
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const isArtistScreen = pathname.includes('/artist/');

  const fadeTop = isArtistScreen ? 'rgba(17, 17, 17, 0)' : 'rgba(20, 17, 21, 0)';
  const fadeUpper = isArtistScreen
    ? 'rgba(17, 17, 17, 0.78)'
    : 'rgba(20, 17, 21, 0.78)';
  const fadeLower = isArtistScreen
    ? 'rgba(17, 17, 17, 0.96)'
    : 'rgba(20, 17, 21, 0.96)';
  const solidBg = isArtistScreen ? colors.artistBackground : colors.background;

  return (
    <View style={styles.wrapper} pointerEvents="box-none">
      <LinearGradient
        colors={[fadeTop, fadeUpper, fadeLower, solidBg]}
        locations={[0, 0.35, 0.58, 0.78]}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
      <View
        style={[
          styles.bar,
          {
            paddingBottom: Math.max(insets.bottom - 4, 10),
          },
        ]}
      >
        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key];
          const label =
            typeof options.title === 'string' ? options.title : route.name;
          const isFocused = state.index === index;
          const iconConfig = TAB_ICONS[route.name] ?? {
            active: 'circle.fill',
            inactive: 'circle',
            fallback: '•',
          };
          const tint = isFocused ? colors.textPrimary : colors.textSecondary;

          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityLabel={label}
              accessibilityState={{ selected: isFocused }}
              onPress={() => {
                void Haptics.selectionAsync().catch(() => {});
                const event = emitter.emit({
                  type: 'tabPress',
                  target: route.key,
                  canPreventDefault: true,
                });

                if (!isFocused && !event.defaultPrevented) {
                  navigateToTab(route.key);
                }
              }}
              style={styles.tabItem}
            >
              <View style={styles.iconSlot}>
                <SymbolView
                  name={isFocused ? iconConfig.active : iconConfig.inactive}
                  tintColor={tint}
                  size={25}
                  weight={
                    isFocused && route.name === 'search' ? 'heavy' : 'regular'
                  }
                  fallback={
                    <Text style={[styles.fallbackIcon, { color: tint }]}>
                      {iconConfig.fallback}
                    </Text>
                  }
                />
              </View>
              <Text
                style={[styles.label, { color: tint }]}
                numberOfLines={1}
                maxFontSizeMultiplier={1.2}
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingTop: 62,
  },
  bar: {
    flexDirection: 'row',
    paddingTop: 2,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-start',
    minHeight: 48,
    gap: 6,
  },
  iconSlot: {
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontSize: 10.5,
    fontWeight: '500',
    letterSpacing: 0.1,
  },
  fallbackIcon: {
    fontSize: 18,
    fontWeight: '600',
  },
});
