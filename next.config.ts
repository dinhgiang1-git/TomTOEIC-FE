import type { NextConfig } from 'next';

const devPublicDomain =
  (typeof process !== 'undefined'
    ? process.env.NEXT_PUBLIC_DEV_PUBLIC_DOMAIN
    : undefined
  )?.trim() || 'dinhgiang1.xyz';

const config: NextConfig = {
  output: 'export',
  images: { unoptimized: true },
  allowedDevOrigins: ['192.168.1.*', devPublicDomain],
  outputFileTracingRoot: __dirname,
  trailingSlash: true,
  productionBrowserSourceMaps: false,
  poweredByHeader: false,
};

export default config;
