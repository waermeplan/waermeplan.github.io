// Anlage im Detail: Stammdaten, Historie, Wartungseintrag mit Protokoll und Unterschriften, Mängel, Termine, Einsatz, Fotos, QR-Code, Bericht.
import { html, useState, useEffect, useRef, useStore, Icon, CategoryIcon, StatusBadge, Pill, Maker, Empty, Info, Card, Modal, Text, Area, Select, Check,
  Segmented, attempt, confirmDialog, showError, toast, navigate, downloadFile, Link, PageHead } from "./ui.js";
import * as L from "./logic.js";
import * as D from "./data.js";
import { renderReport } from "./report.js";

// ---------- Zeilen ----------
export function AppointmentRow({ appointment: a, plantName }) {
  const st = L.apptStatus(a.status), start = L.apptStart(a);
  return html`<div class="row">
    <span class=${"date-badge" + (L.apptActive(a) ? "" : " off")}><strong>${L.dayNumber(start)}</strong><small>${L.monthShort(start)}</small></span>
    <div class="row-text">
      ${plantName && html`<strong>${plantName}</strong>`}
      <span class=${plantName ? "muted" : "strong"}>${L.fmtDateTime(start)} · ${L.duration(a.duration_minutes)}</span>
      ${a.author_name && html`<small class="accent">Vorschlag von ${a.author_name}</small>`}
      ${a.technician && html`<small class="muted">Monteur: ${a.technician}</small>`}
      ${a.status === "change_requested" && a.change_request && html`<small class="amber">Änderungswunsch: ${a.change_request}</small>`}
    </div>
    <${Pill} text=${st.label} color=${st.color} />
  </div>`;
}
export function DefectRow({ defect: d, plantName, photoCount = 0 }) {
  const color = d.status === "erledigt" ? "var(--green)" : d.priority === "hoch" ? "var(--red)" : "var(--amber)";
  const meta = [L.prioLabel(d.priority).toUpperCase(), d.responsible || "Noch nicht zugewiesen"];
  if (d.due_date) meta.push((L.isOverdueDefect(d) ? "überfällig seit " : "fällig ") + L.fmtDay(d.due_date));
  return html`<div class="row">
    <span class="row-icon" style=${`color:${color}`}><${Icon} name=${d.status === "erledigt" ? "check" : "alert"} size=${20} /></span>
    <div class="row-text">
      <strong class=${d.status === "erledigt" ? "done" : ""}>${d.title}</strong>
      ${plantName && html`<small class="accent">${plantName}</small>`}
      <small class=${L.isOverdueDefect(d) ? "red" : "muted"}>${meta.join(" · ")}</small>
      ${d.details && html`<small class="muted clamp">${d.details}</small>`}
      ${photoCount > 0 && html`<small class="muted"><${Icon} name="image" size=${12} /> ${photoCount} Fotos</small>`}
    </div>
    <${Pill} text=${L.defectStatusLabel(d.status)} color=${color} />
  </div>`;
}
export function JobRow({ plant: p }) {
  const c = L.CATEGORIES[p.category];
  const open = p.defects.filter(L.isOpenDefect).length;
  return html`<div class="row">
    <span class="row-icon solid" style=${`background:linear-gradient(135deg,${c.color},${c.deep})`}><${Icon} name=${(L.JOB_STATUS.find((j) => j.v === p.job_status) || L.JOB_STATUS[0]).icon} /></span>
    <div class="row-text"><strong>${L.fmtDay(p.job_date)} · ${p.name}</strong>
      <small class="muted">${p.job_technician || "Noch kein Monteur"} · ${p.address || "Kein Standort"}</small></div>
    <div class="row-pills"><${Pill} text=${L.jobLabel(p.job_status)} color=${p.job_status === "erledigt" ? "var(--green)" : "var(--accent)"} />
      ${open > 0 && html`<${Pill} text=${open + " Mängel"} color="var(--red)" />`}</div>
  </div>`;
}
function ProtocolSummary({ p }) {
  const ok = p.checks.filter((c) => c.status === "in Ordnung").length, def = L.defectCount(p);
  const sigs = [p.signatures?.customer && "Kunde", p.signatures?.contractor && "Fachfirma"].filter(Boolean);
  return html`<div class="proto-sum">
    <small class="accent"><${Icon} name="doc" size=${13} /> ${L.PROTOCOLS[p.kind]?.title}</small>
    <small class=${def ? "red" : "muted"}>${ok} i. O. · ${def} Mangel · ${L.openCount(p)} offen · Ergebnis: ${p.result ? L.resultLabel(p.result) : "nicht bewertet"}</small>
    ${p.exhaustMeasurement?.result && html`<small class="muted">Abgasmessung: ${L.EXHAUST.find((x) => x.v === p.exhaustMeasurement.result)?.label}</small>`}
    ${sigs.length > 0 && html`<small class="muted"><${Icon} name="signature" size=${13} /> ${sigs.join(" und ")} unterschrieben</small>`}
  </div>`;
}
function EntryRow({ entry: e, photos, showPrices, onOpen, onReport, onDelete }) {
  return html`<div class="entry">
    <div class="entry-head"><strong>${e.type}</strong><span class="muted">${L.fmtDay(e.date)}</span>
      <span class="grow"></span>
      <button class="btn ghost small" onClick=${onReport}><${Icon} name="printer" /> Bericht</button>
      ${onOpen && html`<button class="btn ghost small" onClick=${onOpen}><${Icon} name="edit" /> Bearbeiten</button>`}
      ${onDelete && html`<button class="icon-btn danger-text" title="Eintrag löschen" onClick=${onDelete}><${Icon} name="trash" /></button>`}
    </div>
    ${e.author_name && html`<small class="accent"><${Icon} name="users" size=${12} /> Eingetragen von ${e.author_name}</small>`}
    ${e.technician && html`<small class="muted">Techniker: ${e.technician}</small>`}
    ${e.work && html`<p class="entry-work">${e.work}</p>`}
    ${e.part && html`<small>Teil: ${e.part}${[e.part_number && "Nr. " + e.part_number, e.part_manufacturer].filter(Boolean).length ? ` (${[e.part_number && "Nr. " + e.part_number, e.part_manufacturer].filter(Boolean).join(", ")})` : ""}</small>`}
    ${e.protocol && html`<${ProtocolSummary} p=${e.protocol} />`}
    ${(e.work_hours > 0 || e.travel_km > 0 || e.materials?.length > 0) && html`<small class="muted">${L.num(e.work_hours)} Std. · ${L.num(e.travel_km)} km · ${e.materials?.length || 0} Materialpositionen${showPrices && L.hasPrices(e) ? ` (${L.euro(L.materialTotal(e))})` : ""}</small>`}
    ${e.checklist?.length > 0 && html`<small class="accent">Checkliste: ${e.checklist.filter((c) => c.done).length} von ${e.checklist.length} erledigt</small>
      <ul class="done-list">${e.checklist.filter((c) => c.done).map((c) => html`<li><${Icon} name="check" size=${12} /> ${c.label}</li>`)}</ul>`}
    ${photos.length > 0 && html`<small class="muted"><${Icon} name="image" size=${12} /> ${photos.length} Fotos</small>`}
  </div>`;
}

