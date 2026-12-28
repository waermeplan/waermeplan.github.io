// Fachlogik der Web-App, 1:1 aus der iOS-App (Models/ und Logic/) übernommen.
// Datumswerte als „yyyy-MM-dd“, Zeitpunkte als UTC-ISO, Anzeige in deutscher Zeit (Europe/Berlin).

export const TZ = "Europe/Berlin";

// ---------- Zugangsarten ----------
export const MODES = {
  business: { label: "Fachfirma", initials: "FF", icon: "wrench", nameLabel: "Name der Fachfirma", summary: "Für Betriebe, die Anlagen ihrer Kunden warten." },
  private: { label: "Privat", initials: "PR", icon: "house", nameLabel: "Dein Name", summary: "Für die eigenen Anlagen im Haus oder in der Wohnung." },
  property_management: { label: "Hausverwaltung", initials: "HV", icon: "building", nameLabel: "Name der Hausverwaltung", summary: "Für Verwaltungen mit Anlagen in mehreren Objekten." },
};
export const MODE_KEYS = ["business", "private", "property_management"];
/** Einsatzplanung und Mängelübersicht nur für Fachfirma und Hausverwaltung (Entscheidung 08.12.2026). */
export const usesJobPlanning = (mode) => mode !== "private";
export const planningTitle = (mode) => (usesJobPlanning(mode) ? "Planung" : "Termine");

// ---------- Wartungsbereiche ----------
export const CATEGORIES = {
  heating: { label: "Heizungswartung", short: "Heizung", icon: "flame", color: "#FB923C", deep: "#E11D48",
    kinds: ["Gasheizung", "Ölheizung", "Wärmepumpe", "Pelletheizung", "Fernwärme", "Sonstige"] },
  sanitary: { label: "Sanitärwartung", short: "Sanitär", icon: "drop", color: "#38BDF8", deep: "#4F46E5",
    kinds: ["Enthärtungsanlage", "Feinfilter", "Trinkwasserstation", "Hebeanlage", "Fettabscheider"] },
  ventilation: { label: "Lüftungswartung", short: "Lüftung", icon: "wind", color: "#2DD4BF", deep: "#0891B2",
    kinds: ["Lüftungsanlage", "Zentrale Lüftungsanlage", "Dezentrale Lüftungsanlage", "Abluftanlage"] },
  solar: { label: "Solarwartung", short: "Solar", icon: "sun", color: "#FACC15", deep: "#EA580C",
    kinds: ["Solarthermie", "Photovoltaikanlage", "Batteriespeicher"] },
};
export const CATEGORY_KEYS = ["heating", "sanitary", "ventilation", "solar"];
export function resolveCategory(category, kind) {
  if (category === "sanitary" && kind === "Lüftungsanlage") return "ventilation";
  return CATEGORIES[category] ? category : "heating";
}

// ---------- Datum ----------
const dayFmt = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" });
export const today = (now = new Date()) => dayFmt.format(now);
export const dayOf = (date) => dayFmt.format(date);
export function isDay(s) {
  if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}
export function fmtDay(s) {
  if (!isDay(s)) return "–";
  const [y, m, d] = s.split("-");
  return `${d}.${m}.${y}`;
}
const dtFmt = new Intl.DateTimeFormat("de-DE", { timeZone: TZ, weekday: "short", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
export function parseInstant(s) {
  if (!s) return null;
  const d = new Date(String(s).replace(" ", "T"));
  return isNaN(d) ? null : d;
}
export function fmtDateTime(value) {
  const d = value instanceof Date ? value : parseInstant(value);
  return d ? dtFmt.format(d).replace(",", ",") + " Uhr" : "–";
}
const partFmt = (opts) => new Intl.DateTimeFormat("de-DE", { timeZone: TZ, ...opts });
export const dayNumber = (d) => (d ? partFmt({ day: "numeric" }).format(d) : "–");
export const monthShort = (d) => (d ? partFmt({ month: "short" }).format(d).replace(".", "").toUpperCase() : "");
export function addDays(s, n) {
  const [y, m, d] = s.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  return dt.toISOString().slice(0, 10);
}
export function daysBetween(a, b) {
  const pa = a.split("-").map(Number), pb = b.split("-").map(Number);
  return Math.round((Date.UTC(pb[0], pb[1] - 1, pb[2]) - Date.UTC(pa[0], pa[1] - 1, pa[2])) / 86400000);
}
/** Versatz von Berlin gegenüber UTC in Minuten zu einem Zeitpunkt. */
function berlinOffset(date) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: TZ, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" })
    .formatToParts(date).map((p) => [p.type, p.value]));
  const asUTC = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour % 24, +parts.minute, +parts.second);
  return Math.round((asUTC - date.getTime()) / 60000);
}
/** „2026-12-15T09:00“ in deutscher Zeit → Date. */
export function berlinLocalToDate(local) {
  if (!local) return null;
  const [d, t = "00:00"] = local.split("T");
  const [y, m, day] = d.split("-").map(Number);
  const [hh, mm] = t.split(":").map(Number);
  if ([y, m, day, hh, mm].some((x) => isNaN(x))) return null;
  const guess = Date.UTC(y, m - 1, day, hh, mm);
  let off = berlinOffset(new Date(guess));
  let result = guess - off * 60000;
  off = berlinOffset(new Date(result));
  result = guess - off * 60000;
  return new Date(result);
}
/** Date → „2026-12-15T09:00“ in deutscher Zeit (für <input type=datetime-local>). */
export function dateToBerlinLocal(date) {
  if (!date) return "";
  const shifted = new Date(date.getTime() + berlinOffset(date) * 60000);
  return shifted.toISOString().slice(0, 16);
}
export const isoInstant = (date) => date.toISOString();

