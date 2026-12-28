// Gemeinsame Bausteine der Oberfläche.
import { html, render, useState, useEffect, useRef, useReducer } from "./preact-htm.js";
import * as L from "./logic.js";
import { state, subscribe } from "./data.js";
import { brandHex, readable, css } from "./manufacturers.js";

export { html, render, useState, useEffect, useRef };

/** Neu zeichnen, sobald sich der zentrale Zustand ändert. */
export function useStore() {
  const [, force] = useReducer((x) => x + 1, 0);
  useEffect(() => { const off = subscribe(force); force(); return off; }, []);
  return state;
}

// ---------- Symbole (eigene, schlichte Strichsymbole) ----------
const P = {
  flame: "M12 2c1 3 4 5 4 9a4 4 0 0 1-8 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 0-8z M8.5 14.5A3.5 3.5 0 0 0 12 22a5 5 0 0 0 5-5",
  drop: "M12 2.5S5 10 5 14.5a7 7 0 0 0 14 0C19 10 12 2.5 12 2.5z",
  wind: "M3 8h11a3 3 0 1 0-3-3 M3 12h16a3 3 0 1 1-3 3 M3 16h8",
  sun: "M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10z M12 1v2 M12 21v2 M4.2 4.2l1.4 1.4 M18.4 18.4l1.4 1.4 M1 12h2 M21 12h2 M4.2 19.8l1.4-1.4 M18.4 5.6l1.4-1.4",
  grid: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
  list: "M8 6h13 M8 12h13 M8 18h13 M3 6h.01 M3 12h.01 M3 18h.01",
  calendar: "M3 5h18v16H3z M3 9h18 M8 3v4 M16 3v4",
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M4 21a8 8 0 0 1 16 0",
  users: "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M2 21a7 7 0 0 1 14 0 M16 3.5a4 4 0 0 1 0 7.5 M22 21a7 7 0 0 0-4-6.3",
  doc: "M6 2h9l5 5v15H6z M14 2v6h6 M9 13h8 M9 17h8",
  plus: "M12 5v14 M5 12h14",
  search: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14z M21 21l-5-5",
  qr: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h3v3h-3z M18 18h3v3h-3z M14 20h2 M20 14v2",
  camera: "M3 7h4l2-3h6l2 3h4v13H3z M12 10a4 4 0 1 0 0 8 4 4 0 0 0 0-8z",
  check: "M4 12l5 5L20 6",
  x: "M6 6l12 12 M18 6L6 18",
  alert: "M12 3l10 18H2z M12 10v5 M12 18h.01",
  wrench: "M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.8-.7-.7-2.8z",
  house: "M3 11l9-8 9 8 M5 9.5V21h14V9.5 M10 21v-6h4v6",
  building: "M4 21V3h11v18 M15 9h5v12 M8 7h3 M8 11h3 M8 15h3 M2 21h20",
  clock: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M12 7v5l3 3",
  logout: "M15 3h5v18h-5 M10 17l-5-5 5-5 M5 12h11",
  printer: "M6 9V3h12v6 M6 18H3v-8h18v8h-3 M6 14h12v7H6z",
  download: "M12 3v12 M7 10l5 5 5-5 M4 21h16",
  mail: "M3 5h18v14H3z M3 6l9 7 9-7",
  key: "M15 3a6 6 0 1 0 0 12 6 6 0 0 0 0-12z M10.5 13.5L3 21 M5 19l2 2 M7 17l2 2",
  trash: "M4 7h16 M9 7V4h6v3 M6 7l1 14h10l1-14",
  edit: "M4 20h4L19 9l-4-4L4 16z M14 6l4 4",
  chevron: "M9 6l6 6-6 6",
  back: "M15 6l-6 6 6 6",
  car: "M5 11l2-5h10l2 5 M3 11h18v6H3z M7 17v2 M17 17v2 M7 14h.01 M17 14h.01",
  shield: "M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z M8.5 12l2.5 2.5 4.5-4.5",
  phone: "M5 3h4l2 5-3 2a12 12 0 0 0 6 6l2-3 5 2v4a2 2 0 0 1-2 2A17 17 0 0 1 3 5a2 2 0 0 1 2-2z",
  bell: "M6 16V11a6 6 0 0 1 12 0v5l2 2H4z M10 21h4",
  signature: "M3 17c3-6 5-9 6-8s-3 8-1 8 4-6 5-5-1 4 1 4 3-2 4-2 M3 21h18",
  message: "M4 4h16v12H8l-4 4z M8 9h8 M8 12h5",
  refresh: "M20 11a8 8 0 0 0-14.9-4 M4 4v4h4 M4 13a8 8 0 0 0 14.9 4 M20 20v-4h-4",
  image: "M3 4h18v16H3z M8 10a2 2 0 1 0 0-.01 M21 16l-5-5-9 9",
  copy: "M8 8h12v12H8z M4 16V4h12",
  link: "M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1 M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1",
};
export function Icon({ name, size = 18, cls = "" }) {
  return html`<svg class=${"icon " + cls} width=${size} height=${size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d=${P[name] || P.doc} /></svg>`;
}

