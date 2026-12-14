// Zusammenarbeit: Wartungsverträge mit Freigabecode, Team und Monteure, persönliche Monteur-Hinweise.
import { html, useState, useEffect, useStore, Icon, Pill, Empty, Info, Card, Modal, Text, Area, Select, Check, attempt, confirmDialog,
  toast, navigate, copyText, Link, PageHead, CategoryIcon } from "./ui.js";
import * as L from "./logic.js";
import * as D from "./data.js";
import { PlantTable } from "./app.js";

// ---------- Verträge ----------
function contractColor(c) {
  if (L.contractExpired(c)) return "var(--amber)";
  return c.status === "active" ? "var(--green)" : c.status === "pending" ? "var(--accent)" : "var(--grey)";
}
function counterpart(c) {
  if (c.contractor === D.state.userID) return c.customer_name ? `Kunde: ${c.customer_name}` : "Noch kein Kunde";
  return `Fachfirma: ${c.contractor_name}`;
}
function ContractTable({ list }) {
  return html`<div class="table-wrap"><table class="table">
    <thead><tr><th>Vertrag</th><th>Partner</th><th>Anlagen</th><th>Angelegt</th><th>Status</th></tr></thead>
    <tbody>${list.map((c) => html`<tr class="clickable" onClick=${() => navigate("/vertrag/" + c.id)}>
      <td><div class="cell-main"><span class=${"doc-icon" + (c.status === "active" ? " on" : "")}><${Icon} name="doc" /></span><a href=${"#/vertrag/" + c.id} onClick=${(e) => e.stopPropagation()}><strong>${c.title}</strong></a></div></td>
      <td>${counterpart(c)}</td><td>${c.status === "active" ? `${c.plant_ids.length} freigegeben` : "–"}</td>
      <td>${L.fmtDay(L.dayOf(L.parseInstant(c.created_at) || new Date()))}</td>
      <td><${Pill} text=${L.contractStatusLabel(c)} color=${contractColor(c)} /></td></tr>`)}</tbody></table></div>`;
}
export function ContractsPage() {
  const s = useStore();
  const [modal, setModal] = useState(null);
  const [showEnded, setShowEnded] = useState(false);
  useEffect(() => { D.reloadCollaboration(); }, []);
  const isBusiness = D.activeMode() === "business";
  const open = s.contracts.filter((c) => c.status === "pending"), active = s.contracts.filter((c) => c.status === "active");
  const ended = s.contracts.filter((c) => c.status !== "pending" && c.status !== "active");
  return html`
    <${PageHead} title="Wartungsverträge" sub=${isBusiness ? "Kunden geben dir per Freigabecode ihre Anlagen frei." : "Verträge mit deiner Fachfirma"}>
      <button class="btn ghost" onClick=${() => setModal("accept")}><${Icon} name="key" /> Vertrag mit Freigabecode annehmen</button>
      ${isBusiness && html`<button class="btn primary" onClick=${() => setModal("create")}><${Icon} name="plus" /> Neue Vertragsanfrage</button>`}
    </${PageHead}>
    <p class="intro muted">${isBusiness
      ? "Die Fachfirma legt eine Anfrage an und gibt dem Kunden den Freigabecode. Erst wenn der Kunde bestätigt und Anlagen auswählt, kann die Fachfirma dort Wartungen, Fotos, Mängel und Terminvorschläge eintragen."
      : "Deine Fachfirma gibt dir einen Freigabecode. Du prüfst den Vertrag, wählst deine Anlagen aus und bestätigst. Danach siehst du ihre Wartungen und bestätigst ihre Terminvorschläge. Den Zugriff kannst du jederzeit entziehen."}</p>
    ${s.contracts.length === 0 && html`<${Card}><${Empty} icon="doc" title="Noch keine Verträge" text=${isBusiness ? "Lege eine Vertragsanfrage an und gib deinem Kunden den Freigabecode." : "Sobald dir deine Fachfirma einen Freigabecode gibt, nimmst du den Vertrag hier an."} /></${Card}>`}
    ${active.length > 0 && html`<${Card} title=${`Aktiv · ${active.length}`}><${ContractTable} list=${active} /></${Card}>`}
    ${open.length > 0 && html`<${Card} title=${`Offene Anfragen · ${open.length}`}><${ContractTable} list=${open} /></${Card}>`}
    ${ended.length > 0 && html`<${Card} title=${`Beendet · ${ended.length}`} actions=${html`<button class="btn ghost small" onClick=${() => setShowEnded(!showEnded)}>${showEnded ? "Ausblenden" : "Anzeigen"}</button>`}>
      ${showEnded && html`<${ContractTable} list=${ended} />`}</${Card}>`}
    ${modal === "create" && html`<${ContractCreate} onClose=${() => setModal(null)} />`}
    ${modal === "accept" && html`<${ContractAccept} onClose=${() => setModal(null)} />`}`;
}

