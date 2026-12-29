'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  AlertCircle,
  Archive,
  ArrowLeft,
  CalendarPlus,
  Camera,
  Check,
  Clock,
  Copy,
  Edit3,
  Heart,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  ShoppingBag,
  Sparkles,
  Star,
  Timer,
  Trash2,
  Utensils,
  Wand2,
} from 'lucide-react';
import { useShakeLab } from '@/context/ShakeLabContext';
import { F1CompositionBar } from '@/components/recipes/F1CompositionBar';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { IllustratedCafeGlass } from '@/components/visuals/IllustratedCafeGlass';
import {
  calculateRecipeNutritionAndCost,
  checkRecipePantryAvailability,
  getEmptyRecipeStats,
} from '@/lib/calculations';
import { readAndCompressImageFile } from '@/lib/image-utils';
import { decAdd, decMul, formatCurrency, formatQuantity } from '@/lib/math';
import { buildDrinkPhotographyPrompt } from '@/lib/prompt-builder';
import { formatDateDisplay, getLocalDateString } from '@/lib/timezone';
import { RecipePersonalNotes } from '@/lib/types';

export default function RecipeDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const recipeId = params?.id ?? '';

  const {
    state,
    ingredientsMap,
    recipeStatsMap,
    favouriteIds,
    toggleFavourite,
    duplicateRecipe,
    archiveRecipe,
    deleteRecipe,
    updateRecipeNotes,
    upsertRecipe,
    addRecipeImage,
    setRecipeCoverImage,
    deleteRecipeImage,
    addIngredientsToShoppingList,
    addMealPlan,
    openLogModal,
    addToast,
  } = useShakeLab();

  const recipe = useMemo(
    () => state.recipes.find((r) => r.id === recipeId) ?? null,
    [state.recipes, recipeId]
  );

  const rIngs = useMemo(
    () =>
      state.recipe_ingredients
        .filter((ri) => ri.recipe_id === recipeId)
        .sort((a, b) => a.sort_order - b.sort_order),
    [state.recipe_ingredients, recipeId]
  );

  const rSteps = useMemo(
    () =>
      state.recipe_steps
        .filter((s) => s.recipe_id === recipeId)
        .sort((a, b) => a.step_number - b.step_number),
    [state.recipe_steps, recipeId]
  );

  const rImages = useMemo(
    () => state.recipe_images.filter((img) => img.recipe_id === recipeId),
    [state.recipe_images, recipeId]
  );

  const rTags = useMemo(() => {
    const ids = state.recipe_tags
      .filter((rt) => rt.recipe_id === recipeId)
      .map((rt) => rt.tag_id);
    return state.tags.filter((t) => ids.includes(t.id));
  }, [state.recipe_tags, state.tags, recipeId]);

  const stats = useMemo(
    () => recipeStatsMap.get(recipeId) ?? getEmptyRecipeStats(recipeId),
    [recipeStatsMap, recipeId]
  );

  const [servingMultiplier, setServingMultiplier] = useState<number>(1);
  const [checkedIngredientIds, setCheckedIngredientIds] = useState<Set<string>>(
    new Set()
  );
  const [selectedImageId, setSelectedImageId] = useState<string | '__illustrated__'>(
    '__illustrated__'
  );

  // Meal Plan quick popover
  const [showPlanPopover, setShowPlanPopover] = useState(false);
  const [planDate, setPlanDate] = useState(() =>
    getLocalDateString(new Date(), state.profile.timezone)
  );

  // Interactive step timers
  const [timers, setTimers] = useState<
    Record<string, { remaining: number; running: boolean; initial: number }>
  >({});

  // Inline step editing
  const [editingStepsMode, setEditingStepsMode] = useState(false);
  const [draftSteps, setDraftSteps] = useState<
    Array<{ instruction: string; duration_seconds: number | null }>
  >([]);

  // Personal notes state
  const [notesForm, setNotesForm] = useState<RecipePersonalNotes>({
    tasting_notes: '',
    preparation_tips: '',
    substitutions: '',
    texture_adjustments: '',
    variations: '',
    improve_next_time: '',
  });

  // AI Image Prompt & Generation state
  const [showPromptPanel, setShowPromptPanel] = useState(false);
  const [aiProviderStatus, setAiProviderStatus] = useState<{
    configured: boolean;
    provider: string | null;
    estimatedCostMyr: number;
  } | null>(null);
  const [confirmAiGenOpen, setConfirmAiGenOpen] = useState(false);
  const [isGeneratingAi, setIsGeneratingAi] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  useEffect(() => {
    if (!recipe) return;
    setNotesForm(recipe.personal_notes);
    setSelectedImageId(recipe.cover_image_id ?? rImages[0]?.id ?? '__illustrated__');
  }, [recipe, rImages]);

  // Countdown tick for running preparation timers
  useEffect(() => {
    const hasRunning = Object.values(timers).some((t) => t.running && t.remaining > 0);
    if (!hasRunning) return;

    const interval = setInterval(() => {
      setTimers((prev) => {
        const next = { ...prev };
        for (const [stepId, t] of Object.entries(next)) {
          if (t.running && t.remaining > 0) {
            const rem = t.remaining - 1;
            next[stepId] = {
              ...t,
              remaining: rem,
              running: rem > 0,
            };
            if (rem === 0) {
              addToast('Preparation step timer finished!', 'info');
            }
          }
        }
        return next;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [timers, addToast]);

  // Check server AI provider status when prompt panel opens
  useEffect(() => {
    if (!showPromptPanel || aiProviderStatus !== null) return;
    fetch('/api/generate-image')
      .then((r) => r.json())
      .then((data) => setAiProviderStatus(data))
      .catch(() =>
        setAiProviderStatus({
          configured: false,
          provider: null,
          estimatedCostMyr: 0.18,
        })
      );
  }, [showPromptPanel, aiProviderStatus]);

  const estimates = useMemo(
    () =>
      recipe
        ? calculateRecipeNutritionAndCost(
            rIngs,
            ingredientsMap,
            state.pantry_batches,
            servingMultiplier,
            recipe.servings
          )
        : null,
    [recipe, rIngs, ingredientsMap, state.pantry_batches, servingMultiplier]
  );

  const pantryAvailability = useMemo(
    () =>
      checkRecipePantryAvailability(
        rIngs,
        ingredientsMap,
        state.pantry_batches,
        servingMultiplier,
        getLocalDateString(new Date(), state.profile.timezone)
      ),
    [rIngs, ingredientsMap, state.pantry_batches, servingMultiplier, state.profile.timezone]
  );

  const dynamicPrompt = useMemo(
    () =>
      recipe ? buildDrinkPhotographyPrompt(recipe, rIngs, ingredientsMap) : '',
    [recipe, rIngs, ingredientsMap]
  );

  if (!recipe || !estimates) {
    return (
      <div className="rounded-3xl bg-white border border-cafe-border p-12 text-center space-y-4">
        <h1 className="font-serif text-3xl font-bold text-cafe-text">
          Recipe not found
        </h1>
        <Link
          href="/recipes"
          className="inline-flex items-center gap-2 rounded-2xl bg-cafe-coffee text-white px-5 py-2.5 text-sm font-semibold"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Recipe Library</span>
        </Link>
      </div>
    );
  }

  const isFavourite = favouriteIds.has(recipe.id);
  const f1Rows = rIngs.filter((ri) => ri.component_type === 'f1_flavour');
  const baseRows = rIngs.filter((ri) => ri.component_type === 'base');
  const flavouringRows = rIngs.filter((ri) => ri.component_type === 'flavouring');
  const bottomRows = rIngs.filter((ri) => ri.component_type === 'bottom_layer');
  const decorationRows = rIngs.filter((ri) => ri.component_type === 'glass_decoration');
  const toppingRows = rIngs.filter((ri) => ri.component_type === 'topping');

  const missingIngIds = new Set(
    pantryAvailability.missingItems.map((m) => m.ingredient.id)
  );

  const toggleIngredientCheck = (id: string) => {
    setCheckedIngredientIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handlePhotoUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    imageType: 'actual_photo' | 'uploaded_reference'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await readAndCompressImageFile(file);
    const newImgId = addRecipeImage(
      recipe.id,
      {
        image_url: dataUrl,
        image_type: imageType,
        caption:
          imageType === 'actual_photo'
            ? 'My actual café shake photograph'
            : 'Uploaded reference image',
      },
      true
    );
    setSelectedImageId(newImgId);
  };

  const handleGenerateAiPhoto = async () => {
    setConfirmAiGenOpen(false);
    setIsGeneratingAi(true);
    try {
      const res = await fetch('/api/generate-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: dynamicPrompt,
          recipeName: recipe.name_en,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.imageUrl) {
        addToast(data.error || 'AI generation unavailable', 'error');
      } else {
        const newId = addRecipeImage(
          recipe.id,
          {
            image_url: data.imageUrl,
            image_type: 'ai_generated',
            generation_prompt: dynamicPrompt,
            caption: 'AI Visual Inspiration',
          },
          true
        );
        setSelectedImageId(newId);
      }
    } catch {
      addToast('Failed to reach image generation service', 'error');
    } finally {
      setIsGeneratingAi(false);
    }
  };

  const activeDisplayedImage =
    selectedImageId === '__illustrated__'
      ? null
      : rImages.find((img) => img.id === selectedImageId) ?? null;

  const scaledServings = decMul(recipe.servings, servingMultiplier, 2);

  return (
    <div className="space-y-8 animate-cafe-in">
      {/* Top Breadcrumb & Primary Utility Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/recipes"
          className="inline-flex items-center gap-2 text-sm font-medium text-cafe-muted hover:text-cafe-text"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Recipe Library</span>
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => toggleFavourite(recipe.id)}
            className={`inline-flex items-center gap-1.5 rounded-2xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
              isFavourite
                ? 'bg-[#E9BCC8]/40 border-[#D99BB0] text-cafe-coffee'
                : 'bg-white border-cafe-border text-cafe-text hover:bg-cafe-bg'
            }`}
          >
            <Heart
              className={`w-4 h-4 ${
                isFavourite ? 'fill-[#D65A7A] text-[#D65A7A]' : ''
              }`}
            />
            <span>{isFavourite ? 'Favourited' : 'Favourite'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              const copyId = duplicateRecipe(recipe.id);
              if (copyId) router.push(`/recipes/${copyId}`);
            }}
            className="inline-flex items-center gap-1.5 rounded-2xl border border-cafe-border bg-white px-3.5 py-2 text-xs font-semibold text-cafe-text hover:bg-cafe-bg"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>Duplicate</span>
          </button>

          <Link
            href={`/builder?edit=${recipe.id}`}
            className="inline-flex items-center gap-1.5 rounded-2xl border border-cafe-border bg-white px-3.5 py-2 text-xs font-semibold text-cafe-text hover:bg-cafe-bg"
          >
            <Edit3 className="w-3.5 h-3.5" />
            <span>Edit in Shake Lab</span>
          </Link>

          <button
            type="button"
            onClick={() => archiveRecipe(recipe.id)}
            className="inline-flex items-center gap-1.5 rounded-2xl border border-cafe-border bg-white px-3 py-2 text-xs font-medium text-cafe-muted hover:text-cafe-text"
          >
            <Archive className="w-3.5 h-3.5" />
            <span>Archive</span>
          </button>

          <button
            type="button"
            onClick={() => setConfirmDeleteOpen(true)}
            className="p-2 rounded-2xl border border-cafe-border bg-white text-cafe-muted hover:text-red-600"
            aria-label="Delete recipe"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* ==================== HERO HEADER & PHOTOGRAPHY ==================== */}
      <section className="rounded-3xl bg-white border border-cafe-border overflow-hidden shadow-cafe">
        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Left: Hero 4:5 Visual + Gallery Strip */}
          <div className="lg:col-span-5 bg-[#F6F1E9] p-4 sm:p-6 flex flex-col justify-between space-y-4">
            <div className="rounded-2xl overflow-hidden border border-cafe-border/70 shadow-sm bg-white">
              {activeDisplayedImage ? (
                <div className="relative w-full aspect-[4/5]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={activeDisplayedImage.image_url}
                    alt={recipe.name_en}
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-cafe-coffee/85 text-white px-3 py-1 text-xs font-medium backdrop-blur-sm">
                    {activeDisplayedImage.image_type === 'actual_photo'
                      ? '📷 My Actual Drink Photo'
                      : activeDisplayedImage.image_type === 'ai_generated'
                      ? '✨ AI Visual Inspiration'
                      : '🖼️ Uploaded Reference'}
                  </span>
                </div>
              ) : (
                <IllustratedCafeGlass
                  spec={recipe.visual_spec}
                  recipeIngredients={rIngs}
                  ingredientsMap={ingredientsMap}
                  title={`Illustration of ${recipe.name_en}`}
                />
              )}
            </div>

            {/* Thumbnail Switcher */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setSelectedImageId('__illustrated__')}
                className={`w-14 aspect-[4/5] rounded-xl overflow-hidden border-2 shrink-0 ${
                  selectedImageId === '__illustrated__'
                    ? 'border-cafe-coffee'
                    : 'border-cafe-border opacity-75'
                }`}
                title="Illustrated Café Layer Preview"
              >
                <IllustratedCafeGlass
                  spec={recipe.visual_spec}
                  recipeIngredients={rIngs}
                  ingredientsMap={ingredientsMap}
                  title={`Illustration of ${recipe.name_en}`}
                  showBadge={false}
                />
              </button>

              {rImages.map((img) => (
                <div key={img.id} className="relative group shrink-0">
                  <button
                    type="button"
                    onClick={() => setSelectedImageId(img.id)}
                    className={`w-14 aspect-[4/5] rounded-xl overflow-hidden border-2 block ${
                      selectedImageId === img.id
                        ? 'border-cafe-coffee'
                        : 'border-cafe-border opacity-80'
                    }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={img.image_url}
                      alt="Thumbnail"
                      className="w-full h-full object-cover"
                    />
                  </button>
                  {recipe.cover_image_id !== img.id && (
                    <button
                      type="button"
                      onClick={() => setRecipeCoverImage(recipe.id, img.id)}
                      className="hidden group-hover:block absolute -top-1.5 -left-1.5 bg-cafe-coffee text-white text-[9px] px-1.5 py-0.5 rounded-full shadow"
                    >
                      Set Cover
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      deleteRecipeImage(img.id);
                      if (selectedImageId === img.id) {
                        setSelectedImageId('__illustrated__');
                      }
                    }}
                    className="hidden group-hover:block absolute -top-1.5 -right-1.5 bg-red-600 text-white p-0.5 rounded-full shadow"
                    title="Delete photo"
                  >
                    <Trash2 className="w-2.5 h-2.5" />
                  </button>
                </div>
              ))}
            </div>

            {/* Upload Actual Photo & AI Prompt Controls */}
            <div className="grid grid-cols-2 gap-2">
              <label className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-white border border-cafe-border px-3 py-2 text-xs font-semibold text-cafe-coffee cursor-pointer hover:bg-cafe-vanilla/40 transition-colors">
                <Camera className="w-3.5 h-3.5" />
                <span>Upload My Photo</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handlePhotoUpload(e, 'actual_photo')}
                  className="hidden"
                />
              </label>

              <button
                type="button"
                onClick={() => setShowPromptPanel(!showPromptPanel)}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-white border border-cafe-border px-3 py-2 text-xs font-semibold text-cafe-text hover:bg-cafe-vanilla/40 transition-colors"
              >
                <Wand2 className="w-3.5 h-3.5 text-cafe-latte" />
                <span>AI Photo &amp; Prompt</span>
              </button>
            </div>
          </div>

          {/* Right: Recipe Identity, F1 Composition & Primary Actions */}
          <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-cafe-vanilla/75 px-3 py-1 text-xs font-semibold text-cafe-coffee">
                  {recipe.category}
                </span>
                {rTags.map((t) => (
                  <span
                    key={t.id}
                    className="rounded-full bg-cafe-bg border border-cafe-border px-2.5 py-0.5 text-xs text-cafe-muted"
                  >
                    {t.name}
                  </span>
                ))}
                {recipe.is_creative_suggestion && (
                  <span className="rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[11px] text-amber-900">
                    Creative Suggestion · Untested
                  </span>
                )}
              </div>

              <div>
                <h1 className="font-serif text-3xl sm:text-4xl font-bold text-cafe-text">
                  {recipe.name_en}
                </h1>
                {recipe.name_zh && (
                  <p className="text-lg font-medium text-cafe-latte mt-0.5">
                    {recipe.name_zh}
                  </p>
                )}
              </div>

              <p className="text-sm text-cafe-text/90 leading-relaxed">
                {recipe.description}
              </p>

              {recipe.flavour_profile && (
                <div className="rounded-2xl bg-cafe-bg/80 border border-cafe-border/80 px-4 py-2.5 text-xs text-cafe-muted">
                  <strong className="text-cafe-text">Flavour Profile:</strong>{' '}
                  {recipe.flavour_profile}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-4 text-xs text-cafe-muted">
                <span className="inline-flex items-center gap-1.5 font-medium text-cafe-text">
                  <Clock className="w-4 h-4 text-cafe-latte" />
                  {recipe.preparation_time} min prep
                </span>
                <span>·</span>
                <span>Difficulty: {recipe.difficulty}</span>
                <span>·</span>
                <span>Base recipe: {recipe.servings} glass</span>
              </div>

              {/* Dynamic Segmented F1 Flavour Bar */}
              <F1CompositionBar
                entries={f1Rows.map((r) => ({
                  ingredient_id: r.ingredient_id,
                  quantity: r.quantity,
                  unit: r.unit,
                }))}
                ingredientsMap={ingredientsMap}
                servingMultiplier={servingMultiplier}
                defaultTargetScoops={
                  state.profile.preferences.coachFormula.defaultF1Scoops
                }
                showTargetWarning
              />
            </div>

            {/* Action Buttons Bar */}
            <div className="space-y-3 pt-2 border-t border-cafe-border/70">
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() =>
                    openLogModal({
                      preselectedRecipeId: recipe.id,
                      servingMultiplier: scaledServings,
                    })
                  }
                  className="inline-flex items-center gap-2 rounded-2xl bg-cafe-coffee text-white px-5 py-3 text-sm font-semibold hover:bg-[#46342A] shadow-sm"
                >
                  <Utensils className="w-4 h-4" />
                  <span>Make This Shake / Log Consumption</span>
                </button>

                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setShowPlanPopover(!showPlanPopover)}
                    className="inline-flex items-center gap-2 rounded-2xl border border-cafe-border bg-white px-4 py-3 text-xs font-semibold text-cafe-text hover:bg-cafe-bg"
                  >
                    <CalendarPlus className="w-4 h-4 text-cafe-latte" />
                    <span>Add to Meal Plan</span>
                  </button>

                  {showPlanPopover && (
                    <div className="absolute left-0 mt-2 z-30 w-64 rounded-2xl bg-white border border-cafe-border shadow-cafe-modal p-3.5 space-y-2.5">
                      <span className="block text-xs font-semibold text-cafe-text">
                        Schedule Breakfast Date
                      </span>
                      <input
                        type="date"
                        value={planDate}
                        onChange={(e) => setPlanDate(e.target.value)}
                        className="w-full rounded-xl border border-cafe-border px-2.5 py-1.5 text-xs"
                      />
                      <div className="flex justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setShowPlanPopover(false)}
                          className="px-2.5 py-1 rounded-lg text-xs text-cafe-muted"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            addMealPlan({
                              recipe_id: recipe.id,
                              planned_date: planDate,
                              servings: scaledServings,
                            });
                            setShowPlanPopover(false);
                          }}
                          className="px-3 py-1 rounded-lg bg-cafe-coffee text-white text-xs font-semibold"
                        >
                          Add Plan
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() =>
                    addIngredientsToShoppingList(
                      rIngs.map((ri) => ({
                        ingredient_id: ri.ingredient_id,
                        quantity: decMul(ri.quantity, servingMultiplier, 4),
                        unit: ri.unit,
                      })),
                      'recipe',
                      true
                    )
                  }
                  className="inline-flex items-center gap-2 rounded-2xl border border-cafe-border bg-white px-4 py-3 text-xs font-semibold text-cafe-text hover:bg-cafe-bg"
                >
                  <ShoppingBag className="w-4 h-4 text-cafe-latte" />
                  <span>
                    {pantryAvailability.missingCount > 0
                      ? `Add ${pantryAvailability.missingCount} Missing to Shopping List`
                      : 'Check / Add to Shopping List'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Expandable Dynamic AI Photography Prompt & Generator Panel */}
        {showPromptPanel && (
          <div className="border-t border-cafe-border bg-[#FCF9F5] p-6 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="font-serif text-xl font-semibold text-cafe-text">
                  Custom 4:5 Café Drink Photography Prompt
                </h3>
                <p className="text-xs text-cafe-muted">
                  Dynamically generated from this recipe&apos;s exact F1 blend, bottom
                  layer, glass swirls, and toppings.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(dynamicPrompt);
                    addToast('Copied structured AI drink prompt to clipboard!');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-cafe-border bg-white px-3.5 py-2 text-xs font-semibold text-cafe-text hover:bg-cafe-bg"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy Image Prompt</span>
                </button>

                {aiProviderStatus?.configured ? (
                  <button
                    type="button"
                    disabled={isGeneratingAi}
                    onClick={() => setConfirmAiGenOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-cafe-coffee text-white px-4 py-2 text-xs font-semibold hover:bg-[#46342A] disabled:opacity-50"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>
                      {isGeneratingAi
                        ? 'Generating Café Photo...'
                        : `Generate AI Photo (~RM ${aiProviderStatus.estimatedCostMyr.toFixed(2)})`}
                    </span>
                  </button>
                ) : (
                  <span className="text-[11px] rounded-xl bg-cafe-vanilla/60 px-3 py-2 text-cafe-coffee">
                    No server AI API key configured · Copy prompt or upload image manually
                  </span>
                )}
              </div>
            </div>

            <div className="rounded-2xl bg-white border border-cafe-border p-3.5 text-xs text-cafe-text leading-relaxed font-mono">
              {dynamicPrompt}
            </div>
          </div>
        )}
      </section>

      {/* ==================== PERSONAL STATISTICS (DERIVED FROM JOURNAL) ==================== */}
      <section className="rounded-3xl bg-white border border-cafe-border p-6 shadow-cafe space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-2xl font-bold text-cafe-text">
            My Personal Café History with This Glass
          </h2>
          <span className="text-xs text-cafe-muted">
            Calculated live from Breakfast Journal entries
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
          {[
            { label: 'Times Made', value: `${stats.times_made}x` },
            { label: 'Times Consumed', value: `${stats.times_consumed}x` },
            { label: 'First Made', value: formatDateDisplay(stats.first_made_at) },
            { label: 'Last Made', value: formatDateDisplay(stats.last_made_at) },
            {
              label: 'Last Consumed',
              value: formatDateDisplay(stats.last_consumed_at),
            },
            {
              label: 'Avg Personal Rating',
              value:
                stats.average_rating !== null
                  ? `★ ${stats.average_rating} (${stats.rating_count})`
                  : 'Not rated',
            },
            {
              label: 'Avg Recorded Cost',
              value:
                stats.average_actual_cost !== null
                  ? formatCurrency(stats.average_actual_cost)
                  : 'Not recorded',
            },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-2xl bg-cafe-bg/75 border border-cafe-border/80 p-3"
            >
              <span className="block text-[11px] text-cafe-muted">{stat.label}</span>
              <span className="block text-sm font-bold text-cafe-text mt-0.5">
                {stat.value}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* ==================== INGREDIENTS (5 SECTIONS) & PREPARATION ==================== */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left 7 cols: 5-Section Ingredients + Serving Multiplier */}
        <section className="lg:col-span-7 rounded-3xl bg-white border border-cafe-border p-6 shadow-cafe space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-cafe-border">
            <div>
              <h2 className="font-serif text-2xl font-bold text-cafe-text">
                Layered Café Ingredients
              </h2>
              <p className="text-xs text-cafe-muted">
                Tick off items as you prep · All quantities scale automatically
              </p>
            </div>

            {/* Serving Size Multiplier Controls */}
            <div className="inline-flex items-center gap-2 rounded-2xl bg-cafe-bg border border-cafe-border px-3 py-1.5">
              <span className="text-xs font-medium text-cafe-muted">Servings:</span>
              <button
                type="button"
                onClick={() =>
                  setServingMultiplier((m) => Math.max(0.5, decAdd(m, -0.5, 2)))
                }
                className="w-6 h-6 rounded-lg bg-white border border-cafe-border flex items-center justify-center hover:bg-cafe-vanilla"
                aria-label="Decrease servings"
              >
                <Minus className="w-3 h-3" />
              </button>
              <span className="text-sm font-bold text-cafe-coffee min-w-[3.5rem] text-center">
                {formatQuantity(scaledServings)} {scaledServings === 1 ? 'glass' : 'glasses'}
              </span>
              <button
                type="button"
                onClick={() => setServingMultiplier((m) => decAdd(m, 0.5, 2))}
                className="w-6 h-6 rounded-lg bg-white border border-cafe-border flex items-center justify-center hover:bg-cafe-vanilla"
                aria-label="Increase servings"
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>
          </div>

          {/* 5 Structured Ingredient Sections (A -> E) */}
          {(
            [
              {
                code: 'A',
                title: 'A. Shake Base (Formula 1 + F3 + Liquids)',
                items: [...f1Rows, ...baseRows],
              },
              {
                code: 'B',
                title: 'B. Flavouring Ingredients (Blended In)',
                items: flavouringRows,
              },
              {
                code: 'C',
                title: 'C. Bottom Layer',
                items: bottomRows,
              },
              {
                code: 'D',
                title: 'D. Glass Wall Decoration',
                items: decorationRows,
              },
              {
                code: 'E',
                title: 'E. Toppings',
                items: toppingRows,
              },
            ] as const
          ).map((sec) => (
            <div key={sec.code} className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-cafe-coffee bg-cafe-vanilla/45 px-3 py-1.5 rounded-xl">
                {sec.title}
              </h3>

              {sec.items.length === 0 ? (
                <p className="text-xs text-cafe-muted italic px-3 py-1">
                  None used in this recipe
                </p>
              ) : (
                <ul className="divide-y divide-cafe-border/60">
                  {sec.items.map((ri) => {
                    const ing = ingredientsMap.get(ri.ingredient_id);
                    const scaledQty = decMul(ri.quantity, servingMultiplier, 2);
                    const checked = checkedIngredientIds.has(ri.id);
                    const isMissing = missingIngIds.has(ri.ingredient_id);

                    return (
                      <li
                        key={ri.id}
                        className="py-2.5 px-2 flex items-center justify-between gap-3 hover:bg-cafe-bg/50 rounded-xl transition-colors"
                      >
                        <label className="flex items-center gap-3 cursor-pointer min-w-0 flex-1">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleIngredientCheck(ri.id)}
                            className="w-4 h-4 rounded border-cafe-border text-cafe-coffee"
                          />
                          <div className="min-w-0">
                            <span
                              className={`text-sm font-medium block truncate ${
                                checked
                                  ? 'line-through text-cafe-muted'
                                  : 'text-cafe-text'
                              }`}
                            >
                              {ing?.name_en ?? ri.ingredient_id}
                              {ing?.name_zh ? (
                                <span className="text-xs text-cafe-muted ml-1.5">
                                  {ing.name_zh}
                                </span>
                              ) : null}
                            </span>
                            {ri.notes && (
                              <span className="block text-[11px] text-cafe-muted">
                                {ri.notes}
                              </span>
                            )}
                          </div>
                        </label>

                        <div className="flex items-center gap-2 shrink-0">
                          {isMissing && (
                            <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                              Low / Missing
                            </span>
                          )}
                          <span className="text-sm font-bold text-cafe-coffee">
                            {formatQuantity(scaledQty)} {ri.unit}
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          ))}
        </section>

        {/* Right 5 cols: Preparation Instructions + Timers + Nutrition & Cost */}
        <div className="lg:col-span-5 space-y-6">
          {/* Preparation Steps with Optional Timers & Inline Editing */}
          <section className="rounded-3xl bg-white border border-cafe-border p-6 shadow-cafe space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-2xl font-bold text-cafe-text">
                Preparation Steps
              </h2>
              {!editingStepsMode ? (
                <button
                  type="button"
                  onClick={() => {
                    setDraftSteps(
                      rSteps.map((s) => ({
                        instruction: s.instruction,
                        duration_seconds: s.duration_seconds,
                      }))
                    );
                    setEditingStepsMode(true);
                  }}
                  className="text-xs font-semibold text-cafe-coffee hover:underline"
                >
                  Edit Steps
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingStepsMode(false)}
                    className="text-xs text-cafe-muted"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      upsertRecipe({
                        id: recipe.id,
                        name_en: recipe.name_en,
                        name_zh: recipe.name_zh,
                        description: recipe.description,
                        flavour_profile: recipe.flavour_profile,
                        category: recipe.category,
                        preparation_time: recipe.preparation_time,
                        difficulty: recipe.difficulty,
                        servings: recipe.servings,
                        status: recipe.status,
                        visual_spec: recipe.visual_spec,
                        tag_ids: rTags.map((t) => t.id),
                        ingredients: rIngs.map((ri) => ({
                          ingredient_id: ri.ingredient_id,
                          component_type: ri.component_type,
                          quantity: ri.quantity,
                          unit: ri.unit,
                          notes: ri.notes,
                        })),
                        steps: draftSteps,
                      });
                      setEditingStepsMode(false);
                    }}
                    className="px-3 py-1 rounded-xl bg-cafe-coffee text-white text-xs font-semibold"
                  >
                    Save Steps
                  </button>
                </div>
              )}
            </div>

            {editingStepsMode ? (
              <div className="space-y-3">
                {draftSteps.map((ds, idx) => (
                  <div
                    key={idx}
                    className="rounded-2xl border border-cafe-border p-3 space-y-2 bg-cafe-bg/50"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-cafe-coffee">
                        Step {idx + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setDraftSteps((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="text-xs text-red-600"
                      >
                        Remove
                      </button>
                    </div>
                    <textarea
                      rows={2}
                      value={ds.instruction}
                      onChange={(e) =>
                        setDraftSteps((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, instruction: e.target.value } : item
                          )
                        )
                      }
                      className="w-full rounded-xl border border-cafe-border bg-white p-2 text-xs"
                    />
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-cafe-muted">
                        Timer (seconds, optional):
                      </span>
                      <input
                        type="number"
                        min="0"
                        value={ds.duration_seconds ?? ''}
                        onChange={(e) =>
                          setDraftSteps((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? {
                                    ...item,
                                    duration_seconds: e.target.value
                                      ? Number(e.target.value)
                                      : null,
                                  }
                                : item
                            )
                          )
                        }
                        className="w-20 rounded-lg border border-cafe-border bg-white px-2 py-1 text-xs"
                      />
                    </div>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    setDraftSteps((prev) => [
                      ...prev,
                      { instruction: '', duration_seconds: null },
                    ])
                  }
                  className="w-full py-2 rounded-xl border border-dashed border-cafe-latte text-xs font-semibold text-cafe-coffee"
                >
                  + Add Step
                </button>
              </div>
            ) : (
              <ol className="space-y-3.5">
                {rSteps.map((step) => {
                  const timer = timers[step.id] ?? {
                    remaining: step.duration_seconds ?? 0,
                    running: false,
                    initial: step.duration_seconds ?? 0,
                  };

                  return (
                    <li
                      key={step.id}
                      className="flex items-start gap-3 rounded-2xl bg-cafe-bg/60 border border-cafe-border/70 p-3.5"
                    >
                      <span className="w-6 h-6 rounded-full bg-cafe-coffee text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                        {step.step_number}
                      </span>
                      <div className="flex-1 space-y-2">
                        <p className="text-sm text-cafe-text leading-relaxed">
                          {step.instruction}
                        </p>

                        {step.duration_seconds && step.duration_seconds > 0 && (
                          <div className="inline-flex items-center gap-2 rounded-xl bg-white border border-cafe-border px-2.5 py-1 text-xs">
                            <Timer className="w-3.5 h-3.5 text-cafe-latte" />
                            <span className="font-mono font-semibold text-cafe-coffee">
                              {Math.floor(timer.remaining / 60)}:
                              {String(timer.remaining % 60).padStart(2, '0')}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setTimers((prev) => ({
                                  ...prev,
                                  [step.id]: {
                                    ...timer,
                                    remaining:
                                      timer.remaining === 0
                                        ? step.duration_seconds!
                                        : timer.remaining,
                                    running: !timer.running,
                                  },
                                }))
                              }
                              className="p-1 rounded-lg bg-cafe-vanilla/70 text-cafe-coffee"
                              aria-label={timer.running ? 'Pause timer' : 'Start timer'}
                            >
                              {timer.running ? (
                                <Pause className="w-3 h-3" />
                              ) : (
                                <Play className="w-3 h-3" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setTimers((prev) => ({
                                  ...prev,
                                  [step.id]: {
                                    remaining: step.duration_seconds!,
                                    running: false,
                                    initial: step.duration_seconds!,
                                  },
                                }))
                              }
                              className="p-1 text-cafe-muted hover:text-cafe-text"
                              aria-label="Reset timer"
                            >
                              <RotateCcw className="w-3 h-3" />
                            </button>
                          </div>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>

          {/* Nutrition & Cost Estimates Card */}
          <section className="rounded-3xl bg-white border border-cafe-border p-6 shadow-cafe space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-serif text-2xl font-bold text-cafe-text">
                  Estimated Nutrition &amp; Cost
                </h2>
                <p className="text-xs text-cafe-muted">
                  For {formatQuantity(scaledServings)}{' '}
                  {scaledServings === 1 ? 'glass' : 'glasses'} · Clearly labeled estimates
                </p>
              </div>
              {estimates.overallNutritionStatus !== 'complete' && (
                <span className="rounded-full bg-amber-50 border border-amber-200 px-2.5 py-1 text-[11px] font-semibold text-amber-800">
                  {estimates.overallNutritionStatus === 'unknown'
                    ? 'Unknown Nutrition'
                    : 'Incomplete Data'}
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {(
                [
                  ['Calories', estimates.calories, 'kcal'],
                  ['Protein', estimates.protein, 'g'],
                  ['Carbohydrates', estimates.carbohydrates, 'g'],
                  ['Fat', estimates.fat, 'g'],
                  ['Dietary Fibre', estimates.fibre, 'g'],
                  ['Total Sugar', estimates.sugar, 'g'],
                  ['Caffeine (known)', estimates.caffeine, 'mg'],
                ] as const
              ).map(([label, metric, unit]) => (
                <div
                  key={label}
                  className="rounded-2xl bg-cafe-bg/75 border border-cafe-border/80 p-3"
                >
                  <span className="block text-[11px] text-cafe-muted">{label}</span>
                  <span className="block text-base font-bold text-cafe-text mt-0.5">
                    {metric.value !== null ? `~${metric.value} ${unit}` : 'Unknown'}
                  </span>
                  {metric.status === 'incomplete' && (
                    <span className="block text-[10px] text-amber-800">
                      +{metric.missingIngredients.length} unconfigured
                    </span>
                  )}
                </div>
              ))}

              <div className="rounded-2xl bg-cafe-vanilla/55 border border-cafe-latte/50 p-3">
                <span className="block text-[11px] text-cafe-coffee font-medium">
                  Est. Cost ({formatQuantity(scaledServings)}x)
                </span>
                <span className="block text-base font-bold text-cafe-coffee mt-0.5">
                  {formatCurrency(estimates.totalCost.value)}
                </span>
                <span className="block text-[10px] text-cafe-muted">
                  {formatCurrency(estimates.costPerServing.value)} / serving
                </span>
              </div>
            </div>

            {estimates.missingNutritionNames.length > 0 && (
              <div className="rounded-2xl bg-amber-50/80 border border-amber-200 p-3 text-xs text-amber-900 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  Missing nutrition metadata for:{' '}
                  <strong>{estimates.missingNutritionNames.join(', ')}</strong>. Missing
                  values are never treated as zero—configure them in Pantry/Settings for a
                  complete total.
                </span>
              </div>
            )}
          </section>
        </div>
      </div>

      {/* ==================== PERSONAL NOTES & REFINEMENT JOURNAL ==================== */}
      <section className="rounded-3xl bg-white border border-cafe-border p-6 shadow-cafe space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-serif text-2xl font-bold text-cafe-text">
              Barista Notes &amp; Continuous Refinement
            </h2>
            <p className="text-xs text-cafe-muted">
              Record tasting notes, substitutions, texture tweaks, and ideas for next time
            </p>
          </div>
          <button
            type="button"
            onClick={() => updateRecipeNotes(recipe.id, notesForm)}
            className="inline-flex items-center gap-1.5 rounded-2xl bg-cafe-coffee text-white px-4 py-2 text-xs font-semibold hover:bg-[#46342A]"
          >
            <Check className="w-3.5 h-3.5" />
            <span>Save Notes</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {(
            [
              ['tasting_notes', 'Tasting Notes', 'Aroma, sweetness balance, aftertaste...'],
              ['preparation_tips', 'Preparation Tips', 'Glass chilling, blending order...'],
              ['substitutions', 'Ingredient Substitutions', 'Alternative milks, fruits, toppings...'],
              ['texture_adjustments', 'Texture Adjustments', 'Water/ice tweaks for thickness...'],
              ['variations', 'Personal Recipe Variations', 'Ratio experiments to try...'],
              ['improve_next_time', 'What to Improve Next Time', 'Less ice? More cinnamon?'],
            ] as const
          ).map(([field, title, placeholder]) => (
            <div key={field} className="space-y-1">
              <label className="block text-xs font-semibold text-cafe-text">
                {title}
              </label>
              <textarea
                rows={3}
                value={notesForm[field]}
                onChange={(e) =>
                  setNotesForm((prev) => ({ ...prev, [field]: e.target.value }))
                }
                placeholder={placeholder}
                className="w-full rounded-2xl border border-cafe-border bg-cafe-bg/50 px-3.5 py-2.5 text-xs text-cafe-text leading-relaxed focus:outline-none focus:border-cafe-coffee focus:bg-white"
              />
            </div>
          ))}
        </div>
      </section>

      {/* AI Generation Cost Confirmation Dialog */}
      <ConfirmDialog
        open={confirmAiGenOpen}
        variant="warning"
        title="Generate AI Drink Photograph?"
        description={`This will send the structured café photography prompt to your configured server provider (${
          aiProviderStatus?.provider ?? 'AI API'
        }). Estimated API generation cost: ~RM ${(
          aiProviderStatus?.estimatedCostMyr ?? 0.18
        ).toFixed(2)}. Generated photos are labeled as AI Visual Inspiration.`}
        confirmLabel="Generate Photograph"
        onConfirm={handleGenerateAiPhoto}
        onCancel={() => setConfirmAiGenOpen(false)}
      />

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        open={confirmDeleteOpen}
        title="Delete This Recipe?"
        description="Are you sure you want to permanently delete this recipe? Past Breakfast Journal entries will still retain their historical snapshots."
        confirmLabel="Delete Permanently"
        onConfirm={() => {
          deleteRecipe(recipe.id);
          router.push('/recipes');
        }}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </div>
  );
}