// ---------- Zahlen ----------
const euroFmt = new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" });
const numFmt = new Intl.NumberFormat("de-DE", { maximumFractionDigits: 2 });
export const euro = (v) => euroFmt.format(Number(v) || 0);
export const num = (v) => numFmt.format(Number(v) || 0);
export const anlagen = (n) => (n === 1 ? "1 Anlage" : `${n} Anlagen`);
export function duration(min) {
  const h = Math.floor(min / 60), m = min % 60;
  if (h === 0) return `${m} Min.`;
  return m === 0 ? `${h} Std.` : `${h} Std. ${m} Min.`;
}
export const uuid = () => crypto.randomUUID();

// ---------- Fälligkeit ----------
export const STATUS = {
  overdue: { label: "Überfällig", rank: 0, color: "var(--red)" },
  dueSoon: { label: "Bald fällig", rank: 1, color: "var(--amber)" },
  onSchedule: { label: "Im Plan", rank: 2, color: "var(--green)" },
  open: { label: "Termin offen", rank: 3, color: "var(--grey)" },
};
export function nextDue(plant) {
  const dates = (plant.maintenance_entries || []).filter((e) => e.type === "Wartung").map((e) => e.date);
  if (plant.last_maintenance) dates.push(plant.last_maintenance);
  const valid = dates.filter(isDay).sort();
  if (!valid.length) return null;
  const [y, m, d] = valid[valid.length - 1].split("-").map(Number);
  const total = (m - 1) + Number(plant.interval_months || 12);
  const ty = y + Math.floor(total / 12), tm = total % 12;
  const last = new Date(Date.UTC(ty, tm + 1, 0)).getUTCDate();
  return `${ty}-${String(tm + 1).padStart(2, "0")}-${String(Math.min(d, last)).padStart(2, "0")}`;
}
export function dueStatus(due, now = today()) {
  if (!isDay(due)) return "open";
  const days = daysBetween(now, due);
  if (days < 0) return "overdue";
  if (days <= 30) return "dueSoon";
  return "onSchedule";
}
export const plantStatus = (p) => dueStatus(nextDue(p));
export function sortByDue(plants) {
  return [...plants].sort((a, b) => {
    const ra = STATUS[plantStatus(a)].rank, rb = STATUS[plantStatus(b)].rank;
    if (ra !== rb) return ra - rb;
    return (nextDue(a) || "9999").localeCompare(nextDue(b) || "9999");
  });
}

// ---------- Einträge ----------
export const ENTRY_TYPES = ["Wartung", "Teileaustausch", "Reparatur", "Prüfung"];
export const showsPartFields = (type) => type !== "Prüfung";

export const CHECKLISTS = {
  heating: ["Sichtprüfung der gesamten Anlage durchgeführt", "Wärmeerzeuger und relevante Bauteile gereinigt", "Anlagendruck und Dichtheit geprüft",
    "Regelung, Sicherheitseinrichtungen und Fühler geprüft", "Filter beziehungsweise Schmutzfänger geprüft", "Messwerte und Funktion dokumentiert"],
  sanitary: ["Sichtprüfung und Dichtheitskontrolle durchgeführt", "Filter, Siebe oder Kartuschen geprüft", "Anlage gereinigt und hygienisch kontrolliert",
    "Armaturen, Ventile und Sicherheitseinrichtungen geprüft", "Wasserwerte beziehungsweise Funktion dokumentiert"],
  ventilation: ["Filter geprüft, gereinigt oder gewechselt", "Wärmetauscher und Geräteinnenraum gereinigt", "Kondensatablauf geprüft",
    "Zu- und Abluftventile kontrolliert", "Luftmengen und Anlagenfunktion geprüft", "Regelung und Betriebswerte dokumentiert"],
  solar: ["Module beziehungsweise Kollektoren sichtgeprüft", "Befestigungen, Leitungen und Anschlüsse geprüft", "Wechselrichter, Pumpe oder Speicherfunktion geprüft",
    "Betriebswerte und Ertrag kontrolliert", "Schutz- und Sicherheitseinrichtungen geprüft", "Ergebnis der Wartung dokumentiert"],
};
export const newChecklist = (category) => CHECKLISTS[category].map((label, i) => ({ id: `${category}-${i + 1}`, label, done: false }));

