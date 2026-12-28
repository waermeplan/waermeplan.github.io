// Einstieg der Web-App: Anmeldung, Layout mit Seitenleiste, Übersicht, Anlagenliste, Planung und Profil.
import { html, render, useState, useEffect, useStore, Icon, CategoryIcon, StatusBadge, Pill, Maker, Brand, Empty, Info, Card, Modal,
  Text, Area, Check, Segmented, attempt, confirmDialog, showError, toast, navigate, useRoute, Link, PageHead } from "./ui.js";
import * as L from "./logic.js";
import * as D from "./data.js";
import { SITE_URL } from "./config.js";
import { PlantDetail, PlantEditModal, AppointmentRow, DefectRow, JobRow } from "./plant.js";
import { PropertyCard, PropertyList, PropertyDetail } from "./property.js";
import { DutyPage, DutyBanner } from "./duty.js";
import { ContractsPage, ContractDetail, TeamPage, TechnicianNotesCard } from "./collab.js";

// ---------- Darstellung ----------
const APPEARANCES = [
  { v: "colorful", label: "Farbig", summary: "Dunkles Navy mit Farbverläufen (Standard)." },
  { v: "light", label: "Hell", summary: "Helle Flächen, gleiche Farbakzente." },
  { v: "system", label: "Wie System", summary: "Folgt dem Betriebssystem: dunkelgrau im Dunkelmodus, hell im Hellmodus." },
];
const getAppearance = () => localStorage.getItem("appearance") || "colorful";
function applyAppearance(v) { document.documentElement.dataset.theme = v; }
applyAppearance(getAppearance());

// ---------- Anmeldung ----------
function AuthScreen() {
  const [register, setRegister] = useState(false);
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [mode, setMode] = useState("business");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [info, setInfo] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    setInfo(null);
    if (register) {
      if (pw.length < 8) return showError("Das Passwort muss mindestens 8 Zeichen lang sein.");
      if (pw !== pw2) return showError("Die Passwörter stimmen nicht überein.");
      if (!name.trim()) return showError(`Bitte ${L.MODES[mode].nameLabel} angeben.`);
    }
    await attempt(setBusy, async () => {
      if (register) {
        const r = await D.signUp(email, pw, { mode, name: name.trim() });
        if (r === "confirmationRequired") {
          setInfo("Wir haben dir eine Bestätigungsmail geschickt. Nach der Bestätigung kannst du dich anmelden, in der App oder hier im Browser.");
          setRegister(false);
        }
      } else {
        await D.signIn(email, pw);
      }
    });
  };
  const reset = async () => {
    if (!email.includes("@")) return showError("Bitte zuerst die E-Mail-Adresse eingeben.");
    await attempt(setBusy, async () => {
      await D.sendPasswordReset(email);
      setInfo("Falls ein Konto existiert, kommt gleich eine E-Mail zum Zurücksetzen des Passworts.");
    });
  };

  return html`<div class="auth" data-theme="colorful">
    <div class="auth-hero">
      <${Brand} />
      <h1>Alle Anlagen.<br />Alle Termine.<br />Ein Plan.</h1>
      <div class="auth-cats">${L.CATEGORY_KEYS.map((c) => html`<${CategoryIcon} category=${c} size=${48} />`)}</div>
      <p>Wartung von Heizung, Sanitär, Lüftung und Solar im Blick, für Fachfirmen, Privathaushalte und Hausverwaltungen. Dasselbe Konto funktioniert in der iPhone-App und hier im Browser.</p>
    </div>
    <form class="auth-card card" onSubmit=${submit}>
      <${Segmented} value=${register} onChange=${(v) => { setRegister(v); setInfo(null); }} options=${[{ v: false, label: "Anmelden" }, { v: true, label: "Registrieren" }]} />
      <${Text} label="E-Mail" type="email" value=${email} onInput=${setEmail} autocomplete="username" required />
      <${Text} label="Passwort" type="password" value=${pw} onInput=${setPw} autocomplete=${register ? "new-password" : "current-password"} required />
      ${register && html`
        <${Text} label="Passwort wiederholen" type="password" value=${pw2} onInput=${setPw2} autocomplete="new-password" hint="Mindestens 8 Zeichen." required />
        <div class="field-label">Ich nutze WärmePlan als</div>
        <div class="mode-choice">${L.MODE_KEYS.map((m) => html`
          <button type="button" class=${"mode-option" + (mode === m ? " on" : "")} onClick=${() => setMode(m)}>
            <${Icon} name=${L.MODES[m].icon} size=${22} />
            <span><strong>${L.MODES[m].label}</strong><small>${L.MODES[m].summary}</small></span>
            <span class="radio">${mode === m && html`<${Icon} name="check" size=${14} />`}</span>
          </button>`)}</div>
        <${Text} label=${L.MODES[mode].nameLabel} value=${name} onInput=${setName} autocomplete=${mode === "private" ? "name" : "organization"} required
          hint="Weitere Zugänge kannst du später im Profil ergänzen." />`}
      <button class="btn primary big" type="submit" disabled=${busy || !email || !pw}>${busy ? "Bitte warten …" : register ? "Konto anlegen" : "Anmelden"}</button>
      ${!register && html`<button type="button" class="btn link" onClick=${reset} disabled=${busy}>Passwort vergessen?</button>`}
      ${info && html`<p class="notice"><${Icon} name="mail" /> ${info}</p>`}
      ${register && html`<p class="muted small">Mit dem Anlegen des Kontos gilt die <a href=${SITE_URL + "datenschutz.html"} target="_blank" rel="noopener">Datenschutzerklärung</a>.</p>`}
      <p class="muted small legal"><a href=${SITE_URL + "support.html"} target="_blank" rel="noopener">Hilfe</a> · <a href=${SITE_URL + "datenschutz.html"} target="_blank" rel="noopener">Datenschutz</a> · <a href=${SITE_URL + "impressum.html"} target="_blank" rel="noopener">Impressum</a></p>
    </form>
  </div>`;
}