export function CategoryIcon({ category, size = 36 }) {
  const c = L.CATEGORIES[category] || L.CATEGORIES.heating;
  return html`<span class="cat-icon" style=${`width:${size}px;height:${size}px;border-radius:${size * 0.3}px;background:linear-gradient(135deg,${c.color},${c.deep});box-shadow:0 3px 8px ${c.color}55`}>
    <${Icon} name=${c.icon} size=${Math.round(size * 0.5)} /></span>`;
}
export function StatusBadge({ status }) {
  const s = L.STATUS[status];
  return html`<span class="pill" style=${`--c:${s.color}`}>${s.label}</span>`;
}
export function Pill({ text, color = "var(--accent)" }) {
  return html`<span class="pill" style=${`--c:${color}`}>${text}</span>`;
}
/** Herstellername in Herstellerfarbe (kein Logo). Unbekannte Hersteller bleiben neutral. */
export function Maker({ plant }) {
  const hex = brandHex(plant.manufacturer, plant.kind);
  if (hex === null) return html`<span>${plant.manufacturer}</span>`;
  return html`<span class="maker" style=${`--maker-dark:${css(readable(hex, true))};--maker-light:${css(readable(hex, false))}`}>${plant.manufacturer}</span>`;
}
export function Brand() {
  return html`<div class="brand"><span class="brand-mark"><${Icon} name="flame" size=${24} /></span><span class="brand-name">Wärme, Wasser,<br />Luft, Solar Plan</span></div>`;
}
export function Empty({ icon = "flame", title, text, children }) {
  return html`<div class="empty"><span class="empty-icon"><${Icon} name=${icon} size=${30} /></span><h3>${title}</h3>${text && html`<p>${text}</p>`}${children}</div>`;
}
export function Info({ label, value }) {
  return html`<div class="info"><span>${label}</span><strong>${value === undefined || value === null || value === "" ? "–" : value}</strong></div>`;
}
export function Card({ title, actions, children, footer, cls = "" }) {
  return html`<section class=${"card " + cls}>
    ${(title || actions) && html`<header class="card-head"><h2>${title}</h2><div class="card-actions">${actions}</div></header>`}
    ${children}
    ${footer && html`<p class="card-foot">${footer}</p>`}
  </section>`;
}

// ---------- Hinweise (Toast) und Dialoge ----------
let toastHost = null;
export function toast(text, kind = "ok") {
  if (!toastHost) { toastHost = document.createElement("div"); toastHost.className = "toasts"; document.body.appendChild(toastHost); }
  const el = document.createElement("div");
  el.className = "toast " + kind;
  el.textContent = text;
  toastHost.appendChild(el);
  setTimeout(() => el.classList.add("out"), kind === "error" ? 6000 : 3200);
  setTimeout(() => el.remove(), kind === "error" ? 6600 : 3800);
}
export const showError = (e) => toast(typeof e === "string" ? e : e?.message || "Die Aktion konnte nicht ausgeführt werden.", "error");

/** Modales Fenster. Schließt mit Esc oder Klick neben das Fenster (nicht während busy). */
export function Modal({ title, onClose, children, footer, wide = false, busy = false }) {
  const ref = useRef();
  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape" && !busy) onClose?.(); };
    document.addEventListener("keydown", onKey);
    const first = ref.current?.querySelector("input:not([type=checkbox]):not([type=radio]), textarea, select");
    if (first && !first.value) setTimeout(() => first.focus(), 30);
    return () => document.removeEventListener("keydown", onKey);
  }, [busy]);
  return html`<div class="overlay" onMouseDown=${(e) => { if (e.target === e.currentTarget && !busy) onClose?.(); }}>
    <div class=${"modal" + (wide ? " wide" : "")} role="dialog" aria-modal="true" aria-label=${title} ref=${ref}>
      <header class="modal-head"><h2>${title}</h2><button class="icon-btn" title="Schließen" onClick=${() => !busy && onClose?.()}><${Icon} name="x" /></button></header>
      <div class="modal-body">${children}</div>
      ${footer && html`<footer class="modal-foot">${footer}</footer>`}
    </div>
  </div>`;
}

