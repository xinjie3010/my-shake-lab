'use client';

import React from 'react';
import { Ingredient, IngredientCategory } from '@/lib/types';

// ==================== SVG ILLUSTRATION PRIMITIVES ====================

const place = (coords: Array<[number, number, number?]>, inner: string) =>
  coords
    .map(
      ([x, y, rot = 0]) =>
        `<g transform="translate(${x} ${y}) rotate(${rot})">${inner}</g>`
    )
    .join('');

const jar = (bodyFill: string, badgeInner: string) =>
  `<rect x="13" y="15" width="22" height="25" rx="5" fill="${bodyFill}"/>` +
  `<path d="M13 22q5.5-3 11 0t11 0v-2a5 5 0 0 0-5-5H18a5 5 0 0 0-5 5Z" fill="#fff" opacity=".45"/>` +
  `<rect x="14" y="9" width="20" height="6" rx="2" fill="#E9DCC8"/>` +
  `<path d="M14 12h20" stroke="#CDBBA0" stroke-width="1"/>` +
  `<rect x="16" y="25" width="16" height="11" rx="2.5" fill="#FFFAF1"/>${badgeInner}`;

const canister = (bodyFill: string, lidFill: string, labelInner: string) =>
  `<path d="M12 15h24l-1.5 23a3 3 0 0 1-3 2.8h-15a3 3 0 0 1-3-2.8Z" fill="${bodyFill}"/>` +
  `<path d="M30 15h6l-1.5 23a3 3 0 0 1-3 2.8H29Z" fill="#594437" opacity=".1"/>` +
  `<rect x="10.5" y="8" width="27" height="8" rx="2.5" fill="${lidFill}"/>` +
  `<path d="M14 8v8M18 8v8M22 8v8M26 8v8M30 8v8M34 8v8" stroke="#fff" stroke-width=".8" opacity=".35"/>` +
  `<rect x="15" y="21" width="18" height="14" rx="3" fill="#fff" opacity=".88"/>${labelInner}`;

const bowl = (contents: string, bowlFill = '#FFFAF1') =>
  `${contents}<path d="M8 25h32a16 14 0 0 1-10 13.5h-12A16 14 0 0 1 8 25Z" fill="${bowlFill}" stroke="#D5C3AA" stroke-width="1"/>` +
  `<path d="M8 25h32" stroke="#BFA98B" stroke-width="1.6" stroke-linecap="round"/>`;

const leaf = (d: string, fill = '#7FA05A') => `<path d="${d}" fill="${fill}"/>`;

const coffeeBean =
  '<ellipse rx="5" ry="3.6" fill="#5A3826"/><path d="M-4.2 0q4-2 8.4 0" stroke="#C49A78" stroke-width="1" fill="none"/>';

const almondSeed =
  '<path d="M0-8C5-4 6 3 0 8C-6 3-5-4 0-8Z" fill="#B9794A"/><path d="M0-6V5M-2.4-3Q-3.4 1-1.8 4.5M2.4-3Q3.4 1 1.8 4.5" stroke="#8D5630" stroke-width=".8" fill="none"/>';

const hazelnutSeed =
  '<path d="M0-8C7-6 8 2 5 6Q0 9-5 6C-8 2-7-6 0-8Z" fill="#A4672F"/><path d="M-6.5 3Q0 .5 6.5 3Q6 8 0 8.5Q-6 8-6.5 3Z" fill="#DDB98A"/><path d="M-2-5Q-4.5-2-4 1" stroke="#D49A63" stroke-width="1.3" fill="none" stroke-linecap="round"/>';

const peanutPod =
  '<path d="M-4-10C2-12 6-7 4-2C3 0 4 1 5 3C7 9 1 13-4 10C-9 7-6 2-5 0C-5-2-9-7-4-10Z" fill="#D9AC6C"/><path d="M-4-7l3 3M1-8l-4 5M-3 4l5 4M2 3l-5 5" stroke="#B4813F" stroke-width="1"/>';

const dot = (fill: string, rx = 1.6, ry = 1.1) =>
  `<ellipse rx="${rx}" ry="${ry}" fill="${fill}"/>`;

const flake = (fill: string, stroke: string) =>
  `<path d="M-6 0C-6-5 3-7 6-2C8 3 0 6-3 4C-5 3-6 2-6 0Z" fill="${fill}"/><path d="M-3 0Q1-3 4 0" stroke="${stroke}" stroke-width="1" fill="none"/>`;

const cube3d = (top: string, left: string, right: string) =>
  `<path d="M0-8L8-4L0 0L-8-4Z" fill="${top}"/><path d="M-8-4L0 0V9L-8 5Z" fill="${left}"/><path d="M8-4L0 0V9L8 5Z" fill="${right}"/>`;

const tuber = (skin: string, flesh: string, core: string) =>
  `<path d="M6 28C7 18 20 11 31 14C38 16 38 24 31 28C22 34 6 38 6 28Z" fill="${skin}"/>` +
  `<path d="M12 25l3 1M18 19l3 1M14 31l3 0" stroke="#fff" stroke-width="1.2" opacity=".4" stroke-linecap="round"/>` +
  `<ellipse cx="33" cy="29" rx="9" ry="10" fill="${skin}"/>` +
  `<ellipse cx="33.5" cy="29" rx="7" ry="8" fill="${flesh}"/>` +
  `<path d="M33.5 24v10M29.5 27l8 4M37.5 27l-8 4" stroke="${core}" stroke-width="1" stroke-linecap="round"/>`;

