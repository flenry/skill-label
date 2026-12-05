'use client';

import { useFormStatus } from 'react-dom';
import { Button } from '@/factory/ui/button';

/** Reading a repository takes a few seconds; say so while it happens. Without JavaScript it is a plain submit. */
export function ReadButton() {
  const { pending } = useFormStatus();
  return <Button type="submit" size="lg" disabled={pending} className="w-full sm:w-auto">{pending ? 'Reading…' : 'Read skill'}</Button>;
}
