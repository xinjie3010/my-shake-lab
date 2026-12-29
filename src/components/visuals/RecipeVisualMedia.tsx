'use client';

import React from 'react';
import { Camera, Sparkles, Image as ImageIcon } from 'lucide-react';
import { Ingredient, Recipe, RecipeImage, RecipeIngredient } from '@/lib/types';
import { IllustratedCafeGlass } from './IllustratedCafeGlass';

interface RecipeVisualMediaProps {
  recipe: Pick<Recipe, 'id' | 'name_en' | 'cover_image_id' | 'visual_spec'>;
  recipeImages: RecipeImage[];
  recipeIngredients?: Array<
    Pick<RecipeIngredient, 'ingredient_id' | 'component_type' | 'quantity'>
  >;
  ingredientsMap?: Map<string, Ingredient>;
  className?: string;
  showProvenanceBadge?: boolean;
}

/**
 * Renders a recipe's primary cover visual.
 * - Clearly distinguishes user's Actual Drink Photographs, AI Visual Inspiration,
 *   Reference Uploads, and the honest Illustrated Café Preview (Section 10).
 */
export function RecipeVisualMedia({
  recipe,
  recipeImages,
  recipeIngredients,
  ingredientsMap,
  className = '',
  showProvenanceBadge = true,
}: RecipeVisualMediaProps) {
  const imagesForRecipe = recipeImages.filter((img) => img.recipe_id === recipe.id);
  const coverImage =
    imagesForRecipe.find((img) => img.id === recipe.cover_image_id) ??
    imagesForRecipe[0] ??
    null;

  if (!coverImage) {
    return (
      <IllustratedCafeGlass
        spec={recipe.visual_spec}
        recipeIngredients={recipeIngredients}
        ingredientsMap={ingredientsMap}
        title={`Illustration of ${recipe.name_en}`}
        className={className}
        showBadge={false}
      />
    );
  }

  const badgeConfig =
    coverImage.image_type === 'actual_photo'
      ? {
          label: 'My Drink Photo',
          Icon: Camera,
          pillClass: 'bg-cafe-coffee/85 text-white border-white/20',
        }
      : coverImage.image_type === 'ai_generated'
      ? {
          label: 'AI Visual Inspiration',
          Icon: Sparkles,
          pillClass: 'bg-white/90 text-cafe-coffee border-cafe-border',
        }
      : {
          label: 'Uploaded Reference',
          Icon: ImageIcon,
          pillClass: 'bg-white/90 text-cafe-muted border-cafe-border',
        };

  return (
    <div
      className={`relative w-full aspect-[4/5] overflow-hidden bg-cafe-vanilla/40 ${className}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={coverImage.image_url}
        alt={recipe.name_en}
        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
      />
      {showProvenanceBadge && (
        <span
          className={`absolute bottom-2.5 left-2.5 inline-flex items-center gap-1.5 rounded-full backdrop-blur-sm px-2.5 py-1 text-[11px] font-medium border shadow-sm ${badgeConfig.pillClass}`}
        >
          <badgeConfig.Icon className="w-3 h-3" />
          {badgeConfig.label}
        </span>
      )}
    </div>
  );
}
