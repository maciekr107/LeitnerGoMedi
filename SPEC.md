# LeitnerGoMedi: specyfikacja

## Cel

Nauka angielskiego słownictwa medycznego metodą Leitnera, od podstaw do terminologii specjalistycznej, na Androidzie i iOS. Aplikacja powstała jako kopia LeitnerGO 0.3.0. Uczy języka, nie zastępuje porady lekarskiej.

## Wymagania

- React Native, jeden kod na Androida i iOS. Przeglądarka służy do podglądu.
- Główna droga, pakiety otwierane po kolei (kto zna słowa, przeskakuje dalej testem):

  | Zakres | Założenie | Pakiet | Haseł |
  |---|---|---|---|
  | Podstawowe słownictwo zdrowotne | 100–200 | 1 | 200 |
  | Codzienna terminologia medyczna | 300–500 | 2 | 475 |
  | Rozbudowany zasób dla pacjenta | 500–1000 | 3 | 567 |
  | Większość sytuacji zdrowotnych | dwa po 500 | 4 i 5 | 500 + 500 |

- Pełniejsza terminologia w osobnej karcie „Poziom ekspercki”: ponad 3000 haseł w 10 dziedzinach, w dowolnej kolejności. Pełna terminologia medyczna to dziesiątki tysięcy haseł; tu są te, które mają potwierdzoną polską nazwę w otwartych źródłach.
- Przy pierwszym uruchomieniu pytanie, ile minut dziennie na naukę (gotowa albo własna liczba) i ile razy przypominać. Porcja dopasowuje się do tego czasu.
- Postęp zapisuje się na urządzeniu, a kopia w pliku przenosi go na inny telefon. Logowanie (kod z maila albo Google) jest gotowe w kodzie, ale wyłączone.
- Pudełko z pięcioma przegródkami widać tak, jakby stało na stole: ile fiszek jest w której i ile z nich na dziś.
- Odpowiedź się wpisuje. Każde słowo można odsłuchać, także wolniej, i zobaczyć jego zapis fonetyczny.
- Widżety na Androida: słowo do ułożenia z liter i pudełko z liczbą fiszek na dziś ([docs/WIDZETY.md](docs/WIDZETY.md)).
- Statystyki nauki. Aplikacja ma być naprawdę ładna.

## Metoda

| Przegródka | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|
| Powtórka | codziennie | co 2 dni | co 4 dni | co tydzień | co 2 tygodnie |

1. Każda nowa fiszka zaczyna w przegródce 1.
2. Znana za pierwszym pokazaniem danego dnia idzie **dokładnie o jedną** przegródkę dalej. Nic jej nie przeskakuje.
3. Nieznana wraca do przegródki 1 z każdej innej. Pytanie wraca w tej samej nauce, aż padnie dobra odpowiedź, ale to nie przesuwa fiszki. Sprawdzian jest jutro.
4. Po dobrej odpowiedzi w przegródce 5 słowo jest nauczone i wychodzi z pudełka.

