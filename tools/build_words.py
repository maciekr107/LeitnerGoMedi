"""Buduje src/data/words.json: pakiety 1-5 z list w tools/pakiety i poziom ekspercki z MeSH.

Użycie: python tools/build_words.py <folder-z-danymi> [--review plik.txt]
Dane pobiera tools/fetch_sources.py. Źródła i licencje: ZRODLA.md.
"""
import argparse
import json
import re
import sqlite3
import xml.etree.ElementTree as ET
from collections import defaultdict
from pathlib import Path

from wordfreq import zipf_frequency

from fetch_sources import dictionary, forms, natural

ROOT = Path(__file__).resolve().parent.parent
MAX_PACK = 500
HINT = 150
MAIN = [
    ("1-podstawowe", "Podstawy", "Ciało, samopoczucie, wizyta u lekarza i leki: słowa, od których się zaczyna."),
    ("2-codzienne", "Na co dzień", "Objawy, częste choroby, pierwsza pomoc i rozmowa w przychodni."),
    ("3-dla-pacjenta", "Dla pacjenta", "Specjaliści, badania, zabiegi, ulotki leków i formalności."),
    ("4-uklady-i-choroby", "Budowa i choroby", "Układy ciała i choroby, które spotyka większość ludzi."),
    ("5-badania-i-leczenie", "Badania i leczenie", "Diagnostyka, operacje, grupy leków, sprzęt i pojęcia medyczne."),
]
# Kolejność rozstrzyga, gdy hasło leży w kilku działach MeSH.
FIELDS = [
    (3, "Nowotwory", "Rodzaje nowotworów i zmian przednowotworowych.", r"C04"),
    (2, "Zakażenia i pasożyty", "Choroby bakteryjne, wirusowe, grzybicze i pasożytnicze.", r"C01"),
    (5, "Objawy, stany i urazy", "Objawy, procesy chorobowe, urazy i zatrucia.", r"C23|C2[56]"),
    (4, "Choroby narządów i układów", "Od kardiologii po dermatologię, razem z wadami wrodzonymi.", r"C"),
    (6, "Zdrowie psychiczne", "Zaburzenia i terapie w psychiatrii i psychologii.", r"F0[34]"),
    (1, "Anatomia i tkanki", "Narządy, kości, mięśnie, naczynia, nerwy i komórki.", r"A(?!1[389]|20|21)"),
    (7, "Badania, zabiegi i sprzęt", "Diagnostyka, chirurgia, terapie i wyroby medyczne.", r"E0[1-46]|E07\.(695|858|505|814)"),
    (8, "Leki i hormony", "Substancje lecznicze, grupy leków, hormony i enzymy.", r"D27\.505|D06|D08\.811|D26"),
    (9, "Fizjologia i genetyka", "Jak działa organizm: komórki, geny, krążenie, trawienie, odporność.", r"G0[459]|G07(?!\.203)|G1[0-4]"),
    (10, "Opieka i zdrowie publiczne", "Placówki, zawody, epidemiologia i organizacja leczenia.", r"N02\.(278|360|421)|N06\.850|H02"),
]
POS = {
    "Noun": "rzeczownik", "Verb": "czasownik", "Adjective": "przymiotnik", "Adverb": "przysłówek",
    "Interjection": "wykrzyknik",
}
EN_OK = re.compile(r"[A-Za-z][A-Za-z' -]{2,39}")
PL_OK = re.compile(r"[^\W\d_][^\W\d_]*(?:['’ -]+[^\W\d_]+)*")


def load_lists():
    """Ręczne listy: „hasło = tłumaczenie / tłumaczenie”; w poprawkach także „-hasło” do usunięcia."""
    packs = []
    for name, title, lead in MAIN:
        words = []
        for line in (ROOT / f"tools/pakiety/{name}.txt").read_text("utf8").splitlines():
            if line.strip() and line[0] != "#":
                en, pl = line.split(" = ")
                words.append((en.strip(), [t.strip() for t in pl.split(" / ")]))
        packs.append((title, lead, words))
    fixes, removed, renamed = {}, set(), {}
    for line in (ROOT / "tools/pakiety/ekspert-poprawki.txt").read_text("utf8").splitlines():
        if line.startswith("-"):
            removed.add(line[1:].strip().lower())
        elif " > " in line and line[0] != "#":
            old, new = line.split(" > ")
            renamed[old.strip()] = new.strip()
        elif line.strip() and line[0] != "#":
            en, pl = line.split(" = ")
            assert en.strip().lower() not in fixes, f"powtórzona poprawka: {en}"
            fixes[en.strip().lower()] = [t.strip() for t in pl.split(" / ")]
    return packs, fixes, removed, renamed


