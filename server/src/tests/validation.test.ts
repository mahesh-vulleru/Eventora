import assert from 'node:assert/strict';
import test from 'node:test';
import { z } from 'zod';
import { authenticate, authorizeRoles } from '../middleware/auth';
import { validateRequest } from '../middleware/validate';

test('authenticate rejects missing Authorization header with 401 ApiError', () => {
  const req = { headers: {} } as never;
  const res = {} as never;
  let capturedError: unknown;
  authenticate(req, res, (err?: unknown) => {
    capturedError = err;
  });
  assert.ok(capturedError instanceof Error);
  assert.equal((capturedError as { statusCode?: number }).statusCode, 401);
});

test('authorizeRoles rejects unauthorized role with 403 ApiError', () => {
  const req = { user: { userId: 'u1', email: 'a@b.com', role: 'customer' } } as never;
  const res = {} as never;
  let capturedError: unknown;
  authorizeRoles('admin')(req, res, (err?: unknown) => {
    capturedError = err;
  });
  assert.ok(capturedError instanceof Error);
  assert.equal((capturedError as { statusCode?: number }).statusCode, 403);
});

test('validateRequest rejects invalid body with 400 ApiError', async () => {
  const schema = z.object({
    body: z.object({
      email: z.string().email(),
    }),
  });
  const req = { body: { email: 'not-an-email' }, query: {}, params: {} } as never;
  const res = {} as never;
  let capturedError: unknown;
  await validateRequest(schema)(req, res, (err?: unknown) => {
    capturedError = err;
  });
  assert.ok(capturedError instanceof Error);
  assert.equal((capturedError as { statusCode?: number }).statusCode, 400);
});
