import { act } from 'expo-router/testing-library';

/**
 * Polls the API until a mutation arrives. An async waitFor callback must not
 * be used here: with the router's fake timers it leaves overlapping act scopes.
 */
export async function expectServerState(
  fetchState: () => Promise<object>,
  expectedState: object,
): Promise<void> {
  const maxAttempts = 50;

  for (let attempt = 1; attempt < maxAttempts; attempt += 1) {
    const serverState = await fetchState();
    try {
      expect(serverState).toMatchObject(expectedState);
      return;
    } catch {
      await act(() => jest.advanceTimersByTimeAsync(50));
    }
  }

  expect(await fetchState()).toMatchObject(expectedState);
}
