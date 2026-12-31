# Źródła bazy słów

| Dane | Źródło | Licencja |
|---|---|---|
| Pakiety 1–5: hasła i tłumaczenia | napisane dla tej aplikacji, z pomocą tematów MedlinePlus; porównane z WikDict | CC BY-SA 4.0 |
| Tematy zdrowotne i część objaśnień | [MedlinePlus](https://medlineplus.gov/xml.html), National Library of Medicine, wydanie z 31 grudnia 2026 | materiały rządowe USA, z podaniem źródła |
| Hasła eksperckie, działy, objaśnienia | [MeSH](https://id.nlm.nih.gov/mesh/), National Library of Medicine, stan z 31 grudnia 2026 | [warunki NLM](https://www.nlm.nih.gov/databases/download/terms_and_conditions.html), z podaniem źródła |
| Polskie nazwy eksperckie | [WikDict en-pl i pl-en](https://www.wikdict.com/), z Wikisłownika | CC BY-SA |
| Polskie nazwy eksperckie | [Wikidata](https://www.wikidata.org/), dopasowane po numerze MeSH albo nazwie | CC0 |
| Kolejność w dziedzinach | [wordfreq 3.1.1](https://github.com/rspeer/wordfreq) | dane CC BY-SA 4.0 |
| Wymowa IPA | [ipa-dict](https://github.com/open-dict-data/ipa-dict) | MIT |
| Krój pisma Gabarito | [Google Fonts](https://fonts.google.com/specimen/Gabarito), pakiet `@expo-google-fonts/gabarito` | OFL |

MedlinePlus i MeSH pochodzą z National Library of Medicine. NLM nie sprawdzała tej aplikacji ani jej nie poleca.

Zmiany w danych: wybór haseł z polską nazwą, odwrócenie szyku nazw MeSH, skrócenie objaśnień do jednego zdania i zakrycie w nich odpowiedzi, usunięcie haseł spoza medycyny, ręczne poprawki z `tools/pakiety/ekspert-poprawki.txt`. Wymowa wyrażeń jest złożona z wymowy pojedynczych słów; gdy brakuje jednego, zapisu nie ma.

MedlinePlus nie ma polskiej wersji, a jego encyklopedia (A.D.A.M.) jest chroniona prawem autorskim i nie jest tu używana.

## Odtworzenie bazy

Pobierz do jednego folderu `en-pl.sqlite3` i `pl-en.sqlite3` (https://download.wikdict.com/dictionaries/sqlite/2/) oraz `en_US.txt` i `en_UK.txt` (ipa-dict, `data/`), potem:

```powershell
pip install -r tools/requirements.txt
python tools/fetch_sources.py <folder-z-danymi>
python tools/build_words.py <folder-z-danymi> --review przeglad.txt
```

Pobieranie trwa około pół godziny, bo Wikipedia wpuszcza kilka zapytań na minutę. Przerwane można wznowić tym samym poleceniem. `przeglad.txt` zawiera cały poziom ekspercki do przejrzenia; poprawki wpisz do `tools/pakiety/ekspert-poprawki.txt`.
