'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Calendar as CalendarIcon,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Edit3,
  GitBranch,
  List,
  Plus,
  Search,
  Sparkles,
  Star,
  Table as TableIcon,
  Trash2,
} from 'lucide-react';
import { useShakeLab } from '@/context/ShakeLabContext';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { IllustratedCafeGlass } from '@/components/visuals/IllustratedCafeGlass';
import { tText } from '@/lib/i18n';
import { formatCurrency, formatQuantity } from '@/lib/math';
import { buildJournalCsvExport, triggerFileDownload } from '@/lib/portability';
import {
  formatDateDisplay,
  formatDateTimeDisplay,
  getLocalDateString,
} from '@/lib/timezone';
import { JournalEntry } from '@/lib/types';

type JournalViewMode = 'timeline' | 'calendar' | 'weekly' | 'monthly' | 'table';

function getMondayOfDate(dateStr: string): string {
  const d = new Date(`${dateStr}T00:00:00Z`);
  const day = d.getUTCDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setUTCDate(d.getUTCDate() + diff);
  return d.toISOString().slice(0, 10);
}

function addDays(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export default function BreakfastJournalPage() {
  const {
    state,
    openLogModal,
    markJournalEntryConsumed,
    deleteJournalEntry,
    saveModificationAsVariation,
  } = useShakeLab();

  const lang = state.profile.language || 'en';
  const tz = state.profile.timezone || 'Asia/Kuala_Lumpur';
  const todayStr = getLocalDateString(new Date(), tz);

  const [viewMode, setViewMode] = useState<JournalViewMode>('timeline');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'made_only' | 'consumed'>('all');
  const [calendarMonth, setCalendarMonth] = useState(() => todayStr.slice(0, 7)); // YYYY-MM
  const [selectedCalendarDate, setSelectedCalendarDate] = useState<string | null>(null);
  const [weekMonday, setWeekMonday] = useState(() => getMondayOfDate(todayStr));

  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [variationModalEntry, setVariationModalEntry] = useState<JournalEntry | null>(
    null
  );
  const [variationNameEn, setVariationNameEn] = useState('');
  const [variationNameZh, setVariationNameZh] = useState('');

  // Enrich journal entries with local date string & snapshot ingredients
  const sortedEntries = useMemo(() => {
    return [...state.journal_entries]
      .sort((a, b) =>
        (b.prepared_at ?? b.consumed_at ?? b.created_at).localeCompare(
          a.prepared_at ?? a.consumed_at ?? a.created_at
        )
      )
      .map((entry) => {
        const primaryTs = entry.prepared_at ?? entry.consumed_at ?? entry.created_at;
        const localDate = getLocalDateString(new Date(primaryTs), tz);
        const jIngs = state.journal_ingredients.filter(
          (ji) => ji.journal_entry_id === entry.id
        );
        return {
          entry,
          localDate,
          jIngs,
        };
      });
  }, [state.journal_entries, state.journal_ingredients, tz]);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sortedEntries.filter(({ entry, jIngs }) => {
      if (statusFilter === 'made_only' && (!entry.prepared_at || entry.consumed_at)) {
        return false;
      }
      if (statusFilter === 'consumed' && !entry.consumed_at) {
        return false;
      }
      if (!q) return true;
      const hay = [
        entry.recipe_snapshot.name_en,
        entry.recipe_snapshot.name_zh,
        entry.notes,
        entry.modifications_notes,
        entry.feedback_tags.join(' '),
        entry.recipe_snapshot.f1_summary.map((f) => f.name_en).join(' '),
        jIngs.map((j) => j.ingredient_snapshot.name_en).join(' '),
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [sortedEntries, searchQuery, statusFilter]);

  // Calendar grid generation
  const calendarDays = useMemo(() => {
    const [yStr, mStr] = calendarMonth.split('-');
    const year = Number(yStr);
    const month = Number(mStr) - 1;
    const firstDay = new Date(Date.UTC(year, month, 1));
    const startWeekday = (firstDay.getUTCDay() + 6) % 7; // Monday = 0
    const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();

    const cells: Array<{ dateStr: string | null; dayNum: number | null }> = [];
    for (let i = 0; i < startWeekday; i++) {
      cells.push({ dateStr: null, dayNum: null });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${yStr}-${mStr}-${String(d).padStart(2, '0')}`;
      cells.push({ dateStr, dayNum: d });
    }
    return cells;
  }, [calendarMonth]);

  const entriesByDate = useMemo(() => {
    const map = new Map<string, typeof filteredEntries>();
    for (const item of filteredEntries) {
      const list = map.get(item.localDate) ?? [];
      list.push(item);
      map.set(item.localDate, list);
    }
    return map;
  }, [filteredEntries]);

  const monthlyGroups = useMemo(() => {
    const map = new Map<string, typeof filteredEntries>();
    for (const item of filteredEntries) {
      const ym = item.localDate.slice(0, 7);
      const list = map.get(ym) ?? [];
      list.push(item);
      map.set(ym, list);
    }
    return Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [filteredEntries]);

  const shiftMonth = (delta: number) => {
    const [y, m] = calendarMonth.split('-').map(Number);
    const next = new Date(Date.UTC(y, m - 1 + delta, 1));
    setCalendarMonth(next.toISOString().slice(0, 7));
    setSelectedCalendarDate(null);
  };

  const renderEntryCard = (item: (typeof filteredEntries)[number]) => {
    const { entry, jIngs } = item;
    const f1List = entry.recipe_snapshot.f1_summary ?? [];

    return (
      <article
        key={entry.id}
        className="rounded-3xl bg-white border border-cafe-border p-5 shadow-cafe space-y-4"
      >
        <div className="flex flex-col sm:flex-row gap-4">
          {/* Left Thumbnail: Actual Photo or Snapshot Glass Preview */}
          <div className="w-24 sm:w-28 aspect-[4/5] rounded-2xl overflow-hidden border border-cafe-border shrink-0 bg-[#F6F1E9]">
            {entry.photo_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={entry.photo_url}
                alt={entry.recipe_snapshot.name_en}
                className="w-full h-full object-cover"
              />
            ) : (
              <IllustratedCafeGlass
                spec={
                  entry.recipe_snapshot.visual_spec ?? { shakeColorHex: '#F4E8D4' }
                }
                journalIngredients={jIngs}
                title={`Illustration of ${entry.recipe_snapshot.name_en}`}
                showBadge={false}
              />
            )}
          </div>

          {/* Entry Details */}
          <div className="flex-1 min-w-0 space-y-2.5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  {entry.recipe_id &&
                  state.recipes.some((r) => r.id === entry.recipe_id) ? (
                    <Link
                      href={`/recipes/${entry.recipe_id}`}
                      className="font-serif text-2xl font-bold text-cafe-text hover:text-cafe-coffee"
                    >
                      {entry.recipe_snapshot.name_en}
                    </Link>
                  ) : (
                    <span className="font-serif text-2xl font-bold text-cafe-text">
                      {entry.recipe_snapshot.name_en}
                    </span>
                  )}
                  {entry.recipe_snapshot.name_zh && (
                    <span className="text-sm font-medium text-cafe-latte">
                      {entry.recipe_snapshot.name_zh}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs text-cafe-muted mt-0.5">
                  {entry.prepared_at && (
                    <span>
                      Made: {formatDateTimeDisplay(entry.prepared_at, lang, tz)}
                    </span>
                  )}
                  {entry.consumed_at && (
                    <span>
                      · Consumed: {formatDateTimeDisplay(entry.consumed_at, lang, tz)}
                    </span>
                  )}
                  <span>· {formatQuantity(entry.servings)} serving(s)</span>
                  {entry.actual_cost !== null && (
                    <span className="font-semibold text-cafe-coffee">
                      · {formatCurrency(entry.actual_cost)}
                    </span>
                  )}
                </div>
              </div>

              {/* Status & Rating Badges */}
              <div className="flex items-center gap-2">
                {entry.overall_rating && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-cafe-vanilla/80 px-2.5 py-1 text-xs font-bold text-cafe-coffee">
                    <Star className="w-3.5 h-3.5 fill-[#E5A93B] text-[#E5A93B]" />
                    {entry.overall_rating}.0
                  </span>
                )}

                {entry.prepared_at && !entry.consumed_at ? (
                  <button
                    type="button"
                    onClick={() => markJournalEntryConsumed(entry.id)}
                    className="inline-flex items-center gap-1 rounded-full bg-cafe-matcha/50 hover:bg-cafe-matcha/80 border border-cafe-matcha px-3 py-1 text-xs font-semibold text-[#2E3C22] transition-colors"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Mark Consumed</span>
                  </button>
                ) : (
                  <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-[11px] font-semibold text-emerald-800">
                    {entry.prepared_at && entry.consumed_at
                      ? 'Made & Consumed'
                      : 'Consumed'}
                  </span>
                )}
              </div>
            </div>

            {/* Snapshot Formula 1 Blend Pills */}
            {f1List.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-cafe-muted mr-1">
                  Snapshot F1:
                </span>
                {f1List.map((f, idx) => (
                  <span
                    key={idx}
                    className="inline-flex items-center gap-1.5 rounded-full bg-cafe-bg border border-cafe-border px-2.5 py-0.5 text-xs font-medium text-cafe-text"
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full border border-black/10"
                      style={{ backgroundColor: f.accent_color || '#F4E8D4' }}
                    />
                    {formatQuantity(f.quantity)} {f.unit} {f.name_en}
                  </span>
                ))}
                {entry.inventory_deducted && (
                  <span className="text-[11px] text-cafe-muted ml-1">
                    · Pantry deducted
                  </span>
                )}
              </div>
            )}

            {/* Multi-axis ratings & Feedback tags */}
            {(entry.feedback_tags.length > 0 ||
              entry.taste_rating ||
              entry.sweetness_rating ||
              entry.creaminess_rating ||
              entry.texture_rating) && (
              <div className="flex flex-wrap items-center gap-1.5">
                {entry.feedback_tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full bg-cafe-vanilla/60 px-2.5 py-0.5 text-[11px] font-medium text-cafe-coffee"
                  >
                    {tag}
                  </span>
                ))}
                {[
                  ['Taste', entry.taste_rating],
                  ['Sweet', entry.sweetness_rating],
                  ['Creamy', entry.creaminess_rating],
                  ['Texture', entry.texture_rating],
                  ['Look', entry.appearance_rating],
                  ['Satisfy', entry.satisfaction_rating],
                ]
                  .filter(([, v]) => v !== null && v !== undefined)
                  .map(([lbl, v]) => (
                    <span
                      key={lbl as string}
                      className="text-[11px] text-cafe-muted bg-cafe-bg px-2 py-0.5 rounded-lg border border-cafe-border/60"
                    >
                      {lbl}: {v}/5
                    </span>
                  ))}
              </div>
            )}

            {entry.modifications_notes && (
              <div className="rounded-xl bg-cafe-vanilla/35 border border-cafe-border/70 px-3 py-2 text-xs text-cafe-coffee">
                <strong>Modifications:</strong> {entry.modifications_notes}
              </div>
            )}

            {entry.notes && (
              <p className="text-xs text-cafe-text leading-relaxed">{entry.notes}</p>
            )}

            {/* Snapshot non-F1 ingredients summary */}
            {jIngs.length > 0 && (
              <details className="text-xs text-cafe-muted">
                <summary className="cursor-pointer hover:text-cafe-coffee font-medium">
                  View historical ingredient snapshot ({jIngs.length} items)
                </summary>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {jIngs.map((ji) => (
                    <span
                      key={ji.id}
                      className="rounded-lg bg-cafe-bg border border-cafe-border px-2 py-0.5 text-[11px]"
                    >
                      {ji.ingredient_snapshot.name_en}: {formatQuantity(ji.actual_quantity)}{' '}
                      {ji.unit}
                    </span>
                  ))}
                </div>
              </details>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="pt-3 border-t border-cafe-border/60 flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => {
              setVariationModalEntry(entry);
              setVariationNameEn(`${entry.recipe_snapshot.name_en} (My Variation)`);
              setVariationNameZh(
                entry.recipe_snapshot.name_zh
                  ? `${entry.recipe_snapshot.name_zh} (改良版)`
                  : ''
              );
            }}
            className="inline-flex items-center gap-1 rounded-xl border border-cafe-border bg-cafe-bg px-3 py-1.5 text-xs font-medium text-cafe-coffee hover:bg-cafe-vanilla/60"
          >
            <GitBranch className="w-3.5 h-3.5" />
            <span>Save as Recipe Variation</span>
          </button>

          <button
            type="button"
            onClick={() => openLogModal({ editingEntryId: entry.id })}
            className="inline-flex items-center gap-1 rounded-xl border border-cafe-border bg-white px-3 py-1.5 text-xs font-medium text-cafe-text hover:bg-cafe-bg"
          >
            <Edit3 className="w-3.5 h-3.5" />
            <span>Edit</span>
          </button>

          <button
            type="button"
            onClick={() => setDeleteTargetId(entry.id)}
            className="inline-flex items-center gap-1 rounded-xl border border-cafe-border bg-white px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Delete</span>
          </button>
        </div>
      </article>
    );
  };

  return (
    <div className="space-y-6 animate-cafe-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-cafe-text">
            {tText(lang, 'Breakfast Journal', '早餐奶昔手帐')}
          </h1>
          <p className="text-sm text-cafe-muted">
            {state.journal_entries.length} recorded shake entries · Immutable historical
            snapshots &amp; reversible pantry sync
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={state.journal_entries.length === 0}
            onClick={() =>
              triggerFileDownload(
                `my-shake-lab-journal-${todayStr}.csv`,
                buildJournalCsvExport(state.journal_entries),
                'text/csv;charset=utf-8'
              )
            }
            className="inline-flex items-center gap-1.5 rounded-2xl border border-cafe-border bg-white px-3.5 py-2.5 text-xs font-semibold text-cafe-text hover:bg-cafe-bg disabled:opacity-40"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>

          <button
            type="button"
            onClick={() => openLogModal()}
            className="inline-flex items-center gap-2 rounded-2xl bg-cafe-coffee text-white px-4 py-2.5 text-sm font-semibold hover:bg-[#46342A] shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>{tText(lang, 'Log a Shake', '记录一杯奶昔')}</span>
          </button>
        </div>
      </div>

      {/* View Switcher & Search Bar */}
      <div className="rounded-3xl bg-white border border-cafe-border p-4 shadow-cafe flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto">
          {(
            [
              ['timeline', 'Timeline', List],
              ['calendar', 'Calendar', CalendarIcon],
              ['weekly', 'Weekly', Clock],
              ['monthly', 'Monthly', Sparkles],
              ['table', 'History Table', TableIcon],
            ] as const
          ).map(([mode, label, Icon]) => (
            <button
              key={mode}
              type="button"
              onClick={() => setViewMode(mode)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl text-xs font-semibold whitespace-nowrap transition-colors ${
                viewMode === mode
                  ? 'bg-cafe-coffee text-white'
                  : 'bg-cafe-bg text-cafe-muted hover:text-cafe-text'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 md:w-64">
            <Search className="w-3.5 h-3.5 text-cafe-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search notes, recipe, tags..."
              className="w-full rounded-xl border border-cafe-border bg-cafe-bg/60 pl-8 pr-3 py-2 text-xs focus:outline-none focus:border-cafe-coffee focus:bg-white"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as 'all' | 'made_only' | 'consumed')
            }
            className="rounded-xl border border-cafe-border bg-white px-2.5 py-2 text-xs font-medium"
          >
            <option value="all">All Statuses</option>
            <option value="consumed">Consumed</option>
            <option value="made_only">Prepared Only (Unconsumed)</option>
          </select>
        </div>
      </div>

      {/* Empty State */}
      {filteredEntries.length === 0 && viewMode !== 'calendar' && viewMode !== 'weekly' ? (
        <div className="rounded-3xl bg-white border border-cafe-border p-12 text-center space-y-3">
          <h3 className="font-serif text-2xl font-bold text-cafe-text">
            No shake entries recorded yet
          </h3>
          <p className="text-sm text-cafe-muted max-w-md mx-auto">
            Log shakes as you prepare or consume them—even backdated entries! Each entry
            saves an immutable snapshot of your exact F1 scoops and tasting feedback.
          </p>
          <button
            type="button"
            onClick={() => openLogModal()}
            className="inline-flex items-center gap-2 rounded-2xl bg-cafe-coffee text-white px-5 py-2.5 text-xs font-semibold"
          >
            <Plus className="w-4 h-4" />
            <span>Log Your First Shake</span>
          </button>
        </div>
      ) : null}

      {/* ==================== 1. TIMELINE VIEW ==================== */}
      {viewMode === 'timeline' && filteredEntries.length > 0 && (
        <div className="space-y-4">{filteredEntries.map(renderEntryCard)}</div>
      )}

      {/* ==================== 2. CALENDAR VIEW ==================== */}
      {viewMode === 'calendar' && (
        <div className="space-y-4">
          <div className="rounded-3xl bg-white border border-cafe-border p-6 shadow-cafe space-y-4">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                className="p-2 rounded-xl border border-cafe-border hover:bg-cafe-bg"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <h2 className="font-serif text-2xl font-bold text-cafe-text">
                {calendarMonth}
              </h2>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                className="p-2 rounded-xl border border-cafe-border hover:bg-cafe-bg"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-7 gap-2 text-center text-xs font-semibold text-cafe-muted">
              {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
                <div key={d}>{d}</div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-2">
              {calendarDays.map((cell, idx) => {
                if (!cell.dateStr) {
                  return <div key={idx} className="h-24 rounded-2xl bg-cafe-bg/30" />;
                }
                const dayEntries = entriesByDate.get(cell.dateStr) ?? [];
                const isToday = cell.dateStr === todayStr;
                const isSelected = selectedCalendarDate === cell.dateStr;

                return (
                  <button
                    key={cell.dateStr}
                    type="button"
                    onClick={() =>
                      setSelectedCalendarDate(isSelected ? null : cell.dateStr)
                    }
                    className={`h-24 rounded-2xl border p-2 text-left flex flex-col justify-between transition-all overflow-hidden ${
                      isSelected
                        ? 'border-cafe-coffee bg-cafe-vanilla/45 ring-1 ring-cafe-coffee'
                        : isToday
                        ? 'border-cafe-latte bg-[#FCF9F5]'
                        : 'border-cafe-border/80 bg-white hover:bg-cafe-bg/50'
                    }`}
                  >
                    <span
                      className={`text-xs font-bold ${
                        isToday ? 'text-cafe-coffee' : 'text-cafe-text'
                      }`}
                    >
                      {cell.dayNum}
                    </span>
                    <div className="space-y-1 overflow-hidden">
                      {dayEntries.slice(0, 2).map((de) => (
                        <div
                          key={de.entry.id}
                          className="truncate rounded-md bg-cafe-coffee/90 text-white px-1.5 py-0.5 text-[10px] font-medium"
                        >
                          {de.entry.recipe_snapshot.name_en}
                        </div>
                      ))}
                      {dayEntries.length > 2 && (
                        <span className="text-[10px] text-cafe-muted">
                          +{dayEntries.length - 2} more
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {selectedCalendarDate && (
            <div className="space-y-3">
              <h3 className="font-serif text-xl font-bold text-cafe-text">
                Entries on {formatDateDisplay(selectedCalendarDate)}
              </h3>
              {(entriesByDate.get(selectedCalendarDate) ?? []).length === 0 ? (
                <p className="text-xs text-cafe-muted">
                  No shakes recorded on this date.
                </p>
              ) : (
                (entriesByDate.get(selectedCalendarDate) ?? []).map(renderEntryCard)
              )}
            </div>
          )}
        </div>
      )}

      {/* ==================== 3. WEEKLY VIEW ==================== */}
      {viewMode === 'weekly' && (
        <div className="rounded-3xl bg-white border border-cafe-border p-6 shadow-cafe space-y-4">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setWeekMonday(addDays(weekMonday, -7))}
              className="p-2 rounded-xl border border-cafe-border hover:bg-cafe-bg"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <h2 className="font-serif text-xl font-bold text-cafe-text">
              Week of {formatDateDisplay(weekMonday)} —{' '}
              {formatDateDisplay(addDays(weekMonday, 6))}
            </h2>
            <button
              type="button"
              onClick={() => setWeekMonday(addDays(weekMonday, 7))}
              className="p-2 rounded-xl border border-cafe-border hover:bg-cafe-bg"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-7 gap-3">
            {[0, 1, 2, 3, 4, 5, 6].map((offset) => {
              const dStr = addDays(weekMonday, offset);
              const dayItems = entriesByDate.get(dStr) ?? [];
              return (
                <div
                  key={dStr}
                  className={`rounded-2xl border p-3 space-y-2 min-h-[140px] ${
                    dStr === todayStr
                      ? 'border-cafe-latte bg-[#FCF9F5]'
                      : 'border-cafe-border bg-cafe-bg/40'
                  }`}
                >
                  <div className="text-xs font-bold text-cafe-text border-b border-cafe-border pb-1">
                    {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][offset]} ·{' '}
                    {dStr.slice(8)}
                  </div>
                  {dayItems.length === 0 ? (
                    <p className="text-[11px] text-cafe-muted italic">No log</p>
                  ) : (
                    dayItems.map((di) => (
                      <div
                        key={di.entry.id}
                        onClick={() => openLogModal({ editingEntryId: di.entry.id })}
                        className="cursor-pointer rounded-xl bg-white border border-cafe-border p-2 space-y-1 shadow-2xs hover:border-cafe-coffee"
                      >
                        <span className="block text-xs font-semibold text-cafe-text leading-tight">
                          {di.entry.recipe_snapshot.name_en}
                        </span>
                        {di.entry.overall_rating && (
                          <span className="text-[10px] font-bold text-cafe-coffee">
                            ★ {di.entry.overall_rating}.0
                          </span>
                        )}
                      </div>
                    ))
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================== 4. MONTHLY GROUPED VIEW ==================== */}
      {viewMode === 'monthly' && monthlyGroups.length > 0 && (
        <div className="space-y-6">
          {monthlyGroups.map(([ym, list]) => {
            const madeCnt = list.filter((i) => i.entry.prepared_at).length;
            const consCnt = list.filter((i) => i.entry.consumed_at).length;
            return (
              <div key={ym} className="space-y-3">
                <div className="flex items-center justify-between px-2">
                  <h2 className="font-serif text-2xl font-bold text-cafe-text">{ym}</h2>
                  <span className="text-xs font-semibold text-cafe-coffee bg-cafe-vanilla/70 px-3 py-1 rounded-full">
                    {madeCnt} made · {consCnt} consumed
                  </span>
                </div>
                <div className="space-y-3">{list.map(renderEntryCard)}</div>
              </div>
            );
          })}
        </div>
      )}

      {/* ==================== 5. SEARCHABLE HISTORY TABLE ==================== */}
      {viewMode === 'table' && filteredEntries.length > 0 && (
        <div className="rounded-3xl bg-white border border-cafe-border overflow-hidden shadow-cafe">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#FCF9F5] border-b border-cafe-border text-cafe-muted uppercase tracking-wider text-[11px]">
                  <th className="py-3.5 px-4">Date</th>
                  <th className="py-3.5 px-4">Shake Snapshot</th>
                  <th className="py-3.5 px-4">F1 Combination</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4">Rating</th>
                  <th className="py-3.5 px-4">Cost</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cafe-border/60">
                {filteredEntries.map(({ entry, localDate }) => (
                  <tr key={entry.id} className="hover:bg-cafe-bg/50">
                    <td className="py-3 px-4 whitespace-nowrap font-medium">
                      {localDate}
                    </td>
                    <td className="py-3 px-4">
                      <span className="font-semibold text-cafe-text block">
                        {entry.recipe_snapshot.name_en}
                      </span>
                      <span className="text-cafe-muted">
                        {entry.recipe_snapshot.name_zh}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      {(entry.recipe_snapshot.f1_summary ?? [])
                        .map((f) => `${formatQuantity(f.quantity)} ${f.name_en}`)
                        .join(' + ')}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      {entry.prepared_at && entry.consumed_at
                        ? 'Made & Consumed'
                        : entry.prepared_at
                        ? 'Prepared Only'
                        : 'Consumed'}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      {entry.overall_rating ? `★ ${entry.overall_rating}.0` : '—'}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      {entry.actual_cost !== null
                        ? formatCurrency(entry.actual_cost)
                        : '—'}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-right space-x-2">
                      {entry.prepared_at && !entry.consumed_at && (
                        <button
                          type="button"
                          onClick={() => markJournalEntryConsumed(entry.id)}
                          className="text-emerald-700 font-semibold hover:underline"
                        >
                          Consume
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openLogModal({ editingEntryId: entry.id })}
                        className="text-cafe-coffee font-semibold hover:underline"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTargetId(entry.id)}
                        className="text-red-600 font-semibold hover:underline"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Save Modification as Variation Modal */}
      {variationModalEntry && (
        <div
          className="fixed inset-0 z-[75] flex items-center justify-center bg-black/45 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveModificationAsVariation(
                variationModalEntry.id,
                variationNameEn,
                variationNameZh
              );
              setVariationModalEntry(null);
            }}
            className="w-full max-w-md rounded-3xl bg-white border border-cafe-border shadow-cafe-modal p-6 space-y-4 animate-cafe-in"
          >
            <h3 className="font-serif text-xl font-bold text-cafe-text">
              Save Modification as New Recipe Variation
            </h3>
            <p className="text-xs text-cafe-muted">
              Creates a new recipe in your library using this journal entry&apos;s exact
              logged ingredient quantities and F1 ratios.
            </p>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Variation English Name *
              </label>
              <input
                type="text"
                required
                value={variationNameEn}
                onChange={(e) => setVariationNameEn(e.target.value)}
                className="w-full rounded-xl border border-cafe-border px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Variation Chinese Name
              </label>
              <input
                type="text"
                value={variationNameZh}
                onChange={(e) => setVariationNameZh(e.target.value)}
                className="w-full rounded-xl border border-cafe-border px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setVariationModalEntry(null)}
                className="px-4 py-2 rounded-xl border border-cafe-border text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-cafe-coffee text-white text-xs font-semibold"
              >
                Create Variation
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTargetId)}
        title="Delete Journal Entry?"
        description="Deleting this entry will automatically recalculate your recipe statistics and restore any linked Pantry ingredient deductions."
        confirmLabel="Delete & Restore Stock"
        onConfirm={() => {
          if (deleteTargetId) deleteJournalEntry(deleteTargetId);
          setDeleteTargetId(null);
        }}
        onCancel={() => setDeleteTargetId(null)}
      />
    </div>
  );
}
