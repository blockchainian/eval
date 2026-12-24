import { ScrollView } from 'react-native';
import { router } from 'expo-router';
import { BrowseGrid } from '@/features/discover/browse-grid';
import { DiscoverCardList } from '@/features/discover/discover-card-list';
import { DiscoverHeader } from '@/features/discover/discover-header';
import { SearchBarButton } from '@/features/discover/search-bar-button';
import { SectionHeading } from '@/features/discover/section-heading';
import { useTabBarInset } from '@/hooks/use-tab-bar-inset';
import { spacing } from '@/theme';
import type { DiscoverPayload } from '@/types/music';

function openSearchResults(query: string) {
  router.push({ pathname: '/search/results', params: { q: query } });
}

export function DiscoverFeed({ discover }: { discover: DiscoverPayload }) {
  const tabBarInset = useTabBarInset();

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: tabBarInset + spacing.lg }}>
      <DiscoverHeader viewer={discover.viewer} />
      <SearchBarButton
        placeholder={discover.searchPlaceholder}
        onPress={() => router.push('/search/results')}
      />

      <SectionHeading title="Start browsing" />
      <BrowseGrid
        tiles={discover.startBrowsing}
        tileSize="compact"
        onSelectQuery={openSearchResults}
      />

      <SectionHeading title="Discover something new" />
      <DiscoverCardList cards={discover.discoverSomethingNew} onSelectQuery={openSearchResults} />

      <SectionHeading title="Browse all" />
      <BrowseGrid
        tiles={discover.browseAll}
        tileSize="regular"
        onSelectQuery={openSearchResults}
      />
    </ScrollView>
  );
}
