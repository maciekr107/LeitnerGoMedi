import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { checkEnglish, checkPolish, type Entry, indexByEnglish, nudge } from './answers.ts';

const w = (en: string, pl: string[] = [], ipa = ''): Entry => ({ en, pl, ipa });

test('angielski: wielkość liter, spacje, „to” i przedimek', () => {
  assert.ok(checkEnglish(' To Make ', w('make')));
  assert.ok(checkEnglish('a dog', w('dog')));
  assert.ok(checkEnglish('to', w('to')));
  assert.ok(checkEnglish('the', w('the')));
  assert.ok(checkEnglish('an', w('a')));
  assert.ok(checkEnglish('monday', w('Monday')));
  assert.ok(!checkEnglish('mak', w('make')));
  assert.ok(!checkEnglish('  ', w('make')));
});

test('angielski: pisownia brytyjska i amerykańska', () => {
  for (const [typed, en] of [['colour', 'color'], ['colourful', 'colorful'], ['favourite', 'favorite'],
    ['organise', 'organize'], ['realising', 'realizing'], ['analyse', 'analyze'], ['centre', 'center'],
    ['dialog', 'dialogue'], ['cheque', 'check'], ['neighbourhood', 'neighborhood']]) {
    assert.ok(checkEnglish(typed, w(en)), `${typed} = ${en}`);
  }
});

test('angielski: literówka z „z” nie przechodzi jako inna pisownia', () => {
  for (const [typed, en] of [['wize', 'wise'], ['exercize', 'exercise'], ['surprize', 'surprise'],
    ['sise', 'size'], ['prise', 'prize'], ['labouratory', 'laboratory'], ['honourary', 'honorary']]) {
    assert.ok(!checkEnglish(typed, w(en)), `${typed} ≠ ${en}`);
  }
});

test('kilka odpowiedzi po przecinku: wystarczy jedna dobra', () => {
  assert.ok(checkEnglish('large, big', w('big')));
  assert.ok(checkPolish('duży, wielki', w('big', ['duży', 'wielki'])));
  assert.ok(checkPolish('ogromny / wielki', w('big', ['duży', 'wielki'])));
});

test('polski: bez ogonków i bez dopisku w nawiasie', () => {
  const become = w('become', ['stać się', 'zostać (kimś)']);
  assert.ok(checkPolish('stac sie', become));
  assert.ok(checkPolish('zostać', become));
  assert.ok(!checkPolish('być', become));
  assert.ok(!checkPolish('', become));
});

test('polski: „uczyć” to nie „uczyć się”, ale to podpowiedź, a nie pomyłka', () => {
  const learn = w('learn', ['uczyć się']);
  assert.ok(!checkPolish('uczyć', learn));
  assert.deepEqual(nudge('uczyć', learn, new Map(), 'en-pl'), { kind: 'reflexive', add: true });
  assert.deepEqual(nudge('uczyć się', w('teach', ['uczyć']), new Map(), 'en-pl'), { kind: 'reflexive', add: false });
  assert.equal(nudge('biegać', learn, new Map(), 'en-pl'), null);
});

test('synonim i słowo o tym samym brzmieniu nie są pomyłką', () => {
  const words = [w('big', ['duży', 'wielki']), w('large', ['duży']), w('cat', ['kot']),
    w('sea', ['morze'], 'sˈiː'), w('see', ['widzieć'], 'ˈsiː')];
  const index = indexByEnglish(words);
  assert.deepEqual(nudge('large', words[0], index, 'pl-en'), { kind: 'synonym', typed: 'large' });
  assert.equal(nudge('cat', words[0], index, 'pl-en'), null);
  assert.deepEqual(nudge('see', words[3], index, 'listen'), { kind: 'homophone', typed: 'see' });
  assert.equal(nudge('cat', words[3], index, 'listen'), null);
});

test('angielski: pisownia brytyjska w terminach medycznych', () => {
  for (const [typed, en] of [['anaemia', 'anemia'], ['oedema', 'edema'], ['haemorrhage', 'hemorrhage'],
    ['diarrhoea', 'diarrhea'], ['oesophageal cancer', 'esophageal cancer'], ['brain tumour', 'brain tumor'],
    ['paediatrician', 'pediatrician'], ['iron deficiency anaemia', 'iron deficiency anemia']]) {
    assert.ok(checkEnglish(typed, w(en)), `${typed} = ${en}`);
  }
  assert.ok(!checkEnglish('erobic', w('aerobic')));
  assert.ok(!checkEnglish('brain', w('brain tumor')));
});

test('angielski: łącznik, spacja i apostrof nie decydują o wyniku', () => {
  for (const [typed, en] of [['x ray', 'x-ray'], ['xray', 'x-ray'], ['check-up', 'checkup'], ['health care', 'healthcare'],
    ['Crohn’s disease', "Crohn's disease"], ['alzheimers disease', "Alzheimer's disease"]]) {
    assert.ok(checkEnglish(typed, w(en)), `${typed} = ${en}`);
  }
  assert.ok(!checkEnglish('crohn disease', w("Crohn's disease")));
});

test('baza: pakiety mają właściwe rozmiary, słowa się nie powtarzają i każde da się zaliczyć', () => {
  type Row = [string, string[], string, string, string, string];
  const data: { packs: { id: number; title: string; words: Row[] }[]; fields: { title: string; packs: number[] }[] } =
    JSON.parse(readFileSync(new URL('../data/words.json', import.meta.url), 'utf8'));
  const main = data.packs.filter((p) => p.id < 100);
  const expert = data.packs.filter((p) => p.id >= 100);
  assert.deepEqual(main.map((p) => p.id), [1, 2, 3, 4, 5]);
  const limits = [[100, 200], [300, 500], [500, 1000], [500, 500], [500, 500]];
  main.forEach((p, i) => assert.ok(p.words.length >= limits[i][0] && p.words.length <= limits[i][1], `${p.title}: ${p.words.length}`));
  assert.ok(expert.every((p) => p.words.length <= 500));
  assert.deepEqual(data.fields.flatMap((f) => f.packs), expert.map((p) => p.id));
  const rows = data.packs.flatMap((p) => p.words);
  assert.equal(new Set(rows.map((r) => r[0].toLowerCase())).size, rows.length);
  for (const [en, pl] of rows) {
    const e = w(en, pl);
    assert.ok(en.length <= 60 && pl.length > 0 && pl.every((t) => t.trim()), en);
    assert.ok(checkEnglish(en, e), en);
    for (const t of pl) assert.ok(checkPolish(t, e), `${en}: ${t}`);
  }
});