Źródła: opis podany przez użytkownika, algorytm w niemieckiej Wikipedii ([Lernkartei](https://de.wikipedia.org/wiki/Lernkartei)), instrukcja [wb-web.de](https://wb-web.de/file/download/6bd3bbd4-e32a-7ed1-5b60-cd9710ab15d0/gq_bi_ha_lernkarteilernenohnezuvergessen_final_20151207.pdf). U Leitnera (1972) rytm wyznaczało zapełnienie przegródki, a nie kalendarz.

## Decyzje

Pełne uzasadnienia: [docs/DECYZJE.md](docs/DECYZJE.md). Najważniejsze:

- Fiszka nie przeskakuje przegródek; przeskoczyć można tylko cały pakiet, testem 5 na 5, z jedną próbą na godzinę.
- Uczeń wybiera czas, a aplikacja dobiera do niego nowe słowa; powtórki mają pierwszeństwo.
- Postęp leży na urządzeniu. Konta są na razie wyłączone; po włączeniu będą nieobowiązkową kopią i łącznikiem między telefonami.
- Synonim, brytyjska pisownia i brak polskich znaków nie są pomyłką.
- SQLite bez ORM-a, wymowa z głosów systemu.

## Wygląd

- Pudełko jest przedmiotem: sklejka brzozowa, lakierowane przegródki, papierowe fiszki, światło z lewej. Reszta ekranu jest spokojna: błękitny blat (w ciemnym motywie granatowy) i jeden kolor akcentu.
- Kolory przegródek idą od ciepłych (często) do chłodnych (rzadko): `PAINT` w `src/constants/theme.ts`. Niebieska kropka to fiszki na dziś.
- Krój: Gabarito; zapis fonetyczny krojem systemowym, bo Gabarito nie ma znaków IPA.
- Ruch: fiszka leci do swojej przegródki, a licznik rośnie, gdy wpadnie. Poza tym tylko reakcja na dotyk.
- Grafiki pudełka liczy własny renderer (`tools/pudelko`), śledzeniem promieni. Aplikacja składa je z tła i pięciu pasów; dla każdej przegródki jest 16 obrazów o różnej liczbie fiszek.

## Architektura

- `src/lib`: czyste reguły z testami: `leitner.ts` (przegródki, pakiety, dzienna porcja), `answers.ts` (sprawdzanie odpowiedzi), `box.ts` (geometria wspólna z rendererem), `backup.ts`, `reminders.ts` (plan przypomnień), `sync.ts` (łączenie postępu z kontem). Dostęp do urządzenia i sieci: `notify.ts`, `speech.ts`, `supabase.ts`.
- `src/store`: `app-store.tsx` (stan i zapis do SQLite, tylko zmienione wiersze), `account.tsx` (logowanie i synchronizacja).
- `supabase/migrations`: tabela `progress` z regułami dostępu.
- `src/app`: ekrany (Expo Router). `src/components`: pudełko, fiszka, lot fiszki, listy.
- `tools`: pobranie źródeł (`fetch_sources.py`), budowa bazy słów (`build_words.py`) i renderer grafik.

## Bezpieczeństwo

Bez konta dane są tylko na urządzeniu. Z kontem na serwer trafia adres e-mail i postęp nauki. Każdy czyta i zmienia wyłącznie swój wiersz: pilnują tego RLS i uprawnienia w bazie, a wielkość wiersza jest ograniczona do 2 MB. Klucz Supabase w kodzie jest publiczny z założenia; sekretów w aplikacji nie ma (hasło SMTP i sekret Google leżą tylko w panelu Supabase). Logowanie Google używa PKCE. Sesja leży w piaskownicy aplikacji, bez dodatkowego szyfrowania. Kopia z pliku i dane z konta są sprawdzane pole po polu. Zapytania SQL z parametrami. `npm audit`: 4 zgłoszenia o średniej wadze w narzędziach deweloperskich Expo, nie trafiają do aplikacji.

## Otwarte

- Przegląd tłumaczeń poziomu eksperckiego przez kogoś z wykształceniem medycznym. Pakiety 1–5 też warto pokazać lekarzowi albo tłumaczowi.
- Własna ikona: na razie jest ta sama co w LeitnerGO, więc na telefonie obie aplikacje różni tylko nazwa.
- Budowa i sprawdzenie APK (widżety działają tylko tam).
- Sprawdzenie na prawdziwym telefonie: klawiatura, pasek kart, dźwięk, płynność lotu fiszki.
- Przypomnienia na prawdziwym telefonie: zgoda, godziny, cisza po skończonej nauce.
- Jeśli konta mają wrócić: poczta i Google w panelu Supabase, [docs/KONTA.md](docs/KONTA.md).
- Publikacja w sklepach: własny klucz podpisu zamiast testowego, identyfikator na iOS, EAS Build, polityka prywatności, `/security-review`, usuwanie konta z aplikacji (wymagają go App Store i Google Play), na iOS także logowanie przez Apple obok Google, CAPTCHA przy wysyłaniu kodów, własna domena dla maili zamiast Gmaila.
