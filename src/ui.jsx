import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { X, Sparkles, Search } from "lucide-react";
import { ai, norm } from "./core.js";

export const App = createContext(null);
export const useApp = () => useContext(App);

export function Emblem({ size = 37 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" fill="none" stroke="#c6a568" aria-label="Specula">
      <circle cx="50" cy="50" r="42" strokeWidth="2" strokeDasharray="112 12 112 28" />
      <path d="M50 13V29M50 71V87" strokeWidth="1.6" />
      <path d="M29 34L50 68L76 29" strokeWidth="5" strokeLinecap="square" />
      <path d="M50 22l5 7-5 7-5-7zM50 79l4 4-4 4-4-4z" strokeWidth="1.6" />
      <circle cx="50" cy="10" r="3" fill="#c6a568" /><circle cx="50" cy="90" r="3" fill="#c6a568" />
    </svg>
  );
}

export function useLoad(fn, deps = []) {
  const { toast } = useApp();
  const [data, setData] = useState(null), [n, setN] = useState(0);
  useEffect(() => {
    let alive = true;
    fn().then((d) => alive && setData(d)).catch((e) => { toast(e.message); if (alive) setData((x) => x ?? []); });
    return () => { alive = false; };
  }, [...deps, n]);
  return [data, useCallback(() => setN((x) => x + 1), [])];
}
// Ejecuta una acción, avisa del resultado y evita dobles pulsaciones.
export function useRun() {
  const { toast } = useApp();
  const [busy, setBusy] = useState(false);
  const run = useCallback(async (fn, ok) => {
    setBusy(true);
    try { const r = await fn(); if (ok) toast(ok); return r ?? true; }
    catch (e) { toast(e.message); return false; }
    finally { setBusy(false); }
  }, [toast]);
  return [busy, run];
}

export const Header = ({ eyebrow, title, sub, children }) => (
  <header className="head"><div>{eyebrow && <div className="eyebrow">{eyebrow}</div>}<h1>{title}</h1>{sub && <p>{sub}</p>}</div>
    {children && <div className="actions">{children}</div>}</header>
);
export const Btn = ({ gold, danger, small, icon: Icon, children, ...p }) => (
  <button type="button" className={`btn${gold ? " gold" : ""}${danger ? " danger" : ""}${small ? " small" : ""}`} {...p}>{Icon && <Icon size={small ? 14 : 16} />}{children}</button>
);
export const Panel = ({ title, actions, children }) => (
  <section className="panel">{(title || actions) && <div className="panel-head"><h2>{title}</h2><div className="actions">{actions}</div></div>}{children}</section>
);
export const Tabs = ({ tabs, value, onChange }) => (
  <div className="tabs" role="tablist">{tabs.map(([k, t, n]) => <button key={k} role="tab" aria-selected={value === k} className={value === k ? "on" : ""} onClick={() => onChange(k)}>{t}{n ? <em>{n}</em> : null}</button>)}</div>
);
export const Badge = ({ s }) => <span className={`badge s-${norm(s).replace(/[^a-z]/g, "")}`}>{String(s || "—").replace(/_/g, " ")}</span>;

export function Table({ cols, rows, onRow, empty = "Todavía no hay nada aquí.", search = true }) {
  const [q, setQ] = useState(""), [sort, setSort] = useState(null), [limit, setLimit] = useState(100);
  const shown = useMemo(() => {
    if (!rows) return [];
    const value = (c, r) => (c.v ? c.v(r) : c.r(r));
    let out = q ? rows.filter((r) => norm(cols.map((c) => value(c, r)).join(" ")).includes(norm(q))) : rows;
    if (sort) out = [...out].sort((a, b) => String(value(cols[sort[0]], a) ?? "").localeCompare(String(value(cols[sort[0]], b) ?? ""), "es", { numeric: true }) * sort[1]);
    return out;
  }, [rows, q, sort, cols]);
  if (!rows) return <p className="empty">Cargando…</p>;
  return (
    <>
      {search && rows.length > 6 && <label className="search"><Search size={15} /><input aria-label="Buscar en la lista" placeholder="Buscar…" value={q} onChange={(e) => setQ(e.target.value)} /></label>}
      {!shown.length ? <p className="empty">{q ? "Sin resultados." : empty}</p> : (
        <div className="scroll"><table>
          <thead><tr>{cols.map((c, i) => <th key={i} className={c.right ? "right" : ""} onClick={() => setSort((s) => [i, s && s[0] === i ? -s[1] : 1])}>{c.t}</th>)}</tr></thead>
          <tbody>{shown.slice(0, limit).map((r, i) => (
            <tr key={r.id || r.user_id || i} className={onRow ? "click" : ""} onClick={onRow ? () => onRow(r) : undefined}>
              {cols.map((c, j) => <td key={j} data-t={c.t} className={c.right ? "right" : ""} onClick={c.stop ? (e) => e.stopPropagation() : undefined}>{c.r(r)}</td>)}
            </tr>))}</tbody>
        </table></div>)}
      {shown.length > limit && <Btn small onClick={() => setLimit(limit + 200)}>Ver más ({shown.length - limit})</Btn>}
    </>
  );
}

