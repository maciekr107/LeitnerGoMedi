// Geometria pudełka: jedyne źródło liczb dla grafik (tools/pudelko) i dla napisów na nich.
// Jednostki umowne: przód pudełka ma szerokość 1000. Przegródki mają tu indeksy 0-4.

export const G = {
  W: 1000, L: 1900, T: 40, HB: 240, HC: 330, FL: 20, BODY: 372, TABTOP: 462, THICK: 12,
  H: 3860, D: 5400, NMAX: 44,
} as const;

export type Rect = { x: number; y: number; w: number; h: number };

/** Kadry grafik: x i y to lewy dolny róg, y rośnie w górę. */
export const FRONT: Rect = { x: -640, y: -130, w: 1280, h: 1550 };
export const SIDE: Rect = { x: -70, y: -70, w: 2040, h: 640 };

/** Skala na głębokości z (1 = przód pudełka). */
export const scale = (z: number) => G.D / (G.D + z);
/** Wysokość na obrazie punktu o wysokości h i głębokości z. */
export const project = (h: number, z: number) => G.H - (G.H - h) * scale(z);

// Przegródki są głębsze ku tyłowi, żeby w perspektywie wszystkie wyglądały na równe.
const s0 = scale(G.T);
const s5 = scale(G.L - G.T);
export const Z = Array.from({ length: 6 }, (_, k) => G.D * (1 / (s0 - (k * (s0 - s5)) / 5) - 1));

/** Szerokość wypustki na obrazie; wypustki idą kaskadą od lewej do prawej. */
export const TAB_WIDTH = 450;
export const TAB_LEFT = Array.from({ length: 5 }, (_, k) => {
  const left = -440 * scale(Z[1]) + 14;
  const right = 440 * scale(Z[5]) - 14 - TAB_WIDTH;
  return left + ((right - left) * k) / 4;
});
/** Wypustki w jednostkach pudełka: środek i połowa szerokości. */
export const TABS = TAB_LEFT.map((x, k) => {
  const s = scale(Z[k + 1] - G.THICK);
  return [(x + TAB_WIDTH / 2) / s, TAB_WIDTH / 2 / s];
});

/** Prostokąt na obrazie z napisem przegródki. */
export function tabRect(k: number): Rect {
  const z = Z[k + 1] - G.THICK;
  const top = project(G.TABTOP, z);
  return { x: TAB_LEFT[k], y: project(G.BODY, z), w: TAB_WIDTH, h: top - project(G.BODY, z) };
}

/** Prostokąt na obrazie, w którym widać przegródkę z fiszkami. */
export function bandRect(k: number): Rect {
  const top = Math.ceil(project(G.TABTOP, Z[k + 1] - G.THICK)) + 3;
  const bottom = Math.floor(k === 0 ? project(G.HB, G.T) : project(G.BODY, Z[k])) - 3;
  const half = Math.ceil(462 * scale(Z[k])) + 2;
  return { x: -half, y: bottom, w: half * 2, h: top - bottom };
}

/** Etykieta na przedniej ściance. */
export const LABEL: Rect = { x: -280, y: 62, w: 560, h: 120 };

/** Liczby fiszek, dla których są gotowe obrazy. */
export const LEVELS = [1, 2, 3, 4, 5, 6, 7, 8, 10, 13, 16, 20, 25, 31, 37, 44];

/**
 * Ile fiszek narysować: do ośmiu dokładnie tyle, ile jest, dalej coraz wolniej,
 * tak żeby cały pakiet (500) wypełniał przegródkę.
 */
export function visibleCards(count: number): number {
  if (count <= 8) return Math.max(0, count);
  return Math.min(G.NMAX, 8 + ((G.NMAX - 8) * Math.log(count / 8)) / Math.log(500 / 8));
}

/** Najbliższy gotowy obraz dla danej liczby fiszek (0 = pusta przegródka). */
export function level(count: number): number {
  const n = visibleCards(count);
  if (n < 1) return 0;
  return LEVELS.reduce((a, b) => (Math.abs(b - n) < Math.abs(a - n) ? b : a));
}

/** Zakres x stosu fiszek w widoku z boku. */
export function sideStack(k: number, count: number): { x: number; w: number } {
  const back = Z[k + 1] - G.THICK;
  const n = visibleCards(count);
  if (n < 1) return { x: back, w: 0 };
  const avg = (back - Z[k] - 16) / G.NMAX;
  const a = (avg * 4) / 3;
  const b = (avg * 2) / 3 / (2 * G.NMAX);
  const depth = 5 + a * (n - 1) - b * (n - 1) ** 2 + a * 0.45;
  return { x: back - depth, w: depth + 1 };
}