/** Bestätigungsdialog als Promise. */
export function confirmDialog(text, { ok = "OK", danger = false, detail = "" } = {}) {
  return new Promise((resolve) => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const close = (v) => { render(null, host); host.remove(); resolve(v); };
    render(html`<${Modal} title="Bitte bestätigen" onClose=${() => close(false)}
      footer=${html`<button class="btn ghost" onClick=${() => close(false)}>Abbrechen</button><button class=${"btn " + (danger ? "danger" : "primary")} onClick=${() => close(true)}>${ok}</button>`}>
      <p class="confirm-text">${text}</p>${detail && html`<p class="muted">${detail}</p>`}
    </${Modal}>`, host);
  });
}

/** Führt eine Aktion mit Fehleranzeige aus; gibt true zurück, wenn sie geklappt hat. */
export async function attempt(setBusy, fn) {
  setBusy?.(true);
  try { await fn(); return true; } catch (e) { showError(e); return false; } finally { setBusy?.(false); }
}

// ---------- Formularfelder ----------
export function Field({ label, hint, children, cls = "" }) {
  return html`<label class=${"field " + cls}><span class="field-label">${label}</span>${children}${hint && html`<span class="field-hint">${hint}</span>`}</label>`;
}
export function Text({ label, value, onInput, hint, type = "text", placeholder = "", required = false, cls = "", ...rest }) {
  return html`<${Field} label=${label + (required ? " *" : "")} hint=${hint} cls=${cls}>
    <input type=${type} value=${value ?? ""} placeholder=${placeholder} onInput=${(e) => onInput(e.target.value)} ...${rest} /></${Field}>`;
}
export function Area({ label, value, onInput, hint, rows = 3, placeholder = "", cls = "" }) {
  return html`<${Field} label=${label} hint=${hint} cls=${cls}>
    <textarea rows=${rows} placeholder=${placeholder} value=${value ?? ""} onInput=${(e) => onInput(e.target.value)}></textarea></${Field}>`;
}
export function Select({ label, value, onChange, options, hint, cls = "" }) {
  return html`<${Field} label=${label} hint=${hint} cls=${cls}>
    <select value=${value ?? ""} onChange=${(e) => onChange(e.target.value)}>
      ${options.map((o) => html`<option value=${o.v} disabled=${o.disabled}>${o.label}</option>`)}
    </select></${Field}>`;
}
export function Check({ label, checked, onChange, hint }) {
  return html`<label class="check"><input type="checkbox" checked=${checked} onChange=${(e) => onChange(e.target.checked)} /><span>${label}${hint && html`<small>${hint}</small>`}</span></label>`;
}
export function Segmented({ value, onChange, options }) {
  return html`<div class="segmented" role="radiogroup">${options.map((o) => html`
    <button type="button" role="radio" aria-checked=${value === o.v} class=${value === o.v ? "on" : ""} onClick=${() => onChange(o.v)}>${o.label}</button>`)}</div>`;
}

/** Datei herunterladen. */
export function downloadFile(name, content, type) {
  const blob = content instanceof Blob ? content : new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); toast("In die Zwischenablage kopiert."); }
  catch { showError("Kopieren hat nicht geklappt. Bitte den Text markieren und kopieren."); }
}

// ---------- Navigation (Hash-Routen) ----------
export function navigate(path) { if (location.hash !== "#" + path) location.hash = path; }
export function useRoute() {
  const read = () => { const h = location.hash.slice(1); return h.startsWith("/") ? h : "/"; };
  const [route, setRoute] = useState(read());
  useEffect(() => {
    const on = () => { setRoute(read()); window.scrollTo(0, 0); };
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  return route;
}
export function Link({ to, children, cls = "" }) {
  return html`<a class=${cls} href=${"#" + to}>${children}</a>`;
}

export function PageHead({ title, sub, children, back }) {
  return html`<header class="page-head">
    <div>${back && html`<a class="back" href=${"#" + back.to}><${Icon} name="back" size=${16} /> ${back.label}</a>`}<h1>${title}</h1>${sub && html`<p class="muted">${sub}</p>`}</div>
    <div class="page-actions">${children}</div>
  </header>`;
}
