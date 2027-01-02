// Un solo generador para todos los documentos: con la plantilla de la empresa o con la genérica.
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { signedBlob, fecha, download } from "./core.js";

const clean = (s) => String(s ?? "").replace(/\s+/g, " ").replace(/[^\x20-\x7E\xA0-\xFF€–—‘’“”•…]/g, "?");
const hex = (h) => rgb(...[1, 3, 5].map((i) => parseInt((/^#[0-9a-f]{6}$/i.test(h) ? h : "#a8842c").slice(i, i + 2), 16) / 255));
const INK = hex("#16181b"), MUTED = hex("#6b7076"), LINE = hex("#e3e0d8"), SOFT = hex("#f7f5f0");
const W = 595, H = 842;

// Plantilla que corresponde a un tipo de documento (null = genérica).
export const templateFor = (templates, kind) => (templates || []).find((t) => t.kind === "documento" && t.active && t.data.path && (t.data.doc_kinds || []).includes(kind))?.data || null;

/* doc: { kind, title, number, date, meta:[[k,v]], to:{label,lines}, blocks:[...], sign:[[rol,nombre,imagen]] }
   blocks: {h} | {p, muted} | {table:{cols:[{t,w,right}], rows:[[texto]]}} | {totals:[[k,v,fuerte]]} */
export async function buildPdf(ctx, doc) {
  const { org, brand, templates } = ctx;
  const tpl = ctx.template !== undefined ? ctx.template : templateFor(templates, doc.kind);
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica), bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const color = hex(tpl?.color || brand?.color);
  const name = brand?.company_name || org.name;

  let back = null, logo = null;
  if (tpl) {
    // Si la plantilla propia no se puede cargar, se avisa en lugar de enviar el documento sin ella.
    const file = ctx.templateFile || (await signedBlob(tpl.path));
    const bytes = await file.arrayBuffer();
    if (file.type === "application/pdf") [back] = await pdf.embedPdf(bytes, [0]);
    else back = file.type === "image/png" ? await pdf.embedPng(bytes) : await pdf.embedJpg(bytes);
  } else if (brand?.logo_path) {
    try { const f = await signedBlob(brand.logo_path), b = await f.arrayBuffer(); logo = f.type === "image/png" ? await pdf.embedPng(b) : await pdf.embedJpg(b); } catch { /* sin logo */ }
  }
  const M = tpl ? Number(tpl.left ?? 45) : 42, MR = tpl ? Number(tpl.right ?? 45) : 42;
  const TOP = tpl ? Number(tpl.top ?? 130) : 90, BOTTOM = tpl ? Number(tpl.bottom ?? 90) : 62;
  const CW = W - M - MR;
  let page, y;
  const text = (s, x, yy, size = 9.5, f = font, c = INK) => page.drawText(clean(s), { x, y: yy, size, font: f, color: c });
  const right = (s, x, yy, size = 9.5, f = font, c = INK) => text(s, x - f.widthOfTextAtSize(clean(s), size), yy, size, f, c);
  const rect = (x, yy, w, h, c) => page.drawRectangle({ x, y: yy, width: w, height: h, color: c });
  const wrap = (s, width, size, f = font) => {
    const out = [];
    for (const piece of String(s ?? "").split("\n")) {
      let row = "";
      for (let word of clean(piece).split(" ")) {
        while (word.length > 1 && f.widthOfTextAtSize(word, size) > width) {
          let n = word.length; while (n > 1 && f.widthOfTextAtSize(word.slice(0, n), size) > width) n--;
          if (row) { out.push(row); row = ""; } out.push(word.slice(0, n)); word = word.slice(n);
        }
        const next = row ? row + " " + word : word;
        if (row && f.widthOfTextAtSize(next, size) > width) { out.push(row); row = word; } else row = next;
      }
      out.push(row);
    }
    return out;
  };
  const addPage = () => {
    page = pdf.addPage([W, H]); y = H - TOP;
    if (tpl) {
      if (back.width && tpl.path.endsWith(".pdf")) page.drawPage(back, { x: 0, y: 0, width: W, height: H });
      else page.drawImage(back, { x: 0, y: 0, width: W, height: H });
      return;
    }
    rect(0, H - 8, W, 8, color);
    if (logo) { const s = logo.scaleToFit(120, 40); page.drawImage(logo, { x: M, y: H - 60, width: s.width, height: s.height }); }
    else text(name, M, H - 44, 15, bold);
    right(name, W - MR, H - 34, 9, bold);
    [[org.tax_id && `CIF/NIF ${org.tax_id}`, brand?.phone, brand?.email].filter(Boolean).join("  ·  "), [brand?.address, brand?.web].filter(Boolean).join("  ·  ")]
      .forEach((l, i) => l && right(wrap(l, 360, 7.5)[0], W - MR, H - 46 - i * 10, 7.5, font, MUTED));
    rect(M, H - 72, CW, 0.8, LINE);
  };
  const room = (h) => { if (y - h < BOTTOM) { addPage(); return true; } return false; };
  const para = (s, { size = 9.5, f = font, c = INK, x = M, width = CW } = {}) => {
    for (const row of wrap(s, width, size, f)) { room(size + 4); y -= size + 4; text(row, x, y, size, f, c); }
  };

  addPage();
  y -= 8; text(doc.title.toUpperCase(), M, y, 17, bold);
  if (doc.number) right(doc.number, W - MR, y, 14, bold, color);
  y -= 8; rect(M, y, CW, 1.4, color);
  // Datos del documento a la izquierda y destinatario a la derecha.
  const meta = [["Fecha", fecha(doc.date || new Date())], ...(doc.meta || [])].filter(([, v]) => v);
  const half = CW / 2 - 10, top = y - 6;
  let left = top;
  for (const [k, v] of meta) {
    const rows = wrap(v, half - 85, 9);
    left -= 13; text(k, M, left, 8, bold, MUTED); rows.forEach((r, i) => text(r, M + 85, left - i * 11, 9)); left -= (rows.length - 1) * 11;
  }
  let box = top;
  if (doc.to) {
    const x = M + CW / 2 + 10;
    box -= 13; text(doc.to.label.toUpperCase(), x, box, 7.5, bold, color);
    doc.to.lines.filter(Boolean).forEach((l, i) => wrap(l, half, i ? 9 : 10.5, i ? font : bold).forEach((r) => { box -= i ? 12 : 14; text(r, x, box, i ? 9 : 10.5, i ? font : bold); }));
  }
  y = Math.min(left, box) - 12;

  for (const b of doc.blocks || []) {
    if (!b) continue;
    if (b.h) { room(60); y -= 22; rect(M, y - 2, 3, 12, color); text(b.h.toUpperCase(), M + 9, y, 10, bold); y -= 4; }
    else if (b.p) { y -= 4; para(b.p, { c: b.muted ? MUTED : INK, size: b.muted ? 8 : 9.5 }); }
    else if (b.table) {
      const total = b.table.cols.reduce((a, c) => a + c.w, 0);
      const cols = b.table.cols.map((c) => ({ ...c, w: (c.w / total) * CW }));
      const head = () => {
        room(36); y -= 20; rect(M, y - 4, CW, 16, hex("#111315"));
        let x = M;
        for (const c of cols) { const t = wrap(c.t.toUpperCase(), c.w - 8, 7, bold)[0]; if (c.right) right(t, x + c.w - 4, y + 1, 7, bold, rgb(1, 1, 1)); else text(t, x + 4, y + 1, 7, bold, rgb(1, 1, 1)); x += c.w; }
        y -= 6;
      };
      head();
      b.table.rows.forEach((cells, n) => {
        const wrapped = cols.map((c, i) => wrap(cells[i], c.w - 8, 8.3));
        let done = 0; const count = Math.max(...wrapped.map((w) => w.length));
        // Una descripción muy larga continúa en la página siguiente.
        while (done < count) {
          if (y - 14 < BOTTOM) { addPage(); head(); }
          const fit = Math.max(1, Math.min(count - done, Math.floor((y - BOTTOM - 4) / 10.5)));
          const h = fit * 10.5 + 5;
          y -= h; if (n % 2) rect(M, y, CW, h, SOFT);
          let x = M;
          cols.forEach((c, i) => { wrapped[i].slice(done, done + fit).forEach((r, j) => { const yy = y + h - 10.5 - j * 10.5; if (c.right) right(r, x + c.w - 4, yy, 8.3); else text(r, x + 4, yy, 8.3); }); x += c.w; });
          done += fit;
        }
      });
      rect(M, y - 1, CW, 0.7, LINE); y -= 2;
    } else if (b.totals) {
      room(b.totals.length * 17 + 10); y -= 6;
      for (const [k, v, strong] of b.totals) {
        y -= strong ? 19 : 14;
        if (strong) rect(W - MR - 220, y - 5, 220, 19, SOFT);
        right(k, W - MR - 100, y, strong ? 11 : 9, strong ? bold : font, strong ? INK : MUTED); right(v, W - MR - 6, y, strong ? 12 : 9.5, strong ? bold : font);
      }
    }
  }
  if (tpl?.terms || doc.terms) { y -= 10; para(doc.terms || tpl.terms, { size: 8, c: MUTED }); }
  if (doc.sign?.length) {
    room(100); y -= 92;
    const w = CW / doc.sign.length - 8;
    for (const [i, [role, who, image]] of doc.sign.entries()) {
      const x = M + i * (w + 16);
      page.drawRectangle({ x, y, width: w, height: 76, borderColor: LINE, borderWidth: 1 });
      text(role.toUpperCase(), x + 8, y + 64, 7, bold, MUTED); text(who || "", x + 8, y + 8, 8.5);
      if (image) try { const img = await pdf.embedPng(image), s = img.scaleToFit(w - 30, 40); page.drawImage(img, { x: x + 15, y: y + 20, width: s.width, height: s.height }); } catch { /* firma ilegible */ }
    }
  }
  const pages = pdf.getPages();
  pages.forEach((p, i) => {
    page = p;
    if (!tpl) { rect(M, 40, CW, 0.8, LINE); text(wrap(brand?.footer || `${name} · CIF/NIF ${org.tax_id || ""}`, CW - 80, 7)[0], M, 28, 7, font, MUTED); }
    right(`Página ${i + 1} de ${pages.length}`, W - MR, tpl ? 16 : 28, 7, font, MUTED);
  });
  return new Blob([await pdf.save()], { type: "application/pdf" });
}

export const pdfName = (doc) => `${doc.title} ${doc.number || ""}`.trim().replace(/[^\p{L}\p{N} ._-]/gu, "-") + ".pdf";
export async function savePdf(ctx, doc) { download(await buildPdf(ctx, doc), pdfName(doc)); }
// Informe sencillo: título + tabla.
export const listDoc = (title, cols, rows, extra = []) => ({ kind: "informe", title, blocks: [{ table: { cols, rows } }, ...extra] });
