'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  BarChart3,
  Coins,
  Flame,
  Info,
  Sparkles,
  Star,
  Utensils,
} from 'lucide-react';
import { useShakeLab } from '@/context/ShakeLabContext';
import {
  calculateRecipeNutritionAndCost,
  getEmptyRecipeStats,
} from '@/lib/calculations';
import { CATEGORY_LABELS, tText } from '@/lib/i18n';
import { decAdd, decDiv, decSum, formatCurrency, roundCurrency } from '@/lib/math';
import { getLocalDateString } from '@/lib/timezone';

type DateRangeKey = '7d' | '30d' | 'month' | '90d' | 'all';

const PIE_FALLBACK_COLOURS = [
  '#D9C2A3',
  '#8C684F',
  '#E9BCC8',
  '#B9C7A5',
  '#D7C8E8',
  '#F5D68A',
];

export default function AnalyticsPage() {
  const { state, ingredientsMap, recipeStatsMap, openLogModal } = useShakeLab();

  const lang = state.profile.language || 'en';
  const tz = state.profile.timezone || 'Asia/Kuala_Lumpur';
  const todayStr = getLocalDateString(new Date(), tz);

  const [range, setRange] = useState<DateRangeKey>('all');

  const cutoffDateStr = useMemo(() => {
    if (range === 'all') return '0000-01-01';
    if (range === 'month') return `${todayStr.slice(0, 7)}-01`;
    const days = range === '7d' ? 7 : range === '30d' ? 30 : 90;
    const d = new Date(`${todayStr}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() - days);
    return d.toISOString().slice(0, 10);
  }, [range, todayStr]);

  const entriesInRange = useMemo(() => {
    return state.journal_entries.filter((je) => {
      const ts = je.prepared_at ?? je.consumed_at ?? je.created_at;
      const localD = getLocalDateString(new Date(ts), tz);
      return localD >= cutoffDateStr;
    });
  }, [state.journal_entries, cutoffDateStr, tz]);

  // 1. Consumption & Recipe Leaderboards
  const consumptionStats = useMemo(() => {
    const madeEntries = entriesInRange.filter((e) => Boolean(e.prepared_at));
    const consumedEntries = entriesInRange.filter((e) => Boolean(e.consumed_at));

    const publishedRecipes = state.recipes.filter((r) => r.status === 'published');
    const triedIdsAllTime = new Set(
      state.journal_entries
        .filter((e) => e.prepared_at || e.consumed_at)
        .map((e) => e.recipe_id ?? e.recipe_snapshot.recipe_id)
        .filter(Boolean)
    );

    const untriedRecipes = publishedRecipes.filter(
      (r) => !triedIdsAllTime.has(r.id)
    );

    // Monthly consumption chart data
    const monthBuckets = new Map<string, { month: string; made: number; consumed: number }>();
    for (const je of entriesInRange) {
      const dStr = getLocalDateString(
        new Date(je.prepared_at ?? je.consumed_at ?? je.created_at),
        tz
      );
      const ym = dStr.slice(0, 7);
      const cur = monthBuckets.get(ym) ?? { month: ym, made: 0, consumed: 0 };
      if (je.prepared_at) cur.made += 1;
      if (je.consumed_at) cur.consumed += 1;
      monthBuckets.set(ym, cur);
    }

    const monthlyTrend = Array.from(monthBuckets.values()).sort((a, b) =>
      a.month.localeCompare(b.month)
    );

    const recipeRanks = publishedRecipes.map((r) => ({
      recipe: r,
      stats: recipeStatsMap.get(r.id) ?? getEmptyRecipeStats(r.id),
    }));

    const mostMade = [...recipeRanks]
      .filter((x) => x.stats.times_made > 0)
      .sort((a, b) => b.stats.times_made - a.stats.times_made)
      .slice(0, 5);

    const leastMadeTried = [...recipeRanks]
      .filter((x) => x.stats.times_made > 0)
      .sort((a, b) => a.stats.times_made - b.stats.times_made)
      .slice(0, 5);

    const highestRated = [...recipeRanks]
      .filter((x) => x.stats.average_rating !== null)
      .sort((a, b) => (b.stats.average_rating ?? 0) - (a.stats.average_rating ?? 0))
      .slice(0, 5);

    return {
      totalMade: madeEntries.length,
      totalConsumed: consumedEntries.length,
      uniqueTriedCount: triedIdsAllTime.size,
      untriedCount: untriedRecipes.length,
      untriedSample: untriedRecipes.slice(0, 6),
      monthlyTrend,
      mostMade,
      leastMadeTried,
      highestRated,
    };
  }, [entriesInRange, state.recipes, state.journal_entries, recipeStatsMap, tz]);

  // 2. Flavour & Ingredient Category Analytics
  const flavourAnalytics = useMemo(() => {
    const entryIdSet = new Set(entriesInRange.map((e) => e.id));
    const f1ScoopsByFlavour = new Map<
      string,
      { name: string; scoops: number; color: string }
    >();
    const comboCounts = new Map<string, number>();
    const categoryUsageCounts = new Map<string, number>();

    for (const entry of entriesInRange) {
      const f1s = entry.recipe_snapshot.f1_summary ?? [];
      if (f1s.length > 0) {
        const comboLabel = f1s
          .map((f) => `${f.quantity} ${f.name_en}`)
          .join(' + ');
        comboCounts.set(comboLabel, (comboCounts.get(comboLabel) ?? 0) + 1);
      }
      for (const f of f1s) {
        const cur = f1ScoopsByFlavour.get(f.name_en) ?? {
          name: f.name_en,
          scoops: 0,
          color:
            f.name_en.toLowerCase().includes('vanilla')
              ? '#E2C799'
              : f.accent_color || '#B99A80',
        };
        cur.scoops = decAdd(cur.scoops, f.quantity, 2);
        f1ScoopsByFlavour.set(f.name_en, cur);
      }
    }

    for (const ji of state.journal_ingredients) {
      if (!entryIdSet.has(ji.journal_entry_id)) continue;
      const cat = ji.ingredient_snapshot.category;
      if (cat === 'other') continue;
      const label = CATEGORY_LABELS[cat]?.en ?? cat;
      categoryUsageCounts.set(label, (categoryUsageCounts.get(label) ?? 0) + 1);
    }

    return {
      f1ChartData: Array.from(f1ScoopsByFlavour.values()),
      popularCombos: Array.from(comboCounts.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5),
      popularCategories: Array.from(categoryUsageCounts.entries())
        .map(([category, count]) => ({ category, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 6),
    };
  }, [entriesInRange, state.journal_ingredients]);

  // 3. Cost Analytics (Strictly separates Actual Pantry Purchases from Estimated Shake Consumption)
  const costAnalytics = useMemo(() => {
    const batchesInRange = state.pantry_batches.filter(
      (b) => b.purchase_date >= cutoffDateStr && b.purchase_price !== null
    );
    const totalActualPurchaseSpend = roundCurrency(
      decSum(batchesInRange.map((b) => b.purchase_price ?? 0))
    );

    const entryIdSet = new Set(entriesInRange.map((e) => e.id));
    let estimatedConsumptionTotal = 0;
    const costByCategory = new Map<string, number>();

    for (const ji of state.journal_ingredients) {
      if (!entryIdSet.has(ji.journal_entry_id)) continue;
      const c = ji.ingredient_snapshot.unit_cost_myr;
      if (c !== null && c > 0) {
        estimatedConsumptionTotal = decAdd(estimatedConsumptionTotal, c, 2);
        const catLabel =
          CATEGORY_LABELS[ji.ingredient_snapshot.category]?.en ?? 'Other';
        costByCategory.set(
          catLabel,
          decAdd(costByCategory.get(catLabel) ?? 0, c, 2)
        );
      }
    }

    const avgLoggedCost =
      entriesInRange.length > 0
        ? roundCurrency(estimatedConsumptionTotal / entriesInRange.length)
        : null;

    // Most economical recipes in the library (always available even before logging!)
    const economicalRecipes = state.recipes
      .filter((r) => r.status === 'published')
      .map((r) => {
        const rIngs = state.recipe_ingredients.filter((ri) => ri.recipe_id === r.id);
        const est = calculateRecipeNutritionAndCost(
          rIngs,
          ingredientsMap,
          state.pantry_batches,
          1,
          r.servings
        );
        return {
          recipe: r,
          cost: est.costPerServing.value,
          calories: est.calories.value,
          protein: est.protein.value,
        };
      })
      .filter((x) => x.cost !== null)
      .sort((a, b) => (a.cost ?? 999) - (b.cost ?? 999))
      .slice(0, 6);

    return {
      totalActualPurchaseSpend,
      estimatedConsumptionTotal: roundCurrency(estimatedConsumptionTotal),
      avgLoggedCost,
      categoryCostBreakdown: Array.from(costByCategory.entries())
        .map(([name, cost]) => ({ name, cost: roundCurrency(cost) }))
        .sort((a, b) => b.cost - a.cost),
      economicalRecipes,
    };
  }, [
    state.pantry_batches,
    state.journal_ingredients,
    state.recipes,
    state.recipe_ingredients,
    ingredientsMap,
    entriesInRange,
    cutoffDateStr,
  ]);

  // 4. Nutrition Analytics (Consumed shakes only, honest averages)
  const nutritionAnalytics = useMemo(() => {
    const consumedEntries = entriesInRange.filter((e) => Boolean(e.consumed_at));
    if (consumedEntries.length === 0) return null;

    let calTotal = 0;
    let protTotal = 0;
    let carbTotal = 0;
    let fibreTotal = 0;
    let validCount = 0;

    for (const entry of consumedEntries) {
      const jIngs = state.journal_ingredients.filter(
        (ji) => ji.journal_entry_id === entry.id
      );
      if (jIngs.length === 0) continue;

      const cals = jIngs
        .map((j) => j.ingredient_snapshot.calories_est)
        .filter((v): v is number => v !== null);
      const prots = jIngs
        .map((j) => j.ingredient_snapshot.protein_est)
        .filter((v): v is number => v !== null);
      const carbs = jIngs
        .map((j) => j.ingredient_snapshot.carbs_est)
        .filter((v): v is number => v !== null);
      const fibres = jIngs
        .map((j) => j.ingredient_snapshot.fibre_est)
        .filter((v): v is number => v !== null);

      if (cals.length > 0 && prots.length > 0) {
        calTotal += decSum(cals) / (entry.servings || 1);
        protTotal += decSum(prots) / (entry.servings || 1);
        carbTotal += decSum(carbs) / (entry.servings || 1);
        fibreTotal += decSum(fibres) / (entry.servings || 1);
        validCount += 1;
      }
    }

    if (validCount === 0) return null;

    return {
      shakeCount: validCount,
      avgCalories: decDiv(calTotal, validCount, 0),
      avgProtein: decDiv(protTotal, validCount, 1),
      avgCarbs: decDiv(carbTotal, validCount, 1),
      avgFibre: decDiv(fibreTotal, validCount, 1),
    };
  }, [entriesInRange, state.journal_ingredients]);

  return (
    <div className="space-y-8 animate-cafe-in">
      {/* Header & Date Range Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-cafe-text">
            {tText(lang, 'Personal Café Analytics', '奶昔习惯与成本洞察')}
          </h1>
          <p className="text-sm text-cafe-muted">
            Consumption habits, Formula 1 scoop ratios, actual vs estimated MYR spending,
            and shake nutrition
          </p>
        </div>

        <div className="inline-flex rounded-2xl border border-cafe-border bg-white p-1 self-start">
          {(
            [
              ['7d', '7 Days'],
              ['30d', '30 Days'],
              ['month', 'This Month'],
              ['90d', '90 Days'],
              ['all', 'All Time'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setRange(key)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                range === key
                  ? 'bg-cafe-coffee text-white'
                  : 'text-cafe-muted hover:text-cafe-text'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Top KPI Cards */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-3xl bg-white border border-cafe-border p-5 shadow-cafe">
          <span className="text-xs text-cafe-muted">Shakes Prepared / Consumed</span>
          <div className="font-serif text-3xl font-bold text-cafe-text mt-1">
            {consumptionStats.totalMade}{' '}
            <span className="text-lg font-sans font-medium text-cafe-latte">
              made · {consumptionStats.totalConsumed} consumed
            </span>
          </div>
        </div>

        <div className="rounded-3xl bg-white border border-cafe-border p-5 shadow-cafe">
          <span className="text-xs text-cafe-muted">Menu Exploration</span>
          <div className="font-serif text-3xl font-bold text-cafe-text mt-1">
            {consumptionStats.uniqueTriedCount}{' '}
            <span className="text-sm font-sans font-normal text-cafe-muted">
              tried · {consumptionStats.untriedCount} untried
            </span>
          </div>
        </div>

        <div className="rounded-3xl bg-white border border-cafe-border p-5 shadow-cafe">
          <span className="text-xs text-cafe-muted">
            Actual Pantry Purchases (In Range)
          </span>
          <div className="font-serif text-3xl font-bold text-cafe-coffee mt-1">
            {formatCurrency(costAnalytics.totalActualPurchaseSpend)}
          </div>
          <span className="text-[11px] text-cafe-muted">
            Canisters &amp; groceries bought
          </span>
        </div>

        <div className="rounded-3xl bg-white border border-cafe-border p-5 shadow-cafe">
          <span className="text-xs text-cafe-muted">
            Est. Consumed Shake Cost
          </span>
          <div className="font-serif text-3xl font-bold text-cafe-text mt-1">
            {formatCurrency(costAnalytics.estimatedConsumptionTotal)}
          </div>
          <span className="text-[11px] text-cafe-latte">
            {costAnalytics.avgLoggedCost !== null
              ? `Avg ${formatCurrency(costAnalytics.avgLoggedCost)} / logged shake`
              : 'Log shakes to compute breakfast average'}
          </span>
        </div>
      </section>

      {/* Honest Empty State for Consumption Charts when 0 Shakes Logged */}
      {entriesInRange.length === 0 ? (
        <section className="rounded-3xl bg-white border border-cafe-border p-10 text-center space-y-3 shadow-cafe">
          <BarChart3 className="w-8 h-8 text-cafe-latte mx-auto" />
          <h2 className="font-serif text-2xl font-bold text-cafe-text">
            No Shake Logs in This Period Yet
          </h2>
          <p className="text-sm text-cafe-muted max-w-lg mx-auto">
            My Shake Lab never displays fabricated consumption graphs. Once you log your
            shakes, your Formula 1 flavour scoop breakdown, monthly trends, and average
            breakfast nutrition will render right here!
          </p>
          <button
            type="button"
            onClick={() => openLogModal()}
            className="inline-flex items-center gap-2 rounded-2xl bg-cafe-coffee text-white px-5 py-2.5 text-xs font-semibold"
          >
            <Utensils className="w-3.5 h-3.5" />
            <span>Log a Shake Now</span>
          </button>
        </section>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Monthly Consumption Bar Chart */}
          <section className="lg:col-span-7 rounded-3xl bg-white border border-cafe-border p-6 shadow-cafe space-y-4">
            <h2 className="font-serif text-2xl font-bold text-cafe-text">
              Monthly Preparation &amp; Consumption Trend
            </h2>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={consumptionStats.monthlyTrend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EAE3DB" />
                  <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#827870' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#827870' }} />
                  <Tooltip />
                  <Bar
                    dataKey="made"
                    name="Shakes Made"
                    fill="#B99A80"
                    radius={[8, 8, 0, 0]}
                  />
                  <Bar
                    dataKey="consumed"
                    name="Shakes Consumed"
                    fill="#594437"
                    radius={[8, 8, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* Formula 1 Flavour Scoop Breakdown Pie Chart */}
          <section className="lg:col-span-5 rounded-3xl bg-white border border-cafe-border p-6 shadow-cafe space-y-4">
            <h2 className="font-serif text-2xl font-bold text-cafe-text">
              Formula 1 Scoop Usage by Flavour
            </h2>
            {flavourAnalytics.f1ChartData.length === 0 ? (
              <p className="text-xs text-cafe-muted">No F1 scoops logged in range.</p>
            ) : (
              <>
                <div className="h-52 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={flavourAnalytics.f1ChartData}
                        dataKey="scoops"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={45}
                        outerRadius={78}
                        paddingAngle={3}
                      >
                        {flavourAnalytics.f1ChartData.map((entry, idx) => (
                          <Cell
                            key={entry.name}
                            fill={
                              entry.color ||
                              PIE_FALLBACK_COLOURS[idx % PIE_FALLBACK_COLOURS.length]
                            }
                            stroke="#594437"
                            strokeOpacity={0.2}
                          />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>

                <div className="space-y-1.5">
                  {flavourAnalytics.f1ChartData.map((f) => (
                    <div
                      key={f.name}
                      className="flex items-center justify-between text-xs"
                    >
                      <span className="flex items-center gap-2 font-medium text-cafe-text">
                        <span
                          className="w-3 h-3 rounded-full border border-black/15"
                          style={{ backgroundColor: f.color }}
                        />
                        {f.name}
                      </span>
                      <span className="font-bold text-cafe-coffee">
                        {f.scoops} scoops
                      </span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </section>
        </div>
      )}

      {/* Popular Combinations, Nutrition Summary & Cost Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Popular Flavour Combos & Ingredient Categories */}
        <section className="rounded-3xl bg-white border border-cafe-border p-6 shadow-cafe space-y-4">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-cafe-latte" />
            <h2 className="font-serif text-xl font-bold text-cafe-text">
              Favourite F1 Ratios &amp; Categories
            </h2>
          </div>

          {flavourAnalytics.popularCombos.length === 0 ? (
            <p className="text-xs text-cafe-muted">
              Your favourite F1 blend ratios will appear after logging shakes.
            </p>
          ) : (
            <div className="space-y-2">
              {flavourAnalytics.popularCombos.map(([combo, cnt]) => (
                <div
                  key={combo}
                  className="flex items-center justify-between rounded-xl bg-cafe-bg px-3 py-2 text-xs"
                >
                  <span className="font-medium text-cafe-text">{combo}</span>
                  <span className="font-bold text-cafe-coffee">{cnt}x</span>
                </div>
              ))}
            </div>
          )}

          {flavourAnalytics.popularCategories.length > 0 && (
            <div className="pt-2 border-t border-cafe-border space-y-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-cafe-muted">
                Top Ingredient Categories Used
              </span>
              {flavourAnalytics.popularCategories.map((c) => (
                <div
                  key={c.category}
                  className="flex items-center justify-between text-xs"
                >
                  <span className="text-cafe-text">{c.category}</span>
                  <span className="font-semibold text-cafe-latte">{c.count} uses</span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Most Economical Recipes Leaderboard */}
        <section className="rounded-3xl bg-white border border-cafe-border p-6 shadow-cafe space-y-4">
          <div className="flex items-center gap-2">
            <Coins className="w-4 h-4 text-cafe-latte" />
            <h2 className="font-serif text-xl font-bold text-cafe-text">
              Most Economical Menu Glasses
            </h2>
          </div>
          <p className="text-xs text-cafe-muted">
            Estimated cost per serving based on your Pantry &amp; Malaysian reference
            prices
          </p>
          <div className="divide-y divide-cafe-border/60">
            {costAnalytics.economicalRecipes.map((item) => (
              <div
                key={item.recipe.id}
                className="py-2.5 flex items-center justify-between gap-2 text-xs"
              >
                <Link
                  href={`/recipes/${item.recipe.id}`}
                  className="font-semibold text-cafe-text hover:text-cafe-coffee truncate"
                >
                  {item.recipe.name_en}{' '}
                  <span className="text-cafe-muted font-normal">
                    {item.recipe.name_zh}
                  </span>
                </Link>
                <span className="font-bold text-cafe-coffee shrink-0">
                  {formatCurrency(item.cost)}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* Shake Nutrition Averages & Responsible Disclaimer */}
        <section className="rounded-3xl bg-white border border-cafe-border p-6 shadow-cafe flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <Flame className="w-4 h-4 text-cafe-latte" />
              <h2 className="font-serif text-xl font-bold text-cafe-text">
                Average Shake Nutrition
              </h2>
            </div>

            {!nutritionAnalytics ? (
              <p className="text-xs text-cafe-muted leading-relaxed">
                Log consumed shakes to calculate your personal average estimated protein,
                calories, carbohydrates, and fibre per glass.
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-2xl bg-cafe-bg p-3 border border-cafe-border">
                  <span className="block text-[11px] text-cafe-muted">
                    Avg Est. Protein
                  </span>
                  <span className="text-lg font-bold text-cafe-coffee">
                    ~{nutritionAnalytics.avgProtein} g
                  </span>
                </div>
                <div className="rounded-2xl bg-cafe-bg p-3 border border-cafe-border">
                  <span className="block text-[11px] text-cafe-muted">
                    Avg Est. Calories
                  </span>
                  <span className="text-lg font-bold text-cafe-text">
                    ~{nutritionAnalytics.avgCalories} kcal
                  </span>
                </div>
                <div className="rounded-2xl bg-cafe-bg p-3 border border-cafe-border">
                  <span className="block text-[11px] text-cafe-muted">
                    Avg Est. Carbs
                  </span>
                  <span className="text-base font-bold text-cafe-text">
                    ~{nutritionAnalytics.avgCarbs} g
                  </span>
                </div>
                <div className="rounded-2xl bg-cafe-bg p-3 border border-cafe-border">
                  <span className="block text-[11px] text-cafe-muted">
                    Avg Est. Fibre
                  </span>
                  <span className="text-base font-bold text-cafe-text">
                    ~{nutritionAnalytics.avgFibre} g
                  </span>
                </div>
              </div>
            )}
          </div>

          <div className="rounded-2xl bg-[#FCF9F5] border border-cafe-border p-3 text-[11px] text-cafe-muted flex items-start gap-2">
            <Info className="w-4 h-4 text-cafe-latte shrink-0 mt-0.5" />
            <span>
              Values represent estimated nutrition per shake based on configured product
              labels and do not represent complete daily nutrition, weight-loss
              predictions, or medical guidance.
            </span>
          </div>
        </section>
      </div>

      {/* Recipe Frequency & Rating Leaderboards */}
      {(consumptionStats.mostMade.length > 0 ||
        consumptionStats.highestRated.length > 0) && (
        <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="rounded-3xl bg-white border border-cafe-border p-6 shadow-cafe space-y-3">
            <h2 className="font-serif text-xl font-bold text-cafe-text">
              Most Frequently Made Recipes
            </h2>
            {consumptionStats.mostMade.map(({ recipe, stats }) => (
              <div
                key={recipe.id}
                className="flex items-center justify-between text-xs py-1.5 border-b last:border-b-0 border-cafe-border/60"
              >
                <Link
                  href={`/recipes/${recipe.id}`}
                  className="font-semibold text-cafe-text hover:text-cafe-coffee"
                >
                  {recipe.name_en} ({recipe.name_zh})
                </Link>
                <span className="font-bold text-cafe-coffee">
                  {stats.times_made}x made
                </span>
              </div>
            ))}
          </div>

          <div className="rounded-3xl bg-white border border-cafe-border p-6 shadow-cafe space-y-3">
            <h2 className="font-serif text-xl font-bold text-cafe-text">
              Highest-Rated Personal Favourites
            </h2>
            {consumptionStats.highestRated.length === 0 ? (
              <p className="text-xs text-cafe-muted">No star ratings recorded yet.</p>
            ) : (
              consumptionStats.highestRated.map(({ recipe, stats }) => (
                <div
                  key={recipe.id}
                  className="flex items-center justify-between text-xs py-1.5 border-b last:border-b-0 border-cafe-border/60"
                >
                  <Link
                    href={`/recipes/${recipe.id}`}
                    className="font-semibold text-cafe-text hover:text-cafe-coffee"
                  >
                    {recipe.name_en} ({recipe.name_zh})
                  </Link>
                  <span className="inline-flex items-center gap-1 font-bold text-cafe-coffee">
                    <Star className="w-3.5 h-3.5 fill-[#E5A93B] text-[#E5A93B]" />
                    {stats.average_rating}
                  </span>
                </div>
              ))
            )}
          </div>
        </section>
      )}
    </div>
  );
}
