'use client';

import React, { useId } from 'react';
import {
  GlassVisualSpec,
  Ingredient,
  IngredientCategory,
  JournalIngredient,
  RecipeComponentType,
  RecipeIngredient,
} from '@/lib/types';

export interface GlassLayer {
  component_type: RecipeComponentType;
  colour: string;
  category: string;
  key: string | null;
  name: string;
}

interface IllustratedCafeGlassProps {
  spec: GlassVisualSpec;
  layers?: GlassLayer[];
  recipeIngredients?: Array<
    Pick<RecipeIngredient, 'ingredient_id' | 'component_type' | 'quantity'>
  >;
  ingredientsMap?: Map<string, Ingredient>;
  journalIngredients?: JournalIngredient[];
  scene?: boolean;
  title?: string;
  className?: string;
  showBadge?: boolean;
  badgeText?: string;
}

// Tall footed glass geometry: rim, inner floor, half-widths
const TOP = 74;
const BASE = 246;
const W0 = 45;
const W1 = 25;

const half = (y: number) => W0 + ((W1 - W0) * (y - TOP)) / (BASE - TOP);

const rnd = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

function normalizeHex(hex?: string | null, fallback = '#F4E8D4'): string {
  if (!hex) return fallback;
  const trimmed = hex.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) return trimmed;
  if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) {
    const [, r, g, b] = trimmed;
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  return fallback;
}

const shade = (rawHex: string, k: number) => {
  const hex = normalizeHex(rawHex);
  return (
    '#' +
    [1, 3, 5]
      .map((i) => {
        const v = parseInt(hex.slice(i, i + 2), 16);
        const next = k < 0 ? v * (1 + k) : v + (255 - v) * Math.min(1, k * 1.6);
        return Math.max(0, Math.min(255, Math.round(next)))
          .toString(16)
          .padStart(2, '0');
      })
      .join('')
  );
};

/**
 * Exact visual metadata (key, category, and high-contrast illustration colour)
 * for all seeded ingredients so fruits, jellies, swirls, powders, and toppings
 * stand out clearly against pastel shake bodies.
 */
const SEED_VISUAL_MAP: Record<
  string,
  { key: string; category: string; colour: string }
