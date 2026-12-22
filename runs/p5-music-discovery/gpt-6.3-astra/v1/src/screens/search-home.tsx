import { useQuery } from '@tanstack/react-query';
import { selectionAsync } from 'expo-haptics';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { ActivityIndicator, Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fetchDiscover } from '@/lib/api/client';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors } from '@/theme';
import type { BrowseCategoryTile, DiscoverCard, DiscoverPayload } from '@/types/music';

function openResults(query = '') {
  void selectionAsync();
  router.push({ pathname: '/search/results', params: { q: query } });
}

function showCamera() {
  void selectionAsync();
  Alert.alert('Camera', 'Scanning is unavailable in this preview.');
}

function SearchCard({ item, tall = false }: { item: DiscoverCard | BrowseCategoryTile; tall?: boolean }) {
  const category = 'backgroundColor' in item;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={item.title}
      onPress={() => openResults(item.query)}
      style={({ pressed }) => [
        styles.card,
        category ? { backgroundColor: item.backgroundColor } : styles.discovery,
        tall && styles.tall,
        pressed && styles.pressed,
      ]}
    >
      {tall && (
        <LinearGradient colors={['transparent', '#00000055']} style={StyleSheet.absoluteFill} />
      )}
      <Image
        source={IMAGE_ASSETS[item.imageKey]}
        style={category ? styles.cover : StyleSheet.absoluteFill}
      />
      {!category && (
        <LinearGradient
          colors={['transparent', '#000000CC']}
          locations={[0.45, 1]}
          style={StyleSheet.absoluteFill}
        />
      )}
      <Text style={[styles.cardTitle, !category && styles.discoveryTitle]}>{item.title}</Text>
    </Pressable>
  );
}

function DiscoveryHeader({ data }: { data: DiscoverPayload }) {
  const { viewer } = data;

  return (
    <>
      <View style={styles.header}>
        <View style={[styles.avatar, { backgroundColor: viewer.avatarBgColor }]}>
          <Text accessibilityLabel={viewer.displayName} maxFontSizeMultiplier={1.5} style={styles.initial}>
            {viewer.initial}
          </Text>
        </View>
        <Text accessibilityRole="header" style={styles.title}>Search</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Camera"
          onPress={showCamera}
          style={({ pressed }) => [styles.camera, pressed && styles.pressed]}
        >
          <SymbolView name="camera" size={24} tintColor={colors.textPrimary} />
        </Pressable>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={data.searchPlaceholder}
        onPress={() => openResults()}
        style={({ pressed }) => [styles.search, pressed && styles.pressed]}
      >
        <SymbolView name="magnifyingglass" size={24} weight="semibold" tintColor="black" />
        <Text style={styles.placeholder}>{data.searchPlaceholder}</Text>
      </Pressable>
      <Text accessibilityRole="header" style={styles.section}>Start browsing</Text>
      <View style={styles.grid}>
        {data.startBrowsing.map(item => <SearchCard key={item.id} item={item} />)}
      </View>
      <Text accessibilityRole="header" style={styles.section}>Discover something new</Text>
      <View style={styles.carousel}>
        {data.discoverSomethingNew.map(item => <SearchCard key={item.id} item={item} />)}
      </View>
      <Text accessibilityRole="header" style={styles.section}>Browse all</Text>
    </>
  );
}

export default function SearchHome() {
  const insets = useSafeAreaInsets();
  const { data, isError, refetch } = useQuery({ queryKey: ['discover'], queryFn: fetchDiscover });

  if (!data) {
    return (
      <View style={styles.status}>
        {isError ? (
          <Pressable accessibilityRole="button" onPress={() => void refetch()} style={styles.search}>
            <Text style={styles.initial}>Couldn’t load Search. Try again</Text>
          </Pressable>
        ) : <ActivityIndicator accessibilityLabel="Loading Search" color={colors.accent} />}
      </View>
    );
  }

  return (
    <FlatList
      style={styles.list}
      contentContainerStyle={{ paddingHorizontal: 16, paddingTop: insets.top, paddingBottom: insets.bottom + 65 }}
      scrollIndicatorInsets={{ top: insets.top, bottom: insets.bottom + 65 }}
      data={data.browseAll}
      numColumns={2}
      columnWrapperStyle={styles.row}
      ListHeaderComponent={<DiscoveryHeader data={data} />}
      renderItem={({ item }) => <SearchCard item={item} tall />}
    />
  );
}

const styles = StyleSheet.create({
  list: { flex: 1, backgroundColor: colors.background },
  status: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 4, marginBottom: 14 },
  avatar: {
    width: 33, height: 33, borderRadius: 17, borderCurve: 'continuous',
    alignItems: 'center', justifyContent: 'center',
  },
  initial: { fontWeight: '700', fontSize: 16, color: 'black' },
  title: { flex: 1, fontSize: 24, fontWeight: '800', letterSpacing: -0.6, color: colors.textPrimary },
  camera: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: -8 },
  search: {
    minHeight: 48, paddingHorizontal: 12, paddingVertical: 8, gap: 10,
    flexDirection: 'row', alignItems: 'center', backgroundColor: 'white',
    borderRadius: 6, borderCurve: 'continuous',
  },
  placeholder: { flex: 1, fontSize: 16, fontWeight: '700', color: 'black' },
  section: {
    fontSize: 20, fontWeight: '800', color: colors.textPrimary,
    letterSpacing: -0.4, marginTop: 24, marginBottom: 14,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 15, rowGap: 14 },
  row: { gap: 15, marginBottom: 15 },
  carousel: { flexDirection: 'row', gap: 16 },
  card: {
    flexGrow: 1, flexBasis: '45%', minHeight: 66, borderRadius: 6,
    borderCurve: 'continuous', overflow: 'hidden', padding: 10,
  },
  tall: { minHeight: 107 },
  cover: {
    position: 'absolute', bottom: -10, right: -9, width: 64, height: 64,
    transform: [{ rotate: '25deg' }], borderRadius: 4, borderCurve: 'continuous',
    boxShadow: '0 2px 7px #00000066',
  },
  cardTitle: { color: colors.textPrimary, fontWeight: '800', fontSize: 16, marginRight: 46 },
  discovery: {
    flexBasis: 0, aspectRatio: 110 / 191, borderRadius: 10, padding: 8, justifyContent: 'flex-end',
  },
  discoveryTitle: { fontSize: 14, marginRight: 0, letterSpacing: -0.3 },
  pressed: { opacity: 0.7 },
});
