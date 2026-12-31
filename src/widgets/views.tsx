'use no memo';
// Widżety rysuje Android, nie React: bez haków, tylko elementy z tej biblioteki.
import { FlexWidget, type HexColor, ImageWidget, OverlapWidget, TextWidget, type WidgetInfo } from 'react-native-android-widget';

import { dark as darkTheme, light as lightTheme, FONT, ON_PAPER, PAINT } from '@/constants/theme';
import { boxCounts, dayNumber, type State } from '@/lib/leitner';
import type { Round } from '@/lib/letters';
import { cardsN, plural } from '@/lib/text';

export type CardView =
  | { kind: 'start' }
  | { kind: 'done'; left: number }
  | { kind: 'typing'; left: number }
  | { kind: 'round'; round: Round; pl: string[]; left: number; state: State }
  | { kind: 'result'; en: string; good: boolean; to: number; pl: string[]; left: number; state: State };

const hex = (color: string) => color as HexColor;
const STUDY = { clickAction: 'OPEN_URI', clickActionData: { uri: 'leitnergomedi://nauka' } } as const;

const ART = {
  light: {
    boxes: [
      require('../../assets/widget/pudelko-1-jasny.webp'), require('../../assets/widget/pudelko-2-jasny.webp'),
      require('../../assets/widget/pudelko-3-jasny.webp'), require('../../assets/widget/pudelko-4-jasny.webp'),
    ],
    closed: require('../../assets/widget/zamkniete-jasny.webp'),
    wall: require('../../assets/widget/scianka-jasny.webp'),
  },
  dark: {
    boxes: [
      require('../../assets/widget/pudelko-1-ciemny.webp'), require('../../assets/widget/pudelko-2-ciemny.webp'),
      require('../../assets/widget/pudelko-3-ciemny.webp'), require('../../assets/widget/pudelko-4-ciemny.webp'),
    ],
    closed: require('../../assets/widget/zamkniete-ciemny.webp'),
    wall: require('../../assets/widget/scianka-ciemny.webp'),
  },
};
const look = (dark: boolean) => (dark ? { t: darkTheme, art: ART.dark } : { t: lightTheme, art: ART.light });

type TextProps = { text: string; size: number; color: string; font?: string; lines?: number };
const Label = ({ text, size, color, font = FONT.semibold, lines = 1 }: TextProps) => (
  <TextWidget
    text={text}
    maxLines={lines}
    truncate="END"
    allowFontScaling={false}
    style={{ fontSize: size, color: hex(color), fontFamily: font, textAlign: 'center' }}
  />
);

const waiting = (n: number) => `${plural(n, 'Czeka', 'Czekają', 'Czeka')} ${cardsN(n)}`;

function Action({ label, dark, ...click }: { label: string; dark: boolean; clickAction: string; clickActionData?: Record<string, unknown> }) {
  const { t } = look(dark);
  return (
    <FlexWidget
      {...click}
      accessibilityLabel={label}
      style={{
        height: 40, paddingHorizontal: 18, borderRadius: 14, backgroundColor: hex(t.accent),
        alignItems: 'center', justifyContent: 'center',
      }}>
      <Label text={label} size={16} color={t.onAccent} />
    </FlexWidget>
  );
}

// --- Żywe pudełko ---

/** left: ile fiszek czeka dziś; null, dopóki ktoś nie zaczął nauki w aplikacji. */
export function BoxWidget({ left, info, dark }: { left: number | null; info: WidgetInfo; dark: boolean }) {
  const { t, art } = look(dark);
  const open = left !== null && left > 0;
  const room = Math.max(40, (info.height || 180) - 20 - 24 - (left === 0 ? 0 : 48));
  const image = open ? art.boxes[left < 4 ? 0 : left < 10 ? 1 : left < 20 ? 2 : 3] : art.closed;
  const ratio = open ? 1090 / 1380 : 512 / 505;
  const height = Math.round(Math.min(room, ((info.width || 160) - 24) / ratio, 220));
  return (
    <FlexWidget
      clickAction="OPEN_APP"
      accessibilityLabel={open ? waiting(left) : 'LeitnerGoMedi'}
      style={{
        width: 'match_parent', height: 'match_parent', padding: 10, borderRadius: 24, flexGap: 4,
        backgroundColor: hex(t.table), alignItems: 'center', justifyContent: 'center',
      }}>
      <ImageWidget image={image} imageHeight={height} imageWidth={Math.round(height * ratio)} />
      <Label text={left === null ? 'Pudełko czeka' : open ? waiting(left) : 'Zrobione na dziś'} size={16} color={t.ink} />
      {left === null && <Action label="Zacznij" dark={dark} clickAction="OPEN_APP" />}
      {open && <Action label="Zrób teraz" dark={dark} {...STUDY} />}
    </FlexWidget>
  );
}