// ---------- Anlage im Detail ----------
export function PlantDetail({ id }) {
  const s = useStore();
  const plant = D.plantById(id);
  const [modal, setModal] = useState(null);
  const close = () => setModal(null);
  if (!plant) {
    if (s.loading) return html`<div class="spinner center"></div>`;
    return html`<${Empty} icon="search" title="Anlage nicht gefunden" text="Sie gehört vermutlich zu einem anderen Zugang oder Konto."><${Link} to="/anlagen" cls="btn primary">Zu den Anlagen</${Link}></${Empty}>`;
  }
  const mode = D.activeMode();
  const isPrivate = mode === "private";
  const shared = D.isShared(plant);
  const contract = D.activeContract(plant.id);
  const due = L.nextDue(plant);
  const label = D.sharedLabel(plant);
  const plantPhotos = D.galleryPhotos(plant, {});
  const openDefects = plant.defects.filter(L.isOpenDefect).length;

  const newEntry = () => {
    const draft = loadDraft(plant.id);
    setModal({ kind: "entry", entry: draft || newEntryFor(plant, mode), isNew: true, restored: !!draft });
  };
  const del = async () => {
    if (await confirmDialog(`Anlage „${plant.name}“ mit Historie und Fotos endgültig löschen?`, { ok: "Endgültig löschen", danger: true })) {
      if (await attempt(null, () => D.deletePlant(plant))) { toast("Anlage gelöscht."); navigate("/anlagen"); }
    }
  };
  const delEntry = async (e) => {
    if (await confirmDialog(`Eintrag „${e.type}“ vom ${L.fmtDay(e.date)} mit Fotos löschen?`, { ok: "Löschen", danger: true })) attempt(null, () => D.deleteEntry(e));
  };

  return html`
    <${PageHead} title=${plant.name} sub=${html`<${Maker} plant=${plant} /> ${plant.model} · ${L.CATEGORIES[plant.category].label} · ${plant.kind}`} back=${{ to: "/anlagen", label: "Anlagen" }}>
      ${!shared && html`<button class="btn ghost" onClick=${() => setModal({ kind: "plant" })}><${Icon} name="edit" /> Bearbeiten</button>`}
      <button class="btn ghost" onClick=${() => setModal({ kind: "qr" })}><${Icon} name="qr" /> QR-Code</button>
      <button class="btn primary" onClick=${newEntry}><${Icon} name="edit" /> Arbeiten dokumentieren</button>
    </${PageHead}>
    <div class="detail-grid">
      <div>
        <section class="card plant-hero">
          <${CategoryIcon} category=${plant.category} size=${56} />
          <div class="grow">
            <span class="muted small">Nächste Wartung</span>
            <strong class="big-date">${L.fmtDay(due)}</strong>
            ${label && html`<small class="accent"><${Icon} name="users" size=${12} /> ${label}${contract ? ` · „${contract.title}“` : ""}</small>`}
            ${!label && contract && contract.customer === s.userID && html`<small class="accent"><${Icon} name="shield" size=${12} /> Betreut von ${contract.contractor_name} · „${contract.title}“</small>`}
          </div>
          <${StatusBadge} status=${L.dueStatus(due)} />
        </section>
        <div class="quick">
          <button onClick=${newEntry}><${Icon} name="edit" /> Arbeiten dokumentieren</button>
          <button onClick=${() => setModal({ kind: "appt", appointment: null })}><${Icon} name="calendar" /> ${shared ? "Termin vorschlagen" : "Termin"}</button>
          ${!isPrivate && html`<button onClick=${() => setModal({ kind: "defect", defect: newDefect(plant.id), isNew: true })}><${Icon} name="alert" /> Mangel</button>`}
          <button onClick=${() => setModal({ kind: "qr" })}><${Icon} name="qr" /> QR-Code</button>
        </div>
        <${Card} title=${`Historie · ${plant.maintenance_entries.length}`}>
          ${plant.maintenance_entries.length === 0 && html`<p class="muted pad">Noch keine Einträge. Über „Arbeiten dokumentieren“ hältst du Wartungen, Reparaturen und Prüfungen fest.</p>`}
          ${plant.maintenance_entries.map((e) => {
            const mine = D.canEditEntry(e, plant); // eigene und, als Firma, die der eigenen Monteure
            return html`<${EntryRow} entry=${e} photos=${plant.photos.filter((x) => x.entry_id === e.id)} showPrices=${D.managesPrices(plant)}
              onOpen=${mine ? () => setModal({ kind: "entry", entry: clone(e), isNew: false }) : null}
              onReport=${() => openReport(plant, e)} onDelete=${!shared ? () => delEntry(e) : null} />`;
          })}
        </${Card}>
      </div>
      <div>
        ${L.usesJobPlanning(mode) && html`<${Card} title="Einsatzplanung" actions=${html`<button class="btn ghost small" onClick=${() => setModal({ kind: "job" })}>${plant.job_date ? "Ändern" : "Zuweisen"}</button>`}>
          ${plant.job_date ? html`<button class="row-link plain" onClick=${() => setModal({ kind: "job" })}><${JobRow} plant=${plant} /></button>`
            : html`<button class="list-btn" onClick=${() => setModal({ kind: "job" })}><${Icon} name="users" /> Termin und Monteur zuweisen</button>`}
        </${Card}>`}
        <${Card} title=${`Termine · ${plant.appointments.length}`} actions=${html`<button class="btn ghost small" onClick=${() => setModal({ kind: "appt", appointment: null })}><${Icon} name="plus" /> ${shared ? "Vorschlagen" : "Termin anlegen"}</button>`}>
          ${plant.appointments.length === 0 && html`<p class="muted pad">Noch keine Termine.</p>`}
          <div class="rows">${plant.appointments.map((a) => html`<button class="row-link plain" onClick=${() => setModal({ kind: "appt", appointment: a })}><${AppointmentRow} appointment=${a} /></button>`)}</div>
        </${Card}>
        ${(!isPrivate || plant.defects.length > 0) && html`<${Card} title=${html`Mängel ${openDefects > 0 ? html`<span class="red small">· ${openDefects} offen</span>` : ""}`}
          actions=${!isPrivate && html`<button class="btn ghost small" onClick=${() => setModal({ kind: "defect", defect: newDefect(plant.id), isNew: true })}><${Icon} name="plus" /> Mangel hinzufügen</button>`}>
          ${plant.defects.length === 0 && html`<p class="muted pad">Keine Mängel erfasst.</p>`}
          <div class="rows">${plant.defects.map((d) => html`<div class="row-with-action"><button class="row-link plain" onClick=${() => setModal({ kind: "defect", defect: clone(d), isNew: false })}>
            <${DefectRow} defect=${d} photoCount=${plant.photos.filter((x) => x.defect_id === d.id).length} /></button>
            ${d.status !== "erledigt" && html`<button class="icon-btn green" title="Als erledigt markieren" onClick=${() => attempt(null, () => D.saveDefect({ ...d, status: "erledigt" }))}><${Icon} name="check" /></button>`}</div>`)}</div>
        </${Card}>`}
        <${ControlCard} plant=${plant} shared=${shared} onEdit=${() => setModal({ kind: "control" })} />
        <${Card} title="Anlagendaten">
          <div class="infos">
            ${plant.object_name && html`<${Info} label="Haus / Wohnung" value=${plant.object_name} />`}
            <${Info} label="Anschrift / Standort" value=${plant.address} />
            <${Info} label="Hersteller" value=${plant.manufacturer && html`<${Maker} plant=${plant} />`} />
            <${Info} label="Modell" value=${plant.model} />
            <${Info} label="Seriennummer" value=${plant.serial} />
            <${Info} label="Einbaujahr" value=${plant.installed} />
            ${L.showsMAG(plant) && html`<${Info} label="MAG-Vordruck" value=${plant.mag_pressure == null ? "" : L.num(plant.mag_pressure) + " bar"} />
              <${Info} label="MAG-Kappenventil" value=${plant.mag_cap_valve == null ? "" : plant.mag_cap_valve ? "Ja" : "Nein"} />`}
            <${Info} label="Wartungsintervall" value=${`${plant.interval_months} Monate`} />
            <${Info} label="Letzte Wartung (vor App)" value=${plant.last_maintenance ? L.fmtDay(plant.last_maintenance) : ""} />
            <${Info} label="Quelle / Herstellerunterlage" value=${plant.source || "Noch nicht hinterlegt – Intervall prüfen"} />
          </div>
          ${plant.notes && html`<p class="notes">${plant.notes}</p>`}
        </${Card}>
        <${Card} title="Fotos & Bilder" footer="Typenschild, Anlage oder Ersatzteile. Bilder werden verkleinert gespeichert, bis zu 30 pro Galerie.">
          <${Gallery} plant=${plant} gallery=${{}} photos=${plantPhotos} />
        </${Card}>
        ${!shared && html`<div class="danger-zone"><button class="btn ghost danger-text" onClick=${del}><${Icon} name="trash" /> Anlage löschen</button></div>`}
      </div>
    </div>
    ${modal?.kind === "plant" && html`<${PlantEditModal} plant=${plant} onClose=${close} />`}
    ${modal?.kind === "control" && html`<${ControlModal} plant=${plant} onClose=${close} />`}
    ${modal?.kind === "qr" && html`<${QRModal} plant=${plant} onClose=${close} />`}
    ${modal?.kind === "entry" && html`<${EntryEditor} plant=${plant} initial=${modal.entry} isNew=${modal.isNew} restored=${modal.restored} onClose=${close} />`}
    ${modal?.kind === "defect" && html`<${DefectModal} plant=${plant} initial=${modal.defect} isNew=${modal.isNew} onClose=${close} />`}
    ${modal?.kind === "appt" && html`<${AppointmentModal} plant=${plant} appointment=${modal.appointment} onClose=${close} />`}
    ${modal?.kind === "job" && html`<${JobPlanModal} plant=${plant} onClose=${close} />`}`;
}
// ---------- Steuerung der Anlage ----------
/** Eigentümer oder Hausverwaltung erklären die Steuerung; der Monteur kann Störungen vorab einschätzen. */
function ControlCard({ plant, shared, onEdit }) {
  const photos = D.galleryPhotos(plant, { code: "control" });
  if (shared && !plant.control_notes && !photos.length) return null;
  return html`<${Card} title="Steuerung der Anlage" actions=${!shared && html`<button class="btn ghost small" onClick=${onEdit}><${Icon} name="edit" /> ${plant.control_notes ? "Ändern" : "Beschreiben"}</button>`}
    footer=${shared ? "Vom Betreiber beschrieben, damit du den Einsatz vorab planen kannst." : "Beschreibung und Bilder sieht auch deine Fachfirma. So kann sie eine Störung vorab einschätzen und den Einsatz planen."}>
    ${plant.control_notes ? html`<p class="notes">${plant.control_notes}</p>` : html`<p class="muted pad">Erkläre kurz, wie die Anlage gesteuert wird: Regler, Bedienung, Anzeigen, Fehlermeldungen.</p>`}
    <${Gallery} plant=${plant} gallery=${{ code: "control" }} photos=${photos} />
  </${Card}>`;
}
function ControlModal({ plant, onClose }) {
  const [text, setText] = useState(plant.control_notes || "");
  const [busy, setBusy] = useState(false);
  const save = () => attempt(setBusy, async () => { await D.savePlant({ ...plant, control_notes: text }); toast("Beschreibung gespeichert."); onClose(); });
  return html`<${Modal} title="Steuerung beschreiben" busy=${busy} onClose=${onClose}
    footer=${html`<button class="btn ghost" onClick=${onClose}>Abbrechen</button><button class="btn primary" disabled=${busy} onClick=${save}>Sichern</button>`}>
    <${Area} label="Wie wird die Anlage gesteuert?" value=${text} onInput=${setText} rows=${8}
      placeholder="z. B. Regler im Keller neben der Therme, Raumthermostat im Wohnzimmer. Bei Störung blinkt die rote Lampe, im Display steht F28."
      hint="Bitte keine Passwörter oder Zugangscodes eintragen. Bilder fügst du danach direkt in der Anlage hinzu." />
  </${Modal}>`;
}