def load_ipa(path):
    out = {}
    for line in path.read_text("utf8").splitlines():
        word, _, ipa = line.partition("\t")
        out.setdefault(word.lower(), ipa.split(",")[0].strip().strip("/"))
    return out


def load_back(path):
    out = defaultdict(set)
    for w, tl in sqlite3.connect(path).execute("select written_rep, trans_list from translation"):
        out[w.lower()].update(x.lower() for x in tl.split(" | "))
    return out


def load_medline(path):
    """Numery MeSH przypisane do tematów MedlinePlus i krótkie opisy tematów."""
    ids, notes = set(), {}
    for topic in ET.parse(path).getroot():
        if topic.get("language") != "English":
            continue
        for d in topic.iter("descriptor"):
            ids.add(d.get("id"))
        notes[topic.get("title").lower()] = topic.get("meta-desc") or ""
    return ids, notes


def say(term, table):
    """Zapis fonetyczny wyrażenia składa się ze słów; brak jednego oznacza brak całości."""
    parts = [table.get(w, "") for w in re.split(r"[ -]", term.lower())]
    return " ".join(parts) if all(parts) else ""


def hint(note, term):
    """Pierwsze zdanie objaśnienia, bez przypisów i bez samej odpowiedzi."""
    note = re.sub(r"\s*\([^)]*\)|\s*\[[^\]]*\]", "", note).strip()
    note = re.sub(r"\b[A-Z][A-Z-]{3,}\b", lambda m: m[0].lower(), note)
    first = re.split(r"(?<=[a-z]{3}[.;])\s", note)[0].rstrip(".;")
    for f in sorted(forms(term), key=len, reverse=True):
        first = re.sub(rf"\b{re.escape(f)}(e?s)?\b", "___", first, flags=re.I)
    if len(first) > HINT:
        first = first[:HINT].rsplit(" ", 1)[0].rstrip(",") + "…"
    return "" if re.match(r"\W*___\W*$", first) else first


def clean_pl(t):
    t = re.sub(r"\s*\([^)]*\)|\s*\[[^\]]*\]", "", t).strip(" ,;.")
    # Nazwy artykułów zaczynają się wielką literą; skróty (DNA) i nazwy własne w środku zostają.
    if len(t) > 1 and t[0].isupper() and t[1:2].islower():
        t = t[0].lower() + t[1:]
    return t if PL_OK.fullmatch(t) and len(t) <= 60 else ""


def from_dictionary(entries, back):
    """Najmocniejsze tłumaczenie rzeczownika i te następne, które słownik polsko-angielski potwierdza."""
    nouns = [(w, clean_pl(t)) for w, pos, t in entries if pos == "Noun"]
    nouns = [(w, t) for w, t in nouns if t]
    if not nouns:
        return None
    en = nouns[0][0]
    options = list(dict.fromkeys(t for _, t in nouns))
    sure = [t for t in options if en.lower() in back.get(t.lower(), ())]
    return en, (sure or options)[:2 if sure else 1]


def from_wiki(x, name):
    """Hasło z Wikidata: tylko z tym samym numerem MeSH albo z tą samą nazwą."""
    same = {f.replace("-", " ") for f in forms(name)} & {f.replace("-", " ") for f in forms(x["en"] or "")}
    pl = clean_pl(x["pl"])
    if not pl or not (x["sure"] or same):
        return None
    alt = [clean_pl(a) for a in x["alt"] if not a.isupper()]
    alt = [a for a in alt if a and a.lower() not in (pl.lower(), (x["en"] or "").lower()) and len(a) <= 45
           and all(zipf_frequency(w, "pl") > 1 for w in re.findall(r"[^\W\d_]+", a))]
    return x["en"] or natural(name).lower(), [pl, *alt[:1]]


