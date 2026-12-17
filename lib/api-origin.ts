type BrowserAddress = { protocol: string; hostname: string };

const DEFAULT_DEV_PUBLIC_DOMAIN = 'dinhgiang1.xyz';

function defaultDevPublicDomain(): string {
  const configured =
    typeof process !== 'undefined' ? process.env.NEXT_PUBLIC_DEV_PUBLIC_DOMAIN : undefined;
  return configured?.trim() || DEFAULT_DEV_PUBLIC_DOMAIN;
}

export function resolveApiOrigin(
  configured: string | undefined,
  mode: string | undefined,
  address?: BrowserAddress,
  devPublicDomain = defaultDevPublicDomain()
): string {
  const explicit = configured?.trim();
  if (explicit) return explicit.replace(/\/+$/, '');
  if (
    mode === 'development' &&
    address &&
    ['http:', 'https:'].includes(address.protocol) &&
    address.hostname
  ) {
    const host =
      address.hostname.includes(':') && !address.hostname.startsWith('[')
        ? `[${address.hostname}]`
        : address.hostname;
    const origin = new URL(`${address.protocol}//${host}`);
    // The public development tunnel routes /api on this same origin to BE.
    origin.port = devPublicDomain && origin.hostname === devPublicDomain ? '' : '2929';
    return origin.origin;
  }
  // Static production builds must configure their API explicitly; do not guess a LAN host there.
  return 'http://localhost:2929';
}