const clone = (x) => JSON.parse(JSON.stringify(x));

// ---------- Anlage anlegen / bearbeiten ----------
export function PlantEditModal({ plant, category = "heating", objectName = "", address = "", onClose }) {
  const isNew = !plant;
  const [p, setP] = useState(() => plant ? clone({ ...plant, maintenance_entries: undefined, photos: undefined, defects: undefined, appointments: undefined })
    : { id: L.uuid(), category, kind: L.CATEGORIES[category].kinds[0], name: "", object_name: objectName, address, mag_pressure: null, mag_cap_valve: null, control_notes: "", manufacturer: "", model: "", serial: "", installed: "",
      interval_months: 12, source: "", last_maintenance: null, notes: "", job_status: "geplant", job_technician: "" });
  const [hasLast, setHasLast] = useState(!!p.last_maintenance);
  const [busy, setBusy] = useState(false);
  const up = (k) => (v) => setP({ ...p, [k]: v });
  const save = () => attempt(setBusy, async () => {
    await D.savePlant({ ...p, last_maintenance: hasLast ? p.last_maintenance || L.today() : null });
    toast(isNew ? "Anlage angelegt." : "Anlage gespeichert.");
    onClose();
    if (isNew) navigate("/anlage/" + p.id);
  });
  return html`<${Modal} title=${isNew ? "Neue Anlage" : "Anlage bearbeiten"} wide busy=${busy} onClose=${onClose}
    footer=${html`<button class="btn ghost" onClick=${onClose}>Abbrechen</button><button class="btn primary" disabled=${busy} onClick=${save}>Sichern</button>`}>
    <div class="grid2">
      <${Select} label="Wartungsbereich" value=${p.category} options=${L.CATEGORY_KEYS.map((c) => ({ v: c, label: L.CATEGORIES[c].label }))}
        onChange=${(c) => setP({ ...p, category: c, kind: L.CATEGORIES[c].kinds.includes(p.kind) ? p.kind : L.CATEGORIES[c].kinds[0] })} />
      <${Select} label="Anlagentyp" value=${p.kind} options=${L.CATEGORIES[p.category].kinds.map((k) => ({ v: k, label: k }))} onChange=${up("kind")} />
      <${Text} label="Bezeichnung" value=${p.name} onInput=${up("name")} required placeholder="z. B. Gastherme EG" />
      <${Text} label="Haus / Wohnung (Objekt)" value=${p.object_name} onInput=${up("object_name")} list="property-names" placeholder="z. B. Haus Lindenstraße, Wohnung 3" />
      <datalist id="property-names">${L.propertyNames(D.state.plants.filter((x) => !D.isShared(x))).map((n) => html`<option value=${n} />`)}</datalist>
      <${Text} label="Anschrift / Standort" value=${p.address} onInput=${up("address")} />
      <${Text} label="Hersteller" value=${p.manufacturer} onInput=${up("manufacturer")} required />
      <${Text} label="Modell" value=${p.model} onInput=${up("model")} required />
      <${Text} label="Seriennummer" value=${p.serial} onInput=${up("serial")} />
      <${Text} label="Einbaujahr" value=${p.installed} onInput=${up("installed")} inputmode="numeric" />
    </div>
    <h3 class="section-title">Wartungsplanung</h3>
    <div class="grid2">
      <${Text} label="Wartungsintervall (Monate)" type="number" min="1" max="120" value=${p.interval_months} onInput=${(v) => setP({ ...p, interval_months: v === "" ? "" : Number(v) })}
        hint="12 Monate sind ein bearbeitbarer Planungswert, keine bestätigte Herstellervorgabe. Bitte im Wartungshandbuch prüfen und Quelle eintragen." />
      <${Text} label="Herstellerunterlage / Quelle" value=${p.source} onInput=${up("source")} />
      <div><${Check} label="Letzte Wartung vor der App bekannt" checked=${hasLast} onChange=${setHasLast} />
        ${hasLast && html`<${Text} label="Letzte Wartung" type="date" value=${p.last_maintenance || L.today()} onInput=${up("last_maintenance")} />`}</div>
    </div>
    ${L.showsMAG(p) && html`<h3 class="section-title">Ausdehnungsgefäß (MAG)</h3>
    <div class="grid2">
      <${Text} label="Vordruck (bar)" value=${p.mag_pressure == null ? "" : String(p.mag_pressure).replace(".", ",")} onInput=${up("mag_pressure")} inputmode="decimal" placeholder="z. B. 1,5" />
      <${Select} label="Kappenventil" value=${p.mag_cap_valve == null ? "" : p.mag_cap_valve ? "ja" : "nein"} onChange=${(v) => setP({ ...p, mag_cap_valve: v === "" ? null : v === "ja" })}
        options=${[{ v: "", label: "Nicht erfasst" }, { v: "ja", label: "Ja" }, { v: "nein", label: "Nein" }]} />
    </div>`}
    <${Area} label="Steuerung" value=${p.control_notes} onInput=${up("control_notes")} rows=${3} placeholder="Regler, Bedienung, Besonderheiten kurz erklären …" />
    <${Area} label="Hinweise" value=${p.notes} onInput=${up("notes")} rows=${3} placeholder="Zugang, Besonderheiten, Ansprechpartner …" />
  </${Modal}>`;
}

