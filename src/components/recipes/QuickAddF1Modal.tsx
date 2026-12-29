'use client';

import React, { useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import { useShakeLab } from '@/context/ShakeLabContext';
import { getLocalDateString } from '@/lib/timezone';

interface QuickAddF1ModalProps {
  open: boolean;
  onClose: () => void;
  onCreated?: (newIngredientId: string) => void;
}

const PRESET_SWATCHES = [
  { label: 'Vanilla Cream', hex: '#F4E8D4' },
  { label: 'Café Latte', hex: '#B99A80' },
  { label: 'Dutch Chocolate', hex: '#6E4E3A' },
  { label: 'Strawberry Pink', hex: '#E9BCC8' },
  { label: 'Cookies & Cream', hex: '#C7BFB8' },
  { label: 'Matcha Green', hex: '#B9C7A5' },
  { label: 'Mango Yellow', hex: '#F5D68A' },
  { label: 'Blueberry Taro', hex: '#D7C8E8' },
];

export function QuickAddF1Modal({ open, onClose, onCreated }: QuickAddF1ModalProps) {
  const { upsertIngredient, addPantryBatch } = useShakeLab();

  const [flavourEn, setFlavourEn] = useState('');
  const [nameZh, setNameZh] = useState('');
  const [brand, setBrand] = useState('Herbalife Nutrition');
  const [accentColor, setAccentColor] = useState('#E9BCC8');
  const [gramsPerScoop, setGramsPerScoop] = useState('9.5');
  const [canisterGrams, setCanisterGrams] = useState('550');
  const [canisterPrice, setCanisterPrice] = useState('189');
  const [caloriesPer100g, setCaloriesPer100g] = useState('380');
  const [proteinPer100g, setProteinPer100g] = useState('35.4');
  const [addToPantryNow, setAddToPantryNow] = useState(true);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanFlavour = flavourEn.trim();
    if (!cleanFlavour) return;

    const fullEn = cleanFlavour.toLowerCase().includes('formula 1')
      ? cleanFlavour
      : `Herbalife Formula 1 ${cleanFlavour}`;

    const gps = gramsPerScoop.trim() ? Number(gramsPerScoop) : null;
    const pkgQty = canisterGrams.trim() ? Number(canisterGrams) : 550;
    const price = canisterPrice.trim() ? Number(canisterPrice) : null;
    const cal = caloriesPer100g.trim() ? Number(caloriesPer100g) : null;
    const prot = proteinPer100g.trim() ? Number(proteinPer100g) : null;

    const newId = upsertIngredient({
      name_en: fullEn,
      name_zh: nameZh.trim() || `康宝莱 Formula 1 ${cleanFlavour}`,
      category: 'f1_product',
      brand: brand.trim() || 'Herbalife Nutrition',
      flavour: cleanFlavour.replace(/^Herbalife Formula 1\s*/i, ''),
      accent_color: accentColor,
      default_unit: 'scoop',
      grams_per_scoop: gps && gps > 0 ? gps : null,
      reference_price_myr: price,
      reference_price_quantity: pkgQty,
      reference_price_unit: 'g',
      nutrition_reference_quantity: cal !== null || prot !== null ? 100 : null,
      nutrition_reference_unit: cal !== null || prot !== null ? 'g' : null,
      calories: cal,
      protein: prot,
      carbohydrates: cal !== null ? 38 : null,
      fat: cal !== null ? 6.5 : null,
      fibre: cal !== null ? 9.6 : null,
      sugar: cal !== null ? 21 : null,
      caffeine: 0,
      image_url: null,
      notes: 'Custom Formula 1 flavour added by user.',
    });

    if (addToPantryNow && pkgQty > 0) {
      addPantryBatch({
        ingredient_id: newId,
        batch_label: `${cleanFlavour} Canister (${pkgQty}g)`,
        purchase_date: getLocalDateString(),
        expiry_date: null,
        original_quantity: pkgQty,
        remaining_quantity: pkgQty,
        unit: 'g',
        purchase_price: price,
        low_stock_threshold: 90,
        product_photo_url: null,
        notes: 'Initial canister stock',
      });
    }

    onCreated?.(newId);
    setFlavourEn('');
    setNameZh('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center bg-black/45 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-f1-title"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-lg rounded-3xl bg-white border border-cafe-border shadow-cafe-modal p-6 space-y-4 max-h-[90dvh] overflow-y-auto animate-cafe-in"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-cafe-vanilla flex items-center justify-center text-cafe-coffee">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h3 id="add-f1-title" className="font-serif text-xl font-semibold text-cafe-text">
                Add New Formula 1 Flavour
              </h3>
              <p className="text-xs text-cafe-muted">
                Instantly available in the Dynamic F1 Flavour Mixer &amp; Pantry
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full text-cafe-muted hover:bg-cafe-bg"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-cafe-text mb-1">
              Flavour Name (English) *
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Strawberry / Dutch Chocolate"
              value={flavourEn}
              onChange={(e) => setFlavourEn(e.target.value)}
              className="w-full rounded-xl border border-cafe-border px-3 py-2 text-sm focus:outline-none focus:border-cafe-coffee"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-cafe-text mb-1">
              Chinese Name (中文名称)
            </label>
            <input
              type="text"
              placeholder="e.g. 草莓味 / 巧克力味"
              value={nameZh}
              onChange={(e) => setNameZh(e.target.value)}
              className="w-full rounded-xl border border-cafe-border px-3 py-2 text-sm focus:outline-none focus:border-cafe-coffee"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-cafe-text mb-1.5">
            Flavour Accent Colour
          </label>
          <div className="flex flex-wrap items-center gap-2">
            {PRESET_SWATCHES.map((sw) => (
              <button
                key={sw.hex}
                type="button"
                onClick={() => setAccentColor(sw.hex)}
                className={`w-8 h-8 rounded-full border-2 transition-transform ${
                  accentColor.toUpperCase() === sw.hex
                    ? 'border-cafe-coffee scale-110'
                    : 'border-black/10 hover:scale-105'
                }`}
                style={{ backgroundColor: sw.hex }}
                title={sw.label}
              />
            ))}
            <input
              type="color"
              value={accentColor}
              onChange={(e) => setAccentColor(e.target.value)}
              className="w-8 h-8 rounded-lg cursor-pointer border border-cafe-border"
              title="Custom hex colour"
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-medium text-cafe-text mb-1">
              Grams / Scoop
            </label>
            <input
              type="number"
              step="0.1"
              min="0"
              placeholder="9.5"
              value={gramsPerScoop}
              onChange={(e) => setGramsPerScoop(e.target.value)}
              className="w-full rounded-xl border border-cafe-border px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-cafe-text mb-1">
              Canister Size (g)
            </label>
            <input
              type="number"
              step="1"
              min="1"
              value={canisterGrams}
              onChange={(e) => setCanisterGrams(e.target.value)}
              className="w-full rounded-xl border border-cafe-border px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-cafe-text mb-1">
              Price (RM)
            </label>
            <input
              type="number"
              step="0.1"
              min="0"
              placeholder="189.00"
              value={canisterPrice}
              onChange={(e) => setCanisterPrice(e.target.value)}
              className="w-full rounded-xl border border-cafe-border px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-medium text-cafe-text mb-1">
              Brand
            </label>
            <input
              type="text"
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
              className="w-full rounded-xl border border-cafe-border px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-cafe-text mb-1">
              kcal / 100g (opt)
            </label>
            <input
              type="number"
              step="0.1"
              placeholder="Leave blank if unknown"
              value={caloriesPer100g}
              onChange={(e) => setCaloriesPer100g(e.target.value)}
              className="w-full rounded-xl border border-cafe-border px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-cafe-text mb-1">
              Protein / 100g (opt)
            </label>
            <input
              type="number"
              step="0.1"
              placeholder="35.4"
              value={proteinPer100g}
              onChange={(e) => setProteinPer100g(e.target.value)}
              className="w-full rounded-xl border border-cafe-border px-3 py-2 text-sm"
            />
          </div>
        </div>

        <label className="flex items-center gap-2.5 rounded-2xl bg-cafe-bg px-3.5 py-2.5 cursor-pointer border border-cafe-border/70">
          <input
            type="checkbox"
            checked={addToPantryNow}
            onChange={(e) => setAddToPantryNow(e.target.checked)}
            className="rounded border-cafe-border text-cafe-coffee focus:ring-cafe-coffee"
          />
          <span className="text-xs font-medium text-cafe-text">
            Also add a full canister batch to my Pantry inventory now
          </span>
        </label>

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-cafe-border text-sm font-medium text-cafe-text hover:bg-cafe-bg"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-5 py-2 rounded-xl bg-cafe-coffee text-white text-sm font-semibold hover:bg-[#46342A]"
          >
            Add F1 Flavour
          </button>
        </div>
      </form>
    </div>
  );
}