/** Zeigt einen Code genau einmal, mit Kopieren. */
export function ShareCodeModal({ code, title, message, shareText, onClose }) {
  return html`<${Modal} title=${title} onClose=${onClose} footer=${html`<button class="btn ghost" onClick=${() => copyText(shareText)}><${Icon} name="copy" /> Text mit Code kopieren</button><button class="btn primary" onClick=${onClose}>Fertig</button>`}>
    <div class="code-box"><span class="code">${L.formatCode(code)}</span><button class="btn ghost small" onClick=${() => copyText(L.formatCode(code))}><${Icon} name="copy" /> Kopieren</button></div>
    <p class="muted">${message}</p>
  </${Modal}>`;
}

function ContractCreate({ onClose }) {
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [share, setShare] = useState(false);
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState(null);
  if (created) return html`<${ShareCodeModal} code=${created.code} title="Freigabecode für den Kunden" onClose=${onClose}
    message="Gib diesen Code deinem Kunden. Er gibt ihn in der App oder im Browser unter Wartungsverträge → „Vertrag mit Freigabecode annehmen“ ein. Der Code gilt 7 Tage, nur einmal und wird nicht wieder angezeigt."
    shareText=${`Freigabecode für den Wartungsvertrag „${title}“ in WärmePlan (Wärme, Wasser, Luft, Solar Plan): ${L.formatCode(created.code)} (7 Tage gültig). In der App oder im Browser unter Wartungsverträge → „Vertrag mit Freigabecode annehmen“ eingeben.`} />`;
  return html`<${Modal} title="Neue Vertragsanfrage" wide busy=${busy} onClose=${onClose}
    footer=${html`<button class="btn ghost" onClick=${onClose}>Abbrechen</button><button class="btn primary" disabled=${busy || !title.trim()} onClick=${() => attempt(setBusy, async () => setCreated(await D.createContract(title, content, share)))}>Anlegen</button>`}>
    <${Text} label="Vertragsbezeichnung" value=${title} onInput=${setTitle} placeholder="z. B. Wartungsvertrag Heizung" required />
    <${Area} label="Vereinbarter Inhalt, Leistungen, Unterlagenreferenz" value=${content} onInput=${setContent} rows=${6}
      hint="Der Kunde sieht Bezeichnung und Inhalt, bevor er bestätigt. WärmePlan prüft keine rechtliche Wirksamkeit." />
    <${Check} label="Kontaktdaten der Fachfirma zeigen" checked=${share} onChange=${setShare} hint="Ansprechpartner, Anschrift, Telefon und Kontakt-E-Mail aus deinem Profil werden dem Kunden angezeigt (unbestätigt)." />
  </${Modal}>`;
}