// ---------- Wartungseintrag ----------
function newEntryFor(plant, mode) {
  const base = { id: L.uuid(), plant_id: plant.id, date: L.today(), type: "Wartung", work: "", part: "", part_number: "", part_manufacturer: "", technician: "",
    checklist: [], protocol: null, work_hours: 0, travel_km: 0, materials: [] };
  if (mode === "business") base.protocol = L.newProtocol(L.protocolKindFor(plant), plant.source || "");
  else base.checklist = L.newChecklist(plant.category);
  return base;
}
const draftKey = (plantID) => `entryDraft:${D.state.userID}:${plantID}`;
function loadDraft(plantID) { try { return JSON.parse(localStorage.getItem(draftKey(plantID))); } catch { return null; } }
const saveDraft = (e) => localStorage.setItem(draftKey(e.plant_id), JSON.stringify(e));
const clearDraft = (plantID) => localStorage.removeItem(draftKey(plantID));
/** Inhalt ohne Unterschriften und Preise (die ergänzt die Firma oft später): ändert er sich, werden Unterschriften ungültig. */
function contentKey(e) {
  const c = clone(e);
  if (c.protocol) delete c.protocol.signatures;
  for (const m of c.materials || []) delete m.price;
  return JSON.stringify(c);
}

function EntryEditor({ plant, initial, isNew, restored, onClose }) {
  useStore();
  const [e, setE] = useState(initial);
  const [doc, setDoc] = useState(initial.protocol || (initial.checklist.length === 0 && initial.type === "Wartung") ? "protocol" : "checklist");
  const [parked, setParked] = useState(null);
  const [savedOnce, setSavedOnce] = useState(!isNew);
  const [busy, setBusy] = useState(false);
  const [signing, setSigning] = useState(null);
  const [cleared, setCleared] = useState(false);
  const signedContent = useRef(contentKey(initial));
  const live = D.plantById(plant.id) || plant;

  // Jede inhaltliche Änderung entfernt bereits erfasste Unterschriften (wie in der App).
  const update = (next) => {
    const key = contentKey(next);
    if (key !== signedContent.current) {
      signedContent.current = key;
      if (next.protocol?.signatures && (next.protocol.signatures.customer || next.protocol.signatures.contractor)) {
        next = { ...next, protocol: { ...next.protocol, signatures: null } };
        setCleared(true);
      }
    }
    setE(next);
    if (isNew && !savedOnce) saveDraft(next);
  };
  const up = (k) => (v) => update({ ...e, [k]: v });

  const setType = (type) => {
    let next = { ...e, type };
    if (type === "Wartung") next = ensureDoc(next, doc);
    update(next);
  };
  const ensureDoc = (entry, d) => {
    if (entry.type !== "Wartung") return entry;
    if (d === "protocol") {
      if (!entry.protocol) return { ...entry, protocol: parked || L.newProtocol(L.protocolKindFor(plant), plant.source || "") };
      return entry;
    }
    if (entry.protocol) setParked(entry.protocol);
    return { ...entry, protocol: null, checklist: entry.checklist.length ? entry.checklist : L.newChecklist(plant.category) };
  };
  const switchDoc = (d) => { setDoc(d); update(ensureDoc(e, d)); };

  const save = (closeAfter) => attempt(setBusy, async () => {
    const out = clone(e);
    if (out.type === "Wartung") { if (doc === "protocol") out.checklist = []; else out.protocol = null; }
    await D.saveEntry(out);
    clearDraft(plant.id);
    setSavedOnce(true);
    if (closeAfter) { toast("Eintrag gespeichert."); onClose(); }
  });
  const cancel = () => { if (isNew && !savedOnce) clearDraft(plant.id); onClose(); };
  const savedEntry = live.maintenance_entries.find((x) => x.id === e.id);

  const setSignature = (role, sig) => {
    const sigs = { ...(e.protocol.signatures || {}) , [role]: sig };
    setE({ ...e, protocol: { ...e.protocol, signatures: sigs } });
    setCleared(false);
  };

  return html`<${Modal} title=${(isNew ? "Arbeiten dokumentieren" : "Eintrag bearbeiten") + " · " + plant.name} wide busy=${busy} onClose=${cancel}
    footer=${html`${savedOnce && savedEntry && html`<button class="btn ghost" onClick=${() => openReport(live, savedEntry)}><${Icon} name="printer" /> Wartungsbericht</button>`}
      <span class="grow"></span>
      <button class="btn ghost" onClick=${cancel}>${savedOnce && isNew ? "Fertig" : "Abbrechen"}</button>
      <button class="btn primary" disabled=${busy} onClick=${() => save(true)}>Sichern</button>`}>
    ${restored && html`<p class="notice"><${Icon} name="clock" /> Entwurf wiederhergestellt. Er wird automatisch gesichert, bis du sicherst oder abbrichst.</p>`}
    <div class="grid3">
      <${Select} label="Art" value=${e.type} options=${L.ENTRY_TYPES.map((t) => ({ v: t, label: t }))} onChange=${setType} />
      <${Text} label="Datum" type="date" value=${e.date} onInput=${up("date")} />
      <${Text} label="Techniker" value=${e.technician} onInput=${up("technician")} autocomplete="name" />
    </div>
    ${e.type === "Wartung" && html`
      <div class="doc-switch"><${Segmented} value=${doc} onChange=${switchDoc} options=${[{ v: "protocol", label: "Protokoll" }, { v: "checklist", label: "Kurze Checkliste" }]} />
        <span class="muted small">${doc === "protocol" ? "Ausführliches Protokoll mit Prüfpunkten, Messwerten, Ergebnis und Unterschriften." : "Kurze Liste der ausgeführten Arbeiten zum Abhaken."}</span></div>
      ${doc === "protocol" && e.protocol && html`<${ProtocolForm} p=${e.protocol} onChange=${(p) => update({ ...e, protocol: p })} plant=${live} entryID=${e.id}
        canAddPhotos=${savedOnce} onSaveFirst=${() => save(false)} cleared=${cleared} onSign=${setSigning} />`}
      ${doc === "checklist" && html`<div class="block">
        <h3 class="section-title">Checkliste ${L.CATEGORIES[plant.category].short} · ${e.checklist.filter((c) => c.done).length}/${e.checklist.length}</h3>
        <div class="checklist">${e.checklist.map((item, i) => html`<${Check} label=${item.label} checked=${item.done}
          onChange=${(v) => update({ ...e, checklist: e.checklist.map((c, j) => (j === i ? { ...c, done: v } : c)) })} />`)}</div>
        <div class="form-actions left"><button class="btn ghost small" onClick=${() => update({ ...e, checklist: e.checklist.map((c) => ({ ...c, done: true })) })}>Alle abhaken</button>
          <button class="btn ghost small" onClick=${() => update({ ...e, checklist: e.checklist.map((c) => ({ ...c, done: false })) })}>Zurücksetzen</button></div>
        <p class="muted small">Nur tatsächlich ausgeführte Punkte abhaken. Die Liste ist eine Dokumentationshilfe und ersetzt nicht die Herstelleranleitung.</p>
      </div>`}`}
    <${Area} label="Ausgeführte Arbeiten" value=${e.work} onInput=${up("work")} rows=${4} placeholder="Beschreibung der Arbeiten" />
    <h3 class="section-title">Zeit, Anfahrt und Material</h3>
    <div class="grid3">
      <${Text} label="Arbeitszeit (Std.)" type="number" step="0.25" min="0" max="24" value=${e.work_hours} onInput=${(v) => up("work_hours")(v === "" ? 0 : Number(v))} />
      <${Text} label="Anfahrt (km)" type="number" step="0.1" min="0" max="2000" value=${e.travel_km} onInput=${(v) => up("travel_km")(v === "" ? 0 : Number(v))} />
    </div>
    <${MaterialTable} showPrices=${D.managesPrices(live)} materials=${e.materials} onChange=${(m) => update({ ...e, materials: m })} />
    ${L.showsPartFields(e.type) && html`<h3 class="section-title">Ersatzteil</h3><div class="grid3">
      <${Text} label="Getauschtes Teil" value=${e.part} onInput=${up("part")} />
      <${Text} label="Teilenummer" value=${e.part_number} onInput=${up("part_number")} />
      <${Text} label="Teilehersteller" value=${e.part_manufacturer} onInput=${up("part_manufacturer")} /></div>`}
    <h3 class="section-title">Fotos zum Eintrag</h3>
    ${savedOnce ? html`<${Gallery} plant=${live} gallery=${{ entryID: e.id }} photos=${D.galleryPhotos(live, { entryID: e.id })} />`
      : html`<button class="btn ghost" disabled=${busy} onClick=${() => save(false)}><${Icon} name="camera" /> Eintrag sichern, um Fotos hinzuzufügen</button>`}
    ${signing && html`<${SignaturePad} role=${signing} initialName=${e.protocol?.signatures?.[signing]?.name || ""} onClose=${() => setSigning(null)}
      onSave=${(sig) => { setSignature(signing, sig); setSigning(null); }} />`}
  </${Modal}>`;
}