// ---------- Protokolle (Vorlagen 1:1 aus der Webapp) ----------
export const PROTOCOLS = {
  heating: { title: "Wartungsprotokoll Heizung", checks: ["Wärmeerzeuger und Anschlüsse – Sichtzustand / Dichtheit", "Wärmetauscher – Zustand / Reinigung",
    "Heizkreispumpen und Armaturen – Funktion", "Anlagendruck / Druckhaltung", "Regelung, Fühler und Heizkurve", "Sicherheitseinrichtungen nach Herstellerunterlagen",
    "Filter / Schmutzfänger, sofern vorhanden", "Brenner und Verbrennung, sofern vorhanden", "Abgasweg / Kondensatablauf, sofern vorhanden", "Funktionsprüfung / Betriebszustand"],
    values: ["Anlagendruck (bar)", "Vorlauftemperatur (°C)", "Rücklauftemperatur (°C)", "Betriebsstunden (h)", "Brennerstarts / Zählerstand",
      "Abgastemperatur (°C), sofern zutreffend", "CO (ppm), sofern zutreffend", "CO₂ (%), sofern zutreffend", "O₂ (%), sofern zutreffend",
      "MAG-Vordruck (bar)", "MAG-Kappenventil vorhanden (ja / nein)"] },
  heat_pump: { title: "Wartungsprotokoll Wärmepumpe", checks: ["Innen- / Außeneinheit – Sichtzustand", "Wärmequelle / Wärmeübertrager – Zustand",
    "Luftwege / Ventilator, sofern vorhanden", "Kondensatablauf / Abtauung, sofern vorhanden", "Hydraulische Anschlüsse – Dichtheit", "Anlagendruck / Heizkreispumpen",
    "Filter / Schmutzfänger", "Regelung / Sensorik / Fehlerspeicher", "Funktionsprüfung / Betriebszustand"],
    values: ["Anlagendruck (bar)", "Vorlauftemperatur (°C)", "Rücklauftemperatur (°C)", "Außentemperatur (°C)", "Betriebsstunden Verdichter (h)", "Verdichterstarts",
      "Wärmemengenzähler (kWh)", "Stromzähler (kWh)", "MAG-Vordruck (bar)", "MAG-Kappenventil vorhanden (ja / nein)"] },
  solar_thermal: { title: "Wartungsprotokoll Solarthermie", checks: ["Kollektoren / Befestigung – Sichtzustand", "Rohrleitungen / Anschlüsse – Sichtzustand und Dichtheit",
    "Dämmung / Fühlerleitungen", "Solarflüssigkeit – Zustand und Messwerte", "Solarkreisdruck / Druckhaltung", "Solarpumpe / Durchfluss", "Regelung / Temperaturfühler",
    "Sicherheitseinrichtungen nach Herstellerunterlagen", "Speicher / Wärmetauscher – Funktion"],
    values: ["Solarkreisdruck (bar)", "Kollektortemperatur (°C)", "Speichertemperatur (°C)", "Durchfluss (l/min)", "Frostschutztemperatur (°C)", "pH-Wert Solarflüssigkeit",
      "Wärmeertrag / Zählerstand (kWh)", "MAG-Vordruck (bar)", "MAG-Kappenventil vorhanden (ja / nein)"] },
  photovoltaic: { title: "Wartungsprotokoll Photovoltaik", checks: ["Module / Befestigung – Sichtzustand", "Leitungen / Anschlüsse – Sichtzustand",
    "Wechselrichter – Zustand / Betriebsanzeige", "Lüftungsöffnungen / Kühlung, sofern vorhanden", "Fehlerspeicher / Monitoring",
    "Schutz- und Sicherheitseinrichtungen laut Prüfgrundlage", "Ertrag / Betriebsverhalten"],
    values: ["Installierte Leistung (kWp)", "Wechselrichter – Hersteller / Modell", "Gesamtertrag (kWh)", "Ertrag im Bezugszeitraum (kWh)", "Bezugszeitraum / Messbedingungen",
      "Fehlercode / Ereignisnummer", "Verweis auf separates elektrisches Prüfprotokoll"] },
  battery: { title: "Wartungsprotokoll Batteriespeicher", checks: ["Speichergehäuse / Module – Sichtzustand", "Aufstellbereich / Lüftung", "Leitungen / Anschlüsse – Sichtzustand",
    "Batteriemanagement / Statusanzeigen", "Fehlerspeicher / Monitoring", "Schutz- und Sicherheitseinrichtungen laut Hersteller", "Lade- / Entladefunktion laut Hersteller"],
    values: ["Speicherkapazität laut Typenschild (kWh)", "Ladezustand (%)", "Batterietemperatur (°C)", "Zyklen / Zählerstand", "Softwarestand / Fehlercode",
      "Verweis auf separates elektrisches Prüfprotokoll"] },
  ventilation: { title: "Wartungsprotokoll Lüftungsanlage", checks: ["Gerät / Gehäuse – Sichtzustand und Sauberkeit", "Zu- / Abluftfilter – Zustand / Wechsel",
    "Ventilatoren – Zustand / Funktion", "Wärme- / Enthalpietauscher, sofern vorhanden", "Kondensatablauf / Siphon, sofern vorhanden", "Zu- / Abluftventile und Außenluftdurchlässe",
    "Regelung / Sensoren / Fehlermeldungen", "Luftmengen / Betriebsstufen", "Funktionsprüfung / Geräuschentwicklung"],
    values: ["Filtertyp / Filterklasse Zuluft", "Filtertyp / Filterklasse Abluft", "Datum Filterwechsel", "Zuluftvolumenstrom gesamt (m³/h)", "Abluftvolumenstrom gesamt (m³/h)",
      "Zulufttemperatur (°C)", "Ablufttemperatur (°C)", "Betriebsstunden (h)"] },
  sanitary: { title: "Wartungsprotokoll Sanitäranlage", checks: ["Anlage / Anschlüsse – Sichtzustand und Dichtheit", "Armaturen / Absperrungen – Funktion",
    "Filter / Siebe – Zustand, sofern vorhanden", "Reinigung / hygienischer Zustand laut Hersteller", "Druckminderer, sofern vorhanden",
    "Sicherheitseinrichtungen nach Herstellerunterlagen", "Funktionsprüfung / Betriebszustand"],
    values: ["Ruhedruck (bar)", "Fließdruck (bar)", "Filtertyp / Einsatz", "Datum Filterwechsel / Rückspülung", "Wassertemperatur (°C)", "Weitere Messwerte mit Einheit / Messstelle"] },
  softener: { title: "Wartungsprotokoll Enthärtungsanlage", checks: ["Anlage / Schlauchverbindungen – Sichtzustand und Dichtheit",
    "Rohwasser- / Weichwasserhärte gemessen und dokumentiert", "Steuerung / Härteeinstellungen abgeglichen", "Salzbehälter – Füllstand und Zustand",
    "Soleeinrichtung / Regenerationsfunktion nach Hersteller", "Wasserzähler / Durchflussanzeige", "Ablauf / Kanalanschluss – Zustand", "Fehlerspeicher / Warnmeldungen",
    "Hygienischer Zustand / Wartungsmaßnahmen laut Hersteller"],
    values: ["Rohwasserhärte (°dH)", "Weichwasserhärte vor Verschneidung (°dH), sofern messbar", "Wasserhärte nach Verschneidung (°dH)", "Eingestellte Zielhärte (°dH)",
      "Ruhedruck (bar)", "Fließdruck (bar)", "Salzvorrat / nachgefüllte Menge (kg)", "Zählerstand Regenerationen", "Zählerstand Weichwassermenge (m³)"] },
  lifting: { title: "Wartungsprotokoll Hebeanlage", checks: ["Behälter, Deckel und Anschlüsse – Sichtzustand / Dichtheit", "Behälter und Pumpen – Reinigungszustand",
    "Pumpe(n) – Funktion und Laufverhalten", "Niveausteuerung / Schaltpunkte", "Rückflussverhinderer und Absperrarmaturen", "Be- und Entlüftung", "Schaltgerät und Anzeigen",
    "Alarmfunktion / Störmeldung", "Probelauf / Automatikbetrieb"],
    values: ["Anzahl Pumpen", "Betriebsstunden Pumpe 1 (h)", "Betriebsstunden Pumpe 2 (h)", "Schaltspiele / Zählerstand", "Stromaufnahme Pumpe 1 (A)", "Stromaufnahme Pumpe 2 (A)",
      "Einschaltpegel (mm)", "Ausschaltpegel (mm)", "Alarmpegel (mm)"] },
  grease: { title: "Wartungsprotokoll Fettabscheider", checks: ["Behälter / Innenwandflächen – Sichtzustand", "Zulauf, Ablauf und Einbauteile",
    "Schlammfang und Abscheider – Reinigungszustand", "Deckel und Dichtungen", "Be- und Entlüftung", "Entleerung / Entsorgung dokumentiert", "Wiederbefüllung dokumentiert",
    "Probenahmeeinrichtung, sofern vorhanden", "Warneinrichtung / Schichtdickenmessung, sofern vorhanden", "Pumpen / elektrische Einrichtungen, sofern vorhanden"],
    values: ["Nenngröße (NS)", "Fettschichtdicke (cm)", "Schlammhöhe (cm)", "Entsorgte Menge (m³)", "Datum letzte Entleerung", "Entsorgungsunternehmen",
      "Entsorgungsnachweis / Belegnummer"] },
};
const KIND_PROTOCOL = { Hebeanlage: "lifting", Fettabscheider: "grease", "Enthärtungsanlage": "softener", "Wärmepumpe": "heat_pump", Solarthermie: "solar_thermal",
  Photovoltaikanlage: "photovoltaic", Batteriespeicher: "battery", Gasheizung: "heating", "Ölheizung": "heating", Pelletheizung: "heating", "Fernwärme": "heating",
  Feinfilter: "sanitary", Trinkwasserstation: "sanitary", "Lüftungsanlage": "ventilation", "Zentrale Lüftungsanlage": "ventilation",
  "Dezentrale Lüftungsanlage": "ventilation", Abluftanlage: "ventilation" };
