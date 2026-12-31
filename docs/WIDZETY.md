# Widżety na Androida

Działają tylko w aplikacji z APK; Expo Go nie ma ich natywnej części. Dodaje się je z ekranu głównego: przytrzymaj puste miejsce → Widżety → LeitnerGoMedi.

## Wystająca fiszka (4 × 3)

Polskie znaczenie i litery angielskiego słowa z dwiema zmyłkami. Litery stuka się po kolei, bo Android nie pozwala pisać w widżecie.

- Ułożone słowo przesuwa fiszkę o jedną przegródkę, zła litera cofa ją do przegródki 1. To zwykła odpowiedź przez `answer()`, liczona w statystykach.
- Wynik widać chwilę, potem wysuwa się następna fiszka. „Dalej” robi to od razu.
- Tylko przegródki 1–3 i słowa do 7 liter, bo układanie jest łatwiejsze niż pisanie. Gdy zostały już tylko inne fiszki, widżet odsyła do aplikacji.
- Inaczej niż w nauce pomyłka nie wraca tego samego dnia: widać poprawne słowo, a sprawdzian jest jutro.

## Żywe pudełko (2 × 2)

„Czeka 12 fiszek” i przycisk „Zrób teraz”, który otwiera naukę. Pudełko ma cztery stopnie zapełnienia (do 3, do 9, do 19 i więcej fiszek na dziś), a po skończonej porcji jest zamknięte.

## Jak to jest zrobione

- Biblioteka `react-native-android-widget`. Rysuje Android, nie React: w `src/widgets` nie wolno używać haków, a na listach elementów nie może być `null` (błąd rysowania jest cichy, widżet zostaje pusty).
- Reguły układania: `src/lib/letters.ts`. Obsługa stuknięć: `src/widgets/task.tsx`. Wygląd: `src/widgets/views.tsx`. Nazwy i rozmiary: `app.json`.
- Gdy aplikacja działa, widżet odpowiada przez nią (`src/store/live.ts`), inaczej prosto przez bazę. Kolejka `exclusive()` pilnuje, żeby nie robiły tego naraz.
- Aplikacja odświeża widżety przy wyjściu z niej, a Android sam co 30 minut, więc nowa porcja pojawia się najpóźniej pół godziny po północy.
- Grafiki: `python tools/pudelko/widzet.py`. Podglądy na liście widżetów (`podglad-*.png`) to wycięte zrzuty ekranu.
