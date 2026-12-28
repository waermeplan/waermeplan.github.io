// Notdienst (nur Fachfirma): Die Firma trägt ein, wer Bereitschaft hat; Monteure sehen den Plan ihrer Firma.
import { html, useState, useEffect, useStore, Icon, Pill, Card, Modal, Text, Area, Select, PageHead, attempt, confirmDialog, toast } from "./ui.js";
import * as L from "./logic.js";
import * as D from "./data.js";

function DutyRow({ duty: d }) {
  const team = D.myTeams().find((t) => t.company === d.company);
  return html`<div class="row">
    <span class="row-icon solid" style="background:linear-gradient(135deg,#f97316,#e11d48)"><${Icon} name="phone" /></span>
    <div class="row-text"><strong>${d.name}${d.member && d.member === D.state.userID ? " (du)" : ""}</strong>
      <span class="muted">${L.fmtDateTime(L.dutyStart(d))} bis ${L.fmtDateTime(L.dutyEnd(d))}</span>
      ${d.phone && html`<small class="accent"><${Icon} name="phone" size=${12} /> ${d.phone}</small>`}
      ${d.notes && html`<small class="muted">${d.notes}</small>`}
      ${team && html`<small class="accent">Firma: ${team.company_name}</small>`}</div>
    ${L.dutyCurrent(d) && html`<${Pill} text="Jetzt" color="var(--green)" />`}
  </div>`;
}

/** Übersicht: wer hat gerade Notdienst, wer als Nächstes? Dazu die Erinnerung, solange die Seite offen ist. */
export function DutyBanner() {
  const s = useStore();
  const [now, setNow] = useState(new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 60000); return () => clearInterval(t); }, []);
  const current = s.duties.filter((d) => L.dutyCurrent(d, now));
  const next = s.duties.find((d) => L.dutyStart(d) > now);
  if (!current.length && !next) return null;
  const hints = s.duties.map((d) => L.dutyReminder(d, s.userID, now)).filter(Boolean);
  return html`<div class="banner amber"><strong><${Icon} name="phone" /> Notdienst</strong>
    ${hints.map((t) => html`<span><${Icon} name="bell" size=${14} /> ${t}</span>`)}
    ${current.map((d) => html`<a href="#/notdienst">Jetzt: ${d.name}${d.phone ? " · " + d.phone : ""} · bis ${L.fmtDateTime(L.dutyEnd(d))}</a>`)}
    ${next && html`<a href="#/notdienst">Als Nächstes: ${next.name} ab ${L.fmtDateTime(L.dutyStart(next))}</a>`}</div>`;
}

export function DutyPage() {
  const s = useStore();
  const [editing, setEditing] = useState(null);
  const [showPast, setShowPast] = useState(false);
  const now = new Date();
  const current = s.duties.filter((d) => L.dutyCurrent(d, now)), upcoming = s.duties.filter((d) => L.dutyStart(d) > now), past = s.duties.filter((d) => L.dutyPast(d, now)).reverse();
  const row = (d) => (D.canEditDuty(d) ? html`<button class="row-link plain" onClick=${() => setEditing({ duty: d, isNew: false })}><${DutyRow} duty=${d} /></button>` : html`<${DutyRow} duty=${d} />`);
  const add = () => setEditing({ duty: D.newDuty(), isNew: true });
  return html`
    <${PageHead} title="Notdienst" sub="Wer hat wann Bereitschaft?"><button class="btn primary" onClick=${add}><${Icon} name="plus" /> Notdienst eintragen</button></${PageHead}>
    <div class="two-col">
      <${Card} title="Jetzt im Notdienst">${current.length ? html`<div class="rows">${current.map(row)}</div>` : html`<p class="muted pad">Gerade ist kein Notdienst eingetragen.</p>`}</${Card}>
      <${Card} title=${`Geplant · ${upcoming.length}`} footer="Erinnerungen als Mitteilung gibt es in der iPhone-App unter „Notdienst“. Hier erscheint ein Hinweis auf der Übersicht, solange die Seite offen ist.">
        ${upcoming.length ? html`<div class="rows">${upcoming.map(row)}</div>` : html`<p class="muted pad">Noch keine weiteren Dienste geplant.</p>`}
        ${past.length > 0 && html`<button class="btn link" onClick=${() => setShowPast(!showPast)}>${showPast ? "Vergangene ausblenden" : `Vergangene Dienste (${past.length})`}</button>
          ${showPast && html`<div class="rows">${past.map(row)}</div>`}`}
      </${Card}>
    </div>
    ${editing && html`<${DutyModal} initial=${editing.duty} isNew=${editing.isNew} onClose=${() => setEditing(null)} />`}`;
}