function NewPasswordModal() {
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [busy, setBusy] = useState(false);
  const save = () => attempt(setBusy, async () => { await D.updatePassword(pw, pw2); toast("Das neue Passwort ist gespeichert."); });
  return html`<${Modal} title="Neues Passwort festlegen" busy=${busy} onClose=${() => { D.state.needsNewPassword = false; D.emit(); }}
    footer=${html`<button class="btn primary" disabled=${busy || !pw} onClick=${save}>Passwort speichern</button>`}>
    <p class="muted">Du bist über den Link aus der E-Mail angemeldet. Lege jetzt ein neues Passwort fest.</p>
    <${Text} label="Neues Passwort" type="password" value=${pw} onInput=${setPw} autocomplete="new-password" hint="Mindestens 8 Zeichen." />
    <${Text} label="Passwort wiederholen" type="password" value=${pw2} onInput=${setPw2} autocomplete="new-password" />
  </${Modal}>`;
}

// ---------- Profil anlegen / bearbeiten ----------
export function ProfileForm({ initial, modeLocked, onSave, onCancel, saveLabel = "Sichern", initialSetup = false }) {
  const [p, setP] = useState({ mode: "business", name: "", contact: "", address: "", phone: "", contact_email: "", ...initial });
  const [busy, setBusy] = useState(false);
  const up = (k) => (v) => setP({ ...p, [k]: v });
  return html`<div class="form">
    <div class="field-label">Zugangsart</div>
    ${modeLocked ? html`<p class="mode-locked"><${Icon} name=${L.MODES[p.mode].icon} /> ${L.MODES[p.mode].label}</p>`
      : html`<div class="mode-choice">${L.MODE_KEYS.map((m) => html`
        <button type="button" class=${"mode-option" + (p.mode === m ? " on" : "")} onClick=${() => setP({ ...p, mode: m })}>
          <${Icon} name=${L.MODES[m].icon} size=${22} /><span><strong>${L.MODES[m].label}</strong><small>${L.MODES[m].summary}</small></span>
          <span class="radio">${p.mode === m && html`<${Icon} name="check" size=${14} />`}</span></button>`)}</div>`}
    <div class="grid2">
      <${Text} label=${L.MODES[p.mode].nameLabel} value=${p.name} onInput=${up("name")} required />
      ${p.mode !== "private" ? html`<${Text} label="Ansprechpartner" value=${p.contact} onInput=${up("contact")} />` : html`<span></span>`}
      <${Area} label="Anschrift" value=${p.address} onInput=${up("address")} rows=${2} />
      <div><${Text} label="Telefon" type="tel" value=${p.phone} onInput=${up("phone")} />
        <${Text} label="Kontakt-E-Mail (optional)" type="email" value=${p.contact_email} onInput=${up("contact_email")} /></div>
    </div>
    <div class="form-actions">
      ${onCancel && html`<button class="btn ghost" onClick=${onCancel}>${initialSetup ? "Abmelden" : "Abbrechen"}</button>`}
      <button class="btn primary" disabled=${busy || !p.name.trim()} onClick=${() => attempt(setBusy, () => onSave(p))}>${saveLabel}</button>
    </div>
  </div>`;
}
function ProfileSetup() {
  return html`<div class="setup"><div class="card setup-card">
    <${Brand} />
    <h1>Zugang einrichten</h1>
    <p class="muted">Wähle, wie du WärmePlan nutzt. Weitere Zugänge kannst du später im Profil ergänzen; die Daten bleiben je Zugang getrennt.</p>
    <${ProfileForm} initialSetup=${true} saveLabel="Weiter" onSave=${(p) => D.saveProfile(p, true)} onCancel=${() => D.signOut()} />
  </div></div>`;
}

