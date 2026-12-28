// Datenzugriff auf Supabase (dieselbe Datenbank wie die iOS-App). Rechte setzt die Datenbank per RLS durch.
import { SUPABASE_URL, SUPABASE_KEY, APP_URL } from "./config.js";
import * as L from "./logic.js";

export const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "implicit", storageKey: "waermeplan-web-auth" },
});
const BUCKET = "photos";
const PLANT_SELECT = "*, maintenance_entries(*), photos(*), defects(*), appointments(*)";

// ---------- Zentraler Zustand ----------
const listeners = new Set();
export const state = {
  phase: "launching", // launching | signedOut | needsProfile | ready
  email: null, userID: null, registration: null,
  account: { activeMode: null, profiles: {} },
  plants: [], contracts: [], team: [], notes: [], duties: [],
  loading: false, logoURL: null, needsNewPassword: false,
};
export function subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }
export function emit() { for (const fn of listeners) fn(); }
const set = (patch) => { Object.assign(state, patch); emit(); };

export const activeMode = () => state.account.activeMode;
export const activeProfile = () => state.account.profiles[state.account.activeMode] || null;
export const plantById = (id) => state.plants.find((p) => p.id === id);

// ---------- Fehlertexte ----------
export function message(err) {
  if (!err) return "Die Aktion konnte nicht ausgeführt werden. Bitte erneut versuchen.";
  const text = String(err.message || err).trim();
  if (/failed to fetch|networkerror|load failed/i.test(text)) return "Keine Verbindung zum Server. Bitte Internetverbindung prüfen.";
  return text || "Die Aktion konnte nicht ausgeführt werden. Bitte erneut versuchen.";
}
function authMessage(err) {
  const t = String(err?.message || err || "").toLowerCase() + " " + String(err?.code || "").toLowerCase();
  if (t.includes("invalid login") || t.includes("invalid_credentials")) return "E-Mail oder Passwort ist falsch.";
  if (t.includes("email not confirmed") || t.includes("email_not_confirmed")) return "Bitte zuerst die E-Mail-Adresse über den Link in der Bestätigungsmail bestätigen.";
  if (t.includes("already registered") || t.includes("user_already_exists")) return "Für diese E-Mail-Adresse gibt es bereits ein Konto.";
  if (t.includes("password") && t.includes("least")) return "Das Passwort ist zu kurz.";
  if (t.includes("rate limit") || t.includes("over_email_send_rate_limit")) return "Zu viele Versuche. Bitte in ein paar Minuten erneut versuchen.";
  if (t.includes("fetch") || t.includes("network")) return "Keine Verbindung zum Server. Bitte Internetverbindung prüfen.";
  return "Anmeldung fehlgeschlagen. Bitte später erneut versuchen.";
}
/** Ergebnis einer Supabase-Abfrage auspacken; Fehlermeldungen der Datenbankfunktionen sind deutsche Sätze. */
function unwrap({ data, error }) {
  if (error) throw new Error(error.message || "Die Aktion konnte nicht ausgeführt werden.");
  return data;
}
const rpc = async (fn, params) => unwrap(await sb.rpc(fn, params));

// ---------- Anmeldung ----------
const redirect = (recovery) => `${APP_URL}?type=${recovery ? "recovery" : "signup"}`;

export async function start() {
  const { data } = await sb.auth.getSession();
  const session = data?.session;
  if (!session) { set({ phase: "signedOut", email: null, userID: null }); return; }
  state.email = session.user.email || "";
  state.userID = session.user.id;
  const meta = session.user.user_metadata || {};
  state.registration = L.MODES[meta.mode] && meta.name ? { mode: meta.mode, name: meta.name } : null;
  await loadAccount();
}

let started = false;
sb.auth.onAuthStateChange((event) => {
  if (event === "PASSWORD_RECOVERY") set({ needsNewPassword: true });
  if (event === "SIGNED_OUT" && started) resetState();
});
export function markStarted() { started = true; }