const CATEGORY_PROTOCOL = { heating: "heating", sanitary: "sanitary", ventilation: "ventilation", solar: "solar_thermal" };
export const protocolKindFor = (plant) => KIND_PROTOCOL[plant.kind] || CATEGORY_PROTOCOL[plant.category] || "heating";
export function newProtocol(kind, reference = "") {
  const def = PROTOCOLS[kind];
  const p = { version: 1, kind, checks: def.checks.map((label, i) => ({ id: `${kind}-${i}`, label, status: "offen", note: "" })),
    values: def.values.map((label) => ({ label, value: "" })), result: "", defects: "", actions: "", operator: "", reference };
  if (kind === "heating") p.exhaustMeasurement = { result: "", notes: "" };
  return p;
}
export const CHECK_STATUS = [
  { v: "offen", label: "Offen", short: "Offen", color: "var(--grey)" },
  { v: "in Ordnung", label: "In Ordnung", short: "i. O.", color: "var(--green)" },
  { v: "Mangel", label: "Mangel", short: "Mangel", color: "var(--red)" },
  { v: "nicht zutreffend", label: "Nicht zutreffend", short: "n. z.", color: "var(--accent)" },
];
export const RESULTS = [
  { v: "", label: "Bitte bewerten" },
  { v: "ohne festgestellte Mängel", label: "Ohne festgestellte Mängel" },
  { v: "Mängel festgestellt", label: "Mängel festgestellt" },
  { v: "nicht abgeschlossen", label: "Nicht abgeschlossen" },
];
export const resultLabel = (v) => (RESULTS.find((r) => r.v === v) || RESULTS[0]).label;
export const EXHAUST = [
  { v: "", label: "Nicht erfasst / nicht zutreffend" },
  { v: "bestanden", label: "Bestanden" },
  { v: "nachgestellt", label: "Nachgestellt" },
];
export const statusLabel = (v) => (CHECK_STATUS.find((s) => s.v === v) || CHECK_STATUS[0]).label;
export const canBeDefectFree = (p) => !p.checks.some((c) => c.status === "offen" || c.status === "Mangel");
export const defectCount = (p) => p.checks.filter((c) => c.status === "Mangel").length;
export const openCount = (p) => p.checks.filter((c) => c.status === "offen").length;

