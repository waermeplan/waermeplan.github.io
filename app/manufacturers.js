// Hersteller → Farbe (Liste von Alex freigegeben am 28.12.2026). Nur der Name wird eingefärbt, keine Logos.
// Gegenstück der iOS-App: WaermePlan/Design/ManufacturerColor.swift. Änderungen immer an beiden Stellen machen.

/** Schreibweisen klein, ohne Umlautpunkte und Satzzeichen. Der erste Treffer gilt, Genaueres steht daher oben. */
export const TABLE = [
  // Hebeanlagen und Pumpen
  [["zehnder pumpen"], 0x1473ae],
  [["jung pumpen", "jungpumpen", "jung"], 0x61a544],
  [["grundfos"], 0x003867],
  [["wilo"], 0x009c82],
  [["aco"], 0xe30613],
  [["ksb"], 0x0066b3],
  [["homa"], 0x009ee0],
  // Heizung
  [["viessmann", "viesmann", "vissmann"], 0xff3c10],
  [["weishaupt"], 0xe2001a],
  [["vaillant"], 0x00917e],
  [["buderus"], 0x007bc0],
  [["bosch", "junkers"], 0x007bc0],
  [["wolf"], 0xe10000],
  [["brotje", "broetje"], 0xe30613],
  [["remeha"], 0x004d5a],
  [["elco"], 0xbb3317],
  [["hoval"], 0xe2001a],
  [["kermi"], 0xadce29],
  // Wärmepumpen
  [["stiebel eltron", "stiebel"], 0xff2a0c],
  [["daikin"], 0x44c8f5],
  [["mitsubishi"], 0xe60012],
  [["panasonic"], 0x0048aa],
  [["nibe"], 0xa81a1a],
  [["alpha innotec"], 0x982137],
  [["waterkotte"], 0x2e7d32],
  [["ochsner"], 0xde3314],
  [["novelan"], 0x444444],
  [["lambda"], 0x005081],
  [["samsung"], 0x1428a0],
  [["lg"], 0xea1917],
  [["tecalor"], 0x0c4225],
  [["idm"], 0x4caf50],
  // Lüftung und Solar
  [["zehnder"], 0xe2001a],
  [["helios"], 0xe20018],
  [["maico"], 0x114776],
  [["paradigma"], 0xffe200],
  // Zuletzt, weil „Kessel“ auch ein gewöhnliches Wort ist
  [["kessel"], 0x5c2483],
];
/** Kartenfläche auf Navy bzw. helle Karte; dagegen wird die Lesbarkeit gerechnet. */
const DARK_SURFACE = 0x1f2540, LIGHT_SURFACE = 0xffffff, MIN_CONTRAST = 4.5;

export const normalized = (t) => (t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().split(/[^a-z0-9]+/).filter(Boolean).join(" ");

/** Originalfarbe des Herstellers, null bei unbekannten Herstellern (neutral anzeigen). */
export function brandHex(manufacturer, kind = "") {
  const name = ` ${normalized(manufacturer)} `;
  // Zehnder baut Lüftungen (rot) und Pumpen (blau); bei Hebeanlagen ist die Pumpensparte gemeint.
  if (kind === "Hebeanlage" && name.includes(" zehnder ")) return 0x1473ae;
  return TABLE.find(([names]) => names.some((n) => name.includes(` ${n} `)))?.[1] ?? null;
}

const channels = (hex) => [16, 8, 0].map((s) => ((hex >> s) & 255) / 255);
function luminance(hex) {
  const c = channels(hex).map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
export function contrast(a, b) {
  const x = luminance(a), y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
function hsl(hex) {
  const c = channels(hex), hi = Math.max(...c), lo = Math.min(...c), d = hi - lo, l = (hi + lo) / 2;
  if (d <= 0) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = hi === c[0] ? (c[1] - c[2]) / d + (c[1] < c[2] ? 6 : 0) : hi === c[1] ? (c[2] - c[0]) / d + 2 : (c[0] - c[1]) / d + 4;
  return [h, s, l];
}
function rgb(h, s, l) {
  const a = s * Math.min(l, 1 - l);
  const f = (n) => { const k = (n + h * 2) % 12; return Math.round((l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))) * 255); };
  return (f(0) << 16) | (f(8) << 8) | f(4);
}
/** Nur so weit aufhellen (dunkler Grund) oder abdunkeln (heller Grund), bis die Farbe lesbar ist. */
export function readable(hex, dark) {
  const surface = dark ? DARK_SURFACE : LIGHT_SURFACE;
  let [h, s, l] = hsl(hex), result = hex;
  while (contrast(result, surface) < MIN_CONTRAST && l > 0 && l < 1) {
    l = Math.min(1, Math.max(0, l + (dark ? 0.01 : -0.01)));
    result = rgb(h, s, l);
  }
  return result;
}
export const css = (hex) => "#" + hex.toString(16).padStart(6, "0");
