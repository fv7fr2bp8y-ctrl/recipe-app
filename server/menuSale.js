// "Постно меню до Коледа" as a one-time purchase (Stripe Checkout, mode payment), no
// account needed. Sold from /bg/postni-recepti; the buyer gets the menu PDF on the thank-you
// page (/bg/postno-menu/gotovo) and Stripe's receipt by e-mail.
// The sale carries the ad click (gclid / utm) in its metadata; the webhook records it as a
// "paid" funnel event with the amount, so the scheduled Google Ads upload counts it.
import { attributionMetadata, sanitizeAttribution } from './attribution.js';

export const MENU_SALE = {
  product: 'postno-menu',
  name: 'Постно меню до Коледа',
  description: '4 седмици постни вечери с десерт, списъци за пазаруване с количества и 9 ястия за Бъдни вечер. PDF за печат и телефон.',
  cents: 299,
  currency: 'eur',
  pdf: 'https://drive.google.com/file/d/1Kz2M7-qMpLlIpBf0_bvSvjugX7JEctTw/view',
  thanksPath: '/bg/postno-menu/gotovo',
  backPath: '/bg/postni-recepti',
};
export const MENU_SALE_PRICE = '2,99 €';

const SESSION_ID = /^cs_(test|live)_[A-Za-z0-9]{10,200}$/;

// A Stripe Price made for it (STRIPE_PRICE_POSTNO_MENU) wins; otherwise the amount is given
// inline, so nothing has to be created in Stripe beforehand.
function lineItem() {
  const price = process.env.STRIPE_PRICE_POSTNO_MENU;
  if (price) return { price, quantity: 1 };
  return {
    quantity: 1,
    price_data: {
      currency: MENU_SALE.currency,
      unit_amount: MENU_SALE.cents,
      product_data: { name: MENU_SALE.name, description: MENU_SALE.description, metadata: { tm_product: MENU_SALE.product } },
    },
  };
}

export async function createMenuCheckout(client, { origin, attribution, consent, user = null }) {
  const metadata = {
    tm_product: MENU_SALE.product,
    ...attributionMetadata(sanitizeAttribution(attribution)),
    ...(consent === 'granted' || consent === 'denied' ? { tm_consent: consent } : {}),
    ...(user ? { tm_user_id: user.id } : {}),
  };
  return client.checkout.sessions.create({
    mode: 'payment',
    line_items: [lineItem()],
    ...(user ? { client_reference_id: user.id, customer_email: user.email } : {}),
    customer_creation: 'if_required',
    locale: 'bg',
    allow_promotion_codes: true,
    payment_intent_data: { metadata },
    metadata,
    success_url: `${origin}${MENU_SALE.thanksPath}?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}${MENU_SALE.backPath}#kupi`,
  });
}

// The thank-you page asks Stripe whether this session really paid for the menu.
export async function menuPurchase(client, sessionId) {
  if (typeof sessionId !== 'string' || !SESSION_ID.test(sessionId)) return null;
  const checkout = await client.checkout.sessions.retrieve(sessionId).catch(() => null);
  if (!checkout || checkout.metadata?.tm_product !== MENU_SALE.product) return null;
  return {
    paid: checkout.payment_status === 'paid',
    value: (checkout.amount_total || 0) / 100,
    currency: (checkout.currency || MENU_SALE.currency).toUpperCase(),
    id: checkout.id,
  };
}

export function isMenuSale(checkout) {
  return checkout?.mode === 'payment' && checkout.metadata?.tm_product === MENU_SALE.product;
}
