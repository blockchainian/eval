import { renderRouter } from 'expo-router/testing-library';

/** Renders the real route tree, opened at the given URL. */
export function renderApp(initialUrl: string) {
  return renderRouter('./src/app', { initialUrl });
}
