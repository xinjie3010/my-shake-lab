'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Plus,
  ShoppingBag,
  Sparkles,
  Trash2,
  Utensils,
  X,
} from 'lucide-react';
import { useShakeLab } from '@/context/ShakeLabContext';
import {
  aggregateShoppingRequirements,
  calculateRecipeNutritionAndCost,
  checkRecipePantryAvailability,
  getEmptyRecipeStats,
  IngredientLineInput,
} from '@/lib/calculations';
import { tText } from '@/lib/i18n';
import { decAdd, decMul, formatCurrency, formatQuantity } from '@/lib/math';
import {
  daysUntilDate,
  formatDateDisplay,
  getLocalDateString,
} from '@/lib/timezone';

function getMonday(dateStr: string): string {
  const d = new Date(`${dateStr}T00:00:00Z`);
  const day = d.getUTCDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setUTCDate(d.getUTCDate() + diff);
  return d.toISOString().slice(0, 10);
}

function addDays(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export default function MealPlannerPage() {
  const {
    state,
    ingredientsMap,
    recipeStatsMap,
    favouriteIds,
    addMealPlan,
    updateMealPlan,
    deleteMealPlan,
    duplicateWeekPlan,
    replaceDateRangePlan,
    generateShoppingFromDateRange,
    openLogModal,
  } = useShakeLab();

  const lang = state.profile.language || 'en';
  const tz = state.profile.timezone || 'Asia/Kuala_Lumpur';
  const todayStr = getLocalDateString(new Date(), tz);

  const [plannerView, setPlannerView] = useState<'week' | 'month'>('week');
  const [weekMonday, setWeekMonday] = useState(() => getMonday(todayStr));
  const [monthPrefix, setMonthPrefix] = useState(() => todayStr.slice(0, 7));

  // Add Plan Modal
  const [addingForDate, setAddingForDate] = useState<string | null>(null);
  const [selectedRecipeId, setSelectedRecipeId] = useState<string>('rec-01');
  const [selectedServings, setSelectedServings] = useState<number>(1);

  // Drag & Drop State
  const [draggedPlanId, setDraggedPlanId] = useState<string | null>(null);

  // 7-Day Auto Menu Generator Modal
  const [showGeneratorModal, setShowGeneratorModal] = useState(false);
  const [genPrefs, setGenPrefs] = useState({
    avoidRepeats: true,
    alternateFlavours: true,
    prioritiseUntried: true,
    prioritisePantry: true,
    useExpiringSoon: true,
    prioritiseFavourites: false,
    maxBudgetPerShakeMyr: 10.0,
  });

  const publishedRecipes = useMemo(
    () => state.recipes.filter((r) => r.status === 'published'),
    [state.recipes]
  );

  const weekDates = useMemo(
    () => [0, 1, 2, 3, 4, 5, 6].map((offset) => addDays(weekMonday, offset)),
    [weekMonday]
  );

  const weekEnd = weekDates[6];

  // Enriched recipe metadata for cost & auto-generator
  const recipeMetaMap = useMemo(() => {
    const expiringIngIds = new Set(
      state.pantry_batches
        .filter((b) => {
          const d = daysUntilDate(b.expiry_date, todayStr);
          return b.remaining_quantity > 0 && d !== null && d <= 10;
        })
        .map((b) => b.ingredient_id)
    );

    const map = new Map<
      string,
      {
        costPerServing: number | null;
        canMakeAll: boolean;
        usesExpiring: boolean;
        f1Mode: 'vanilla' | 'latte' | 'mixed';
        isTried: boolean;
        isFav: boolean;
      }
    >();

    for (const r of publishedRecipes) {
      const rIngs = state.recipe_ingredients.filter((ri) => ri.recipe_id === r.id);
      const est = calculateRecipeNutritionAndCost(
        rIngs,
        ingredientsMap,
        state.pantry_batches,
        1,
        r.servings
      );
      const avail = checkRecipePantryAvailability(
        rIngs,
        ingredientsMap,
        state.pantry_batches,
        1,
        todayStr
      );
      const stats = recipeStatsMap.get(r.id) ?? getEmptyRecipeStats(r.id);
      const f1s = rIngs.filter((ri) => ri.component_type === 'f1_flavour');
      const f1Mode =
        f1s.length > 1
          ? 'mixed'
          : f1s[0]?.ingredient_id === 'ing-f1-latte'
          ? 'latte'
          : 'vanilla';

      map.set(r.id, {
        costPerServing: est.costPerServing.value,
        canMakeAll: avail.canMakeAll,
        usesExpiring: rIngs.some((ri) => expiringIngIds.has(ri.ingredient_id)),
        f1Mode,
        isTried: stats.times_made > 0 || stats.times_consumed > 0,
        isFav: favouriteIds.has(r.id),
      });
    }
    return map;
  }, [
    publishedRecipes,
    state.recipe_ingredients,
    state.pantry_batches,
    ingredientsMap,
    recipeStatsMap,
    favouriteIds,
    todayStr,
  ]);

  // Weekly Cost & Aggregated Ingredient Requirements
  const weeklySummary = useMemo(() => {
    const plansInWeek = state.meal_plans.filter(
      (mp) => mp.planned_date >= weekMonday && mp.planned_date <= weekEnd
    );

    let totalEstimatedCost = 0;
    const allLines: IngredientLineInput[] = [];

    for (const mp of plansInWeek) {
      const rec = state.recipes.find((r) => r.id === mp.recipe_id);
      if (!rec) continue;
      const mult = mp.servings / (rec.servings || 1);
      const rIngs = state.recipe_ingredients.filter((ri) => ri.recipe_id === rec.id);
      const est = calculateRecipeNutritionAndCost(
        rIngs,
        ingredientsMap,
        state.pantry_batches,
        mult,
        rec.servings
      );
      if (est.totalCost.value !== null) {
        totalEstimatedCost = decAdd(totalEstimatedCost, est.totalCost.value, 2);
      }

      if (mp.status === 'planned') {
        for (const ri of rIngs) {
          allLines.push({
            ingredient_id: ri.ingredient_id,
            quantity: decMul(ri.quantity, mult, 4),
            unit: ri.unit,
          });
        }
      }
    }

    const requiredTotals = aggregateShoppingRequirements(
      allLines,
      ingredientsMap,
      state.pantry_batches,
      false,
      todayStr
    );

    return {
      planCount: plansInWeek.length,
      totalEstimatedCost,
      requiredTotals,
    };
  }, [
    state.meal_plans,
    state.recipes,
    state.recipe_ingredients,
    state.pantry_batches,
    ingredientsMap,
    weekMonday,
    weekEnd,
    todayStr,
  ]);

  const handleRunSevenDayGenerator = () => {
    if (publishedRecipes.length === 0) return;

    const usedIds = new Set<string>();
    const modeRotation: Array<'vanilla' | 'mixed' | 'latte'> = [
      'vanilla',
      'mixed',
      'latte',
    ];
    const generated: Array<{
      recipe_id: string;
      planned_date: string;
      servings: number;
    }> = [];

    weekDates.forEach((dateStr, dayIdx) => {
      const desiredFlavour = modeRotation[dayIdx % 3];

      const scored = publishedRecipes
        .filter((rec) => {
          const meta = recipeMetaMap.get(rec.id);
          if (
            genPrefs.maxBudgetPerShakeMyr > 0 &&
            meta?.costPerServing &&
            meta.costPerServing > genPrefs.maxBudgetPerShakeMyr
          ) {
            return false;
          }
          if (genPrefs.avoidRepeats && usedIds.has(rec.id)) {
            return false;
          }
          return true;
        })
        .map((rec) => {
          const meta = recipeMetaMap.get(rec.id)!;
          let score = Math.random() * 6; // Gentle variety jitter
          if (genPrefs.alternateFlavours && meta.f1Mode === desiredFlavour) score += 25;
          if (genPrefs.prioritiseUntried && !meta.isTried) score += 18;
          if (genPrefs.prioritisePantry && meta.canMakeAll) score += 22;
          if (genPrefs.useExpiringSoon && meta.usesExpiring) score += 24;
          if (genPrefs.prioritiseFavourites && meta.isFav) score += 20;
          return { rec, score };
        })
        .sort((a, b) => b.score - a.score);

      const pick = scored[0]?.rec ?? publishedRecipes[dayIdx % publishedRecipes.length];
      usedIds.add(pick.id);
      generated.push({
        recipe_id: pick.id,
        planned_date: dateStr,
        servings: 1,
      });
    });

    replaceDateRangePlan(weekMonday, weekEnd, generated);
    setShowGeneratorModal(false);
  };

  // Monthly grid cells
  const monthCells = useMemo(() => {
    const [yStr, mStr] = monthPrefix.split('-');
    const year = Number(yStr);
    const month = Number(mStr) - 1;
    const first = new Date(Date.UTC(year, month, 1));
    const pad = (first.getUTCDay() + 6) % 7;
    const count = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    const cells: Array<string | null> = Array(pad).fill(null);
    for (let d = 1; d <= count; d++) {
      cells.push(`${yStr}-${mStr}-${String(d).padStart(2, '0')}`);
    }
    return cells;
  }, [monthPrefix]);

  return (
    <div className="space-y-6 animate-cafe-in">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-cafe-text">
            {tText(lang, 'Breakfast Meal Planner', '每周早餐奶昔计划')}
          </h1>
          <p className="text-sm text-cafe-muted">
            Plan shakes ahead, drag between days, and generate your supermarket shopping
            list
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-2xl border border-cafe-border bg-white p-1">
            <button
              type="button"
              onClick={() => setPlannerView('week')}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold ${
                plannerView === 'week'
                  ? 'bg-cafe-vanilla text-cafe-coffee'
                  : 'text-cafe-muted'
              }`}
            >
              Weekly
            </button>
            <button
              type="button"
              onClick={() => setPlannerView('month')}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold ${
                plannerView === 'month'
                  ? 'bg-cafe-vanilla text-cafe-coffee'
                  : 'text-cafe-muted'
              }`}
            >
              Monthly
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowGeneratorModal(true)}
            className="inline-flex items-center gap-1.5 rounded-2xl border border-cafe-latte bg-cafe-vanilla/75 px-3.5 py-2.5 text-xs font-semibold text-cafe-coffee hover:bg-cafe-vanilla"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Auto 7-Day Menu</span>
          </button>

          <button
            type="button"
            onClick={() => generateShoppingFromDateRange(weekMonday, weekEnd)}
            className="inline-flex items-center gap-1.5 rounded-2xl bg-cafe-coffee text-white px-4 py-2.5 text-xs font-semibold hover:bg-[#46342A] shadow-sm"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>Generate Week Shopping List</span>
          </button>
        </div>
      </div>

      {/* ==================== WEEKLY PLANNER VIEW ==================== */}
      {plannerView === 'week' && (
        <>
          <div className="rounded-3xl bg-white border border-cafe-border p-4 shadow-cafe flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setWeekMonday(addDays(weekMonday, -7))}
                className="p-2 rounded-xl border border-cafe-border hover:bg-cafe-bg"
                aria-label="Previous week"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="font-serif text-xl font-bold text-cafe-text">
                {formatDateDisplay(weekMonday)} — {formatDateDisplay(weekEnd)}
              </span>
              <button
                type="button"
                onClick={() => setWeekMonday(addDays(weekMonday, 7))}
                className="p-2 rounded-xl border border-cafe-border hover:bg-cafe-bg"
                aria-label="Next week"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs">
              <span className="font-semibold text-cafe-coffee bg-cafe-bg px-3 py-1.5 rounded-xl border border-cafe-border">
                {weeklySummary.planCount} planned · Est. Week Cost:{' '}
                {formatCurrency(weeklySummary.totalEstimatedCost)}
              </span>
              <button
                type="button"
                onClick={() => duplicateWeekPlan(addDays(weekMonday, -7), weekMonday)}
                className="inline-flex items-center gap-1 rounded-xl border border-cafe-border px-3 py-1.5 font-semibold text-cafe-text hover:bg-cafe-bg"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copy Previous Week</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-7 gap-3">
            {weekDates.map((dateStr, idx) => {
              const dayPlans = state.meal_plans.filter(
                (mp) => mp.planned_date === dateStr
              );
              const isToday = dateStr === todayStr;

              return (
                <div
                  key={dateStr}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    if (draggedPlanId) {
                      updateMealPlan(draggedPlanId, { planned_date: dateStr });
                      setDraggedPlanId(null);
                    }
                  }}
                  className={`rounded-3xl border p-3.5 flex flex-col justify-between min-h-[240px] transition-colors ${
                    isToday
                      ? 'bg-[#FCF9F4] border-cafe-latte shadow-cafe'
                      : 'bg-white border-cafe-border'
                  }`}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between border-b border-cafe-border/70 pb-2">
                      <div>
                        <span className="block text-xs font-bold text-cafe-text">
                          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][idx]}
                        </span>
                        <span className="text-[11px] text-cafe-muted">
                          {dateStr.slice(5)}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setAddingForDate(dateStr);
                          setSelectedRecipeId(publishedRecipes[0]?.id ?? '');
                          setSelectedServings(1);
                        }}
                        className="w-7 h-7 rounded-xl bg-cafe-vanilla/70 text-cafe-coffee flex items-center justify-center hover:bg-cafe-vanilla"
                        title={`Plan shake for ${dateStr}`}
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {dayPlans.length === 0 ? (
                      <p className="text-[11px] text-cafe-muted italic py-4 text-center">
                        Drop or + add shake
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {dayPlans.map((plan) => {
                          const rec = state.recipes.find(
                            (r) => r.id === plan.recipe_id
                          );
                          const meta = recipeMetaMap.get(plan.recipe_id);

                          return (
                            <div
                              key={plan.id}
                              draggable
                              onDragStart={() => setDraggedPlanId(plan.id)}
                              className={`rounded-2xl border p-2.5 space-y-2 cursor-grab active:cursor-grabbing ${
                                plan.status === 'completed'
                                  ? 'bg-emerald-50/70 border-emerald-200'
                                  : 'bg-cafe-bg/70 border-cafe-border hover:border-cafe-latte'
                              }`}
                            >
                              <div className="flex items-start justify-between gap-1">
                                <Link
                                  href={`/recipes/${plan.recipe_id}`}
                                  className="font-serif text-sm font-bold text-cafe-text hover:text-cafe-coffee leading-snug"
                                >
                                  {rec?.name_en ?? 'Recipe'}
                                </Link>
                                <button
                                  type="button"
                                  onClick={() => deleteMealPlan(plan.id)}
                                  className="text-cafe-muted hover:text-red-600 p-0.5"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>

                              <div className="flex items-center justify-between text-[11px] text-cafe-muted">
                                <span>{formatQuantity(plan.servings)}x</span>
                                {meta?.costPerServing && (
                                  <span>
                                    ~{formatCurrency(meta.costPerServing * plan.servings)}
                                  </span>
                                )}
                              </div>

                              {plan.status === 'completed' ? (
                                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-800">
                                  <CheckCircle2 className="w-3 h-3" />
                                  Completed &amp; Logged
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() =>
                                    openLogModal({
                                      preselectedRecipeId: plan.recipe_id,
                                      servingMultiplier: plan.servings,
                                      mealPlanId: plan.id,
                                    })
                                  }
                                  className="w-full py-1.5 rounded-xl bg-cafe-coffee text-white text-[11px] font-semibold hover:bg-[#46342A] flex items-center justify-center gap-1"
                                >
                                  <Utensils className="w-3 h-3" />
                                  <span>Make &amp; Log</span>
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Weekly Ingredient Requirements Summary */}
          {weeklySummary.requiredTotals.length > 0 && (
            <section className="rounded-3xl bg-white border border-cafe-border p-6 shadow-cafe space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-xl font-bold text-cafe-text">
                  Estimated Weekly Ingredient Requirements (Upcoming Planned Shakes)
                </h2>
                <Link
                  href="/shopping-list"
                  className="text-xs font-semibold text-cafe-coffee hover:underline"
                >
                  Open Shopping List →
                </Link>
              </div>
              <div className="flex flex-wrap gap-2">
                {weeklySummary.requiredTotals.map((req) => (
                  <span
                    key={`${req.ingredient_id}-${req.unit}`}
                    className="rounded-full bg-cafe-bg border border-cafe-border px-3 py-1 text-xs text-cafe-text"
                  >
                    <strong>{req.ingredient.name_en}:</strong>{' '}
                    {formatQuantity(req.required_quantity)} {req.unit}
                  </span>
                ))}
              </div>
            </section>
          )}
        </>
      )}

      {/* ==================== MONTHLY PLANNER VIEW ==================== */}
      {plannerView === 'month' && (
        <div className="rounded-3xl bg-white border border-cafe-border p-6 shadow-cafe space-y-4">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => {
                const [y, m] = monthPrefix.split('-').map(Number);
                setMonthPrefix(
                  new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 7)
                );
              }}
              className="p-2 rounded-xl border border-cafe-border"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <h2 className="font-serif text-2xl font-bold text-cafe-text">
              {monthPrefix}
            </h2>
            <button
              type="button"
              onClick={() => {
                const [y, m] = monthPrefix.split('-').map(Number);
                setMonthPrefix(new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 7));
              }}
              className="p-2 rounded-xl border border-cafe-border"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-2 text-center text-xs font-semibold text-cafe-muted">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
              <div key={d}>{d}</div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-2">
            {monthCells.map((dateStr, idx) => {
              if (!dateStr) {
                return <div key={idx} className="h-24 rounded-2xl bg-cafe-bg/30" />;
              }
              const plans = state.meal_plans.filter(
                (mp) => mp.planned_date === dateStr
              );
              return (
                <div
                  key={dateStr}
                  className="h-24 rounded-2xl border border-cafe-border p-2 flex flex-col justify-between overflow-hidden bg-white"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold">{Number(dateStr.slice(8))}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setAddingForDate(dateStr);
                        setSelectedRecipeId(publishedRecipes[0]?.id ?? '');
                      }}
                      className="text-cafe-latte hover:text-cafe-coffee"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="space-y-0.5 overflow-hidden">
                    {plans.slice(0, 2).map((p) => {
                      const rec = state.recipes.find((r) => r.id === p.recipe_id);
                      return (
                        <div
                          key={p.id}
                          className="truncate rounded bg-cafe-vanilla/80 px-1.5 py-0.5 text-[10px] font-semibold text-cafe-coffee"
                        >
                          {rec?.name_en}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Assign Shake to Date Modal */}
      {addingForDate && (
        <div
          className="fixed inset-0 z-[75] flex items-center justify-center bg-black/45 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!selectedRecipeId) return;
              addMealPlan({
                recipe_id: selectedRecipeId,
                planned_date: addingForDate,
                servings: selectedServings,
              });
              setAddingForDate(null);
            }}
            className="w-full max-w-md rounded-3xl bg-white border border-cafe-border shadow-cafe-modal p-6 space-y-4 animate-cafe-in"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-xl font-bold text-cafe-text">
                Plan Shake for {formatDateDisplay(addingForDate)}
              </h3>
              <button
                type="button"
                onClick={() => setAddingForDate(null)}
                className="p-1 text-cafe-muted"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Select Recipe</label>
              <select
                value={selectedRecipeId}
                onChange={(e) => setSelectedRecipeId(e.target.value)}
                className="w-full rounded-xl border border-cafe-border px-3 py-2 text-sm bg-white"
              >
                {publishedRecipes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name_en} · {r.name_zh}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">
                Planned Servings
              </label>
              <input
                type="number"
                step="0.5"
                min="0.5"
                value={selectedServings}
                onChange={(e) => setSelectedServings(Number(e.target.value))}
                className="w-full rounded-xl border border-cafe-border px-3 py-2 text-sm"
              />
            </div>

            <p className="text-[11px] text-cafe-muted">
              Note: Planning a shake never creates automatic consumption records until you
              click &ldquo;Make &amp; Log&rdquo;.
            </p>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAddingForDate(null)}
                className="px-4 py-2 rounded-xl border border-cafe-border text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-cafe-coffee text-white text-xs font-semibold"
              >
                Schedule Shake
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Automatic 7-Day Menu Generator Modal */}
      {showGeneratorModal && (
        <div
          className="fixed inset-0 z-[75] flex items-center justify-center bg-black/45 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-3xl bg-white border border-cafe-border shadow-cafe-modal p-6 space-y-4 animate-cafe-in">
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-xl font-bold text-cafe-text">
                7-Day Smart Café Menu Generator
              </h3>
              <button
                type="button"
                onClick={() => setShowGeneratorModal(false)}
                className="p-1 text-cafe-muted"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5 text-xs">
              {(
                [
                  ['avoidRepeats', 'Avoid repeating the same recipe this week'],
                  ['alternateFlavours', 'Alternate Vanilla, Mixed & Café Latte blends'],
                  ['prioritiseUntried', 'Prioritise untried recipes'],
                  ['prioritisePantry', 'Prioritise ingredients already in Pantry'],
                  ['useExpiringSoon', 'Prioritise ingredients nearing expiry'],
                  ['prioritiseFavourites', 'Prioritise my Favourite recipes'],
                ] as const
              ).map(([key, label]) => (
                <label
                  key={key}
                  className="flex items-center justify-between rounded-xl bg-cafe-bg px-3.5 py-2.5 cursor-pointer border border-cafe-border/70"
                >
                  <span className="font-medium text-cafe-text">{label}</span>
                  <input
                    type="checkbox"
                    checked={genPrefs[key]}
                    onChange={(e) =>
                      setGenPrefs((p) => ({ ...p, [key]: e.target.checked }))
                    }
                    className="rounded text-cafe-coffee"
                  />
                </label>
              ))}

              <div className="pt-1">
                <label className="block font-semibold text-cafe-text mb-1">
                  Max Estimated Budget per Shake (RM)
                </label>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  value={genPrefs.maxBudgetPerShakeMyr}
                  onChange={(e) =>
                    setGenPrefs((p) => ({
                      ...p,
                      maxBudgetPerShakeMyr: Number(e.target.value),
                    }))
                  }
                  className="w-full rounded-xl border border-cafe-border px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowGeneratorModal(false)}
                className="px-4 py-2 rounded-xl border border-cafe-border text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleRunSevenDayGenerator}
                className="px-5 py-2 rounded-xl bg-cafe-coffee text-white text-xs font-semibold"
              >
                Generate 7-Day Plan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