const phyllotaxis = (
  count: number,
  inner: string,
  rx = 13,
  ry = 6,
  cy = 20
) =>
  place(
    Array.from({ length: count }, (_, idx) => {
      const angle = idx * 2.4;
      const rad = Math.sqrt((idx + 0.5) / count);
      return [24 + Math.cos(angle) * rad * rx, cy + Math.sin(angle) * rad * ry, idx * 47];
    }),
    inner
  );

const mound = (fill: string) =>
  `<path d="M10 26C13 14 19 11 24 11S35 14 38 26Z" fill="${fill}"/>` +
  `<path d="M16 20q3-5 7-6" stroke="#fff" stroke-width="1.5" stroke-linecap="round" opacity=".35" fill="none"/>`;

// ==================== BESPOKE INGREDIENT ARTWORK MAP ====================

const ICON_BY_KEY: Record<string, { svg: string; bgHex?: string }> = {
  f1_vanilla: {
    bgHex: '#F4E8D4',
    svg: canister(
      '#EAD6B0',
      '#B7C48F',
      `${place(
        [
          [24, 28, 0],
          [24, 28, 72],
          [24, 28, 144],
          [24, 28, 216],
          [24, 28, 288],
        ],
        '<ellipse cy="-3.4" rx="1.9" ry="3" fill="#F2DFA6" stroke="#D9B968" stroke-width=".5"/>'
      )}<circle cx="24" cy="28" r="1.5" fill="#C9942F"/>`
    ),
  },
  f1_latte: {
    bgHex: '#B99A80',
    svg: canister(
      '#B08D70',
      '#6B4C3A',
      place(
        [
          [21.5, 27, -35],
          [27, 29.5, -35],
        ],
        '<ellipse rx="3.6" ry="2.5" fill="#5A3826"/><path d="M-3 0q3-1.5 6 0" stroke="#C49A78" stroke-width=".8" fill="none"/>'
      )
    ),
  },
  f3: {
    bgHex: '#EDE4D6',
    svg: canister(
      '#EDE4D6',
      '#A9967F',
      '<circle cx="21" cy="28" r="4" fill="#D9C3A2"/><path d="M24.5 27.5H31" stroke="#B59A76" stroke-width="2.2" stroke-linecap="round"/>'
    ),
  },
  water: {
    bgHex: '#CFE6EE',
    svg: '<path d="M24 7C31 17 36 23 36 29a12 12 0 0 1-24 0C12 23 17 17 24 7Z" fill="#9CC7D6"/><path d="M17 29q0 6 6 7.5" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/>',
  },
  ice: {
    bgHex: '#D8EEF4',
    svg: place([[17, 28], [31, 30], [24, 17]], cube3d('#EAF5F8', '#BBDCE6', '#D3EAF0')),
  },
  honey: {
    bgHex: '#F5D68A',
    svg: '<rect x="11" y="17" width="26" height="23" rx="8" fill="#E5A833"/><path d="M11 25q6.5-4 13 0t13 0v-1a7 7 0 0 0-7-7H18a7 7 0 0 0-7 7Z" fill="#F6CD71"/><rect x="14" y="12" width="20" height="5.5" rx="2" fill="#FFF3D9" stroke="#D9BE8C"/><path d="M33 4L25 15" stroke="#A9713C" stroke-width="2.4" stroke-linecap="round"/><path d="M24 27l4 2.3v4.6L24 36.2l-4-2.3v-4.6Z" fill="#FFF3D9"/>',
  },
  salt: {
    bgHex: '#DDE8EA',
    svg: '<path d="M16 18h16l3 19a3 3 0 0 1-3 3.5H16A3 3 0 0 1 13 37Z" fill="#EAF1F2" stroke="#B9C7C9"/><path d="M14.5 27h19L35 37a3 3 0 0 1-3 3.5H16A3 3 0 0 1 13 37Z" fill="#fff"/><path d="M15 18a9 9 0 0 1 18 0Z" fill="#A9B4B5"/><g fill="#5C6769"><circle cx="20" cy="14.5" r="1"/><circle cx="24" cy="12.5" r="1"/><circle cx="28" cy="14.5" r="1"/></g>',
  },
  mango: {
    bgHex: '#F5D68A',
    svg: `<path d="M12 31C8 20 18 10 29 12C39 14 40 25 34 33C27 41 15 40 12 31Z" fill="#F6B63C"/><path d="M29 12C39 14 40 25 34 33C36 24 34 16 27 12Z" fill="#E9705A" opacity=".75"/><path d="M15 26q1-7 7-10" stroke="#FFE3A0" stroke-width="2.4" stroke-linecap="round" fill="none"/><path d="M28 12l1-5" stroke="#7A5534" stroke-width="2" stroke-linecap="round"/>${leaf('M29 9C33 4 39 5 41 8C37 11 32 11 29 9Z')}`,
  },
  strawberry: {
    bgHex: '#E9BCC8',
    svg: `<path d="M24 41C13 35 9 25 13 18C17 14 31 14 35 18C39 25 35 35 24 41Z" fill="#E25C6E"/>${place([[18, 23], [24, 21], [30, 23], [20, 29], [28, 29], [24, 34]], '<ellipse rx=".9" ry="1.5" fill="#FFE2B0"/>')}<path d="M24 17L13 15L19 12L17 7L24 11L31 7L29 12L35 15Z" fill="#7FA05A"/>`,
  },
  blueberry: {
    bgHex: '#D7C8E8',
    svg:
      place(
        [[17, 28], [31, 29], [24, 18]],
        '<circle r="8" fill="#6673AE"/><path d="M-5-3a6 6 0 0 1 4-3" stroke="#AEB8E2" stroke-width="1.6" stroke-linecap="round" fill="none"/><path d="M0-3l1 2 2.2.3L1.6.9 2 3 0 2-2 3-1.6.9-3.2-.7-1-1Z" fill="#3E497C"/>'
      ) + leaf('M32 14C35 9 40 10 41 12C38 16 35 16 32 14Z'),
  },
  banana: {
    bgHex: '#F7E7A9',
    svg: '<path d="M11 13C13 28 23 37 38 35C40 35 41 32 39 31C28 30 20 23 16 11C15 9 11 10 11 13Z" fill="#F6D862"/><path d="M13 13C16 26 25 34 38.5 33" stroke="#D9AE33" stroke-width="1.3" fill="none"/><path d="M11 13l-.5-5 4-1 1.5 4Z" fill="#8A6A35"/><path d="M38 35c2 0 3-3 1-4l1.8-.3 1 3.7Z" fill="#6E522B"/>',
  },
  apple: {
    bgHex: '#F2C5C0',
    svg: `<path d="M24 16C15 10 7 17 9 27C11 37 19 43 24 39C29 43 37 37 39 27C41 17 33 10 24 16Z" fill="#D8524C"/><path d="M13 24q0-6 5-7" stroke="#F7A79C" stroke-width="2.2" stroke-linecap="round" fill="none"/><path d="M24 16q0-5 2-8" stroke="#7A5534" stroke-width="2" stroke-linecap="round" fill="none"/>${leaf('M26 11C29 5 35 6 37 8C34 12 30 13 26 11Z')}`,
  },
  peach: {
    bgHex: '#F7C9B6',
    svg: `<path d="M24 14C13 9 7 19 10 28C13 37 20 40 24 40S35 37 38 28C41 19 35 9 24 14Z" fill="#F8B690"/><path d="M24 14C35 9 41 19 38 28C35 37 28 40 24 40C31 32 31 21 24 14Z" fill="#EE8E7C" opacity=".7"/><path d="M24 14Q19 24 23 34" stroke="#D97766" stroke-width="1.3" fill="none"/>${leaf('M24 13C27 6 35 6 37 9C33 13 28 14 24 13Z')}`,
  },
  pineapple: {
    bgHex: '#F8DE7E',
    svg: '<path d="M24 18L16 12L21 12L18 5L23 9L25 3L27 9L32 5L29 12L34 12Z" fill="#7FA05A"/><ellipse cx="24" cy="30" rx="10.5" ry="13" fill="#F0BC3E"/><path d="M15 24l15 16M14 31l10 11M19 18.5L34 34M33 24L18 40M34 31L24 42M29 18.5L14 34" stroke="#C98A24" stroke-width="1.1"/>',
  },
  avocado: {
    bgHex: '#B9C7A5',
    svg: '<path d="M24 6C31 6 31 15 34 21C40 32 33 42 24 42S8 32 14 21C17 15 17 6 24 6Z" fill="#5F7D3C"/><path d="M24 9C29 9 29 17 31.5 22C36 32 31 39.5 24 39.5S12 32 16.5 22C19 17 19 9 24 9Z" fill="#DCE59E"/><circle cx="24" cy="30" r="6" fill="#8A5A35"/><path d="M20.5 29a4 4 0 0 1 3-3" stroke="#C99468" stroke-width="1.5" stroke-linecap="round" fill="none"/>',
  },
  orange: {
    bgHex: '#F9CF96',
    svg: `<circle cx="24" cy="25" r="16" fill="#F2962E"/><circle cx="24" cy="25" r="13.8" fill="#FDEBC6"/><circle cx="24" cy="25" r="12.5" fill="#F8AD45"/>${place([0, 45, 90, 135].map((a) => [24, 25, a]), '<path d="M0-12.5V12.5" stroke="#FDEBC6" stroke-width="1.7"/>')}<circle cx="24" cy="25" r="1.8" fill="#FDEBC6"/>`,
  },
  dragonfruit: {
    bgHex: '#F1B5CC',
    svg: `<path d="M8 27C8 17 16 10 24 10S40 17 40 27S33 41 24 41S8 37 8 27Z" fill="#E0457F"/><path d="M9 20L4 15L12 15ZM39 20L44 15L36 15ZM18 11L16 4L23 10ZM30 11L33 4L26 10ZM8 31L3 31L9 35ZM40 31L45 31L39 35Z" fill="#8FB25C"/><ellipse cx="24" cy="26" rx="12.5" ry="12" fill="#C2186B"/>${phyllotaxis(17, dot('#3A0B22', 0.9, 0.9), 10, 9.5, 26)}`,
  },
  goji: {
    bgHex: '#F2BEB3',
    svg: `<path d="M9 13Q22 7 39 10" stroke="#8A6A45" stroke-width="1.8" fill="none" stroke-linecap="round"/>${place([[15, 22, 8], [24, 27, -6], [33, 21, -10], [18, 35, 20], [32, 35, -14]], '<ellipse rx="4" ry="6.5" fill="#DD4F2E"/><path d="M-1.5-3v4" stroke="#FFB49B" stroke-width="1.2" stroke-linecap="round"/>')}${leaf('M24 9C27 3 33 4 34 6C31 10 27 10 24 9Z')}`,
  },
  date: {
    bgHex: '#D8BDA8',
    svg: place(
      [[17, 21, -25], [31, 20, 20], [24, 33, 85]],
      '<ellipse rx="6" ry="9.5" fill="#7A4526"/><path d="M-2.5-6Q-4 0-2.5 6M1.5-7Q.5 0 1.5 7" stroke="#A8704A" stroke-width="1.1" fill="none"/><path d="M-2-9h4" stroke="#D9B98C" stroke-width="2" stroke-linecap="round"/>'
    ),
  },
  purple_potato: {
    bgHex: '#D7C8E8',
    svg: tuber('#6F4688', '#A77BC2', '#D3B3E3'),
  },
  sweet_potato: {
    bgHex: '#F3C8A6',
    svg: tuber('#B5573C', '#F09B4B', '#FBC98D'),
  },
  pumpkin: {
    bgHex: '#F5CCA0',
    svg: '<path d="M24 14q-1-5 3-8" stroke="#6F8A45" stroke-width="3.2" stroke-linecap="round" fill="none"/><ellipse cx="14" cy="27" rx="8" ry="11.5" fill="#DD8328"/><ellipse cx="34" cy="27" rx="8" ry="11.5" fill="#DD8328"/><ellipse cx="19" cy="27" rx="7.5" ry="12.5" fill="#EC9A37"/><ellipse cx="29" cy="27" rx="7.5" ry="12.5" fill="#EC9A37"/><ellipse cx="24" cy="27" rx="6" ry="13" fill="#F5B04F"/>',
  },
  corn: {
    bgHex: '#F7E094',
    svg: '<path d="M24 5C31 9 32 21 30 33C28 39 20 39 18 33C16 21 17 9 24 5Z" fill="#F7CB3E"/><path d="M20.5 11v24M24 7v31M27.5 11v24M17.5 14h13M17 19h14M17 24h14M17.5 29h13M19 34h10" stroke="#DDA526" stroke-width="1"/><path d="M24 43C12 41 9 31 11 21C17 25 20 33 24 43ZM24 43C36 41 39 31 37 21C31 25 28 33 24 43Z" fill="#7FA05A"/>',
  },
  soy: {
    bgHex: '#EAE3CE',
    svg:
      '<path d="M14 17L19 8H31L35 17V40H14Z" fill="#F7F1E4" stroke="#D3C5AC"/><path d="M14 17h21M19 8l3 9" stroke="#D3C5AC"/><rect x="19" y="5" width="12" height="4" rx="1" fill="#A9BE82"/><path d="M14 28h21v12H14Z" fill="#CBD8AC"/>' +
      place(
        [[21, 25, -20], [28, 26, 25]],
        '<ellipse rx="3.6" ry="2.8" fill="#E3C588" stroke="#C4A15C" stroke-width=".7"/>'
      ),
  },
  yogurt: {
    bgHex: '#DCE8EE',
    svg: '<path d="M11 19H37L33.5 38a3 3 0 0 1-3 2.5h-13a3 3 0 0 1-3-2.5Z" fill="#F1F4F4" stroke="#C4CDCE"/><path d="M12.2 25.5h23.6l-1.4 7.5H13.6Z" fill="#A9CBDD"/><path d="M11 19C11 14 17 15 18 12C20 7 28 7 29 12C31 15 37 14 37 19Z" fill="#fff" stroke="#D8DCDC"/><path d="M21 14q3-3 6 0" stroke="#D8DCDC" stroke-width="1.2" fill="none" stroke-linecap="round"/>',
  },
  cream_cheese: {
    bgHex: '#F3E9CF',
    svg: '<path d="M6 22L28 14L42 21L20 30Z" fill="#FFFBEF"/><path d="M6 22L20 30V39L6 31Z" fill="#F0E3C3"/><path d="M42 21L20 30V39L42 30Z" fill="#F8EFD6"/><path d="M42 21L31 25.5V34.5L42 30Z" fill="#B9CFDB"/><path d="M31 25.5L17.5 17.8L28 14L42 21Z" fill="#CFE0E8"/>',
  },
  coconut_milk: {
    bgHex: '#E5DDD3',
    svg: '<circle cx="24" cy="25" r="16" fill="#7A5236"/><path d="M10 20l3 1M9.5 28l3-.5M13 35l2-2M35 35l-2-2M38.5 28l-3-.5M38 20l-3 1" stroke="#A67C5A" stroke-width="1.2"/><circle cx="24" cy="25" r="13" fill="#fff"/><circle cx="24" cy="25" r="9.5" fill="#EFF1EC"/><path d="M17.5 26q3-2 6.5 0t6.5 0" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/>',
  },
  oats: {
    bgHex: '#ECDAB8',
    svg: `${leaf('M24 42C23 30 23 20 24 8', '#C39A55')}<path d="M24 42V12" stroke="#B98F4B" stroke-width="1.8" stroke-linecap="round"/>${place([[24, 9, 0], [18, 15, -38], [30, 15, 38], [17, 23, -42], [31, 23, 42], [17, 31, -46], [31, 31, 46]], '<path d="M0-6C3.5-3 3.5 3 0 6C-3.5 3-3.5-3 0-6Z" fill="#E3C184"/><path d="M0-4V4" stroke="#B98F4B" stroke-width=".9"/>')}`,
  },
  brown_rice: {
    bgHex: '#E5D3B8',
    svg: bowl(
      mound('#CBA574') +
        place(
          [[17, 21, 30], [22, 17, -20], [27, 20, 60], [31, 22, 10], [24, 23, -50], [28, 15, 20]],
          dot('#F0DAB4', 2.4, 1)
        )
    ),
  },
  cornflakes: {
    bgHex: '#F6DC97',
    svg: place(
      [[15, 18, 0], [31, 16, 50], [23, 27, -30], [35, 31, 100], [14, 34, 30]],
      flake('#EFB23A', '#C9851F')
    ),
  },
  chia: {
    bgHex: '#D5D0CC',
    svg: bowl(
      `<ellipse cx="24" cy="23" rx="14.5" ry="7" fill="#5F5A57"/>${phyllotaxis(26, dot('#A9A29C'), 13, 5.5, 22)}${phyllotaxis(12, dot('#2F2B29'), 11, 5, 21)}`
    ),
  },
  almond: {
    bgHex: '#E8CFB2',
    svg: place([[17, 20, -30], [31, 19, 25], [24, 33, 80]], almondSeed),
  },
  hazelnut: {
    bgHex: '#DFC3A5',
    svg: place([[16, 20, -15], [32, 21, 18], [24, 34, 0]], hazelnutSeed),
  },
  pistachio: {
    bgHex: '#C9DBA8',
    svg: place(
      [[17, 19, -35], [31, 21, 30], [23, 34, 75]],
      '<path d="M0-9C7-5 7 5 0 9C-7 5-7-5 0-9Z" fill="#E6CFA4"/><path d="M0-8C4-4 4 4 0 8C-3 4-3-4 0-8Z" fill="#8FAE55"/><path d="M0-6Q1.5 0 0 6" stroke="#6B8A3A" stroke-width=".9" fill="none"/>'
    ),
  },
  coconut_flake: {
    bgHex: '#EAE1D2',
    svg: place(
      [[16, 16, 0], [31, 19, 40], [19, 30, -30], [33, 34, 10]],
      '<path d="M-8 2C-5-6 5-6 8 2C4-2-4-2-8 2Z" fill="#FFFDF6" stroke="#DCC39A" stroke-width=".9"/><path d="M-8 2C-5-6 5-6 8 2" stroke="#A9764A" stroke-width="1.5" fill="none" stroke-linecap="round"/>'
    ),
  },
  black_sesame: {
    bgHex: '#CCC8C5',
    svg: bowl(
      mound('#4A4644') +
        phyllotaxis(
          14,
          '<path d="M0-2.2C1.6-.5 1.3 1.5 0 1.8C-1.3 1.5-1.6-.5 0-2.2Z" fill="#8B8580"/>',
          10,
          4.5,
          20
        )
    ),
  },
  matcha: {
    bgHex: '#B9C7A5',
    svg: `${bowl(mound('#8FAE58'), '#EFE7D8')}<path d="M34 5L28 15" stroke="#C99F5F" stroke-width="4" stroke-linecap="round"/><path d="M29 13L23 20M29 14L25.5 21.5M30 14.5L28.5 22" stroke="#DDBB83" stroke-width="1.3" stroke-linecap="round"/>`,
  },
  cocoa: {
    bgHex: '#C9B1A3',
    svg:
      '<path d="M8 28C10 14 25 6 38 9C40 22 29 37 14 38C9 38 7 33 8 28Z" fill="#8A4B2C"/><path d="M11 33C13 21 25 11 37 10M15 36C20 24 29 15 38 12M10 25C15 16 24 10 33 9" stroke="#6A3419" stroke-width="1.3" fill="none"/>' +
      place(
        [[31, 34, -20], [39, 30, 30], [36, 39, 5]],
        '<ellipse rx="4.5" ry="3" fill="#5B3421"/><path d="M-2.5-.8Q0-2 2.5-.8" stroke="#A8745A" stroke-width=".9" fill="none"/>'
      ),
  },
  cinnamon: {
    bgHex: '#DFBE9F',
    svg: `${place([[17, 24, 18], [30, 24, -14]], '<rect x="-4.5" y="-16" width="9" height="32" rx="3" fill="#A9683C"/><path d="M-1.5-15V15M2-15V15" stroke="#7F4724" stroke-width="1"/><ellipse cy="-15.5" rx="4.5" ry="2" fill="#D09A6C"/><path d="M-2-15.5a2 1 0 0 1 4 0" stroke="#7F4724" stroke-width=".9" fill="none"/>')}<path d="M10 27Q24 31 38 25" stroke="#E9D9B8" stroke-width="2.6" fill="none"/>`,
  },
  coffee: {
    bgHex: '#C8B3A2',
    svg: place(
      [[16, 18, -35], [31, 17, 30], [24, 29, -10], [36, 33, -50], [12, 34, 40]],
      `<g transform="scale(1.35)">${coffeeBean}</g>`
    ),
  },
  pandan: {
    bgHex: '#C2D8B2',
    svg: '<path d="M24 42C18 30 14 18 11 7C19 14 24 27 25 42Z" fill="#6F9A4B"/><path d="M24 42C22 28 23 14 26 4C31 16 30 30 26 42Z" fill="#8DB866"/><path d="M25 42C27 30 32 20 39 11C39 23 33 34 27 42Z" fill="#5F8A3E"/><path d="M25 41C24 28 25 17 26.5 9" stroke="#C7DDA6" stroke-width="1" fill="none"/><path d="M20 37h10" stroke="#D9BE84" stroke-width="3" stroke-linecap="round"/>',
  },
  gula_melaka: {
    bgHex: '#D4B69A',
    svg: '<path d="M9 28v7c0 3 5 5 11 5s11-2 11-5v-7Z" fill="#6E3E1D"/><ellipse cx="20" cy="28" rx="11" ry="5" fill="#A0683A"/><path d="M18 15v7c0 3 5 5 11 5s11-2 11-5v-7Z" fill="#7B4A24"/><ellipse cx="29" cy="15" rx="11" ry="5" fill="#B77D48"/><path d="M23 15q3-2.5 7-1" stroke="#DDB07C" stroke-width="1.3" fill="none" stroke-linecap="round"/>',
  },
  red_bean: {
    bgHex: '#DDB5B5',
    svg: place(
      [[15, 19, -20], [28, 15, 25], [35, 27, 70], [22, 29, 10], [31, 38, -15], [12, 35, 40]],
      '<ellipse rx="6.2" ry="4.7" fill="#8E2F33"/><path d="M-1.5-3.2h3" stroke="#F3E2D2" stroke-width="1.5" stroke-linecap="round"/><path d="M-4 0a4 3 0 0 1 1-1.5" stroke="#CF7D78" stroke-width="1.2" stroke-linecap="round" fill="none"/>'
    ),
  },
  coffee_jelly: {
    bgHex: '#C8B8B0',
    svg: place(
      [[16, 30], [32, 31], [24, 18]],
      `${cube3d('#5A4A44', '#241C19', '#352A26')}<path d="M-4-4.5L0-6.5" stroke="#A8968D" stroke-width="1.3" stroke-linecap="round"/>`
    ),
  },
  coconut_jelly: {
    bgHex: '#E0E8E3',
    svg: place(
      [[16, 30], [32, 31], [24, 18]],
      `${cube3d('#FFFFFF', '#DDE5DF', '#EEF3EE')}<path d="M0-8L8-4V5L0 9L-8 5V-4Z" fill="none" stroke="#BCC9C0" stroke-width=".9"/>`
    ),
  },
  cendol: {
    bgHex: '#C5DCAD',
    svg: bowl(
      '<g fill="none" stroke-linecap="round" stroke-width="3.6"><path d="M11 23C13 14 18 16 20 21M17 24C19 12 26 11 28 20M25 24C27 15 33 13 37 23" stroke="#6FA64B"/><path d="M14 20C18 11 23 13 24 22M22 17C27 9 33 14 33 23" stroke="#93C46C"/></g>'
    ),
  },
  peanut_butter: {
    bgHex: '#E6C9A6',
    svg: jar('#C98A45', `<g transform="translate(24 30.5) rotate(60) scale(.44)">${peanutPod}</g>`),
  },
  almond_butter: {
    bgHex: '#E2C5A8',
    svg: jar('#B98352', `<g transform="translate(24 30.5) rotate(70) scale(.6)">${almondSeed}</g>`),
  },
  biscoff_spread: {
    bgHex: '#E8C29C',
    svg: jar(
      '#C77F3A',
      '<rect x="18" y="28" width="12" height="5.5" rx="1.5" fill="#B5682F"/><path d="M20.5 30.7h7" stroke="#E5B27C" stroke-width="1" stroke-linecap="round"/>'
    ),
  },
  ladyfinger: {
    bgHex: '#F0DEC0',
    svg: place(
      [[17, 24, 25], [30, 24, 25]],
      '<rect x="-5" y="-16" width="10" height="32" rx="5" fill="#E9C88F"/><rect x="-5" y="-16" width="10" height="32" rx="5" fill="none" stroke="#C99A58"/><path d="M-2.5-9h5M-2.5-3h5M-2.5 3h5M-2.5 9h5" stroke="#FFF3D9" stroke-width="1.5" stroke-linecap="round"/>'
    ),
  },
  biscoff: {
    bgHex: '#E8C29C',
    svg: '<g transform="rotate(-24 24 24)"><path d="M9 15q1.5-2 3 0t3 0 3 0 3 0 3 0 3 0 3 0 3 0 3 0 3 0V33q-1.5 2-3 0t-3 0-3 0-3 0-3 0-3 0-3 0-3 0-3 0-3 0Z" fill="#B5682F"/><rect x="13" y="19" width="22" height="10" rx="3" fill="#C9803F"/><path d="M17 24h14" stroke="#8E4C1E" stroke-width="1.5" stroke-linecap="round" stroke-dasharray="1 3"/></g>',
  },
  oreo: {
    bgHex: '#CFC9C4',
    svg: '<ellipse cx="24" cy="31" rx="15" ry="8.5" fill="#2A201A"/><path d="M9.5 27.5h29v3a14.5 8 0 0 1-29 0Z" fill="#FBF6EC"/><ellipse cx="24" cy="21" rx="15" ry="9" fill="#3F3028"/><ellipse cx="24" cy="21" rx="11" ry="6.2" fill="none" stroke="#6E5A4E" stroke-width="1.2" stroke-dasharray="1.5 2"/><path d="M19 21h10M24 18.5v5" stroke="#6E5A4E" stroke-width="1.3" stroke-linecap="round"/>',
  },
  digestive: {
    bgHex: '#EAD2B0',
    svg: `<circle cx="24" cy="24" r="16" fill="#CFA06A"/><circle cx="24" cy="24" r="16" fill="none" stroke="#A9783F" stroke-width="1.4"/>${phyllotaxis(16, '<circle r="1" fill="#97662F"/>', 12, 12, 24)}${place([[17, 17, 20], [30, 28, 60], [21, 31, -20]], '<path d="M-2 0h4" stroke="#E9CB9C" stroke-width="1.3" stroke-linecap="round"/>')}`,
  },
  pretzel: {
    bgHex: '#E6C6A5',
    svg:
      '<path d="M15 37C5 27 8 11 17 12C24 13 24 24 24 27M33 37C43 27 40 11 31 12C24 13 24 24 24 27M15 37C18 34 21 30 24 27C27 30 30 34 33 37" fill="none" stroke="#B4682B" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>' +
      place(
        [[11, 22], [16, 13], [32, 13], [37, 22], [19, 33], [29, 33], [24, 22]],
        '<rect x="-1" y="-1" width="2" height="2" rx=".5" fill="#FFF8EA"/>'
      ),
  },
  dark_chocolate: {
    bgHex: '#CBB8AC',
    svg: '<g transform="rotate(-12 24 24)"><rect x="11" y="8" width="26" height="32" rx="2.5" fill="#4A2D20"/><g fill="#64402E"><rect x="13.5" y="10.5" width="9.5" height="8" rx="1.5"/><rect x="25" y="10.5" width="9.5" height="8" rx="1.5"/><rect x="13.5" y="20.5" width="9.5" height="8" rx="1.5"/><rect x="25" y="20.5" width="9.5" height="8" rx="1.5"/></g><path d="M9.5 28.5l4-2 4 2 4-2 4 2 4-2 4 2 5-2V41H9.5Z" fill="#E3D3BC"/></g>',
  },
  tangyuan: {
    bgHex: '#F0CFC9',
    svg: bowl(
      place(
        [[16, 21], [32, 21], [24, 17], [24, 25]],
        '<circle r="6.3" fill="#FFFEFB" stroke="#DDD2C2" stroke-width=".9"/><path d="M-3.5-1.5a4 4 0 0 1 2-2.2" stroke="#EFE7DA" stroke-width="1.4" stroke-linecap="round" fill="none"/>'
      ),
      '#D98A80'
    ),
  },
};

