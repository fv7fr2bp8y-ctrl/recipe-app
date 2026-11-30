import test from 'node:test';
import assert from 'node:assert/strict';
import { verifyGoogleCredential } from '../server/google.js';

const reply = (body, ok = true) => async () => ({ ok, json: async () => body });
const good = {
  aud: 'cid.apps.googleusercontent.com', iss: 'https://accounts.google.com', sub: '123', email: 'A@Example.com',
  email_verified: 'true', exp: String(Math.floor(Date.now() / 1000) + 600), name: 'Ана',
};

test('Google sign-in accepts only verified tokens issued for our client', async () => {
  process.env.VITE_GOOGLE_CLIENT_ID = 'cid.apps.googleusercontent.com';
  assert.deepEqual(await verifyGoogleCredential('t', reply(good)), { sub: '123', email: 'a@example.com', name: 'Ана', picture: '' });
  assert.equal(await verifyGoogleCredential('t', reply({ ...good, aud: 'other' })), null);
  assert.equal(await verifyGoogleCredential('t', reply({ ...good, email_verified: 'false' })), null);
  assert.equal(await verifyGoogleCredential('t', reply({ ...good, exp: '1' })), null);
  assert.equal(await verifyGoogleCredential('t', reply(good, false)), null);
  delete process.env.VITE_GOOGLE_CLIENT_ID;
  assert.equal(await verifyGoogleCredential('t', reply(good)), null);
});

test('the sign-up box offers Google only when a client is set', async () => {
  const { renderRecipePage } = await import('../server/seo.js');
  const free = { id: 'BR-C902', title: 'x', image: 'https://example.com/a.jpg', ingredients: ['1'], steps: ['a'], translations: { bg: { title: 'x', ingredients: ['1'], steps: ['a'] } } };
  assert.doesNotMatch(renderRecipePage(free, [free], 'bg'), /id="g-sign"/);
  process.env.VITE_GOOGLE_CLIENT_ID = 'cid.apps.googleusercontent.com';
  assert.match(renderRecipePage(free, [free], 'bg'), /id="g-sign" data-client="cid\.apps\.googleusercontent\.com"/);
  delete process.env.VITE_GOOGLE_CLIENT_ID;
});