// ---------- Layout ----------
function Sidebar({ route }) {
  const s = useStore();
  const mode = D.activeMode();
  const profile = D.activeProfile();
  const activeContracts = s.contracts.filter((c) => c.status === "active").length;
  const proposals = D.proposalsAwaitingMe().length;
  const items = [
    { to: "/", icon: "grid", label: "Übersicht" },
    { to: "/anlagen", icon: "list", label: "Anlagen", badge: s.plants.length || null },
    ...(L.PROPERTY_OVERVIEW_UNLOCKED ? [{ to: "/objekte", icon: "building", label: "Objekte" }] : []),
    { to: "/planung", icon: "calendar", label: L.planningTitle(mode), badge: proposals || null, hot: proposals > 0 },
    { to: "/vertraege", icon: "doc", label: "Wartungsverträge", badge: activeContracts || null },
    ...(mode === "business" ? [{ to: "/notdienst", icon: "phone", label: "Notdienst" }] : []),
    ...(mode === "business" ? [{ to: "/team", icon: "users", label: "Team und Monteure" }] : []),
    { to: "/profil", icon: "user", label: "Profil" },
  ];
  const isActive = (to) => (to === "/" ? route === "/" : route === to || route.startsWith(to + "/") || (to === "/anlagen" && route.startsWith("/anlage/")) || (to === "/objekte" && route.startsWith("/objekt/")) || (to === "/vertraege" && route.startsWith("/vertrag/")));
  return html`<aside class="sidebar">
    <${Brand} />
    <div class="side-profile">
      <span class="avatar">${L.MODES[mode]?.initials}</span>
      <div><strong>${profile?.name}</strong><small>${L.MODES[mode]?.label}</small></div>
    </div>
    <nav>${items.map((it) => html`<a href=${"#" + it.to} class=${isActive(it.to) ? "active" : ""}>
      <${Icon} name=${it.icon} /><span>${it.label}</span>${it.badge && html`<em class=${it.hot ? "hot" : ""}>${it.badge}</em>`}</a>`)}</nav>
    <div class="side-foot">
      <small title=${s.email}>${s.email}</small>
      <button class="btn ghost small" onClick=${async () => { if (await confirmDialog("Wirklich abmelden?", { ok: "Abmelden" })) D.signOut(); }}><${Icon} name="logout" /> Abmelden</button>
    </div>
  </aside>`;
}

function Shell() {
  const route = useRoute();
  const s = useStore();
  let page;
  const [, seg, id] = route.split("?")[0].split("/");
  if (route === "/") page = html`<${Dashboard} />`;
  else if (seg === "anlagen") page = html`<${PlantList} category=${new URLSearchParams(route.split("?")[1] || "").get("bereich")} />`;
  else if (seg === "anlage") page = html`<${PlantDetail} id=${id} />`;
  else if (seg === "objekte" && L.PROPERTY_OVERVIEW_UNLOCKED) page = html`<${PropertyList} />`;
  else if (seg === "objekt" && L.PROPERTY_OVERVIEW_UNLOCKED) page = html`<${PropertyDetail} id=${decodeURIComponent(id || "")} />`;
  else if (seg === "notdienst" && D.activeMode() === "business") page = html`<${DutyPage} />`;
  else if (seg === "planung") page = html`<${Planning} />`;
  else if (seg === "vertraege") page = html`<${ContractsPage} />`;
  else if (seg === "vertrag") page = html`<${ContractDetail} id=${id} />`;
  else if (seg === "team" && D.activeMode() === "business") page = html`<${TeamPage} />`;
  else if (seg === "profil") page = html`<${ProfilePage} />`;
  else page = html`<${Empty} icon="search" title="Seite nicht gefunden"><${Link} to="/" cls="btn primary">Zur Übersicht</${Link}></${Empty}>`;
  return html`<div class="shell">
    <${Sidebar} route=${route.split("?")[0]} />
    <main class="main">${s.loading && html`<div class="loadbar"></div>`}${page}</main>
  </div>`;
}