export async function signIn(email, password) {
  const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
  if (error) throw new Error(authMessage(error));
  await start();
}
export async function signUp(email, password, registration) {
  if (registration) {
    const msg = L.profileError({ name: registration.name });
    if (msg) throw new Error(msg);
  }
  const { data, error } = await sb.auth.signUp({ email: email.trim(), password,
    options: { data: registration ? { mode: registration.mode, name: registration.name } : undefined, emailRedirectTo: redirect(false) } });
  if (error) throw new Error(authMessage(error));
  if (data.session) { await start(); return "signedIn"; }
  return "confirmationRequired";
}
export async function sendPasswordReset(email) {
  const { error } = await sb.auth.resetPasswordForEmail(email.trim(), { redirectTo: redirect(true) });
  if (error) throw new Error(authMessage(error));
}
export async function updatePassword(pw, again) {
  if (pw.length < 8) throw new Error("Das Passwort muss mindestens 8 Zeichen lang sein.");
  if (pw !== again) throw new Error("Die Passwörter stimmen nicht überein.");
  const { error } = await sb.auth.updateUser({ password: pw });
  if (error) throw new Error(authMessage(error));
  set({ needsNewPassword: false });
}
function resetState() {
  if (state.logoURL) URL.revokeObjectURL(state.logoURL);
  photoURLs.clear();
  set({ phase: "signedOut", email: null, userID: null, registration: null, account: { activeMode: null, profiles: {} },
    plants: [], contracts: [], team: [], notes: [], duties: [], logoURL: null, needsNewPassword: false });
}
export async function signOut() {
  await sb.auth.signOut().catch(() => {});
  resetState();
}

// ---------- Profile ----------
async function loadAccount() {
  const uid = state.userID;
  const accounts = unwrap(await sb.from("accounts").select().eq("user_id", uid));
  const profiles = unwrap(await sb.from("profiles").select().eq("user_id", uid));
  const dict = {};
  for (const p of profiles) dict[p.mode] = p;
  let active = accounts[0]?.active_mode;
  if (active && !dict[active]) active = null;
  if (!active) active = Object.keys(dict).sort()[0] || null;
  state.account = { activeMode: active, profiles: dict };
  if (!active && state.registration) {
    try { await saveProfile({ mode: state.registration.mode, name: state.registration.name }, true); return; } catch { /* Ersteinrichtung von Hand */ }
  }
  if (!state.account.activeMode) { set({ phase: "needsProfile" }); return; }
  set({ phase: "ready" });
  await Promise.all([reloadPlants(), loadLogo()]);
}

const PROFILE_FIELDS = ["mode", "name", "contact", "address", "phone", "contact_email", "logo_path"];
export async function saveProfile(profile, activate) {
  const p = {};
  for (const k of PROFILE_FIELDS) p[k] = typeof profile[k] === "string" ? profile[k].trim() : profile[k] ?? "";
  const msg = L.profileError(p);
  if (msg) throw new Error(msg);
  unwrap(await sb.from("profiles").upsert({ ...p, user_id: state.userID }, { onConflict: "user_id,mode" }));
  state.account.profiles = { ...state.account.profiles, [p.mode]: p };
  if (activate || !state.account.activeMode) await switchMode(p.mode);
  else emit();
}
export async function switchMode(mode) {
  if (!state.account.profiles[mode]) throw new Error("Für diese Zugangsart gibt es noch kein Profil.");
  unwrap(await sb.from("accounts").upsert({ user_id: state.userID, active_mode: mode }, { onConflict: "user_id" }));
  state.account = { ...state.account, activeMode: mode };
  set({ phase: "ready", plants: [], contracts: [], team: [], notes: [], duties: [] });
  await Promise.all([reloadPlants(), loadLogo()]);
}

