import test from 'node:test';
import assert from 'node:assert/strict';

const HEAD = 'global_id,canonical_name_bg,status,recipe_quality,country_bg,steps_bg,ingredients_bg';
const row = (country) => `BR-C001,Тест,ready,curated,${country},a,b`;
const csv = (country) => `${HEAD}\n${row(country)}\n`;

function serve(bodies) {
  let n = 0;
  globalThis.fetch = async () => ({ ok: true, text: async () => bodies[Math.min(n++, bodies.length - 1)] });
  return () => n;
}

test('a "Loading..." copy of the sheet is retried and never replaces a good catalog', async () => {
  const recipes = await import(`../server/recipes.js?fresh=${Date.now()}`);
  recipes.SHEET_RETRY_DELAY_MS.value = 1;
  let calls = serve([csv('Loading...'), csv('България')]);
  let list = await recipes.loadMasterRecipes();
  assert.equal(calls(), 2);
  assert.equal(list.find((r) => r.id === 'BR-C001').country, 'България');
});

test('on a cold start with only "Loading..." copies, the cells are left empty', async () => {
  const recipes = await import(`../server/recipes.js?cold=${Date.now()}`);
  recipes.SHEET_RETRY_DELAY_MS.value = 1;
  const calls = serve([csv('Loading...')]);
  const list = await recipes.loadMasterRecipes();
  assert.equal(calls(), 3);
  assert.doesNotMatch(JSON.stringify(list), /Loading\.\.\./);
});