> = {
  'ing-f1-vanilla': { key: 'f1_vanilla', category: 'Formula 1 products', colour: '#F4E8D4' },
  'ing-f1-latte': { key: 'f1_latte', category: 'Formula 1 products', colour: '#B99A80' },
  'ing-f3-protein': { key: 'f3', category: 'Protein powders', colour: '#EFE6D8' },
  'ing-water': { key: 'water', category: 'Other ingredients', colour: '#DCE9EC' },
  'ing-ice': { key: 'ice', category: 'Other ingredients', colour: '#E8F1F3' },
  'ing-soy-milk': { key: 'soy', category: 'Dairy and alternatives', colour: '#F6EFE0' },
  'ing-greek-yogurt': { key: 'yogurt', category: 'Dairy and alternatives', colour: '#FFFDF8' },
  'ing-coconut-milk': { key: 'coconut_milk', category: 'Dairy and alternatives', colour: '#FFFEFA' },
  'ing-coconut-water': { key: 'coconut_water', category: 'Dairy and alternatives', colour: '#F3F7F4' },
  'ing-almond-milk': { key: 'almond_milk', category: 'Dairy and alternatives', colour: '#F5EFE6' },
  'ing-oat-milk': { key: 'oat_milk', category: 'Dairy and alternatives', colour: '#EFE5D5' },
  'ing-cream-cheese': { key: 'cream_cheese', category: 'Dairy and alternatives', colour: '#FBF3DF' },
  'ing-mango': { key: 'mango', category: 'Fruits', colour: '#F4B942' },
  'ing-strawberry': { key: 'strawberry', category: 'Fruits', colour: '#DE6B7F' },
  'ing-banana': { key: 'banana', category: 'Fruits', colour: '#F2DE9B' },
  'ing-apple': { key: 'apple', category: 'Fruits', colour: '#D9A35B' },
  'ing-peach': { key: 'peach', category: 'Fruits', colour: '#F3B79C' },
  'ing-pineapple': { key: 'pineapple', category: 'Fruits', colour: '#F2CF55' },
  'ing-avocado': { key: 'avocado', category: 'Fruits', colour: '#A9BA6B' },
  'ing-blueberry': { key: 'blueberry', category: 'Fruits', colour: '#6E6A9E' },
  'ing-dragon-fruit': { key: 'dragonfruit', category: 'Fruits', colour: '#C2186B' },
  'ing-orange': { key: 'orange', category: 'Fruits', colour: '#F29B30' },
  'ing-dates': { key: 'date', category: 'Fruits', colour: '#7A4526' },
  'ing-goji-berries': { key: 'goji', category: 'Fruits', colour: '#D2492A' },
  'ing-purple-sweet-potato': { key: 'purple_potato', category: 'Vegetables', colour: '#8B5FA8' },
  'ing-orange-sweet-potato': { key: 'sweet_potato', category: 'Vegetables', colour: '#E08E45' },
  'ing-pumpkin': { key: 'pumpkin', category: 'Vegetables', colour: '#E9A13B' },
  'ing-sweet-corn': { key: 'corn', category: 'Vegetables', colour: '#F6CB3C' },
  'ing-rolled-oats': { key: 'oats', category: 'Grains', colour: '#D9BE94' },
  'ing-brown-rice': { key: 'brown_rice', category: 'Grains', colour: '#C9A77C' },
  'ing-cornflakes': { key: 'cornflakes', category: 'Grains', colour: '#EDB53D' },
  'ing-chia-seeds': { key: 'chia', category: 'Nuts and seeds', colour: '#5F5A57' },
  'ing-pistachios': { key: 'pistachio', category: 'Nuts and seeds', colour: '#9DB06A' },
  'ing-almonds': { key: 'almond', category: 'Nuts and seeds', colour: '#C08B5C' },
  'ing-hazelnuts': { key: 'hazelnut', category: 'Nuts and seeds', colour: '#A4713F' },
  'ing-black-sesame': { key: 'black_sesame', category: 'Nuts and seeds', colour: '#4A4644' },
  'ing-coconut-flakes': { key: 'coconut_flake', category: 'Nuts and seeds', colour: '#E8CFA5' },
  'ing-matcha': { key: 'matcha', category: 'Flavouring powders', colour: '#8FA765' },
  'ing-cocoa': { key: 'cocoa', category: 'Flavouring powders', colour: '#6B4430' },
  'ing-cinnamon': { key: 'cinnamon', category: 'Flavouring powders', colour: '#A0623A' },
  'ing-espresso-powder': { key: 'coffee', category: 'Flavouring powders', colour: '#4B2E20' },
  'ing-pandan-juice': { key: 'pandan', category: 'Other ingredients', colour: '#8DB36A' },
  'ing-sea-salt': { key: 'salt', category: 'Other ingredients', colour: '#F5F3EF' },
  'ing-red-beans': { key: 'red_bean', category: 'Jelly and bottom layers', colour: '#7C2F2B' },
  'ing-cendol-strands': { key: 'cendol', category: 'Jelly and bottom layers', colour: '#7FB55B' },
  'ing-konjac-jelly': { key: 'coconut_jelly', category: 'Jelly and bottom layers', colour: '#F3F3EC' },
  'ing-coffee-jelly': { key: 'coffee', category: 'Jelly and bottom layers', colour: '#3B261D' },
  'ing-peanut-butter': { key: 'peanut_butter', category: 'Spreads', colour: '#C68642' },
  'ing-almond-butter': { key: 'almond_butter', category: 'Spreads', colour: '#B5814F' },
  'ing-biscoff-spread': { key: 'biscoff_spread', category: 'Spreads', colour: '#C77F3A' },
  'ing-gula-melaka': { key: 'gula_melaka', category: 'Spreads', colour: '#7B4A24' },
  'ing-raw-honey': { key: 'honey', category: 'Spreads', colour: '#E2A93B' },
  'ing-biscoff-biscuit': { key: 'biscoff', category: 'Toppings', colour: '#B5682F' },
  'ing-ladyfinger': { key: 'ladyfinger', category: 'Toppings', colour: '#E3BE85' },
  'ing-oreo-thins': { key: 'oreo', category: 'Toppings', colour: '#33271F' },
  'ing-mini-tangyuan': { key: 'tangyuan', category: 'Toppings', colour: '#FFFFFF' },
  'ing-cacao-nibs': { key: 'dark_chocolate', category: 'Toppings', colour: '#3E261B' },
  'ing-mini-pretzel': { key: 'pretzel', category: 'Toppings', colour: '#B4682B' },
  'ing-graham-cracker': { key: 'digestive', category: 'Toppings', colour: '#C99A62' },
};