// ---------- Anlagen ----------
function normalizePlant(p) {
  p.category = L.resolveCategory(p.category, p.kind);
  p.maintenance_entries = (p.maintenance_entries || []).sort((a, b) => b.date.localeCompare(a.date));
  p.photos = (p.photos || []).sort((a, b) => (a.created_at || "").localeCompare(b.created_at || ""));
  p.defects = (p.defects || []).sort(L.defectOrder);
  p.appointments = (p.appointments || []).sort((a, b) => (L.apptStart(a) || 0) - (L.apptStart(b) || 0));
  return p;
}
export async function reloadPlants() {
  const mode = activeMode();
  if (!mode) return;
  set({ loading: true });
  try {
    let loaded = unwrap(await sb.from("plants").select(PLANT_SELECT).eq("scope", mode).eq("owner", state.userID).order("name"));
    if (mode === "business") {
      const shared = unwrap(await sb.from("plants").select(PLANT_SELECT).neq("owner", state.userID).order("name"));
      const own = new Set(loaded.map((p) => p.id));
      loaded = loaded.concat(shared.filter((p) => !own.has(p.id)));
    }
    if (activeMode() !== mode) return;
    state.plants = loaded.map(normalizePlant);
    await reloadCollaboration();
  } finally {
    set({ loading: false });
  }
}
export async function reloadCollaboration() {
  const mode = activeMode();
  const since = L.isoInstant(new Date(Date.now() - 183 * 86400000));
  const [c, t, n, d] = await Promise.all([
    sb.from("contracts").select("*, contract_plants(plant_id)").order("created_at", { ascending: false }),
    sb.from("team_members").select().neq("status", "removed").order("created_at"),
    mode === "business" ? sb.from("technician_notes").select().order("created_at", { ascending: false }) : Promise.resolve({ data: [] }),
    mode === "business" ? sb.from("emergency_duties").select().gte("ends_at", since).order("starts_at") : Promise.resolve({ data: [] }),
  ]);
  if (activeMode() !== mode) return;
  if (!c.error) state.contracts = c.data.map((x) => ({ ...x, plant_ids: (x.contract_plants || []).map((r) => r.plant_id), events: x.events || [] }));
  if (!t.error) state.team = t.data;
  if (!n.error) state.notes = n.data || [];
  if (!d.error) state.duties = d.data || [];
  emit();
}

export function isShared(plant) {
  if (plant.scope !== activeMode()) return true;
  if (!plant.owner || !state.userID) return false;
  return plant.owner !== state.userID;
}
export function isMine(createdBy, authorName) {
  if (createdBy && state.userID) return createdBy === state.userID;
  return !authorName;
}
export const activeContract = (plantID) => state.contracts.find((c) => c.status === "active" && c.plant_ids.includes(plantID));
export function sharedLabel(plant) {
  if (!isShared(plant)) return null;
  const c = activeContract(plant.id);
  if (c && c.contractor === state.userID) return "Kunde: " + (c.customer_name || "unbekannt");
  const t = state.team.find((m) => m.company === plant.owner && m.member === state.userID);
  if (t) return "Firma: " + t.company_name;
  return "Freigegebene Anlage";
}
/** Materialpreise trägt nur ein, wem die Anlage gehört, oder die Fachfirma selbst; Monteure nicht. */
export const managesPrices = (plant) => !isShared(plant) || (!!state.userID && activeContract(plant.id)?.contractor === state.userID);
/** Eigene Einträge und, als Firma, die Einträge der eigenen Monteure (z. B. um Preise zu ergänzen). */
export function canEditEntry(entry, plant) {
  if (isMine(entry.created_by, entry.author_name)) return true;
  return activeMode() === "business" && managesPrices(plant) && !!entry.created_by && activeTeamMembers().some((m) => m.member === entry.created_by);
}
export const propertyGroups = () => L.propertyGroups(state.plants, sharedLabel);
export const activeTeamMembers = () => state.team.filter((m) => m.company === state.userID && m.status === "active" && m.member);
export const myTeams = () => state.team.filter((m) => m.member === state.userID && m.status === "active");
export function allAppointments() {
  return state.plants.flatMap((p) => p.appointments.map((a) => ({ appointment: a, plant: p })))
    .sort((x, y) => (L.apptStart(x.appointment) || 0) - (L.apptStart(y.appointment) || 0));
}
export function proposalsAwaitingMe() {
  const now = new Date();
  return allAppointments().filter(({ appointment: a, plant }) => L.awaitsCustomer(a) && !isShared(plant) && (L.apptEnd(a) || now) >= now);
}

const PLANT_FIELDS = ["id", "scope", "category", "kind", "name", "address", "manufacturer", "model", "serial", "installed", "interval_months", "source",
  "last_maintenance", "notes", "object_name", "mag_pressure", "mag_cap_valve", "control_notes", "job_date", "job_technician", "job_status", "job_member", "owner"];