// Direct mapping from our seed ingredient IDs to bespoke artwork keys
const SEED_ID_TO_ICON_KEY: Record<string, string> = {
  'ing-f1-vanilla': 'f1_vanilla',
  'ing-f1-latte': 'f1_latte',
  'ing-f3-protein': 'f3',
  'ing-water': 'water',
  'ing-ice': 'ice',
  'ing-soy-milk': 'soy',
  'ing-greek-yogurt': 'yogurt',
  'ing-coconut-milk': 'coconut_milk',
  'ing-coconut-water': 'coconut_milk',
  'ing-almond-milk': 'almond',
  'ing-oat-milk': 'oats',
  'ing-cream-cheese': 'cream_cheese',
  'ing-mango': 'mango',
  'ing-strawberry': 'strawberry',
  'ing-banana': 'banana',
  'ing-apple': 'apple',
  'ing-peach': 'peach',
  'ing-pineapple': 'pineapple',
  'ing-avocado': 'avocado',
  'ing-blueberry': 'blueberry',
  'ing-dragon-fruit': 'dragonfruit',
  'ing-orange': 'orange',
  'ing-dates': 'date',
  'ing-goji-berries': 'goji',
  'ing-purple-sweet-potato': 'purple_potato',
  'ing-orange-sweet-potato': 'sweet_potato',
  'ing-pumpkin': 'pumpkin',
  'ing-sweet-corn': 'corn',
  'ing-rolled-oats': 'oats',
  'ing-brown-rice': 'brown_rice',
  'ing-cornflakes': 'cornflakes',
  'ing-chia-seeds': 'chia',
  'ing-pistachios': 'pistachio',
  'ing-almonds': 'almond',
  'ing-hazelnuts': 'hazelnut',
  'ing-black-sesame': 'black_sesame',
  'ing-coconut-flakes': 'coconut_flake',
  'ing-matcha': 'matcha',
  'ing-cocoa': 'cocoa',
  'ing-cinnamon': 'cinnamon',
  'ing-espresso-powder': 'coffee',
  'ing-pandan-juice': 'pandan',
  'ing-sea-salt': 'salt',
  'ing-red-beans': 'red_bean',
  'ing-cendol-strands': 'cendol',
  'ing-konjac-jelly': 'coconut_jelly',
  'ing-coffee-jelly': 'coffee_jelly',
  'ing-peanut-butter': 'peanut_butter',
  'ing-almond-butter': 'almond_butter',
  'ing-biscoff-spread': 'biscoff_spread',
  'ing-gula-melaka': 'gula_melaka',
  'ing-raw-honey': 'honey',
  'ing-biscoff-biscuit': 'biscoff',
  'ing-ladyfinger': 'ladyfinger',
  'ing-oreo-thins': 'oreo',
  'ing-mini-tangyuan': 'tangyuan',
  'ing-cacao-nibs': 'dark_chocolate',
  'ing-mini-pretzel': 'pretzel',
  'ing-graham-cracker': 'digestive',
};

