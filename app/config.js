// Öffentliche Verbindungsdaten (Publishable Key, für Browser und App gedacht). Zugriffsrechte setzt die Datenbank per RLS durch.
export const SUPABASE_URL = "https://jkbrjuyugocjaadpjvme.supabase.co";
export const SUPABASE_KEY = "sb_publishable_o_JWj0-rIXfVN3cZO8zCMA_QNtU0JUC";
// Adresse der Web-App für Links in Bestätigungs- und Passwort-Mails. Ergibt sich aus der aktuellen Adresse,
// daher klappt ein Umzug auf eine eigene Domain ohne Änderung (die neue Adresse muss in Supabase als Redirect-URL eingetragen sein).
export const APP_URL = location.origin + location.pathname.replace(/[^/]*$/, "");
// Öffentliche Seiten (Datenschutz, Impressum, Hilfe).
export const SITE_URL = new URL("../", APP_URL).href;
