import test from 'node:test';
import assert from 'node:assert/strict';
import { isPrivateOrReservedIp, validateSafeUrl } from '../src/utils/urlSafety.js';

test('isPrivateOrReservedIp detects private, loopback, and metadata IPs', () => {
  assert.equal(isPrivateOrReservedIp('127.0.0.1'), true);
  assert.equal(isPrivateOrReservedIp('10.0.0.5'), true);
  assert.equal(isPrivateOrReservedIp('172.16.0.1'), true);
  assert.equal(isPrivateOrReservedIp('192.168.1.10'), true);
  assert.equal(isPrivateOrReservedIp('169.254.169.254'), true);
  assert.equal(isPrivateOrReservedIp('::1'), true);
  assert.equal(isPrivateOrReservedIp('8.8.8.8'), false);
  assert.equal(isPrivateOrReservedIp('93.184.216.34'), false);
});

test('validateSafeUrl rejects non-http protocols and localhost', async () => {
  await assert.rejects(() => validateSafeUrl('file:///etc/passwd'), /http and https/);
  await assert.rejects(() => validateSafeUrl('http://localhost:8000/health'), /local or private/);
  await assert.rejects(() => validateSafeUrl('http://127.0.0.1:5000'), /private IP/);
  await assert.rejects(() => validateSafeUrl('http://169.254.169.254/latest/meta-data/'), /private IP/);
});

test('validateSafeUrl rejects domains resolving to private IPs', async () => {
  await assert.rejects(
    () =>
      validateSafeUrl('https://internal.example.com', {
        resolveDns: async () => [{ address: '10.10.0.4' }],
      }),
    /private or blocked IP/
  );
});

test('validateSafeUrl allows public https URLs', async () => {
  const parsed = await validateSafeUrl('https://example.com/article', {
    resolveDns: async () => [{ address: '93.184.216.34' }],
  });
  assert.equal(parsed.hostname, 'example.com');
});

