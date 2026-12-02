import { useState, useMemo, useEffect } from 'react';
import { GoogleOAuthProvider } from '@react-oauth/google';
import { useRecipes } from './hooks/useRecipes';
import { useGoogleDrive } from './hooks/useGoogleDrive';
import Header from './components/Header';
import SearchBar from './components/SearchBar';
import RecipeCard from './components/RecipeCard';
import RecipeDetail from './components/RecipeDetail';
import FavoritesStrip from './components/FavoritesStrip';
import DailyRecipe from './components/DailyRecipe';
import PremiumGate from './components/PremiumGate';
import AccountDialog from './components/AccountDialog';
import Footer from './components/Footer';
import ConsentBanner from './components/ConsentBanner';
import LentenMenu, { MENU_PARAM } from './components/LentenMenu';
import FestiveMenu, { FESTIVE_PARAM } from './components/FestiveMenu';
import { useFreemiumAccess } from './hooks/useFreemiumAccess';
import { NEW_SIGNUP_KEY, useAccount } from './hooks/useAccount';
import { getMessages, localizeRecipe } from './i18n';
import { SEO_LANGUAGES, recipePath } from './seo-url';
import { detectPlayApp, googleTagsAllowed } from './platform';
import { cameFromAd } from './attribution';
import { track } from './track';
import { initAds, trackConversion } from './ads';
import { buyPlayPlan, loadPlayPlans, restorePlayPurchases } from './playBilling';
import { promoActive } from './promo';
import PromoBar from './components/PromoBar';

const MENU_KEYS = [MENU_PARAM, FESTIVE_PARAM];

async function loadCheckoutSummary(sessionId) {
  try {
    const response = await fetch(`/api/billing/checkout?session_id=${encodeURIComponent(sessionId)}`, {
      credentials: 'include',
    });
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  }
}

const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;
const ADMIN_EMAIL = (import.meta.env.VITE_ADMIN_EMAIL || '').toLowerCase();
const ALL_FILTER = '__all__';
const PAGE_SIZE = 48;

