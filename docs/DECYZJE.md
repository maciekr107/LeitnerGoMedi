# Decyzje

1. **Bez skrótu do przegródki 5.** Wersja 0.1 miała przycisk „Znam, sprawdź mnie”, który przenosił słowo od razu do piątej. To było niezgodne z metodą.
2. **Dzienna porcja nowych: 20** (do zmiany 0–500, także własna liczba). Nietknięte nowe z poprzednich dni wliczają się do porcji.
3. **Pakiet zaliczony:** 90% słów w przegródce 5 lub nauczonych (do zmiany 70–100%). Otwarty pakiet się nie zamyka.
4. **Nieznane nowe słowo to nie pomyłka** w statystykach.
5. **Nie są pomyłką:** synonim (large zamiast big), słowo o tym samym brzmieniu przy pisaniu ze słuchu, brak „się”, brak polskich znaków, pisownia brytyjska. „Zalicz mimo to” ratuje, gdy w bazie brakuje tłumaczenia.
6. **Baza słów:** pakiety 1–5 (główna droga) są pisane ręcznie i porównane z WikDict. MedlinePlus nie ma polskiej wersji, więc daje tematy, a nie tłumaczenia. Poziom ekspercki powstaje automatycznie: hasła z MeSH, polskie nazwy z WikDict i Wikidata, z poprawkami w `ekspert-poprawki.txt`. Zdarzają się w nim błędy; w aplikacji można je poprawić.
7. **SQLite bez ORM-a:** synchroniczne API, z którego korzysta Drizzle, ma na webie limit 1 MB na wynik zapytania.
8. **Wymowa z głosów systemu:** działa bez sieci i kluczy.
9. **Po kolei, ale z przeskokiem.** Kolejność pakietów jest zalecana. Do dalszego pakietu N wpuszcza test: 5 losowych słów z pakietu N−1, wszystkie bez pomyłki. Jeden test wystarcza na dowolny skok, żeby poziom dało się wybrać od razu. Pominięte pakiety nie dają nowych słów, a fiszki będące w nauce zostają w swoich przegródkach. Do pominiętego można wrócić.
10. **Jedna próba na godzinę.** Blokada zaczyna się ze startem testu, a znika po 5 na 5. Dlatego wyjście w trakcie liczy się jak pomyłka, a udany przeskok nie blokuje następnego.
11. **Porcja dopasowana do czasu.** Uczeń wybiera minuty (gotowe albo własne, 1–240), a nie liczbę słów. Założenia: 8 sekund na fiszkę, nowa pokazuje się pierwszego dnia dwa razy. Najpierw liczą się powtórki, nowe wypełniają resztę, najwyżej jedna na minutę. Skutek: na początku nowych jest dużo, po przerwie w nauce przez jakiś czas mało albo wcale. Przy 85% dobrych odpowiedzi dzień nie wychodzi poza czas o więcej niż 35% (test w `leitner.test.ts`).
12. **Przypomnienia lokalne,** bez serwera: 0–4 dziennie o stałych godzinach, zaplanowane na 14 dni (iOS przyjmuje najwyżej 64). Po skończonej porcji milkną do jutra. Kto nie otwiera aplikacji przez dwa tygodnie, przestaje je dostawać.
13. **Konto nieobowiązkowe, bez stałego hasła.** Jednorazowy kod z maila albo Google. Nie ma hasła, które można zapomnieć albo które mogłoby wyciec.
14. **Postęp na koncie to jeden wiersz z całym stanem** (ten sam format co kopia w pliku) i numerem zapisu. Zapis udaje się tylko wtedy, gdy numer się zgadza; inaczej aplikacja pobiera nowszy stan, łączy go ze swoim i próbuje znowu. Przy łączeniu wygrywa późniejsza odpowiedź na fiszkę, a przy pierwszym logowaniu na urządzeniu ta, która zaszła dalej.
15. **Baza na urządzeniu jest zawsze pierwsza.** Aplikacja działa bez sieci, a konto dogania ją najwyżej raz na minutę i przy wyjściu z aplikacji. Wylogowanie czyści urządzenie dopiero po udanym zapisie na koncie.
16. **Konta na razie wyłączone.** Wystarcza zapis na urządzeniu i kopia w pliku. Kod kont zostaje, włącza go adres w `backend.ts`.
17. **Widżet układa słowa z liter.** Dobra odpowiedź liczy się jak w aplikacji, ale tylko w przegródkach 1–3. Wyższe wymagają pisania.
18. **Pakiety różnej wielkości.** Słowo zna numer swojego pakietu, zamiast wynikać z miejsca na liście. Główna droga to pakiety 1–5, a „większość sytuacji zdrowotnych” jest podzielona na dwa po 500 haseł.
19. **Poziom ekspercki bez kolejności.** Dziedziny nie zależą od siebie, więc pakiety włącza się ręcznie. Nowe słowa przychodzą na zmianę z głównej drogi i z każdego włączonego pakietu. Wstrzymanie pakietu zostawia rozpoczęte fiszki w pudełku.
20. **Pisownia terminów.** Baza trzyma pisownię amerykańską, a brytyjska (anaemia, oedema, tumour) jest zaliczana także wewnątrz wyrażeń. Łącznik, spacja i apostrof nie decydują o wyniku.
21. **Statystyka** pokazuje, jaka część głównej drogi jest utrwalona. Udział w zwykłym tekście, liczony w LeitnerGO, dla terminów medycznych nic nie znaczy.
22. **Osobna aplikacja.** Własny identyfikator, schemat adresów, plik bazy i format kopii, więc obie mogą być na jednym telefonie i nie pomylą postępu.
23. **Ikona:** pudełko na jasnym miętowym tle, z wysuniętą fiszką i małym, stonowanym krzyżem, żeby na telefonie nie mylić jej z LeitnerGO. Krzyż nie jest czerwony, bo czerwony na białym tle jest prawnie zastrzeżony.
