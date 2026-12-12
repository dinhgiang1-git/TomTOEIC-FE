import type { NextConfig } from 'next';

const config: NextConfig = {
  output: 'export',
  allowedDevOrigins: ['192.168.1.*', 'dinhgiang1.xyz'],
  outputFileTracingRoot: __dirname,
  trailingSlash: true,
};

export default config;
