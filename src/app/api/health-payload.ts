export function healthPayload(commit?: string) {
  return { status: 'ok' as const, commit: commit || 'unknown' };
}
