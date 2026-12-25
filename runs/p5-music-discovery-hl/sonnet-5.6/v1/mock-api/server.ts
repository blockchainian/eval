import http from 'node:http';
import {
  createInitialStoreState,
  type ArtistRecord,
  type MockStoreState,
  type SearchCatalogItem,
  type SearchFilterKey,
} from './fixture.ts';

const DEFAULT_PORT = 4020;

const VALID_SEARCH_FILTERS = new Set<SearchFilterKey>([
  'all',
  'songs',
  'artists',
  'albums',
  'playlists',
  'profiles',
]);

function sendJson(
  res: http.ServerResponse,
  statusCode: number,
  payload: unknown,
): void {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

async function readJsonBody(
  req: http.IncomingMessage,
): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }

  if (chunks.length === 0) {
    return {};
  }

  const raw = Buffer.concat(chunks).toString('utf-8').trim();
  if (!raw) {
    return {};
  }

  const parsed: unknown = JSON.parse(raw);
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new Error('Request body must be a JSON object.');
  }

  return parsed as Record<string, unknown>;
}

function includesNormalized(haystack: string, needle: string): boolean {
  return haystack.toLowerCase().includes(needle);
}

function collectValidSaveableIds(state: MockStoreState): Set<string> {
  const ids = new Set<string>();

  for (const item of state.primarySearchResults) {
    ids.add(item.id);
  }
  for (const item of state.extraSongs) {
    ids.add(item.id);
  }
  for (const item of state.profiles) {
    ids.add(item.id);
  }
  for (const group of Object.values(state.featuringByArtist)) {
    for (const item of group.items) {
      ids.add(item.id);
    }
  }
  for (const artist of Object.values(state.artists)) {
    for (const track of artist.popularTracks) {
      ids.add(track.id);
    }
    for (const event of artist.events) {
      ids.add(event.id);
    }
  }

  return ids;
}

function collectValidTrackIds(state: MockStoreState): Set<string> {
  const ids = new Set<string>();

  for (const artist of Object.values(state.artists)) {
    for (const track of artist.popularTracks) {
      ids.add(track.id);
    }
  }
  for (const item of state.primarySearchResults) {
    if (item.type === 'song') {
      ids.add(item.id);
    }
  }
  for (const item of state.extraSongs) {
    ids.add(item.id);
  }

  return ids;
}

function formatSearchItem(
  item: SearchCatalogItem,
  savedItemIds: Set<string>,
) {
  return {
    id: item.id,
    type: item.type,
    title: item.title,
    subtitle: item.subtitle,
    artistSlug: item.artistSlug,
    imageKey: item.imageKey,
    isSaved: savedItemIds.has(item.id),
    hasOverflowMenu: item.hasOverflowMenu,
  };
}

function buildTopArtistSummary(artist: ArtistRecord) {
  return {
    id: artist.id,
    slug: artist.slug,
    name: artist.name,
    subtitle: artist.subtitle,
    verified: artist.verified,
    imageKey: artist.avatarImageKey,
    isFollowing: artist.isFollowing,
  };
}

