"""Pobiera źródła słownictwa: MedlinePlus i MeSH (NLM) oraz polskie nazwy z Wikidata.

Użycie: python tools/fetch_sources.py <folder-z-danymi>
Każda część ląduje w osobnym pliku, więc przerwane pobieranie można wznowić.
"""
import json
import re
import sqlite3
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

AGENT = "LeitnerGoMedi-build/0.1"
MESH = "https://id.nlm.nih.gov/mesh/sparql"
WIKIPEDIA = "https://en.wikipedia.org/w/api.php"
WIKIDATA = "https://www.wikidata.org/w/api.php"
MEDLINE = "https://medlineplus.gov/xml/"
GLOSSARIES = ["fitness", "generalhealth", "minerals", "nutrition", "vitamins"]
PAGE = 1000
BATCH = 50
PAUSE = 6  # Wikipedia wpuszcza bez konta około 10 zapytań na minutę
# Działy MeSH na poziom ekspercki: anatomia, choroby, badania i zabiegi, psychiatria, fizjologia, leki, opieka.
BRANCHES = re.compile(r"A(?!1[89]|13|20|21)|C(?!22)|D|E(?!07)|F0[123]|G|N0[2-6]")
# Tyle z nich sprawdzamy w sieci, gdy słownik nie zna hasła. Chemia i pojęcia ogólne to głównie nazwy bez polskich odpowiedników.
ONLINE = re.compile(r"A(?!1[1-9]|2)|C(?!22)|D27|E0[1-4]|E06|F03|G0[4-9]|G1[0-4]")
# Pod D000 leżą też wszystkie nowe, dziewięciocyfrowe numery, więc ten zakres dzielimy drobniej.
PREFIXES = [f"D0000{n}" for n in range(10)] + [f"D000{n}" for n in range(1, 10)] + [f"D{n:03}" for n in range(1, 80)]

DESCRIPTORS = """
PREFIX meshv: <http://id.nlm.nih.gov/mesh/vocab#>
PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>
SELECT ?d ?l ?n FROM <http://id.nlm.nih.gov/mesh> WHERE {
  ?d a meshv:TopicalDescriptor ; meshv:active 1 ; rdfs:label ?l ; meshv:preferredConcept ?c .
  OPTIONAL { ?c meshv:scopeNote ?n }
} ORDER BY ?d"""
TREES = """
PREFIX meshv: <http://id.nlm.nih.gov/mesh/vocab#>
SELECT ?d ?t FROM <http://id.nlm.nih.gov/mesh> WHERE {
  ?d a meshv:TopicalDescriptor ; meshv:active 1 ; meshv:treeNumber ?t
} ORDER BY ?d ?t"""
# Substancje, którym MeSH przypisuje działanie farmakologiczne: tak odróżniamy leki od zwykłej chemii.
ACTIONS = """
PREFIX meshv: <http://id.nlm.nih.gov/mesh/vocab#>
SELECT ?d ?a FROM <http://id.nlm.nih.gov/mesh> WHERE {
  ?d a meshv:TopicalDescriptor ; meshv:active 1 ; meshv:pharmacologicalAction ?a
} ORDER BY ?d ?a"""
COUNT = """
PREFIX meshv: <http://id.nlm.nih.gov/mesh/vocab#>
SELECT (COUNT(DISTINCT ?d) AS ?n) FROM <http://id.nlm.nih.gov/mesh> WHERE { ?d a meshv:TopicalDescriptor ; meshv:active 1 }"""


