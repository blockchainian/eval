import fs from 'node:fs';
import path from 'node:path';
import type { NextConfig } from 'next';

function resolveTurbopackRoot(): string {
  const workspaceDir = fs.realpathSync(import.meta.dirname);
  const nodeModulesPath = path.join(workspaceDir, 'node_modules');

  if (!fs.existsSync(nodeModulesPath)) {
    return workspaceDir;
  }

  const realNodeModulesDir = fs.realpathSync(nodeModulesPath);
  const workspaceParts = workspaceDir.split(path.sep);
  const nodeModulesParts = realNodeModulesDir.split(path.sep);
  const sharedParts: string[] = [];

  for (
    let idx = 0;
    idx < Math.min(workspaceParts.length, nodeModulesParts.length);
    idx += 1
  ) {
    if (workspaceParts[idx] !== nodeModulesParts[idx]) {
      break;
    }
    sharedParts.push(workspaceParts[idx]);
  }

  return sharedParts.join(path.sep) || path.sep;
}

const nextConfig: NextConfig = {
  devIndicators: false,
  images: {
    formats: ['image/avif', 'image/webp'],
  },
  turbopack: {
    root: resolveTurbopackRoot(),
  },
};

export default nextConfig;
