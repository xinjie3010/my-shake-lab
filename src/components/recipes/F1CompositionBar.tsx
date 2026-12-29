'use client';

import React from 'react';
import { decDiv, decSum, formatQuantity } from '@/lib/math';
import { Ingredient, MeasurementUnit } from '@/lib/types';

export interface F1FlavourEntry {
  ingredient_id: string;
  quantity: number;
  unit: MeasurementUnit;
}

interface F1CompositionBarProps {
  entries: F1FlavourEntry[];
  ingredientsMap: Map<string, Ingredient>;
  servingMultiplier?: number;
  compact?: boolean;
  defaultTargetScoops?: number;
  showTargetWarning?: boolean;
}

export function F1CompositionBar({
  entries,
  ingredientsMap,
  servingMultiplier = 1,
  compact = false,
  defaultTargetScoops = 3,
  showTargetWarning = false,
}: F1CompositionBarProps) {
  const activeEntries = entries.filter((e) => e.quantity > 0);
  const totalBaseScoops = decSum(activeEntries.map((e) => e.quantity));
  const scaledTotalScoops = totalBaseScoops * servingMultiplier;

  if (activeEntries.length === 0) {
    return (
      <div className="text-xs text-cafe-muted italic">
        No Formula 1 flavours configured
      </div>
    );
  }

  const segments = activeEntries.map((entry) => {
    const ing = ingredientsMap.get(entry.ingredient_id);
    const shortName =
      ing?.flavour ||
      ing?.name_en.replace(/^Herbalife Formula 1\s*/i, '').trim() ||
      'F1 Flavour';
    const scaledQty = entry.quantity * servingMultiplier;
    const pct = totalBaseScoops > 0 ? decDiv(entry.quantity * 100, totalBaseScoops, 1) : 0;
    const color = ing?.accent_color || '#F4E8D4';
    const grams =
      ing?.grams_per_scoop && entry.unit === 'scoop'
        ? Math.round(scaledQty * ing.grams_per_scoop * 10) / 10
        : null;

    return {
      ...entry,
      shortName,
      nameZh: ing?.name_zh ?? '',
      scaledQty,
      pct,
      color,
      grams,
    };
  });

  if (compact) {
    return (
      <div className="space-y-1.5">
        <div className="flex flex-nowrap items-center gap-1 min-w-0">
          {segments.map((seg) => (
            <span
              key={seg.ingredient_id}
              className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium text-cafe-text border border-cafe-border/80 bg-cafe-bg/80 whitespace-nowrap min-w-0"
            >
              <span
                className="w-2 h-2 rounded-full border border-black/10 shrink-0"
                style={{ backgroundColor: seg.color }}
              />
              <span className="truncate">
                {formatQuantity(seg.scaledQty)} {seg.shortName}
              </span>
            </span>
          ))}
        </div>
        <div className="h-1.5 w-full rounded-full overflow-hidden flex bg-cafe-border/50">
          {segments.map((seg) => (
            <div
              key={seg.ingredient_id}
              style={{
                width: `${seg.pct}%`,
                backgroundColor: seg.color,
              }}
              className="h-full first:rounded-l-full last:rounded-r-full transition-all duration-300 border-r last:border-r-0 border-white/60"
              title={`${seg.shortName}: ${formatQuantity(seg.scaledQty)} ${seg.unit} (${seg.pct}%)`}
            />
          ))}
        </div>
      </div>
    );
  }

  const targetScaled = defaultTargetScoops * servingMultiplier;
  const differsFromBaseline = Math.abs(scaledTotalScoops - targetScaled) > 0.01;

  return (
    <div className="rounded-2xl border border-cafe-border bg-[#FCF9F5] p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-cafe-muted">
          Formula 1 Flavour Composition
        </span>
        <span className="text-xs font-semibold text-cafe-coffee bg-cafe-vanilla/70 px-2.5 py-1 rounded-full">
          Total F1: {formatQuantity(scaledTotalScoops)} scoops
        </span>
      </div>

      {/* Segmented Visual Bar */}
      <div className="h-3.5 w-full rounded-full overflow-hidden flex bg-cafe-border/60 p-0.5 shadow-inner">
        {segments.map((seg) => (
          <div
            key={seg.ingredient_id}
            style={{
              width: `${seg.pct}%`,
              backgroundColor: seg.color,
            }}
            className="h-full first:rounded-l-full last:rounded-r-full transition-all duration-300 border-r last:border-r-0 border-white/80"
          />
        ))}
      </div>

      {/* Detailed Legend */}
      <div className="grid grid-cols-1 gap-2">
        {segments.map((seg) => (
          <div
            key={seg.ingredient_id}
            className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-xl bg-white px-3.5 py-2 border border-cafe-border/70"
          >
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="w-3.5 h-3.5 rounded-full border border-black/15 shrink-0"
                style={{ backgroundColor: seg.color }}
              />
              <span className="text-sm font-medium text-cafe-text">
                {seg.shortName}
              </span>
            </div>
            <div className="text-right shrink-0">
              <span className="text-sm font-semibold text-cafe-coffee">
                {formatQuantity(seg.scaledQty)} {seg.scaledQty === 1 ? 'scoop' : 'scoops'}
              </span>
              <span className="text-xs text-cafe-muted ml-1.5">
                ({seg.pct}%{seg.grams ? ` · ~${seg.grams}g` : ''})
              </span>
            </div>
          </div>
        ))}
      </div>

      {showTargetWarning && differsFromBaseline && (
        <div className="rounded-xl bg-cafe-mango/25 border border-cafe-mango/60 px-3 py-2 text-xs text-cafe-coffee">
          Note: Total Formula 1 is{' '}
          <strong>{formatQuantity(scaledTotalScoops)} scoops</strong> (your configured
          coach baseline is {formatQuantity(targetScaled)} scoops). You can save or log
          any custom ratio—your coach&apos;s baseline is a personal preference, not an
          independently verified medical recommendation.
        </div>
      )}
    </div>
  );
}
