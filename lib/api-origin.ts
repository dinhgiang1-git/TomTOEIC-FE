type BrowserAddress = { protocol: string; hostname: string };

export function resolveApiOrigin(configured: string | undefined, mode: string | undefined, address?: BrowserAddress): string {
  const explicit = configured?.trim();
  if (explicit) return explicit.replace(/\/+$/, '');
  if (mode === 'development' && address && ['http:', 'https:'].includes(address.protocol) && address.hostname) {
    const host = address.hostname.includes(':') && !address.hostname.startsWith('[') ? `[${address.hostname}]` : address.hostname;
    const origin = new URL(`${address.protocol}//${host}`);
    // The public development tunnel routes /api on this same origin to BE.
    origin.port = origin.hostname === 'dinhgiang1.xyz' ? '' : '2929';
    return origin.origin;
  }
  // Static production builds must configure their API explicitly; do not guess a LAN host there.
  return 'http://localhost:2929';
}
