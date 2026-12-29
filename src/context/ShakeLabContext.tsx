'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createInitialDatabaseState } from '@/data/initial-state';
import { LOCAL_USER_ID } from '@/data/seed-ingredients';
import {
  aggregateShoppingRequirements,
  calculateRecipeNutritionAndCost,
  computeAllRecipeStatistics,
  IngredientLineInput,
  resolveIngredientLineCost,
} from '@/lib/calculations';
import {
  applyJournalDeductions,
  reverseJournalDeductions,
} from '@/lib/inventory-engine';
import { decAdd, decMul, decSub } from '@/lib/math';
import {
  FullBackupSchema,
  RecipeCollectionExportSchema,
} from '@/lib/portability';
import {
  clearLocalDatabaseState,
  loadLocalDatabaseState,
  saveLocalDatabaseState,
} from '@/lib/storage/idb';
import {
  getSupabaseBrowserClient,
  isSupabaseConfigured,
} from '@/lib/supabase/client';
import {
  pullStateFromSupabase,
  pushStateToSupabase,
} from '@/lib/supabase/sync';
import { getLocalDateString } from '@/lib/timezone';
import {
  DerivedRecipeStats,
  FeedbackTag,
  FlavourPresetIngredient,
  GlassVisualSpec,
  Ingredient,
  IngredientCategory,
  JournalEntry,
  JournalIngredient,
  MealPlanItem,
  MeasurementUnit,
  PantryBatch,
  Recipe,
  RecipeComponentType,
  RecipeImage,
  RecipeImageType,
  RecipeIngredient,
  RecipePersonalNotes,
  RecipeSnapshot,
  RecipeStep,
  ShakeLabDatabaseState,
  ShoppingItem,
  ShoppingSource,
  TransactionType,
  UserProfile,
} from '@/lib/types';
import { areUnitsCompatible, convertUnit } from '@/lib/units';

export interface ToastMessage {
  id: string;
  title: string;
  type: 'success' | 'info' | 'warning' | 'error';
}

export interface QuickLogModalState {
  open: boolean;
  preselectedRecipeId?: string | null;
  servingMultiplier?: number;
  mealPlanId?: string | null;
  editingEntryId?: string | null;
}

export interface UpsertRecipeInput {
  id?: string;
  name_en: string;
  name_zh: string;
  description: string;
  flavour_profile: string;
  category: string;
  preparation_time: number;
  difficulty: Recipe['difficulty'];
  servings: number;
  status: Recipe['status'];
  is_creative_suggestion?: boolean;
  parent_recipe_id?: string | null;
  personal_notes?: Partial<RecipePersonalNotes>;
  visual_spec: GlassVisualSpec;
  tag_ids: string[];
  ingredients: Array<{
    ingredient_id: string;
    component_type: RecipeComponentType;
    quantity: number;
    unit: MeasurementUnit;
    notes?: string | null;
  }>;
  steps: Array<{
    instruction: string;
    duration_seconds: number | null;
    image_url?: string | null;
  }>;
  images?: Array<{
    id?: string;
    image_url: string;
    image_type: RecipeImageType;
    generation_prompt?: string | null;
    caption?: string | null;
  }>;
  cover_image_id?: string | null;
  markFavourite?: boolean;
}

export interface SaveJournalEntryInput {
  id?: string; // If editing existing entry
  recipe_id: string | null;
  custom_recipe_name_en?: string;
  custom_recipe_name_zh?: string;
  servings: number;
  prepared_at: string | null;
  consumed_at: string | null;
  overall_rating: number | null;
  taste_rating: number | null;
  sweetness_rating: number | null;
  creaminess_rating: number | null;
  texture_rating: number | null;
  appearance_rating: number | null;
  satisfaction_rating: number | null;
  feedback_tags: FeedbackTag[];
  modifications_notes: string;
  notes: string;
  actual_cost: number | null;
  photo_url: string | null;
  deduct_from_pantry: boolean;
  meal_plan_id?: string | null;
  lines: Array<{
    ingredient_id: string;
    component_type: RecipeComponentType;
    actual_quantity: number;
    unit: MeasurementUnit;
  }>;
}

interface ShakeLabContextValue {
  state: ShakeLabDatabaseState;
  isHydrated: boolean;
  storageMode: 'local' | 'supabase';
  supabaseConfigured: boolean;
  supabaseUser: { id: string; email?: string } | null;
  isSyncingCloud: boolean;
  ingredientsMap: Map<string, Ingredient>;
  recipeStatsMap: Map<string, DerivedRecipeStats>;
  favouriteIds: Set<string>;
  f1Ingredients: Ingredient[];
  toasts: ToastMessage[];
  addToast: (title: string, type?: ToastMessage['type']) => void;
  dismissToast: (id: string) => void;
  quickLogModal: QuickLogModalState;
  openLogModal: (opts?: Omit<QuickLogModalState, 'open'>) => void;
  closeLogModal: () => void;

  // Profile & Settings
  updateProfile: (updates: Partial<UserProfile>) => void;

  // Recipes
  upsertRecipe: (input: UpsertRecipeInput) => string;
  duplicateRecipe: (recipeId: string) => string | null;
  archiveRecipe: (recipeId: string) => void;
  restoreRecipe: (recipeId: string) => void;
  deleteRecipe: (recipeId: string) => void;
  toggleFavourite: (recipeId: string) => void;
  updateRecipeNotes: (recipeId: string, notes: RecipePersonalNotes) => void;
  addRecipeImage: (
    recipeId: string,
    payload: {
      image_url: string;
      image_type: RecipeImageType;
      generation_prompt?: string | null;
      caption?: string | null;
    },
    setAsCover?: boolean
  ) => string;
  setRecipeCoverImage: (recipeId: string, imageId: string | null) => void;
  deleteRecipeImage: (imageId: string) => void;

  // Ingredients & Custom F1 Flavours & Presets
  upsertIngredient: (
    input: Omit<Ingredient, 'id' | 'user_id'> & { id?: string }
  ) => string;
  updateIngredientScoopWeight: (ingredientId: string, gramsPerScoop: number) => void;
  deleteIngredient: (ingredientId: string) => boolean;
  createTag: (name: string) => string;
  saveFlavourPreset: (
    name: string,
    items: Array<{ ingredient_id: string; quantity: number; unit: MeasurementUnit }>
  ) => string;
  deleteFlavourPreset: (presetId: string) => void;

  // Journal & Snapshots
  saveJournalEntry: (input: SaveJournalEntryInput) => string;
  markJournalEntryConsumed: (entryId: string, consumedAtISO?: string) => void;
  deleteJournalEntry: (entryId: string) => void;
  saveModificationAsVariation: (
    entryId: string,
    newNameEn: string,
    newNameZh: string
  ) => string | null;

  // Pantry
  addPantryBatch: (
    input: Omit<PantryBatch, 'id' | 'user_id'>
  ) => string;
  adjustPantryBatch: (
    batchId: string,
    newRemaining: number,
    txType: TransactionType,
    notes?: string
  ) => void;
  updatePantryBatchMeta: (
    batchId: string,
    updates: Partial<Omit<PantryBatch, 'id' | 'user_id' | 'remaining_quantity'>>
  ) => void;
  deletePantryBatch: (batchId: string) => void;

  // Meal Planner
  addMealPlan: (input: {
    recipe_id: string;
    planned_date: string;
    servings: number;
    notes?: string;
  }) => string;
  updateMealPlan: (
    id: string,
    updates: Partial<Pick<MealPlanItem, 'recipe_id' | 'planned_date' | 'servings' | 'status' | 'notes'>>
  ) => void;
  deleteMealPlan: (id: string) => void;
  duplicateWeekPlan: (sourceMonday: string, targetMonday: string) => number;
  replaceDateRangePlan: (
    startDate: string,
    endDate: string,
    items: Array<{ recipe_id: string; planned_date: string; servings: number }>
  ) => void;

  // Shopping List
  addIngredientsToShoppingList: (
    lines: IngredientLineInput[],
    source: ShoppingSource,
    subtractPantry?: boolean
  ) => number;
  generateShoppingFromDateRange: (startDate: string, endDate: string) => number;
  generateShoppingFromLowStock: () => number;
  addCustomShoppingItem: (input: {
    custom_name: string;
    ingredient_id?: string | null;
    category: IngredientCategory;
    quantity: number;
    unit: MeasurementUnit;
    estimated_cost?: number | null;
  }) => void;
  updateShoppingItem: (
    id: string,
    updates: Partial<Pick<ShoppingItem, 'quantity' | 'unit' | 'estimated_cost' | 'custom_name'>>
  ) => void;
  toggleShoppingItemPurchased: (id: string) => void;
  deleteShoppingItem: (id: string) => void;
  clearPurchasedShoppingItems: () => void;
  movePurchasedItemsToPantry: (
    entries: Array<{
      shopping_item_id: string;
      expiry_date: string | null;
      purchase_price: number | null;
      quantity: number;
      unit: MeasurementUnit;
    }>
  ) => number;

