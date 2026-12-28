// Objekte: Übersicht je Haus oder Wohnung für Eigentümer, Vermieter, Hausverwaltungen und Fachfirmen.
import { html, useState, useStore, Icon, StatusBadge, Pill, Empty, Card, Link, PageHead, navigate } from "./ui.js";
import * as L from "./logic.js";
import * as D from "./data.js";
import { PlantTable } from "./app.js";
import { PlantEditModal } from "./plant.js";

const path = (g) => "/objekt/" + encodeURIComponent(g.id);

function PropertyTable({ groups }) {
  return html`<div class="table-wrap"><table class="table">
    <thead><tr><th>Objekt</th><th>Anlagen</th><th>Nächste Wartung</th><th>Status</th></tr></thead>
    <tbody>${groups.map((g) => html`<tr class="clickable" onClick=${() => navigate(path(g))}>
      <td><div class="cell-main"><span class="row-icon solid" style="background:linear-gradient(135deg,#6366f1,#0891b2)"><${Icon} name=${g.title === L.NO_PROPERTY ? "list" : "building"} /></span>
        <div><a href=${"#" + path(g)} onClick=${(e) => e.stopPropagation()}><strong>${g.title}</strong></a>
        ${g.address && html`<small>${g.address}</small>`}${g.origin && html`<small class="accent"><${Icon} name="users" size=${12} /> ${g.origin}</small>`}</div></div></td>
      <td>${L.anlagen(g.plants.length)}<small>${g.plants.map((p) => p.name).slice(0, 3).join(", ")}${g.plants.length > 3 ? " …" : ""}</small></td>
      <td>${L.fmtDay(g.nextDue)}</td>
      <td><${StatusBadge} status=${g.status} />${g.openDefects > 0 && html` <${Pill} text=${g.openDefects === 1 ? "1 Mangel" : g.openDefects + " Mängel"} color="var(--red)" />`}</td>
    </tr>`)}</tbody></table></div>`;
}

/** Übersichtsseite: erst ab zwei Objekten, dringendste zuerst. */
export function PropertyCard() {
  useStore();
  const groups = D.propertyGroups();
  if (groups.length < 2) return null;
  const ranks = Object.keys(L.STATUS);
  const top = groups.map((g, i) => ({ g, i })).sort((a, b) => ranks.indexOf(a.g.status) - ranks.indexOf(b.g.status) || a.i - b.i).slice(0, 5).map((x) => x.g);
  return html`<${Card} title=${`Objekte · ${groups.length}`} actions=${html`<${Link} to="/objekte" cls="btn ghost small">Alle Objekte</${Link}>`}><${PropertyTable} groups=${top} /></${Card}>`;
}

export function PropertyList() {
  useStore();
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const all = D.propertyGroups();
  const groups = all.filter((g) => !q || [g.title, g.address, g.origin, ...g.plants.map((p) => p.name)].some((f) => (f || "").toLowerCase().includes(q)));
  return html`
    <${PageHead} title="Objekte" sub="Alle Anlagen je Haus oder Wohnung auf einen Blick" />
    <div class="toolbar"><label class="search"><${Icon} name="search" /><input type="search" placeholder="Haus, Wohnung, Anschrift, Kunde …" value=${query} onInput=${(e) => setQuery(e.target.value)} /></label></div>
    <${Card} footer="Das Objekt trägst du in der Anlage unter „Haus / Wohnung“ ein. Ohne Eintrag wird nach der Anschrift gruppiert.">
      ${groups.length ? html`<${PropertyTable} groups=${groups} />` : html`<${Empty} icon=${q ? "search" : "building"} title=${q ? "Kein passendes Objekt gefunden" : "Noch keine Objekte"} text=${q ? "Suchbegriff anpassen." : "Lege Anlagen an und ordne sie einem Haus oder einer Wohnung zu."} />`}
    </${Card}>`;
}

export function PropertyDetail({ id }) {
  const s = useStore();
  const [adding, setAdding] = useState(false);
  const g = D.propertyGroups().find((x) => x.id === id);
  if (!g) {
    if (s.loading) return html`<div class="spinner center"></div>`;
    return html`<${Empty} icon="search" title="Objekt nicht gefunden" text="Es wurde umbenannt oder hat keine Anlagen mehr."><${Link} to="/objekte" cls="btn primary">Zu den Objekten</${Link}></${Empty}>`;
  }
  const first = g.plants[0], own = !D.isShared(first);
  return html`
    <${PageHead} title=${g.title} sub=${[g.address, g.origin].filter(Boolean).join(" · ")} back=${{ to: "/objekte", label: "Objekte" }}>
      ${own && html`<button class="btn primary" onClick=${() => setAdding(true)}><${Icon} name="plus" /> Anlage anlegen</button>`}
    </${PageHead}>
    <${Card} title=${L.anlagen(g.plants.length)}><${PlantTable} plants=${L.sortByDue(g.plants)} /></${Card}>
    ${adding && html`<${PlantEditModal} objectName=${g.plants.map((p) => p.object_name).find(Boolean) || ""} address=${g.plants.map((p) => p.address).find(Boolean) || ""} onClose=${() => setAdding(false)} />`}`;
}
