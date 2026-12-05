import { expect, test } from 'vitest';
import { healthPayload } from '../../src/app/api/health-payload';

test('the health payload identifies the running commit', () => {
  expect(healthPayload('123abc')).toEqual({ status: 'ok', commit: '123abc' });
  expect(healthPayload()).toEqual({ status: 'ok', commit: 'unknown' });
});
