import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseAuthRedirectUrl as parse } from './auth-redirect';

const callback = 'moments-locaux://auth/callback';

describe('OAuth callback', () => {
  for (const suffix of ['', '#', '#_=_', '#type=signup']) {
    it(`keeps the query code with suffix "${suffix}"`, () => {
      assert.equal(parse(`${callback}?code=abc%2Bdef${suffix}`).code, 'abc+def');
    });
  }

  it('retains the recovery type and a fragment code', () => {
    assert.deepEqual(parse(`${callback}?type=recovery#code=test`), { code: 'test', type: 'recovery' });
  });

  it('prioritizes provider errors in either URL component', () => {
    assert.deepEqual(parse(`${callback}?code=test#error_description=Access+denied`), { error: 'Access denied' });
    assert.deepEqual(parse(`${callback}?error=denied#code=test`), { error: 'denied' });
  });

  it('supports legacy token pairs without assembling a pair across components', () => {
    for (const separator of ['?', '#']) {
      const result = parse(`${callback}${separator}access_token=a&refresh_token=b&type=recovery`);
      assert.deepEqual(result, { access_token: 'a', refresh_token: 'b', type: 'recovery' });
    }
    const mixed = parse(`${callback}?access_token=a#refresh_token=b`);
    assert.ok(!(mixed.access_token && mixed.refresh_token));
  });

  it('does not interpret a missing code as a session', () => {
    const result = parse(`${callback}#_=_`);
    assert.ok(!result.code && !result.access_token && !result.refresh_token);
  });
});
