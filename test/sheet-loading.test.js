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

const DE_HEAD = `${HEAD},name_de,description_de,ingredients_de,steps_de`;
const deCsv = (name) => `${DE_HEAD}\nBR-C001,Тест,ready,curated,България,a,b,${name},d,i,s\n`;

test('a translation still loading is "pending", not missing, and is filled in from the next copy', async () => {
  const recipes = await import(`../server/recipes.js?pending=${Date.now()}`);
  recipes.SHEET_RETRY_DELAY_MS.value = 1;
  serve([deCsv('Loading...')]);
  let recipe = (await recipes.loadMasterRecipes()).find((r) => r.id === 'BR-C001');
  assert.ok(!recipe.availableLanguages.includes('de'));
  assert.deepEqual(recipe.pendingLanguages, ['de']);
  assert.equal(recipes.catalogIsComplete(), false);

  serve([deCsv('Test')]);
  // The holey catalog is stale at once, so the next request loads again in the background.
  await recipes.loadMasterRecipes();
  await new Promise((resolve) => { setTimeout(resolve, 20); });
  recipe = (await recipes.loadMasterRecipes()).find((r) => r.id === 'BR-C001');
  assert.ok(recipe.availableLanguages.includes('de'));
  assert.equal(recipe.pendingLanguages, undefined);
  assert.equal(recipes.catalogIsComplete(), true);
});
