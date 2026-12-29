'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Clock,
  Coffee,
  Dices,
  Heart,
  NotebookPen,
  RefreshCw,
  Sparkles,
  Star,
  TrendingUp,
  Utensils,
} from 'lucide-react';
import { useShakeLab } from '@/context/ShakeLabContext';
import { F1CompositionBar } from '@/components/recipes/F1CompositionBar';
import { RecipeCard } from '@/components/recipes/RecipeCard';
import { RecipeVisualMedia } from '@/components/visuals/RecipeVisualMedia';
import {
  calculateRecipeNutritionAndCost,
  checkRecipePantryAvailability,
  getEmptyRecipeStats,
} from '@/lib/calculations';
import { CAFE_ROTATING_MESSAGES, tText } from '@/lib/i18n';
import { decSum, formatCurrency, roundCurrency } from '@/lib/math';
import {
  formatDateDisplay,
  formatDateTimeDisplay,
  getLocalDateString,
} from '@/lib/timezone';

type RecommendationTab =
  | 'for_you'
  | 'pantry_ready'
  | 'untried'
  | 'not_recent'
  | 'most_made'
  | 'recent_added'
  | 'seasonal';

export default function HomeDashboardPage() {
  const {
    state,
    ingredientsMap,
    recipeStatsMap,
    favouriteIds,
    toggleFavourite,
    openLogModal,
  } = useShakeLab();

  const lang = state.profile.language || 'en';
  const tz = state.profile.timezone || 'Asia/Kuala_Lumpur';
  const todayStr = getLocalDateString(new Date(), tz);
  const currentMonthPrefix = todayStr.slice(0, 7);

  const [featuredOffset, setFeaturedOffset] = useState(0);
  const [msgIndex, setMsgIndex] = useState(0);
  const [activeRecTab, setActiveRecTab] = useState<RecommendationTab>('for_you');

  // Surprise Me preference filters
  const [surprisePrefs, setSurprisePrefs] = useState({
    onlyPantryReady: false,
    onlyUntried: false,
    quickPrepOnly: false,
    flavourMode: 'any' as 'any' | 'vanilla' | 'latte' | 'mixed',
  });
  const [surprisePick, setSurprisePick] = useState<{
    recipeId: string;
    reason: string;
  } | null>(null);

  const publishedRecipes = useMemo(
    () => state.recipes.filter((r) => r.status === 'published'),
    [state.recipes]
  );

  // Precompute nutrition, cost, F1 type, and pantry readiness per recipe
  const enrichedRecipes = useMemo(() => {
    return publishedRecipes.map((recipe) => {
      const rIngs = state.recipe_ingredients.filter((ri) => ri.recipe_id === recipe.id);
      const estimates = calculateRecipeNutritionAndCost(
        rIngs,
        ingredientsMap,
        state.pantry_batches,
        1,
        recipe.servings
      );
      const pantryCheck = checkRecipePantryAvailability(
        rIngs,
        ingredientsMap,
        state.pantry_batches,
        1,
        todayStr
      );
      const stats = recipeStatsMap.get(recipe.id) ?? getEmptyRecipeStats(recipe.id);
      const f1Ings = rIngs.filter((ri) => ri.component_type === 'f1_flavour');
      const hasVanilla = f1Ings.some((f) => f.ingredient_id === 'ing-f1-vanilla');
      const hasLatte = f1Ings.some((f) => f.ingredient_id === 'ing-f1-latte');
      const f1Mode =
        f1Ings.length > 1
          ? 'mixed'
          : hasVanilla
          ? 'vanilla'
          : hasLatte
          ? 'latte'
          : 'other';

      const tagIds = state.recipe_tags
        .filter((rt) => rt.recipe_id === recipe.id)
        .map((rt) => rt.tag_id);

      return {
        recipe,
        rIngs,
        estimates,
        pantryCheck,
        stats,
        f1Ings,
        f1Mode,
        tagIds,
      };
    });
  }, [
    publishedRecipes,
    state.recipe_ingredients,
    state.pantry_batches,
    state.recipe_tags,
    ingredientsMap,
    recipeStatsMap,
    todayStr,
  ]);

  // Today's Shake selection (checks today's meal plan first, then cycles enriched recipes)
  const todaysPlannedItem = useMemo(
    () =>
      state.meal_plans.find(
        (mp) => mp.planned_date === todayStr && mp.status === 'planned'
      ) ?? null,
    [state.meal_plans, todayStr]
  );

  const todaysShake = useMemo(() => {
    if (enrichedRecipes.length === 0) return null;
    if (featuredOffset === 0 && todaysPlannedItem) {
      const planned = enrichedRecipes.find(
        (e) => e.recipe.id === todaysPlannedItem.recipe_id
      );
      if (planned) return planned;
    }
    // Deterministic daily rotation + user's "Choose Another" offset
    const daySeed = Number(todayStr.replace(/-/g, '')) || 1;
    const idx = (daySeed + featuredOffset) % enrichedRecipes.length;
    return enrichedRecipes[idx];
  }, [enrichedRecipes, featuredOffset, todaysPlannedItem, todayStr]);

  // Quick Dashboard Statistics (strictly derived from real records)
  const quickStats = useMemo(() => {
    const totalRecipes = publishedRecipes.length;
    const madeEntries = state.journal_entries.filter((e) => Boolean(e.prepared_at));
    const totalShakesMade = madeEntries.length;

    const triedSet = new Set(
      state.journal_entries
        .filter((e) => Boolean(e.prepared_at) || Boolean(e.consumed_at))
        .map((e) => e.recipe_id ?? e.recipe_snapshot.recipe_id)
        .filter(Boolean)
    );
    const uniqueRecipesTried = triedSet.size;

    const shakesThisMonth = madeEntries.filter((e) =>
      getLocalDateString(new Date(e.prepared_at!), tz).startsWith(currentMonthPrefix)
    ).length;

    const favCount = state.favourites.filter((f) =>
      publishedRecipes.some((r) => r.id === f.recipe_id)
    ).length;

    // Average cost: prefer recorded actual journal costs; fallback to estimated recipe average clearly labeled
    const recordedCosts = state.journal_entries
      .map((e) => e.actual_cost)
      .filter((c): c is number => c !== null && c >= 0);

    let avgCost: number | null = null;
    let avgCostIsEstimated = true;
    if (recordedCosts.length > 0) {
      avgCost = roundCurrency(decSum(recordedCosts) / recordedCosts.length);
      avgCostIsEstimated = false;
    } else {
      const estCosts = enrichedRecipes
        .map((e) => e.estimates.costPerServing.value)
        .filter((c): c is number => c !== null);
      if (estCosts.length > 0) {
        avgCost = roundCurrency(decSum(estCosts) / estCosts.length);
      }
    }

    return {
      totalRecipes,
      totalShakesMade,
      uniqueRecipesTried,
      shakesThisMonth,
      favCount,
      avgCost,
      avgCostIsEstimated,
    };
  }, [
    publishedRecipes,
    state.journal_entries,
    state.favourites,
    enrichedRecipes,
    tz,
    currentMonthPrefix,
  ]);

  // Smart Recommendation Lists with human explanations
  const recommendationLists = useMemo(() => {
    const forYou = [...enrichedRecipes]
      .map((item) => {
        let score = 0;
        let reason = 'Creative boutique café suggestion';
        if (item.pantryCheck.canMakeAll) {
          score += 30;
          reason = 'All ingredients currently in your Pantry';
        } else if (item.pantryCheck.missingCount === 1) {
          score += 18;
          reason = `Only missing 1 item (${item.pantryCheck.missingItems[0]?.ingredient.name_en})`;
        }
        if (favouriteIds.has(item.recipe.id)) {
          score += 20;
          reason = 'One of your starred Café Favourites';
        }
        if (item.stats.average_rating && item.stats.average_rating >= 4.5) {
          score += 15;
          reason = `High personal rating (★ ${item.stats.average_rating})`;
        }
        if (item.stats.times_made === 0 && score < 20) {
          score += 10;
          reason = `Untried ${
            item.f1Mode === 'mixed'
              ? 'Mixed Vanilla + Café Latte'
              : item.f1Mode === 'latte'
              ? 'Café Latte'
              : 'Vanilla'
          } blend`;
        }
        return { ...item, score, reason };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 8);

    const pantryReady = enrichedRecipes
      .filter((e) => e.pantryCheck.canMakeAll)
      .map((e) => ({
        ...e,
        reason: 'Ready to blend with your current Pantry stock',
      }))
      .slice(0, 8);

    const untried = enrichedRecipes
      .filter((e) => e.stats.times_made === 0 && e.stats.times_consumed === 0)
      .map((e) => ({
        ...e,
        reason: 'Waiting for its debut in your Breakfast Journal',
      }))
      .slice(0, 8);

    const notRecent = enrichedRecipes
      .filter((e) => e.stats.last_consumed_at !== null)
      .sort((a, b) =>
        (a.stats.last_consumed_at ?? '').localeCompare(b.stats.last_consumed_at ?? '')
      )
      .map((e) => ({
        ...e,
        reason: `Haven't enjoyed since ${formatDateDisplay(e.stats.last_consumed_at)}`,
      }))
      .slice(0, 8);

    const mostMade = enrichedRecipes
      .filter((e) => e.stats.times_made > 0)
      .sort((a, b) => b.stats.times_made - a.stats.times_made)
      .map((e) => ({
        ...e,
        reason: `Prepared ${e.stats.times_made} time(s)`,
      }))
      .slice(0, 8);

    const recentAdded = [...enrichedRecipes]
      .sort((a, b) => b.recipe.created_at.localeCompare(a.recipe.created_at))
      .map((e) => ({
        ...e,
        reason: `Added ${formatDateDisplay(e.recipe.created_at)}`,
      }))
      .slice(0, 8);

    const seasonal = enrichedRecipes
      .filter((e) => e.tagIds.includes('tag-seasonal'))
      .map((e) => ({
        ...e,
        reason: 'Seasonal & festive café special',
      }))
      .slice(0, 8);

    return {
      for_you: forYou,
      pantry_ready: pantryReady,
      untried,
      not_recent: notRecent,
      most_made: mostMade,
      recent_added: recentAdded,
      seasonal,
    };
  }, [enrichedRecipes, favouriteIds]);

  const handleSurpriseMe = () => {
    const candidates = enrichedRecipes.filter((item) => {
      if (surprisePrefs.onlyPantryReady && !item.pantryCheck.canMakeAll) return false;
      if (surprisePrefs.onlyUntried && item.stats.times_made > 0) return false;
      if (surprisePrefs.quickPrepOnly && item.recipe.preparation_time > 6) return false;
      if (
        surprisePrefs.flavourMode !== 'any' &&
        item.f1Mode !== surprisePrefs.flavourMode
      ) {
        return false;
      }
      return true;
    });

    const pool = candidates.length > 0 ? candidates : enrichedRecipes;
    if (pool.length === 0) return;

    const chosen = pool[Math.floor(Math.random() * pool.length)];
    const reasons: string[] = [];
    if (chosen.pantryCheck.canMakeAll) {
      reasons.push('all ingredients are ready in your Pantry');
    } else if (chosen.pantryCheck.missingCount === 1) {
      reasons.push(
        `you only need ${chosen.pantryCheck.missingItems[0]?.ingredient.name_en}`
      );
    }
    if (chosen.stats.times_made === 0) {
      reasons.push("you haven't tried this creative combination yet");
    } else if (chosen.stats.average_rating) {
      reasons.push(`you rated it ★ ${chosen.stats.average_rating}`);
    }
    reasons.push(`it takes just ${chosen.recipe.preparation_time} minutes`);

    setSurprisePick({
      recipeId: chosen.recipe.id,
      reason:
        candidates.length === 0
          ? `No exact match for all strict filters, so we picked a ${chosen.recipe.preparation_time}-min café special!`
          : `Recommended because ${reasons.join(', ')}.`,
    });
  };

  const surpriseEnriched = useMemo(
    () =>
      surprisePick
        ? enrichedRecipes.find((e) => e.recipe.id === surprisePick.recipeId) ?? null
        : null,
    [surprisePick, enrichedRecipes]
  );

  // Greeting by Kuala Lumpur hour
  const hourNow = Number(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: tz,
      hour: '2-digit',
      hour12: false,
    }).format(new Date())
  );
  const greetingEn =
    hourNow < 12
      ? 'Good morning'
      : hourNow < 18
      ? 'Good afternoon'
      : 'Good evening';
  const greetingZh = hourNow < 12 ? '早安' : hourNow < 18 ? '午安' : '晚安';

  const recentJournalEntries = useMemo(
    () =>
      [...state.journal_entries]
        .sort((a, b) =>
          (b.prepared_at ?? b.consumed_at ?? b.created_at).localeCompare(
            a.prepared_at ?? a.consumed_at ?? a.created_at
          )
        )
        .slice(0, 5),
    [state.journal_entries]
  );

  return (
    <div className="space-y-8 animate-cafe-in">
      {/* ==================== 1. WELCOME BANNER ==================== */}
      <section className="rounded-3xl bg-gradient-to-br from-white via-[#FCF9F4] to-cafe-vanilla/45 border border-cafe-border p-6 sm:p-8 shadow-cafe">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-cafe-latte">
              <Coffee className="w-3.5 h-3.5" />
              <span>{formatDateDisplay(todayStr, lang, tz)} · Personal Nutrition Café</span>
            </div>
            <h1 className="font-serif text-3xl sm:text-4xl font-bold text-cafe-text">
              {tText(lang, greetingEn, greetingZh)}, {state.profile.display_name}.
            </h1>
            <p className="text-sm text-cafe-muted max-w-2xl">
              {CAFE_ROTATING_MESSAGES[msgIndex % CAFE_ROTATING_MESSAGES.length][lang]}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setMsgIndex((i) => i + 1)}
              className="p-2.5 rounded-2xl border border-cafe-border bg-white text-cafe-muted hover:text-cafe-coffee transition-colors"
              title="Next café tip"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
            <Link
              href="/builder"
              className="inline-flex items-center gap-2 rounded-2xl border border-cafe-border bg-white px-4 py-2.5 text-sm font-semibold text-cafe-text hover:bg-cafe-bg transition-colors"
            >
              <Sparkles className="w-4 h-4 text-cafe-latte" />
              <span>{tText(lang, 'Create in Shake Lab', '特调新配方')}</span>
            </Link>
            <button
              type="button"
              onClick={() => openLogModal()}
              className="inline-flex items-center gap-2 rounded-2xl bg-cafe-coffee text-white px-5 py-2.5 text-sm font-semibold hover:bg-[#46342A] shadow-sm transition-colors"
            >
              <Utensils className="w-4 h-4" />
              <span>{tText(lang, 'Log a Shake', '记录一杯奶昔')}</span>
            </button>
          </div>
        </div>
      </section>

      {/* ==================== 2. TODAY'S SHAKE HERO ==================== */}
      {todaysShake && (
        <section className="rounded-3xl bg-white border border-cafe-border overflow-hidden shadow-cafe">
          <div className="grid grid-cols-1 lg:grid-cols-12">
            <div className="lg:col-span-5 bg-[#F6F1E9] flex items-center justify-center">
              <div className="w-full max-w-sm lg:max-w-none">
                <RecipeVisualMedia
                  recipe={todaysShake.recipe}
                  recipeImages={state.recipe_images}
                  recipeIngredients={todaysShake.rIngs}
                  ingredientsMap={ingredientsMap}
                />
              </div>
            </div>

            <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between space-y-6">
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-cafe-vanilla/80 px-3 py-1 text-xs font-semibold text-cafe-coffee">
                    <Sparkles className="w-3.5 h-3.5" />
                    {todaysPlannedItem && featuredOffset === 0
                      ? tText(lang, "Today's Planned Breakfast", '今日早餐计划')
                      : tText(lang, "Today's Café Feature", '今日主理人推荐')}
                  </span>
                  <div className="flex items-center gap-2 text-xs text-cafe-muted">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      {todaysShake.recipe.preparation_time} min
                    </span>
                    <span>·</span>
                    <span>{todaysShake.recipe.difficulty}</span>
                  </div>
                </div>

                <div>
                  <h2 className="font-serif text-3xl sm:text-4xl font-bold text-cafe-text">
                    {todaysShake.recipe.name_en}
                  </h2>
                  {todaysShake.recipe.name_zh && (
                    <p className="text-base font-medium text-cafe-latte mt-0.5">
                      {todaysShake.recipe.name_zh}
                    </p>
                  )}
                </div>

                <p className="text-sm text-cafe-muted leading-relaxed">
                  {todaysShake.recipe.description}
                </p>

                <F1CompositionBar
                  entries={todaysShake.f1Ings.map((f) => ({
                    ingredient_id: f.ingredient_id,
                    quantity: f.quantity,
                    unit: f.unit,
                  }))}
                  ingredientsMap={ingredientsMap}
                />

                {/* Nutrition & Cost Pill Strip */}
                <div className="grid grid-cols-3 gap-3">
                  <div className="rounded-2xl bg-cafe-bg p-3 border border-cafe-border/70">
                    <span className="block text-[11px] text-cafe-muted">
                      Est. Calories
                    </span>
                    <span className="text-base font-bold text-cafe-text">
                      {todaysShake.estimates.calories.value !== null
                        ? `~${todaysShake.estimates.calories.value} kcal`
                        : 'Unknown'}
                    </span>
                    {todaysShake.estimates.calories.status === 'incomplete' && (
                      <span className="block text-[10px] text-amber-700">
                        Partial estimate
                      </span>
                    )}
                  </div>

                  <div className="rounded-2xl bg-cafe-bg p-3 border border-cafe-border/70">
                    <span className="block text-[11px] text-cafe-muted">
                      Est. Protein
                    </span>
                    <span className="text-base font-bold text-cafe-text">
                      {todaysShake.estimates.protein.value !== null
                        ? `~${todaysShake.estimates.protein.value} g`
                        : 'Unknown'}
                    </span>
                  </div>

                  <div className="rounded-2xl bg-cafe-bg p-3 border border-cafe-border/70">
                    <span className="block text-[11px] text-cafe-muted">
                      Est. Cost
                    </span>
                    <span className="text-base font-bold text-cafe-coffee">
                      {formatCurrency(todaysShake.estimates.costPerServing.value)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() =>
                    openLogModal({
                      preselectedRecipeId: todaysShake.recipe.id,
                      mealPlanId:
                        todaysPlannedItem?.recipe_id === todaysShake.recipe.id
                          ? todaysPlannedItem.id
                          : null,
                    })
                  }
                  className="inline-flex items-center gap-2 rounded-2xl bg-cafe-coffee text-white px-5 py-3 text-sm font-semibold hover:bg-[#46342A] transition-colors shadow-sm"
                >
                  <Utensils className="w-4 h-4" />
                  <span>{tText(lang, 'Make This Shake', '制作这杯奶昔')}</span>
                </button>

                <Link
                  href={`/recipes/${todaysShake.recipe.id}`}
                  className="inline-flex items-center gap-2 rounded-2xl border border-cafe-border bg-white px-5 py-3 text-sm font-semibold text-cafe-text hover:bg-cafe-bg transition-colors"
                >
                  <span>{tText(lang, 'View Recipe', '查看完整配方')}</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>

                <button
                  type="button"
                  onClick={() => setFeaturedOffset((n) => n + 1)}
                  className="inline-flex items-center gap-1.5 rounded-2xl border border-cafe-border bg-cafe-bg px-4 py-3 text-sm font-medium text-cafe-muted hover:text-cafe-text transition-colors"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>{tText(lang, 'Choose Another', '换一杯看看')}</span>
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ==================== 3. QUICK STATISTICS ==================== */}
      <section className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
        {[
          {
            label: tText(lang, 'Total Recipes', '食谱总数'),
            value: String(quickStats.totalRecipes),
            sub: 'Active in library',
          },
          {
            label: tText(lang, 'Shakes Made', '累计制作'),
            value: String(quickStats.totalShakesMade),
            sub: 'Recorded in journal',
          },
          {
            label: tText(lang, 'Unique Tried', '已解锁配方'),
            value: `${quickStats.uniqueRecipesTried} / ${quickStats.totalRecipes}`,
            sub: 'Distinct flavours',
          },
          {
            label: tText(lang, 'Made This Month', '本月制作'),
            value: String(quickStats.shakesThisMonth),
            sub: currentMonthPrefix,
          },
          {
            label: tText(lang, 'Favourites', '收藏最爱'),
            value: String(quickStats.favCount),
            sub: 'Starred glasses',
          },
          {
            label: tText(lang, 'Avg Cost / Glass', '平均每杯成本'),
            value: formatCurrency(quickStats.avgCost),
            sub: quickStats.avgCostIsEstimated ? 'Menu est. average' : 'Logged actual avg',
          },
        ].map((card) => (
          <div
            key={card.label}
            className="rounded-3xl bg-white border border-cafe-border p-4 shadow-cafe space-y-1"
          >
            <span className="block text-xs font-medium text-cafe-muted">
              {card.label}
            </span>
            <span className="block font-serif text-2xl font-bold text-cafe-text">
              {card.value}
            </span>
            <span className="block text-[11px] text-cafe-latte">{card.sub}</span>
          </div>
        ))}
      </section>

      {/* ==================== 4. SURPRISE ME BARISTA CONCIERGE ==================== */}
      <section className="rounded-3xl bg-gradient-to-r from-[#F4E8D4]/65 via-white to-[#E9BCC8]/25 border border-cafe-border p-6 shadow-cafe space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-cafe-coffee">
              <Dices className="w-4 h-4" />
              <span>Surprise Me · Smart Barista Picker</span>
            </div>
            <h2 className="font-serif text-2xl font-bold text-cafe-text mt-0.5">
              {tText(
                lang,
                'Can’t decide what to blend tomorrow morning?',
                '拿不定主意喝哪一杯？让吧台为你挑一款'
              )}
            </h2>
          </div>

          <button
            type="button"
            onClick={handleSurpriseMe}
            className="inline-flex items-center justify-center gap-2 rounded-2xl bg-cafe-coffee text-white px-5 py-2.5 text-sm font-semibold hover:bg-[#46342A] transition-colors shrink-0 shadow-sm"
          >
            <Dices className="w-4 h-4" />
            <span>{tText(lang, 'Surprise Me!', '随机推荐一杯')}</span>
          </button>
        </div>

        {/* Preference Chips */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              setSurprisePrefs((p) => ({ ...p, onlyPantryReady: !p.onlyPantryReady }))
            }
            className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
              surprisePrefs.onlyPantryReady
                ? 'bg-cafe-coffee text-white border-cafe-coffee'
                : 'bg-white text-cafe-text border-cafe-border'
            }`}
          >
            Available Pantry Ingredients
          </button>
          <button
            type="button"
            onClick={() =>
              setSurprisePrefs((p) => ({ ...p, onlyUntried: !p.onlyUntried }))
            }
            className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
              surprisePrefs.onlyUntried
                ? 'bg-cafe-coffee text-white border-cafe-coffee'
                : 'bg-white text-cafe-text border-cafe-border'
            }`}
          >
            Not Yet Tried
          </button>
          <button
            type="button"
            onClick={() =>
              setSurprisePrefs((p) => ({ ...p, quickPrepOnly: !p.quickPrepOnly }))
            }
            className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
              surprisePrefs.quickPrepOnly
                ? 'bg-cafe-coffee text-white border-cafe-coffee'
                : 'bg-white text-cafe-text border-cafe-border'
            }`}
          >
            Quick Prep (≤ 6 min)
          </button>
          {(['any', 'vanilla', 'latte', 'mixed'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setSurprisePrefs((p) => ({ ...p, flavourMode: mode }))}
              className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                surprisePrefs.flavourMode === mode
                  ? 'bg-cafe-latte text-white border-cafe-latte'
                  : 'bg-white text-cafe-muted border-cafe-border'
              }`}
            >
              {mode === 'any'
                ? 'Any F1 Blend'
                : mode === 'vanilla'
                ? 'Pure Vanilla'
                : mode === 'latte'
                ? 'Pure Café Latte'
                : 'Mixed F1 Ratio'}
            </button>
          ))}
        </div>

        {/* Surprise Result Card */}
        {surpriseEnriched && surprisePick && (
          <div className="rounded-2xl bg-white border border-cafe-border p-4 flex flex-col sm:flex-row items-center gap-4 animate-cafe-in">
            <div className="w-24 aspect-[4/5] rounded-xl overflow-hidden border border-cafe-border shrink-0">
              <RecipeVisualMedia
                recipe={surpriseEnriched.recipe}
                recipeImages={state.recipe_images}
                recipeIngredients={surpriseEnriched.rIngs}
                ingredientsMap={ingredientsMap}
                showProvenanceBadge={false}
              />
            </div>
            <div className="flex-1 min-w-0 space-y-1.5 text-center sm:text-left">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-cafe-coffee bg-cafe-vanilla/70 px-2.5 py-0.5 rounded-full">
                <Sparkles className="w-3 h-3" />
                <span>{surprisePick.reason}</span>
              </div>
              <h3 className="font-serif text-2xl font-bold text-cafe-text">
                {surpriseEnriched.recipe.name_en}{' '}
                <span className="text-base font-sans font-normal text-cafe-latte">
                  {surpriseEnriched.recipe.name_zh}
                </span>
              </h3>
              <p className="text-xs text-cafe-muted">
                {surpriseEnriched.recipe.description}
              </p>
            </div>
            <div className="flex sm:flex-col gap-2 shrink-0">
              <button
                type="button"
                onClick={() =>
                  openLogModal({ preselectedRecipeId: surpriseEnriched.recipe.id })
                }
                className="px-4 py-2 rounded-xl bg-cafe-coffee text-white text-xs font-semibold hover:bg-[#46342A]"
              >
                Make This
              </button>
              <Link
                href={`/recipes/${surpriseEnriched.recipe.id}`}
                className="px-4 py-2 rounded-xl border border-cafe-border text-center text-xs font-semibold text-cafe-text hover:bg-cafe-bg"
              >
                Details
              </Link>
            </div>
          </div>
        )}
      </section>

      {/* ==================== 5. SMART RECOMMENDATIONS ==================== */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-serif text-2xl font-bold text-cafe-text">
              {tText(lang, 'Curated Café Shelves', '精选灵感书架')}
            </h2>
            <p className="text-xs text-cafe-muted">
              Personalised shelves adapted to your Pantry, F1 flavours, and Journal history
            </p>
          </div>
          <Link
            href="/recipes"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-cafe-coffee hover:underline"
          >
            <span>Browse all {publishedRecipes.length} recipes</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* Shelf Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {(
            [
              ['for_you', 'Recommended for You'],
              ['pantry_ready', `Available Ingredients (${recommendationLists.pantry_ready.length})`],
              ['untried', 'Haven’t Tried Yet'],
              ['seasonal', 'Seasonal Specials'],
              ['most_made', 'Most Frequently Made'],
              ['not_recent', 'Not Made Recently'],
              ['recent_added', 'Recently Added'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setActiveRecTab(key)}
              className={`px-3.5 py-2 rounded-2xl text-xs font-semibold whitespace-nowrap border transition-colors ${
                activeRecTab === key
                  ? 'bg-cafe-coffee text-white border-cafe-coffee'
                  : 'bg-white text-cafe-muted border-cafe-border hover:text-cafe-text'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {recommendationLists[activeRecTab].length === 0 ? (
          <div className="rounded-3xl bg-white border border-cafe-border p-8 text-center space-y-2">
            <p className="font-serif text-xl font-semibold text-cafe-text">
              Nothing on this shelf yet
            </p>
            <p className="text-xs text-cafe-muted max-w-md mx-auto">
              {activeRecTab === 'most_made' || activeRecTab === 'not_recent'
                ? 'Log your first shake in your Breakfast Journal and your personal frequency shelves will populate automatically.'
                : 'Add ingredients to your Pantry or explore the full Recipe Library.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 xl:gap-5">
            {recommendationLists[activeRecTab].map((item) => (
              <RecipeCard
                key={item.recipe.id}
                recipe={item.recipe}
                recipeIngredients={item.rIngs}
                recipeImages={state.recipe_images}
                ingredientsMap={ingredientsMap}
                stats={item.stats}
                estimates={item.estimates}
                isFavourite={favouriteIds.has(item.recipe.id)}
                canMakeFromPantry={item.pantryCheck.canMakeAll}
                recommendationReason={item.reason}
                onToggleFavourite={toggleFavourite}
                onMakeShake={(id) => openLogModal({ preselectedRecipeId: id })}
              />
            ))}
          </div>
        )}
      </section>

      {/* ==================== 6. RECENT ACTIVITY ==================== */}
      <section className="rounded-3xl bg-white border border-cafe-border p-6 shadow-cafe space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-cafe-vanilla/70 text-cafe-coffee flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-serif text-2xl font-bold text-cafe-text">
                {tText(lang, 'Recent Café Activity', '近期奶昔手帐')}
              </h2>
              <p className="text-xs text-cafe-muted">
                Your latest prepared shakes, tasting ratings, and recipe modifications
              </p>
            </div>
          </div>

          <Link
            href="/journal"
            className="text-xs font-semibold text-cafe-coffee hover:underline"
          >
            Open Journal →
          </Link>
        </div>

        {recentJournalEntries.length === 0 ? (
          <div className="rounded-2xl bg-cafe-bg/70 border border-dashed border-cafe-border p-8 text-center space-y-3">
            <NotebookPen className="w-7 h-7 text-cafe-latte mx-auto" />
            <div className="space-y-1">
              <p className="font-serif text-lg font-semibold text-cafe-text">
                Your Breakfast Journal is fresh and ready
              </p>
              <p className="text-xs text-cafe-muted max-w-md mx-auto">
                We never pre-fill fake consumption records. Click &ldquo;Make This Shake&rdquo;
                on any recipe whenever you blend your first glass!
              </p>
            </div>
            <button
              type="button"
              onClick={() => openLogModal()}
              className="inline-flex items-center gap-2 rounded-xl bg-cafe-coffee text-white px-4 py-2 text-xs font-semibold hover:bg-[#46342A]"
            >
              <Utensils className="w-3.5 h-3.5" />
              <span>Log Your First Shake</span>
            </button>
          </div>
        ) : (
          <div className="divide-y divide-cafe-border/70">
            {recentJournalEntries.map((entry) => (
              <div
                key={entry.id}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-serif text-lg font-semibold text-cafe-text">
                      {entry.recipe_snapshot.name_en}
                    </span>
                    <span className="text-xs text-cafe-latte">
                      {entry.recipe_snapshot.name_zh}
                    </span>
                    {entry.overall_rating && (
                      <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-cafe-coffee bg-cafe-vanilla/60 px-2 py-0.5 rounded-full">
                        <Star className="w-3 h-3 fill-[#E5A93B] text-[#E5A93B]" />
                        {entry.overall_rating}.0
                      </span>
                    )}
                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-cafe-bg border border-cafe-border text-cafe-muted">
                      {entry.prepared_at && entry.consumed_at
                        ? 'Made & Consumed'
                        : entry.prepared_at
                        ? 'Prepared (Unconsumed)'
                        : 'Consumed'}
                    </span>
                  </div>
                  {entry.modifications_notes && (
                    <p className="text-xs text-cafe-coffee">
                      Modification: {entry.modifications_notes}
                    </p>
                  )}
                  {entry.notes && (
                    <p className="text-xs text-cafe-muted line-clamp-1">{entry.notes}</p>
                  )}
                </div>

                <div className="text-xs text-cafe-muted shrink-0">
                  {formatDateTimeDisplay(
                    entry.consumed_at ?? entry.prepared_at ?? entry.created_at,
                    lang,
                    tz
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
