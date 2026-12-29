import type { SupabaseClient } from '@supabase/supabase-js';
import { ShakeLabDatabaseState } from '../types';

/**
 * Synchronises the user's current application state to Supabase PostgreSQL
 * under their authenticated user_id (RLS protected).
 */
export async function pushStateToSupabase(
  supabase: SupabaseClient,
  userId: string,
  state: ShakeLabDatabaseState
): Promise<{ ok: boolean; error?: string }> {
  try {
    // 1. Upsert profile
    const { error: profileErr } = await supabase.from('profiles').upsert({
      id: userId,
      display_name: state.profile.display_name,
      timezone: state.profile.timezone,
      currency: state.profile.currency,
      language: state.profile.language,
      preferences: state.profile.preferences,
    });
    if (profileErr) throw profileErr;

    // 2. Upsert ingredients
    if (state.ingredients.length > 0) {
      const { error } = await supabase.from('ingredients').upsert(
        state.ingredients.map((i) => ({
          ...i,
          user_id: userId,
        }))
      );
      if (error) throw error;
    }

    // 3. Upsert tags
    if (state.tags.length > 0) {
      const { error } = await supabase.from('tags').upsert(
        state.tags.map((t) => ({
          ...t,
          user_id: userId,
        }))
      );
      if (error) throw error;
    }

    // 4. Upsert recipes
    if (state.recipes.length > 0) {
      const { error } = await supabase.from('recipes').upsert(
        state.recipes.map((r) => ({
          ...r,
          user_id: userId,
        }))
      );
      if (error) throw error;
    }

    // 5. Upsert recipe child tables
    if (state.recipe_ingredients.length > 0) {
      const { error } = await supabase
        .from('recipe_ingredients')
        .upsert(state.recipe_ingredients);
      if (error) throw error;
    }
    if (state.recipe_steps.length > 0) {
      const { error } = await supabase.from('recipe_steps').upsert(state.recipe_steps);
      if (error) throw error;
    }
    if (state.recipe_tags.length > 0) {
      const { error } = await supabase.from('recipe_tags').upsert(state.recipe_tags);
      if (error) throw error;
    }
    if (state.recipe_images.length > 0) {
      const { error } = await supabase.from('recipe_images').upsert(state.recipe_images);
      if (error) throw error;
    }

    // 6. Favourites & Presets
    if (state.favourites.length > 0) {
      const { error } = await supabase.from('favourites').upsert(
        state.favourites.map((f) => ({
          ...f,
          user_id: userId,
        }))
      );
      if (error) throw error;
    }
    if (state.flavour_presets.length > 0) {
      const { error } = await supabase.from('flavour_presets').upsert(
        state.flavour_presets.map((p) => ({
          ...p,
          user_id: userId,
        }))
      );
      if (error) throw error;
    }
    if (state.flavour_preset_ingredients.length > 0) {
      const { error } = await supabase
        .from('flavour_preset_ingredients')
        .upsert(state.flavour_preset_ingredients);
      if (error) throw error;
    }

    // 7. Pantry, Journal, Meal Plans, Shopping Items
    if (state.pantry_batches.length > 0) {
      const { error } = await supabase.from('pantry_batches').upsert(
        state.pantry_batches.map((b) => ({
          ...b,
          user_id: userId,
        }))
      );
      if (error) throw error;
    }
    if (state.journal_entries.length > 0) {
      const { error } = await supabase.from('journal_entries').upsert(
        state.journal_entries.map((j) => ({
          ...j,
          user_id: userId,
        }))
      );
      if (error) throw error;
    }
    if (state.journal_ingredients.length > 0) {
      const { error } = await supabase
        .from('journal_ingredients')
        .upsert(state.journal_ingredients);
      if (error) throw error;
    }
    if (state.inventory_transactions.length > 0) {
      const { error } = await supabase.from('inventory_transactions').upsert(
        state.inventory_transactions.map((tx) => ({
          ...tx,
          user_id: userId,
        }))
      );
      if (error) throw error;
    }
    if (state.meal_plans.length > 0) {
      const { error } = await supabase.from('meal_plans').upsert(
        state.meal_plans.map((mp) => ({
          ...mp,
          user_id: userId,
        }))
      );
      if (error) throw error;
    }
    if (state.shopping_items.length > 0) {
      const { error } = await supabase.from('shopping_items').upsert(
        state.shopping_items.map((si) => ({
          ...si,
          user_id: userId,
        }))
      );
      if (error) throw error;
    }

    return { ok: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Supabase sync error';
    return { ok: false, error: message };
  }
}

export async function pullStateFromSupabase(
  supabase: SupabaseClient,
  userId: string
): Promise<ShakeLabDatabaseState | null> {
  try {
    const { data: profile } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();

    const { data: recipes } = await supabase
      .from('recipes')
      .select('*')
      .eq('user_id', userId);

    // If user has no recipes in Supabase yet, return null so they can seed or migrate local data
    if (!profile && (!recipes || recipes.length === 0)) {
      return null;
    }

    const [
      ingRes,
      riRes,
      rsRes,
      rimgRes,
      favRes,
      tagRes,
      rtRes,
      fpRes,
      fpiRes,
      jeRes,
      jiRes,
      pbRes,
      txRes,
      mpRes,
      siRes,
    ] = await Promise.all([
      supabase.from('ingredients').select('*').eq('user_id', userId),
      supabase.from('recipe_ingredients').select('*'),
      supabase.from('recipe_steps').select('*'),
      supabase.from('recipe_images').select('*'),
      supabase.from('favourites').select('*').eq('user_id', userId),
      supabase.from('tags').select('*').eq('user_id', userId),
      supabase.from('recipe_tags').select('*'),
      supabase.from('flavour_presets').select('*').eq('user_id', userId),
      supabase.from('flavour_preset_ingredients').select('*'),
      supabase.from('journal_entries').select('*').eq('user_id', userId),
      supabase.from('journal_ingredients').select('*'),
      supabase.from('pantry_batches').select('*').eq('user_id', userId),
      supabase.from('inventory_transactions').select('*').eq('user_id', userId),
      supabase.from('meal_plans').select('*').eq('user_id', userId),
      supabase.from('shopping_items').select('*').eq('user_id', userId),
    ]);

    return {
      schema_version: 1,
      profile: profile ?? {
        id: userId,
        display_name: 'Shake Lover',
        timezone: 'Asia/Kuala_Lumpur',
        currency: 'MYR',
        language: 'en',
        preferences: {
          coachFormula: {
            defaultF1Scoops: 3,
            defaultF3Scoops: 2,
            defaultWaterMl: 375,
            defaultSoyMilkMl: 20,
          },
          measurementSystem: 'metric',
          theme: 'cafe_warm',
          aiImageStyleNotes: '',
        },
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
      ingredients: ingRes.data ?? [],
      recipes: recipes ?? [],
      recipe_ingredients: riRes.data ?? [],
      recipe_steps: rsRes.data ?? [],
      recipe_images: rimgRes.data ?? [],
      favourites: favRes.data ?? [],
      tags: tagRes.data ?? [],
      recipe_tags: rtRes.data ?? [],
      flavour_presets: fpRes.data ?? [],
      flavour_preset_ingredients: fpiRes.data ?? [],
      journal_entries: jeRes.data ?? [],
      journal_ingredients: jiRes.data ?? [],
      pantry_batches: pbRes.data ?? [],
      inventory_transactions: txRes.data ?? [],
      meal_plans: mpRes.data ?? [],
      shopping_items: siRes.data ?? [],
    };
  } catch {
    return null;
  }
}