export const SIG = { width: 600, height: 200, maxStrokes: 60, maxPoints: 1200 };
export function signatureValid(s) {
  if (!s || !s.name?.trim() || s.name.length > 200 || !s.strokes?.length || s.strokes.length > SIG.maxStrokes) return false;
  const pts = s.strokes.reduce((n, st) => n + st.length, 0);
  if (pts > SIG.maxPoints || !parseInstant(s.signedAt)) return false;
  return s.strokes.every((st) => st.length && st.every((p) => p.length === 2 && p[0] >= 0 && p[0] <= SIG.width && p[1] >= 0 && p[1] <= SIG.height));
}

export function protocolError(p) {
  if (!p.checks.length || p.checks.length > 30) return "Das Protokoll braucht mindestens einen Prüfpunkt.";
  if (p.checks.some((c) => (c.note || "").length > 1000)) return "Eine Bemerkung ist zu lang (max. 1000 Zeichen).";
  if (p.values.length > 30 || p.values.some((v) => (v.value || "").length > 300)) return "Ein Messwert ist zu lang (max. 300 Zeichen).";
  if ((p.defects || "").length > 4000 || (p.actions || "").length > 4000) return "Mängel oder Maßnahmen sind zu lang (max. 4000 Zeichen).";
  if ((p.operator || "").length > 200 || (p.reference || "").length > 500) return "Betreiber oder Prüfgrundlage ist zu lang.";
  if (p.result === "ohne festgestellte Mängel" && !canBeDefectFree(p)) return "„Ohne festgestellte Mängel“ geht nur, wenn kein Prüfpunkt offen oder als Mangel markiert ist.";
  if (p.exhaustMeasurement && (p.exhaustMeasurement.notes || "").length > 4000) return "Die Bemerkung zur Abgasmessung ist zu lang.";
  const s = p.signatures;
  if (s?.customer && !signatureValid(s.customer)) return "Die Unterschrift des Kunden ist unvollständig.";
  if (s?.contractor && !signatureValid(s.contractor)) return "Die Unterschrift der Fachfirma ist unvollständig.";
  return null;
}

/** Protokoll für die Datenbank wie `MaintenanceProtocol.encode`. */
export function encodeProtocol(p) {
  if (!p) return null;
  const out = { version: p.version || 1, kind: p.kind, checks: p.checks, values: p.values, result: p.result || "", defects: p.defects || "",
    actions: p.actions || "", operator: p.operator || "", reference: p.reference || "" };
  if (p.kind === "heating" && p.exhaustMeasurement) out.exhaustMeasurement = { result: p.exhaustMeasurement.result || "", notes: p.exhaustMeasurement.notes || "" };
  if (p.signatures && (p.signatures.customer || p.signatures.contractor)) {
    out.signatures = {};
    if (p.signatures.customer) out.signatures.customer = p.signatures.customer;
    if (p.signatures.contractor) out.signatures.contractor = p.signatures.contractor;
  }
  return out;
}

export const hasPrices = (e) => (e.materials || []).some((m) => Number(m.price) > 0);
export const materialTotal = (e) => (e.materials || []).reduce((s, m) => s + (Number(m.quantity) || 0) * (Number(m.price) || 0), 0);

export function entryError(e) {
  if (!isDay(e.date)) return "Bitte ein gültiges Datum wählen.";
  if ((e.checklist || []).length > 30) return "Die Checkliste ist zu lang.";
  if ((e.work || "").length > 5000) return "Die Beschreibung ist zu lang.";
  if ([e.part, e.part_number, e.part_manufacturer, e.technician].some((x) => (x || "").length > 200)) return "Eine Angabe ist zu lang.";
  const h = Number(e.work_hours), km = Number(e.travel_km);
  if (isNaN(h) || h < 0 || h > 24) return "Die Arbeitszeit muss zwischen 0 und 24 Stunden liegen.";
  if (isNaN(km) || km < 0 || km > 2000) return "Die Anfahrt muss zwischen 0 und 2000 km liegen.";
  if ((e.materials || []).length > 50) return "Höchstens 50 Materialpositionen sind möglich.";
  for (const m of e.materials || []) {
    if (!m.name.trim()) return "Bitte jede Materialposition benennen.";
    if (m.name.length > 200 || (m.unit || "").length > 20) return "Eine Materialangabe ist zu lang.";
    const q = Number(m.quantity), p = Number(m.price);
    if (isNaN(q) || q < 0 || q > 100000 || isNaN(p) || p < 0 || p > 1000000) return "Menge oder Preis einer Materialposition ist ungültig.";
  }
  if (e.protocol) return protocolError(e.protocol);
  return null;
}

