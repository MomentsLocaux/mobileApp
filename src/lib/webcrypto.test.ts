import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { installWebCrypto } from './webcrypto';

describe('installWebCrypto', () => {
  it('adds getRandomValues when crypto exists without it', async () => {
    const previous = globalThis.crypto;
    Object.defineProperty(globalThis, 'crypto', {
      value: {},
      configurable: true,
      writable: true,
    });

    try {
      installWebCrypto((target) => target.fill(7));
      const bytes = new Uint8Array(16);
      const returned = globalThis.crypto.getRandomValues(bytes);
      assert.equal(returned, bytes);
      assert.ok(bytes.every(value => value === 7));
      const offset = new Uint8Array(4);
      globalThis.crypto.getRandomValues(offset.subarray(1, 3));
      assert.deepEqual([...offset], [0, 7, 7, 0]);
      assert.throws(() => globalThis.crypto.getRandomValues(new Uint8Array(65537)), /QuotaExceededError/);
      const digest = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode('abc'));
      assert.equal(
        Buffer.from(digest).toString('hex'),
        'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
      );
    } finally {
      Object.defineProperty(globalThis, 'crypto', {
        value: previous,
        configurable: true,
        writable: true,
      });
    }
  });
});

it('stops if secure randomness fails and preserves an existing implementation', () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'crypto');
  try {
    Object.defineProperty(globalThis, 'crypto', { value: {}, configurable: true });
    installWebCrypto(() => { throw new Error('native unavailable'); });
    const first = globalThis.crypto.getRandomValues;
    installWebCrypto(bytes => bytes.fill(1));
    assert.equal(globalThis.crypto.getRandomValues, first);
    assert.throws(() => globalThis.crypto.getRandomValues(new Uint8Array(32)), /Générateur sécurisé/);
  } finally {
    if (descriptor) Object.defineProperty(globalThis, 'crypto', descriptor);
    else Reflect.deleteProperty(globalThis, 'crypto');
  }
});