def get(url, params=None, tries=5):
    if params:
        url += "?" + urllib.parse.urlencode(params)
    request = urllib.request.Request(url, headers={"User-Agent": AGENT, "Accept": "application/sparql-results+json, */*"})
    for n in range(tries):
        try:
            with urllib.request.urlopen(request, timeout=70) as r:
                body = r.read()
            # Przeciążony MeSH odpowiada 200 bez treści, a Wikimedia błędem maxlag.
            if not body or body.startswith(b'{"error":{"code":"maxlag"'):
                raise TimeoutError("serwer prosi o przerwę")
            return body
        except (urllib.error.URLError, TimeoutError) as e:
            if n == tries - 1:
                raise
            # Przy limicie zapytań czekamy tyle, ile każe serwer, a bez podanego czasu minutę.
            wait = e.headers.get("Retry-After", "") if getattr(e, "code", 0) == 429 else 3 * (n + 1)
            time.sleep(int(wait) + 1 if str(wait).isdigit() else 60)


def rows(raw):
    return [{k: v["value"] for k, v in b.items()} for b in json.loads(raw)["results"]["bindings"]]


def cached(path, make):
    if not path.exists():
        path.write_text(json.dumps(make(), ensure_ascii=False), "utf8")
    return json.loads(path.read_text("utf8"))


def pages(folder, name, query, pool):
    """MeSH oddaje najwyżej 10 000 wierszy na zapytanie, więc pytamy osobno o każdy początek numeru."""
    def one(prefix):
        filtered = query.replace("} ORDER", f'  FILTER(STRSTARTS(STR(?d), "http://id.nlm.nih.gov/mesh/{prefix}"))\n}} ORDER')

        def make():
            out, part = [], [None] * PAGE
            while len(part) == PAGE:
                part = rows(get(MESH, {"query": filtered, "format": "JSON", "limit": PAGE, "offset": len(out), "inference": "false"}))
                out += part
            return out
        return cached(folder / f"{name}-{prefix}.json", make)
    return [r for part in pool.map(one, PREFIXES) for r in part]


def natural(name):
    """„Carcinoma, Squamous Cell” -> „Squamous Cell Carcinoma”."""
    return " ".join(reversed(name.split(", "))) if name.count(", ") <= 2 else name


def forms(name):
    """Hasło z MeSH w liczbie mnogiej i pojedynczej, od najbliższego zapisu."""
    n = natural(name).lower()
    out = [n]
    if n.endswith("ses"):
        out.append(n[:-2] + "is")
    if n.endswith("ies"):
        out.append(n[:-3] + "y")
    if n.endswith("es"):
        out.append(n[:-2])
    if n.endswith("s"):
        out.append(n[:-1])
    return out


def dictionary(folder):
    """WikDict: angielskie hasło -> [zapis, część mowy, tłumaczenie], od najmocniejszych."""
    out = {}
    rows_ = sqlite3.connect(folder / "en-pl.sqlite3").execute(
        "select written_rep, lexentry, trans_list from translation order by score desc")
    for word, lex, trans in rows_:
        pos = (lex or "").split("__")[1] if "__" in (lex or "") else ""
        for t in trans.split(" | "):
            out.setdefault(word.lower(), []).append([word, pos, t])
    return out


def wikipedia(titles):
    """Tytuł -> numer w Wikidata; tylko hasła, które mają polski artykuł."""
    out, more = {}, {}
    while True:
        time.sleep(PAUSE)
        r = json.loads(get(WIKIPEDIA, {
            "action": "query", "format": "json", "formatversion": 2, "redirects": 1, "titles": "|".join(titles),
            "prop": "pageprops|langlinks", "ppprop": "wikibase_item|disambiguation", "lllang": "pl", "lllimit": "max",
            "maxlag": 5, **more}))
        q = r.get("query", {})
        steps = {x["from"]: x["to"] for x in q.get("normalized", [])} | {x["from"]: x["to"] for x in q.get("redirects", [])}
        pages_ = {p["title"]: p for p in q.get("pages", [])}
        for t in titles:
            at = t
            for _ in range(3):
                at = steps.get(at, at)
            props = pages_.get(at, {}).get("pageprops", {})
            if pages_.get(at, {}).get("langlinks") and "wikibase_item" in props and "disambiguation" not in props:
                out[t] = props["wikibase_item"]
        if "continue" not in r:
            return out
        more = r["continue"]


