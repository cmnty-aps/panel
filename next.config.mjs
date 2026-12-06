import path from 'node:path';

const PHASE_DEVELOPMENT_SERVER = 'phase-development-server';

function createNextConfig(phase) {
  return {
    output: 'standalone',
    outputFileTracingRoot: path.resolve(process.cwd()),
    distDir: phase === PHASE_DEVELOPMENT_SERVER ? '.next-dev' : '.next',
    compress: true,
    poweredByHeader: false,
    productionBrowserSourceMaps: false,
    reactStrictMode: true,
    experimental: {
      optimizePackageImports: ['lucide-react', 'recharts', 'motion'],
      cpus: 1,
      workerThreads: false,
      staticGenerationMaxConcurrency: 1,
      staticGenerationMinPagesPerWorker: 999,
    },
    eslint: { ignoreDuringBuilds: true },
    typescript: { ignoreBuildErrors: false },
    images: {
      remotePatterns: [
        { protocol: 'https', hostname: 'picsum.photos', port: '', pathname: '/**' },
      ],
    },
    transpilePackages: ['motion'],
    webpack: (config, { dev }) => {
      if (dev && process.env.DISABLE_HMR === 'true') {
        config.watchOptions = { ignored: /.*/ };
      } else if (dev) {
        const existingIgnored = config.watchOptions?.ignored;
        const extraIgnored = ['**/data/**', '**/.playwright-cli/**'];
        config.watchOptions = {
          ...config.watchOptions,
          ignored: Array.isArray(existingIgnored)
            ? [...existingIgnored, ...extraIgnored]
            : extraIgnored,
        };
      }
      return config;
    },
  };
}

export default createNextConfig;
