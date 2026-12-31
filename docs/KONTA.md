# Konta: co trzeba ustawić w panelu Supabase

**Konta są wyłączone** (decyzja 16): postęp zapisuje się tylko na urządzeniu. LeitnerGoMedi nie ma jeszcze swojego projektu Supabase i nie może używać projektu LeitnerGO, bo mieszałby się postęp z obu aplikacji. Żeby włączyć konta: załóż nowy projekt, wykonaj `supabase/migrations`, wpisz adres i klucz publiczny w `src/constants/backend.ts` i zrób poniższe kroki. `<projekt>` to identyfikator nowego projektu.

## 1. Poczta z kodem

Wbudowana poczta Supabase wysyła wyłącznie na adresy członków zespołu, kilka maili na godzinę, a w nowym darmowym projekcie nie pozwala zmienić treści maila. Dlatego potrzebny jest własny serwer SMTP.

Bez własnej domeny: Gmail z hasłem aplikacji. Brevo podmienia nadawcę z gmail.com na swój adres i samo nazywa to rozwiązaniem tymczasowym, a takie maile mogą trafiać do spamu. Gmail pozwala wysłać do 500 maili dziennie, nowe konto może mieć mniejszy limit. Przed publikacją w sklepach lepiej kupić domenę i przejść na Resend albo Brevo.

1. Załóż osobne konto Gmail dla aplikacji (odbiorcy widzą ten adres), włącz w nim weryfikację dwuetapową i utwórz [hasło aplikacji](https://myaccount.google.com/apppasswords).
2. Supabase → [Authentication → SMTP](https://supabase.com/dashboard/project/<projekt>/auth/smtp): włącz własny SMTP i wpisz:

   | Pole | Wartość |
   |---|---|
   | Sender email | adres konta Gmail |
   | Sender name | `LeitnerGoMedi` |
   | Host | `smtp.gmail.com` |
   | Port | `465` |
   | Username | adres konta Gmail |
   | Password | hasło aplikacji, bez spacji |

3. [Authentication → Emails → Templates](https://supabase.com/dashboard/project/<projekt>/auth/templates): w szablonach **Magic link or OTP** i **Confirm sign up** ustaw temat `Hasło do LeitnerGoMedi: {{ .Token }}` i treść:

   ```html
   <p>Twoje jednorazowe hasło do LeitnerGoMedi:</p>
   <h2>{{ .Token }}</h2>
   <p>Jeśli to nie Ty, zignoruj tę wiadomość.</p>
   ```

   Oba są potrzebne: nowa osoba dostaje drugi, powracająca pierwszy.

## 2. Google

1. [Google Cloud Console](https://console.cloud.google.com/auth/clients) → nowy klient OAuth typu **Web application**. Jako Authorized redirect URI wpisz `https://<projekt>.supabase.co/auth/v1/callback`.
2. Supabase → Authentication → Sign In / Providers → Google: włącz i wklej Client ID oraz Client Secret. Przycisk w aplikacji pojawi się sam.
3. Authentication → URL Configuration → Redirect URLs: dodaj `leitnergomedi://**`, a na czas testów także `exp://**` (Expo Go) i `http://localhost:8083/**` (przeglądarka). Dwa ostatnie usuń przed publikacją.

## Sprawdzenie

Ustawienia → Zaloguj się. Zrób kilka fiszek, wyloguj się i zaloguj ponownie: postęp ma wrócić.
