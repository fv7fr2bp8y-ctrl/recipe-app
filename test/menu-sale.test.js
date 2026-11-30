import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MENU_SALE, createMenuCheckout, isMenuSale, menuPurchase,
} from '../server/menuSale.js';
import { buildAdsCsv } from '../server/conversions.js';

test('the menu checkout is a one-time payment of 2,99 € that carries the ad click', async () => {
  let params;
  const client = { checkout: { sessions: { create: async (p) => { params = p; return { url: 'https://checkout.stripe.com/x' }; } } } };
  delete process.env.STRIPE_PRICE_POSTNO_MENU;
  await createMenuCheckout(client, {
    origin: 'https://tastemaster365.com',
    attribution: { gclid: 'abc', utm_campaign: 'postni', landing: '/bg/postni-recepti', junk: 'x' },
    consent: 'granted',
  });
  assert.equal(params.mode, 'payment');
  assert.equal(params.line_items[0].price_data.unit_amount, 299);
  assert.equal(params.line_items[0].price_data.currency, 'eur');
  assert.equal(params.metadata.tm_product, 'postno-menu');
  assert.equal(params.metadata.tm_gclid, 'abc');
  assert.equal(params.metadata.tm_utm_campaign, 'postni');
  assert.equal(params.metadata.tm_consent, 'granted');
  assert.equal(params.payment_intent_data.metadata.tm_gclid, 'abc');
  assert.equal(params.success_url, 'https://tastemaster365.com/bg/postno-menu/gotovo?session_id={CHECKOUT_SESSION_ID}');
  assert.equal('client_reference_id' in params, false);
  process.env.STRIPE_PRICE_POSTNO_MENU = 'price_menu';
  await createMenuCheckout(client, { origin: 'https://x', user: { id: 'u1', email: 'a@b.c' } });
  assert.deepEqual(params.line_items, [{ price: 'price_menu', quantity: 1 }]);
  assert.equal(params.client_reference_id, 'u1');
  assert.equal(params.metadata.tm_user_id, 'u1');
  delete process.env.STRIPE_PRICE_POSTNO_MENU;
});

test('only a paid session of this product opens the menu', async () => {
  const sessions = {
    cs_test_aaaaaaaaaaaa: { id: 'cs_test_aaaaaaaaaaaa', mode: 'payment', payment_status: 'paid', amount_total: 299, currency: 'eur', metadata: { tm_product: 'postno-menu' } },
    cs_test_bbbbbbbbbbbb: { id: 'cs_test_bbbbbbbbbbbb', mode: 'subscription', payment_status: 'paid', metadata: { tm_plan: 'yearly' } },
  };
  const client = { checkout: { sessions: { retrieve: async (id) => sessions[id] || Promise.reject(new Error('no')) } } };
  assert.deepEqual(await menuPurchase(client, 'cs_test_aaaaaaaaaaaa'), { paid: true, value: 2.99, currency: 'EUR', id: 'cs_test_aaaaaaaaaaaa' });
  assert.equal(await menuPurchase(client, 'cs_test_bbbbbbbbbbbb'), null);
  assert.equal(await menuPurchase(client, 'cs_test_cccccccccccc'), null);
  assert.equal(await menuPurchase(client, '../x'), null);
  assert.equal(isMenuSale(sessions.cs_test_aaaaaaaaaaaa), true);
  assert.equal(isMenuSale(sessions.cs_test_bbbbbbbbbbbb), false);
});

test('a menu sale from an ad goes to the Google Ads upload with its amount', () => {
  const csv = buildAdsCsv([{
    name: 'paid', plan: MENU_SALE.product, gclid: 'abc', value_cents: 299, currency: 'EUR', consent: 'granted', created_at: '2026-12-01T10:00:00Z',
  }], { paid: 'TasteMaster Purchase' });
  assert.match(csv, /abc,TasteMaster Purchase,2026-12-01 10:00:00\+0000,2\.99,EUR/);
});
