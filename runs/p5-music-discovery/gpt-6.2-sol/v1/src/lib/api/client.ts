import { getMockApiBaseUrl } from '@/config/env';
import type {
  ArtistProfileResponse,
  DiscoverPayload,
  FollowResponse,
  PlaybackState,
  PlaybackUpdateInput,
  SavedItemResponse,
  SearchFilterKey,
  SearchResponse,
  ViewerProfile,
} from '@/types/music';

export class ApiRequestError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
  }
}

async function requestJson<T>(
  path: string,
  options?: {
    method?: 'GET' | 'POST' | 'PATCH';
    body?: Record<string, unknown>;
    signal?: AbortSignal;
  },
): Promise<T> {
  const url = `${getMockApiBaseUrl()}${path}`;
  const method = options?.method ?? 'GET';
  const headers: Record<string, string> = {
    Accept: 'application/json',
  };

  if (options?.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(url, {
    method,
    headers,
    signal: options?.signal,
    body: options?.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  if (!response.ok) {
    let errorMessage = `Request failed with status ${response.status}`;
    try {
      const payload = (await response.json()) as { error?: string };
      if (typeof payload.error === 'string' && payload.error.length > 0) {
        errorMessage = payload.error;
      }
    } catch {
      // Keep default status message when body is not JSON.
    }

    throw new ApiRequestError(errorMessage, response.status);
  }

  return (await response.json()) as T;
}

export function fetchViewer(): Promise<ViewerProfile> {
  return requestJson<ViewerProfile>('/api/viewer');
}

export function fetchDiscover(): Promise<DiscoverPayload> {
  return requestJson<DiscoverPayload>('/api/discover');
}

export function searchCatalog(
  query: string,
  filter: SearchFilterKey = 'all',
  signal?: AbortSignal,
): Promise<SearchResponse> {
  const params = new URLSearchParams();
  params.set('q', query);
  params.set('filter', filter);

  return requestJson<SearchResponse>(`/api/search?${params.toString()}`, { signal });
}

export function fetchArtistProfile(
  slug: string,
): Promise<ArtistProfileResponse> {
  return requestJson<ArtistProfileResponse>(
    `/api/artists/${encodeURIComponent(slug)}`,
  );
}

export function toggleArtistFollow(
  slug: string,
  following?: boolean,
): Promise<FollowResponse> {
  const body = following !== undefined ? { following } : {};
  return requestJson<FollowResponse>(
    `/api/artists/${encodeURIComponent(slug)}/follow`,
    {
      method: 'POST',
      body,
    },
  );
}

export function toggleSavedItem(
  itemId: string,
  saved?: boolean,
): Promise<SavedItemResponse> {
  const body = saved !== undefined ? { saved } : {};
  return requestJson<SavedItemResponse>(
    `/api/library/saved/${encodeURIComponent(itemId)}`,
    {
      method: 'POST',
      body,
    },
  );
}

export function fetchPlaybackState(): Promise<PlaybackState> {
  return requestJson<PlaybackState>('/api/playback/state');
}

export function updatePlaybackState(
  input: PlaybackUpdateInput,
): Promise<PlaybackState> {
  return requestJson<PlaybackState>('/api/playback/state', {
    method: 'POST',
    body: input as Record<string, unknown>,
  });
}