export async function savePlant(plant) {
  const mode = activeMode();
  if (!mode) throw new Error("Bitte zuerst ein Profil einrichten.");
  const p = {};
  for (const k of PLANT_FIELDS) if (plant[k] !== undefined) p[k] = plant[k];
  for (const k of ["name", "address", "manufacturer", "model", "serial", "installed", "source", "notes", "object_name", "control_notes"]) p[k] = (p[k] || "").trim();
  p.scope = mode;
  p.category = L.resolveCategory(p.category, p.kind);
  p.interval_months = Number(p.interval_months);
  if (!p.last_maintenance) p.last_maintenance = null;
  const mag = String(p.mag_pressure ?? "").trim().replace(",", ".");
  p.mag_pressure = mag === "" ? null : Number(mag);
  p.mag_cap_valve = p.mag_cap_valve ?? null;
  if (!p.owner) delete p.owner;
  const msg = L.plantError(p);
  if (msg) throw new Error(msg);
  const existing = plantById(p.id);
  if (existing && isShared(existing)) throw new Error("Kundenanlagen kann nur der Kunde bearbeiten.");
  unwrap(await sb.from("plants").upsert(p, { onConflict: "id" }));
  await reloadPlants();
}
export async function deletePlant(plant) {
  if (isShared(plant)) throw new Error("Kundenanlagen kann nur der Kunde löschen.");
  unwrap(await sb.from("plants").delete().eq("id", plant.id));
  const paths = plant.photos.map((x) => x.storage_path);
  if (paths.length) await sb.storage.from(BUCKET).remove(paths).catch(() => {});
  await reloadPlants();
}

// ---------- Historie ----------
export async function saveEntry(entry) {
  const e = {
    id: entry.id, plant_id: entry.plant_id, date: entry.date, type: entry.type, work: (entry.work || "").trim(),
    part: (entry.part || "").trim(), part_number: (entry.part_number || "").trim(), part_manufacturer: (entry.part_manufacturer || "").trim(),
    technician: (entry.technician || "").trim(), checklist: entry.checklist || [], protocol: L.encodeProtocol(entry.protocol),
    work_hours: Number(entry.work_hours) || 0, travel_km: Number(entry.travel_km) || 0,
    materials: (entry.materials || []).map((m) => ({ id: m.id, name: m.name.trim(), quantity: Number(m.quantity) || 0, unit: (m.unit || "").trim(), price: Number(m.price) || 0 })),
  };
  if (e.type !== "Wartung") { e.checklist = []; e.protocol = null; }
  if (!L.showsPartFields(e.type)) { e.part = ""; e.part_number = ""; e.part_manufacturer = ""; }
  const msg = L.entryError({ ...e, protocol: entry.protocol && e.protocol ? entry.protocol : null });
  if (msg) throw new Error(msg);
  unwrap(await sb.from("maintenance_entries").upsert(e, { onConflict: "id" }));
  await reloadPlants();
}
export async function deleteEntry(entry) {
  const plant = plantById(entry.plant_id);
  const paths = (plant?.photos || []).filter((x) => x.entry_id === entry.id).map((x) => x.storage_path);
  unwrap(await sb.from("maintenance_entries").delete().eq("id", entry.id));
  if (paths.length) await sb.storage.from(BUCKET).remove(paths).catch(() => {});
  await reloadPlants();
}

// ---------- Einsatzplanung ----------
export async function saveJobPlan(plantID, date, technician, member, status) {
  const name = (technician || "").trim();
  if (name.length > 200) throw new Error("Der Name des Monteurs ist zu lang.");
  if (date && !L.isDay(date)) throw new Error("Das Einsatzdatum ist ungültig.");
  await rpc("job_plan_set", { p_plant: plantID, p_date: date || null, p_technician: name, p_member: member || null, p_status: status });
  await reloadPlants();
}