const CATEGORY_LABELS: Record<IngredientCategory, string> = {
  f1_product: 'Formula 1 products',
  protein_powder: 'Protein powders',
  fruit: 'Fruits',
  vegetable: 'Vegetables',
  dairy_alternative: 'Dairy and alternatives',
  grain: 'Grains',
  nut_seed: 'Nuts and seeds',
  flavouring_powder: 'Flavouring powders',
  jelly_bottom: 'Jelly and bottom layers',
  spread: 'Spreads',
  topping: 'Toppings',
  other: 'Other ingredients',
};

function inferKeyFromName(nameEn: string): string | null {
  const n = nameEn.toLowerCase();
  if (n.includes('yogurt') || n.includes('yoghurt')) return 'yogurt';
  if (n.includes('orange') || n.includes('citrus')) return 'orange';
  if (n.includes('strawberry')) return 'strawberry';
  if (n.includes('banana')) return 'banana';
  if (n.includes('peach')) return 'peach';
  if (n.includes('blueberry')) return 'blueberry';
  if (n.includes('tangyuan') || n.includes('rice ball')) return 'tangyuan';
  if (n.includes('goji')) return 'goji';
  if (n.includes('corn') && !n.includes('flake')) return 'corn';
  if (n.includes('red bean') || n.includes('adzuki')) return 'red_bean';
  if (n.includes('cendol')) return 'cendol';
  if (n.includes('chia')) return 'chia';
  if (n.includes('basil')) return 'basil_seed';
  if (n.includes('ladyfinger') || n.includes('savoiardi')) return 'ladyfinger';
  if (n.includes('biscoff') && !n.includes('spread')) return 'biscoff';
  if (n.includes('wafer') && !n.includes('oreo') && !n.includes('dark cocoa')) return 'wafer';
  if (n.includes('oreo') || n.includes('dark cocoa cookie')) return 'oreo';
  if (n.includes('digestive') || n.includes('graham')) return 'digestive';
  if (n.includes('pretzel')) return 'pretzel';
  if (n.includes('jelly') || n.includes('konjac') || n.includes('nata') || n.includes('agar')) {
    return 'agar';
  }
  return null;
}

export function layersFromRecipeIngredients(
  items: Array<Pick<RecipeIngredient, 'ingredient_id' | 'component_type' | 'quantity'>>,
  ingredientsMap: Map<string, Ingredient>
): GlassLayer[] {
  const out: GlassLayer[] = [];
  for (const item of items) {
    if (item.quantity <= 0) continue;
    if (
      item.component_type !== 'bottom_layer' &&
      item.component_type !== 'glass_decoration' &&
      item.component_type !== 'topping'
    ) {
      continue;
    }
    const ing = ingredientsMap.get(item.ingredient_id);
    if (!ing) continue;
    const mapped = SEED_VISUAL_MAP[ing.id];
    out.push({
      component_type: item.component_type,
      colour: mapped?.colour ?? normalizeHex(ing.accent_color, '#D9BE94'),
      category: mapped?.category ?? CATEGORY_LABELS[ing.category] ?? 'Other ingredients',
      key: mapped?.key ?? inferKeyFromName(ing.name_en),
      name: ing.name_en,
    });
  }
  return out;
}

export function layersFromJournalIngredients(
  items: JournalIngredient[]
): GlassLayer[] {
  const out: GlassLayer[] = [];
  for (const item of items) {
    if (item.actual_quantity <= 0) continue;
    const snap = item.ingredient_snapshot;
    if (
      snap.component_type !== 'bottom_layer' &&
      snap.component_type !== 'glass_decoration' &&
      snap.component_type !== 'topping'
    ) {
      continue;
    }
    const mapped = item.ingredient_id ? SEED_VISUAL_MAP[item.ingredient_id] : undefined;
    out.push({
      component_type: snap.component_type,
      colour: mapped?.colour ?? normalizeHex(snap.accent_color, '#D9BE94'),
      category: mapped?.category ?? CATEGORY_LABELS[snap.category] ?? 'Other ingredients',
      key: mapped?.key ?? inferKeyFromName(snap.name_en),
      name: snap.name_en,
    });
  }
  return out;
}

