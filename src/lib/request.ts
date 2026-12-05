import { headers } from 'next/headers';

/** Public origin of this request, e.g. https://skill-label.exe.xyz (exe.dev's proxy sets X-Forwarded-*). */
export async function origin(): Promise<string> {
  const h = await headers();
  const host = h.get('x-forwarded-host') ?? h.get('host') ?? 'localhost:3000';
  const proto = h.get('x-forwarded-proto') ?? (host.startsWith('localhost') || host.startsWith('127.') ? 'http' : 'https');
  return `${proto}://${host}`;
}

/** The visitor's address as seen by the proxy; used only (hashed) for the hourly reading limit. */
export async function clientAddress(): Promise<string> {
  const h = await headers();
  return h.get('x-forwarded-for')?.split(',')[0]?.trim() || h.get('x-real-ip') || 'unknown';
}