// ---------- Übersicht ----------
function StatTile({ title, value, color, icon, to }) {
  return html`<a class="stat" href=${to ? "#" + to : null} style=${`--c:${color}`}>
    <div class="stat-top"><strong>${value}</strong><span class="stat-icon"><${Icon} name=${icon} /></span></div><span class="stat-label">${title}</span></a>`;
}
export function ReminderNotice() {
  useStore();
  const [now, setNow] = useState(new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 60000); return () => clearInterval(t); }, []);
  const items = D.allAppointments().map((x) => ({ ...x, text: L.reminderText(x.appointment, now) })).filter((x) => x.text);
  if (!items.length) return null;
  return html`<div class="banner amber"><strong><${Icon} name="bell" /> Anstehende Wartungstermine</strong>
    ${items.map((x) => html`<a href=${"#/anlage/" + x.plant.id}>${x.text}: ${x.plant.name} · ${L.fmtDateTime(L.apptStart(x.appointment))}</a>`)}</div>`;
}
export function ProposalsCard() {
  useStore();
  const items = D.proposalsAwaitingMe();
  if (!items.length) return null;
  return html`<div class="banner accent"><strong><${Icon} name="calendar" /> ${items.length === 1 ? "1 Terminvorschlag wartet auf dich" : `${items.length} Terminvorschläge warten auf dich`}</strong>
    ${items.map((x) => html`<a href=${"#/anlage/" + x.plant.id}>${x.appointment.author_name}: ${x.plant.name} · ${L.fmtDateTime(L.apptStart(x.appointment))}</a>`)}</div>`;
}

export function PlantTable({ plants, limit, empty }) {
  if (!plants.length) return empty || null;
  const rows = limit ? plants.slice(0, limit) : plants;
  return html`<div class="table-wrap"><table class="table">
    <thead><tr><th>Anlage</th><th>Standort</th><th>Hersteller / Modell</th><th>Nächste Wartung</th><th>Status</th></tr></thead>
    <tbody>${rows.map((p) => {
      const due = L.nextDue(p), label = D.sharedLabel(p);
      return html`<tr class="clickable" onClick=${() => navigate("/anlage/" + p.id)}>
        <td><div class="cell-main"><${CategoryIcon} category=${p.category} size=${34} /><div><a href=${"#/anlage/" + p.id} onClick=${(e) => e.stopPropagation()}><strong>${p.name}</strong></a>
          <small>${L.CATEGORIES[p.category].short} · ${p.kind}</small>${label && html`<small class="accent"><${Icon} name="users" size=${12} /> ${label}</small>`}</div></div></td>
        <td>${p.address || html`<span class="muted">–</span>`}</td>
        <td><${Maker} plant=${p} /> ${p.model}${p.serial && html`<small>SN ${p.serial}</small>`}</td>
        <td>${L.fmtDay(due)}</td>
        <td><${StatusBadge} status=${L.dueStatus(due)} />${p.defects.filter(L.isOpenDefect).length > 0 && L.usesJobPlanning(D.activeMode()) && html` <${Pill} text=${p.defects.filter(L.isOpenDefect).length + " Mängel"} color="var(--red)" />`}</td>
      </tr>`;
    })}</tbody></table></div>`;
}