const CATEGORY_FALLBACK_SVG: Record<IngredientCategory, string> = {
  f1_product: canister(
    'currentColor',
    '#6B4C3A',
    '<circle cx="24" cy="28" r="4" fill="currentColor"/>'
  ),
  protein_powder: canister(
    'currentColor',
    '#A9967F',
    '<circle cx="21" cy="28" r="4" fill="#D9C3A2"/><path d="M24.5 27.5H31" stroke="#B59A76" stroke-width="2.2" stroke-linecap="round"/>'
  ),
  fruit: `<circle cx="24" cy="27" r="14" fill="currentColor"/><path d="M14 25q1-6 6-8" stroke="#fff" stroke-width="2.2" stroke-linecap="round" fill="none" opacity=".55"/><path d="M24 14q0-4 2-7" stroke="#7A5534" stroke-width="2" stroke-linecap="round" fill="none"/>${leaf('M25 11C28 5 34 6 36 8C33 12 29 13 25 11Z')}`,
  vegetable:
    '<path d="M24 43C17 35 14 25 17 18H31C34 25 31 35 24 43Z" fill="currentColor"/><path d="M19 25h5M25 31h4" stroke="#594437" opacity=".3" stroke-width="1.4" stroke-linecap="round"/><path d="M24 18C22 11 16 10 14 12C16 17 20 18 24 18ZM24 18C26 11 32 10 34 12C32 17 28 18 24 18ZM24 18C21 12 22 6 24 5C26 6 27 12 24 18Z" fill="#7FA05A"/>',
  dairy_alternative:
    '<path d="M19 8h10v7c4 3 5 6 5 9v14a3 3 0 0 1-3 3H17a3 3 0 0 1-3-3V24c0-3 1-6 5-9Z" fill="#FFFDF8" stroke="#CFC4B2"/><path d="M14 27q5-3 10 0t10 0v11a3 3 0 0 1-3 3H17a3 3 0 0 1-3-3Z" fill="currentColor"/><rect x="18" y="5" width="12" height="5" rx="1.5" fill="#A9BECB"/>',
  grain: bowl(mound('currentColor')),
  nut_seed: place(
    [[17, 20, -30], [31, 19, 25], [24, 33, 80]],
    '<path d="M0-8C5-4 6 3 0 8C-6 3-5-4 0-8Z" fill="currentColor"/><path d="M0-5V5" stroke="#594437" opacity=".4" stroke-width="1"/>'
  ),
  flavouring_powder: bowl(mound('currentColor')),
  jelly_bottom: place(
    [[16, 30], [32, 31], [24, 18]],
    '<path d="M0-8L8-4V5L0 9L-8 5V-4Z" fill="currentColor"/><path d="M0-8L8-4L0 0L-8-4Z" fill="#fff" opacity=".35"/><path d="M8-4L0 0V9L8 5Z" fill="#594437" opacity=".16"/>'
  ),
  spread: jar(
    'currentColor',
    '<path d="M19 30.5q2.5-2.5 5 0t5 0" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" fill="none"/>'
  ),
  topping: `<circle cx="24" cy="24" r="15" fill="currentColor"/>${place([[18, 18], [29, 17], [31, 28], [21, 30], [24, 23]], '<circle r="2.1" fill="#594437" opacity=".5"/>')}`,
  other: jar(
    'currentColor',
    '<path d="M19 30.5h10" stroke="#C9B89C" stroke-width="2" stroke-linecap="round"/>'
  ),
};

