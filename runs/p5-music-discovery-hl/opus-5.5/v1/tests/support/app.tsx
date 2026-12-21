import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import './animation';
import * as tabs from '@/app/(tabs)/_layout';
import Create from '@/app/(tabs)/create';
import Home from '@/app/(tabs)/home';
import Library from '@/app/(tabs)/library';
import * as search from '@/app/(tabs)/search/_layout';
import Artist from '@/app/(tabs)/search/artist/[slug]';
import Discover from '@/app/(tabs)/search/index';
import Results from '@/app/(tabs)/search/results';
import { renderRouter } from 'expo-router/testing-library';

const routes = {
  '(tabs)/_layout': tabs,
  '(tabs)/create': Create,
  '(tabs)/home': Home,
  '(tabs)/library': Library,
  '(tabs)/search/_layout': search,
  '(tabs)/search/index': Discover,
  '(tabs)/search/results': Results,
  '(tabs)/search/artist/[slug]': Artist,
};

export async function renderApp(initialUrl = '/search') {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0 },
      mutations: { retry: false, gcTime: 0 },
    },
  });

  const app = renderRouter(routes, {
    initialUrl,
    wrapper: ({ children }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });

  // renderRouter installs fake timers. Keep React's async work on the same clock as HTTP.
  jest.useRealTimers();
  return app;
}