function Dashboard() {
  const s = useStore();
  const mode = D.activeMode();
  const profile = D.activeProfile();
  const [newPlant, setNewPlant] = useState(false);
  const count = (st) => s.plants.filter((p) => L.plantStatus(p) === st).length;
  const now = new Date(), week = new Date(now.getTime() + 7 * 86400000);
  const upcomingWeek = D.allAppointments().filter(({ appointment: a }) => { const st = L.apptStart(a); return L.apptActive(a) && st && st >= now && st <= week; }).length;
  const openDefects = s.plants.reduce((n, p) => n + p.defects.filter(L.isOpenDefect).length, 0);
  return html`
    <div class="hero">
      <div><span class="chip"><${Icon} name=${L.MODES[mode].icon} size=${14} /> ${L.MODES[mode].label}</span>
        <h1>${profile?.name}</h1><p>${L.anlagen(s.plants.length)} im Wartungsplan</p></div>
      ${mode === "business" && s.logoURL && html`<img class="hero-logo" src=${s.logoURL} alt="Firmenlogo" />`}
      <button class="btn white" onClick=${() => setNewPlant(true)}><${Icon} name="plus" /> Anlage anlegen</button>
    </div>
    ${mode === "business" && html`<${TechnicianNotesCard} /><${DutyBanner} />`}
    <${ProposalsCard} />
    <${ReminderNotice} />
    <div class="stats">
      <${StatTile} title="Überfällig" value=${count("overdue")} color="var(--red)" icon="alert" to="/anlagen" />
      <${StatTile} title="Bald fällig" value=${count("dueSoon")} color="var(--amber)" icon="clock" to="/anlagen" />
      <${StatTile} title="Im Plan" value=${count("onSchedule")} color="var(--green)" icon="shield" to="/anlagen" />
      <${StatTile} title="Termin offen" value=${count("open")} color="var(--grey)" icon="calendar" to="/anlagen" />
      ${L.usesJobPlanning(mode) && html`<${StatTile} title="Offene Mängel" value=${openDefects} color="var(--pink)" icon="message" to="/planung" />`}
      <${StatTile} title="Termine 7 Tage" value=${upcomingWeek} color="var(--accent)" icon="calendar" to="/planung" />
    </div>
    ${L.PROPERTY_OVERVIEW_UNLOCKED && html`<${PropertyCard} />`}
    <div class="dash-grid">
      <${Card} title="Nächste Wartungen" actions=${html`<${Link} to="/anlagen" cls="btn ghost small">Alle Anlagen</${Link}>`}>
        <${PlantTable} plants=${L.sortByDue(s.plants)} limit=${10} empty=${html`<${Empty} title="Deine erste Anlage anlegen" text="Hersteller, Modell und Wartungsintervall eintragen, dann behält WärmePlan die Termine im Blick.">
          <button class="btn primary" onClick=${() => setNewPlant(true)}>Anlage anlegen</button></${Empty}>`} />
      </${Card}>
      <${Card} title="Wartungsbereiche">
        <div class="cat-list">${L.CATEGORY_KEYS.map((c) => html`<a class="cat-tile" style=${`--c:${L.CATEGORIES[c].color}`} href=${"#/anlagen?bereich=" + c}>
          <${CategoryIcon} category=${c} /><div><strong>${L.CATEGORIES[c].short}</strong><small>${L.anlagen(s.plants.filter((p) => p.category === c).length)}</small></div><${Icon} name="chevron" /></a>`)}</div>
      </${Card}>
    </div>
    ${newPlant && html`<${PlantEditModal} onClose=${() => setNewPlant(false)} />`}`;
}

// ---------- Anlagenliste ----------
function PlantList({ category: initialCategory }) {
  const s = useStore();
  const [category, setCategory] = useState(initialCategory || null);
  const [query, setQuery] = useState("");
  const [newPlant, setNewPlant] = useState(false);
  useEffect(() => setCategory(initialCategory || null), [initialCategory]);
  const q = query.trim().toLowerCase();
  const filtered = L.sortByDue(s.plants.filter((p) => {
    if (category && p.category !== category) return false;
    if (!q) return true;
    const fields = [p.name, p.object_name, p.address, p.manufacturer, p.model, p.serial, p.kind, L.CATEGORIES[p.category].label, p.job_technician,
      ...p.maintenance_entries.flatMap((e) => [e.part, e.part_number, e.part_manufacturer, e.work]), ...p.defects.flatMap((d) => [d.title, d.details, d.responsible])];
    return fields.some((f) => (f || "").toLowerCase().includes(q));
  }));
  const own = filtered.filter((p) => !D.isShared(p)), shared = filtered.filter((p) => D.isShared(p));
  return html`
    <${PageHead} title=${category ? L.CATEGORIES[category].label : "Anlagen"} sub=${L.anlagen(s.plants.length) + " in diesem Zugang"}>
      <button class="btn primary" onClick=${() => setNewPlant(true)}><${Icon} name="plus" /> Anlage anlegen</button>
    </${PageHead}>
    <div class="toolbar">
      <div class="chips">
        <button class=${"chip-btn" + (!category ? " on" : "")} onClick=${() => setCategory(null)}>Alle</button>
        ${L.CATEGORY_KEYS.map((c) => html`<button class=${"chip-btn" + (category === c ? " on" : "")} onClick=${() => setCategory(c)}><${Icon} name=${L.CATEGORIES[c].icon} size=${14} /> ${L.CATEGORIES[c].short}</button>`)}
      </div>
      <label class="search"><${Icon} name="search" /><input type="search" placeholder="Anlage, Hersteller, Ersatzteil …" value=${query} onInput=${(e) => setQuery(e.target.value)} /></label>
    </div>
    ${filtered.length === 0 ? html`<${Card}><${Empty} icon=${q ? "search" : "flame"} title=${q ? "Keine passende Anlage gefunden" : "Noch keine Anlagen"} text=${q ? "Suchbegriff oder Filter anpassen." : "Lege über „Anlage anlegen“ deine erste Anlage an."} /></${Card}>` : html`
      ${own.length > 0 && html`<${Card} title=${shared.length ? `Eigene Anlagen · ${own.length}` : L.anlagen(own.length)}><${PlantTable} plants=${own} /></${Card}>`}
      ${shared.length > 0 && html`<${Card} title=${`Kunden- und Firmenanlagen · ${shared.length}`} footer="Freigegeben über einen Wartungsvertrag oder dein Team. Eintragen ja, löschen nein."><${PlantTable} plants=${shared} /></${Card}>`}`}
    ${newPlant && html`<${PlantEditModal} category=${category || "heating"} onClose=${() => setNewPlant(false)} />`}`;
}