function MaterialTable({ materials, onChange, showPrices }) {
  const set = (i, k, v) => onChange(materials.map((m, j) => (j === i ? { ...m, [k]: v } : m)));
  const total = L.materialTotal({ materials });
  return html`<div class="block">
    <table class="table compact">
      <thead><tr><th>Material</th><th class="num">Menge</th><th>Einheit</th>${showPrices && html`<th class="num">Einzelpreis €</th><th class="num">Gesamt</th>`}<th></th></tr></thead>
      <tbody>${materials.map((m, i) => html`<tr>
        <td><input value=${m.name} placeholder="Material" onInput=${(e) => set(i, "name", e.target.value)} /></td>
        <td class="num"><input type="number" step="0.01" min="0" value=${m.quantity} onInput=${(e) => set(i, "quantity", e.target.value === "" ? 0 : Number(e.target.value))} /></td>
        <td><input value=${m.unit} onInput=${(e) => set(i, "unit", e.target.value)} /></td>
        ${showPrices && html`<td class="num"><input type="number" step="0.01" min="0" value=${m.price} onInput=${(e) => set(i, "price", e.target.value === "" ? 0 : Number(e.target.value))} /></td>
        <td class="num">${L.euro((Number(m.quantity) || 0) * (Number(m.price) || 0))}</td>`}
        <td><button class="icon-btn danger-text" title="Position entfernen" onClick=${() => onChange(materials.filter((_, j) => j !== i))}><${Icon} name="x" /></button></td>
      </tr>`)}
      ${materials.length === 0 && html`<tr><td colspan="6" class="muted">Kein Material erfasst.</td></tr>`}</tbody>
      ${showPrices && materials.length > 0 && html`<tfoot><tr><td colspan="4">Materialsumme</td><td class="num">${L.euro(total)}</td><td></td></tr></tfoot>`}
    </table>
    <button class="btn ghost small" disabled=${materials.length >= 50} onClick=${() => onChange([...materials, { id: L.uuid(), name: "", quantity: 1, unit: "Stk.", price: 0 }])}><${Icon} name="plus" /> Materialposition hinzufügen</button>
    ${!showPrices && html`<p class="muted small">Nur Material und Menge eintragen. Preise ergänzt deine Firma.</p>`}
  </div>`;
}

function ProtocolForm({ p, onChange, plant, entryID, canAddPhotos, onSaveFirst, cleared, onSign }) {
  const set = (patch) => onChange({ ...p, ...patch });
  const setCheck = (i, patch) => {
    const checks = p.checks.map((c, j) => (j === i ? { ...c, ...patch } : c));
    onChange({ ...p, checks, ...(patch.status !== undefined ? { result: "" } : {}) });
  };
  const ex = p.exhaustMeasurement || { result: "", notes: "" };
  const rated = p.checks.length - L.openCount(p);
  const ready = !!p.result;
  return html`<div class="protocol">
    <h3 class="section-title">${L.PROTOCOLS[p.kind].title}</h3>
    <p class="muted small">Dokumentationsvorlage für Fachpersonal. Prüfumfang und Messwerte nach der Herstelleranleitung festlegen. Keine automatische Betriebsfreigabe. Nicht geprüft ist nicht gleich mängelfrei.</p>
    <div class="grid2">
      <${Text} label="Betreiber / Ansprechpartner" value=${p.operator} onInput=${(v) => set({ operator: v })} />
      <${Text} label="Herstelleranleitung / Prüfgrundlage" value=${p.reference} onInput=${(v) => set({ reference: v })} />
    </div>
    <div class="sub-head"><strong>Prüfpunkte · ${rated}/${p.checks.length} bewertet</strong>
      <button class="btn ghost small" disabled=${L.openCount(p) === 0} onClick=${() => onChange({ ...p, result: "", checks: p.checks.map((c) => (c.status === "offen" ? { ...c, status: "in Ordnung" } : c)) })}>Alle offenen als „In Ordnung“</button></div>
    <table class="table checks"><tbody>${p.checks.map((c, i) => html`<tr>
      <td class="check-label">${c.label}${(c.status === "Mangel" || c.note) && html`<input class="note" placeholder="Bemerkung / festgestellter Mangel" value=${c.note} onInput=${(e) => setCheck(i, { note: e.target.value })} />`}</td>
      <td class="status-cell"><div class="status-choice">${L.CHECK_STATUS.map((st) => html`<button type="button" title=${st.label} class=${c.status === st.v ? "on" : ""} style=${`--c:${st.color}`} onClick=${() => setCheck(i, { status: st.v })}>${st.short}</button>`)}</div></td>
    </tr>`)}</tbody></table>
    ${L.defectCount(p) > 0 && html`<p class="red small">${L.defectCount(p)} Prüfpunkt(e) als Mangel markiert.</p>`}
    <div class="sub-head"><strong>Messwerte</strong></div>
    <div class="grid3">${p.values.map((v, i) => html`<${Text} label=${v.label} value=${v.value} placeholder="Wert oder nicht zutreffend"
      onInput=${(val) => onChange({ ...p, values: p.values.map((x, j) => (j === i ? { ...x, value: val } : x)) })} />`)}</div>
    ${p.kind === "heating" && html`<div class="sub-head"><strong>Abgasmessung</strong></div>
      <div class="grid2"><${Select} label="Ergebnis" value=${ex.result} options=${L.EXHAUST} onChange=${(v) => set({ exhaustMeasurement: { ...ex, result: v } })} />
        <${Area} label="Bemerkungen / Nachstellung / Abschlussmessung" rows=${2} value=${ex.notes} onInput=${(v) => set({ exhaustMeasurement: { ...ex, notes: v } })} /></div>
      <p class="muted small">Für Feuerungsanlagen, soweit zutreffend. „Nachgestellt“ dokumentiert eine Anpassung, nicht automatisch eine bestandene Abschlussmessung.</p>
      ${canAddPhotos ? html`<${Gallery} plant=${plant} gallery=${{ entryID, code: "exhaust" }} photos=${D.galleryPhotos(plant, { entryID, code: "exhaust" })} />`
        : html`<button class="btn ghost small" onClick=${onSaveFirst}><${Icon} name="camera" /> Eintrag sichern, um den Messausdruck als Foto anzuhängen</button>`}`}
    <div class="grid2">
      <${Area} label="Mängel / Feststellungen" rows=${3} value=${p.defects} onInput=${(v) => set({ defects: v })} />
      <${Area} label="Maßnahmen / Empfehlungen" rows=${3} value=${p.actions} onInput=${(v) => set({ actions: v })} />
    </div>
    <${Select} label="Gesamtergebnis" value=${p.result} onChange=${(v) => set({ result: v })}
      options=${L.RESULTS.map((r) => ({ ...r, disabled: r.v === "" || (r.v === "ohne festgestellte Mängel" && !L.canBeDefectFree(p)) }))}
      hint=${!L.canBeDefectFree(p) ? "„Ohne festgestellte Mängel“ ist erst wählbar, wenn kein Prüfpunkt offen oder als Mangel markiert ist." : ""} />
    <div class="sub-head"><strong>Unterschriften</strong></div>
    ${cleared && html`<p class="notice amber"><${Icon} name="alert" /> Der Inhalt wurde geändert. Bereits erfasste Unterschriften wurden entfernt und müssen neu geleistet werden.</p>`}
    ${!ready && html`<p class="muted small">Unterschreiben ist möglich, sobald ein Gesamtergebnis gewählt ist.</p>`}
    <div class="sig-grid">${["contractor", "customer"].map((role) => {
      const sig = p.signatures?.[role];
      return html`<div class="sig-box">
        <span class="field-label">${role === "customer" ? "Kunde" : "Fachfirma / Monteur"}</span>
        ${sig ? html`<${SignatureSVG} strokes=${sig.strokes} /><small>${sig.name} · ${L.fmtDateTime(sig.signedAt)}</small>` : html`<div class="sig-empty">Noch nicht unterschrieben</div>`}
        <div class="form-actions left"><button class="btn ghost small" disabled=${!ready} onClick=${() => onSign(role)}><${Icon} name="signature" /> ${sig ? "Neu unterschreiben" : "Unterschreiben"}</button>
          ${sig && html`<button class="btn ghost small danger-text" onClick=${() => { const s = { ...p.signatures }; delete s[role]; onChange({ ...p, signatures: s }); }}>Entfernen</button>`}</div>
      </div>`;
    })}</div>
  </div>`;
}