// --- Wystająca fiszka ---

const PAD = 10;
const GAP = 6;

export function CardWidget({ view, info, dark }: { view: CardView; info: WidgetInfo; dark: boolean }) {
  const { t, art } = look(dark);
  if (view.kind === 'start' || view.kind === 'done' || view.kind === 'typing') {
    const height = Math.round(Math.min(150, Math.max(50, (info.height || 240) - 110)));
    const text = {
      start: 'Zacznij naukę, a fiszki pojawią się tutaj.',
      done: 'Zrobione na dziś',
      typing: 'left' in view ? `${waiting(view.left)}, ale do wpisania w aplikacji.` : '',
    }[view.kind];
    return (
      <FlexWidget
        clickAction="OPEN_APP"
        accessibilityLabel={text}
        style={{
          width: 'match_parent', height: 'match_parent', padding: 14, borderRadius: 24, flexGap: 8,
          backgroundColor: hex(t.table), alignItems: 'center', justifyContent: 'center',
        }}>
        <ImageWidget image={art.closed} imageHeight={height} imageWidth={Math.round((height * 512) / 505)} />
        <Label text={text} size={16} color={t.ink} lines={2} />
        {view.kind === 'start' && <Action label="Zacznij" dark={dark} clickAction="OPEN_APP" />}
        {view.kind === 'typing' && <Action label="Zrób teraz" dark={dark} {...STUDY} />}
      </FlexWidget>
    );
  }

  const width = (info.width || 320) - 2 * PAD;
  const tall = (info.height || 260) >= 235;
  const box = view.kind === 'round' ? view.state.cards[view.round.en].box : view.to;
  const pl = view.pl.join(', ');
  return (
    <FlexWidget
      style={{
        width: 'match_parent', height: 'match_parent', borderRadius: 24, overflow: 'hidden',
        backgroundColor: hex(t.table), alignItems: 'center',
      }}>
      <FlexWidget style={{ height: tall ? 30 : 10, alignItems: 'center', justifyContent: 'center' }}>
        {tall && <Label text={waiting(view.left)} size={14} color={t.soft} font={FONT.medium} />}
      </FlexWidget>
      <FlexWidget style={{ flex: 1, width, backgroundColor: hex(t.paper), borderTopLeftRadius: 10, borderTopRightRadius: 10, overflow: 'hidden', alignItems: 'center' }}>
        <FlexWidget style={{ width: 'match_parent', height: 7, backgroundColor: PAINT[box - 1] }} />
        <FlexWidget style={{ flex: 1, width: 'match_parent', paddingHorizontal: 8, alignItems: 'center', justifyContent: 'space-evenly' }}>
          <Label text={pl} size={pl.length > 40 ? 15 : pl.length > 24 ? 18 : tall ? 26 : 22} color={t.paperInk} font={FONT.bold} lines={2} />
          {view.kind === 'round' ? <Letters round={view.round} width={width - 16} tall={tall} dark={dark} /> : <Verdict view={view} />}
        </FlexWidget>
      </FlexWidget>
      <Wall state={view.state} active={box} width={info.width || 320} dark={dark} />
    </FlexWidget>
  );
}