export function plantError(p) {
  if (!p.name.trim() || !p.manufacturer.trim() || !p.model.trim()) return "Bitte Bezeichnung, Hersteller und Modell ausfüllen.";
  const iv = Number(p.interval_months);
  if (!Number.isInteger(iv) || iv < 1 || iv > 120) return "Das Wartungsintervall muss zwischen 1 und 120 Monaten liegen.";
  if (!CATEGORIES[p.category]?.kinds.includes(p.kind)) return "Bitte einen gültigen Wartungsbereich und Anlagentyp auswählen.";
  if (p.last_maintenance && !isDay(p.last_maintenance)) return "Das Datum der letzten Wartung ist ungültig.";
  if (p.mag_pressure != null && !(p.mag_pressure >= 0 && p.mag_pressure <= 20)) return "Der MAG-Vordruck muss eine Zahl zwischen 0 und 20 bar sein, z. B. 1,5.";
  if ((p.object_name || "").length > 200) return "Der Objektname ist zu lang (max. 200 Zeichen).";
  if ((p.control_notes || "").length > 4000) return "Die Beschreibung der Steuerung ist zu lang (max. 4000 Zeichen).";
  return null;
}

// ---------- MAG ----------
const MAG_KINDS = ["Solarthermie", "Trinkwasserstation"];
export const usesMAG = (p) => p.category === "heating" || MAG_KINDS.includes(p.kind);
export const showsMAG = (p) => usesMAG(p) || p.mag_pressure != null || p.mag_cap_valve != null;

// ---------- Objekte (Haus / Wohnung), wie `PropertyGroups` der iOS-App ----------
/** Später einzeln freischaltbar (In-App-Kauf); heute für alle frei. */
export const PROPERTY_OVERVIEW_UNLOCKED = true;
export const NO_PROPERTY = "Ohne Objekt";
const normText = (t) => (t || "").toLowerCase().replaceAll("straße", "str").replaceAll("strasse", "str").split(/[^\p{L}\p{N}]+/u).filter(Boolean).join(" ");
const deCompare = (a, b) => a.localeCompare(b, "de", { numeric: true });
export function propertyGroups(plants, origin = () => null) {
  const owner = (p) => p.owner || "";
  const namesAt = new Map();
  for (const p of plants) {
    const n = normText(p.object_name), a = normText(p.address);
    if (!n || !a) continue;
    const k = owner(p) + "|" + a;
    if (!namesAt.has(k)) namesAt.set(k, new Set());
    namesAt.get(k).add(n);
  }
  const groups = new Map();
  for (const p of plants) {
    const n = normText(p.object_name), a = normText(p.address);
    const names = namesAt.get(owner(p) + "|" + a);
    const id = n ? `${owner(p)}|n|${n}` : names?.size === 1 ? `${owner(p)}|n|${[...names][0]}` : `${owner(p)}|a|${a}`;
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id).push(p);
  }
  return [...groups].map(([id, list]) => {
    const address = list.map((p) => p.address).find(Boolean) || "";
    const title = list.map((p) => p.object_name).find(Boolean) || address || NO_PROPERTY;
    const ranks = Object.keys(STATUS);
    return { id, title, address: address === title ? "" : address, origin: origin(list[0]), plants: [...list].sort((x, y) => deCompare(x.name, y.name)),
      status: list.map(plantStatus).sort((x, y) => ranks.indexOf(x) - ranks.indexOf(y))[0],
      nextDue: list.map(nextDue).filter(Boolean).sort()[0] || null,
      openDefects: list.reduce((s, p) => s + p.defects.filter(isOpenDefect).length, 0) };
  }).sort((x, y) => (x.title === NO_PROPERTY) - (y.title === NO_PROPERTY) || deCompare(x.title, y.title));
}
export const propertyNames = (plants) => [...new Set(plants.map((p) => p.object_name).filter(Boolean))].sort(deCompare);

// ---------- Notdienst ----------
export const dutyStart = (d) => parseInstant(d.starts_at);
export const dutyEnd = (d) => parseInstant(d.ends_at);
export const dutyCurrent = (d, now = new Date()) => { const s = dutyStart(d), e = dutyEnd(d); return !!s && !!e && s <= now && now < e; };
export const dutyPast = (d, now = new Date()) => (dutyEnd(d) || new Date(0)) <= now;
/** Nächster Montag 8 Uhr (Berliner Zeit) für eine Woche. */
export function suggestedDutyPeriod(now = new Date()) {
  let day = today(now);
  for (let i = 0; i < 8; i++) {
    const at = berlinLocalToDate(day + "T08:00");
    if (new Date(day + "T12:00:00Z").getUTCDay() === 1 && at > now) return { start: at, end: berlinLocalToDate(addDays(day, 7) + "T08:00") };
    day = addDays(day, 1);
  }
  return { start: now, end: new Date(now.getTime() + 7 * 86400000) };
}
export function dutyError(d) {
  if (!(d.name || "").trim()) return "Bitte angeben, wer Notdienst hat.";
  if (d.name.length > 200 || (d.phone || "").length > 80) return "Name oder Telefonnummer ist zu lang.";
  if ((d.notes || "").length > 1000) return "Der Hinweis ist zu lang (max. 1000 Zeichen).";
  const s = dutyStart(d), e = dutyEnd(d);
  if (!s || !e) return "Bitte Beginn und Ende angeben.";
  if (e <= s) return "Das Ende muss nach dem Beginn liegen.";
  if (e - s > 62 * 86400000) return "Ein Notdienst darf höchstens zwei Monate dauern.";
  return null;
}
/** Hinweistext in den letzten 24 Stunden vor und während des Dienstes. */
export function dutyReminder(d, userID, now = new Date()) {
  const mine = d.member && d.member === userID, s = dutyStart(d);
  if (!s) return null;
  if (dutyCurrent(d, now)) return mine ? "Du hast gerade Notdienst" : null;
  if (s > now && s - now <= 86400000) return mine ? "Dein Notdienst beginnt bald" : "Notdienst beginnt bald: " + d.name;
  return null;
}