export function Modal({ title, onClose, children, wide }) {
  useEffect(() => {
    const k = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <div className="overlay">
      <div className={`modal${wide ? " wide" : ""}`} role="dialog" aria-label={title}>
        <div className="modal-head"><h2>{title}</h2><button type="button" className="x" aria-label="Cerrar" onClick={onClose}><X size={18} /></button></div>
        {children}
      </div>
    </div>
  );
}

// Botón «Mejorar con IA» para cualquier texto.
export function Improve({ value, onChange, mode = "texto" }) {
  const [busy, run] = useRun();
  return <button type="button" className="ai-btn" disabled={busy || !String(value || "").trim()}
    onClick={() => run(async () => onChange(await ai(mode, value)), "Texto revisado. Léelo antes de guardar.")}><Sparkles size={13} /> {busy ? "Redactando…" : "Mejorar con IA"}</button>;
}

// Campos declarativos: { k, label, type, options:[[v,t]], list:[..], required, wide, improve }
export function Fields({ fields, value, onChange }) {
  return (
    <div className="grid">{fields.filter(Boolean).map((f) => {
      const v = value[f.k] ?? "", set = (x) => onChange({ ...value, [f.k]: x });
      const id = "f-" + f.k;
      let input;
      if (f.type === "custom") input = f.render(v, set, value);
      else if (f.type === "select") input = <select id={id} required={f.required} value={v} onChange={(e) => set(e.target.value)}><option value="">—</option>{f.options.map(([a, t]) => <option key={a} value={a}>{t}</option>)}</select>;
      else if (f.type === "textarea") input = <textarea id={id} required={f.required} rows={f.rows || 3} value={v} onChange={(e) => set(e.target.value)} />;
      else if (f.type === "check") input = <input id={id} type="checkbox" checked={Boolean(value[f.k])} onChange={(e) => set(e.target.checked)} />;
      else if (f.type === "file") input = <input id={id} type="file" required={f.required} accept={f.accept} onChange={(e) => set(e.target.files[0])} />;
      else input = <><input id={id} type={f.type || "text"} step={f.type === "number" ? "any" : undefined} required={f.required} value={v} list={f.list ? id + "-l" : undefined} onChange={(e) => set(e.target.value)} />
        {f.list && <datalist id={id + "-l"}>{f.list.map((o) => <option key={o} value={o} />)}</datalist>}</>;
      return <div key={f.k} className={`field${f.wide || f.type === "textarea" ? " span" : ""}${f.type === "check" ? " check" : ""}`}>
        <label htmlFor={id}>{f.label}</label>{input}{f.improve && <Improve value={v} onChange={set} />}</div>;
    })}</div>
  );
}

export function FormModal({ title, fields, initial = {}, onSave, onClose, onDelete, save = "Guardar", children }) {
  const [v, setV] = useState(initial);
  const [busy, run] = useRun();
  return (
    <Modal title={title} onClose={onClose}>
      <form onSubmit={async (e) => { e.preventDefault(); if (await run(() => onSave(v), "Guardado.")) onClose(); }}>
        <Fields fields={typeof fields === "function" ? fields(v) : fields} value={v} onChange={setV} />
        {children}
        <div className="modal-actions">
          {onDelete && <Btn danger disabled={busy} onClick={async () => { if (confirm("¿Borrar definitivamente?") && await run(onDelete, "Borrado.")) onClose(); }}>Borrar</Btn>}
          <span className="grow" /><Btn onClick={onClose}>Cancelar</Btn>
          <button className="btn gold" disabled={busy}>{busy ? "Guardando…" : save}</button>
        </div>
      </form>
    </Modal>
  );
}
export const KV = ({ items }) => <dl className="kv">{items.filter(([, v]) => v !== undefined).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v || "—"}</dd></div>)}</dl>;
