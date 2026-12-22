import path from 'node:path';
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { createQueryClient } from '@/lib/api/query-client';

const APP_DIR = path.resolve(__dirname, '../../src/app');

const INITIAL_METRICS = {
  frame: { x: 0, y: 0, width: 393, height: 852 },
  insets: { top: 59, left: 0, right: 0, bottom: 34 },
};

let activeClient: QueryClient | null = null;

/** Renders the real Expo Router app tree at a deep link, with a fresh cache. */
export async function renderApp(initialUrl: string) {
  const queryClient = createQueryClient({ retry: false, gcTime: Infinity });
  activeClient = queryClient;

  function TestRootLayout() {
    return (
      <SafeAreaProvider initialMetrics={INITIAL_METRICS}>
        <QueryClientProvider client={queryClient}>
          <Stack screenOptions={{ headerShown: false }} />
        </QueryClientProvider>
      </SafeAreaProvider>
    );
  }

  return renderRouter(
    { appDir: APP_DIR, overrides: { _layout: TestRootLayout } },
    { initialUrl },
  );
}

afterEach(() => {
  activeClient?.clear();
  activeClient = null;
  jest.useRealTimers();
});