export function profileError(p) {
  const name = (p.name || "").trim();
  if (!name) return "Bitte einen Namen angeben.";
  if (name.length > 200) return "Der Name darf höchstens 200 Zeichen lang sein.";
  if ((p.contact || "").length > 200 || (p.phone || "").length > 80 || (p.address || "").length > 500) return "Eine Angabe ist zu lang.";
  const mail = (p.contact_email || "").trim();
  if (mail && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail)) return "Bitte eine gültige Kontakt-E-Mail eingeben.";
  return null;
}

// ---------- Mängel ----------
export const PRIORITIES = [{ v: "niedrig", label: "Niedrig", rank: 2 }, { v: "mittel", label: "Mittel", rank: 1 }, { v: "hoch", label: "Hoch", rank: 0 }];
export const DEFECT_STATUS = [{ v: "offen", label: "Offen" }, { v: "in_bearbeitung", label: "In Bearbeitung" }, { v: "erledigt", label: "Erledigt" }];
export const prioLabel = (v) => (PRIORITIES.find((p) => p.v === v) || PRIORITIES[1]).label;
export const defectStatusLabel = (v) => (DEFECT_STATUS.find((p) => p.v === v) || DEFECT_STATUS[0]).label;
export const isOpenDefect = (d) => d.status !== "erledigt";
export const isOverdueDefect = (d) => isOpenDefect(d) && isDay(d.due_date) && d.due_date < today();
export function defectOrder(a, b) {
  if (isOpenDefect(a) !== isOpenDefect(b)) return isOpenDefect(a) ? -1 : 1;
  const ra = (PRIORITIES.find((p) => p.v === a.priority) || PRIORITIES[1]).rank, rb = (PRIORITIES.find((p) => p.v === b.priority) || PRIORITIES[1]).rank;
  if (ra !== rb) return ra - rb;
  return (a.due_date || "9999").localeCompare(b.due_date || "9999");
}
export function defectError(d) {
  if (!d.title.trim()) return "Bitte den Mangel kurz benennen.";
  if (d.title.length > 200 || (d.responsible || "").length > 200) return "Eine Angabe ist zu lang (max. 200 Zeichen).";
  if ((d.details || "").length > 4000) return "Die Beschreibung ist zu lang (max. 4000 Zeichen).";
  if (d.due_date && !isDay(d.due_date)) return "Das Fälligkeitsdatum ist ungültig.";
  return null;
}

// ---------- Einsatzplanung ----------
export const JOB_STATUS = [{ v: "geplant", label: "Geplant", icon: "calendar" }, { v: "unterwegs", label: "Unterwegs", icon: "car" }, { v: "erledigt", label: "Erledigt", icon: "check" }];
export const jobLabel = (v) => (JOB_STATUS.find((j) => j.v === v) || JOB_STATUS[0]).label;

// ---------- Termine ----------
export const APPT_STATUS = [
  { v: "proposed", label: "Vorgeschlagen", color: "var(--accent)" },
  { v: "confirmed", label: "Bestätigt", color: "var(--green)" },
  { v: "change_requested", label: "Änderung angefragt", color: "var(--amber)" },
  { v: "cancelled", label: "Abgesagt", color: "var(--grey)" },
];
export const apptStatus = (v) => APPT_STATUS.find((s) => s.v === v) || APPT_STATUS[0];
export const isFromContractor = (a) => !!(a.author_name || "");
export const awaitsCustomer = (a) => isFromContractor(a) && a.status === "proposed";
export const apptStart = (a) => parseInstant(a.starts_at);
export const apptEnd = (a) => { const s = apptStart(a); return s ? new Date(s.getTime() + (a.duration_minutes || 60) * 60000) : null; };
export const apptActive = (a) => a.status !== "cancelled";
export function apptError(a, isNew, now = new Date()) {
  const start = apptStart(a);
  if (!start) return "Bitte Datum und Uhrzeit angeben.";
  const dur = Number(a.duration_minutes);
  if (!(dur >= 15 && dur <= 480)) return "Dauer zwischen 15 und 480 Minuten angeben.";
  if ((a.notes || "").length > 2000 || (a.change_request || "").length > 2000) return "Hinweise dürfen höchstens 2000 Zeichen enthalten.";
  if ((a.technician || "").length > 200) return "Der Name des Monteurs ist zu lang.";
  if (start.getTime() > now.getTime() + 732 * 86400000) return "Bitte einen Termin innerhalb der nächsten zwei Jahre wählen.";
  if (isNew && start <= now) return "Bitte einen zukünftigen Termin wählen.";
  return null;
}
/** Wie `AppointmentFlow.apply` bzw. der Trigger `appointments_flow`. */
export function applyFlow(old, next, actorIsOwner) {
  const result = { ...next };
  const timeChanged = next.starts_at !== old.starts_at || Number(next.duration_minutes) !== Number(old.duration_minutes);
  result.version = timeChanged ? (old.version || 1) + 1 : (old.version || 1);
  if (!isFromContractor(old)) return result;
  if (actorIsOwner) {
    if (timeChanged || next.notes !== old.notes || next.technician !== old.technician) throw new Error("Zeit und Hinweise legt die Fachfirma fest. Bitte eine Änderung anfragen.");
    if (next.status !== old.status) {
      if (next.status === "proposed") throw new Error("Ein Termin kann nicht auf „vorgeschlagen“ zurückgesetzt werden.");
      if (old.status === "cancelled") throw new Error("Der Termin ist abgesagt.");
    }
    if (next.status !== "change_requested") result.change_request = old.change_request || "";
  } else {
    if (next.status !== old.status && (next.status === "confirmed" || next.status === "change_requested")) throw new Error("Bestätigen oder Änderungen anfragen kann nur der Kunde.");
    result.change_request = old.change_request || "";
    if (timeChanged) { result.status = "proposed"; result.change_request = ""; }
  }
  return result;
}
export function reminderText(a, now = new Date()) {
  if (a.status !== "confirmed") return null;
  const s = apptStart(a);
  if (!s) return null;
  const sec = (s - now) / 1000;
  if (sec < 0) return null;
  if (sec <= 3600) return "Termin innerhalb der nächsten Stunde";
  if (sec <= 86400) return "Termin innerhalb der nächsten 24 Stunden";
  return null;
}

