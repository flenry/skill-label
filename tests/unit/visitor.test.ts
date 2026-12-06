import { describe, expect, it } from 'vitest';
import { visitorFrom } from '@/lib/request';

const from = (headers: Record<string, string>) => visitorFrom((name) => headers[name] ?? null);

// Measured on this product's VM on 6 Dec: a request sent with "X-Forwarded-For: 203.0.113.7, 198.51.100.9" and
// "X-Real-IP: 192.0.2.44" reached the app as below. exe.dev appends the address it saw (once per proxy hop);
// everything before that, and X-Real-IP, is whatever the visitor sent.
const measured = { 'x-forwarded-for': '203.0.113.7, 198.51.100.9, 175.156.89.30, 175.156.89.30', 'x-real-ip': '192.0.2.44' };

describe('the visitor behind the hourly limit', () => {
  it('is the address exe.dev saw: the last X-Forwarded-For entry', () => {
    expect(from(measured)).toBe('175.156.89.30');
  });

  it('does not change when the visitor forges the earlier entries or X-Real-IP', () => {
    for (const forged of ['1.1.1.1', '1.1.1.1, 2.2.2.2', 'not-an-address', '']) {
      const header = [forged, '175.156.89.30'].filter(Boolean).join(', ');
      expect(from({ 'x-forwarded-for': header, 'x-real-ip': `9.9.9.${forged.length}` }), forged).toBe('175.156.89.30');
    }
  });

  it('changes when the address exe.dev saw changes', () => {
    expect(from({ 'x-forwarded-for': '203.0.113.7, 175.156.89.31' })).not.toBe(from(measured));
  });

  it('never reads X-Real-IP, and puts requests with no forwarded address in one shared bucket', () => {
    expect(from({ 'x-real-ip': '192.0.2.44' })).toBe('direct');
    expect(from({})).toBe('direct');
    expect(from({ 'x-forwarded-for': ' , ' })).toBe('direct');
  });

  it('tolerates spaces and a trailing comma', () => {
    expect(from({ 'x-forwarded-for': '203.0.113.7,175.156.89.30 ,' })).toBe('175.156.89.30');
  });
});