export function layersFromVisualSpec(spec: GlassVisualSpec): GlassLayer[] {
  const layers: GlassLayer[] = [];
  const bottomTex = spec.bottomLayerTexture ?? 'none';
  if (bottomTex !== 'none') {
    const c = normalizeHex(spec.bottomLayerColorHex, '#F3F3EC');
    const keyMap: Record<string, { key: string; category: string }> = {
      jelly: { key: 'coconut_jelly', category: 'Jelly and bottom layers' },
      beans: { key: 'red_bean', category: 'Jelly and bottom layers' },
      chia: { key: 'chia', category: 'Nuts and seeds' },
      fruit_cubes: { key: 'agar', category: 'Jelly and bottom layers' },
      pudding: { key: 'yogurt', category: 'Dairy and alternatives' },
      oats: { key: 'oats', category: 'Grains' },
    };
    const m = keyMap[bottomTex] ?? { key: 'oats', category: 'Grains' };
    layers.push({
      component_type: 'bottom_layer',
      colour: c,
      category: m.category,
      key: m.key,
      name: bottomTex,
    });
  }

  const swirlStyle = spec.swirlStyle ?? 'none';
  if (swirlStyle === 'fruit_slice') {
    layers.push({
      component_type: 'glass_decoration',
      colour: '#FFFDF8',
      category: 'Dairy and alternatives',
      key: 'yogurt',
      name: 'Yogurt swirl',
    });
    layers.push({
      component_type: 'glass_decoration',
      colour: normalizeHex(spec.sliceColorHex, '#F29B30'),
      category: 'Fruits',
      key: 'orange',
      name: 'Orange slice',
    });
  } else if (swirlStyle !== 'none') {
    layers.push({
      component_type: 'glass_decoration',
      colour: normalizeHex(spec.swirlColorHex, '#FFFDF8'),
      category: 'Dairy and alternatives',
      key: 'yogurt',
      name: swirlStyle,
    });
  }

  const TOKEN_MAP: Record<string, { key: string; category: string; colour: string }> = {
    biscoff: { key: 'biscoff', category: 'Toppings', colour: '#B5682F' },
    banana: { key: 'banana', category: 'Fruits', colour: '#F2DE9B' },
    mango: { key: 'mango', category: 'Fruits', colour: '#F4B942' },
    tangyuan: { key: 'tangyuan', category: 'Toppings', colour: '#FFFFFF' },
    corn: { key: 'corn', category: 'Vegetables', colour: '#F6CB3C' },
    cocoa_dust: { key: 'cocoa', category: 'Flavouring powders', colour: '#6B4430' },
    ladyfinger: { key: 'ladyfinger', category: 'Toppings', colour: '#E3BE85' },
    berries: { key: 'strawberry', category: 'Fruits', colour: '#DE6B7F' },
    nuts: { key: 'almond', category: 'Nuts and seeds', colour: '#C08B5C' },
    cornflakes: { key: 'cornflakes', category: 'Grains', colour: '#EDB53D' },
    cendol: { key: 'cendol', category: 'Jelly and bottom layers', colour: '#7FB55B' },
    pretzel: { key: 'pretzel', category: 'Toppings', colour: '#B4682B' },
    dragonfruit: { key: 'dragonfruit', category: 'Fruits', colour: '#C2186B' },
    oreo: { key: 'oreo', category: 'Toppings', colour: '#33271F' },
    sesame: { key: 'black_sesame', category: 'Flavouring powders', colour: '#4A4644' },
    mint: { key: 'pandan', category: 'Nuts and seeds', colour: '#7FB55B' },
    cinnamon_stick: { key: 'wafer', category: 'Toppings', colour: '#8C4F2B' },
    apple: { key: 'apple', category: 'Fruits', colour: '#D9A35B' },
    wafer: { key: 'wafer', category: 'Toppings', colour: '#B98552' },
  };

  for (const tok of spec.toppingTokens ?? []) {
    const m = TOKEN_MAP[tok];
    if (m) {
      layers.push({
        component_type: 'topping',
        colour: m.colour,
        category: m.category,
        key: m.key,
        name: tok,
      });
    }
  }

  return layers;
}

/* ==================== SVG LAYER PRIMITIVES ==================== */