// ---------- Notdienst ----------
export const canEditDuty = (d) => !d.company || d.company === state.userID;
export function newDuty() {
  const last = state.duties.filter(canEditDuty).map(L.dutyEnd).filter(Boolean).sort((a, b) => b - a)[0];
  const { start, end } = last && last > new Date() ? { start: last, end: new Date(last.getTime() + 7 * 86400000) } : L.suggestedDutyPeriod();
  const first = activeTeamMembers()[0];
  return { id: L.uuid(), company: state.userID, member: first?.member || null, name: first?.name || "", phone: "", starts_at: L.isoInstant(start), ends_at: L.isoInstant(end), notes: "" };
}
export async function saveDuty(duty) {
  const d = { id: duty.id, company: state.userID, member: duty.member || null, name: (duty.name || "").trim(), phone: (duty.phone || "").trim(),
    starts_at: duty.starts_at, ends_at: duty.ends_at, notes: (duty.notes || "").trim() };
  const msg = L.dutyError(d);
  if (msg) throw new Error(msg);
  if (!canEditDuty(duty)) throw new Error("Diesen Notdienst kann nur die Firma ändern.");
  unwrap(await sb.from("emergency_duties").upsert(d, { onConflict: "id" }));
  await reloadCollaboration();
}
export async function deleteDuty(duty) {
  unwrap(await sb.from("emergency_duties").delete().eq("id", duty.id));
  await reloadCollaboration();
}

// ---------- Mängel ----------
export async function saveDefect(defect) {
  const d = { id: defect.id, plant_id: defect.plant_id, title: (defect.title || "").trim(), details: (defect.details || "").trim(), priority: defect.priority,
    status: defect.status, responsible: (defect.responsible || "").trim(), due_date: defect.due_date || null, completed_at: defect.completed_at || null };
  if (d.status === "erledigt") d.completed_at = d.completed_at || new Date().toISOString(); else d.completed_at = null;
  const msg = L.defectError(d);
  if (msg) throw new Error(msg);
  unwrap(await sb.from("defects").upsert(d, { onConflict: "id" }));
  await reloadPlants();
}
export async function deleteDefect(defect) {
  const plant = plantById(defect.plant_id);
  const paths = (plant?.photos || []).filter((x) => x.defect_id === defect.id).map((x) => x.storage_path);
  unwrap(await sb.from("defects").delete().eq("id", defect.id));
  if (paths.length) await sb.storage.from(BUCKET).remove(paths).catch(() => {});
  await reloadPlants();
}

// ---------- Termine ----------
const APPT_FIELDS = ["id", "plant_id", "starts_at", "duration_minutes", "status", "notes", "change_request", "technician", "version"];
export async function saveAppointment(appointment, isNew) {
  let a = { ...appointment, notes: (appointment.notes || "").trim(), technician: (appointment.technician || "").trim(),
    change_request: (appointment.change_request || "").trim(), duration_minutes: Number(appointment.duration_minutes) };
  if (a.status !== "change_requested") a.change_request = "";
  const msg = L.apptError(a, isNew);
  if (msg) throw new Error(msg);
  const plant = plantById(a.plant_id);
  if (!isNew && plant) {
    const old = plant.appointments.find((x) => x.id === a.id);
    if (old) a = L.applyFlow(old, a, !isShared(plant));
  } else if (isNew && plant && isShared(plant)) {
    a.status = "proposed";
  }
  const row = {};
  for (const k of APPT_FIELDS) if (a[k] !== undefined) row[k] = a[k];
  if (isNew) delete row.version;
  unwrap(await sb.from("appointments").upsert(row, { onConflict: "id" }));
  await reloadPlants();
}
export async function respondToAppointment(appointment, status, changeRequest = "") {
  const a = { ...appointment, status };
  a.change_request = status === "change_requested" ? changeRequest.trim() : appointment.change_request;
  if (status === "change_requested" && !a.change_request) throw new Error("Bitte kurz beschreiben, welche Änderung gewünscht ist.");
  await saveAppointment(a, false);
}
export async function deleteAppointment(a) {
  unwrap(await sb.from("appointments").delete().eq("id", a.id));
  await reloadPlants();
}

// ---------- Fotos ----------
export const MAX_PHOTOS = 30;
/** Verkleinert wie die App auf max. 2000 px und speichert als JPEG (Qualität 0,85). */
async function toJpeg(file, maxEdge = 2000, quality = 0.85) {
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) throw new Error("Dieses Bildformat wird nicht unterstützt.");
  const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return await new Promise((res) => canvas.toBlob(res, "image/jpeg", quality));
}
export const galleryPhotos = (plant, g) => plant.photos.filter((x) =>
  (x.entry_id || null) === (g.entryID || null) && (x.defect_id || null) === (g.defectID || null) && (x.gallery || "") === (g.code || ""));