// ---------- Unterschrift ----------
export function SignatureSVG({ strokes, cls = "sig-svg" }) {
  return html`<svg class=${cls} viewBox="0 0 600 200" preserveAspectRatio="xMidYMid meet">${strokes.map((st) =>
    html`<polyline points=${(st.length === 1 ? [st[0], [st[0][0] + 1, st[0][1]]] : st).map((pt) => pt.join(",")).join(" ")} fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />`)}</svg>`;
}
function SignaturePad({ role, initialName, onSave, onClose }) {
  const [name, setName] = useState(initialName);
  const [strokes, setStrokes] = useState([]);
  const canvas = useRef(), drawing = useRef(null);
  const points = strokes.reduce((n, s) => n + s.length, 0);
  const redraw = (list) => {
    const c = canvas.current, ctx = c.getContext("2d");
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.strokeStyle = "#0f172a"; ctx.lineWidth = 3; ctx.lineCap = "round"; ctx.lineJoin = "round";
    for (const st of list) {
      ctx.beginPath();
      st.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      if (st.length === 1) ctx.lineTo(st[0][0] + 1, st[0][1]);
      ctx.stroke();
    }
  };
  useEffect(() => redraw(strokes), [strokes]);
  const pos = (ev) => {
    const r = canvas.current.getBoundingClientRect();
    return [Math.max(0, Math.min(600, Math.round(((ev.clientX - r.left) / r.width) * 600))), Math.max(0, Math.min(200, Math.round(((ev.clientY - r.top) / r.height) * 200)))];
  };
  const down = (ev) => {
    if (strokes.length >= L.SIG.maxStrokes || points >= L.SIG.maxPoints) return;
    ev.target.setPointerCapture(ev.pointerId);
    drawing.current = [pos(ev)];
    setStrokes([...strokes, drawing.current]);
  };
  const move = (ev) => {
    if (!drawing.current) return;
    const pt = pos(ev), last = drawing.current[drawing.current.length - 1];
    if (Math.abs(pt[0] - last[0]) + Math.abs(pt[1] - last[1]) < 3) return;
    if (strokes.reduce((n, s) => n + s.length, 0) >= L.SIG.maxPoints) return;
    drawing.current.push(pt);
    setStrokes([...strokes.slice(0, -1), [...drawing.current]]);
  };
  const up = () => { drawing.current = null; };
  const save = () => {
    const sig = { name: name.trim(), signedAt: new Date().toISOString(), strokes };
    if (!L.signatureValid(sig)) return showError("Bitte Namen eintragen und unterschreiben.");
    onSave(sig);
  };
  return html`<${Modal} title=${"Unterschrift " + (role === "customer" ? "Kunde" : "Fachfirma")} wide onClose=${onClose}
    footer=${html`<button class="btn ghost" onClick=${() => setStrokes([])}>Löschen</button><span class="grow"></span><button class="btn ghost" onClick=${onClose}>Abbrechen</button><button class="btn primary" onClick=${save}>Übernehmen</button>`}>
    <${Text} label="Name in Druckbuchstaben" value=${name} onInput=${setName} required />
    <canvas class="sig-canvas" ref=${canvas} width="600" height="200" onPointerDown=${down} onPointerMove=${move} onPointerUp=${up} onPointerCancel=${up}></canvas>
    <p class="muted small">Mit Maus, Stift oder Finger auf dem Touchscreen unterschreiben. ${points}/${L.SIG.maxPoints} Punkte.</p>
  </${Modal}>`;
}

// ---------- Mangel ----------
const newDefect = (plantID) => ({ id: L.uuid(), plant_id: plantID, title: "", details: "", priority: "mittel", status: "offen", responsible: "", due_date: null, completed_at: null });
function DefectModal({ plant, initial, isNew, onClose }) {
  useStore();
  const [d, setD] = useState(initial);
  const [hasDue, setHasDue] = useState(!!initial.due_date);
  const [savedOnce, setSavedOnce] = useState(!isNew);
  const [busy, setBusy] = useState(false);
  const up = (k) => (v) => setD({ ...d, [k]: v });
  const live = D.plantById(plant.id) || plant;
  const save = (closeAfter) => attempt(setBusy, async () => {
    await D.saveDefect({ ...d, due_date: hasDue ? d.due_date || L.addDays(L.today(), 14) : null });
    setSavedOnce(true);
    if (closeAfter) { toast("Mangel gespeichert."); onClose(); }
  });
  const del = async () => {
    if (await confirmDialog("Diesen Mangel mit Fotos wirklich löschen?", { ok: "Löschen", danger: true })) {
      if (await attempt(setBusy, () => D.deleteDefect(d))) onClose();
    }
  };
  const stored = live.defects.find((x) => x.id === d.id);
  return html`<${Modal} title=${isNew ? "Neuer Mangel" : "Mangel"} wide busy=${busy} onClose=${onClose}
    footer=${html`${!isNew && html`<button class="btn ghost danger-text" onClick=${del}><${Icon} name="trash" /> Löschen</button>`}<span class="grow"></span>
      <button class="btn ghost" onClick=${onClose}>${savedOnce && isNew ? "Fertig" : "Abbrechen"}</button><button class="btn primary" disabled=${busy} onClick=${() => save(true)}>Sichern</button>`}>
    <${Text} label="Mangel kurz benennen" value=${d.title} onInput=${up("title")} required />
    <${Area} label="Beschreibung / Maßnahme" value=${d.details} onInput=${up("details")} rows=${3} />
    <div class="grid3">
      <div><span class="field-label">Priorität</span><${Segmented} value=${d.priority} onChange=${up("priority")} options=${L.PRIORITIES.map((x) => ({ v: x.v, label: x.label }))} /></div>
      <${Text} label="Verantwortlich" value=${d.responsible} onInput=${up("responsible")} />
      <${Select} label="Status" value=${d.status} options=${L.DEFECT_STATUS} onChange=${up("status")} />
    </div>
    <div class="grid3"><div><${Check} label="Fälligkeit festlegen" checked=${hasDue} onChange=${setHasDue} />
      ${hasDue && html`<${Text} label="Fällig am" type="date" value=${d.due_date || L.addDays(L.today(), 14)} onInput=${up("due_date")} />`}</div>
      ${stored?.status === "erledigt" && stored.completed_at && html`<${Info} label="Erledigt am" value=${L.fmtDateTime(stored.completed_at)} />`}</div>
    <h3 class="section-title">Mängelfotos</h3>
    ${savedOnce ? html`<${Gallery} plant=${live} gallery=${{ defectID: d.id }} photos=${D.galleryPhotos(live, { defectID: d.id })} />`
      : html`<button class="btn ghost" disabled=${busy} onClick=${() => save(false)}><${Icon} name="camera" /> Mangel sichern, um Fotos hinzuzufügen</button>`}
  </${Modal}>`;
}