function RecipeApp() {
  const playApp = useMemo(() => detectPlayApp(), []);
  const googleTags = useMemo(() => googleTagsAllowed(), []);
  const [playPlans, setPlayPlans] = useState(null);
  const [playError, setPlayError] = useState('');
  const [playBusy, setPlayBusy] = useState(false);
  const account = useAccount();
  const refreshAccount = account.refresh;
  const catalogRefreshKey = `${account.user?.id || 'guest'}:${account.premium}`;
  const { accessToken, userEmail, signIn, signOut, scopes } = useGoogleDrive();
  const accountEmail = account.user?.email?.toLowerCase();
  const isAdmin = Boolean(
    (accountEmail && accountEmail === ADMIN_EMAIL)
    || (userEmail && userEmail.toLowerCase() === ADMIN_EMAIL),
  );
  const [language, setLanguage] = useState(() => {
    const fromUrl = new URLSearchParams(window.location.search).get('lang');
    return SEO_LANGUAGES.includes(fromUrl) ? fromUrl : localStorage.getItem('tastemaster-language') || 'bg';
  });
  // Wait for the account check so a subscriber downloads one catalog, not the guest one first.
  const { recipes: sourceRecipes, loading, error: catalogError } = useRecipes(catalogRefreshKey, language, !account.loading);
  const messages = getMessages(language);
  const recipes = useMemo(() => sourceRecipes
    .filter((recipe) => recipe.image && recipe.availableLanguages?.includes(language))
    .map((recipe) => localizeRecipe(recipe, language)), [sourceRecipes, language]);
  const dietFilterOptions = useMemo(() => [
    { key: 'glutenFree', label: messages.glutenFree },
    { key: 'dairyFree', label: messages.dairyFree },
    { key: 'vegetarian', label: messages.vegetarian },
    { key: 'plantBased', label: messages.vegan },
    { key: 'healthyGut', label: messages.healthyGut },
  ], [messages]);
  const sectionOptions = useMemo(() => [
    { key: 'meat', label: messages.meatDishes },
    { key: 'seafood', label: messages.seafood },
    { key: 'mediterranean', label: messages.mediterranean },
  ], [messages]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState(ALL_FILTER);
  const [difficulty, setDifficulty] = useState(ALL_FILTER);
  const [country, setCountry] = useState(ALL_FILTER);
  // ?diet=plantBased (the Lenten landing page's button) opens the catalog on Lenten recipes.
  const [dietFilters, setDietFilters] = useState(() => (
    new URLSearchParams(window.location.search).get('diet') === 'plantBased' ? { plantBased: true } : {}
  ));
  const [section, setSection] = useState(ALL_FILTER);
  // Saved on the site ("Запази рецептата"): that recipe opens and the toast says it is in Favourites.
  const [savedFromSite] = useState(() => {
    try {
      const saved = sessionStorage.getItem('tm-saved-recipe');
      sessionStorage.removeItem('tm-saved-recipe');
      return saved;
    } catch { return null; }
  });
  const [viewRecipeId, setViewRecipeId] = useState(() => new URLSearchParams(window.location.search).get('recipe') || savedFromSite);
  // ?premium=1 (from the landing pages) opens the subscription dialog right away.
  const [showPremium, setShowPremium] = useState(() => new URLSearchParams(window.location.search).get('premium') === '1');
  const [premiumRecipe, setPremiumRecipe] = useState(null);
  // ?menu=postno opens the Lenten menu (the /bg/postno-menu landing page links here).
  // ?menu=praznichno opens the Christmas and New Year menu (/bg/praznichno-menu links there).
  const [showMenu, setShowMenu] = useState(() => {
    const requested = new URLSearchParams(window.location.search).get('menu');
    return MENU_KEYS.includes(requested) ? requested : null;
  });
  const baseQuery = showMenu ? `?menu=${showMenu}` : '';
  const [showAccount, setShowAccount] = useState(false);
  // Plan picked in PremiumGate before sign-up; the trial starts right after registration.
  const [pendingPlan, setPendingPlan] = useState(null);
  // A recipe whose heart was pressed before signing in; it is saved right after.
  const [pendingFavorite, setPendingFavorite] = useState(null);
  const [toast, setToast] = useState(() => (savedFromSite ? messages.savedToast : ''));
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const syncing = false;
  const {
    premiumActive,
    canOpenRecipe,
    registerRecipeView,
  } = useFreemiumAccess(recipes, isAdmin || account.premium);
  const linkedRecipe = recipes.find((recipe) => recipe.id === viewRecipeId) || null;
  const viewRecipe = linkedRecipe && canOpenRecipe(linkedRecipe.id) ? linkedRecipe : null;
  const linkedLockedRecipe = linkedRecipe && !viewRecipe ? linkedRecipe : null;

  useEffect(() => {
    document.documentElement.lang = language;
    localStorage.setItem('tastemaster-language', language);
  }, [language]);

  const filtered = useMemo(() => {
    return recipes.filter((r) => {
      const query = search.toLowerCase().trim();
      const ingredients = Array.isArray(r.ingredients) ? r.ingredients : [];
      const searchable = [
        r.title,
        r.description,
        r.country,
        r.tag,
        r.mealType,
        r.collection,
        r.allergenNotes,
        r.nutritionNotes,
        ...ingredients,
      ].filter(Boolean).join(' ').toLowerCase();
      const matchSearch = !query || searchable.includes(query);
      const matchCat = category === ALL_FILTER || r.collection === category || r.category === category;
      const matchDiff = difficulty === ALL_FILTER || r.difficulty === difficulty;
      const matchCountry = country === ALL_FILTER || r.country === country;
      const matchDiet = dietFilterOptions.every(({ key }) => !dietFilters[key] || r.diets?.[key]);
      const matchSection = section === ALL_FILTER || r.sections?.[section];
      return matchSearch && matchCat && matchDiff && matchCountry && matchDiet && matchSection;
    });
  }, [recipes, search, category, difficulty, country, dietFilters, dietFilterOptions, section]);

  const categories = useMemo(() => {
    const values = [...new Set(recipes.map((r) => r.collection || r.category).filter(Boolean))];
    return [ALL_FILTER, ...values];
  }, [recipes]);

  const countries = useMemo(() => {
    const values = [...new Set(recipes.map((r) => r.country).filter(Boolean))]
      .sort((a, b) => a.localeCompare(b, language));
    return [ALL_FILTER, ...values];
  }, [recipes, language]);

  const toggleDietFilter = (key) => {
    setDietFilters((prev) => ({ ...prev, [key]: !prev[key] }));
    setVisibleCount(PAGE_SIZE);
  };

  const clearFilters = () => {
    setSearch('');
    setCategory(ALL_FILTER);
    setDifficulty(ALL_FILTER);
    setCountry(ALL_FILTER);
    setDietFilters({});
    setSection(ALL_FILTER);
    setVisibleCount(PAGE_SIZE);
  };

  const difficulties = useMemo(() => {
    const values = [...new Set(recipes.map((r) => r.difficulty).filter(Boolean))];
    return [ALL_FILTER, ...values];
  }, [recipes]);

  const dailyRecipe = useMemo(() => {
    const available = recipes.filter((recipe) => recipe.image && (premiumActive || !recipe.locked));
    if (available.length === 0) return recipes[0] || null;
    const now = new Date();
    const dayNumber = Math.floor(Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate(),
    ) / 86400000);
    return available[dayNumber % available.length];
  }, [recipes, premiumActive]);

  useEffect(() => {
    if (!googleTags) return;
    initAds();
    // A new account made on a server page (the Lenten landing form) counts here, once
    // the tag is loaded. Same transaction id (the user id) as the app's own sign-up.
    let newSignup = null;
    try {
      newSignup = sessionStorage.getItem(NEW_SIGNUP_KEY);
      sessionStorage.removeItem(NEW_SIGNUP_KEY);
    } catch { /* private mode */ }
    if (newSignup) trackConversion('trial_started', { transactionId: newSignup });
  }, [googleTags]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('premium') !== '1') return;
    track('premium_view');
    if (MENU_KEYS.includes(params.get('menu'))) {
      try { sessionStorage.setItem('tm-after-premium', params.get('menu')); } catch { /* private mode */ }
    }
  }, []);

  // Saved on the site ("Запази рецептата"): the toast clears itself after a moment.
  useEffect(() => {
    if (!savedFromSite) return undefined;
    const timer = window.setTimeout(() => setToast(''), 2600);
    return () => window.clearTimeout(timer);
  }, [savedFromSite]);

  useEffect(() => {
    if (playApp) return undefined;
    const params = new URLSearchParams(window.location.search);
    if (params.get('checkout') !== 'success') return undefined;
    const checkoutSessionId = params.get('session_id') || undefined;
    let attempts = 0;
    const timer = window.setInterval(async () => {
      attempts += 1;
      const status = await refreshAccount();
      if (status?.premium) window.clearInterval(timer);
      if (status?.premium && status.subscriptionStatus === 'trialing') {
        trackConversion('trial_started', { transactionId: status.user?.id || checkoutSessionId });
      } else if (status?.premium && checkoutSessionId) {
        // Paid right away (no trial for accounts that subscribed before).
        const summary = await loadCheckoutSummary(checkoutSessionId);
        if (summary?.paid) {
          trackConversion('purchase', {
            transactionId: checkoutSessionId, value: summary.value, currency: summary.currency,
          });
        }
      }
      if (status?.premium || attempts >= 8) {
        window.clearInterval(timer);
        let backToMenu = null;
        try {
          const stored = sessionStorage.getItem('tm-after-premium');
          // 'menu' is what the Lenten menu stored before the festive menu existed.
          backToMenu = stored === 'menu' ? MENU_PARAM : (MENU_KEYS.includes(stored) ? stored : null);
          sessionStorage.removeItem('tm-after-premium');
        } catch { /* private mode */ }
        if (backToMenu) setShowMenu(backToMenu);
        window.history.replaceState({}, '', backToMenu ? `?menu=${backToMenu}` : window.location.pathname);
      }
    }, 1500);
    return () => window.clearInterval(timer);
  }, [playApp, refreshAccount]);

  useEffect(() => {
    if (!playApp) return undefined;
    let cancelled = false;
    loadPlayPlans().then((plans) => { if (!cancelled) setPlayPlans(plans); });
    return () => { cancelled = true; };
  }, [playApp]);

  const accountId = account.user?.id;
  useEffect(() => {
    if (!playApp || !accountId) return;
    restorePlayPurchases().then((linked) => { if (linked) refreshAccount(); });
  }, [playApp, accountId, refreshAccount]);

  const buyPlay = async (sku) => {
    setPlayBusy(true);
    setPlayError('');
    try {
      await buyPlayPlan(sku);
      await refreshAccount();
      setShowPremium(false);
    } catch (error) {
      if (error?.name !== 'AbortError') setPlayError(error.message);
    } finally {
      setPlayBusy(false);
    }
  };

  const openRecipe = (recipe) => {
    if (!canOpenRecipe(recipe.id)) {
      setPremiumRecipe(recipe);
      setShowPremium(true);
      if (!playApp || playPlans) track('premium_view');
      return;
    }
    registerRecipeView(recipe.id);
    setViewRecipeId(recipe.id);
    window.history.replaceState({}, '', `${baseQuery ? `${baseQuery}&` : '?'}recipe=${encodeURIComponent(recipe.id)}`);
  };

  const favoriteIds = account.favorites;
  const favoriteRecipes = useMemo(() => {
    const byId = new Map(recipes.map((recipe) => [recipe.id, recipe]));
    return favoriteIds.map((id) => byId.get(id)).filter(Boolean);
  }, [recipes, favoriteIds]);
  const toggleSave = (recipe) => {
    if (!account.user) {
      setPendingFavorite(recipe.id);
      setShowAccount(true);
      return;
    }
    const saved = !favoriteIds.includes(recipe.id);
    account.setFavorite(recipe.id, saved);
  };
  const savePending = async () => {
    if (!pendingFavorite) return;
    const id = pendingFavorite;
    setPendingFavorite(null);
    await account.setFavorite(id, true);
    setToast(messages.savedToast);
    window.setTimeout(() => setToast(''), 2600);
  };

  // key: MENU_PARAM, FESTIVE_PARAM or null to go back to the catalog.
  const openMenu = (key) => {
    setShowMenu(key);
    window.history.replaceState({}, '', key ? `?menu=${key}` : window.location.pathname);
    window.scrollTo(0, 0);
  };

  const askForTrial = (recipe) => {
    // Bring the visitor back to the menu once the trial has started.
    try { sessionStorage.setItem('tm-after-premium', showMenu || MENU_PARAM); } catch { /* private mode */ }
    setPremiumRecipe(recipe || null);
    setShowPremium(true);
    track('premium_view');
  };

  const share = async (recipe = null) => {
    const url = new URL(recipe ? recipePath(recipe, language) : '/', window.location.origin);
    const data = {
      title: recipe ? `${recipe.title} · TasteMaster365` : 'TasteMaster365',
      text: recipe?.description || messages.tagline,
      url: url.toString(),
    };
    try {
      if (navigator.share) await navigator.share(data);
      else {
        await navigator.clipboard.writeText(data.url);
        setToast(messages.copied);
        window.setTimeout(() => setToast(''), 2200);
      }
    } catch (error) {
      if (error?.name !== 'AbortError') {
        await navigator.clipboard.writeText(data.url);
        setToast(messages.copied);
        window.setTimeout(() => setToast(''), 2200);
      }
    }
  };

  return (
    <div className="min-h-screen bg-[#f6fbfa]">
      {!playApp && !account.premium && promoActive() && (
        <PromoBar
          language={language}
          fromAd={cameFromAd()}
          onTake={() => {
            // Visitors from an ad go straight to the free trial: a new profile starts the
            // 7 days on the yearly plan, with the Black Friday price for the first year.
            if (cameFromAd() && !account.user) {
              setPendingPlan('yearly');
              setShowAccount(true);
              track('premium_view');
              return;
            }
            setPremiumRecipe(null);
            setShowPremium(true);
            track('premium_view');
          }}
        />
      )}
      <Header
        driveConnected={!!accessToken}
        onDriveSignIn={signIn}
        onDriveSignOut={signOut}
        driveScopes={scopes}
        syncing={syncing}
        isAdmin={isAdmin}
        googleEnabled={!!CLIENT_ID}
        accountUser={account.user}
        onAccountLogin={() => setShowAccount(true)}
        onAccountLogout={account.logout}
        accountLoading={account.loading || account.actionLoading}
        premium={account.premium}
        onManageBilling={account.manageBilling}
        billingEnabled={!playApp}
        language={language}
        onLanguageChange={(nextLanguage) => {
          setLanguage(nextLanguage);
          setCountry(ALL_FILTER);
          setVisibleCount(PAGE_SIZE);
        }}
        onShare={() => share()}
        messages={messages}
      />

      {!playApp && account.premium && account.cardNeeded && (
        <div className="border-b border-orange-200 bg-orange-50">
          <div className="max-w-6xl mx-auto flex flex-wrap items-center gap-3 px-4 py-3 text-sm text-stone-800">
            <p className="flex-1 min-w-[16rem]">
              {messages.cardNotice.replace('{date}', account.periodEnd
                ? new Date(account.periodEnd).toLocaleDateString(language, { day: 'numeric', month: 'long' })
                : '')}
            </p>
            <button
              type="button"
              onClick={account.manageBilling}
              disabled={account.actionLoading}
              className="bg-orange-600 px-4 py-2 font-semibold text-white hover:bg-orange-700 disabled:opacity-60"
            >
              {messages.addCard}
            </button>
          </div>
        </div>
      )}

      <main className="max-w-6xl mx-auto px-4 py-6">
        {showMenu ? (
          // The menu brings its own cards; it waits only for the account (locked or not).
          account.loading ? (
            <div className="py-16 text-center">
              <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-primary-500 border-t-transparent" />
            </div>
          ) : showMenu === FESTIVE_PARAM ? (
            <FestiveMenu
              recipes={recipes}
              unlocked={premiumActive}
              onOpenRecipe={openRecipe}
              onTrial={askForTrial}
              onBack={() => openMenu(null)}
            />
          ) : (
            <LentenMenu
              recipes={recipes}
              unlocked={premiumActive}
              signedIn={Boolean(account.user)}
              onOpenRecipe={openRecipe}
              onTrial={askForTrial}
              onBack={() => openMenu(null)}
              language={language}
            />
          )
        ) : (
        <>
        {/* The two menu banners are gone (01.12.2026, Спас): the menus open only from their links (?menu=). */}
        {!loading && account.user && <FavoritesStrip recipes={favoriteRecipes} onOpen={openRecipe} messages={messages} />}
        {!loading && (
          <DailyRecipe
            recipe={dailyRecipe}
            onOpen={openRecipe}
            onShare={share}
            locked={Boolean(dailyRecipe?.locked)}
            language={language}
            messages={messages}
          />
        )}

        <SearchBar
          search={search} setSearch={(value) => { setSearch(value); setVisibleCount(PAGE_SIZE); }}
          category={category} setCategory={(value) => { setCategory(value); setVisibleCount(PAGE_SIZE); }}
          difficulty={difficulty} setDifficulty={(value) => { setDifficulty(value); setVisibleCount(PAGE_SIZE); }}
          country={country} setCountry={(value) => { setCountry(value); setVisibleCount(PAGE_SIZE); }}
          countries={countries}
          dietFilters={dietFilters}
          dietFilterOptions={dietFilterOptions}
          onToggleDiet={toggleDietFilter}
          section={section}
          setSection={(value) => { setSection(value); setVisibleCount(PAGE_SIZE); }}
          sectionOptions={sectionOptions}
          count={filtered.length}
          totalCount={recipes.length}
          categories={categories}
          difficulties={difficulties}
          messages={messages}
          allValue={ALL_FILTER}
          onClearFilters={clearFilters}
        />

        {catalogError ? (
          <div className="mt-5 border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800" role="alert">
            {catalogError}
          </div>
        ) : null}

        <div className="mt-6">
          {syncing || loading ? (
            <div className="text-center py-16">
              <div className="w-8 h-8 border-2 border-primary-500 border-t-transparent rounded-full animate-spin mx-auto" />
              <p className="text-gray-400 mt-3 text-sm">
                {messages.loading}
              </p>
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-16">
              <span className="text-2xl text-orange-400" aria-hidden="true">◆</span>
              <p className="text-gray-400 mt-3">{messages.noResults}</p>
              <button
                onClick={clearFilters}
                className="mt-3 text-primary-600 text-sm hover:underline"
              >
                {messages.clear}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {filtered.slice(0, visibleCount).map((recipe) => (
                <RecipeCard
                  key={recipe.id}
                  recipe={recipe}
                  onClick={() => openRecipe(recipe)}
                  locked={Boolean(recipe.locked)}
                  messages={messages}
                />
              ))}
            </div>
          )}
          {!loading && filtered.length > visibleCount && (
            <div className="mt-8 flex justify-center">
              <button
                type="button"
                onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}
                className="border border-primary-500 bg-white px-7 py-3 text-sm font-semibold text-primary-700 transition-colors hover:bg-primary-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-400"
              >
                {messages.loadMore} · {Math.min(PAGE_SIZE, filtered.length - visibleCount)}
              </button>
            </div>
          )}
        </div>
        </>
        )}
      </main>

      <Footer messages={messages} language={language} />
      {googleTags ? <ConsentBanner language={language} /> : null}

      {viewRecipe && (
        <RecipeDetail
          recipe={viewRecipe}
          onClose={() => { setViewRecipeId(null); window.history.replaceState({}, '', baseQuery || window.location.pathname); }}
          onShare={share}
          saved={favoriteIds.includes(viewRecipe.id)}
          onToggleSave={playApp && !playPlans && !account.user ? undefined : toggleSave}
          messages={messages}
        />
      )}

      {(showPremium || linkedLockedRecipe) && (
        <PremiumGate
          onClose={() => {
            setShowPremium(false);
            if (new URLSearchParams(window.location.search).has('premium')) {
              window.history.replaceState({}, '', baseQuery || window.location.pathname);
            }
            if (linkedLockedRecipe) {
              setViewRecipeId(null);
              window.history.replaceState({}, '', window.location.pathname);
            }
          }}
          authenticated={Boolean(account.user)}
          onLoginRequest={(plan) => { setPendingPlan(plan || null); setShowAccount(true); }}
          onSubscribe={account.subscribe}
          onManageBilling={account.manageBilling}
          premium={account.premium}
          consumptionOnly={playApp && !playPlans}
          playPlans={playPlans}
          onPlayBuy={buyPlay}
          trialEligible={account.subscriptionStatus === 'inactive'}
          recipe={linkedLockedRecipe || premiumRecipe}
          totalCount={recipes.length}
          loading={account.actionLoading || playBusy}
          error={playError || account.error}
          messages={messages}
          language={language}
        />
      )}
      {showAccount && (
        <AccountDialog
          onClose={() => { setShowAccount(false); setPendingPlan(null); setPendingFavorite(null); }}
          allowRegistration={!playApp || Boolean(playPlans)}
          initialMode={pendingPlan || pendingFavorite ? 'register' : 'login'}
          onLogin={async (credentials) => {
            if (await account.login(credentials)) { setShowAccount(false); setPendingPlan(null); await savePending(); }
          }}
          language={language}
          onGoogle={CLIENT_ID && !playApp ? async (credential) => {
            const result = await account.google(credential);
            if (!result) return;
            setShowAccount(false);
            await savePending();
            const plan = pendingPlan;
            setPendingPlan(null);
            // A new account from Google starts the 7-day trial right away, like a new
            // account from the trial button (yearly plan, Black Friday price until 30.11).
            if (result.created) account.subscribe(plan || 'yearly');
          } : undefined}
          onRegister={async (details) => {
            if (!(await account.register(details))) return;
            setShowAccount(false);
            await savePending();
            const plan = pendingPlan;
            setPendingPlan(null);
            // New profile from the trial button: start the 7-day trial without a second click.
            if (plan && !playPlans) account.subscribe(plan);
          }}
          loading={account.actionLoading}
          error={account.error}
          messages={messages}
        />
      )}
      {toast && <div className="fixed bottom-6 left-1/2 z-[80] -translate-x-1/2 bg-stone-900 px-5 py-3 text-xs font-semibold uppercase tracking-[0.16em] text-white shadow-xl">{toast}</div>}
    </div>
  );
}

export default function App() {
  return (
    <GoogleOAuthProvider clientId={CLIENT_ID || 'google-client-id-not-configured'}>
      <RecipeApp />
    </GoogleOAuthProvider>
  );
}