def wikidata(ids):
    time.sleep(PAUSE)
    r = json.loads(get(WIKIDATA, {"action": "wbgetentities", "format": "json", "ids": "|".join(ids),
                                  "props": "labels|aliases|claims", "languages": "en|pl", "maxlag": 5}))
    return {i: {
        "id": i,
        "en": x["labels"].get("en", {}).get("value", ""),
        "pl": x["labels"].get("pl", {}).get("value", ""),
        "alt": [a["value"] for a in x.get("aliases", {}).get("pl", [])],
        "mesh": [c["mainsnak"].get("datavalue", {}).get("value") for c in x["claims"].get("P486", [])],
    } for i, x in r["entities"].items() if "labels" in x}


def main():
    folder = Path(sys.argv[1])
    parts = folder / "parts"
    parts.mkdir(parents=True, exist_ok=True)
    index = get("https://medlineplus.gov/xml.html").decode()
    topics = max(re.findall(r"mplus_topics_\d{4}-\d\d-\d\d\.xml", index))
    for name in [topics, *(f"{g}definitions.xml" for g in GLOSSARIES)]:
        target = folder / ("mplus_topics.xml" if name == topics else name)
        if not target.exists():
            target.write_bytes(get(MEDLINE + name))
    with ThreadPoolExecutor(4) as pool:
        mesh = {}
        for r in pages(parts, "mesh", DESCRIPTORS, pool):
            mesh[r["d"].rsplit("/", 1)[1]] = {"en": r["l"], "note": r.get("n", ""), "trees": []}
        expected = int(rows(get(MESH, {"query": COUNT, "format": "JSON", "inference": "false"}))[0]["n"])
        assert len(mesh) == expected, f"MeSH niekompletny: {len(mesh)} z {expected}"
        for r in pages(parts, "tree", TREES, pool):
            mesh[r["d"].rsplit("/", 1)[1]]["trees"].append(r["t"].rsplit("/", 1)[1])
        for r in pages(parts, "action", ACTIONS, pool):
            mesh[r["d"].rsplit("/", 1)[1]].setdefault("actions", []).append(r["a"].rsplit("/", 1)[1])
    local = dictionary(folder)
    for x in mesh.values():
        x["dict"] = next((local[f] for f in forms(x["en"]) if f in local), [])
    ids = sorted(m for m, x in mesh.items() if not x["dict"] and any(ONLINE.match(t) for t in x["trees"]))
    # API Wikimediów prosi o skromny ruch: jedno zapytanie naraz, z przerwą.
    with ThreadPoolExecutor(1) as pool:
        titles = sorted({natural(mesh[m]["en"]).capitalize() for m in ids})
        print("do sprawdzenia w Wikipedii:", len(titles), flush=True)
        items = {}
        for part in pool.map(lambda n: cached(parts / f"zdanie-{n}.json", lambda: wikipedia(titles[n * BATCH:(n + 1) * BATCH])),
                             range((len(titles) + BATCH - 1) // BATCH)):
            items.update(part)
        found = sorted(set(items.values()))
        entities = {}
        for part in pool.map(lambda n: cached(parts / f"item-{n}.json", lambda: wikidata(found[n * BATCH:(n + 1) * BATCH])),
                             range((len(found) + BATCH - 1) // BATCH)):
            entities.update(part)
    for m in ids:
        x = entities.get(items.get(natural(mesh[m]["en"]).capitalize()))
        if x and x["pl"]:
            mesh[m]["wiki"] = {**x, "sure": m in x["mesh"]}
    (folder / "mesh.json").write_text(json.dumps(mesh, ensure_ascii=False), "utf8")
    print("tematy:", topics, "; MeSH:", len(mesh), "; z polską nazwą:", sum("wiki" in m for m in mesh.values()))


if __name__ == "__main__":
    main()