// ---------- Einsatzplanung ----------
function JobPlanModal({ plant, onClose }) {
  useStore();
  const statusOnly = D.isShared(plant) && D.activeContract(plant.id)?.contractor !== D.state.userID;
  const [hasDate, setHasDate] = useState(!!plant.job_date);
  const [date, setDate] = useState(plant.job_date || L.today());
  const [tech, setTech] = useState(plant.job_technician || "");
  const [member, setMember] = useState(plant.job_member || "");
  const [status, setStatus] = useState(plant.job_status || "geplant");
  const [busy, setBusy] = useState(false);
  const team = D.activeTeamMembers();
  const save = () => attempt(setBusy, async () => {
    if (statusOnly) await D.saveJobPlan(plant.id, plant.job_date, plant.job_technician, plant.job_member, status);
    else await D.saveJobPlan(plant.id, hasDate ? date : null, tech, tech.trim() ? member || null : null, status);
    onClose();
  });
  return html`<${Modal} title=${"Einsatz zuweisen · " + plant.name} busy=${busy} onClose=${onClose}
    footer=${html`<button class="btn ghost" onClick=${onClose}>Abbrechen</button><button class="btn primary" disabled=${busy} onClick=${save}>Sichern</button>`}>
    ${statusOnly ? html`<${Info} label="Einsatztag" value=${L.fmtDay(plant.job_date)} /><${Info} label="Monteur" value=${plant.job_technician} />` : html`
      <${Check} label="Einsatz geplant" checked=${hasDate} onChange=${setHasDate} />
      ${hasDate && html`<${Text} label="Termin" type="date" value=${date} onInput=${setDate} />`}
      ${team.length > 0 && html`<${Select} label="Monteur aus dem Team" value=${member} options=${[{ v: "", label: "Ohne Team-Monteur" }, ...team.map((m) => ({ v: m.member, label: m.name }))]}
        onChange=${(v) => { setMember(v); const m = team.find((x) => x.member === v); if (m) setTech(m.name); }} />`}
      <${Text} label="Name des Monteurs" value=${tech} onInput=${setTech} />`}
    <span class="field-label">Status</span>
    <${Segmented} value=${status} onChange=${setStatus} options=${L.JOB_STATUS.map((j) => ({ v: j.v, label: j.label }))} />
    <p class="muted small">${statusOnly ? "Als Monteur meldest du hier den Stand des Einsatzes. Termin und Zuordnung plant deine Firma."
      : "Der Einsatz erscheint auch in der zentralen Einsatzplanung. Ein Monteur aus dem Team sieht ihn in seiner App."}</p>
  </${Modal}>`;
}

// ---------- Termine ----------
function AppointmentModal({ plant, appointment, onClose }) {
  const isNew = !appointment;
  const asContractor = D.isShared(plant);
  if (!isNew && !asContractor && L.isFromContractor(appointment)) return html`<${AppointmentResponse} plant=${plant} a=${appointment} onClose=${onClose} />`;
  if (!isNew && asContractor && !L.isFromContractor(appointment)) return html`<${Modal} title="Termin des Kunden" onClose=${onClose}
    footer=${html`<button class="btn primary" onClick=${onClose}>Schließen</button>`}>
    <${AppointmentRow} appointment=${appointment} plantName=${plant.name} />
    ${appointment.notes && html`<${Info} label="Hinweise" value=${appointment.notes} />`}
    <p class="muted small">Diesen Termin hat der Kunde selbst eingetragen. Ändern kann ihn nur der Kunde; schlage bei Bedarf einen eigenen Termin vor.</p></${Modal}>`;
  return html`<${AppointmentEditor} plant=${plant} initial=${appointment} asContractor=${asContractor} onClose=${onClose} />`;
}
function defaultStart() {
  const tomorrow = L.addDays(L.today(), 1);
  return L.berlinLocalToDate(`${tomorrow}T09:00`);
}
function AppointmentEditor({ plant, initial, asContractor, onClose }) {
  const isNew = !initial;
  const [a, setA] = useState(() => initial ? { ...initial } : { id: L.uuid(), plant_id: plant.id, starts_at: defaultStart().toISOString(), duration_minutes: 60, status: "proposed",
    notes: "", change_request: "", technician: plant.job_technician || "" });
  const [local, setLocal] = useState(L.dateToBerlinLocal(L.apptStart(a)));
  const [busy, setBusy] = useState(false);
  const up = (k) => (v) => setA({ ...a, [k]: v });
  const current = () => { const d = L.berlinLocalToDate(local); return { ...a, starts_at: d ? d.toISOString() : "" }; };
  const save = () => attempt(setBusy, async () => { await D.saveAppointment(current(), isNew); toast("Termin gespeichert."); onClose(); });
  const del = async () => { if (await confirmDialog("Diesen Termin löschen?", { ok: "Löschen", danger: true })) { if (await attempt(setBusy, () => D.deleteAppointment(a))) onClose(); } };
  const icsDownload = () => { const text = L.ics(current(), plant); if (text) downloadFile(`Wartung-${L.safeFileName(plant.name)}.ics`, text, "text/calendar"); };
  const durations = [15, 30, 45, 60, 90, 120, 150, 180, 240, 300, 360, 420, 480];
  if (!durations.includes(Number(a.duration_minutes))) durations.push(Number(a.duration_minutes));
  return html`<${Modal} title=${(isNew ? (asContractor ? "Termin vorschlagen" : "Neuer Termin") : "Termin") + " · " + plant.name} busy=${busy} onClose=${onClose}
    footer=${html`${!isNew && !asContractor && html`<button class="btn ghost danger-text" onClick=${del}><${Icon} name="trash" /> Löschen</button>`}<span class="grow"></span>
      <button class="btn ghost" onClick=${onClose}>Abbrechen</button><button class="btn primary" disabled=${busy} onClick=${save}>Sichern</button>`}>
    <div class="grid2">
      <${Text} label="Beginn (deutsche Zeit)" type="datetime-local" step="300" value=${local} onInput=${setLocal} />
      <${Select} label="Dauer" value=${String(a.duration_minutes)} options=${durations.sort((x, y) => x - y).map((m) => ({ v: String(m), label: L.duration(m) }))} onChange=${(v) => up("duration_minutes")(Number(v))} />
    </div>
    <${Text} label="Monteur" value=${a.technician} onInput=${up("technician")} />
    <${Area} label="Hinweise" value=${a.notes} onInput=${up("notes")} rows=${2} placeholder="Zugang, Ansprechpartner …" />
    ${asContractor ? html`<div class="block"><span class="field-label">Vorschlag an den Kunden</span>
        ${!isNew && html`<${Info} label="Status" value=${L.apptStatus(a.status).label} />
          ${a.status === "change_requested" && a.change_request && html`<p class="amber">Änderungswunsch des Kunden: ${a.change_request}</p>`}
          ${a.status !== "cancelled" ? html`<button class="btn ghost small danger-text" onClick=${() => up("status")("cancelled")}>Termin absagen</button>`
            : html`<button class="btn ghost small" onClick=${() => up("status")("proposed")}>Erneut vorschlagen</button>`}`}
        <p class="muted small">Der Kunde bestätigt, fragt eine Änderung an oder sagt ab. Jede Änderung von Zeit oder Dauer braucht eine neue Bestätigung.</p></div>`
      : html`<${Select} label="Status" value=${a.status} options=${L.APPT_STATUS.map((s) => ({ v: s.v, label: s.label }))} onChange=${up("status")} />
        ${a.status === "change_requested" && html`<${Area} label="Gewünschte Änderung" value=${a.change_request} onInput=${up("change_request")} rows=${2} />`}
        <p class="muted small">Eigene Termine verwaltest du selbst. Bestätigte Termine erscheinen als Erinnerung in der Übersicht.</p>`}
    ${!isNew && html`<div class="form-actions left">
      <button class="btn ghost small" onClick=${icsDownload}><${Icon} name="download" /> In Kalender übernehmen (.ics)</button>
      <a class="btn ghost small" href=${L.mailURL(current(), plant, D.activeProfile()?.name || "")}><${Icon} name="mail" /> ${a.status === "confirmed" ? "Bestätigung per E-Mail vorbereiten" : "Erinnerung per E-Mail vorbereiten"}</a></div>
      <p class="muted small">Die E-Mail öffnet sich in deinem Mailprogramm zum Prüfen; WärmePlan versendet nichts automatisch.</p>`}
  </${Modal}>`;
}
function AppointmentResponse({ plant, a, onClose }) {
  const [ask, setAsk] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const respond = (status) => attempt(setBusy, async () => { await D.respondToAppointment(a, status, text); toast("Antwort gespeichert."); onClose(); });
  return html`<${Modal} title="Terminvorschlag" busy=${busy} onClose=${onClose} footer=${html`<button class="btn ghost" onClick=${onClose}>Schließen</button>`}>
    <p class="accent">Vorschlag von ${a.author_name}</p>
    <${AppointmentRow} appointment=${a} plantName=${plant.name} />
    ${a.notes && html`<${Info} label="Hinweise" value=${a.notes} />`}
    ${a.version > 1 && html`<${Info} label="Fassung" value=${`${a.version}. Vorschlag`} />`}
    <p class="muted small">Zeiten in deutscher Zeit (Europe/Berlin).</p>
    ${a.status !== "cancelled" && html`<div class="block">
      ${a.status !== "confirmed" && html`<button class="btn primary big" disabled=${busy} onClick=${() => respond("confirmed")}><${Icon} name="check" /> Termin bestätigen</button>`}
      ${ask ? html`<${Area} label="Welche Änderung?" value=${text} onInput=${setText} rows=${2} placeholder="z. B. lieber nachmittags" />
        <button class="btn ghost" disabled=${busy || !text.trim()} onClick=${() => respond("change_requested")}>Änderungswunsch senden</button>`
        : html`<button class="btn ghost" onClick=${() => setAsk(true)}><${Icon} name="refresh" /> Änderung anfragen</button>`}
      <button class="btn ghost danger-text" disabled=${busy} onClick=${() => respond("cancelled")}><${Icon} name="x" /> Termin absagen</button>
      <p class="muted small">Die Fachfirma sieht deine Antwort in ihrer App. Es wird keine E-Mail verschickt.</p></div>`}
    ${a.status === "confirmed" && html`<button class="btn ghost small" onClick=${() => downloadFile(`Wartung-${L.safeFileName(plant.name)}.ics`, L.ics(a, plant), "text/calendar")}><${Icon} name="download" /> In Kalender übernehmen (.ics)</button>`}
  </${Modal}>`;
}

