import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { act, renderRouter, screen, waitFor, type RenderRouterResult } from 'expo-router/testing-library';
import { ActionSheetIOS } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import SearchHomeRoute from '@/app/(tabs)/search/index';
import SearchResultsRoute from '@/app/(tabs)/search/results';
import ArtistProfileRoute from '@/app/(tabs)/search/artist/[slug]';

const INITIAL_METRICS = {
  frame: { x: 0, y: 0, width: 393, height: 852 },
  insets: { top: 59, left: 0, right: 0, bottom: 34 },
};

export interface SearchApp extends RenderRouterResult {
  queryClient: QueryClient;
}

let activeApp: SearchApp | undefined;

/**
 * Renders the real Search stack routes (Screen 1, 2 and 3) under a fresh QueryClient.
 */
export async function renderSearchApp(initialUrl: string): Promise<SearchApp> {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

  function RootLayout() {
    return (
      <SafeAreaProvider initialMetrics={INITIAL_METRICS}>
        <QueryClientProvider client={queryClient}>
          <Stack screenOptions={{ headerShown: false }} />
        </QueryClientProvider>
      </SafeAreaProvider>
    );
  }

  const result = await renderRouter(
    {
      _layout: RootLayout,
      'search/index': SearchHomeRoute,
      'search/results': SearchResultsRoute,
      'search/artist/[slug]': ArtistProfileRoute,
    },
    { initialUrl },
  );

  activeApp = { ...result, queryClient };
  return activeApp;
}

/**
 * Waits for the rendered app's in-flight queries and mutations, then drops its cache,
 * so no async work leaks into the next test. Call from afterEach.
 */
export async function settleSearchApp(): Promise<void> {
  const app = activeApp;
  activeApp = undefined;
  if (!app) {
    return;
  }

  await waitFor(() => {
    expect(app.queryClient.isMutating()).toBe(0);
    expect(app.queryClient.isFetching()).toBe(0);
  });
  app.queryClient.clear();
}

/**
 * Reads accessibilityState.checked, which the app sets on role="button" toggles
 * (the ⊕ save button and Shuffle), where RNTL's toBeChecked() does not apply.
 */
export function expectChecked(element: ReturnType<typeof screen.getByTestId>, checked: boolean): void {
  expect(element.props.accessibilityState).toEqual(expect.objectContaining({ checked }));
}

export interface ActionSheetCall {
  title: string | undefined;
  labels: string[];
  select: (label: string) => Promise<void>;
}

/**
 * Intercepts the native iOS action sheet so a test can read its options and pick one.
 */
export function interceptActionSheet(): { lastCall: () => ActionSheetCall; restore: () => void } {
  const spy = jest
    .spyOn(ActionSheetIOS, 'showActionSheetWithOptions')
    .mockImplementation(() => undefined);

  return {
    lastCall: () => {
      const call = spy.mock.calls.at(-1);
      if (!call) {
        throw new Error('Action sheet was not shown.');
      }

      const [options, callback] = call;
      return {
        title: options.title,
        labels: options.options,
        select: async (label) => {
          const index = options.options.indexOf(label);
          if (index < 0) {
            throw new Error(`Action sheet has no option "${label}".`);
          }
          await act(() => {
            callback(index);
          });
        },
      };
    },
    restore: () => spy.mockRestore(),
  };
}
