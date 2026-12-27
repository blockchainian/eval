import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  devIndicators: false,
  async rewrites() {
    if (process.env.NODE_ENV !== 'development' || !process.env.MOCK_API_URL) {
      return [];
    }

    return ['/api/state', '/api/reset'].map((source) => ({
      source,
      destination: `${process.env.MOCK_API_URL}${source}`,
    }));
  },
  images: {
    formats: ['image/avif', 'image/webp'],
  },
};

export default nextConfig;