// ---------- Fotos ----------
function Thumb({ photo, onOpen }) {
  const [url, setUrl] = useState(null);
  useEffect(() => { let on = true; D.photoURL(photo).then((u) => on && setUrl(u)).catch(() => {}); return () => { on = false; }; }, [photo.id]);
  return html`<button class="thumb" onClick=${() => onOpen(url)} title=${photo.name}>${url ? html`<img src=${url} alt=${photo.name} loading="lazy" />` : html`<span class="spinner small"></span>`}</button>`;
}
export function Gallery({ plant, gallery, photos }) {
  const [busy, setBusy] = useState(false);
  const [view, setView] = useState(null);
  const input = useRef();
  const shared = D.isShared(plant);
  const onFiles = (e) => {
    const files = [...(e.target.files || [])];
    e.target.value = "";
    if (files.length) attempt(setBusy, () => D.addPhotos(files, plant, gallery));
  };
  const del = async (photo) => {
    if (await confirmDialog("Dieses Foto löschen?", { ok: "Löschen", danger: true })) { if (await attempt(setBusy, () => D.deletePhoto(photo))) setView(null); }
  };
  return html`<div class="gallery">
    ${photos.map((ph) => html`<${Thumb} photo=${ph} onOpen=${(url) => setView({ photo: ph, url })} />`)}
    ${photos.length < D.MAX_PHOTOS && html`<button class="thumb add" disabled=${busy} onClick=${() => input.current.click()}>${busy ? html`<span class="spinner small"></span>` : html`<${Icon} name="camera" size=${22} /><small>Fotos hinzufügen</small>`}</button>`}
    <input type="file" accept="image/*" multiple hidden ref=${input} onChange=${onFiles} />
    ${view && html`<div class="lightbox" onClick=${() => setView(null)}>
      <img src=${view.url} alt=${view.photo.name} onClick=${(e) => e.stopPropagation()} />
      <div class="lightbox-bar" onClick=${(e) => e.stopPropagation()}>
        <span>${view.photo.name}${view.photo.author_name ? " · " + view.photo.author_name : ""}</span><span class="grow"></span>
        <a class="btn white small" href=${view.url} download=${view.photo.name}><${Icon} name="download" /> Speichern</a>
        ${!shared && html`<button class="btn white small" onClick=${() => del(view.photo)}><${Icon} name="trash" /> Löschen</button>`}
        <button class="btn white small" onClick=${() => setView(null)}><${Icon} name="x" /></button>
      </div></div>`}
  </div>`;
}

// ---------- QR-Code ----------
export function qrSVG(text, size = 260) {
  const qr = window.qrcode(0, "M");
  qr.addData(text);
  qr.make();
  const n = qr.getModuleCount(), q = 4, total = n + 2 * q;
  let path = "";
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) path += `M${c + q},${r + q}h1v1h-1z`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="${size}" height="${size}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path d="${path}" fill="#0f172a"/></svg>`;
}
function QRModal({ plant, onClose }) {
  const svg = qrSVG(L.plantLink(plant.id));
  const detail = [plant.kind, [plant.manufacturer, plant.model].filter(Boolean).join(" "), plant.serial ? "SN " + plant.serial : ""].filter(Boolean).join(" · ");
  const print = () => {
    const w = window.open("", "_blank");
    if (!w) return showError("Bitte Pop-ups für diese Seite erlauben, um den Aufkleber zu drucken.");
    w.document.write(`<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><title>QR-Aufkleber ${escapeHTML(plant.name)}</title>
      <style>body{font-family:-apple-system,system-ui,sans-serif;color:#0f172a;text-align:center;margin:0;padding:24px}.s{width:70mm;margin:0 auto;border:1px dashed #cbd5e1;padding:6mm}
      .s svg{width:100%;height:auto}h1{font-size:15pt;margin:3mm 0 1mm}p{font-size:9pt;color:#475569;margin:1mm 0}@media print{.s{border:none}}</style></head>
      <body><div class="s">${qrSVG(L.plantLink(plant.id), 600)}<h1>${escapeHTML(plant.name)}</h1><p>${escapeHTML(detail)}</p>
      <p style="color:#64748b">Scannen öffnet die Anlagenakte in „Wärme, Wasser, Luft, Solar Plan“ (Anmeldung nötig).</p></div>
      <script>window.onload=()=>{window.print();}<\/script></body></html>`);
    w.document.close();
  };
  return html`<${Modal} title="QR-Code der Anlage" onClose=${onClose}
    footer=${html`<button class="btn ghost" onClick=${() => downloadFile(`QR-${L.safeFileName(plant.name)}.svg`, qrSVG(L.plantLink(plant.id), 1000), "image/svg+xml")}><${Icon} name="download" /> Als Bild (SVG)</button>
      <button class="btn primary" onClick=${print}><${Icon} name="printer" /> Aufkleber drucken</button>`}>
    <div class="qr-box"><div class="qr" dangerouslySetInnerHTML=${{ __html: svg }}></div>
      <strong>${plant.name}</strong><small class="muted">${detail}</small></div>
    <p class="muted small">Derselbe Code wie in der iPhone-App: Ein Scan mit der iPhone-Kamera öffnet die Anlage direkt in WärmePlan.</p>
  </${Modal}>`;
}
export const escapeHTML = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// ---------- Wartungsbericht ----------
export function openReport(plant, entry) {
  const w = window.open("", "_blank");
  if (!w) return showError("Bitte Pop-ups für diese Seite erlauben, um den Wartungsbericht zu öffnen.");
  const profile = D.activeProfile();
  const isOwnBusiness = D.activeMode() === "business";
  renderReport(w, { plant, entry, profile, logoURL: isOwnBusiness ? D.state.logoURL : null, showPrices: D.managesPrices(plant) });
}