function Bottom({ l, y0, y1 }: { l: GlassLayer; y0: number; y1: number }) {
  const h = y1 - y0;
  const dots = [...Array(26)].map((_, i) => ({
    x: 100 + (rnd(i + y0) - 0.5) * 2 * half(y0),
    y: y0 + rnd(i * 3 + 7) * h,
    r: rnd(i + 40),
  }));
  const seeds = ['chia', 'basil_seed'].includes(l.key ?? '');
  const beans = ['red_bean', 'blueberry', 'cendol'].includes(l.key ?? '');
  const cubes =
    !seeds &&
    !beans &&
    (l.category.startsWith('Jelly') || l.key === 'agar' || l.key === 'coffee');

  return (
    <g>
      <path
        d={`M50 ${y0} q12 -5 25 0 t25 0 t25 0 t25 0 V${y1 + 2} H50Z`}
        fill={l.colour}
      />
      {seeds &&
        dots.map((d, i) => (
          <ellipse
            key={i}
            cx={d.x}
            cy={d.y}
            rx="1.7"
            ry="1.2"
            fill={shade(l.colour, 0.45)}
          />
        ))}
      {beans &&
        dots.map((d, i) =>
          l.key === 'cendol' ? (
            <path
              key={i}
              d={`M${d.x} ${d.y}q4 -3 8 1`}
              stroke={shade(l.colour, i % 2 ? 0.25 : -0.12)}
              strokeWidth="2.6"
              strokeLinecap="round"
              fill="none"
            />
          ) : (
            <ellipse
              key={i}
              cx={d.x}
              cy={d.y}
              rx="4.2"
              ry="3"
              transform={`rotate(${d.r * 90} ${d.x} ${d.y})`}
              fill={shade(l.colour, d.r * 0.4 - 0.15)}
            />
          )
        )}
      {cubes &&
        dots.slice(0, 15).map((d, i) => (
          <rect
            key={i}
            x={d.x - 5}
            y={d.y - 5}
            width="10"
            height="9"
            rx="2"
            transform={`rotate(${d.r * 60} ${d.x} ${d.y})`}
            fill={shade(l.colour, d.r * 0.5 - 0.1)}
            stroke="#fff"
            strokeOpacity=".3"
            strokeWidth=".6"
          />
        ))}
    </g>
  );
}

function Swirl({ l, i }: { l: GlassLayer; i: number }) {
  if (l.key === 'orange') {
    return (
      <g transform="translate(88 156)">
        <circle r="21" fill="#F2A33A" />
        <circle r="18.6" fill="#FBE0A6" />
        <circle r="17.4" fill="#F6AE3E" />
        {[...Array(10)].map((_, k) => (
          <path
            key={k}
            d="M0 0V-17"
            stroke="#FCE7BD"
            strokeWidth="1.1"
            transform={`rotate(${k * 36})`}
          />
        ))}
        <circle r="2.4" fill="#FCE7BD" />
      </g>
    );
  }
  const y = 118 + i * 34;
  const c = l.colour;
  return (
    <g fill={c} opacity=".93">
      <path
        d={`M50 ${y} C70 ${y - 17} 84 ${y + 15} 104 ${y - 1} S138 ${y - 15} 152 ${y - 5} V${y + 5} C134 ${y - 3} 124 ${y + 17} 104 ${y + 12} S70 ${y + 5} 50 ${y + 15}Z`}
      />
      <path
        d={`M50 ${y + 29} C76 ${y + 19} 86 ${y + 43} 108 ${y + 30} S136 ${y + 19} 152 ${y + 27} C134 ${y + 27} 126 ${y + 43} 106 ${y + 41} S74 ${y + 31} 50 ${y + 37}Z`}
        opacity=".8"
      />
      <path
        d={`M96 ${y + 12} C104 ${y + 34} 92 ${y + 48} 99 ${y + 62} C109 ${y + 44} 107 ${y + 28} 108 ${y + 9}Z`}
        opacity=".55"
      />
    </g>
  );
}

const STICK = ['ladyfinger', 'biscoff', 'wafer'];
const BALL = ['tangyuan', 'blueberry', 'goji', 'corn', 'red_bean'];
const DISC = ['banana', 'strawberry', 'peach'];
const CREAM = ['yogurt'];

