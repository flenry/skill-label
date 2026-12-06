import { headers } from 'next/headers';

/** Public origin of this request, e.g. https://skill-label.exe.xyz (exe.dev's proxy sets X-Forwarded-*). */
export async function origin(): Promise<string> {
  const h = await headers();
  const host = h.get('x-forwarded-host') ?? h.get('host') ?? 'localhost:3000';
  const proto = h.get('x-forwarded-proto') ?? (host.startsWith('localhost') || host.startsWith('127.') ? 'http' : 'https');
  return `${proto}://${host}`;
}

/**
 * Who the hourly reading limit counts: the address exe.dev's proxy saw, which is the LAST X-Forwarded-For entry.
 * exe.dev appends the address it saw to whatever X-Forwarded-For the visitor sent (measured on this product's VM,
 * 6 Dec: a forged "203.0.113.7, 198.51.100.9" arrived as "203.0.113.7, 198.51.100.9, <real>, <real>"), so every
 * earlier entry, and X-Real-IP, which the proxy passes through untouched, is the visitor's to choose. Taking the
 * first entry let anyone dodge the limit with one header: do not change this back.
 *
 * A request that reaches the app without the header (only off exe.dev, such as a local run; the live container is
 * reachable only through the proxy) gets one from Next.js, which sets X-Forwarded-For to the connection's address
 * when it is missing and leaves it alone otherwise; "direct" is the bucket for the case where even that is absent.
 */
export function visitorFrom(header: (name: string) => string | null): string {
  const hops = (header('x-forwarded-for') ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  return hops.at(-1) ?? 'direct';
}

/** The visitor's address, used only (hashed) for the hourly reading limit. */
export async function clientAddress(): Promise<string> {
  const h = await headers();
  return visitorFrom((name) => h.get(name));
}
