import { checkDatabase } from '@/db/client';

import { healthPayload } from '../health-payload';

export const dynamic = 'force-dynamic';

export async function GET() {
  const payload = healthPayload(process.env.COMMIT_SHA);
  try {
    await checkDatabase();
  } catch {
    return Response.json({ ...payload, status: 'unavailable' }, { status: 503 });
  }
  return Response.json(payload);
}