function buildSearchPayload(
  state: MockStoreState,
  rawQuery: string,
  activeFilter: SearchFilterKey,
) {
  const query = rawQuery.trim();
  const normalized = query.toLowerCase();

  if (!normalized) {
    return {
      query: '',
      activeFilter,
      filters: state.searchFilters,
      topArtist: null,
      upcomingEvent: null,
      featuring: null,
      results: [],
    };
  }

  const artist = state.artists.laufey;
  const artistMatched =
    includesNormalized(artist.name, normalized) ||
    includesNormalized(artist.slug, normalized);

  const primaryEvent = artist.events[0];
  const eventMatched =
    primaryEvent !== undefined &&
    (includesNormalized(primaryEvent.title, normalized) ||
      includesNormalized(primaryEvent.venue, normalized) ||
      includesNormalized(primaryEvent.subtitle, normalized));

  const featuringGroup = state.featuringByArtist[artist.slug];
  const matchingFeaturingItems = featuringGroup
    ? featuringGroup.items.filter(
        (item) =>
          artistMatched ||
          includesNormalized(item.title, normalized) ||
          includesNormalized(item.subtitle, normalized) ||
          includesNormalized(item.artistSlug, normalized),
      )
    : [];

  const allSongs = [
    ...state.primarySearchResults.filter((item) => item.type === 'song'),
    ...state.extraSongs,
  ];

  const allAlbums = state.primarySearchResults.filter(
    (item) => item.type === 'album',
  );

  const featuringAsPlaylists: SearchCatalogItem[] = featuringGroup
    ? featuringGroup.items.map((item) => ({
        id: item.id,
        type: 'playlist',
        title: item.title,
        subtitle: item.subtitle,
        artistSlug: item.artistSlug,
        imageKey: item.imageKey,
        hasOverflowMenu: false,
      }))
    : [];

  const allPlaylists: SearchCatalogItem[] = [
    ...state.primarySearchResults.filter((item) => item.type === 'playlist'),
    ...featuringAsPlaylists,
  ];

  const matchesCatalogItem = (item: SearchCatalogItem): boolean =>
    includesNormalized(item.title, normalized) ||
    includesNormalized(item.subtitle, normalized) ||
    includesNormalized(item.artistSlug, normalized);

  if (activeFilter === 'songs') {
    return {
      query,
      activeFilter,
      filters: state.searchFilters,
      topArtist: null,
      upcomingEvent: null,
      featuring: null,
      results: allSongs
        .filter(matchesCatalogItem)
        .map((item) => formatSearchItem(item, state.savedItemIds)),
    };
  }

  if (activeFilter === 'artists') {
    return {
      query,
      activeFilter,
      filters: state.searchFilters,
      topArtist: artistMatched ? buildTopArtistSummary(artist) : null,
      upcomingEvent: null,
      featuring: null,
      results: [],
    };
  }

  if (activeFilter === 'albums') {
    return {
      query,
      activeFilter,
      filters: state.searchFilters,
      topArtist: null,
      upcomingEvent: null,
      featuring: null,
      results: allAlbums
        .filter(matchesCatalogItem)
        .map((item) => formatSearchItem(item, state.savedItemIds)),
    };
  }

  if (activeFilter === 'playlists') {
    return {
      query,
      activeFilter,
      filters: state.searchFilters,
      topArtist: null,
      upcomingEvent: null,
      featuring: null,
      results: allPlaylists
        .filter(matchesCatalogItem)
        .map((item) => formatSearchItem(item, state.savedItemIds)),
    };
  }

  if (activeFilter === 'profiles') {
    return {
      query,
      activeFilter,
      filters: state.searchFilters,
      topArtist: null,
      upcomingEvent: null,
      featuring: null,
      results: state.profiles
        .filter(matchesCatalogItem)
        .map((item) => formatSearchItem(item, state.savedItemIds)),
    };
  }

  const upcomingEvent =
    eventMatched && primaryEvent
      ? {
          id: primaryEvent.id,
          monthShort: primaryEvent.monthShort,
          dayOfMonth: primaryEvent.dayOfMonth,
          title: primaryEvent.title,
          subtitle: primaryEvent.subtitle,
          venue: primaryEvent.venue,
          isSaved: state.savedItemIds.has(primaryEvent.id),
        }
      : null;

  const featuring =
    featuringGroup && matchingFeaturingItems.length > 0
      ? {
          heading: featuringGroup.heading,
          items: artistMatched ? featuringGroup.items : matchingFeaturingItems,
        }
      : null;

  const results = artistMatched
    ? state.primarySearchResults.map((item) =>
        formatSearchItem(item, state.savedItemIds),
      )
    : [
        ...state.primarySearchResults,
        ...state.extraSongs,
        ...state.profiles,
      ]
        .filter(matchesCatalogItem)
        .map((item) => formatSearchItem(item, state.savedItemIds));

  return {
    query,
    activeFilter,
    filters: state.searchFilters,
    topArtist: artistMatched ? buildTopArtistSummary(artist) : null,
    upcomingEvent,
    featuring,
    results,
  };
}

