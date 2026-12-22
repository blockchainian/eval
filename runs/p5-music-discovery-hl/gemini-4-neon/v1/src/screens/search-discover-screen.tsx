import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PressableScale } from '@/components/ui/pressable-scale';
import { useDiscoverQuery } from '@/lib/api/queries';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors } from '@/theme';

export function SearchDiscoverScreen() {
  const insets = useSafeAreaInsets();
  const { width: screenWidth } = useWindowDimensions();
  const { data, isLoading, error, refetch } = useDiscoverQuery();

  const tileWidth = (screenWidth - 32 - 14) / 2;

  function openSearchResults(query?: string) {
    if (query) {
      router.push({
        pathname: '/search/results',
        params: { q: query },
      });

      return;
    }

    router.push('/search/results');
  }

  function showCameraAlert() {
    Alert.alert(
      'Scan Spotify Code',
      'Camera scanning is available on a physical device.',
      [{ text: 'OK' }],
    );
  }

  function retryLoad() {
    void refetch();
  }

  if (isLoading) {
    return (
      <View
        style={[
          styles.stateContainer,
          { paddingTop: insets.top, paddingBottom: insets.bottom + 82 },
        ]}
      >
        <ActivityIndicator size="large" color={colors.accent} />
      </View>
    );
  }

  if (error || !data) {
    return (
      <View
        style={[
          styles.stateContainer,
          { paddingTop: insets.top, paddingBottom: insets.bottom + 82 },
        ]}
      >
        <Text style={styles.errorTitle}>Couldn&apos;t load Search</Text>
        <Text style={styles.errorMessage}>
          Check your connection and try again.
        </Text>
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel="Retry"
          onPress={retryLoad}
          style={styles.retryButton}
        >
          <Text style={styles.retryButtonText}>Retry</Text>
        </PressableScale>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <ScrollView
        contentInsetAdjustmentBehavior="never"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: insets.top + 16,
            paddingBottom: insets.bottom + 110,
          },
        ]}
      >
        <View style={styles.headerRow}>
          <View
            accessible
            accessibilityLabel={data.viewer.displayName}
            style={[
              styles.avatarCircle,
              { backgroundColor: data.viewer.avatarBgColor },
            ]}
          >
            <Text style={styles.avatarInitial} maxFontSizeMultiplier={1.2}>
              {data.viewer.initial}
            </Text>
          </View>

          <Text style={styles.headerTitle} accessibilityRole="header">
            Search
          </Text>

          <PressableScale
            accessibilityRole="button"
            accessibilityLabel="Scan with camera"
            hitSlop={10}
            onPress={showCameraAlert}
            style={styles.cameraButton}
          >
            <SymbolView
              name="camera"
              size={28}
              tintColor={colors.textPrimary}
              fallback={<Text style={styles.cameraFallback}>CAM</Text>}
            />
          </PressableScale>
        </View>

        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={data.searchPlaceholder}
          onPress={() => {
            openSearchResults();
          }}
          style={styles.searchBar}
        >
          <SymbolView
            name="magnifyingglass"
            size={24}
            tintColor={colors.textDark}
            weight="medium"
            fallback={<Text style={styles.searchIconFallback}>Q</Text>}
          />
          <Text style={styles.searchPlaceholder} numberOfLines={1}>
            {data.searchPlaceholder}
          </Text>
        </PressableScale>

        <Text style={styles.sectionHeading} accessibilityRole="header">
          Start browsing
        </Text>
        <View style={styles.tileGrid}>
          {data.startBrowsing.map((tile) => (
            <PressableScale
              key={tile.id}
              accessibilityRole="button"
              accessibilityLabel={tile.title}
              onPress={() => {
                openSearchResults(tile.query);
              }}
              style={[
                styles.startTile,
                {
                  width: tileWidth,
                  backgroundColor: tile.backgroundColor,
                },
              ]}
            >
              <Text style={styles.startTileTitle} numberOfLines={2}>
                {tile.title}
              </Text>
              <Image
                source={IMAGE_ASSETS[tile.imageKey]}
                style={styles.startTileArtwork}
                contentFit="cover"
              />
            </PressableScale>
          ))}
        </View>

        <Text style={styles.discoverHeading} accessibilityRole="header">
          Discover something new
        </Text>
        <View style={styles.discoverRow}>
          {data.discoverSomethingNew.map((card) => (
            <PressableScale
              key={card.id}
              accessibilityRole="button"
              accessibilityLabel={card.title}
              onPress={() => {
                openSearchResults(card.query);
              }}
              style={styles.discoverCard}
            >
              <Image
                source={IMAGE_ASSETS[card.imageKey]}
                style={StyleSheet.absoluteFill}
                contentFit="cover"
              />
              <Text style={styles.discoverCardTitle} numberOfLines={2}>
                {card.title}
              </Text>
            </PressableScale>
          ))}
        </View>

        <Text style={styles.browseAllHeading} accessibilityRole="header">
          Browse all
        </Text>
        <View style={styles.tileGrid}>
          {data.browseAll.map((tile) => (
            <PressableScale
              key={tile.id}
              accessibilityRole="button"
              accessibilityLabel={tile.title}
              onPress={() => {
                openSearchResults(tile.query);
              }}
              style={[
                styles.browseAllTile,
                {
                  width: tileWidth,
                  backgroundColor: tile.backgroundColor,
                },
              ]}
            >
              <Text style={styles.browseAllTileTitle} numberOfLines={2}>
                {tile.title}
              </Text>
              <Image
                source={IMAGE_ASSETS[tile.imageKey]}
                style={styles.browseAllTileArtwork}
                contentFit="cover"
              />
            </PressableScale>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    paddingHorizontal: 16,
  },
  stateContainer: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    gap: 10,
  },
  errorTitle: {
    color: colors.textPrimary,
    fontSize: 18,
    fontWeight: '700',
    textAlign: 'center',
  },
  errorMessage: {
    color: colors.textSecondary,
    fontSize: 14,
    textAlign: 'center',
  },
  retryButton: {
    marginTop: 8,
    minHeight: 44,
    minWidth: 112,
    paddingHorizontal: 24,
    borderRadius: 22,
    borderCurve: 'continuous',
    backgroundColor: colors.textPrimary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryButtonText: {
    color: colors.black,
    fontSize: 14,
    fontWeight: '700',
  },
  headerRow: {
    height: 32,
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.black,
  },
  headerTitle: {
    marginLeft: 9,
    color: colors.textPrimary,
    fontSize: 24,
    fontWeight: '700',
    letterSpacing: -0.4,
  },
  cameraButton: {
    marginLeft: 'auto',
    marginRight: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cameraFallback: {
    color: colors.textPrimary,
    fontSize: 12,
    fontWeight: '700',
  },
  searchBar: {
    marginTop: 20,
    height: 48,
    backgroundColor: colors.white,
    borderRadius: 6,
    borderCurve: 'continuous',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    gap: 10,
  },
  searchIconFallback: {
    color: colors.textDark,
    fontSize: 16,
    fontWeight: '600',
  },
  searchPlaceholder: {
    flex: 1,
    color: colors.textDark,
    fontSize: 16,
    fontWeight: '500',
  },
  sectionHeading: {
    marginTop: 17,
    color: colors.textPrimary,
    fontSize: 18,
    fontWeight: '700',
  },
  discoverHeading: {
    marginTop: 16,
    color: colors.textPrimary,
    fontSize: 18,
    fontWeight: '700',
  },
  browseAllHeading: {
    marginTop: 19,
    color: colors.textPrimary,
    fontSize: 18,
    fontWeight: '700',
  },
  tileGrid: {
    marginTop: 16,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
  },
  startTile: {
    height: 66,
    borderRadius: 5,
    borderCurve: 'continuous',
    overflow: 'hidden',
    paddingTop: 10,
    paddingLeft: 10,
  },
  startTileTitle: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '700',
    maxWidth: '68%',
  },
  startTileArtwork: {
    width: 52,
    height: 52,
    borderRadius: 4,
    position: 'absolute',
    right: -4,
    bottom: -2,
    transform: [{ rotate: '25deg' }],
  },
  discoverRow: {
    marginTop: 21,
    flexDirection: 'row',
    gap: 15,
  },
  discoverCard: {
    flex: 1,
    height: 192,
    borderRadius: 10,
    borderCurve: 'continuous',
    overflow: 'hidden',
    backgroundColor: colors.surface,
  },
  discoverCardTitle: {
    position: 'absolute',
    left: 10,
    right: 8,
    bottom: 12,
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '700',
  },
  browseAllTile: {
    height: 100,
    borderRadius: 5,
    borderCurve: 'continuous',
    overflow: 'hidden',
    paddingTop: 10,
    paddingLeft: 10,
  },
  browseAllTileTitle: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '700',
    maxWidth: '66%',
  },
  browseAllTileArtwork: {
    width: 62,
    height: 62,
    borderRadius: 4,
    position: 'absolute',
    right: -6,
    bottom: 2,
    transform: [{ rotate: '25deg' }],
  },
});