export async function addPhotos(files, plant, g) {
  const existing = galleryPhotos(plant, g).length;
  if (existing + files.length > MAX_PHOTOS) throw new Error("Pro Galerie sind maximal 30 Bilder möglich.");
  const folder = (plant.owner || state.userID).toLowerCase();
  let i = 0;
  for (const file of files) {
    const jpeg = await toJpeg(file);
    if (jpeg.size > 10 * 1024 * 1024) throw new Error("Das Bild ist zu groß (max. 10 MB).");
    const id = L.uuid();
    const path = `${folder}/${plant.scope}/${plant.id.toLowerCase()}/${id}.jpg`;
    const up = await sb.storage.from(BUCKET).upload(path, jpeg, { contentType: "image/jpeg" });
    if (up.error) throw new Error(up.error.message);
    i += 1;
    const name = `Foto ${L.fmtDay(L.today())} ${existing + i}.jpg`;
    const ins = await sb.from("photos").insert({ id, plant_id: plant.id, entry_id: g.entryID || null, defect_id: g.defectID || null, gallery: g.code || "", storage_path: path, name: name.slice(0, 200) });
    if (ins.error) { await sb.storage.from(BUCKET).remove([path]).catch(() => {}); throw new Error(ins.error.message); }
  }
  await reloadPlants();
}
const photoURLs = new Map();
/** Bild als Objekt-URL (privater Speicher, daher Download mit Anmeldung). */
export async function photoURL(photo) {
  if (photoURLs.has(photo.id)) return photoURLs.get(photo.id);
  const { data, error } = await sb.storage.from(BUCKET).download(photo.storage_path);
  if (error) throw new Error("Das Foto konnte nicht geladen werden.");
  const url = URL.createObjectURL(data);
  photoURLs.set(photo.id, url);
  return url;
}
export async function deletePhoto(photo) {
  const plant = plantById(photo.plant_id);
  if (plant && isShared(plant)) throw new Error("Fotos an Kundenanlagen kann nur der Kunde löschen.");
  unwrap(await sb.from("photos").delete().eq("id", photo.id));
  await sb.storage.from(BUCKET).remove([photo.storage_path]).catch(() => {});
  photoURLs.delete(photo.id);
  await reloadPlants();
}

// ---------- Firmenlogo ----------
export async function loadLogo() {
  const path = activeProfile()?.logo_path;
  if (state.logoURL) URL.revokeObjectURL(state.logoURL);
  state.logoURL = null;
  if (path) {
    const { data } = await sb.storage.from(BUCKET).download(path);
    if (data) state.logoURL = URL.createObjectURL(data);
  }
  emit();
}
export async function setLogo(file) {
  const profile = activeProfile();
  if (!profile) throw new Error("Bitte zuerst ein Profil einrichten.");
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) throw new Error("Dieses Bildformat wird nicht unterstützt.");
  const scale = Math.min(1, 1000 / bitmap.width, 500 / bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale); canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const png = file.type === "image/png";
  const blob = await new Promise((res) => canvas.toBlob(res, png ? "image/png" : "image/jpeg", 0.9));
  if (blob.size > 5 * 1024 * 1024) throw new Error("Das Logo ist zu groß (max. 5 MB).");
  const path = `${state.userID.toLowerCase()}/logo/${L.uuid()}.${png ? "png" : "jpg"}`;
  const up = await sb.storage.from(BUCKET).upload(path, blob, { contentType: png ? "image/png" : "image/jpeg" });
  if (up.error) throw new Error(up.error.message);
  const old = profile.logo_path;
  try { await saveProfile({ ...profile, logo_path: path }, false); }
  catch (e) { await sb.storage.from(BUCKET).remove([path]).catch(() => {}); throw e; }
  if (old) await sb.storage.from(BUCKET).remove([old]).catch(() => {});
  await loadLogo();
}
export async function removeLogo() {
  const profile = activeProfile();
  if (!profile?.logo_path) return;
  const old = profile.logo_path;
  await saveProfile({ ...profile, logo_path: "" }, false);
  await sb.storage.from(BUCKET).remove([old]).catch(() => {});
  await loadLogo();
}