function DutyModal({ initial, isNew, onClose }) {
  const members = D.activeTeamMembers();
  const [d, setD] = useState({ ...initial });
  const [person, setPerson] = useState(!d.member ? "other" : d.member === D.state.userID ? "me" : members.some((m) => m.member === d.member) ? d.member : "other");
  const [start, setStart] = useState(L.dateToBerlinLocal(L.dutyStart(d)));
  const [end, setEnd] = useState(L.dateToBerlinLocal(L.dutyEnd(d)));
  const [busy, setBusy] = useState(false);
  const moveStart = (v) => {
    const old = L.berlinLocalToDate(start), next = L.berlinLocalToDate(v), e = L.berlinLocalToDate(end);
    setStart(v);
    if (old && next && e) setEnd(L.dateToBerlinLocal(new Date(next.getTime() + Math.max(3600000, e - old)))); // Dauer beibehalten
  };
  const save = () => attempt(setBusy, async () => {
    const s = L.berlinLocalToDate(start), e = L.berlinLocalToDate(end);
    if (!s || !e) throw new Error("Bitte Beginn und Ende angeben.");
    const profile = D.activeProfile(), m = members.find((x) => x.member === person);
    const who = person === "me" ? { member: D.state.userID, name: profile?.contact || profile?.name || "" } : person === "other" ? { member: null, name: d.name } : { member: m.member, name: m.name };
    await D.saveDuty({ ...d, ...who, starts_at: L.isoInstant(s), ends_at: L.isoInstant(e) });
    toast("Notdienst gespeichert.");
    onClose();
  });
  const del = async () => {
    if (await confirmDialog(`Notdienst von ${d.name} löschen?`, { ok: "Löschen", danger: true })) { if (await attempt(setBusy, () => D.deleteDuty(d))) onClose(); }
  };
  return html`<${Modal} title=${isNew ? "Notdienst eintragen" : "Notdienst ändern"} busy=${busy} onClose=${onClose}
    footer=${html`${!isNew && html`<button class="btn ghost danger-text" disabled=${busy} onClick=${del}><${Icon} name="trash" /> Löschen</button>`}<span class="grow"></span>
      <button class="btn ghost" onClick=${onClose}>Abbrechen</button><button class="btn primary" disabled=${busy} onClick=${save}>Sichern</button>`}>
    <${Select} label="Monteur" value=${person} onChange=${setPerson} options=${[...members.map((m) => ({ v: m.member, label: m.name })), { v: "me", label: "Ich selbst" }, { v: "other", label: "Anderer Name" }]}
      hint="Monteure aus deinem Team sehen ihren Dienst in der eigenen App und können sich dort erinnern lassen." />
    ${person === "other" && html`<${Text} label="Name des Monteurs" value=${d.name} onInput=${(v) => setD({ ...d, name: v })} required />`}
    <${Text} label="Telefon im Notdienst" type="tel" value=${d.phone} onInput=${(v) => setD({ ...d, phone: v })} />
    <div class="grid2"><${Text} label="Beginn" type="datetime-local" value=${start} onInput=${moveStart} /><${Text} label="Ende" type="datetime-local" value=${end} onInput=${setEnd} /></div>
    <${Area} label="Hinweis" value=${d.notes} onInput=${(v) => setD({ ...d, notes: v })} rows=${2} placeholder="z. B. Bereitschaftshandy, Vertretung" />
  </${Modal}>`;
}
