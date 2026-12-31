# LeitnerGoMedi

<img src="assets/images/favicon.png" width="64" alt="">

## [⬇ Pobierz na Androida (APK)](https://github.com/maciekr107/LeitnerGoMedi/releases/latest/download/LeitnerGoMedi.apk)

Otwórz tę stronę na telefonie i stuknij link powyżej. Potem otwórz pobrany plik i zezwól na instalację. Potrzebny jest telefon z 64-bitowym Androidem. Plik ma podpis testowy, więc Play Protect może ostrzec o nieznanej aplikacji. Nową wersję instaluje się na starą, postęp zostaje. [Wszystkie wersje](https://github.com/maciekr107/LeitnerGoMedi/releases)

Nauka angielskiego słownictwa medycznego metodą Leitnera, na Androida, iOS i do podglądu w przeglądarce. Pięć pakietów od podstaw do języka, którym mówią lekarze (ponad 2200 haseł), i poziom ekspercki z ponad 3000 terminów w 10 dziedzinach.

*English: a Leitner-box flashcard app that teaches Polish speakers English medical vocabulary. Built with Expo and React Native.*

Aplikacja uczy języka i nie zastępuje porady lekarskiej. To osobna aplikacja na bazie [LeitnerGO](https://github.com/maciekr107/LeitnerGO).

<p>
  <img src="docs/zrzuty/pudelko.jpg" width="200" alt="Pudełko z pięcioma przegródkami i 37 fiszkami na dziś">
  <img src="docs/zrzuty/nauka.jpg" width="200" alt="Fiszka „zawał serca” z dobrą odpowiedzią „heart attack”">
  <img src="docs/zrzuty/pakiety.jpg" width="200" alt="Pięć pakietów, od podstaw do badań i leczenia">
  <img src="docs/zrzuty/ekspert.jpg" width="200" alt="Poziom ekspercki podzielony na dziedziny">
</p>

Widżety na ekranie głównym Androida:

<p>
  <img src="docs/zrzuty/widzet-fiszka.png" height="240" alt="Widżet z fiszką „śledziona”, kreskami na litery i literami do ułożenia">
  <img src="docs/zrzuty/widzet-pudelko.png" height="240" alt="Widżet z pudełkiem, napisem „Czeka 37 fiszek” i przyciskiem „Zrób teraz”">
</p>

## Jak to działa

| Przegródka | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|
| Powtórka | codziennie | co 2 dni | co 4 dni | co tydzień | co 2 tygodnie |

Znana fiszka idzie o jedną przegródkę dalej, nieznana wraca do pierwszej. Po dobrej odpowiedzi w piątej słowo jest nauczone.

- **Porcja dopasowana do czasu.** Wybierasz, ile minut dziennie masz, a aplikacja dobiera do tego liczbę nowych słów. Powtórki mają pierwszeństwo.
- **Odpowiedź się wpisuje.** Po angielsku, po polsku albo ze słuchu. Synonim, brytyjska pisownia (anaemia, tumour), inny łącznik i brak polskich znaków nie są pomyłką.
- **Wymowa i zapis fonetyczny,** brytyjskie albo amerykańskie, także wolniej.
- **Przeskok pakietów.** Znasz już podstawy? 5 dobrych odpowiedzi na 5 otwiera dalszy pakiet.
- **Poziom ekspercki.** Wybierasz dziedzinę, na przykład anatomię albo leki, a jej słowa mieszają się z główną drogą.
- **Widżety na Androida.** Układasz słowo z liter prosto na ekranie głównym, a małe pudełko pokazuje, ile fiszek czeka.
- **Przypomnienia** do 4 razy dziennie, które milkną po skończonej nauce.
- **Postęp zostaje na urządzeniu.** Kopię w pliku zrobisz i wczytasz w Ustawieniach.

Aplikacja jest w fazie testów. W tłumaczeniach zdarzają się błędy; każde można poprawić w aplikacji.

## Technologia

Expo SDK 58, React Native, TypeScript, SQLite. Reguły nauki są w czystych funkcjach z testami (`src/lib`), a grafiki pudełka liczy własny renderer (`tools/pudelko`). Więcej: [specyfikacja](SPEC.md) i [decyzje](docs/DECYZJE.md).

## Uruchomienie

Potrzebny jest Node.js 20 lub nowszy.

```powershell
npm ci
npm start
```

- **Telefon:** zainstaluj Expo Go (ze sklepu, w wersji z obsługą SDK 58) i zeskanuj kod QR z terminala. Telefon i komputer muszą być w tej samej sieci.
- **Komputer:** naciśnij `w` albo kliknij dwukrotnie `Uruchom LeitnerGoMedi.cmd`. Do słuchania słów użyj Edge albo Chrome, bo mają angielskie głosy.

Postęp zapisuje się na urządzeniu, w lokalnej bazie. Kopię w pliku zrobisz i wczytasz w Ustawieniach. Logowanie jest wyłączone; jak je włączyć: [docs/KONTA.md](docs/KONTA.md).

## Aplikacja na telefon bez komputera

```powershell
powershell -ExecutionPolicy Bypass -File tools\apk.ps1
```

Powstaje `dist/LeitnerGoMedi.apk` dla telefonów z Androidem 64-bitowym (arm64). Prześlij plik na telefon, otwórz go i zezwól na instalację. Nową wersję instaluje się na starą, postęp zostaje.

Potrzebne są JDK 17 w `~\Android\jdk-17` oraz w `~\Android\sdk`: platforma 37.0, build-tools 37.0.0, NDK 27.1.12297006 (CMake dociąga się sam). Budowa idzie w kopii projektu `C:\lgm`, bo kompilator nie radzi sobie z długimi ścieżkami. Plik jest podpisany kluczem testowym, więc nadaje się do własnego użytku, a nie do sklepu.

## Licencje

Kod: [MIT](LICENSE). Baza słów (`src/data/words.json`): CC BY-SA 4.0, źródła w [ZRODLA.md](ZRODLA.md). Konfiguracja projektu pochodzi z [expo-local-first-starter](https://github.com/maciekr107/expo-local-first-starter) (MIT).
