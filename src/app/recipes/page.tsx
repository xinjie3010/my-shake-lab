'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Archive,
  Filter,
  LayoutGrid,
  List,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { useShakeLab } from '@/context/ShakeLabContext';
import { RecipeCard } from '@/components/recipes/RecipeCard';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import {
  calculateRecipeNutritionAndCost,
  checkRecipePantryAvailability,
  getEmptyRecipeStats,
} from '@/lib/calculations';
import { tText } from '@/lib/i18n';
import { getLocalDateString } from '@/lib/timezone';

type SortOption =
  | 'recent_added'
  | 'alphabetical'
  | 'most_made'
  | 'least_made'
  | 'highest_rated'
  | 'lowest_cost'
  | 'recent_consumed'
  | 'longest_unconsumed';

export default function RecipeLibraryPage() {
  const {
    state,
    ingredientsMap,
    recipeStatsMap,
    favouriteIds,
    toggleFavourite,
    duplicateRecipe,
    archiveRecipe,
    restoreRecipe,
    deleteRecipe,
    openLogModal,
  } = useShakeLab();

  const lang = state.profile.language || 'en';
  const todayStr = getLocalDateString(new Date(), state.profile.timezone);

  const [viewMode, setViewMode] = useState<'gallery' | 'list'>('gallery');
  const [searchQuery, setSearchQuery] = useState('');
  const [showFilters, setShowFilters] = useState(true);
  const [sortBy, setSortBy] = useState<SortOption>('alphabetical');

  // Non-mutually-exclusive filter sets (Section 7)
  const [selectedF1Modes, setSelectedF1Modes] = useState<string[]>([]); // 'pure_vanilla', 'pure_latte', 'mixed', 'other_f1'
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([]);
  const [onlyFavourites, setOnlyFavourites] = useState(false);
  const [triedFilter, setTriedFilter] = useState<'all' | 'tried' | 'not_tried'>('all');
  const [onlyAvailablePantry, setOnlyAvailablePantry] = useState(false);
  const [maxPrepTime, setMaxPrepTime] = useState<number | null>(null);
  const [maxCostMyr, setMaxCostMyr] = useState<number | null>(null);
  const [minRating, setMinRating] = useState<number | null>(null);
  const [statusView, setStatusView] = useState<'published' | 'draft' | 'archived'>(
    'published'
  );

  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

  const enriched = useMemo(() => {
    return state.recipes
      .filter((r) => r.status === statusView)
      .map((recipe) => {
        const rIngs = state.recipe_ingredients.filter(
          (ri) => ri.recipe_id === recipe.id
        );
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
        const tagIds = state.recipe_tags
          .filter((rt) => rt.recipe_id === recipe.id)
          .map((rt) => rt.tag_id);
        const tagNames = tagIds
          .map((id) => state.tags.find((t) => t.id === id)?.name ?? '')
          .filter(Boolean);

        const f1Rows = rIngs.filter((ri) => ri.component_type === 'f1_flavour');
        const isPureVanilla =
          f1Rows.length === 1 && f1Rows[0].ingredient_id === 'ing-f1-vanilla';
        const isPureLatte =
          f1Rows.length === 1 && f1Rows[0].ingredient_id === 'ing-f1-latte';
        const isMixed = f1Rows.length > 1;
        const hasOtherF1 = f1Rows.some(
          (r) =>
            r.ingredient_id !== 'ing-f1-vanilla' &&
            r.ingredient_id !== 'ing-f1-latte'
        );

        const ingredientSearchBlob = rIngs
          .map((ri) => {
            const ing = ingredientsMap.get(ri.ingredient_id);
            return ing ? `${ing.name_en} ${ing.name_zh} ${ing.flavour ?? ''}` : '';
          })
          .join(' ')
          .toLowerCase();

        return {
          recipe,
          rIngs,
          estimates,
          pantryCheck,
          stats,
          tagIds,
          tagNames,
          isPureVanilla,
          isPureLatte,
          isMixed,
          hasOtherF1,
          ingredientSearchBlob,
        };
      });
  }, [
    state.recipes,
    state.recipe_ingredients,
    state.pantry_batches,
    state.recipe_tags,
    state.tags,
    statusView,
    ingredientsMap,
    recipeStatsMap,
    todayStr,
  ]);

  const filteredAndSorted = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const filtered = enriched.filter((item) => {
      // 1. Multi-field text search
      if (q) {
        const hay = [
          item.recipe.name_en,
          item.recipe.name_zh,
          item.recipe.description,
          item.recipe.flavour_profile,
          item.recipe.category,
          item.tagNames.join(' '),
          item.ingredientSearchBlob,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }

      // 2. F1 Flavour composition modes (OR across selected modes)
      if (selectedF1Modes.length > 0) {
        const matchesMode =
          (selectedF1Modes.includes('pure_vanilla') && item.isPureVanilla) ||
          (selectedF1Modes.includes('pure_latte') && item.isPureLatte) ||
          (selectedF1Modes.includes('mixed') && item.isMixed) ||
          (selectedF1Modes.includes('other_f1') && item.hasOtherF1);
        if (!matchesMode) return false;
      }

      // 3. Non-mutually-exclusive flavour tags (matches recipes having ANY selected tag so categories overlap naturally)
      if (selectedTagIds.length > 0) {
        const hasMatchingTag = selectedTagIds.some((tid) =>
          item.tagIds.includes(tid)
        );
        if (!hasMatchingTag) return false;
      }

      if (onlyFavourites && !favouriteIds.has(item.recipe.id)) return false;

      const isTried = item.stats.times_made > 0 || item.stats.times_consumed > 0;
      if (triedFilter === 'tried' && !isTried) return false;
      if (triedFilter === 'not_tried' && isTried) return false;

      if (onlyAvailablePantry && !item.pantryCheck.canMakeAll) return false;

      if (maxPrepTime !== null && item.recipe.preparation_time > maxPrepTime) {
        return false;
      }

      if (
        maxCostMyr !== null &&
        (item.estimates.costPerServing.value === null ||
          item.estimates.costPerServing.value > maxCostMyr)
      ) {
        return false;
      }

      if (
        minRating !== null &&
        (item.stats.average_rating === null || item.stats.average_rating < minRating)
      ) {
        return false;
      }

      return true;
    });

    // Sorting
    return filtered.sort((a, b) => {
      switch (sortBy) {
        case 'recent_added':
          return b.recipe.created_at.localeCompare(a.recipe.created_at);
        case 'alphabetical':
          return a.recipe.name_en.localeCompare(b.recipe.name_en);
        case 'most_made':
          return b.stats.times_made - a.stats.times_made;
        case 'least_made':
          return a.stats.times_made - b.stats.times_made;
        case 'highest_rated':
          return (b.stats.average_rating ?? -1) - (a.stats.average_rating ?? -1);
        case 'lowest_cost':
          return (
            (a.estimates.costPerServing.value ?? 9999) -
            (b.estimates.costPerServing.value ?? 9999)
          );
        case 'recent_consumed':
          return (b.stats.last_consumed_at ?? '').localeCompare(
            a.stats.last_consumed_at ?? ''
          );
        case 'longest_unconsumed': {
          const da = a.stats.last_consumed_at ?? '0000-00-00';
          const db = b.stats.last_consumed_at ?? '0000-00-00';
          return da.localeCompare(db);
        }
        default:
          return 0;
      }
    });
  }, [
    enriched,
    searchQuery,
    selectedF1Modes,
    selectedTagIds,
    onlyFavourites,
    triedFilter,
    onlyAvailablePantry,
    maxPrepTime,
    maxCostMyr,
    minRating,
    sortBy,
    favouriteIds,
  ]);

  const toggleArrayFilter = (
    value: string,
    list: string[],
    setter: React.Dispatch<React.SetStateAction<string[]>>
  ) => {
    setter(
      list.includes(value) ? list.filter((x) => x !== value) : [...list, value]
    );
  };

  const resetAllFilters = () => {
    setSearchQuery('');
    setSelectedF1Modes([]);
    setSelectedTagIds([]);
    setOnlyFavourites(false);
    setTriedFilter('all');
    setOnlyAvailablePantry(false);
    setMaxPrepTime(null);
    setMaxCostMyr(null);
    setMinRating(null);
  };

  const activeFilterCount =
    selectedF1Modes.length +
    selectedTagIds.length +
    (onlyFavourites ? 1 : 0) +
    (triedFilter !== 'all' ? 1 : 0) +
    (onlyAvailablePantry ? 1 : 0) +
    (maxPrepTime !== null ? 1 : 0) +
    (maxCostMyr !== null ? 1 : 0) +
    (minRating !== null ? 1 : 0);

  return (
    <div className="space-y-6 animate-cafe-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-cafe-text">
            {tText(lang, 'Recipe Library', '特调奶昔食谱馆')}
          </h1>
          <p className="text-sm text-cafe-muted">
            {filteredAndSorted.length} {statusView} recipes · Pure Vanilla, Pure Café
            Latte &amp; custom mixed F1 ratios
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="inline-flex rounded-2xl border border-cafe-border bg-white p-1">
            {(
              [
                ['published', 'Menu'],
                ['draft', 'Drafts'],
                ['archived', 'Archived'],
              ] as const
            ).map(([st, label]) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusView(st)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                  statusView === st
                    ? 'bg-cafe-vanilla text-cafe-coffee'
                    : 'text-cafe-muted hover:text-cafe-text'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <Link
            href="/builder"
            className="inline-flex items-center gap-2 rounded-2xl bg-cafe-coffee text-white px-4 py-2.5 text-sm font-semibold hover:bg-[#46342A] shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>{tText(lang, 'New Recipe', '创建配方')}</span>
          </Link>
        </div>
      </div>

      {/* Search, Sort & View Mode Bar */}
      <div className="rounded-3xl bg-white border border-cafe-border p-4 shadow-cafe space-y-4">
        <div className="flex flex-col md:flex-row gap-3">
          {/* Search Input */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-cafe-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search English or Chinese name (金玉满堂, Tiramisu), ingredient, F1 flavour, tag..."
              className="w-full rounded-2xl border border-cafe-border bg-cafe-bg/60 pl-10 pr-4 py-2.5 text-sm text-cafe-text focus:outline-none focus:border-cafe-coffee focus:bg-white"
            />
          </div>

          {/* Sort Dropdown */}
          <div className="flex items-center gap-2">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              aria-label="Sort recipes"
              className="rounded-2xl border border-cafe-border bg-white px-3.5 py-2.5 text-xs font-semibold text-cafe-text focus:outline-none focus:border-cafe-coffee"
            >
              <option value="alphabetical">Sort: Alphabetical (A–Z)</option>
              <option value="recent_added">Sort: Recently Added</option>
              <option value="most_made">Sort: Most Frequently Made</option>
              <option value="least_made">Sort: Least Frequently Made</option>
              <option value="highest_rated">Sort: Highest Personal Rating</option>
              <option value="lowest_cost">Sort: Lowest Estimated Cost</option>
              <option value="recent_consumed">Sort: Recently Consumed</option>
              <option value="longest_unconsumed">
                Sort: Longest Since Last Consumed
              </option>
            </select>

            <button
              type="button"
              onClick={() => setShowFilters(!showFilters)}
              className={`inline-flex items-center gap-1.5 rounded-2xl border px-3.5 py-2.5 text-xs font-semibold transition-colors ${
                showFilters || activeFilterCount > 0
                  ? 'bg-cafe-vanilla/80 border-cafe-latte text-cafe-coffee'
                  : 'bg-white border-cafe-border text-cafe-text'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Filters</span>
              {activeFilterCount > 0 && (
                <span className="rounded-full bg-cafe-coffee text-white px-1.5 py-0.2 text-[10px]">
                  {activeFilterCount}
                </span>
              )}
            </button>

            <div className="inline-flex rounded-2xl border border-cafe-border bg-cafe-bg p-1">
              <button
                type="button"
                onClick={() => setViewMode('gallery')}
                className={`p-1.5 rounded-xl ${
                  viewMode === 'gallery'
                    ? 'bg-white text-cafe-coffee shadow-2xs'
                    : 'text-cafe-muted'
                }`}
                aria-label="Gallery view"
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`p-1.5 rounded-xl ${
                  viewMode === 'list'
                    ? 'bg-white text-cafe-coffee shadow-2xs'
                    : 'text-cafe-muted'
                }`}
                aria-label="Compact list view"
              >
                <List className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Expandable Multi-Dimensional Filter Panel */}
        {showFilters && (
          <div className="pt-3 border-t border-cafe-border/80 space-y-3">
            {/* Row 1: F1 Flavour Ratios */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-cafe-muted mr-1">
                F1 Base:
              </span>
              {[
                { id: 'pure_vanilla', label: 'Pure Vanilla' },
                { id: 'pure_latte', label: 'Pure Café Latte' },
                { id: 'mixed', label: 'Mixed F1 Flavours' },
                { id: 'other_f1', label: 'Other Custom F1 Flavours' },
              ].map((m) => {
                const active = selectedF1Modes.includes(m.id);
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() =>
                      toggleArrayFilter(m.id, selectedF1Modes, setSelectedF1Modes)
                    }
                    className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
                      active
                        ? 'bg-cafe-coffee text-white border-cafe-coffee'
                        : 'bg-cafe-bg text-cafe-text border-cafe-border hover:bg-cafe-vanilla/50'
                    }`}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>

            {/* Row 2: Non-Exclusive Flavour Categories / Tags */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-cafe-muted mr-1">
                Themes:
              </span>
              {state.tags.map((tag) => {
                const active = selectedTagIds.includes(tag.id);
                return (
                  <button
                    key={tag.id}
                    type="button"
                    onClick={() =>
                      toggleArrayFilter(tag.id, selectedTagIds, setSelectedTagIds)
                    }
                    className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
                      active
                        ? 'bg-cafe-latte text-white border-cafe-latte'
                        : 'bg-white text-cafe-muted border-cafe-border hover:text-cafe-text'
                    }`}
                  >
                    {tag.name}
                  </button>
                );
              })}
            </div>

            {/* Row 3: Personal Status, Pantry, Time, Cost, Rating */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setOnlyFavourites(!onlyFavourites)}
                  className={`px-3 py-1 rounded-full text-xs font-medium border ${
                    onlyFavourites
                      ? 'bg-[#E9BCC8] text-cafe-text border-[#D99BB0] font-semibold'
                      : 'bg-white text-cafe-muted border-cafe-border'
                  }`}
                >
                  ♥ Favourites
                </button>

                <button
                  type="button"
                  onClick={() => setOnlyAvailablePantry(!onlyAvailablePantry)}
                  className={`px-3 py-1 rounded-full text-xs font-medium border ${
                    onlyAvailablePantry
                      ? 'bg-cafe-matcha/70 text-[#2E3C22] border-cafe-matcha font-semibold'
                      : 'bg-white text-cafe-muted border-cafe-border'
                  }`}
                >
                  Available Ingredients
                </button>

                <select
                  value={triedFilter}
                  onChange={(e) =>
                    setTriedFilter(e.target.value as 'all' | 'tried' | 'not_tried')
                  }
                  className="rounded-full border border-cafe-border bg-white px-3 py-1 text-xs text-cafe-text"
                >
                  <option value="all">Tried &amp; Not Tried</option>
                  <option value="tried">Tried Only</option>
                  <option value="not_tried">Not Tried Yet</option>
                </select>

                <select
                  value={maxPrepTime ?? ''}
                  onChange={(e) =>
                    setMaxPrepTime(e.target.value ? Number(e.target.value) : null)
                  }
                  className="rounded-full border border-cafe-border bg-white px-3 py-1 text-xs text-cafe-text"
                >
                  <option value="">Any Prep Time</option>
                  <option value="5">≤ 5 mins</option>
                  <option value="7">≤ 7 mins</option>
                  <option value="10">≤ 10 mins</option>
                </select>

                <select
                  value={maxCostMyr ?? ''}
                  onChange={(e) =>
                    setMaxCostMyr(e.target.value ? Number(e.target.value) : null)
                  }
                  className="rounded-full border border-cafe-border bg-white px-3 py-1 text-xs text-cafe-text"
                >
                  <option value="">Any Est. Cost</option>
                  <option value="7">≤ RM 7.00</option>
                  <option value="8.5">≤ RM 8.50</option>
                  <option value="10">≤ RM 10.00</option>
                </select>

                <select
                  value={minRating ?? ''}
                  onChange={(e) =>
                    setMinRating(e.target.value ? Number(e.target.value) : null)
                  }
                  className="rounded-full border border-cafe-border bg-white px-3 py-1 text-xs text-cafe-text"
                >
                  <option value="">Any Rating</option>
                  <option value="4">★ 4.0 &amp; above</option>
                  <option value="4.5">★ 4.5 &amp; above</option>
                  <option value="5">★ 5.0 only</option>
                </select>
              </div>

              {activeFilterCount > 0 && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-cafe-coffee hover:underline"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Clear filters</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Disclaimer Banner for Creative Untested Initial Recipes */}
      {statusView === 'published' && (
        <div className="rounded-2xl bg-[#F4E8D4]/45 border border-cafe-border px-4 py-2.5 text-xs text-cafe-muted flex items-center justify-between gap-2">
          <span>
            Note: Preloaded recipes marked <em>Creative idea</em> are personal café-style
            suggestions using Malaysian supermarket ingredients—not official Herbalife
            recipes.
          </span>
        </div>
      )}

      {/* Results Grid or List */}
      {filteredAndSorted.length === 0 ? (
        <div className="rounded-3xl bg-white border border-cafe-border p-12 text-center space-y-3">
          <Filter className="w-8 h-8 text-cafe-latte mx-auto" />
          <h3 className="font-serif text-2xl font-semibold text-cafe-text">
            No matching shake recipes found
          </h3>
          <p className="text-sm text-cafe-muted max-w-md mx-auto">
            Try clearing one of your filters or craft a brand-new creation in Shake Lab.
          </p>
          <div className="flex items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={resetAllFilters}
              className="px-4 py-2 rounded-xl border border-cafe-border text-xs font-semibold text-cafe-text hover:bg-cafe-bg"
            >
              Reset Filters
            </button>
            <Link
              href="/builder"
              className="px-4 py-2 rounded-xl bg-cafe-coffee text-white text-xs font-semibold"
            >
              Create Custom Recipe
            </Link>
          </div>
        </div>
      ) : viewMode === 'list' ? (
        <div className="space-y-3">
          {filteredAndSorted.map((item) => (
            <div key={item.recipe.id} className="relative">
              <RecipeCard
                recipe={item.recipe}
                recipeIngredients={item.rIngs}
                recipeImages={state.recipe_images}
                ingredientsMap={ingredientsMap}
                stats={item.stats}
                estimates={item.estimates}
                isFavourite={favouriteIds.has(item.recipe.id)}
                canMakeFromPantry={item.pantryCheck.canMakeAll}
                compactList
                onToggleFavourite={toggleFavourite}
                onMakeShake={(id) => openLogModal({ preselectedRecipeId: id })}
                onDuplicate={duplicateRecipe}
              />
              {statusView === 'archived' && (
                <div className="mt-1 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => restoreRecipe(item.recipe.id)}
                    className="text-xs font-semibold text-cafe-coffee underline"
                  >
                    Restore to Menu
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTargetId(item.recipe.id)}
                    className="text-xs font-semibold text-red-600 underline"
                  >
                    Delete Permanently
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 xl:gap-5">
          {filteredAndSorted.map((item) => (
            <div key={item.recipe.id} className="flex flex-col">
              <RecipeCard
                recipe={item.recipe}
                recipeIngredients={item.rIngs}
                recipeImages={state.recipe_images}
                ingredientsMap={ingredientsMap}
                stats={item.stats}
                estimates={item.estimates}
                isFavourite={favouriteIds.has(item.recipe.id)}
                canMakeFromPantry={item.pantryCheck.canMakeAll}
                onToggleFavourite={toggleFavourite}
                onMakeShake={(id) => openLogModal({ preselectedRecipeId: id })}
                onDuplicate={duplicateRecipe}
              />
              {statusView === 'archived' ? (
                <div className="mt-2 flex items-center justify-end gap-2 px-1">
                  <button
                    type="button"
                    onClick={() => restoreRecipe(item.recipe.id)}
                    className="inline-flex items-center gap-1 rounded-xl bg-cafe-vanilla px-3 py-1.5 text-xs font-semibold text-cafe-coffee"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Restore
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTargetId(item.recipe.id)}
                    className="inline-flex items-center gap-1 rounded-xl bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete
                  </button>
                </div>
              ) : (
                <div className="mt-1.5 flex items-center justify-end gap-3 px-2">
                  <button
                    type="button"
                    onClick={() => archiveRecipe(item.recipe.id)}
                    className="inline-flex items-center gap-1 text-[11px] text-cafe-muted hover:text-cafe-coffee"
                  >
                    <Archive className="w-3 h-3" />
                    Archive
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTargetId(item.recipe.id)}
                    className="inline-flex items-center gap-1 text-[11px] text-cafe-muted hover:text-red-600"
                  >
                    <Trash2 className="w-3 h-3" />
                    Delete
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTargetId)}
        title="Permanently Delete Recipe?"
        description="This removes the recipe card from your Recipe Library. Your historical Breakfast Journal entries will still preserve their saved recipe snapshots. If you only want to hide this recipe, use Archive instead."
        confirmLabel="Delete Recipe"
        onConfirm={() => {
          if (deleteTargetId) deleteRecipe(deleteTargetId);
          setDeleteTargetId(null);
        }}
        onCancel={() => setDeleteTargetId(null)}
      />
    </div>
  );
}