def field_of(x):
    for number, _, _, pattern in FIELDS:
        if any(re.match(pattern, t) for t in x["trees"]):
            return number
    return 8 if x.get("actions") else None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("data", type=Path)
    ap.add_argument("--review", type=Path)
    args = ap.parse_args()
    lists, fixes, removed, renamed = load_lists()
    mesh = json.loads((args.data / "mesh.json").read_text("utf8"))
    back = load_back(args.data / "pl-en.sqlite3")
    local = dictionary(args.data)
    topics, topic_notes = load_medline(args.data / "mplus_topics.xml")
    us, uk = load_ipa(args.data / "en_US.txt"), load_ipa(args.data / "en_UK.txt")
    notes = {f: x["note"] for x in mesh.values() for f in reversed(forms(x["en"]))}

    def row(en, pl, pos, note):
        a, b = say(en, us), say(en, uk) or say(en, us)
        return [en, pl, pos, b, a if a != b else "", hint(note, en)]

    seen, packs = {}, []
    for number, (title, lead, words) in enumerate(lists, 1):
        rows = []
        for en, pl in words:
            assert en.lower() not in seen, f"powtórzone: {en}"
            seen[en.lower()] = number
            bare = {re.sub(r"\s*\([^)]*\)", "", t).lower() for t in pl}
            entries = local.get(en.lower(), [])
            pos = next((p for _, p, t in entries if t.lower() in bare and p in POS), "")
            rows.append(row(en, pl, POS.get(pos, ""), notes.get(en.lower()) or topic_notes.get(en.lower(), "")))
        packs.append({"id": number, "title": title, "lead": lead, "words": rows})

    taken = {f for en in seen for f in forms(en)}
    expert, used = defaultdict(list), set()
    for m, x in mesh.items():
        number = field_of(x)
        if not number:
            continue
        got = from_dictionary(x["dict"], back) or ("wiki" in x and from_wiki(x["wiki"], x["en"])) or None
        if not got:
            continue
        en, pl = got
        en = renamed.get(en, en)
        used.add(en.lower())
        pl = fixes.get(en.lower(), pl)
        if (not EN_OK.fullmatch(en) or en.lower() in removed or taken & set(forms(en))
                or (number == 8 and pl[0].lower() == en.lower())):
            continue
        taken |= set(forms(en))
        # Najpierw hasła z tematów MedlinePlus, potem według częstości w zwykłych tekstach.
        rank = (m not in topics, -zipf_frequency(en, "en"), en)
        expert[number].append((rank, row(en, pl, "", x["note"]), "wiki" if "wiki" in x else "słownik"))

    fields, review = [], []
    for number, title, lead, _ in sorted(FIELDS):
        words = [w for _, w, _ in sorted(expert[number])]
        parts = -(-len(words) // MAX_PACK)
        size = -(-len(words) // max(parts, 1))
        ids = []
        for n in range(parts):
            ids.append(number * 100 + n + 1)
            packs.append({"id": ids[-1], "title": f"{title} {n + 1}" if parts > 1 else title, "lead": lead,
                          "words": words[n * size:(n + 1) * size]})
        fields.append({"title": title, "lead": lead, "packs": ids})
        review += [f"\n# {title} ({len(words)})"] + [f"{w[0]} = {' / '.join(w[1])}" for w in words]

    dump = lambda v: json.dumps(v, ensure_ascii=False, separators=(",", ":"))
    body = ",\n".join('{"id":%d,"title":%s,"lead":%s,"words":[\n%s\n]}' % (
        p["id"], dump(p["title"]), dump(p["lead"]), ",\n".join(map(dump, p["words"]))) for p in packs)
    (ROOT / "src/data/words.json").write_text(f'{{"packs":[\n{body}\n],\n"fields":{dump(fields)}}}\n', "utf8", newline="\n")
    for p in packs:
        print(p["id"], p["title"], len(p["words"]), "bez wymowy:", sum(not w[3] for w in p["words"]))
    print("poprawki bez hasła w bazie:", ", ".join(sorted((fixes.keys() | removed) - used)) or "brak")
    print("razem", sum(len(p["words"]) for p in packs))
    if args.review:
        args.review.write_text("\n".join(review), "utf8")


if __name__ == "__main__":
    main()
