export const DEFAULT_MOCK_API_URL = 'http://127.0.0.1:4206';

export function getMockApiBaseUrl(): string {
  const configured = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (configured && configured.length > 0) {
    return configured.replace(/\/+$/, '');
  }

  return DEFAULT_MOCK_API_URL;
}