function ContactInfos({ contact }) {
  if (!contact) return null;
  return html`${contact.contact && html`<${Info} label="Ansprechpartner" value=${contact.contact} />`}${contact.address && html`<${Info} label="Anschrift" value=${contact.address} />`}
    ${contact.phone && html`<${Info} label="Telefon" value=${contact.phone} />`}${contact.email && html`<${Info} label="E-Mail (unbestätigt)" value=${contact.email} />`}`;
}
function PlantPicker({ selected, setSelected }) {
  useStore();
  const own = D.state.plants.filter((p) => !D.isShared(p));
  const toggle = (id) => setSelected(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);
  if (!own.length) return html`<p class="muted">In diesem Zugang gibt es noch keine Anlagen. Lege zuerst deine Anlagen an.</p>`;
  return html`<div class="picker">${own.map((p) => html`<label class=${"pick" + (selected.includes(p.id) ? " on" : "")}>
    <input type="checkbox" checked=${selected.includes(p.id)} onChange=${() => toggle(p.id)} /><${CategoryIcon} category=${p.category} size=${30} />
    <span><strong>${p.name}</strong><small>${L.CATEGORIES[p.category].short} · ${p.kind}</small></span></label>`)}</div>`;
}
function ContractAccept({ onClose }) {
  const [code, setCode] = useState("");
  const [preview, setPreview] = useState(null);
  const [selected, setSelected] = useState([]);
  const [share, setShare] = useState(false);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const check = () => attempt(setBusy, async () => {
    const p = await D.previewContract(code);
    setPreview(p);
    const own = D.state.plants.filter((x) => !D.isShared(x));
    if (own.length === 1) setSelected([own[0].id]);
  });
  const accept = () => attempt(setBusy, async () => { await D.acceptContract(code, selected, share); toast("Vertrag bestätigt."); onClose(); });
  return html`<${Modal} title="Vertrag annehmen" wide busy=${busy} onClose=${onClose}
    footer=${html`<button class="btn ghost" onClick=${onClose}>Abbrechen</button>
      ${preview ? html`<button class="btn primary" disabled=${!consent || !selected.length || busy} onClick=${accept}><${Icon} name="shield" /> Vertrag bestätigen</button>`
        : html`<button class="btn primary" disabled=${busy || !code} onClick=${check}>Code prüfen</button>`}`}>
    <${Text} label="Freigabecode" value=${code} placeholder="z. B. 7KRM-4DWP-X9FH" cls="mono" onInput=${(v) => { setCode(v); setPreview(null); setConsent(false); }}
      onKeyDown=${(e) => { if (e.key === "Enter" && !preview && code) check(); }} hint="Groß-/Kleinschreibung, Leerzeichen und Bindestriche spielen keine Rolle." />
    ${preview && html`
      <h3 class="section-title">Vertrag</h3>
      <div class="infos"><${Info} label="Fachfirma" value=${preview.contractor_name} /><${Info} label="Bezeichnung" value=${preview.title} />
        ${preview.invite_expires_at && html`<${Info} label="Code gültig bis" value=${L.fmtDateTime(preview.invite_expires_at)} />`}<${ContactInfos} contact=${preview.contractor_contact} /></div>
      ${preview.content && html`<p class="contract-text">${preview.content}</p>`}
      <h3 class="section-title">Freigegebene Anlagen · ${selected.length}</h3>
      <${PlantPicker} selected=${selected} setSelected=${setSelected} />
      <p class="muted small">Nur diese Anlagen sieht die Fachfirma. Die Auswahl lässt sich später ändern.</p>
      <${Check} label="Meine Kontaktdaten der Fachfirma zeigen" checked=${share} onChange=${setShare} />
      <${Check} label="Ich bestätige den Vertrag und erlaube der Fachfirma, an den ausgewählten Anlagen Wartungen, Protokolle, Fotos, Mängel und Terminvorschläge einzutragen." checked=${consent} onChange=${setConsent}
        hint="Deine Daten bleiben bei dir. Die Fachfirma kann nichts löschen. Du kannst den Zugriff jederzeit sofort entziehen." />`}
  </${Modal}>`;
}