// ---------- Planung / Termine ----------
function Planning() {
  const s = useStore();
  const mode = D.activeMode();
  const showsJobs = L.usesJobPlanning(mode);
  const [showPast, setShowPast] = useState(false);
  const now = new Date();
  const jobs = s.plants.filter((p) => p.job_date).sort((a, b) => (a.job_date || "").localeCompare(b.job_date || ""));
  const all = D.allAppointments();
  const upcoming = all.filter(({ appointment: a }) => (L.apptEnd(a) || now) >= now && L.apptActive(a));
  const past = all.filter(({ appointment: a }) => (L.apptEnd(a) || now) < now || !L.apptActive(a)).reverse();
  const openDefects = s.plants.flatMap((p) => p.defects.filter(L.isOpenDefect).map((d) => ({ defect: d, plant: p }))).sort((x, y) => L.defectOrder(x.defect, y.defect));
  return html`
    <${PageHead} title=${L.planningTitle(mode)} sub=${showsJobs ? "Einsätze, Termine und offene Mängel aller Anlagen" : "Deine Wartungstermine"} />
    <${ProposalsCard} /><${ReminderNotice} />
    <div class=${showsJobs ? "two-col" : ""}>
      <${Card} title=${`Termine · ${upcoming.length}`}>
        ${upcoming.length === 0 && html`<p class="muted pad">Keine anstehenden Termine. Termine legst du in der Anlage unter „Termine“ an.</p>`}
        <div class="rows">${upcoming.map((x) => html`<a class="row-link" href=${"#/anlage/" + x.plant.id}><${AppointmentRow} appointment=${x.appointment} plantName=${x.plant.name} /></a>`)}</div>
        ${past.length > 0 && html`<button class="btn link" onClick=${() => setShowPast(!showPast)}>${showPast ? "Vergangene ausblenden" : `Vergangene und abgesagte (${past.length})`}</button>
          ${showPast && html`<div class="rows">${past.map((x) => html`<a class="row-link" href=${"#/anlage/" + x.plant.id}><${AppointmentRow} appointment=${x.appointment} plantName=${x.plant.name} /></a>`)}</div>`}`}
      </${Card}>
      ${showsJobs && html`<div>
        <${Card} title=${`Einsatzplanung · ${jobs.length}`}>
          ${jobs.length === 0 && html`<p class="muted pad">Noch keine Einsätze geplant. Öffne eine Anlage und weise dort Termin und Monteur zu.</p>`}
          <div class="rows">${jobs.map((p) => html`<a class="row-link" href=${"#/anlage/" + p.id}><${JobRow} plant=${p} /></a>`)}</div>
        </${Card}>
        <${Card} title=${`Offene Mängel · ${openDefects.length}`}>
          ${openDefects.length === 0 && html`<p class="muted pad">Keine offenen Mängel.</p>`}
          <div class="rows">${openDefects.map((x) => html`<a class="row-link" href=${"#/anlage/" + x.plant.id}><${DefectRow} defect=${x.defect} plantName=${x.plant.name} photoCount=${x.plant.photos.filter((ph) => ph.defect_id === x.defect.id).length} /></a>`)}</div>
        </${Card}>
      </div>`}
    </div>`;
}

