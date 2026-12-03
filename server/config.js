
export const FREE_RECIPE_IDS = [
  'BR-E001',
  'BR-E004',
  'BR-E008',
  'BR-E011',
  'BR-C001',
  'BR-C003',
  'BR-C005',
  'BR-C008',
  'BR-C012',
  // Lenten landing page (/bg/postni-recepti): three Bulgarian classics open in full,
  // in place of the Thai curry, the tagine and the masala dosa (still 12 free in all).
  'XM-C013',
  'PB-C038',
  'PB-C122',
  // The new Lenten landing page (30.11.2026) shows six classics in full, so these three
  // are open everywhere too.
  'BR-C018',
  'PB-C102',
  'XM-C014',
  // "11 ястия за Бъдни вечер" (/bg/badni-vecher, 01.12.2026) shows these in full as well.
  'PB-C030',
  'BR-C054',
  'FF-C066',
  // "Никулден" (/bg/nikulden, 03.12.2026): the five fish recipes are open in full.
  'XM-C015',
  'XM-C016',
  'XM-C017',
  'XM-C018',
  'XM-C019',
];

export const FREE_RECIPE_LIMIT = FREE_RECIPE_IDS.length;

// "Постно меню за 7 дни": week 1 of the Lenten menu (7 dinners and the dessert) opens for
// every signed-in account, without the trial. The other weeks stay in Premium.
export const MENU_STARTER_WEEK = 0;

export const STRIPE_PRICES = {
  monthly: process.env.STRIPE_PRICE_MONTHLY || 'price_1UZBGrDbRc9nb2mVCxePCUMc',
  yearly: process.env.STRIPE_PRICE_YEARLY || 'price_1UZBGsDbRc9nb2mVCuBEFHFf',
};

export const TRIAL_DAYS = 7;

export const PLAY_PACKAGE = 'eu.tastemaster365.twa';
export const PLAY_PRODUCTS = { monthly: 'tastemaster_monthly', yearly: 'tastemaster_yearly' };

export const MASTER_SHEET_CSV_URL = process.env.MASTER_RECIPES_CSV_URL
  || 'https://docs.google.com/spreadsheets/d/1wxcQ28CslNUa_7-hrhkIKEuO6fF2HAkfSrKxRYmIRek/export?format=csv&gid=1571845576';

export function requireEnv(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}
