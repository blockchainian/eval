import fs from 'node:fs';
import path from 'node:path';
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  agentRules: false,
  devIndicators: false,
  experimental: { agentUpgrade: false },
  images: {
    formats: ['image/avif', 'image/webp'],
  },
  turbopack: {
    root: findTurbopackRoot(import.meta.dirname),
  },
};

export default nextConfig;

/**
 * Turbopack ignores files outside its root, so when `node_modules` is a symlink the root must
 * be the closest directory containing both the project and the real `node_modules`.
 */
function findTurbopackRoot(projectDir: string): string {
  const dependenciesDir = fs.realpathSync(path.join(projectDir, 'node_modules'));
  let rootDir = fs.realpathSync(projectDir);

  while (path.relative(rootDir, dependenciesDir).startsWith('..')) {
    rootDir = path.dirname(rootDir);
  }

  return rootDir;
}