// ---------- Profil ----------
function ProfilePage() {
  const s = useStore();
  const mode = D.activeMode();
  const profile = D.activeProfile();
  const [editing, setEditing] = useState(false);
  const [creating, setCreating] = useState(null);
  const [appearance, setAppearance] = useState(getAppearance());
  const [busy, setBusy] = useState(false);
  const changeAppearance = (v) => { setAppearance(v); localStorage.setItem("appearance", v); applyAppearance(v); };
  const onLogo = (e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) attempt(setBusy, () => D.setLogo(f)); };
  const del = async () => {
    const ok = await confirmDialog("Konto endgültig löschen?", { ok: "Konto und alle Daten löschen", danger: true,
      detail: "Alle Zugänge, Anlagen, Fotos, Wartungen, Termine und Verträge dieses Kontos werden sofort und endgültig gelöscht. Das lässt sich nicht rückgängig machen. Einträge, die du als Fachfirma bei Kunden gemacht hast, bleiben beim Kunden." });
    if (ok) attempt(setBusy, () => D.deleteAccount());
  };
  const modes = html`${L.MODE_KEYS.map((m) => s.account.profiles[m]
    ? html`<button class=${"list-btn" + (mode === m ? " on" : "")} onClick=${() => mode !== m && attempt(setBusy, () => D.switchMode(m))}><${Icon} name=${L.MODES[m].icon} /> ${L.MODES[m].label}<span class="grow"></span>${mode === m && html`<${Icon} name="check" cls="accent" />`}</button>`
    : html`<button class="list-btn" onClick=${() => setCreating(m)}><${Icon} name="plus" /> ${L.MODES[m].label}-Zugang einrichten</button>`)}`;
  return html`
    <${PageHead} title="Profil" sub="Zugang, Firmendaten, Darstellung und Konto" />
    <div class="two-col">
      <div>
        <${Card} title="Aktiver Zugang" actions=${html`<button class="btn ghost small" onClick=${() => setEditing(true)}><${Icon} name="edit" /> Bearbeiten</button>`}>
          <div class="profile-head"><span class="avatar big">${L.MODES[mode].initials}</span><div><strong>${profile.name}</strong><small>${L.MODES[mode].label}</small></div></div>
          <div class="infos">
            ${profile.contact && html`<${Info} label="Ansprechpartner" value=${profile.contact} />`}
            ${profile.address && html`<${Info} label="Anschrift" value=${profile.address} />`}
            ${profile.phone && html`<${Info} label="Telefon" value=${profile.phone} />`}
            ${profile.contact_email && html`<${Info} label="Kontakt-E-Mail" value=${profile.contact_email + " (unbestätigt)"} />`}
          </div>
        </${Card}>
        ${mode === "business" && html`<${Card} title="Firmenlogo" footer=${s.logoURL ? "Erscheint auf der Übersicht und im Wartungsbericht." : "Noch kein eigenes Logo. Das Logo erscheint auf der Übersicht und im Wartungsbericht. PNG oder JPG, wird auf max. 1000 × 500 Pixel verkleinert."}>
          <div class="logo-row"><div class="logo-box">${s.logoURL ? html`<img src=${s.logoURL} alt="Firmenlogo" />` : html`<span>Sanitär Heizer</span>`}</div>
            <label class="btn ghost small"><input type="file" accept="image/png,image/jpeg" hidden onChange=${onLogo} />${s.logoURL ? "Logo austauschen" : "Logo hochladen"}</label>
            ${s.logoURL && html`<button class="btn ghost small danger-text" onClick=${() => attempt(setBusy, () => D.removeLogo())}>Logo entfernen</button>`}</div>
        </${Card}>`}
        <${Card} title=${mode === "private" ? "Weitere Zugänge" : "Zugang wechseln"} footer="Anlagen, Fotos und Wartungen sind je Zugang getrennt gespeichert.">${modes}</${Card}>
      </div>
      <div>
        <${Card} title="Zusammenarbeit" footer=${mode === "business" ? "Verträge mit Kunden, die ihre Anlagen für dich freigeben, und dein Team aus Monteuren." : "Verträge mit deiner Fachfirma: Sie trägt Wartungen bei dir ein, du bestätigst ihre Termine."}>
          <a class="list-btn" href="#/vertraege"><${Icon} name="doc" /> Wartungsverträge<span class="grow"></span><small>${s.contracts.filter((c) => c.status === "active").length || ""} ${s.contracts.some((c) => c.status === "active") ? "aktiv" : ""}</small><${Icon} name="chevron" /></a>
          ${mode === "business" && html`<a class="list-btn" href="#/team"><${Icon} name="users" /> Team und Monteure<span class="grow"></span><small>${D.activeTeamMembers().length || ""}</small><${Icon} name="chevron" /></a>`}
        </${Card}>
        <${Card} title="Darstellung" footer=${APPEARANCES.find((a) => a.v === appearance).summary}>
          <${Segmented} value=${appearance} onChange=${changeAppearance} options=${APPEARANCES} />
          <p class="muted small">Gilt für diesen Browser. In der iPhone-App wählst du die Darstellung dort im Profil.</p>
        </${Card}>
        <${Card} title="Konto">
          <${Info} label="Angemeldet als" value=${s.email} />
          <div class="form-actions left">
            <button class="btn ghost" onClick=${async () => { if (await confirmDialog("Wirklich abmelden?", { ok: "Abmelden" })) D.signOut(); }}><${Icon} name="logout" /> Abmelden</button>
            <button class="btn ghost danger-text" disabled=${busy} onClick=${del}><${Icon} name="trash" /> Konto löschen</button>
          </div>
        </${Card}>
        <${Card} title="Rechtliches und Hilfe">
          <a class="list-btn" href=${SITE_URL + "support.html"} target="_blank" rel="noopener"><${Icon} name="message" /> Hilfe und Kontakt</a>
          <a class="list-btn" href=${SITE_URL + "datenschutz.html"} target="_blank" rel="noopener"><${Icon} name="shield" /> Datenschutzerklärung</a>
          <a class="list-btn" href=${SITE_URL + "impressum.html"} target="_blank" rel="noopener"><${Icon} name="building" /> Impressum</a>
          <p class="muted small">Wärme, Wasser, Luft, Solar Plan · Web-App</p>
        </${Card}>
      </div>
    </div>
    ${editing && html`<${Modal} title=${"Profil " + L.MODES[mode].label} wide onClose=${() => setEditing(false)}>
      <${ProfileForm} initial=${profile} modeLocked onCancel=${() => setEditing(false)} onSave=${async (p) => { await D.saveProfile(p, false); setEditing(false); toast("Profil gespeichert."); }} /></${Modal}>`}
    ${creating && html`<${Modal} title=${L.MODES[creating].label + "-Zugang einrichten"} wide onClose=${() => setCreating(null)}>
      <${ProfileForm} initial=${{ mode: creating }} modeLocked onCancel=${() => setCreating(null)} onSave=${async (p) => { await D.saveProfile(p, true); setCreating(null); navigate("/"); }} /></${Modal}>`}`;
}