function Letters({ round, width, tall, dark }: { round: Round; width: number; tall: boolean; dark: boolean }) {
  const { t } = look(dark);
  const count = round.tiles.length;
  // Jeden rząd, jeśli kafelki zostaną wygodne dla palca, inaczej dwa.
  const perRow = (width - GAP * (count - 1)) / count >= 36 ? count : Math.ceil(count / 2);
  const size = Math.floor(Math.min(48, (width - GAP * (perRow - 1)) / perRow));
  const height = perRow < count && !tall ? 34 : 42;
  // Biblioteka nie znosi null w środku listy, więc pusty rząd musi z niej wypaść.
  const rows = [round.tiles.slice(0, perRow), round.tiles.slice(perRow)].filter((row) => row.length);
  return (
    <FlexWidget style={{ alignItems: 'center', flexGap: 8 }}>
      <FlexWidget style={{ flexDirection: 'row', flexGap: 5 }}>
        {[...round.en].map((_, i) => (
          <FlexWidget key={i} style={{ width: 26, height: 32, alignItems: 'center', justifyContent: 'flex-end' }}>
            <Label text={round.tiles[round.used[i]] ?? ' '} size={22} color={t.paperInk} />
            <FlexWidget style={{ width: 26, height: 2, backgroundColor: hex(ON_PAPER.accent) }} />
          </FlexWidget>
        ))}
      </FlexWidget>
      {rows.map((row, r) => (
        <FlexWidget key={r} style={{ flexDirection: 'row', flexGap: GAP }}>
          {row.map((letter, i) => {
            const tile = r * perRow + i;
            const used = round.used.includes(tile);
            return (
              <FlexWidget
                key={tile}
                accessibilityLabel={used ? 'Użyta litera' : `Litera ${letter}`}
                {...(used ? {} : { clickAction: 'LETTER', clickActionData: { en: round.en, tile, used: round.used } })}
                style={{
                  width: size, height, borderRadius: 10, alignItems: 'center', justifyContent: 'center',
                  backgroundColor: hex(used ? t.paper : t.rule),
                }}>
                <Label text={used ? ' ' : letter} size={20} color={t.paperInk} />
              </FlexWidget>
            );
          })}
        </FlexWidget>
      ))}
    </FlexWidget>
  );
}

function Verdict({ view }: { view: Extract<CardView, { kind: 'result' }> }) {
  const color = view.good ? ON_PAPER.good : ON_PAPER.bad;
  return (
    <FlexWidget
      clickAction="NEXT"
      accessibilityLabel={`${view.en}. Dalej`}
      style={{ width: 'match_parent', alignItems: 'center', flexGap: 4, padding: 6 }}>
      <Label text={view.en} size={30} color={color} font={FONT.bold} />
      <Label
        text={view.good ? `Dobrze! Idzie do przegródki ${view.to}.` : 'Nie tym razem. Wraca do przegródki 1.'}
        size={15}
        color={color}
        lines={2}
      />
      <Label text="Dalej" size={15} color={ON_PAPER.accent} />
    </FlexWidget>
  );
}

/** Przednia ścianka pudełka z liczbą fiszek w każdej przegródce. */
function Wall({ state, active, width, dark }: { state: State; active: number; width: number; dark: boolean }) {
  const { all } = boxCounts(state.cards, dayNumber());
  return (
    <OverlapWidget style={{ width: 'match_parent', height: 44 }}>
      <ImageWidget image={look(dark).art.wall} imageWidth={width} imageHeight={44} resizeMode="stretch" />
      <FlexWidget style={{ width: 'match_parent', height: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-evenly' }}>
        {PAINT.map((paint, i) => (
          <FlexWidget key={i} accessibilityLabel={`Przegródka ${i + 1}: ${all[i + 1]}`} style={{ flexDirection: 'row', alignItems: 'center', flexGap: 5 }}>
            <FlexWidget
              style={{
                width: 24, height: 24, borderRadius: 7, alignItems: 'center', justifyContent: 'center', backgroundColor: paint,
                ...(active === i + 1 ? { borderWidth: 2, borderColor: '#0F2A3F' } : {}),
              }}>
              <Label text={String(i + 1)} size={14} color="#0F2A3F" font={FONT.bold} />
            </FlexWidget>
            <Label text={String(all[i + 1])} size={16} color="#0F2A3F" />
          </FlexWidget>
        ))}
      </FlexWidget>
    </OverlapWidget>
  );
}