// ---------- Kalenderdatei und E-Mail ----------
const stamp = (d) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const icsEscape = (t) => t.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
function fold(line) {
  const enc = new TextEncoder();
  let out = "", cur = "";
  for (const ch of line) {
    if (enc.encode(cur + ch).length > 74) { out += cur + "\r\n "; cur = ""; }
    cur += ch;
  }
  return out + cur;
}
export function ics(a, plant, now = new Date()) {
  const start = apptStart(a), end = apptEnd(a);
  if (!start) return null;
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Waerme Wasser Luft Solar Plan//DE", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "BEGIN:VEVENT",
    `UID:${a.id.toLowerCase()}@waermeplan`, `DTSTAMP:${stamp(now)}`, `DTSTART:${stamp(start)}`, `DTEND:${stamp(end)}`, `SUMMARY:${icsEscape(`Wartung ${plant.name}`)}`];
  if (plant.address) lines.push(`LOCATION:${icsEscape(plant.address)}`);
  const desc = [a.notes, a.technician ? `Monteur: ${a.technician}` : "", `${plant.kind} · ${plant.manufacturer} ${plant.model}`].filter(Boolean).join("\n");
  lines.push(`DESCRIPTION:${icsEscape(desc)}`);
  lines.push(`STATUS:${a.status === "confirmed" ? "CONFIRMED" : a.status === "cancelled" ? "CANCELLED" : "TENTATIVE"}`);
  lines.push("END:VEVENT", "END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}
export function mailURL(a, plant, sender) {
  const verb = a.status === "confirmed" ? "bestätigen" : "erinnern an";
  let body = `Guten Tag,\n\nhiermit ${verb} wir den Wartungstermin für ${plant.name}.\n\n`;
  body += `Termin: ${fmtDateTime(apptStart(a))}\nDauer: ca. ${a.duration_minutes} Minuten\n`;
  if (plant.address) body += `Ort: ${plant.address}\n`;
  if (a.technician) body += `Monteur: ${a.technician}\n`;
  if (a.notes) body += `Hinweis: ${a.notes}\n`;
  body += `\nFreundliche Grüße\n${sender}`;
  return `mailto:?subject=${encodeURIComponent(`Wartungstermin ${plant.name}`)}&body=${encodeURIComponent(body)}`;
}
export function safeFileName(name) {
  const r = name.replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/Ä/g, "Ae").replace(/Ö/g, "Oe").replace(/Ü/g, "Ue").replace(/ß/g, "ss");
  const j = r.split(/[^A-Za-z0-9]+/).filter(Boolean).join("-");
  return j ? j.slice(0, 60) : "Anlage";
}

// ---------- Verträge und Codes ----------
export const CONTRACT_STATUS = { pending: "Anfrage offen", active: "Aktiv", revoked: "Zugriff entzogen", terminated: "Gekündigt", withdrawn: "Beendet" };
export const contractExpired = (c, now = new Date()) => c.status === "pending" && c.invite_expires_at && parseInstant(c.invite_expires_at) <= now;
export const contractStatusLabel = (c) => (contractExpired(c) ? "Code abgelaufen" : CONTRACT_STATUS[c.status] || c.status);
const CODE_ALPHA = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const normalizeCode = (raw) => (raw || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
export function codeLooksValid(raw) {
  const n = normalizeCode(raw);
  return (n.length === 12 && [...n].every((c) => CODE_ALPHA.includes(c))) || n.length === 48;
}
export function formatCode(raw) {
  const n = normalizeCode(raw);
  return n.length === 12 ? `${n.slice(0, 4)}-${n.slice(4, 8)}-${n.slice(8)}` : n;
}
export const TEAM_STATUS = { invited: "Eingeladen", active: "Aktiv", removed: "Entfernt" };
export const teamExpired = (t, now = new Date()) => t.status === "invited" && t.invite_expires_at && parseInstant(t.invite_expires_at) <= now;

// ---------- Anlagen-Link (QR-Code wie in der iOS-App) ----------
export const plantLink = (id) => `waermeplan://anlage/${id.toLowerCase()}`;