  // Portability & Cloud Sync
  importRecipesJson: (
    rawJson: string,
    duplicateStrategy: 'skip' | 'copy'
  ) => { ok: boolean; importedCount: number; skippedCount: number; error?: string };
  restoreFullBackupJson: (rawJson: string) => { ok: boolean; error?: string };
  resetToInitialDemoData: () => Promise<void>;
  syncToSupabaseCloud: () => Promise<{ ok: boolean; error?: string }>;
  refreshSupabaseSession: () => Promise<void>;
}

const ShakeLabContext = createContext<ShakeLabContextValue | null>(null);

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function ShakeLabProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<ShakeLabDatabaseState>(() =>
    createInitialDatabaseState()
  );
  const [isHydrated, setIsHydrated] = useState(false);
  const [supabaseUser, setSupabaseUser] = useState<{ id: string; email?: string } | null>(
    null
  );
  const [isSyncingCloud, setIsSyncingCloud] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [quickLogModal, setQuickLogModal] = useState<QuickLogModalState>({
    open: false,
  });

  const supabaseConfigured = useMemo(() => isSupabaseConfigured(), []);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const addToast = useCallback(
    (title: string, type: ToastMessage['type'] = 'success') => {
      const id = makeId('toast');
      setToasts((prev) => [...prev.slice(-3), { id, title, type }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3800);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const refreshSupabaseSession = useCallback(async () => {
    const client = getSupabaseBrowserClient();
    if (!client) {
      setSupabaseUser(null);
      return;
    }
    const { data } = await client.auth.getUser();
    if (data?.user) {
      setSupabaseUser({ id: data.user.id, email: data.user.email });
      const cloudState = await pullStateFromSupabase(client, data.user.id);
      if (cloudState) {
        setState(cloudState);
        await saveLocalDatabaseState(cloudState);
      }
    } else {
      setSupabaseUser(null);
    }
  }, []);

  // Hydrate from IndexedDB (and Supabase if configured & signed in)
  useEffect(() => {
    let mounted = true;

    async function hydrate() {
      const saved = await loadLocalDatabaseState();
      if (mounted && saved && saved.recipes && saved.ingredients) {
        setState(saved);
      } else if (mounted) {
        const fresh = createInitialDatabaseState();
        setState(fresh);
        await saveLocalDatabaseState(fresh);
      }

      if (isSupabaseConfigured()) {
        const client = getSupabaseBrowserClient();
        if (client) {
          const { data } = await client.auth.getUser();
          if (mounted && data?.user) {
            setSupabaseUser({ id: data.user.id, email: data.user.email });
            const cloudState = await pullStateFromSupabase(client, data.user.id);
            if (mounted && cloudState) {
              setState(cloudState);
              await saveLocalDatabaseState(cloudState);
            }
          }
        }
      }

      if (mounted) {
        setIsHydrated(true);
      }
    }

    hydrate();
    return () => {
      mounted = false;
    };
  }, []);

  // Persist to IndexedDB (and background-sync to Supabase if authenticated) whenever state mutates after hydration
  useEffect(() => {
    if (!isHydrated) return;

    saveLocalDatabaseState(state);

    if (supabaseConfigured && supabaseUser) {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(async () => {
        const client = getSupabaseBrowserClient();
        if (client) {
          await pushStateToSupabase(client, supabaseUser.id, state);
        }
      }, 1200);
    }

    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, [state, isHydrated, supabaseConfigured, supabaseUser]);

  const storageMode: 'local' | 'supabase' =
    supabaseConfigured && supabaseUser ? 'supabase' : 'local';

  const ingredientsMap = useMemo(() => {
    const m = new Map<string, Ingredient>();
    for (const ing of state.ingredients) {
      m.set(ing.id, ing);
    }
    return m;
  }, [state.ingredients]);

  const recipeStatsMap = useMemo(
    () => computeAllRecipeStatistics(state.journal_entries),
    [state.journal_entries]
  );

  const favouriteIds = useMemo(
    () => new Set(state.favourites.map((f) => f.recipe_id)),
    [state.favourites]
  );

  const f1Ingredients = useMemo(
    () => state.ingredients.filter((i) => i.category === 'f1_product'),
    [state.ingredients]
  );

  const openLogModal = useCallback((opts?: Omit<QuickLogModalState, 'open'>) => {
    setQuickLogModal({
      open: true,
      preselectedRecipeId: opts?.preselectedRecipeId ?? null,
      servingMultiplier: opts?.servingMultiplier ?? 1,
      mealPlanId: opts?.mealPlanId ?? null,
      editingEntryId: opts?.editingEntryId ?? null,
    });
  }, []);

  const closeLogModal = useCallback(() => {
    setQuickLogModal({ open: false });
  }, []);

  // =========================================================================
  // PROFILE & SETTINGS
  // =========================================================================
  const updateProfile = useCallback(
    (updates: Partial<UserProfile>) => {
      setState((prev) => ({
        ...prev,
        profile: {
          ...prev.profile,
          ...updates,
          preferences: updates.preferences
            ? {
                ...prev.profile.preferences,
                ...updates.preferences,
                coachFormula: {
                  ...prev.profile.preferences.coachFormula,
                  ...(updates.preferences.coachFormula ?? {}),
                },
              }
            : prev.profile.preferences,
          updated_at: new Date().toISOString(),
        },
      }));
      addToast('Preferences saved');
    },
    [addToast]
  );

  // =========================================================================
  // RECIPES
  // =========================================================================
  const upsertRecipe = useCallback(
    (input: UpsertRecipeInput): string => {
      const now = new Date().toISOString();
      const recipeId = input.id ?? makeId('rec');

      setState((prev) => {
        const userId = supabaseUser?.id ?? prev.profile.id ?? LOCAL_USER_ID;
        const existing = prev.recipes.find((r) => r.id === recipeId);

        const nextImages: RecipeImage[] = input.images
          ? input.images.map((img, i) => ({
              id: img.id ?? `${recipeId}-img-${Date.now()}-${i}`,
              recipe_id: recipeId,
              image_url: img.image_url,
              image_type: img.image_type,
              generation_prompt: img.generation_prompt ?? null,
              caption: img.caption ?? null,
              created_at: now,
            }))
          : prev.recipe_images.filter((img) => img.recipe_id === recipeId);

        const resolvedCoverId =
          input.cover_image_id !== undefined
            ? input.cover_image_id
            : existing?.cover_image_id ?? nextImages[0]?.id ?? null;

        const recipeRecord: Recipe = {
          id: recipeId,
          user_id: userId,
          name_en: input.name_en.trim(),
          name_zh: input.name_zh.trim(),
          description: input.description.trim(),
          flavour_profile: input.flavour_profile.trim(),
          category: input.category.trim() || 'Custom Creation',
          preparation_time: Math.max(1, Math.round(input.preparation_time)),
          difficulty: input.difficulty,
          servings: input.servings > 0 ? input.servings : 1,
          status: input.status,
          is_creative_suggestion:
            input.is_creative_suggestion ?? existing?.is_creative_suggestion ?? false,
          cover_image_id: resolvedCoverId,
          parent_recipe_id:
            input.parent_recipe_id !== undefined
              ? input.parent_recipe_id
              : existing?.parent_recipe_id ?? null,
          personal_notes: {
            tasting_notes:
              input.personal_notes?.tasting_notes ??
              existing?.personal_notes.tasting_notes ??
              '',
            preparation_tips:
              input.personal_notes?.preparation_tips ??
              existing?.personal_notes.preparation_tips ??
              '',
            substitutions:
              input.personal_notes?.substitutions ??
              existing?.personal_notes.substitutions ??
              '',
            texture_adjustments:
              input.personal_notes?.texture_adjustments ??
              existing?.personal_notes.texture_adjustments ??
              '',
            variations:
              input.personal_notes?.variations ??
              existing?.personal_notes.variations ??
              '',
            improve_next_time:
              input.personal_notes?.improve_next_time ??
              existing?.personal_notes.improve_next_time ??
              '',
          },
          visual_spec: input.visual_spec,
          created_at: existing?.created_at ?? now,
          updated_at: now,
          archived_at:
            input.status === 'archived'
              ? existing?.archived_at ?? now
              : null,
        };

        const newIngredients: RecipeIngredient[] = input.ingredients
          .filter((ri) => ri.quantity > 0)
          .map((ri, idx) => ({
            id: `${recipeId}-ri-${idx + 1}-${Date.now().toString(36)}`,
            recipe_id: recipeId,
            ingredient_id: ri.ingredient_id,
            component_type: ri.component_type,
            quantity: ri.quantity,
            unit: ri.unit,
            sort_order: idx + 1,
            notes: ri.notes ?? null,
          }));

        const newSteps: RecipeStep[] = input.steps
          .filter((s) => s.instruction.trim().length > 0)
          .map((s, idx) => ({
            id: `${recipeId}-step-${idx + 1}`,
            recipe_id: recipeId,
            step_number: idx + 1,
            instruction: s.instruction.trim(),
            duration_seconds: s.duration_seconds,
            image_url: s.image_url ?? null,
          }));

        const newTags = input.tag_ids.map((tag_id) => ({
          recipe_id: recipeId,
          tag_id,
        }));

        const nextFavourites =
          input.markFavourite &&
          !prev.favourites.some((f) => f.recipe_id === recipeId)
            ? [...prev.favourites, { user_id: userId, recipe_id: recipeId, created_at: now }]
            : prev.favourites;

        return {
          ...prev,
          recipes: existing
            ? prev.recipes.map((r) => (r.id === recipeId ? recipeRecord : r))
            : [recipeRecord, ...prev.recipes],
          recipe_ingredients: [
            ...prev.recipe_ingredients.filter((ri) => ri.recipe_id !== recipeId),
            ...newIngredients,
          ],
          recipe_steps: [
            ...prev.recipe_steps.filter((s) => s.recipe_id !== recipeId),
            ...newSteps,
          ],
          recipe_tags: [
            ...prev.recipe_tags.filter((rt) => rt.recipe_id !== recipeId),
            ...newTags,
          ],
          recipe_images: input.images
            ? [
                ...prev.recipe_images.filter((img) => img.recipe_id !== recipeId),
                ...nextImages,
              ]
            : prev.recipe_images,
          favourites: nextFavourites,
        };
      });

      addToast(
        input.id ? `Updated "${input.name_en}"` : `Saved "${input.name_en}" to Recipe Library`
      );
      return recipeId;
    },
    [addToast, supabaseUser]
  );

  const duplicateRecipe = useCallback(
    (recipeId: string): string | null => {
      const source = state.recipes.find((r) => r.id === recipeId);
      if (!source) return null;

      const newId = makeId('rec');
      const now = new Date().toISOString();
      const userId = supabaseUser?.id ?? state.profile.id ?? LOCAL_USER_ID;

      setState((prev) => {
        const srcIngs = prev.recipe_ingredients.filter((ri) => ri.recipe_id === recipeId);
        const srcSteps = prev.recipe_steps.filter((s) => s.recipe_id === recipeId);
        const srcTags = prev.recipe_tags.filter((rt) => rt.recipe_id === recipeId);
        const srcImgs = prev.recipe_images.filter((img) => img.recipe_id === recipeId);

        let newCoverId: string | null = null;
        const copiedImgs: RecipeImage[] = srcImgs.map((img, i) => {
          const id = `${newId}-img-${i + 1}`;
          if (img.id === source.cover_image_id) newCoverId = id;
          return {
            ...img,
            id,
            recipe_id: newId,
            created_at: now,
          };
        });

        const copyRecipe: Recipe = {
          ...structuredClone(source),
          id: newId,
          user_id: userId,
          name_en: `${source.name_en} (Copy)`,
          name_zh: source.name_zh ? `${source.name_zh} (副本)` : '',
          status: 'published',
          is_creative_suggestion: false,
          parent_recipe_id: source.id,
          cover_image_id: newCoverId,
          created_at: now,
          updated_at: now,
          archived_at: null,
        };

        return {
          ...prev,
          recipes: [copyRecipe, ...prev.recipes],
          recipe_ingredients: [
            ...prev.recipe_ingredients,
            ...srcIngs.map((ri, i) => ({
              ...ri,
              id: `${newId}-ri-${i + 1}`,
              recipe_id: newId,
            })),
          ],
          recipe_steps: [
            ...prev.recipe_steps,
            ...srcSteps.map((s, i) => ({
              ...s,
              id: `${newId}-step-${i + 1}`,
              recipe_id: newId,
            })),
          ],
          recipe_tags: [
            ...prev.recipe_tags,
            ...srcTags.map((rt) => ({
              recipe_id: newId,
              tag_id: rt.tag_id,
            })),
          ],
          recipe_images: [...prev.recipe_images, ...copiedImgs],
        };
      });

      addToast(`Duplicated "${source.name_en}"`);
      return newId;
    },
    [state.recipes, state.profile.id, supabaseUser, addToast]
  );

  const archiveRecipe = useCallback(
    (recipeId: string) => {
      const now = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        recipes: prev.recipes.map((r) =>
          r.id === recipeId
            ? { ...r, status: 'archived', archived_at: now, updated_at: now }
            : r
        ),
      }));
      addToast('Recipe archived (journal history preserved)', 'info');
    },
    [addToast]
  );

  const restoreRecipe = useCallback(
    (recipeId: string) => {
      const now = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        recipes: prev.recipes.map((r) =>
          r.id === recipeId
            ? { ...r, status: 'published', archived_at: null, updated_at: now }
            : r
        ),
      }));
      addToast('Recipe restored to library');
    },
    [addToast]
  );

  const deleteRecipe = useCallback(
    (recipeId: string) => {
      setState((prev) => ({
        ...prev,
        recipes: prev.recipes.filter((r) => r.id !== recipeId),
        recipe_ingredients: prev.recipe_ingredients.filter(
          (ri) => ri.recipe_id !== recipeId
        ),
        recipe_steps: prev.recipe_steps.filter((s) => s.recipe_id !== recipeId),
        recipe_tags: prev.recipe_tags.filter((rt) => rt.recipe_id !== recipeId),
        recipe_images: prev.recipe_images.filter((img) => img.recipe_id !== recipeId),
        favourites: prev.favourites.filter((f) => f.recipe_id !== recipeId),
        meal_plans: prev.meal_plans.filter((mp) => mp.recipe_id !== recipeId),
        // Preserve historical journal entries via ON DELETE SET NULL semantics!
        journal_entries: prev.journal_entries.map((je) =>
          je.recipe_id === recipeId ? { ...je, recipe_id: null } : je
        ),
      }));
      addToast('Recipe permanently deleted', 'info');
    },
    [addToast]
  );

  const toggleFavourite = useCallback((recipeId: string) => {
    setState((prev) => {
      const exists = prev.favourites.some((f) => f.recipe_id === recipeId);
      if (exists) {
        return {
          ...prev,
          favourites: prev.favourites.filter((f) => f.recipe_id !== recipeId),
        };
      }
      const userId = prev.profile.id ?? LOCAL_USER_ID;
      return {
        ...prev,
        favourites: [
          ...prev.favourites,
          { user_id: userId, recipe_id: recipeId, created_at: new Date().toISOString() },
        ],
      };
    });
  }, []);

  const updateRecipeNotes = useCallback(
    (recipeId: string, personal_notes: RecipePersonalNotes) => {
      const now = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        recipes: prev.recipes.map((r) =>
          r.id === recipeId ? { ...r, personal_notes, updated_at: now } : r
        ),
      }));
      addToast('Personal tasting notes saved');
    },
    [addToast]
  );

  const addRecipeImage = useCallback(
    (
      recipeId: string,
      payload: {
        image_url: string;
        image_type: RecipeImageType;
        generation_prompt?: string | null;
        caption?: string | null;
      },
      setAsCover = true
    ): string => {
      const imageId = makeId('img');
      const now = new Date().toISOString();

      setState((prev) => {
        const newImg: RecipeImage = {
          id: imageId,
          recipe_id: recipeId,
          image_url: payload.image_url,
          image_type: payload.image_type,
          generation_prompt: payload.generation_prompt ?? null,
          caption: payload.caption ?? null,
          created_at: now,
        };
        return {
          ...prev,
          recipe_images: [newImg, ...prev.recipe_images],
          recipes: setAsCover
            ? prev.recipes.map((r) =>
                r.id === recipeId
                  ? { ...r, cover_image_id: imageId, updated_at: now }
                  : r
              )
            : prev.recipes,
        };
      });

      addToast('Photograph saved to recipe gallery');
      return imageId;
    },
    [addToast]
  );

  const setRecipeCoverImage = useCallback(
    (recipeId: string, imageId: string | null) => {
      setState((prev) => ({
        ...prev,
        recipes: prev.recipes.map((r) =>
          r.id === recipeId ? { ...r, cover_image_id: imageId } : r
        ),
      }));
      addToast('Updated recipe cover photograph');
    },
    [addToast]
  );

  const deleteRecipeImage = useCallback(
    (imageId: string) => {
      setState((prev) => {
        const target = prev.recipe_images.find((i) => i.id === imageId);
        const remaining = prev.recipe_images.filter((i) => i.id !== imageId);
        return {
          ...prev,
          recipe_images: remaining,
          recipes: target
            ? prev.recipes.map((r) => {
                if (r.id !== target.recipe_id || r.cover_image_id !== imageId) {
                  return r;
                }
                const fallback = remaining.find((i) => i.recipe_id === r.id);
                return { ...r, cover_image_id: fallback?.id ?? null };
              })
            : prev.recipes,
        };
      });
      addToast('Photograph removed', 'info');
    },
    [addToast]
  );

  // =========================================================================
  // INGREDIENTS, DYNAMIC F1 FLAVOURS & PRESETS
  // =========================================================================
  const upsertIngredient = useCallback(
    (input: Omit<Ingredient, 'id' | 'user_id'> & { id?: string }): string => {
      const id = input.id ?? makeId('ing');
      setState((prev) => {
        const userId = supabaseUser?.id ?? prev.profile.id ?? LOCAL_USER_ID;
        const record: Ingredient = {
          ...input,
          id,
          user_id: userId,
        };
        const exists = prev.ingredients.some((i) => i.id === id);
        return {
          ...prev,
          ingredients: exists
            ? prev.ingredients.map((i) => (i.id === id ? record : i))
            : [...prev.ingredients, record],
        };
      });
      addToast(
        input.id ? `Updated "${input.name_en}"` : `Added "${input.name_en}"`
      );
      return id;
    },
    [addToast, supabaseUser]
  );

  const updateIngredientScoopWeight = useCallback(
    (ingredientId: string, gramsPerScoop: number) => {
      if (gramsPerScoop <= 0) return;
      setState((prev) => ({
        ...prev,
        ingredients: prev.ingredients.map((i) =>
          i.id === ingredientId ? { ...i, grams_per_scoop: gramsPerScoop } : i
        ),
      }));
      addToast(`Configured ${gramsPerScoop}g per scoop`);
    },
    [addToast]
  );

  const deleteIngredient = useCallback(
    (ingredientId: string): boolean => {
      const usedInRecipe = state.recipe_ingredients.some(
        (ri) => ri.ingredient_id === ingredientId
      );
      if (usedInRecipe) {
        addToast(
          'Cannot delete ingredient currently used by recipes. Remove from recipes first.',
          'warning'
        );
        return false;
      }

      setState((prev) => ({
        ...prev,
        ingredients: prev.ingredients.filter((i) => i.id !== ingredientId),
        pantry_batches: prev.pantry_batches.filter(
          (b) => b.ingredient_id !== ingredientId
        ),
        flavour_preset_ingredients: prev.flavour_preset_ingredients.filter(
          (p) => p.ingredient_id !== ingredientId
        ),
      }));
      addToast('Ingredient deleted', 'info');
      return true;
    },
    [state.recipe_ingredients, addToast]
  );

  const createTag = useCallback(
    (name: string): string => {
      const clean = name.trim();
      const existing = state.tags.find(
        (t) => t.name.toLowerCase() === clean.toLowerCase()
      );
      if (existing) return existing.id;

      const id = makeId('tag');
      setState((prev) => ({
        ...prev,
        tags: [
          ...prev.tags,
          { id, user_id: prev.profile.id ?? LOCAL_USER_ID, name: clean },
        ],
      }));
      return id;
    },
    [state.tags]
  );

  const saveFlavourPreset = useCallback(
    (
      name: string,
      items: Array<{ ingredient_id: string; quantity: number; unit: MeasurementUnit }>
    ): string => {
      const id = makeId('preset');
      const now = new Date().toISOString();
      setState((prev) => {
        const userId = prev.profile.id ?? LOCAL_USER_ID;
        const newPresetIngs: FlavourPresetIngredient[] = items
          .filter((it) => it.quantity > 0)
          .map((it) => ({
            preset_id: id,
            ingredient_id: it.ingredient_id,
            quantity: it.quantity,
            unit: it.unit,
          }));
        return {
          ...prev,
          flavour_presets: [
            ...prev.flavour_presets,
            { id, user_id: userId, name: name.trim(), is_system: false, created_at: now },
          ],
          flavour_preset_ingredients: [
            ...prev.flavour_preset_ingredients,
            ...newPresetIngs,
          ],
        };
      });
      addToast(`Saved F1 preset "${name.trim()}"`);
      return id;
    },
    [addToast]
  );

  const deleteFlavourPreset = useCallback(
    (presetId: string) => {
      setState((prev) => ({
        ...prev,
        flavour_presets: prev.flavour_presets.filter((p) => p.id !== presetId),
        flavour_preset_ingredients: prev.flavour_preset_ingredients.filter(
          (pi) => pi.preset_id !== presetId
        ),
      }));
      addToast('Flavour preset deleted', 'info');
    },
    [addToast]
  );

  // =========================================================================
  // BREAKFAST JOURNAL & REVERSIBLE INVENTORY SYNC
  // =========================================================================
  const saveJournalEntry = useCallback(
    (input: SaveJournalEntryInput): string => {
      const now = new Date().toISOString();
      const entryId = input.id ?? makeId('je');

      setState((prev) => {
        const userId = supabaseUser?.id ?? prev.profile.id ?? LOCAL_USER_ID;
        const localIngMap = new Map<string, Ingredient>();
        for (const ing of prev.ingredients) localIngMap.set(ing.id, ing);

        const existingEntry = prev.journal_entries.find((e) => e.id === entryId);
        const recipe = input.recipe_id
          ? prev.recipes.find((r) => r.id === input.recipe_id)
          : null;

        // Build immutable RecipeSnapshot at logging time
        const f1Summary = input.lines
          .filter((l) => l.component_type === 'f1_flavour' && l.actual_quantity > 0)
          .map((l) => {
            const ing = localIngMap.get(l.ingredient_id);
            return {
              ingredient_id: l.ingredient_id,
              name_en:
                ing?.flavour ||
                ing?.name_en.replace(/^Herbalife Formula 1\s*/i, '') ||
                'F1 Flavour',
              name_zh: ing?.name_zh || '',
              quantity: l.actual_quantity,
              unit: l.unit,
              accent_color: ing?.accent_color ?? '#F4E8D4',
            };
          });

        const recipeSnapshot: RecipeSnapshot =
          existingEntry && !recipe && !input.custom_recipe_name_en
            ? {
                ...existingEntry.recipe_snapshot,
                f1_summary: f1Summary,
              }
            : {
                recipe_id: recipe?.id ?? input.recipe_id ?? null,
                name_en:
                  recipe?.name_en ??
                  input.custom_recipe_name_en ??
                  existingEntry?.recipe_snapshot.name_en ??
                  'Custom Shake',
                name_zh:
                  recipe?.name_zh ??
                  input.custom_recipe_name_zh ??
                  existingEntry?.recipe_snapshot.name_zh ??
                  '特调奶昔',
                category: recipe?.category ?? 'Custom',
                flavour_profile: recipe?.flavour_profile ?? '',
                base_servings: recipe?.servings ?? 1,
                f1_summary: f1Summary,
                visual_spec: recipe?.visual_spec ?? existingEntry?.recipe_snapshot.visual_spec,
              };

        // Step 1: If editing an existing entry, reverse any active pantry deductions first
        let workingBatches = prev.pantry_batches;
        let workingTransactions = prev.inventory_transactions;

        if (existingEntry) {
          const rev = reverseJournalDeductions(
            entryId,
            userId,
            workingBatches,
            workingTransactions,
            `Reversed prior deduction before updating journal entry (${recipeSnapshot.name_en})`
          );
          if (rev.reversedAny) {
            workingBatches = rev.updatedBatches;
            workingTransactions = [...workingTransactions, ...rev.newTransactions];
          }
        }

        // Step 2: Build immutable JournalIngredient rows with snapshot nutrition & cost
        const newJournalIngredients: JournalIngredient[] = input.lines
          .filter((l) => l.actual_quantity > 0)
          .map((l, idx) => {
            const ing = localIngMap.get(l.ingredient_id);
            const singleEst = calculateRecipeNutritionAndCost(
              [
                {
                  ingredient_id: l.ingredient_id,
                  quantity: l.actual_quantity,
                  unit: l.unit,
                  component_type: l.component_type,
                },
              ],
              localIngMap,
              workingBatches,
              1,
              1
            );
            const unitCost = resolveIngredientLineCost(
              ing,
              l.actual_quantity,
              l.unit,
              workingBatches
            );

            return {
              id: `${entryId}-ji-${idx + 1}`,
              journal_entry_id: entryId,
              ingredient_id: l.ingredient_id,
              actual_quantity: l.actual_quantity,
              unit: l.unit,
              ingredient_snapshot: {
                name_en: ing?.name_en ?? 'Ingredient',
                name_zh: ing?.name_zh ?? '',
                category: ing?.category ?? 'other',
                component_type: l.component_type,
                grams_per_scoop: ing?.grams_per_scoop ?? null,
                accent_color: ing?.accent_color ?? null,
                unit_cost_myr: unitCost,
                calories_est: singleEst.calories.value,
                protein_est: singleEst.protein.value,
                carbs_est: singleEst.carbohydrates.value,
                fat_est: singleEst.fat.value,
                fibre_est: singleEst.fibre.value,
                sugar_est: singleEst.sugar.value,
                caffeine_est: singleEst.caffeine.value,
              },
            };
          });

        // Step 3: Apply pantry deductions if shake was made and user requested deduction
        let inventoryDeducted = false;
        if (input.deduct_from_pantry && input.prepared_at) {
          const deduction = applyJournalDeductions(
            entryId,
            userId,
            input.lines.map((l) => ({
              ingredient_id: l.ingredient_id,
              quantity: l.actual_quantity,
              unit: l.unit,
              component_type: l.component_type,
            })),
            localIngMap,
            workingBatches,
            workingTransactions,
            recipeSnapshot.name_en
          );
          workingBatches = deduction.updatedBatches;
          workingTransactions = [...workingTransactions, ...deduction.newTransactions];
          inventoryDeducted = deduction.deductedAny;
        }

        const entryRecord: JournalEntry = {
          id: entryId,
          user_id: userId,
          recipe_id: input.recipe_id,
          recipe_snapshot: recipeSnapshot,
          servings: input.servings > 0 ? input.servings : 1,
          prepared_at: input.prepared_at,
          consumed_at: input.consumed_at,
          overall_rating: input.overall_rating,
          taste_rating: input.taste_rating,
          sweetness_rating: input.sweetness_rating,
          creaminess_rating: input.creaminess_rating,
          texture_rating: input.texture_rating,
          appearance_rating: input.appearance_rating,
          satisfaction_rating: input.satisfaction_rating,
          feedback_tags: input.feedback_tags,
          modifications_notes: input.modifications_notes.trim(),
          notes: input.notes.trim(),
          actual_cost: input.actual_cost,
          photo_url: input.photo_url,
          inventory_deducted: inventoryDeducted,
          created_at: existingEntry?.created_at ?? now,
          updated_at: now,
        };

        // Also attach actual drink photo to recipe_images if photo_url is new and linked to a recipe
        let nextRecipeImages = prev.recipe_images;
        let nextRecipes = prev.recipes;
        if (
          input.photo_url &&
          input.recipe_id &&
          !prev.recipe_images.some(
            (img) => img.recipe_id === input.recipe_id && img.image_url === input.photo_url
          )
        ) {
          const newImgId = makeId('img');
          const recObj = prev.recipes.find((r) => r.id === input.recipe_id);
          nextRecipeImages = [
            {
              id: newImgId,
              recipe_id: input.recipe_id,
              image_url: input.photo_url,
              image_type: 'actual_photo',
              generation_prompt: null,
              caption: `Logged on ${getLocalDateString(new Date(input.prepared_at ?? now))}`,
              created_at: now,
            },
            ...prev.recipe_images,
          ];
          if (recObj && !recObj.cover_image_id) {
            nextRecipes = prev.recipes.map((r) =>
              r.id === input.recipe_id ? { ...r, cover_image_id: newImgId } : r
            );
          }
        }

        // Link meal plan item if opened from Meal Planner
        const nextMealPlans = input.meal_plan_id
          ? prev.meal_plans.map((mp) =>
              mp.id === input.meal_plan_id
                ? { ...mp, status: 'completed' as const, journal_entry_id: entryId }
                : mp
            )
          : prev.meal_plans;

        return {
          ...prev,
          recipes: nextRecipes,
          recipe_images: nextRecipeImages,
          journal_entries: existingEntry
            ? prev.journal_entries.map((e) => (e.id === entryId ? entryRecord : e))
            : [entryRecord, ...prev.journal_entries],
          journal_ingredients: [
            ...prev.journal_ingredients.filter((ji) => ji.journal_entry_id !== entryId),
            ...newJournalIngredients,
          ],
          pantry_batches: workingBatches,
          inventory_transactions: workingTransactions,
          meal_plans: nextMealPlans,
        };
      });

      addToast(
        input.id
          ? 'Journal entry & stock updated'
          : 'Shake logged to your Breakfast Journal!'
      );
      return entryId;
    },
    [addToast, supabaseUser]
  );

  const markJournalEntryConsumed = useCallback(
    (entryId: string, consumedAtISO?: string) => {
      const ts = consumedAtISO ?? new Date().toISOString();
      setState((prev) => ({
        ...prev,
        journal_entries: prev.journal_entries.map((je) =>
          je.id === entryId
            ? { ...je, consumed_at: ts, updated_at: new Date().toISOString() }
            : je
        ),
      }));
      addToast('Marked shake as consumed!');
    },
    [addToast]
  );

  const deleteJournalEntry = useCallback(
    (entryId: string) => {
      setState((prev) => {
        const userId = prev.profile.id ?? LOCAL_USER_ID;
        const target = prev.journal_entries.find((e) => e.id === entryId);
        const rev = reverseJournalDeductions(
          entryId,
          userId,
          prev.pantry_batches,
          prev.inventory_transactions,
          `Restored stock after deleting journal entry (${target?.recipe_snapshot.name_en ?? entryId})`
        );

        return {
          ...prev,
          journal_entries: prev.journal_entries.filter((e) => e.id !== entryId),
          journal_ingredients: prev.journal_ingredients.filter(
            (ji) => ji.journal_entry_id !== entryId
          ),
          pantry_batches: rev.updatedBatches,
          inventory_transactions: [
            ...prev.inventory_transactions.map((tx) =>
              tx.journal_entry_id === entryId ? { ...tx, journal_entry_id: null } : tx
            ),
            ...rev.newTransactions.map((tx) => ({ ...tx, journal_entry_id: null })),
          ],
          meal_plans: prev.meal_plans.map((mp) =>
            mp.journal_entry_id === entryId
              ? { ...mp, status: 'planned' as const, journal_entry_id: null }
              : mp
          ),
        };
      });
      addToast('Journal entry deleted and pantry stock restored', 'info');
    },
    [addToast]
  );

  const saveModificationAsVariation = useCallback(
    (entryId: string, newNameEn: string, newNameZh: string): string | null => {
      const entry = state.journal_entries.find((e) => e.id === entryId);
      if (!entry) return null;

      const entryIngs = state.journal_ingredients.filter(
        (ji) => ji.journal_entry_id === entryId && ji.ingredient_id
      );
      const parentRecipe = entry.recipe_id
        ? state.recipes.find((r) => r.id === entry.recipe_id)
        : null;
      const parentSteps = parentRecipe
        ? state.recipe_steps.filter((s) => s.recipe_id === parentRecipe.id)
        : [];
      const parentTags = parentRecipe
        ? state.recipe_tags
            .filter((rt) => rt.recipe_id === parentRecipe.id)
            .map((rt) => rt.tag_id)
        : [];

      const servingsFactor = entry.servings > 0 ? 1 / entry.servings : 1;

      return upsertRecipe({
        name_en: newNameEn.trim() || `${entry.recipe_snapshot.name_en} (My Variation)`,
        name_zh: newNameZh.trim() || `${entry.recipe_snapshot.name_zh} (改良版)`,
        description:
          entry.modifications_notes ||
          `Personal variation adapted from ${entry.recipe_snapshot.name_en}.`,
        flavour_profile:
          parentRecipe?.flavour_profile ?? entry.recipe_snapshot.flavour_profile,
        category: parentRecipe?.category ?? 'Personal Variation',
        preparation_time: parentRecipe?.preparation_time ?? 6,
        difficulty: parentRecipe?.difficulty ?? 'Easy',
        servings: 1,
        status: 'published',
        is_creative_suggestion: false,
        parent_recipe_id: parentRecipe?.id ?? null,
        visual_spec:
          parentRecipe?.visual_spec ??
          entry.recipe_snapshot.visual_spec ?? { shakeColorHex: '#F4E8D4' },
        tag_ids: parentTags,
        personal_notes: {
          tasting_notes: entry.notes,
          variations: entry.modifications_notes,
        },
        ingredients: entryIngs.map((ji) => ({
          ingredient_id: ji.ingredient_id!,
          component_type: ji.ingredient_snapshot.component_type,
          quantity: decMul(ji.actual_quantity, servingsFactor, 2),
          unit: ji.unit,
        })),
        steps:
          parentSteps.length > 0
            ? parentSteps.map((s) => ({
                instruction: s.instruction,
                duration_seconds: s.duration_seconds,
              }))
            : [
                {
                  instruction: 'Prepare base liquids and layer the chilled footed glass.',
                  duration_seconds: 45,
                },
                {
                  instruction: 'Blend Formula 1, F3, liquids, flavourings, and ice until creamy.',
                  duration_seconds: 40,
                },
                {
                  instruction: 'Pour gently into glass, crown with toppings, and serve.',
                  duration_seconds: 20,
                },
              ],
      });
    },
    [
      state.journal_entries,
      state.journal_ingredients,
      state.recipes,
      state.recipe_steps,
      state.recipe_tags,
      upsertRecipe,
    ]
  );

  // =========================================================================
  // PANTRY
  // =========================================================================
  const addPantryBatch = useCallback(
    (input: Omit<PantryBatch, 'id' | 'user_id'>): string => {
      const id = makeId('batch');
      const now = new Date().toISOString();
      setState((prev) => {
        const userId = prev.profile.id ?? LOCAL_USER_ID;
        const batch: PantryBatch = {
          ...input,
          id,
          user_id: userId,
          original_quantity: Math.max(0, input.original_quantity),
          remaining_quantity: Math.max(0, input.remaining_quantity),
        };
        return {
          ...prev,
          pantry_batches: [batch, ...prev.pantry_batches],
          inventory_transactions: [
            {
              id: makeId('tx'),
              user_id: userId,
              pantry_batch_id: id,
              journal_entry_id: null,
              transaction_type: 'purchase',
              quantity: batch.original_quantity,
              unit: batch.unit,
              created_at: now,
              notes: input.batch_label || 'Added purchase to pantry',
            },
            ...prev.inventory_transactions,
          ],
        };
      });
      addToast('Added stock batch to Pantry');
      return id;
    },
    [addToast]
  );

  const adjustPantryBatch = useCallback(
    (
      batchId: string,
      newRemaining: number,
      txType: TransactionType,
      notes?: string
    ) => {
      const clamped = Math.max(0, newRemaining);
      const now = new Date().toISOString();
      setState((prev) => {
        const batch = prev.pantry_batches.find((b) => b.id === batchId);
        if (!batch) return prev;
        const delta = decSub(clamped, batch.remaining_quantity, 4);
        const userId = prev.profile.id ?? LOCAL_USER_ID;

        return {
          ...prev,
          pantry_batches: prev.pantry_batches.map((b) =>
            b.id === batchId ? { ...b, remaining_quantity: clamped } : b
          ),
          inventory_transactions: [
            {
              id: makeId('tx'),
              user_id: userId,
              pantry_batch_id: batchId,
              journal_entry_id: null,
              transaction_type: txType,
              quantity: Math.abs(delta),
              unit: batch.unit,
              created_at: now,
              notes:
                notes ||
                (txType === 'discarded'
                  ? 'Recorded expired / discarded stock'
                  : `Adjusted stock (${delta >= 0 ? '+' : '-'}${Math.abs(delta)} ${batch.unit})`),
            },
            ...prev.inventory_transactions,
          ],
        };
      });
      addToast('Pantry stock updated');
    },
    [addToast]
  );

  const updatePantryBatchMeta = useCallback(
    (
      batchId: string,
      updates: Partial<Omit<PantryBatch, 'id' | 'user_id' | 'remaining_quantity'>>
    ) => {
      setState((prev) => ({
        ...prev,
        pantry_batches: prev.pantry_batches.map((b) =>
          b.id === batchId ? { ...b, ...updates } : b
        ),
      }));
      addToast('Batch details saved');
    },
    [addToast]
  );

  const deletePantryBatch = useCallback(
    (batchId: string) => {
      setState((prev) => ({
        ...prev,
        pantry_batches: prev.pantry_batches.filter((b) => b.id !== batchId),
        inventory_transactions: prev.inventory_transactions.filter(
          (tx) => tx.pantry_batch_id !== batchId
        ),
      }));
      addToast('Pantry batch removed', 'info');
    },
    [addToast]
  );

  // =========================================================================
  // MEAL PLANNER
  // =========================================================================
  const addMealPlan = useCallback(
    (input: {
      recipe_id: string;
      planned_date: string;
      servings: number;
      notes?: string;
    }): string => {
      const id = makeId('mp');
      setState((prev) => ({
        ...prev,
        meal_plans: [
          ...prev.meal_plans,
          {
            id,
            user_id: prev.profile.id ?? LOCAL_USER_ID,
            recipe_id: input.recipe_id,
            planned_date: input.planned_date,
            servings: input.servings > 0 ? input.servings : 1,
            status: 'planned',
            journal_entry_id: null,
            notes: input.notes ?? null,
          },
        ],
      }));
      addToast(`Planned shake for ${input.planned_date}`);
      return id;
    },
    [addToast]
  );

  const updateMealPlan = useCallback(
    (
      id: string,
      updates: Partial<
        Pick<MealPlanItem, 'recipe_id' | 'planned_date' | 'servings' | 'status' | 'notes'>
      >
    ) => {
      setState((prev) => ({
        ...prev,
        meal_plans: prev.meal_plans.map((mp) =>
          mp.id === id ? { ...mp, ...updates } : mp
        ),
      }));
    },
    []
  );

  const deleteMealPlan = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        meal_plans: prev.meal_plans.filter((mp) => mp.id !== id),
      }));
      addToast('Removed planned shake', 'info');
    },
    [addToast]
  );

  const duplicateWeekPlan = useCallback(
    (sourceMonday: string, targetMonday: string): number => {
      const srcStart = new Date(`${sourceMonday}T00:00:00Z`).getTime();
      const tgtStart = new Date(`${targetMonday}T00:00:00Z`).getTime();
      const dayMs = 86400000;

      const sourceItems = state.meal_plans.filter((mp) => {
        const t = new Date(`${mp.planned_date}T00:00:00Z`).getTime();
        const diffDays = Math.round((t - srcStart) / dayMs);
        return diffDays >= 0 && diffDays < 7;
      });

      if (sourceItems.length === 0) {
        addToast('No planned shakes found in source week', 'warning');
        return 0;
      }

      setState((prev) => {
        const userId = prev.profile.id ?? LOCAL_USER_ID;
        const cloned: MealPlanItem[] = sourceItems.map((mp) => {
          const offsetDays = Math.round(
            (new Date(`${mp.planned_date}T00:00:00Z`).getTime() - srcStart) / dayMs
          );
          const newDate = new Date(tgtStart + offsetDays * dayMs)
            .toISOString()
            .slice(0, 10);
          return {
            id: makeId('mp'),
            user_id: userId,
            recipe_id: mp.recipe_id,
            planned_date: newDate,
            servings: mp.servings,
            status: 'planned',
            journal_entry_id: null,
            notes: mp.notes,
          };
        });
        return {
          ...prev,
          meal_plans: [...prev.meal_plans, ...cloned],
        };
      });

      addToast(`Duplicated ${sourceItems.length} planned shakes`);
      return sourceItems.length;
    },
    [state.meal_plans, addToast]
  );

  const replaceDateRangePlan = useCallback(
    (
      startDate: string,
      endDate: string,
      items: Array<{ recipe_id: string; planned_date: string; servings: number }>
    ) => {
      setState((prev) => {
        const userId = prev.profile.id ?? LOCAL_USER_ID;
        // Keep completed plans in range; replace uncompleted plans
        const retained = prev.meal_plans.filter(
          (mp) =>
            mp.planned_date < startDate ||
            mp.planned_date > endDate ||
            mp.status === 'completed'
        );
        const created: MealPlanItem[] = items.map((it) => ({
          id: makeId('mp'),
          user_id: userId,
          recipe_id: it.recipe_id,
          planned_date: it.planned_date,
          servings: it.servings,
          status: 'planned',
          journal_entry_id: null,
          notes: 'Auto-generated menu',
        }));
        return {
          ...prev,
          meal_plans: [...retained, ...created],
        };
      });
      addToast(`Generated ${items.length}-shake menu plan!`);
    },
    [addToast]
  );

  // =========================================================================
  // SMART SHOPPING LIST
  // =========================================================================
  const mergeDraftsIntoShoppingState = useCallback(
    (
      prev: ShakeLabDatabaseState,
      lines: IngredientLineInput[],
      source: ShoppingSource,
      subtractPantry = true
    ): { nextItems: ShoppingItem[]; addedOrMerged: number } => {
      const localIngMap = new Map<string, Ingredient>();
      for (const ing of prev.ingredients) localIngMap.set(ing.id, ing);

      const drafts = aggregateShoppingRequirements(
        lines,
        localIngMap,
        prev.pantry_batches,
        subtractPantry,
        getLocalDateString()
      );

      if (drafts.length === 0) {
        return { nextItems: prev.shopping_items, addedOrMerged: 0 };
      }

      const working = prev.shopping_items.map((s) => ({ ...s }));
      const userId = prev.profile.id ?? LOCAL_USER_ID;
      const now = new Date().toISOString();
      let count = 0;

      for (const draft of drafts) {
        const matchIdx = working.findIndex(
          (item) =>
            !item.purchased &&
            item.ingredient_id === draft.ingredient_id &&
            areUnitsCompatible(item.unit, draft.unit, draft.ingredient)
        );

        if (matchIdx >= 0) {
          const target = working[matchIdx];
          const convPurchase = convertUnit(
            draft.quantity_to_purchase,
            draft.unit,
            target.unit,
            draft.ingredient
          );
          const convReq = convertUnit(
            draft.required_quantity,
            draft.unit,
            target.unit,
            draft.ingredient
          );
          if (convPurchase !== null && convReq !== null) {
            target.quantity = decAdd(target.quantity, convPurchase, 2);
            target.required_quantity = decAdd(target.required_quantity, convReq, 2);
            if (target.estimated_cost !== null && draft.estimated_cost !== null) {
              target.estimated_cost = decAdd(
                target.estimated_cost,
                draft.estimated_cost,
                2
              );
            }
            count += 1;
            continue;
          }
        }

        working.push({
          id: makeId('shop'),
          user_id: userId,
          ingredient_id: draft.ingredient_id,
          custom_name: null,
          category: draft.ingredient.category,
          required_quantity: draft.required_quantity,
          available_quantity: draft.available_quantity,
          quantity: draft.quantity_to_purchase,
          unit: draft.unit,
          estimated_cost: draft.estimated_cost,
          purchased: false,
          moved_to_pantry: false,
          source,
          created_at: now,
        });
        count += 1;
      }

      return { nextItems: working, addedOrMerged: count };
    },
    []
  );

  const addIngredientsToShoppingList = useCallback(
    (
      lines: IngredientLineInput[],
      source: ShoppingSource,
      subtractPantry = true
    ): number => {
      const preview = mergeDraftsIntoShoppingState(
        state,
        lines,
        source,
        subtractPantry
      );
      const affected = preview.addedOrMerged;

      if (affected > 0) {
        setState((prev) => {
          const res = mergeDraftsIntoShoppingState(
            prev,
            lines,
            source,
            subtractPantry
          );
          return {
            ...prev,
            shopping_items: res.nextItems,
          };
        });
        addToast(`Added ${affected} ingredient item(s) to Shopping List`);
      } else {
        addToast('All required ingredients are already in your Pantry!', 'info');
      }
      return affected;
    },
    [state, mergeDraftsIntoShoppingState, addToast]
  );

  const generateShoppingFromDateRange = useCallback(
    (startDate: string, endDate: string): number => {
      const plans = state.meal_plans.filter(
        (mp) =>
          mp.planned_date >= startDate &&
          mp.planned_date <= endDate &&
          mp.status === 'planned'
      );

      if (plans.length === 0) {
        addToast('No upcoming planned shakes in selected dates', 'warning');
        return 0;
      }

      const allLines: IngredientLineInput[] = [];
      for (const plan of plans) {
        const rec = state.recipes.find((r) => r.id === plan.recipe_id);
        const baseServings = rec?.servings && rec.servings > 0 ? rec.servings : 1;
        const mult = plan.servings / baseServings;
        const rIngs = state.recipe_ingredients.filter(
          (ri) => ri.recipe_id === plan.recipe_id
        );
        for (const ri of rIngs) {
          allLines.push({
            ingredient_id: ri.ingredient_id,
            quantity: decMul(ri.quantity, mult, 4),
            unit: ri.unit,
            component_type: ri.component_type,
          });
        }
      }

      return addIngredientsToShoppingList(allLines, 'meal_plan', true);
    },
    [
      state.meal_plans,
      state.recipes,
      state.recipe_ingredients,
      addIngredientsToShoppingList,
      addToast,
    ]
  );

  const generateShoppingFromLowStock = useCallback((): number => {
    const lines: IngredientLineInput[] = [];

    for (const ing of state.ingredients) {
      const batches = state.pantry_batches.filter((b) => b.ingredient_id === ing.id);
      if (batches.length === 0) continue;
      const threshold = Math.max(...batches.map((b) => b.low_stock_threshold));
      if (threshold <= 0) continue;

      const unit = batches[0].unit;
      let totalRem = 0;
      for (const b of batches) {
        const conv = convertUnit(b.remaining_quantity, b.unit, unit, ing);
        if (conv !== null) totalRem = decAdd(totalRem, conv, 4);
      }

      if (totalRem <= threshold) {
        const restockTarget = Math.max(
          decMul(threshold, 3, 2),
          batches[0].original_quantity || threshold
        );
        lines.push({
          ingredient_id: ing.id,
          quantity: restockTarget,
          unit,
        });
      }
    }

    if (lines.length === 0) {
      addToast('No low-stock pantry items detected right now', 'info');
      return 0;
    }

    return addIngredientsToShoppingList(lines, 'low_stock', false);
  }, [state.ingredients, state.pantry_batches, addIngredientsToShoppingList, addToast]);

  const addCustomShoppingItem = useCallback(
    (input: {
      custom_name: string;
      ingredient_id?: string | null;
      category: IngredientCategory;
      quantity: number;
      unit: MeasurementUnit;
      estimated_cost?: number | null;
    }) => {
      setState((prev) => ({
        ...prev,
        shopping_items: [
          {
            id: makeId('shop'),
            user_id: prev.profile.id ?? LOCAL_USER_ID,
            ingredient_id: input.ingredient_id ?? null,
            custom_name: input.custom_name.trim(),
            category: input.category,
            required_quantity: input.quantity,
            available_quantity: 0,
            quantity: input.quantity,
            unit: input.unit,
            estimated_cost: input.estimated_cost ?? null,
            purchased: false,
            moved_to_pantry: false,
            source: 'manual',
            created_at: new Date().toISOString(),
          },
          ...prev.shopping_items,
        ],
      }));
      addToast(`Added "${input.custom_name.trim()}" to Shopping List`);
    },
    [addToast]
  );

  const updateShoppingItem = useCallback(
    (
      id: string,
      updates: Partial<
        Pick<ShoppingItem, 'quantity' | 'unit' | 'estimated_cost' | 'custom_name'>
      >
    ) => {
      setState((prev) => ({
        ...prev,
        shopping_items: prev.shopping_items.map((item) =>
          item.id === id ? { ...item, ...updates } : item
        ),
      }));
    },
    []
  );

  /**
   * Checking off an item ONLY marks `purchased` — does NOT automatically add to Pantry (Section 14).
   */
  const toggleShoppingItemPurchased = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      shopping_items: prev.shopping_items.map((item) =>
        item.id === id ? { ...item, purchased: !item.purchased } : item
      ),
    }));
  }, []);

  const deleteShoppingItem = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      shopping_items: prev.shopping_items.filter((item) => item.id !== id),
    }));
  }, []);

  const clearPurchasedShoppingItems = useCallback(() => {
    setState((prev) => ({
      ...prev,
      shopping_items: prev.shopping_items.filter((item) => !item.purchased),
    }));
    addToast('Cleared checked items from Shopping List', 'info');
  }, [addToast]);

  const movePurchasedItemsToPantry = useCallback(
    (
      entries: Array<{
        shopping_item_id: string;
        expiry_date: string | null;
        purchase_price: number | null;
        quantity: number;
        unit: MeasurementUnit;
      }>
    ): number => {
      if (entries.length === 0) return 0;
      const today = getLocalDateString();
      const now = new Date().toISOString();
      let movedCount = 0;

      setState((prev) => {
        const userId = prev.profile.id ?? LOCAL_USER_ID;
        const newBatches: PantryBatch[] = [];
        const newTxs: ShakeLabDatabaseState['inventory_transactions'] = [];
        const updatedIngredients = [...prev.ingredients];
        const movedIds = new Set<string>();

        for (const entry of entries) {
          const shopItem = prev.shopping_items.find(
            (s) => s.id === entry.shopping_item_id
          );
          if (!shopItem || shopItem.moved_to_pantry) continue;

          let targetIngredientId = shopItem.ingredient_id;
          if (!targetIngredientId) {
            // Create a new catalogue ingredient for custom shopping items moved into Pantry
            targetIngredientId = makeId('ing');
            updatedIngredients.push({
              id: targetIngredientId,
              user_id: userId,
              name_en: shopItem.custom_name || 'Custom Pantry Item',
              name_zh: '',
              category: shopItem.category,
              brand: null,
              flavour: null,
              accent_color: '#F4E8D4',
              default_unit: entry.unit,
              grams_per_scoop: null,
              reference_price_myr: entry.purchase_price,
              reference_price_quantity: entry.quantity,
              reference_price_unit: entry.unit,
              nutrition_reference_quantity: null,
              nutrition_reference_unit: null,
              calories: null,
              protein: null,
              carbohydrates: null,
              fat: null,
              fibre: null,
              sugar: null,
              caffeine: null,
              image_url: null,
              notes: 'Created from Shopping List purchase',
            });
          }

          const batchId = makeId('batch');
          newBatches.push({
            id: batchId,
            user_id: userId,
            ingredient_id: targetIngredientId,
            batch_label: `Shopping restock (${today})`,
            purchase_date: today,
            expiry_date: entry.expiry_date,
            original_quantity: entry.quantity,
            remaining_quantity: entry.quantity,
            unit: entry.unit,
            purchase_price: entry.purchase_price,
            low_stock_threshold: Math.round(entry.quantity * 0.2 * 10) / 10,
            product_photo_url: null,
            notes: 'Transferred from Shopping List',
          });

          newTxs.push({
            id: makeId('tx'),
            user_id: userId,
            pantry_batch_id: batchId,
            journal_entry_id: null,
            transaction_type: 'purchase',
            quantity: entry.quantity,
            unit: entry.unit,
            created_at: now,
            notes: 'Moved purchased item from Shopping List to Pantry',
          });

          movedIds.add(shopItem.id);
          movedCount += 1;
        }

        return {
          ...prev,
          ingredients: updatedIngredients,
          pantry_batches: [...newBatches, ...prev.pantry_batches],
          inventory_transactions: [...newTxs, ...prev.inventory_transactions],
          shopping_items: prev.shopping_items.map((s) =>
            movedIds.has(s.id) ? { ...s, moved_to_pantry: true, purchased: true } : s
          ),
        };
      });

      addToast(`Moved ${movedCount} purchased item(s) into Pantry!`);
      return movedCount;
    },
    [addToast]
  );

  // =========================================================================
  // PORTABILITY & CLOUD SYNC
  // =========================================================================
  const importRecipesJson = useCallback(
    (
      rawJson: string,
      duplicateStrategy: 'skip' | 'copy'
    ): {
      ok: boolean;
      importedCount: number;
      skippedCount: number;
      error?: string;
    } => {
      try {
        const rawObj = JSON.parse(rawJson);
        const parsed = RecipeCollectionExportSchema.safeParse(rawObj);
        if (!parsed.success) {
          return {
            ok: false,
            importedCount: 0,
            skippedCount: 0,
            error: `Invalid recipe collection format: ${parsed.error.issues[0]?.message ?? 'Schema mismatch'}`,
          };
        }

        const payload = parsed.data;
        let importedCount = 0;
        let skippedCount = 0;

        setState((prev) => {
          const userId = prev.profile.id ?? LOCAL_USER_ID;
          const now = new Date().toISOString();

          // Merge missing ingredients safely without overwriting existing ones
          const existingIngIds = new Set(prev.ingredients.map((i) => i.id));
          const addedIngredients: Ingredient[] = [];
          for (const rawIng of payload.ingredients as Ingredient[]) {
            if (rawIng && rawIng.id && !existingIngIds.has(rawIng.id)) {
              addedIngredients.push({ ...rawIng, user_id: userId });
              existingIngIds.add(rawIng.id);
            }
          }

          // Merge missing tags
          const existingTagIds = new Set(prev.tags.map((t) => t.id));
          const addedTags = [...prev.tags];
          for (const rawTag of payload.tags) {
            if (rawTag && rawTag.id && !existingTagIds.has(rawTag.id)) {
              addedTags.push({ id: rawTag.id, user_id: userId, name: rawTag.name });
              existingTagIds.add(rawTag.id);
            }
          }

          const nextRecipes = [...prev.recipes];
          const nextRIs = [...prev.recipe_ingredients];
          const nextSteps = [...prev.recipe_steps];
          const nextRTs = [...prev.recipe_tags];
          const nextImgs = [...prev.recipe_images];

          for (const rec of payload.recipes) {
            const isDup = prev.recipes.some(
              (existing) =>
                existing.id === rec.id ||
                existing.name_en.trim().toLowerCase() ===
                  rec.name_en.trim().toLowerCase()
            );

            if (isDup && duplicateStrategy === 'skip') {
              skippedCount += 1;
              continue;
            }

            const targetId = isDup ? makeId('rec-imp') : rec.id;
            const targetNameEn = isDup ? `${rec.name_en} (Imported)` : rec.name_en;

            nextRecipes.unshift({
              id: targetId,
              user_id: userId,
              name_en: targetNameEn,
              name_zh: rec.name_zh,
              description: rec.description,
              flavour_profile: rec.flavour_profile,
              category: rec.category,
              preparation_time: rec.preparation_time,
              difficulty: rec.difficulty,
              servings: rec.servings,
              status: rec.status,
              is_creative_suggestion: rec.is_creative_suggestion,
              cover_image_id: null,
              parent_recipe_id: null,
              personal_notes: {
                tasting_notes: rec.personal_notes?.tasting_notes ?? '',
                preparation_tips: rec.personal_notes?.preparation_tips ?? '',
                substitutions: rec.personal_notes?.substitutions ?? '',
                texture_adjustments: rec.personal_notes?.texture_adjustments ?? '',
                variations: rec.personal_notes?.variations ?? '',
                improve_next_time: rec.personal_notes?.improve_next_time ?? '',
              },
              visual_spec: (rec.visual_spec as GlassVisualSpec) ?? {
                shakeColorHex: '#F4E8D4',
              },
              created_at: now,
              updated_at: now,
              archived_at: rec.status === 'archived' ? now : null,
            });

            const rIngs = payload.recipe_ingredients.filter(
              (ri) => ri.recipe_id === rec.id
            );
            rIngs.forEach((ri, idx) => {
              nextRIs.push({
                id: `${targetId}-ri-${idx + 1}`,
                recipe_id: targetId,
                ingredient_id: ri.ingredient_id,
                component_type: ri.component_type,
                quantity: ri.quantity,
                unit: ri.unit as MeasurementUnit,
                sort_order: ri.sort_order,
                notes: ri.notes,
              });
            });

            const rSteps = payload.recipe_steps.filter((s) => s.recipe_id === rec.id);
            rSteps.forEach((s, idx) => {
              nextSteps.push({
                id: `${targetId}-step-${idx + 1}`,
                recipe_id: targetId,
                step_number: s.step_number,
                instruction: s.instruction,
                duration_seconds: s.duration_seconds,
                image_url: s.image_url,
              });
            });

            const rTags = payload.recipe_tags.filter((rt) => rt.recipe_id === rec.id);
            rTags.forEach((rt) => {
              if (existingTagIds.has(rt.tag_id)) {
                nextRTs.push({ recipe_id: targetId, tag_id: rt.tag_id });
              }
            });

            importedCount += 1;
          }

          return {
            ...prev,
            ingredients: [...prev.ingredients, ...addedIngredients],
            tags: addedTags,
            recipes: nextRecipes,
            recipe_ingredients: nextRIs,
            recipe_steps: nextSteps,
            recipe_tags: nextRTs,
            recipe_images: nextImgs,
          };
        });

        addToast(
          `Imported ${importedCount} recipe(s)${
            skippedCount > 0 ? ` (${skippedCount} duplicate(s) skipped)` : ''
          }`
        );
        return { ok: true, importedCount, skippedCount };
      } catch (err) {
        return {
          ok: false,
          importedCount: 0,
          skippedCount: 0,
          error: err instanceof Error ? err.message : 'Invalid JSON file',
        };
      }
    },
    [addToast]
  );

  const restoreFullBackupJson = useCallback(
    (rawJson: string): { ok: boolean; error?: string } => {
      try {
        const rawObj = JSON.parse(rawJson);
        const parsed = FullBackupSchema.safeParse(rawObj);
        if (!parsed.success) {
          return {
            ok: false,
            error: `Invalid backup schema: ${parsed.error.issues[0]?.message ?? 'Malformed file'}`,
          };
        }
        setState(parsed.data.data as unknown as ShakeLabDatabaseState);
        addToast('Full personal café backup restored!');
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Invalid JSON file',
        };
      }
    },
    [addToast]
  );

  const resetToInitialDemoData = useCallback(async () => {
    await clearLocalDatabaseState();
    const fresh = createInitialDatabaseState();
    setState(fresh);
    await saveLocalDatabaseState(fresh);
    addToast('Reset local workspace to clean initial 40-recipe state', 'info');
  }, [addToast]);

  const syncToSupabaseCloud = useCallback(async (): Promise<{
    ok: boolean;
    error?: string;
  }> => {
    const client = getSupabaseBrowserClient();
    if (!client || !supabaseUser) {
      return { ok: false, error: 'Please sign in to Supabase first.' };
    }
    setIsSyncingCloud(true);
    const res = await pushStateToSupabase(client, supabaseUser.id, state);
    setIsSyncingCloud(false);
    if (res.ok) {
      addToast('All local café records synced to Supabase Cloud!');
    } else {
      addToast(`Cloud sync error: ${res.error}`, 'error');
    }
    return res;
  }, [supabaseUser, state, addToast]);

  const value: ShakeLabContextValue = {
    state,
    isHydrated,
    storageMode,
    supabaseConfigured,
    supabaseUser,
    isSyncingCloud,
    ingredientsMap,
    recipeStatsMap,
    favouriteIds,
    f1Ingredients,
    toasts,
    addToast,
    dismissToast,
    quickLogModal,
    openLogModal,
    closeLogModal,
    updateProfile,
    upsertRecipe,
    duplicateRecipe,
    archiveRecipe,
    restoreRecipe,
    deleteRecipe,
    toggleFavourite,
    updateRecipeNotes,
    addRecipeImage,
    setRecipeCoverImage,
    deleteRecipeImage,
    upsertIngredient,
    updateIngredientScoopWeight,
    deleteIngredient,
    createTag,
    saveFlavourPreset,
    deleteFlavourPreset,
    saveJournalEntry,
    markJournalEntryConsumed,
    deleteJournalEntry,
    saveModificationAsVariation,
    addPantryBatch,
    adjustPantryBatch,
    updatePantryBatchMeta,
    deletePantryBatch,
    addMealPlan,
    updateMealPlan,
    deleteMealPlan,
    duplicateWeekPlan,
    replaceDateRangePlan,
    addIngredientsToShoppingList,
    generateShoppingFromDateRange,
    generateShoppingFromLowStock,
    addCustomShoppingItem,
    updateShoppingItem,
    toggleShoppingItemPurchased,
    deleteShoppingItem,
    clearPurchasedShoppingItems,
    movePurchasedItemsToPantry,
    importRecipesJson,
    restoreFullBackupJson,
    resetToInitialDemoData,
    syncToSupabaseCloud,
    refreshSupabaseSession,
  };

  return (
    <ShakeLabContext.Provider value={value}>{children}</ShakeLabContext.Provider>
  );
}

export function useShakeLab() {
  const ctx = useContext(ShakeLabContext);
  if (!ctx) {
    throw new Error('useShakeLab must be used inside ShakeLabProvider');
  }
  return ctx;
}