function Topping({ l, i, n }: { l: GlassLayer; i: number; n: number }) {
  const x = n === 1 ? 100 : 100 + ((i / (n - 1)) * 2 - 1) * 22;
  const k = l.key ?? '';
  const c = l.colour;
  const S = { stroke: shade(c, -0.22), strokeWidth: 0.8 };

  if (STICK.includes(k)) {
    return (
      <g transform={`translate(${x + 6} ${TOP - 4}) rotate(24)`}>
        <rect
          x="-8"
          y="-46"
          width="16"
          height="54"
          rx={k === 'ladyfinger' ? 8 : 3}
          fill={c}
          {...S}
        />
        {[...Array(5)].map((_, j) => (
          <path
            key={j}
            d={`M-5 ${-39 + j * 8}H5`}
            stroke={shade(c, -0.14)}
            strokeWidth="1.4"
          />
        ))}
      </g>
    );
  }
  if (k === 'oreo' || k === 'digestive') {
    return (
      <g transform={`translate(${x} ${TOP - 9}) rotate(-14)`}>
        <circle r="14" fill={c} {...S} />
        {k === 'oreo' ? (
          <path d="M-13.6 2.5H13.6" stroke="#F8F2E8" strokeWidth="4" />
        ) : (
          [...Array(6)].map((_, j) => (
            <circle
              key={j}
              cx={Math.cos(j) * 8}
              cy={Math.sin(j) * 8}
              r="1"
              fill={shade(c, -0.2)}
            />
          ))
        )}
      </g>
    );
  }
  if (k === 'pretzel') {
    return (
      <path
        transform={`translate(${x + 5} ${TOP - 16})`}
        d="M-10 9C-22 -10 -2 -14 0 -2C2 -14 22 -10 10 9M-10 9L6 -1M10 9L-6 -1"
        fill="none"
        stroke={c}
        strokeWidth="4.2"
        strokeLinecap="round"
      />
    );
  }
  if (CREAM.includes(k)) {
    return (
      <g fill={c} stroke={shade(c, -0.08)} strokeWidth=".7">
        <path
          d={`M${x - 24} ${TOP} q0 -11 13 -11 q0 -9 11 -9 q11 0 11 9 q13 0 13 11Z`}
        />
      </g>
    );
  }
  if (l.category === 'Flavouring powders') {
    return (
      <g fill={c}>
        {[...Array(38)].map((_, j) => (
          <circle
            key={j}
            cx={62 + rnd(j + 5) * 76}
            cy={TOP - 1 + (rnd(j * 7) - 0.5) * 7}
            r={0.6 + rnd(j) * 0.9}
            opacity=".85"
          />
        ))}
      </g>
    );
  }
  if (BALL.includes(k)) {
    return (
      <g>
        {[...Array(k === 'tangyuan' ? 3 : 8)].map((_, j) => {
          const r = k === 'tangyuan' ? 8 : 4;
          return (
            <circle
              key={j}
              cx={
                x +
                (k === 'tangyuan'
                  ? (j - 1) * 11
                  : (rnd(j + i) - 0.5) * 30)
              }
              cy={
                TOP -
                4 -
                (k === 'tangyuan' ? (j === 1 ? 7 : 1) : rnd(j * 5) * 7)
              }
              r={r}
              fill={shade(c, rnd(j) * 0.12)}
              {...S}
              strokeOpacity=".5"
            />
          );
        })}
      </g>
    );
  }
  if (DISC.includes(k)) {
    return (
      <g>
        {[-9, 8].map((dx, j) => (
          <g
            key={j}
            transform={`translate(${x + dx} ${TOP - 7 - j * 2}) rotate(${
              j * 30 - 12
            })`}
          >
            <ellipse rx="11" ry="9.5" fill={shade(c, 0.1)} {...S} />
            {k === 'banana' &&
              [0, 120, 240].map((a) => (
                <ellipse
                  key={a}
                  cy="-2.6"
                  rx=".9"
                  ry="1.9"
                  fill={shade(c, -0.3)}
                  transform={`rotate(${a})`}
                />
              ))}
            {k === 'strawberry' && (
              <path d="M0 -5L4 3H-4Z" fill="#fff" opacity=".45" />
            )}
          </g>
        ))}
      </g>
    );
  }
  if (l.category === 'Fruits' || l.category === 'Vegetables') {
    return (
      <g>
        {[...Array(6)].map((_, j) => (
          <rect
            key={j}
            x={x - 18 + (j % 3) * 12}
            y={TOP - 9 - Math.floor(j / 3) * 9}
            width="11"
            height="10"
            rx="2.4"
            transform={`rotate(${rnd(j) * 30 - 15} ${
              x - 12 + (j % 3) * 12
            } ${TOP - 5})`}
            fill={shade(c, rnd(j + 2) * 0.24 - 0.06)}
            {...S}
            strokeOpacity=".4"
          />
        ))}
      </g>
    );
  }
  return (
    <g>
      {[...Array(15)].map((_, j) => (
        <path
          key={j}
          d="M-4 0L0 -3.4L4.6 -.6L1 3Z"
          transform={`translate(${
            x + (rnd(j * 3 + i) - 0.5) * 42
          } ${TOP - 1 - rnd(j + 9) * 10}) rotate(${rnd(j) * 180})`}
          fill={shade(c, rnd(j) * 0.36 - 0.14)}
        />
      ))}
    </g>
  );
}