function resolveIconArtwork(
  ingredient: Pick<
    Ingredient,
    'id' | 'name_en' | 'category' | 'accent_color'
  >
): { svg: string; tintHex: string } {
  const directKey = SEED_ID_TO_ICON_KEY[ingredient.id];
  if (directKey && ICON_BY_KEY[directKey]) {
    const entry = ICON_BY_KEY[directKey];
    return {
      svg: entry.svg,
      tintHex: ingredient.accent_color || entry.bgHex || '#F4E8D4',
    };
  }

  // For custom F1 canisters added by user, render a custom-coloured F1 canister!
  if (ingredient.category === 'f1_product') {
    const col = ingredient.accent_color || '#E9BCC8';
    return {
      tintHex: col,
      svg: canister(
        col,
        '#6B4C3A',
        `<circle cx="24" cy="28" r="4" fill="${col}" stroke="#594437" stroke-opacity=".25" stroke-width=".8"/>`
      ),
    };
  }

  // Smart keyword matching for custom ingredients created by the user
  const lower = ingredient.name_en.toLowerCase();
  const keywordPairs: Array<[string, string]> = [
    ['mango', 'mango'],
    ['strawberr', 'strawberry'],
    ['blueberr', 'blueberry'],
    ['banana', 'banana'],
    ['apple', 'apple'],
    ['peach', 'peach'],
    ['pineapple', 'pineapple'],
    ['avocado', 'avocado'],
    ['orange', 'orange'],
    ['dragon', 'dragonfruit'],
    ['goji', 'goji'],
    ['date', 'date'],
    ['purple', 'purple_potato'],
    ['sweet potato', 'sweet_potato'],
    ['pumpkin', 'pumpkin'],
    ['corn', 'corn'],
    ['soy', 'soy'],
    ['yogurt', 'yogurt'],
    ['cheese', 'cream_cheese'],
    ['coconut', 'coconut_milk'],
    ['oat', 'oats'],
    ['chia', 'chia'],
    ['almond', 'almond'],
    ['hazelnut', 'hazelnut'],
    ['pistachio', 'pistachio'],
    ['sesame', 'black_sesame'],
    ['matcha', 'matcha'],
    ['cocoa', 'cocoa'],
    ['chocolate', 'dark_chocolate'],
    ['cinnamon', 'cinnamon'],
    ['coffee', 'coffee'],
    ['espresso', 'coffee'],
    ['pandan', 'pandan'],
    ['honey', 'honey'],
    ['red bean', 'red_bean'],
    ['cendol', 'cendol'],
    ['jelly', 'coconut_jelly'],
    ['peanut', 'peanut_butter'],
    ['biscoff', 'biscoff'],
    ['oreo', 'oreo'],
    ['tangyuan', 'tangyuan'],
    ['pretzel', 'pretzel'],
  ];

  for (const [kw, key] of keywordPairs) {
    if (lower.includes(kw) && ICON_BY_KEY[key]) {
      return {
        svg: ICON_BY_KEY[key].svg,
        tintHex: ingredient.accent_color || ICON_BY_KEY[key].bgHex || '#F4E8D4',
      };
    }
  }

  return {
    svg: CATEGORY_FALLBACK_SVG[ingredient.category] || CATEGORY_FALLBACK_SVG.other,
    tintHex: ingredient.accent_color || '#D9C3A5',
  };
}

interface IngredientIconProps {
  ingredient: Pick<
    Ingredient,
    'id' | 'name_en' | 'category' | 'accent_color' | 'image_url'
  >;
  className?: string;
}

export function IngredientIcon({
  ingredient,
  className = 'w-11 h-11',
}: IngredientIconProps) {
  if (ingredient.image_url) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={ingredient.image_url}
        alt=""
        className={`shrink-0 rounded-full object-cover ${className}`}
      />
    );
  }

  const { svg, tintHex } = resolveIconArtwork(ingredient);

  return (
    <svg
      viewBox="-3.5 -3.5 55 55"
      aria-hidden="true"
      className={`shrink-0 rounded-full ${className}`}
      style={{
        color: tintHex,
        background: `color-mix(in srgb, ${tintHex} 24%, #fffaf3)`,
      }}
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
