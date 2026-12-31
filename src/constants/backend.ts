/**
 * Konta są wyłączone: bez adresu aplikacja zapisuje postęp tylko na urządzeniu i nie pokazuje logowania.
 * Jak je włączyć: docs/KONTA.md. Klucz jest publiczny: dostępu do danych pilnują reguły
 * w bazie (supabase/migrations). Zmienne środowiskowe służą do podpięcia innego serwera w testach.
 */
export const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
export const SUPABASE_KEY = process.env.EXPO_PUBLIC_SUPABASE_KEY ?? '';