export function ContractDetail({ id }) {
  const s = useStore();
  const [modal, setModal] = useState(null);
  const [busy, setBusy] = useState(false);
  const c = s.contracts.find((x) => x.id === id);
  if (!c) return html`<${Empty} icon="doc" title="Vertrag nicht gefunden"><${Link} to="/vertraege" cls="btn primary">Zu den Verträgen</${Link}></${Empty}>`;
  const role = c.contractor === s.userID ? "contractor" : c.customer === s.userID ? "customer" : null;
  const run = (fn) => attempt(setBusy, fn);
  const plants = c.plant_ids.map((pid) => D.plantById(pid)).filter(Boolean);
  const missing = c.plant_ids.length - plants.length;
  const newCode = () => run(async () => setModal({ kind: "code", code: await D.newContractCode(c.id) }));
  const revoke = async () => { if (await confirmDialog("Zugriff der Fachfirma sofort entziehen? Der Vertrag selbst wird damit nicht gekündigt.", { ok: "Zugriff entziehen", danger: true })) run(() => D.revokeContract(c.id)); };
  const withdraw = async () => {
    if (await confirmDialog(c.status === "pending" ? "Anfrage zurückziehen? Der Code wird ungültig." : "Eigenen Zugriff auf die Kundenanlagen beenden?", { ok: c.status === "pending" ? "Zurückziehen" : "Beenden", danger: true })) run(() => D.withdrawContract(c.id));
  };
  return html`
    <${PageHead} title=${c.title} sub=${counterpart(c)} back=${{ to: "/vertraege", label: "Wartungsverträge" }}>
      <${Pill} text=${L.contractStatusLabel(c)} color=${contractColor(c)} />
    </${PageHead}>
    <div class="two-col">
      <div>
        ${c.content && html`<${Card} title="Vereinbarter Inhalt"><p class="contract-text">${c.content}</p></${Card}>`}
        <${Card} title=${role === "contractor" ? "Kunde" : "Fachfirma"}>
          <div class="infos">
            ${role === "contractor" ? html`<${Info} label="Name" value=${c.customer_name || "Noch nicht bestätigt"} />${c.customer_scope && html`<${Info} label="Zugang" value=${L.MODES[c.customer_scope]?.label} />`}<${ContactInfos} contact=${c.customer_contact} />`
              : html`<${Info} label="Name" value=${c.contractor_name} />${c.status === "active" && html`<${ContactInfos} contact=${c.contractor_contact} />`}`}
            ${c.accepted_at && html`<${Info} label="Bestätigt am" value=${L.fmtDateTime(c.accepted_at)} />`}
            ${c.ended_at && html`<${Info} label="Beendet am" value=${L.fmtDateTime(c.ended_at)} />`}
            ${c.termination_date && html`<${Info} label="Kündigung zum" value=${L.fmtDay(c.termination_date)} />`}
            ${c.termination_note && html`<${Info} label="Mitteilung" value=${c.termination_note} />`}
          </div>
        </${Card}>
        ${c.status === "pending" && role === "contractor" && html`<${Card} title="Freigabecode" footer="Der Code wird nur einmal angezeigt. Ein neuer Code macht den alten ungültig.">
          ${c.invite_expires_at && html`<${Info} label=${L.contractExpired(c) ? "Code abgelaufen am" : "Code gültig bis"} value=${L.fmtDateTime(c.invite_expires_at)} />`}
          <button class="btn ghost" disabled=${busy} onClick=${newCode}><${Icon} name="refresh" /> Neuen Freigabecode erzeugen</button></${Card}>`}
        ${(c.status === "active" || c.status === "pending") && html`<${Card} title="Vertrag beenden" footer="Entzug und Kündigung beenden den Zugriff der Fachfirma sofort. Vorhandene Anlagen, Wartungen und Fotos bleiben beim Kunden. Es wird nichts automatisch zugestellt.">
          <div class="form-actions left">
            ${role === "customer" && c.status === "active" && html`<button class="btn ghost danger-text" disabled=${busy} onClick=${revoke}>Zugriff sofort entziehen</button>`}
            ${c.status === "active" && html`<button class="btn ghost danger-text" disabled=${busy} onClick=${() => setModal({ kind: "terminate" })}>Kündigung dokumentieren</button>`}
            ${role === "contractor" && html`<button class="btn ghost danger-text" disabled=${busy} onClick=${withdraw}>${c.status === "pending" ? "Anfrage zurückziehen" : "Eigenen Zugriff beenden"}</button>`}
          </div></${Card}>`}
      </div>
      <div>
        ${(c.status === "active" || c.plant_ids.length > 0) && html`<${Card} title=${`Freigegebene Anlagen · ${c.plant_ids.length}`}
          actions=${role === "customer" && c.status === "active" && html`<button class="btn ghost small" onClick=${() => setModal({ kind: "plants" })}><${Icon} name="edit" /> Freigabe ändern</button>`}>
          <${PlantTable} plants=${plants} />
          ${missing > 0 && html`<p class="muted pad">${missing} Anlage(n) ${c.status === "active" ? "nicht in diesem Zugang" : "ohne Zugriff"}.</p>`}
        </${Card}>`}
        ${c.events.length > 0 && html`<${Card} title="Verlauf"><ul class="timeline">${[...c.events].reverse().map((e) => html`<li><strong>${e.text}</strong><small class="muted">${e.role === "customer" ? "Kunde" : "Fachfirma"} · ${L.fmtDateTime(e.at)}</small></li>`)}</ul></${Card}>`}
      </div>
    </div>
    ${modal?.kind === "code" && html`<${ShareCodeModal} code=${modal.code} title="Neuer Freigabecode" onClose=${() => setModal(null)}
      message="Der alte Code ist jetzt ungültig. Dieser gilt 7 Tage und nur einmal." shareText=${`Freigabecode für den Wartungsvertrag „${c.title}“: ${L.formatCode(modal.code)} (7 Tage gültig).`} />`}
    ${modal?.kind === "terminate" && html`<${TerminateModal} c=${c} onClose=${() => setModal(null)} />`}
    ${modal?.kind === "plants" && html`<${PlantsModal} c=${c} onClose=${() => setModal(null)} />`}`;
}
function TerminateModal({ c, onClose }) {
  const [hasDate, setHasDate] = useState(true);
  const [date, setDate] = useState(() => { const d = new Date(); d.setMonth(d.getMonth() + 3); return L.dayOf(d); });
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  return html`<${Modal} title="Kündigung dokumentieren" busy=${busy} onClose=${onClose}
    footer=${html`<button class="btn ghost" onClick=${onClose}>Abbrechen</button><button class="btn danger" disabled=${busy} onClick=${() => attempt(setBusy, async () => { await D.terminateContract(c.id, hasDate ? date : null, note); onClose(); })}>Dokumentieren</button>`}>
    <${Check} label="Gewünschtes Vertragsende" checked=${hasDate} onChange=${setHasDate} />
    ${hasDate && html`<${Text} label="Zum" type="date" value=${date} onInput=${setDate} />`}
    <${Area} label="Mitteilung (optional)" value=${note} onInput=${setNote} rows=${3} />
    <p class="muted small">Dokumentiert die Kündigung in WärmePlan und beendet den Zugriff der Fachfirma sofort. Keine Fristprüfung, keine Prüfung der rechtlichen Wirksamkeit und kein Versand an die andere Seite.</p>
  </${Modal}>`;
}
function PlantsModal({ c, onClose }) {
  const [selected, setSelected] = useState(c.plant_ids);
  const [busy, setBusy] = useState(false);
  return html`<${Modal} title="Freigabe ändern" wide busy=${busy} onClose=${onClose}
    footer=${html`<button class="btn ghost" onClick=${onClose}>Abbrechen</button><button class="btn primary" disabled=${busy || !selected.length} onClick=${() => attempt(setBusy, async () => { await D.setContractPlants(c.id, selected); onClose(); })}>Sichern</button>`}>
    <${PlantPicker} selected=${selected} setSelected=${setSelected} />
    <p class="muted small">Mindestens eine Anlage. Entfernte Anlagen sieht die Fachfirma sofort nicht mehr.</p>
  </${Modal}>`;
}