// ---------- Start ----------
function App() {
  const s = useStore();
  let screen;
  if (s.phase === "launching") screen = html`<div class="launch"><${Brand} /><div class="spinner"></div></div>`;
  else if (s.phase === "signedOut") screen = html`<${AuthScreen} />`;
  else if (s.phase === "needsProfile") screen = html`<${ProfileSetup} />`;
  else screen = html`<${Shell} />`;
  return html`${screen}${s.needsNewPassword && s.phase !== "signedOut" && html`<${NewPasswordModal} />`}`;
}

render(html`<${App} />`, document.getElementById("app"));

// Link aus QR-Code oder älterer Webapp: ?plant=<id> öffnet die Anlage.
const plantParam = new URLSearchParams(location.search).get("plant");
if (plantParam && /^[0-9a-f-]{36}$/i.test(plantParam)) location.hash = "/anlage/" + plantParam.toLowerCase();

(async () => {
  try { await D.start(); }
  catch (e) { showError(D.message(e)); D.state.phase = D.state.email ? "ready" : "signedOut"; D.emit(); }
  finally { D.markStarted(); }
  // Fehler im Mail-Link (abgelaufen o. Ä.) verständlich melden.
  const hash = new URLSearchParams(location.hash.replace(/^#/, ""));
  if (hash.get("error_code") || hash.get("error")) {
    showError("Der Link ist abgelaufen oder wurde schon benutzt. Bitte mit E-Mail und Passwort anmelden oder „Passwort vergessen?“ nutzen.");
    history.replaceState(null, "", location.pathname);
  }
  const type = new URLSearchParams(location.search).get("type");
  if (type === "recovery" && D.state.email) { D.state.needsNewPassword = true; D.emit(); }
  if (type) history.replaceState(null, "", location.pathname + location.hash.replace(/^#(access_token|error).*/, ""));
})();
