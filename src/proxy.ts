import { NextResponse, type NextRequest } from 'next/server';
import { db } from '@/db/client';
import { getLabel } from '@/lib/labels';

/**
 * Addresses with no label are rewritten to a path no route matches, so Next.js serves the server-rendered
 * not-found page with HTTP 404. Calling notFound() inside the dynamic page instead returns an empty HTML body
 * that only renders with JavaScript (vercel/next.js#99793, #100596); the page keeps notFound() as a second line.
 */
export async function proxy(request: NextRequest) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return NextResponse.next();
  let parts: string[];
  try { parts = request.nextUrl.pathname.split('/').filter(Boolean).map((s) => decodeURIComponent(s)); } catch { parts = []; }
  const [area, owner, repo, commit, ...path] = parts;
  const found = area === 'l' && owner && repo && commit ? await getLabel(db(), { owner, repo, commit, path: path.join('/') }) : null;
  return found ? NextResponse.next() : NextResponse.rewrite(new URL('/no-label-here', request.url), { status: 404 });
}

export const config = { matcher: ['/l/:path*'] };
