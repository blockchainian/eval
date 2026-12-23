import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { createMockApiServer } from './server.ts';

const server = createMockApiServer();
let sharedBaseUrl = '';

before(async () => {
  const port = Number(process.env.MOCK_API_PORT ?? 0);
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', resolve);
  });
  const address = server.address() as AddressInfo;
  sharedBaseUrl = `http://127.0.0.1:${address.port}`;
});

after(async () => {
  server.closeAllConnections?.();
  await new Promise<void>((resolve, reject) => {
    server.close((err) => {
      if (err) {
        reject(err);
      } else {
        resolve();
      }
    });
  });
});

async function withServer(run: (baseUrl: string) => Promise<void>) {
  const resetRes = await fetch(`${sharedBaseUrl}/api/reset`, { method: 'POST' });
  assert.equal(resetRes.status, 200);
  await run(sharedBaseUrl);
}

describe('p5-music-discovery mock API server', () => {
  describe('health, telemetry, reset, and CORS', () => {
    it('serves health, viewer, CORS headers, and records only non-meta requests in telemetry', async () => {
      await withServer(async (baseUrl) => {
        const preflight = await fetch(`${baseUrl}/api/discover`, {
          method: 'OPTIONS',
        });
        assert.equal(preflight.status, 204);
        assert.equal(preflight.headers.get('access-control-allow-origin'), '*');

        const healthRes = await fetch(`${baseUrl}/api/health`);
        assert.equal(healthRes.status, 200);
        assert.equal(healthRes.headers.get('cache-control'), 'no-store');
        assert.deepEqual(await healthRes.json(), { status: 'ok' });

        const viewerRes = await fetch(`${baseUrl}/api/viewer`);
        assert.equal(viewerRes.status, 200);
        assert.deepEqual(await viewerRes.json(), {
          id: 'viewer_alex',
          displayName: 'Alex',
          initial: 'A',
          avatarBgColor: '#1AE68E',
        });

        await fetch(`${baseUrl}/api/search?q=laufey&filter=songs`);

        const telemetryRes = await fetch(`${baseUrl}/api/telemetry`);
        assert.equal(telemetryRes.status, 200);
        const telemetry = await telemetryRes.json();
        assert.equal(telemetry.requests.length, 2);
        assert.equal(telemetry.requests[0].method, 'GET');
        assert.equal(telemetry.requests[0].path, '/api/viewer');
        assert.equal(telemetry.requests[0].query, '');
        assert.equal(telemetry.requests[1].path, '/api/search');
        assert.equal(telemetry.requests[1].query, 'q=laufey&filter=songs');

        const resetRes = await fetch(`${baseUrl}/api/reset`, { method: 'POST' });
        assert.equal(resetRes.status, 200);
        assert.deepEqual(await resetRes.json(), { ok: true });

        const afterReset = await (await fetch(`${baseUrl}/api/telemetry`)).json();
        assert.deepEqual(afterReset.requests, []);
      });
    });
  });

  describe('discover screen endpoint', () => {
    it('returns viewer, placeholder, start browsing, discover new, and browse all sections', async () => {
      await withServer(async (baseUrl) => {
        const res = await fetch(`${baseUrl}/api/discover`);
        assert.equal(res.status, 200);
        const data = await res.json();

        assert.equal(data.viewer.displayName, 'Alex');
        assert.equal(data.viewer.initial, 'A');
        assert.equal(data.viewer.avatarBgColor, '#1AE68E');
        assert.equal(data.searchPlaceholder, 'What do you want to listen to?');

        assert.deepEqual(
          data.startBrowsing.map((item: { id: string; imageKey: string }) => [
            item.id,
            item.imageKey,
          ]),
          [
            ['cat_music', 'browse-music'],
            ['cat_podcasts', 'browse-podcasts'],
            ['cat_audiobooks', 'browse-audiobooks'],
            ['cat_live_events', 'browse-live-events'],
          ],
        );

        assert.deepEqual(
          data.discoverSomethingNew.map((item: { title: string; query: string }) => [
            item.title,
            item.query,
          ]),
          [
            ['Music for you', 'laufey'],
            ['#avoidant', 'falling behind'],
            ['#sad girl', 'lover girl'],
          ],
        );

        assert.deepEqual(
          data.browseAll.map((item: { title: string; imageKey: string }) => [
            item.title,
            item.imageKey,
          ]),
          [
            ['2025 in Music', 'browse-2025-music'],
            ['2025 in Podcasts', 'browse-2025-podcasts'],
          ],
        );
      });
    });
  });

  describe('search endpoint and filter chips', () => {
    it('returns exact Screen 2 ordering for q=laufey and supports empty, no-match, and invalid filters', async () => {
      await withServer(async (baseUrl) => {
        const emptyRes = await fetch(`${baseUrl}/api/search?q=`);
        assert.equal(emptyRes.status, 200);
        const emptyData = await emptyRes.json();
        assert.equal(emptyData.query, '');
        assert.equal(emptyData.activeFilter, 'all');
        assert.equal(emptyData.filters.length, 5);
        assert.equal(emptyData.topArtist, null);
        assert.equal(emptyData.upcomingEvent, null);
        assert.equal(emptyData.featuring, null);
        assert.deepEqual(emptyData.results, []);

        const laufeyRes = await fetch(`${baseUrl}/api/search?q=laufey`);
        assert.equal(laufeyRes.status, 200);
        const laufeyData = await laufeyRes.json();

        assert.equal(laufeyData.topArtist.id, 'artist_laufey');
        assert.equal(laufeyData.topArtist.verified, true);
        assert.equal(laufeyData.topArtist.isFollowing, false);
        assert.equal(laufeyData.upcomingEvent.id, 'event_laufey_msg_dec12');
        assert.equal(laufeyData.upcomingEvent.monthShort, 'Dec');
        assert.equal(laufeyData.upcomingEvent.dayOfMonth, '12');
        assert.equal(laufeyData.featuring.heading, 'Featuring Laufey');
        assert.equal(laufeyData.featuring.items.length, 3);
        assert.deepEqual(
          laufeyData.results.map((item: { id: string; type: string }) => [
            item.id,
            item.type,
          ]),
          [
            ['track_from_the_start', 'song'],
            ['album_very_laufey_holiday', 'album'],
            ['track_lover_girl', 'song'],
            ['playlist_best_laufey_songs', 'playlist'],
            ['track_santa_baby', 'song'],
          ],
        );

        const noMatchRes = await fetch(`${baseUrl}/api/search?q=zzzz-no-match`);
        assert.equal(noMatchRes.status, 200);
        const noMatch = await noMatchRes.json();
        assert.equal(noMatch.topArtist, null);
        assert.equal(noMatch.upcomingEvent, null);
        assert.equal(noMatch.featuring, null);
        assert.deepEqual(noMatch.results, []);

        const badFilterRes = await fetch(
          `${baseUrl}/api/search?q=laufey&filter=podcasts`,
        );
        assert.equal(badFilterRes.status, 400);
        const badFilter = await badFilterRes.json();
        assert.match(badFilter.error, /Invalid filter/);
      });
    });

    it('filters search results across songs, artists, albums, playlists, and profiles', async () => {
      await withServer(async (baseUrl) => {
        const [songsRes, artistsRes, albumsRes, playlistsRes, profilesRes, songTitleRes] =
          await Promise.all([
            fetch(`${baseUrl}/api/search?q=laufey&filter=songs`),
            fetch(`${baseUrl}/api/search?q=laufey&filter=artists`),
            fetch(`${baseUrl}/api/search?q=laufey&filter=albums`),
            fetch(`${baseUrl}/api/search?q=laufey&filter=playlists`),
            fetch(`${baseUrl}/api/search?q=laufey&filter=profiles`),
            fetch(`${baseUrl}/api/search?q=falling%20behind&filter=songs`),
          ]);

        const songs = await songsRes.json();
        assert.equal(songs.topArtist, null);
        assert.equal(songs.featuring, null);
        assert.deepEqual(
          songs.results.map((r: { id: string }) => r.id),
          [
            'track_from_the_start',
            'track_lover_girl',
            'track_santa_baby',
            'track_winter_wonderland',
            'track_falling_behind',
          ],
        );

        const artists = await artistsRes.json();
        assert.equal(artists.topArtist.slug, 'laufey');
        assert.deepEqual(artists.results, []);

        const albums = await albumsRes.json();
        assert.deepEqual(
          albums.results.map((r: { id: string }) => r.id),
          ['album_very_laufey_holiday'],
        );

        const playlists = await playlistsRes.json();
        assert.deepEqual(
          playlists.results.map((r: { id: string }) => r.id),
          [
            'playlist_best_laufey_songs',
            'pl_this_is_laufey',
            'pl_laufey_radio',
            'pl_pop_rising_2025',
          ],
        );

        const profiles = await profilesRes.json();
        assert.deepEqual(
          profiles.results.map((r: { id: string }) => r.id),
          ['profile_laufey_club'],
        );

        const songTitle = await songTitleRes.json();
        assert.deepEqual(
          songTitle.results.map((r: { id: string }) => r.id),
          ['track_falling_behind'],
        );
      });
    });
  });

  describe('artist profile endpoint', () => {
    it('serves full Laufey artist profile and returns 404 for unknown slugs', async () => {
      await withServer(async (baseUrl) => {
        const res = await fetch(`${baseUrl}/api/artists/laufey`);
        assert.equal(res.status, 200);
        const artist = await res.json();

        assert.equal(artist.id, 'artist_laufey');
        assert.equal(artist.name, 'Laufey');
        assert.equal(artist.verified, true);
        assert.equal(artist.monthlyListenersCount, 36200000);
        assert.equal(artist.monthlyListenersLabel, '36.2M monthly listeners');
        assert.equal(artist.heroImageKey, 'artist-laufey-hero');
        assert.equal(artist.avatarImageKey, 'artist-laufey-avatar');
        assert.equal(artist.clipPreviewImageKey, 'artist-laufey-clip-thumb');
        assert.deepEqual(artist.tabs, ['Music', 'Clips', 'Events', 'Merch']);
        assert.equal(artist.popularTracks.length, 5);
        assert.equal(artist.popularTracks[0].playCountDisplay, '937,554,546');
        assert.equal(artist.popularTracks[2].hasVideo, true);
        assert.equal(artist.clips.length, 2);
        assert.equal(artist.events.length, 2);
        assert.equal(artist.events[0].id, 'event_laufey_msg_dec12');
        assert.equal(artist.merch.length, 2);
        assert.deepEqual(artist.playback, {
          activeTrackId: null,
          isPlaying: false,
          shuffleEnabled: false,
        });

        const unknownRes = await fetch(`${baseUrl}/api/artists/unknown-artist`);
        assert.equal(unknownRes.status, 404);
      });
    });
  });

  describe('cross-screen state mutations', () => {
    it('syncs artist follow state across search and artist endpoints and resets cleanly', async () => {
      await withServer(async (baseUrl) => {
        const toggleRes = await fetch(`${baseUrl}/api/artists/laufey/follow`, {
          method: 'POST',
        });
        assert.equal(toggleRes.status, 200);
        assert.deepEqual(await toggleRes.json(), {
          artistId: 'artist_laufey',
          slug: 'laufey',
          isFollowing: true,
        });

        const [searchAfterFollow, artistAfterFollow] = await Promise.all([
          fetch(`${baseUrl}/api/search?q=laufey`).then((r) => r.json()),
          fetch(`${baseUrl}/api/artists/laufey`).then((r) => r.json()),
        ]);
        assert.equal(searchAfterFollow.topArtist.isFollowing, true);
        assert.equal(artistAfterFollow.isFollowing, true);

        const explicitUnfollow = await fetch(
          `${baseUrl}/api/artists/laufey/follow`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ following: false }),
          },
        );
        assert.equal(explicitUnfollow.status, 200);
        assert.equal((await explicitUnfollow.json()).isFollowing, false);

        const invalidFollow = await fetch(`${baseUrl}/api/artists/laufey/follow`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ following: 'yes' }),
        });
        assert.equal(invalidFollow.status, 400);

        const missingArtist = await fetch(`${baseUrl}/api/artists/nobody/follow`, {
          method: 'POST',
        });
        assert.equal(missingArtist.status, 404);
      });
    });

    it('syncs saved songs and events across search and artist endpoints', async () => {
      await withServer(async (baseUrl) => {
        const saveTrackRes = await fetch(
          `${baseUrl}/api/library/saved/track_from_the_start`,
          { method: 'POST' },
        );
        assert.equal(saveTrackRes.status, 200);
        assert.deepEqual(await saveTrackRes.json(), {
          itemId: 'track_from_the_start',
          isSaved: true,
        });

        const saveEventRes = await fetch(
          `${baseUrl}/api/library/saved/event_laufey_msg_dec12`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ saved: true }),
          },
        );
        assert.equal(saveEventRes.status, 200);

        const [searchData, artistData] = await Promise.all([
          fetch(`${baseUrl}/api/search?q=laufey`).then((r) => r.json()),
          fetch(`${baseUrl}/api/artists/laufey`).then((r) => r.json()),
        ]);

        assert.equal(searchData.results[0].isSaved, true);
        assert.equal(searchData.upcomingEvent.isSaved, true);
        assert.equal(artistData.popularTracks[0].isSaved, true);
        assert.equal(artistData.events[0].isSaved, true);

        const unsaveTrackRes = await fetch(
          `${baseUrl}/api/library/saved/track_from_the_start`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ saved: false }),
          },
        );
        assert.equal(unsaveTrackRes.status, 200);
        assert.equal((await unsaveTrackRes.json()).isSaved, false);

        const unknownItemRes = await fetch(
          `${baseUrl}/api/library/saved/does_not_exist`,
          { method: 'POST' },
        );
        assert.equal(unknownItemRes.status, 404);
      });
    });

    it('updates playback and shuffle state and rejects invalid payloads', async () => {
      await withServer(async (baseUrl) => {
        const initialRes = await fetch(`${baseUrl}/api/playback/state`);
        assert.equal(initialRes.status, 200);
        assert.deepEqual(await initialRes.json(), {
          activeTrackId: null,
          isPlaying: false,
          shuffleEnabled: false,
        });

        const playRes = await fetch(`${baseUrl}/api/playback/state`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            trackId: 'track_lover_girl',
            isPlaying: true,
            shuffleEnabled: true,
          }),
        });
        assert.equal(playRes.status, 200);
        assert.deepEqual(await playRes.json(), {
          activeTrackId: 'track_lover_girl',
          isPlaying: true,
          shuffleEnabled: true,
        });

        const artistData = await (
          await fetch(`${baseUrl}/api/artists/laufey`)
        ).json();
        assert.deepEqual(artistData.playback, {
          activeTrackId: 'track_lover_girl',
          isPlaying: true,
          shuffleEnabled: true,
        });

        const invalidTypeRes = await fetch(`${baseUrl}/api/playback/state`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ isPlaying: 'true' }),
        });
        assert.equal(invalidTypeRes.status, 400);

        const invalidTrackRes = await fetch(`${baseUrl}/api/playback/state`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ trackId: 'track_unknown' }),
        });
        assert.equal(invalidTrackRes.status, 400);

        await fetch(`${baseUrl}/api/reset`, { method: 'POST' });
        const afterReset = await (
          await fetch(`${baseUrl}/api/playback/state`)
        ).json();
        assert.deepEqual(afterReset, {
          activeTrackId: null,
          isPlaying: false,
          shuffleEnabled: false,
        });
      });
    });
  });
});
