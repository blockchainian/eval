import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  distDir: process.env.PLAYWRIGHT_BUILD === '1' ? '.next-e2e' : '.next',
  images: {
    formats: ['image/avif', 'image/webp'],
  },
};

export default nextConfig;