/**
 * An illustration built from the recipe's own layers and colours.
 * Always labelled as an illustration, never as a photo.
 */
export function IllustratedCafeGlass({
  spec,
  layers,
  recipeIngredients,
  ingredientsMap,
  journalIngredients,
  scene = true,
  title = 'Illustrated layered café shake glass',
  className = '',
  showBadge = false,
  badgeText = '',
}: IllustratedCafeGlassProps) {
  const id = useId().replace(/[^\w]/g, '');
  const colour = normalizeHex(spec?.shakeColorHex, '#F4E8D4');

  const resolvedLayers: GlassLayer[] =
    layers ??
    (recipeIngredients && ingredientsMap
      ? layersFromRecipeIngredients(recipeIngredients, ingredientsMap)
      : journalIngredients && journalIngredients.length > 0
      ? layersFromJournalIngredients(journalIngredients)
      : layersFromVisualSpec(spec));

  const by = (c: RecipeComponentType) =>
    resolvedLayers.filter((l) => l.component_type === c);

  const bottom = by('bottom_layer').slice(0, 3);
  const swirl = by('glass_decoration').slice(0, 3);
  const top = by('topping');
  const h = bottom.length ? 19 : 0;

  const order = (l: GlassLayer) =>
    l.category === 'Flavouring powders'
      ? 0
      : CREAM.includes(l.key ?? '')
      ? 1
      : STICK.includes(l.key ?? '')
      ? 2
      : 3;

  const tops = [...top].sort((a, b) => order(a) - order(b)).slice(0, 5);
  const shape = `M${100 - W0} ${TOP} L${100 - W1} ${BASE - 5} Q${100 - W1} ${BASE} ${
    100 - W1 + 5
  } ${BASE} H${100 + W1 - 5} Q${100 + W1} ${BASE} ${100 + W1} ${BASE - 5} L${
    100 + W0
  } ${TOP}Z`;

  return (
    <div
      className={`relative w-full aspect-[4/5] overflow-hidden select-none bg-[#FBF6EE] ${className}`}
    >
      <svg
        viewBox={scene ? '0 0 240 300' : '50 14 100 280'}
        role="img"
        aria-label={title}
        className="w-full h-full block"
        preserveAspectRatio="xMidYMid slice"
      >
        <defs>
          <clipPath id={`c${id}`}>
            <path d={shape} />
          </clipPath>
          <linearGradient id={`s${id}`} x1="0" x2="1">
            <stop offset="0" stopColor={shade(colour, -0.16)} />
            <stop offset=".22" stopColor={colour} />
            <stop offset=".62" stopColor={shade(colour, 0.12)} />
            <stop offset="1" stopColor={shade(colour, -0.12)} />
          </linearGradient>
          <linearGradient id={`g${id}`} x1="0" x2="1">
            <stop offset="0" stopColor="#fff" stopOpacity=".55" />
            <stop offset=".12" stopColor="#fff" stopOpacity=".08" />
            <stop offset=".85" stopColor="#fff" stopOpacity="0" />
            <stop offset="1" stopColor="#fff" stopOpacity=".4" />
          </linearGradient>
          <linearGradient id={`b${id}`} x1="0" y1="0" x2=".5" y2="1">
            <stop offset="0" stopColor={shade(colour, 0.5)} stopOpacity=".55" />
            <stop offset="1" stopColor={colour} stopOpacity=".55" />
          </linearGradient>
          <filter id={`f${id}`} x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="6" />
          </filter>
        </defs>

        {scene && (
          <>
            <rect width="240" height="300" fill="#FBF6EE" />
            <rect width="240" height="300" fill={`url(#b${id})`} />
            <path
              d="M-20 0H80L-40 210Z M110 0H150L10 250H-40Z"
              fill="#fff"
              opacity=".28"
            />
            <rect y="238" width="240" height="62" fill="#FFFCF7" opacity=".6" />
          </>
        )}

        <g transform={scene ? 'translate(20 4)' : undefined}>
          {scene && (
            <>
              <ellipse
                cx="112"
                cy="281"
                rx="62"
                ry="9"
                fill="#594437"
                opacity=".22"
                filter={`url(#f${id})`}
              />
              <ellipse cx="100" cy="279" rx="49" ry="9.5" fill="#A97C54" />
              <ellipse cx="100" cy="276" rx="49" ry="9.5" fill="#CFA47A" />
              <ellipse
                cx="100"
                cy="276"
                rx="41"
                ry="7.4"
                fill="none"
                stroke="#B98C62"
                strokeWidth=".7"
              />
            </>
          )}

          <ellipse
            cx="100"
            cy="273"
            rx="38"
            ry="7"
            fill="#fff"
            fillOpacity=".62"
            stroke="#9AA3A3"
            strokeOpacity=".5"
            strokeWidth=".9"
          />
          <ellipse
            cx="100"
            cy="271"
            rx="31"
            ry="4.8"
            fill="#E8EDEC"
            fillOpacity=".7"
          />
          <path
            d={`M${100 - W1} ${BASE - 1} C78 257 82 262 79 269 Q100 276 121 269 C118 262 122 257 ${
              100 + W1
            } ${BASE - 1}Z`}
            fill="#F3F6F5"
            fillOpacity=".85"
            stroke="#9AA3A3"
            strokeOpacity=".4"
            strokeWidth=".8"
          />
          <path
            d="M85 252Q90 262 87 268M112 252Q108 261 111 268"
            stroke="#B4BEBD"
            strokeWidth="1.4"
            fill="none"
            opacity=".8"
          />

          <g clipPath={`url(#c${id})`}>
            <rect x="50" y={TOP} width="100" height="180" fill={`url(#s${id})`} />
            {[...Array(24)].map((_, i) => (
              <circle
                key={i}
                cx={56 + rnd(i) * 88}
                cy={86 + rnd(i * 9 + 3) * 140}
                r={0.4 + rnd(i + 3) * 0.6}
                fill={shade(colour, -0.3)}
                opacity=".4"
              />
            ))}
            {swirl.map((l, i) => (
              <Swirl key={i} l={l} i={i} />
            ))}
            {bottom.map((l, i) => (
              <Bottom
                key={i}
                l={l}
                y0={
                  BASE -
                  h * (bottom.length - i) -
                  (bottom.length === 1 ? 14 : 3)
                }
                y1={BASE - h * (bottom.length - 1 - i)}
              />
            ))}
          </g>

          <ellipse cx="100" cy={TOP} rx={W0} ry="5.6" fill={shade(colour, 0.14)} />
          {tops.map((l, i) => (
            <Topping key={i} l={l} i={i} n={tops.length} />
          ))}
          <path
            d={shape}
            fill={`url(#g${id})`}
            stroke="#8E9896"
            strokeOpacity=".45"
            strokeWidth="1.1"
          />
          <path
            d={`M${100 - W0} ${TOP} A${W0} 5.6 0 0 0 ${100 + W0} ${TOP}`}
            fill="none"
            stroke="#fff"
            strokeOpacity=".85"
            strokeWidth="1.5"
          />
          <path
            d="M64 90L78 228"
            stroke="#fff"
            strokeWidth="3.4"
            strokeLinecap="round"
            opacity=".45"
          />
          <path
            d="M136 96L129 150"
            stroke="#fff"
            strokeWidth="1.8"
            strokeLinecap="round"
            opacity=".5"
          />
        </g>
      </svg>

      {showBadge && badgeText && (
        <span className="absolute bottom-2.5 left-2.5 rounded-full bg-[#fffaf3]/90 px-2.5 py-0.5 text-[12px] text-[#594437]">
          {badgeText}
        </span>
      )}
    </div>
  );
}
