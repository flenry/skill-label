'use server';

import { redirect } from 'next/navigation';
import { db } from '@/db/client';
import { requestLabel } from '@/lib/labels';
import { clientAddress } from '@/lib/request';

/** Works as a plain form post: the answer is always a redirect, to the label or back to the form with a reason. */
export async function readSkillAction(form: FormData) {
  const link = String(form.get('link') ?? '').slice(0, 600);
  const result = await requestLabel(db(), link, await clientAddress());
  redirect(result.ok ? result.href : `/?error=${result.reason}&link=${encodeURIComponent(link)}`);
}