function buildArtistProfilePayload(state: MockStoreState, artist: ArtistRecord) {
  return {
    id: artist.id,
    slug: artist.slug,
    name: artist.name,
    verified: artist.verified,
    monthlyListenersCount: artist.monthlyListenersCount,
    monthlyListenersLabel: artist.monthlyListenersLabel,
    heroImageKey: artist.heroImageKey,
    avatarImageKey: artist.avatarImageKey,
    clipPreviewImageKey: artist.clipPreviewImageKey,
    isFollowing: artist.isFollowing,
    tabs: artist.tabs,
    popularTracks: artist.popularTracks.map((track) => ({
      ...track,
      isSaved: state.savedItemIds.has(track.id),
    })),
    clips: artist.clips,
    events: artist.events.map((event) => ({
      ...event,
      isSaved: state.savedItemIds.has(event.id),
    })),
    merch: artist.merch,
    playback: { ...state.playback },
  };
}

function shouldRecordTelemetry(pathname: string): boolean {
  return (
    pathname !== '/api/health' &&
    pathname !== '/api/telemetry' &&
    pathname !== '/api/reset'
  );
}

export function createMockApiServer() {
  let state: MockStoreState = createInitialStoreState();

  const server = http.createServer(async (req, res) => {
    const method = req.method ?? 'GET';
    const url = new URL(req.url ?? '/', 'http://127.0.0.1');
    const pathname = url.pathname;

    if (method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, PATCH, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
      });
      res.end();
      return;
    }

    if (shouldRecordTelemetry(pathname)) {
      state.telemetry.push({
        method,
        path: pathname,
        query: url.search.startsWith('?') ? url.search.slice(1) : '',
        timestamp: new Date().toISOString(),
      });
    }

    try {
      if (method === 'GET' && pathname === '/api/health') {
        sendJson(res, 200, { status: 'ok' });
        return;
      }

      if (method === 'GET' && pathname === '/api/telemetry') {
        sendJson(res, 200, { requests: state.telemetry });
        return;
      }

      if (method === 'POST' && pathname === '/api/reset') {
        state = createInitialStoreState();
        sendJson(res, 200, { ok: true });
        return;
      }

      if (method === 'GET' && pathname === '/api/viewer') {
        sendJson(res, 200, state.viewer);
        return;
      }

      if (method === 'GET' && pathname === '/api/discover') {
        sendJson(res, 200, {
          viewer: state.viewer,
          ...state.discover,
        });
        return;
      }

      if (method === 'GET' && pathname === '/api/search') {
        const rawFilter = url.searchParams.get('filter') ?? 'all';
        const normalizedFilter = rawFilter.trim() || 'all';
        if (!VALID_SEARCH_FILTERS.has(normalizedFilter as SearchFilterKey)) {
          sendJson(res, 400, {
            error: `Invalid filter "${rawFilter}". Must be one of: all, songs, artists, albums, playlists, profiles.`,
          });
          return;
        }

        const rawQuery = url.searchParams.get('q') ?? '';
        sendJson(
          res,
          200,
          buildSearchPayload(state, rawQuery, normalizedFilter as SearchFilterKey),
        );
        return;
      }

      const artistMatch = /^\/api\/artists\/([^/]+)$/.exec(pathname);
      if (method === 'GET' && artistMatch) {
        const slug = decodeURIComponent(artistMatch[1]);
        const artist = state.artists[slug];
        if (!artist) {
          sendJson(res, 404, { error: `Artist not found: ${slug}` });
          return;
        }

        sendJson(res, 200, buildArtistProfilePayload(state, artist));
        return;
      }

      const followMatch = /^\/api\/artists\/([^/]+)\/follow$/.exec(pathname);
      if (method === 'POST' && followMatch) {
        const slug = decodeURIComponent(followMatch[1]);
        const artist = state.artists[slug];
        if (!artist) {
          sendJson(res, 404, { error: `Artist not found: ${slug}` });
          return;
        }

        const body = await readJsonBody(req);
        if (
          body.following !== undefined &&
          typeof body.following !== 'boolean'
        ) {
          sendJson(res, 400, { error: 'following must be a boolean.' });
          return;
        }

        artist.isFollowing =
          typeof body.following === 'boolean'
            ? body.following
            : !artist.isFollowing;

        sendJson(res, 200, {
          artistId: artist.id,
          slug: artist.slug,
          isFollowing: artist.isFollowing,
        });
        return;
      }

      const savedMatch = /^\/api\/library\/saved\/([^/]+)$/.exec(pathname);
      if (method === 'POST' && savedMatch) {
        const itemId = decodeURIComponent(savedMatch[1]);
        const validIds = collectValidSaveableIds(state);
        if (!validIds.has(itemId)) {
          sendJson(res, 404, { error: `Catalog item not found: ${itemId}` });
          return;
        }

        const body = await readJsonBody(req);
        if (body.saved !== undefined && typeof body.saved !== 'boolean') {
          sendJson(res, 400, { error: 'saved must be a boolean.' });
          return;
        }

        const nextSaved =
          typeof body.saved === 'boolean'
            ? body.saved
            : !state.savedItemIds.has(itemId);

        if (nextSaved) {
          state.savedItemIds.add(itemId);
        } else {
          state.savedItemIds.delete(itemId);
        }

        sendJson(res, 200, {
          itemId,
          isSaved: nextSaved,
        });
        return;
      }

      if (method === 'GET' && pathname === '/api/playback/state') {
        sendJson(res, 200, { ...state.playback });
        return;
      }

      if (method === 'POST' && pathname === '/api/playback/state') {
        const body = await readJsonBody(req);
        const validTrackIds = collectValidTrackIds(state);

        if (body.trackId !== undefined) {
          if (body.trackId !== null && typeof body.trackId !== 'string') {
            sendJson(res, 400, {
              error: 'trackId must be a string or null.',
            });
            return;
          }
          if (typeof body.trackId === 'string' && !validTrackIds.has(body.trackId)) {
            sendJson(res, 400, {
              error: `Unknown trackId: ${body.trackId}`,
            });
            return;
          }
        }

        if (
          body.isPlaying !== undefined &&
          typeof body.isPlaying !== 'boolean'
        ) {
          sendJson(res, 400, { error: 'isPlaying must be a boolean.' });
          return;
        }

        if (
          body.shuffleEnabled !== undefined &&
          typeof body.shuffleEnabled !== 'boolean'
        ) {
          sendJson(res, 400, { error: 'shuffleEnabled must be a boolean.' });
          return;
        }

        if (body.trackId !== undefined) {
          state.playback.activeTrackId = body.trackId as string | null;
        }
        if (body.isPlaying !== undefined) {
          state.playback.isPlaying = body.isPlaying;
        }
        if (body.shuffleEnabled !== undefined) {
          state.playback.shuffleEnabled = body.shuffleEnabled;
        }

        sendJson(res, 200, { ...state.playback });
        return;
      }

      sendJson(res, 404, { error: `Not found: ${method} ${pathname}` });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unexpected server error';
      sendJson(res, 400, { error: message });
    }
  });

  return server;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const port = Number(process.env.MOCK_API_PORT ?? DEFAULT_PORT);
  const host = process.env.MOCK_API_HOST ?? '127.0.0.1';
  const server = createMockApiServer();
  server.listen(port, host, () => {
    console.log(`Mock API server listening at http://${host}:${port}`);
  });
}