// ---------- Team ----------
export function TeamPage() {
  const s = useStore();
  const [modal, setModal] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { D.reloadCollaboration(); }, []);
  const company = s.team.filter((m) => m.company === s.userID);
  const active = D.activeTeamMembers();
  const remove = async (m) => {
    const self = m.member === s.userID;
    if (await confirmDialog(self ? `Team „${m.company_name}“ verlassen?` : `${m.name} aus dem Team entfernen? Der Zugriff endet sofort.`, { ok: self ? "Verlassen" : "Entfernen", danger: true }))
      attempt(setBusy, () => D.removeTeamMember(m.id));
  };
  return html`
    <${PageHead} title="Team und Monteure" sub="Monteure arbeiten mit ihrem eigenen Konto in deinen Anlagen.">
      ${active.length > 0 && html`<button class="btn signal" onClick=${() => setModal({ kind: "note", member: active[0] })}><${Icon} name="message" /> Persönlichen Hinweis senden</button>`}
      <button class="btn primary" onClick=${() => setModal({ kind: "invite" })}><${Icon} name="plus" /> Monteur einladen</button>
    </${PageHead}>
    <div class="two-col">
      <${Card} title="Mein Team" footer="Monteure sehen die Anlagen der Firma und freigegebene Kundenanlagen, tragen Wartungen ein und melden den Einsatzstatus. Löschen können sie nichts.">
        ${company.length === 0 ? html`<p class="muted pad">Noch keine Monteure. Lade Monteure ein: Sie bekommen einen Code und treten mit ihrem eigenen Konto bei.</p>` : html`
        <div class="table-wrap"><table class="table"><thead><tr><th>Name</th><th>Stand</th><th>Status</th><th></th></tr></thead><tbody>
          ${company.map((m) => html`<tr><td><strong>${m.name}</strong></td>
            <td class="muted">${m.status === "invited" ? (L.teamExpired(m) ? "Code abgelaufen" : "Einladung offen") : `Im Team seit ${L.fmtDay(m.joined_at ? L.dayOf(L.parseInstant(m.joined_at)) : null)}`}</td>
            <td><${Pill} text=${L.TEAM_STATUS[m.status]} color=${m.status === "active" ? "var(--green)" : "var(--accent)"} /></td>
            <td class="actions">${m.status === "active" && html`<button class="btn ghost small" onClick=${() => setModal({ kind: "note", member: m })}><${Icon} name="message" /> Hinweis</button>`}
              ${m.status === "invited" && html`<button class="btn ghost small" disabled=${busy} onClick=${() => attempt(setBusy, async () => setModal({ kind: "code", code: await D.newTeamCode(m.id) }))}><${Icon} name="refresh" /> Neuer Code</button>`}
              <button class="icon-btn danger-text" title="Entfernen" onClick=${() => remove(m)}><${Icon} name="trash" /></button></td></tr>`)}
        </tbody></table></div>`}
      </${Card}>
      <${Card} title="Ich arbeite als Monteur für" actions=${html`<button class="btn ghost small" onClick=${() => setModal({ kind: "join" })}><${Icon} name="key" /> Einem Team beitreten</button>`}
        footer="Mit dem Einladungscode deiner Firma. Ihre Anlagen erscheinen dann bei deinen Anlagen.">
        ${D.myTeams().length === 0 && html`<p class="muted pad">Du bist in keinem anderen Team.</p>`}
        ${D.myTeams().map((t) => html`<div class="list-btn"><${Icon} name="building" /> ${t.company_name}<span class="grow"></span><small class="muted">als ${t.name}</small>
          <button class="btn ghost small danger-text" onClick=${() => remove(t)}>Verlassen</button></div>`)}
      </${Card}>
    </div>
    ${modal?.kind === "invite" && html`<${InviteModal} onClose=${() => setModal(null)} onCreated=${(code) => setModal({ kind: "code", code })} />`}
    ${modal?.kind === "code" && html`<${ShareCodeModal} code=${modal.code} title="Einladungscode für den Monteur" onClose=${() => setModal(null)}
      message="Der Monteur meldet sich mit seinem eigenen Konto an, richtet einen Fachfirma-Zugang ein und gibt den Code unter Team und Monteure → „Einem Team beitreten“ ein. 7 Tage gültig, nur einmal."
      shareText=${`Einladung ins Team von ${D.activeProfile()?.name || "uns"} in WärmePlan (Wärme, Wasser, Luft, Solar Plan). Code: ${L.formatCode(modal.code)} (7 Tage gültig). Eingabe unter Team und Monteure → „Einem Team beitreten“.`} />`}
    ${modal?.kind === "join" && html`<${JoinModal} onClose=${() => setModal(null)} />`}
    ${modal?.kind === "note" && html`<${NoteModal} member=${modal.member} onClose=${() => setModal(null)} />`}`;
}
function InviteModal({ onClose, onCreated }) {
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  return html`<${Modal} title="Monteur einladen" busy=${busy} onClose=${onClose}
    footer=${html`<button class="btn ghost" onClick=${onClose}>Abbrechen</button><button class="btn primary" disabled=${busy || !name.trim()} onClick=${() => attempt(setBusy, async () => onCreated((await D.inviteTeamMember(name)).code))}>Einladen</button>`}>
    <${Text} label="Name des Monteurs" value=${name} onInput=${setName} required />
    <p class="muted small">Der Monteur bekommt einen Code, mit dem er sich mit seinem eigenen Konto deinem Team anschließt.</p>
  </${Modal}>`;
}
function JoinModal({ onClose }) {
  const [code, setCode] = useState("");
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);
  return html`<${Modal} title="Team beitreten" busy=${busy} onClose=${onClose}
    footer=${html`<button class="btn ghost" onClick=${onClose}>Abbrechen</button>${preview
      ? html`<button class="btn primary" disabled=${busy} onClick=${() => attempt(setBusy, async () => { await D.joinTeam(code); toast("Du bist dem Team beigetreten."); onClose(); })}>Team beitreten</button>`
      : html`<button class="btn primary" disabled=${busy || !code} onClick=${() => attempt(setBusy, async () => setPreview(await D.previewTeam(code)))}>Code prüfen</button>`}`}>
    <${Text} label="Einladungscode" value=${code} cls="mono" onInput=${(v) => { setCode(v); setPreview(null); }} />
    ${preview && html`<div class="infos"><${Info} label="Firma" value=${preview.company_name} /><${Info} label="Eingeladen als" value=${preview.name} /></div>
      <p class="muted small">Danach siehst du die Anlagen der Firma und kannst dort eintragen. Verlassen jederzeit möglich.</p>`}
  </${Modal}>`;
}
function NoteModal({ member, onClose }) {
  useStore();
  const team = D.activeTeamMembers();
  const [memberID, setMemberID] = useState(member.id);
  const [plantID, setPlantID] = useState("");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  return html`<${Modal} title="Hinweis an Monteur" busy=${busy} onClose=${onClose}
    footer=${html`<button class="btn ghost" onClick=${onClose}>Abbrechen</button><button class="btn signal" disabled=${busy || !text.trim()} onClick=${() => attempt(setBusy, async () => { await D.sendNote(memberID, plantID, text); toast("Hinweis gesendet."); onClose(); })}>Senden</button>`}>
    <div class="grid2">
      <${Select} label="Monteur" value=${memberID} options=${team.map((m) => ({ v: m.id, label: m.name }))} onChange=${setMemberID} />
      <${Select} label="Anlage / Auftrag" value=${plantID} options=${[{ v: "", label: "Ohne Anlage" }, ...D.state.plants.map((p) => ({ v: p.id, label: p.name }))]} onChange=${setPlantID} />
    </div>
    <label class="field"><span class="field-label">Interner Hinweis</span><textarea class="signal-area" rows="5" value=${text} onInput=${(e) => setText(e.target.value)}></textarea></label>
    <p class="muted small">Vertraulich: nur der Monteur liest ihn. Keine Aufnahme in Kundenakten, Protokolle, Berichte oder E-Mails. Du siehst ihn nach dem Senden nicht mehr.</p>
  </${Modal}>`;
}

/** Empfangene Hinweise in Signalrot (nur für den Monteur selbst). */
export function TechnicianNotesCard() {
  const s = useStore();
  if (!s.notes.length) return null;
  return html`<div class="signal-card"><strong><${Icon} name="message" /> Persönliche Monteur-Hinweise</strong>
    ${s.notes.map((n) => html`<div class="signal-note"><p>${n.body}</p><small>${[n.sender_name, n.plant_name, L.fmtDateTime(n.created_at)].filter((x) => x && x !== "–").join(" · ")}</small>
      <button class="icon-btn" title="Hinweis löschen" onClick=${() => attempt(null, () => D.deleteNote(n.id))}><${Icon} name="x" /></button></div>`)}</div>`;
}
