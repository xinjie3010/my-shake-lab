'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Check,
  Cloud,
  Database,
  Download,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { useShakeLab } from '@/context/ShakeLabContext';
import { QuickAddF1Modal } from '@/components/recipes/QuickAddF1Modal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { tText } from '@/lib/i18n';
import {
  buildFullBackupJsonExport,
  buildJournalCsvExport,
  buildPantryCsvExport,
  buildRecipesJsonExport,
  triggerFileDownload,
} from '@/lib/portability';
import { getLocalDateString } from '@/lib/timezone';
import { LanguageCode } from '@/lib/types';

export default function SettingsPage() {
  const {
    state,
    storageMode,
    supabaseUser,
    ingredientsMap,
    f1Ingredients,
    updateProfile,
    updateIngredientScoopWeight,
    deleteFlavourPreset,
    importRecipesJson,
    restoreFullBackupJson,
    resetToInitialDemoData,
    addToast,
  } = useShakeLab();

  const lang = state.profile.language || 'en';
  const todayStr = getLocalDateString(new Date(), state.profile.timezone);

  // Profile & Coach Baseline Form
  const [displayName, setDisplayName] = useState(state.profile.display_name);
  const [language, setLanguage] = useState<LanguageCode>(state.profile.language);
  const [currency, setCurrency] = useState(state.profile.currency || 'MYR');
  const [timezone, setTimezone] = useState(
    state.profile.timezone || 'Asia/Kuala_Lumpur'
  );
  const [defaultF1, setDefaultF1] = useState(
    String(state.profile.preferences.coachFormula.defaultF1Scoops)
  );
  const [defaultF3, setDefaultF3] = useState(
    String(state.profile.preferences.coachFormula.defaultF3Scoops)
  );
  const [defaultWater, setDefaultWater] = useState(
    String(state.profile.preferences.coachFormula.defaultWaterMl)
  );
  const [defaultSoy, setDefaultSoy] = useState(
    String(state.profile.preferences.coachFormula.defaultSoyMilkMl)
  );
  const [aiStyleNotes, setAiStyleNotes] = useState(
    state.profile.preferences.aiImageStyleNotes
  );

  // Scoop weights quick editor
  const [scoopWeights, setScoopWeights] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    for (const ing of state.ingredients) {
      if (ing.category === 'f1_product' || ing.category === 'protein_powder') {
        init[ing.id] = ing.grams_per_scoop ? String(ing.grams_per_scoop) : '';
      }
    }
    return init;
  });

  // Import & Destructive Confirmation State
  const [duplicateStrategy, setDuplicateStrategy] = useState<'skip' | 'copy'>('skip');
  const [pendingBackupJson, setPendingBackupJson] = useState<string | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [showAddF1Modal, setShowAddF1Modal] = useState(false);

  const handleSaveGeneralSettings = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfile({
      display_name: displayName.trim() || 'My Café Barista',
      language,
      currency: currency.trim() || 'MYR',
      timezone: timezone.trim() || 'Asia/Kuala_Lumpur',
      preferences: {
        ...state.profile.preferences,
        aiImageStyleNotes: aiStyleNotes,
        coachFormula: {
          defaultF1Scoops: Number(defaultF1) || 3,
          defaultF3Scoops: Number(defaultF3) || 2,
          defaultWaterMl: Number(defaultWater) || 375,
          defaultSoyMilkMl: Number(defaultSoy) || 0,
        },
      },
    });
  };

  const handleRecipeImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = importRecipesJson(text, duplicateStrategy);
    if (!res.ok) {
      addToast(res.error || 'Recipe import failed validation', 'error');
    }
    e.target.value = '';
  };

  const handleBackupRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setPendingBackupJson(text);
    e.target.value = '';
  };

  return (
    <div className="space-y-8 animate-cafe-in">
      <div>
        <h1 className="font-serif text-3xl sm:text-4xl font-bold text-cafe-text">
          {tText(lang, 'Café Preferences & Data Backup', '偏好设置与数据备份')}
        </h1>
        <p className="text-sm text-cafe-muted">
          Configure your personal shake baseline, canister scoop weights, bilingual
          display, cloud sync, and portable backups
        </p>
      </div>

      {/* ==================== 1. PROFILE & COACH BASELINE FORMULA ==================== */}
      <form
        onSubmit={handleSaveGeneralSettings}
        className="rounded-3xl bg-white border border-cafe-border p-6 shadow-cafe space-y-6"
      >
        <div className="flex items-center justify-between border-b border-cafe-border pb-3">
          <div>
            <h2 className="font-serif text-2xl font-bold text-cafe-text">
              Personal Profile &amp; Default Shake Formula
            </h2>
            <p className="text-xs text-cafe-muted">
              Bilingual recipe titles remain visible even when the interface is in English
            </p>
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-2xl bg-cafe-coffee text-white px-5 py-2.5 text-xs font-semibold hover:bg-[#46342A]"
          >
            <Check className="w-3.5 h-3.5" />
            <span>Save Preferences</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-semibold mb-1">Display Name</label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full rounded-xl border border-cafe-border px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">
              Interface Language
            </label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as LanguageCode)}
              className="w-full rounded-xl border border-cafe-border px-3 py-2 text-sm bg-white"
            >
              <option value="en">English (Bilingual Recipes)</option>
              <option value="zh">简体中文 (双语食谱)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Currency</label>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="w-full rounded-xl border border-cafe-border px-3 py-2 text-sm bg-white"
            >
              <option value="MYR">MYR (RM — Malaysian Ringgit)</option>
              <option value="SGD">SGD (S$)</option>
              <option value="USD">USD ($)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Local Timezone</label>
            <input
              type="text"
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              className="w-full rounded-xl border border-cafe-border px-3 py-2 text-sm"
            />
          </div>
        </div>

        {/* Coach Formula Defaults */}
        <div className="rounded-2xl bg-[#FCF9F5] border border-cafe-border p-4 space-y-3">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-cafe-coffee">
              Default Shake Formula Baseline
            </h3>
            <p className="text-[11px] text-cafe-muted">
              Used to pre-populate new recipes in Shake Lab and show a gentle non-blocking
              reminder if total F1 scoops differ (personal preference, not medical advice).
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">
                Default Total F1 (scoops)
              </label>
              <input
                type="number"
                step="0.5"
                min="0.5"
                value={defaultF1}
                onChange={(e) => setDefaultF1(e.target.value)}
                className="w-full rounded-xl border border-cafe-border bg-white px-3 py-2 text-sm font-semibold"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">
                Default F3 Protein (scoops)
              </label>
              <input
                type="number"
                step="0.5"
                min="0"
                value={defaultF3}
                onChange={(e) => setDefaultF3(e.target.value)}
                className="w-full rounded-xl border border-cafe-border bg-white px-3 py-2 text-sm font-semibold"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">
                Default Water (ml)
              </label>
              <input
                type="number"
                step="10"
                min="50"
                value={defaultWater}
                onChange={(e) => setDefaultWater(e.target.value)}
                className="w-full rounded-xl border border-cafe-border bg-white px-3 py-2 text-sm font-semibold"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">
                Optional Soy Milk (ml)
              </label>
              <input
                type="number"
                step="5"
                min="0"
                value={defaultSoy}
                onChange={(e) => setDefaultSoy(e.target.value)}
                className="w-full rounded-xl border border-cafe-border bg-white px-3 py-2 text-sm font-semibold"
              />
            </div>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1">
            AI Drink Photography Style Notes
          </label>
          <input
            type="text"
            value={aiStyleNotes}
            onChange={(e) => setAiStyleNotes(e.target.value)}
            className="w-full rounded-xl border border-cafe-border px-3 py-2 text-xs"
          />
        </div>
      </form>

      {/* ==================== 2. FORMULA 1 & F3 SCOOP WEIGHTS & PRESETS ==================== */}
      <section className="rounded-3xl bg-white border border-cafe-border p-6 shadow-cafe space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-serif text-2xl font-bold text-cafe-text">
              Available Formula 1 Flavours &amp; Canister Scoop Weights
            </h2>
            <p className="text-xs text-cafe-muted">
              Match the grams per scoop (large end of your coach measuring spoon) to your
              exact product label for accurate gram deductions and nutrition calculations.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAddF1Modal(true)}
            className="inline-flex items-center gap-1.5 rounded-2xl bg-cafe-vanilla px-4 py-2 text-xs font-semibold text-cafe-coffee hover:bg-cafe-latte/30"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>+ Add New F1 Flavour</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {state.ingredients
            .filter(
              (i) => i.category === 'f1_product' || i.category === 'protein_powder'
            )
            .map((ing) => (
              <div
                key={ing.id}
                className="rounded-2xl border border-cafe-border bg-cafe-bg/60 p-3.5 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="w-5 h-5 rounded-full border border-black/15 shrink-0"
                    style={{ backgroundColor: ing.accent_color || '#F4E8D4' }}
                  />
                  <div className="min-w-0">
                    <span className="block text-sm font-semibold text-cafe-text truncate">
                      {ing.name_en}
                    </span>
                    <span className="block text-[11px] text-cafe-muted truncate">
                      {ing.name_zh}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <input
                    type="number"
                    step="0.1"
                    min="0.1"
                    value={scoopWeights[ing.id] ?? ing.grams_per_scoop ?? ''}
                    onChange={(e) =>
                      setScoopWeights((prev) => ({
                        ...prev,
                        [ing.id]: e.target.value,
                      }))
                    }
                    className="w-16 rounded-lg border border-cafe-border bg-white px-2 py-1 text-right text-xs font-bold"
                  />
                  <span className="text-xs text-cafe-muted">g/sc</span>
                  <button
                    type="button"
                    onClick={() => {
                      const v = Number(scoopWeights[ing.id]);
                      if (v > 0) updateIngredientScoopWeight(ing.id, v);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-cafe-coffee text-white text-xs font-semibold"
                  >
                    Save
                  </button>
                </div>
              </div>
            ))}
        </div>

        {/* Saved Flavour Presets */}
        <div className="pt-3 border-t border-cafe-border/70 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-cafe-muted">
              Saved F1 Flavour Presets ({state.flavour_presets.length})
            </span>
            <Link
              href="/pantry"
              className="text-xs font-semibold text-cafe-coffee hover:underline"
            >
              Edit All Ingredient Prices &amp; Nutrition in Pantry →
            </Link>
          </div>
          <div className="flex flex-wrap gap-2">
            {state.flavour_presets.map((p) => {
              const items = state.flavour_preset_ingredients.filter(
                (pi) => pi.preset_id === p.id
              );
              return (
                <div
                  key={p.id}
                  className="inline-flex items-center gap-2 rounded-xl bg-cafe-bg border border-cafe-border px-3 py-1.5 text-xs"
                >
                  <span className="font-semibold text-cafe-text">{p.name}:</span>
                  <span className="text-cafe-muted">
                    {items
                      .map(
                        (it) =>
                          `${it.quantity} ${
                            ingredientsMap.get(it.ingredient_id)?.flavour ?? 'F1'
                          }`
                      )
                      .join(' + ')}
                  </span>
                  {!p.is_system && (
                    <button
                      type="button"
                      onClick={() => deleteFlavourPreset(p.id)}
                      className="text-red-600 hover:text-red-700"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ==================== 3. ACCOUNT & SUPABASE CLOUD SYNC ==================== */}
      <section className="rounded-3xl bg-white border border-cafe-border p-6 shadow-cafe flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-2xl bg-cafe-vanilla/80 text-cafe-coffee flex items-center justify-center shrink-0">
            {storageMode === 'supabase' ? (
              <Cloud className="w-5 h-5 text-emerald-700" />
            ) : (
              <Database className="w-5 h-5" />
            )}
          </div>
          <div>
            <h2 className="font-serif text-xl font-bold text-cafe-text">
              {storageMode === 'supabase'
                ? `Connected to Supabase Cloud (${supabaseUser?.email})`
                : 'Local Café Mode Active (Persistent Browser Storage)'}
            </h2>
            <p className="text-xs text-cafe-muted mt-0.5 max-w-2xl">
              {storageMode === 'supabase'
                ? 'Your private records are protected by Supabase Row Level Security and synced across devices.'
                : 'All recipes, journal snapshots, photos, and pantry batches are stored persistently in this device’s IndexedDB. Connect Supabase anytime to enable cross-device sync.'}
            </p>
          </div>
        </div>

        <Link
          href="/auth"
          className="px-4 py-2.5 rounded-2xl bg-cafe-coffee text-white text-xs font-semibold hover:bg-[#46342A] shrink-0 text-center"
        >
          Manage Account &amp; Cloud Sync
        </Link>
      </section>

      {/* ==================== 4. DATA BACKUP, EXPORT & VALIDATED IMPORT ==================== */}
      <section className="rounded-3xl bg-white border border-cafe-border p-6 shadow-cafe space-y-6">
        <div>
          <h2 className="font-serif text-2xl font-bold text-cafe-text">
            Data Backup &amp; Portability
          </h2>
          <p className="text-xs text-cafe-muted">
            Export your recipes, breakfast journal, pantry stock, or full personal backup
            anytime. Imports validate structure and never silently overwrite existing
            records.
          </p>
        </div>

        {/* Export Buttons */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <button
            type="button"
            onClick={() =>
              triggerFileDownload(
                `my-shake-lab-recipes-${todayStr}.json`,
                buildRecipesJsonExport(state),
                'application/json'
              )
            }
            className="flex items-center justify-center gap-2 rounded-2xl border border-cafe-border bg-cafe-bg/70 px-4 py-3 text-xs font-semibold text-cafe-text hover:bg-cafe-vanilla/50"
          >
            <Download className="w-4 h-4 text-cafe-coffee" />
            <span>Export Recipes (JSON)</span>
          </button>

          <button
            type="button"
            onClick={() =>
              triggerFileDownload(
                `my-shake-lab-journal-${todayStr}.csv`,
                buildJournalCsvExport(state.journal_entries),
                'text/csv;charset=utf-8'
              )
            }
            className="flex items-center justify-center gap-2 rounded-2xl border border-cafe-border bg-cafe-bg/70 px-4 py-3 text-xs font-semibold text-cafe-text hover:bg-cafe-vanilla/50"
          >
            <Download className="w-4 h-4 text-cafe-coffee" />
            <span>Export Journal (CSV)</span>
          </button>

          <button
            type="button"
            onClick={() =>
              triggerFileDownload(
                `my-shake-lab-pantry-${todayStr}.csv`,
                buildPantryCsvExport(state.pantry_batches, ingredientsMap),
                'text/csv;charset=utf-8'
              )
            }
            className="flex items-center justify-center gap-2 rounded-2xl border border-cafe-border bg-cafe-bg/70 px-4 py-3 text-xs font-semibold text-cafe-text hover:bg-cafe-vanilla/50"
          >
            <Download className="w-4 h-4 text-cafe-coffee" />
            <span>Export Pantry (CSV)</span>
          </button>

          <button
            type="button"
            onClick={() =>
              triggerFileDownload(
                `my-shake-lab-full-backup-${todayStr}.json`,
                buildFullBackupJsonExport(state),
                'application/json'
              )
            }
            className="flex items-center justify-center gap-2 rounded-2xl bg-cafe-coffee text-white px-4 py-3 text-xs font-semibold hover:bg-[#46342A]"
          >
            <Download className="w-4 h-4" />
            <span>Full Personal Backup (JSON)</span>
          </button>
        </div>

        {/* Import Validated Recipes & Restore Full Backup */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-cafe-border/70">
          <div className="rounded-2xl bg-[#FCF9F5] border border-cafe-border p-4 space-y-3">
            <h3 className="text-sm font-bold text-cafe-text">
              Import Recipe Collection (JSON)
            </h3>
            <div className="flex items-center gap-2 text-xs">
              <span className="text-cafe-muted">If duplicate detected:</span>
              <select
                value={duplicateStrategy}
                onChange={(e) =>
                  setDuplicateStrategy(e.target.value as 'skip' | 'copy')
                }
                className="rounded-xl border border-cafe-border bg-white px-2.5 py-1 font-medium"
              >
                <option value="skip">Skip Duplicates Safely</option>
                <option value="copy">Import as Separate Copy</option>
              </select>
            </div>
            <label className="inline-flex items-center gap-2 rounded-xl bg-white border border-cafe-border px-4 py-2 text-xs font-semibold text-cafe-coffee cursor-pointer hover:bg-cafe-vanilla/40">
              <Upload className="w-3.5 h-3.5" />
              <span>Choose Recipe JSON File</span>
              <input
                type="file"
                accept="application/json,.json"
                onChange={handleRecipeImportFile}
                className="hidden"
              />
            </label>
          </div>

          <div className="rounded-2xl bg-[#FCF9F5] border border-cafe-border p-4 space-y-3">
            <h3 className="text-sm font-bold text-cafe-text">
              Restore Full Personal Backup (JSON)
            </h3>
            <p className="text-xs text-cafe-muted">
              Validates backup integrity and asks for confirmation before replacing
              current workspace state.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-2 rounded-xl bg-white border border-cafe-border px-4 py-2 text-xs font-semibold text-cafe-text cursor-pointer hover:bg-cafe-bg">
                <Upload className="w-3.5 h-3.5" />
                <span>Restore Backup File</span>
                <input
                  type="file"
                  accept="application/json,.json"
                  onChange={handleBackupRestoreFile}
                  className="hidden"
                />
              </label>

              <button
                type="button"
                onClick={() => setConfirmResetOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Workspace</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      <QuickAddF1Modal
        open={showAddF1Modal}
        onClose={() => setShowAddF1Modal(false)}
      />

      {/* Confirm Full Backup Restore */}
      <ConfirmDialog
        open={Boolean(pendingBackupJson)}
        variant="warning"
        title="Restore Full Personal Backup?"
        description="Restoring a full backup will replace your current workspace records with the validated backup snapshot. Consider exporting a current backup first if needed."
        confirmLabel="Confirm Restore"
        onConfirm={() => {
          if (pendingBackupJson) {
            const res = restoreFullBackupJson(pendingBackupJson);
            if (!res.ok) {
              addToast(res.error || 'Backup file validation failed', 'error');
            }
          }
          setPendingBackupJson(null);
        }}
        onCancel={() => setPendingBackupJson(null)}
      />

      {/* Confirm Factory Reset */}
      <ConfirmDialog
        open={confirmResetOpen}
        title="Reset Workspace to Initial 40 Recipes?"
        description="This clears all local custom recipes, journal logs, meal plans, and shopping list items, restoring the fresh initial 40-recipe state. This action cannot be undone unless you saved a JSON backup."
        confirmLabel="Reset Workspace"
        onConfirm={async () => {
          await resetToInitialDemoData();
          setConfirmResetOpen(false);
        }}
        onCancel={() => setConfirmResetOpen(false)}
      />
    </div>
  );
}
