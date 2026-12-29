'use client';

import React from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  Clock,
  Copy,
  Edit3,
  Heart,
  Sparkles,
  Star,
  Utensils,
} from 'lucide-react';
import { F1CompositionBar } from './F1CompositionBar';
import { RecipeVisualMedia } from '../visuals/RecipeVisualMedia';
import { RecipeEstimates } from '@/lib/calculations';
import { formatCurrency } from '@/lib/math';
import { formatDateDisplay } from '@/lib/timezone';
import {
  DerivedRecipeStats,
  Ingredient,
  Recipe,
  RecipeImage,
  RecipeIngredient,
} from '@/lib/types';

interface RecipeCardProps {
  recipe: Recipe;
  recipeIngredients: RecipeIngredient[];
  recipeImages: RecipeImage[];
  ingredientsMap: Map<string, Ingredient>;
  stats: DerivedRecipeStats;
  estimates: RecipeEstimates;
  isFavourite: boolean;
  canMakeFromPantry?: boolean;
  recommendationReason?: string;
  compactList?: boolean;
  onToggleFavourite: (id: string) => void;
  onMakeShake?: (id: string) => void;
  onDuplicate?: (id: string) => void;
}

export function RecipeCard({
  recipe,
  recipeIngredients,
  recipeImages,
  ingredientsMap,
  stats,
  estimates,
  isFavourite,
  canMakeFromPantry,
  recommendationReason,
  compactList = false,
  onToggleFavourite,
  onMakeShake,
  onDuplicate,
}: RecipeCardProps) {
  const f1Rows = recipeIngredients
    .filter((ri) => ri.component_type === 'f1_flavour')
    .map((ri) => ({
      ingredient_id: ri.ingredient_id,
      quantity: ri.quantity,
      unit: ri.unit,
    }));

  const isTried = stats.times_made > 0 || stats.times_consumed > 0;

  if (compactList) {
    return (
      <div className="group flex items-center gap-4 rounded-2xl bg-white border border-cafe-border p-3.5 shadow-cafe hover:shadow-cafe-hover transition-all">
        <Link
          href={`/recipes/${recipe.id}`}
          className="w-16 h-20 rounded-xl overflow-hidden shrink-0 border border-cafe-border/60"
        >
          <RecipeVisualMedia
            recipe={recipe}
            recipeImages={recipeImages}
            recipeIngredients={recipeIngredients}
            ingredientsMap={ingredientsMap}
            showProvenanceBadge={false}
          />
        </Link>

        <div className="flex-1 min-w-0 space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <Link
              href={`/recipes/${recipe.id}`}
              className="font-serif text-lg font-semibold text-cafe-text hover:text-cafe-coffee truncate"
            >
              {recipe.name_en}
            </Link>
            {recipe.name_zh && (
              <span className="text-xs font-medium text-cafe-muted">{recipe.name_zh}</span>
            )}
            <span
              className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
                isTried
                  ? 'bg-cafe-matcha/35 text-[#3F5130]'
                  : 'bg-cafe-vanilla/70 text-cafe-coffee'
              }`}
            >
              {isTried ? `Tried (${stats.times_made}x)` : 'Untried'}
            </span>
            {canMakeFromPantry && (
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                Pantry Ready
              </span>
            )}
          </div>

          <F1CompositionBar
            entries={f1Rows}
            ingredientsMap={ingredientsMap}
            compact
          />

          <div className="flex flex-wrap items-center gap-3 text-xs text-cafe-muted pt-0.5">
            <span className="inline-flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" />
              {recipe.preparation_time} min · {recipe.difficulty}
            </span>
            <span>
              {stats.average_rating !== null ? `★ ${stats.average_rating}` : 'Unrated'}
            </span>
            <span>Est. {formatCurrency(estimates.costPerServing.value)}</span>
            {stats.last_consumed_at && (
              <span>Last: {formatDateDisplay(stats.last_consumed_at)}</span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => onToggleFavourite(recipe.id)}
            className="p-2 rounded-xl border border-cafe-border hover:bg-cafe-bg"
            aria-label={isFavourite ? 'Unfavourite recipe' : 'Favourite recipe'}
          >
            <Heart
              className={`w-4 h-4 ${
                isFavourite ? 'fill-[#D65A7A] text-[#D65A7A]' : 'text-cafe-muted'
              }`}
            />
          </button>
          {onMakeShake && (
            <button
              type="button"
              onClick={() => onMakeShake(recipe.id)}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl bg-cafe-coffee text-white px-3 py-2 text-xs font-semibold hover:bg-[#46342A]"
            >
              <Utensils className="w-3.5 h-3.5" />
              <span>Make</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <article className="group flex flex-col rounded-3xl bg-white border border-cafe-border overflow-hidden shadow-cafe hover:shadow-cafe-hover transition-all duration-300">
      {/* Cover Visual */}
      <div className="relative">
        <Link href={`/recipes/${recipe.id}`} className="block">
          <RecipeVisualMedia
            recipe={recipe}
            recipeImages={recipeImages}
            recipeIngredients={recipeIngredients}
            ingredientsMap={ingredientsMap}
          />
        </Link>

        {/* Top Floating Status & Favourite Bar */}
        <div className="absolute top-3 inset-x-3 flex items-start justify-between gap-2 pointer-events-none">
          <div className="flex flex-wrap gap-1.5">
            <span
              className={`inline-flex items-center gap-1 rounded-full backdrop-blur-md px-2.5 py-1 text-[11px] font-semibold border shadow-2xs ${
                isTried
                  ? 'bg-cafe-matcha/90 text-[#2E3C22] border-white/40'
                  : 'bg-white/90 text-cafe-coffee border-cafe-border/80'
              }`}
            >
              {isTried ? (
                <>
                  <CheckCircle2 className="w-3 h-3" />
                  Tried · {stats.times_made}x
                </>
              ) : (
                'Not tried yet'
              )}
            </span>

            {canMakeFromPantry && (
              <span className="rounded-full bg-emerald-700/90 text-white backdrop-blur-md px-2.5 py-1 text-[11px] font-medium shadow-2xs">
                Pantry Ready
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => onToggleFavourite(recipe.id)}
            className="pointer-events-auto w-9 h-9 rounded-full bg-white/90 backdrop-blur-md border border-cafe-border/80 flex items-center justify-center shadow-sm hover:scale-105 transition-transform"
            aria-label={isFavourite ? 'Remove from favourites' : 'Add to favourites'}
          >
            <Heart
              className={`w-4 h-4 ${
                isFavourite ? 'fill-[#D65A7A] text-[#D65A7A]' : 'text-cafe-text'
              }`}
            />
          </button>
        </div>
      </div>

      {/* Recommendation Reason Banner (if surfaced by Smart Recommendations / Surprise Me) */}
      {recommendationReason && (
        <div className="px-4 py-2 bg-cafe-vanilla/55 border-b border-cafe-border/70 flex items-center gap-1.5 text-xs text-cafe-coffee">
          <Sparkles className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate font-medium">{recommendationReason}</span>
        </div>
      )}

      {/* Card Content */}
      <div className="p-3.5 sm:p-4 flex-1 flex flex-col justify-between space-y-3">
        <div className="space-y-2">
          <div className="flex items-baseline justify-between gap-2">
            <Link
              href={`/recipes/${recipe.id}`}
              className="font-serif text-[18px] font-bold text-cafe-text group-hover:text-cafe-coffee transition-colors leading-snug"
            >
              {recipe.name_en}
            </Link>
            {stats.average_rating !== null ? (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-cafe-coffee shrink-0">
                <Star className="w-3.5 h-3.5 fill-[#E5A93B] text-[#E5A93B]" />
                {stats.average_rating}
              </span>
            ) : (
              <span className="text-[11px] text-cafe-muted shrink-0">Unrated</span>
            )}
          </div>

          {recipe.name_zh && (
            <p className="text-xs font-medium text-cafe-latte -mt-1">{recipe.name_zh}</p>
          )}

          <p className="text-xs text-cafe-muted line-clamp-2 leading-relaxed">
            {recipe.description}
          </p>

          <div className="pt-1">
            <F1CompositionBar
              entries={f1Rows}
              ingredientsMap={ingredientsMap}
              compact
            />
          </div>
        </div>

        {/* Metadata & Footer Actions */}
        <div className="pt-3 border-t border-cafe-border/70 space-y-2.5">
          <div className="flex items-center justify-between text-xs text-cafe-muted">
            <span className="inline-flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" />
              {recipe.preparation_time}m · {recipe.difficulty}
            </span>
            <span className="font-semibold text-cafe-text">
              ~{formatCurrency(estimates.costPerServing.value)}
            </span>
          </div>

          <div className="flex items-center justify-between text-[11px] text-cafe-muted">
            <span>
              Last consumed: {formatDateDisplay(stats.last_consumed_at)}
            </span>
            {recipe.is_creative_suggestion && (
              <span className="italic text-cafe-latte" title="Creative suggestion — not an official Herbalife recipe">
                Creative idea
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 pt-1">
            <Link
              href={`/recipes/${recipe.id}`}
              className="flex-1 text-center py-2 px-2 rounded-xl border border-cafe-border text-xs font-semibold text-cafe-text hover:bg-cafe-bg transition-colors whitespace-nowrap"
            >
              View
            </Link>
            {onMakeShake && (
              <button
                type="button"
                onClick={() => onMakeShake(recipe.id)}
                className="flex-1 py-2 px-2 rounded-xl bg-cafe-coffee text-white text-xs font-semibold hover:bg-[#46342A] transition-colors whitespace-nowrap"
              >
                Make
              </button>
            )}
            {onDuplicate && (
              <button
                type="button"
                onClick={() => onDuplicate(recipe.id)}
                className="p-2 rounded-xl border border-cafe-border text-cafe-muted hover:text-cafe-text hover:bg-cafe-bg shrink-0"
                title="Duplicate recipe"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
            )}
            <Link
              href={`/builder?edit=${recipe.id}`}
              className="p-2 rounded-xl border border-cafe-border text-cafe-muted hover:text-cafe-text hover:bg-cafe-bg shrink-0"
              title="Edit recipe"
            >
              <Edit3 className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}
