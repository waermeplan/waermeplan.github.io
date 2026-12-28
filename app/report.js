// Wartungsbericht als druckfertige A4-Seite (im Browser „Als PDF sichern“), Inhalt wie `ReportPDF` der iOS-App.
import * as L from "./logic.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const nl = (s) => esc(s).replace(/\n/g, "<br>");
const grid = (items) => `<div class="grid">${items.map(([k, v]) => `<div class="box"><span>${esc(k)}</span><strong>${nl(v)}</strong></div>`).join("")}</div>`;
const table = (head, rows, opts = {}) => `<table><thead><tr>${head.map((h) => `<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${rows.map((r, i) =>
  `<tr${opts.highlight?.(i) ? ' class="red"' : ""}>${r.map((c, j) => `<td${opts.num?.includes(j) ? ' class="num"' : ""}>${nl(c)}</td>`).join("")}</tr>`).join("")}</tbody>${opts.foot ? `<tfoot><tr>${opts.foot.map((c, j) => `<td${opts.num?.includes(j) ? ' class="num"' : ""}>${esc(c)}</td>`).join("")}</tr></tfoot>` : ""}</table>`;
function sigSVG(sig) {
  if (!sig) return "";
  return `<svg viewBox="0 0 600 200">${sig.strokes.map((st) => `<polyline points="${(st.length === 1 ? [st[0], [st[0][0] + 1, st[0][1]]] : st).map((p) => p.join(",")).join(" ")}" fill="none" stroke="#0f172a" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`).join("")}</svg>`;
}

export function renderReport(w, { plant, entry: e, profile, logoURL, showPrices = true }) {
  const p = e.protocol;
  const cat = L.CATEGORIES[plant.category];
  let body = "";
  body += `<header><div><h1>Wartungsbericht</h1><h2>${esc(plant.name)}</h2>`;
  if (profile) body += `<p class="small">${[profile.name, profile.address, [profile.phone, profile.contact_email].filter(Boolean).join(" · ")].filter(Boolean).map(esc).join("<br>")}</p>`;
  body += `</div>${logoURL ? `<img class="logo" src="${logoURL}" alt="">` : ""}</header>`;
  body += `<h3>Anlage</h3>` + grid([
    ["Standort", plant.address || "–"], ["Hersteller / Modell", `${plant.manufacturer} ${plant.model}`], ["Anlagentyp", `${cat.short} · ${plant.kind}`],
    ["Seriennummer", plant.serial || "–"], ["Datum / Techniker", `${L.fmtDay(e.date)} · ${e.technician || "–"}`], ["Art des Eintrags", e.type],
  ]);
  if (e.author_name) body += `<p class="small">Eingetragen von ${esc(e.author_name)}</p>`;
  body += `<h3>Ausgeführte Arbeiten</h3><p>${nl(e.work || "Keine Beschreibung erfasst.")}</p>`;
  if (e.checklist?.length) {
    body += `<h3>Checkliste ${esc(cat.short)} · ${e.checklist.filter((c) => c.done).length} von ${e.checklist.length} erledigt</h3><ul class="checks">${e.checklist.map((c) => `<li>${c.done ? "☑" : "☐"} ${esc(c.label)}</li>`).join("")}</ul>`;
  }
  if (p) {
    body += `<h3>${esc(L.PROTOCOLS[p.kind]?.title || "Wartungsprotokoll")}</h3>` + grid([["Betreiber / Ansprechpartner", p.operator || "Nicht erfasst"], ["Herstelleranleitung / Prüfgrundlage", p.reference || "Nicht erfasst"]]);
    body += table(["Prüfpunkt", "Ergebnis", "Bemerkung"], p.checks.map((c) => [c.label, L.statusLabel(c.status), c.note || ""]), { highlight: (i) => p.checks[i].status === "Mangel" });
    const filled = p.values.filter((v) => (v.value || "").trim());
    if (filled.length) body += `<h4>Messwerte</h4>` + table(["Messgröße", "Wert"], filled.map((v) => [v.label, v.value]));
    const m = p.exhaustMeasurement;
    if (p.kind === "heating" && m && (m.result || m.notes)) body += `<h4>Abgasmessung</h4><p>Ergebnis: ${esc(L.EXHAUST.find((x) => x.v === m.result)?.label || "")}${m.notes ? "<br>" + nl(m.notes) : ""}</p>`;
    if (p.defects) body += `<h4>Mängel / Feststellungen</h4><p>${nl(p.defects)}</p>`;
    if (p.actions) body += `<h4>Maßnahmen / Empfehlungen</h4><p>${nl(p.actions)}</p>`;
    body += `<h4>Gesamtergebnis</h4><p class="result${p.result === "Mängel festgestellt" ? " red" : ""}">${esc(p.result ? L.resultLabel(p.result) : "Nicht bewertet")}</p>`;
    body += `<p class="tiny">Dokumentationsvorlage für Fachpersonal, keine automatische Betriebsfreigabe. Nicht geprüft ist nicht gleich mängelfrei.</p>`;
  }
  if (L.showsPartFields(e.type) && e.part) body += `<h3>Ersatzteil</h3>` + grid([["Teil", e.part], ["Teilenummer", e.part_number || "–"], ["Teilehersteller", e.part_manufacturer || "–"]]);
  body += `<h3>Zeit, Anfahrt und Material</h3>` + grid([["Arbeitszeit", `${L.num(e.work_hours)} Stunden`], ["Anfahrt", `${L.num(e.travel_km)} km`]]);
  // Monteure bekommen den Bericht ohne Preise; ohne eingetragene Preise entfallen die Spalten ebenfalls.
  if (!showPrices || !L.hasPrices(e)) {
    const rows = (e.materials || []).map((m) => [m.name, `${L.num(m.quantity)} ${m.unit}`]);
    body += table(["Material", "Menge"], rows.length ? rows : [["Kein Material erfasst", ""]], { num: [1] });
  } else {
  const rows = e.materials.map((m) => [m.name, `${L.num(m.quantity)} ${m.unit}`, L.euro(m.price), L.euro((Number(m.quantity) || 0) * (Number(m.price) || 0))]);
  body += table(["Material", "Menge", "Einzelpreis", "Gesamt"], rows, { num: [1, 2, 3], foot: ["Materialsumme", "", "", L.euro(L.materialTotal(e))] });
  }
  const sigs = p?.signatures || {};
  body += `<div class="sigs">${[["contractor", "Fachfirma / Monteur"], ["customer", "Kunde"]].map(([role, label]) => {
    const s = sigs[role];
    return `<div class="sig"><div class="sig-area">${sigSVG(s)}</div><div class="sig-line"></div><span>Unterschrift ${label}${s ? `<br>${esc(s.name)} · ${esc(L.fmtDateTime(s.signedAt))}` : ""}</span></div>`;
  }).join("")}</div>`;

  const fileTitle = `Wartungsbericht-${L.safeFileName(plant.name)}-${e.date}`;
  w.document.write(`<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><title>${esc(fileTitle)}</title><style>
    @page{size:A4;margin:16mm 15mm 18mm}
    *{box-sizing:border-box}body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;color:#0f172a;font-size:10.5pt;line-height:1.4;margin:0;background:#e2e8f0}
    .page{max-width:210mm;margin:0 auto;background:#fff;padding:16mm 15mm;min-height:297mm}
    header{display:flex;justify-content:space-between;gap:16px;border-bottom:3px solid #4f46e5;padding-bottom:10px;margin-bottom:6px}
    h1{font-size:22pt;margin:0}h2{font-size:13pt;margin:2px 0 4px}h3{color:#3730a3;font-size:13pt;margin:16px 0 6px;break-after:avoid}h4{font-size:11pt;margin:10px 0 4px;break-after:avoid}
    p{margin:4px 0}.small{font-size:9pt;color:#475569}.tiny{font-size:8pt;color:#64748b}.logo{max-width:180px;max-height:70px;object-fit:contain}
    .grid{display:grid;grid-template-columns:1fr 1fr;gap:6px}.box{background:#f1f5f9;border-radius:4px;padding:6px 8px;break-inside:avoid}.box span{display:block;font-size:8pt;color:#475569}.box strong{font-weight:600}
    table{width:100%;border-collapse:collapse;margin:6px 0;font-size:9.5pt}th,td{text-align:left;padding:5px 4px;border-bottom:.6px solid #cbd5e1;vertical-align:top}th{font-weight:600}
    tr{break-inside:avoid}td.num,th.num{text-align:right}tfoot td{font-weight:600}tr.red td{color:#b91c1c}.red{color:#b91c1c}.result{font-weight:700;font-size:12pt}
    ul.checks{list-style:none;padding:0;margin:4px 0;font-size:10pt}
    .sigs{display:grid;grid-template-columns:1fr 1fr;gap:40px;margin-top:28px;break-inside:avoid}.sig-area{height:70px}.sig-area svg{height:70px;width:100%}
    .sig-line{border-top:.8px solid #0f172a;margin-top:4px}.sig span{font-size:9pt;color:#475569}
    footer{margin-top:24px;font-size:8pt;color:#64748b}
    .bar{position:sticky;top:0;background:#0f172a;color:#fff;padding:10px 16px;display:flex;gap:12px;align-items:center;font-size:10pt}
    .bar button{background:linear-gradient(135deg,#4f46e5,#06b6d4);color:#fff;border:0;border-radius:8px;padding:8px 14px;font-weight:600;cursor:pointer}
    @media print{body{background:#fff}.page{padding:0;min-height:0;max-width:none}.bar{display:none}}
  </style></head><body><div class="bar"><span>Wartungsbericht · zum Speichern als PDF im Druckdialog „Als PDF sichern“ wählen.</span><button onclick="window.print()">Drucken / Als PDF sichern</button></div>
  <div class="page">${body}<footer>Erstellt mit Wärme, Wasser, Luft, Solar Plan · ${L.fmtDay(L.today())}</footer></div></body></html>`);
  w.document.close();
}