// ---------- Verträge ----------
export async function createContract(title, content, shareContact) {
  const t = title.trim();
  if (!t || t.length > 200) throw new Error("Bitte eine Vertragsbezeichnung angeben (max. 200 Zeichen).");
  if (content.length > 10000) throw new Error("Der Vertragsinhalt ist zu lang (max. 10.000 Zeichen).");
  const rows = await rpc("contract_create", { p_title: t, p_content: content.trim(), p_share_contact: shareContact });
  if (!rows?.[0]) throw new Error("Die Anfrage konnte nicht angelegt werden.");
  await reloadCollaboration();
  return rows[0];
}
export async function newContractCode(id) { const code = await rpc("contract_new_code", { p_id: id }); await reloadCollaboration(); return code; }
export async function previewContract(code) {
  if (!L.codeLooksValid(code)) throw new Error("Bitte den zwölfstelligen Freigabecode eingeben, z. B. 7KRM-4DWP-X9FH.");
  const rows = await rpc("contract_preview", { p_code: code });
  if (!rows?.[0]) throw new Error("Zu diesem Code gibt es keine offene Anfrage. Er ist falsch, abgelaufen oder wurde schon verwendet.");
  return rows[0];
}
export async function acceptContract(code, plantIDs, shareContact) {
  if (plantIDs.length < 1 || plantIDs.length > 100) throw new Error("Bitte 1 bis 100 Anlagen auswählen.");
  await rpc("contract_accept", { p_code: code, p_scope: activeMode(), p_plants: plantIDs, p_share_contact: shareContact });
  await reloadPlants();
}
export async function setContractPlants(id, plantIDs) { await rpc("contract_set_plants", { p_id: id, p_plants: plantIDs }); await reloadPlants(); }
export async function revokeContract(id) { await rpc("contract_revoke", { p_id: id }); await reloadPlants(); }
export async function terminateContract(id, date, note) { await rpc("contract_terminate", { p_id: id, p_date: date || null, p_note: note.trim() }); await reloadPlants(); }
export async function withdrawContract(id) { await rpc("contract_withdraw", { p_id: id }); await reloadPlants(); }

// ---------- Team und Hinweise ----------
export async function inviteTeamMember(name) {
  const rows = await rpc("team_invite", { p_name: name.trim() });
  if (!rows?.[0]) throw new Error("Die Einladung konnte nicht angelegt werden.");
  await reloadCollaboration();
  return rows[0];
}
export async function newTeamCode(id) { const code = await rpc("team_new_code", { p_id: id }); await reloadCollaboration(); return code; }
export async function previewTeam(code) {
  if (!L.codeLooksValid(code)) throw new Error("Bitte den zwölfstelligen Code eingeben, z. B. 7KRM-4DWP-X9FH.");
  const rows = await rpc("team_preview", { p_code: code });
  if (!rows?.[0]) throw new Error("Zu diesem Code gibt es keine offene Einladung. Er ist falsch, abgelaufen oder wurde schon verwendet.");
  return rows[0];
}
export async function joinTeam(code) { await rpc("team_join", { p_code: code }); await reloadPlants(); }
export async function removeTeamMember(id) { await rpc("team_remove", { p_id: id }); await reloadPlants(); }
export async function sendNote(teamMemberID, plantID, body) {
  const text = body.trim();
  if (text.length < 1 || text.length > 2000) throw new Error("Bitte einen Hinweis mit höchstens 2000 Zeichen eingeben.");
  await rpc("note_send", { p_team_member: teamMemberID, p_plant: plantID || null, p_body: text });
}
export async function deleteNote(id) {
  unwrap(await sb.from("technician_notes").delete().eq("id", id));
  state.notes = state.notes.filter((n) => n.id !== id);
  emit();
}

// ---------- Konto löschen ----------
export async function deleteAccount() {
  const files = await rpc("my_storage_paths");
  const paths = (files || []).map((f) => f.path);
  for (let i = 0; i < paths.length; i += 100) {
    const r = await sb.storage.from(BUCKET).remove(paths.slice(i, i + 100));
    if (r.error) throw new Error("Die Fotos konnten nicht gelöscht werden. Bitte später erneut versuchen.");
  }
  const { error } = await sb.rpc("delete_my_account");
  if (error) throw new Error("Das Konto konnte nicht gelöscht werden. Bitte später erneut versuchen.");
  await sb.auth.signOut({ scope: "local" }).catch(() => {});
  resetState();
}
