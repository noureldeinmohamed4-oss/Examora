import {esc} from "./ui.js";

export const BRAND = "Examora";

/* حماية الـ CSV من حقن المعادلات (= + - @) وتهريب العلامات */
export const csvEsc = v => { let s = String(v ?? ""); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };

/* تنزيل CSV بنفس الشكل في كل مكان، وآخره سطر باسم المنصة وتاريخ التصدير */
export function downloadCsv(name, rows){
  const stamp = new Date().toLocaleString("ar-EG", {dateStyle: "medium", timeStyle: "short"});
  const all = [...rows, [], [BRAND + " · منصة الامتحانات"], ["تم التصدير: " + stamp]];
  const blob = new Blob(["\uFEFF" + all.map(l => l.map(csvEsc).join(",")).join("\r\n")], {type: "text/csv;charset=utf-8"});
  const u = URL.createObjectURL(blob), a = document.createElement("a");
  a.href = u; a.download = String(name).replace(/[\\/:*?"<>|]/g, "_").slice(0, 80);
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000);
}

/* ترويسة التقارير المطبوعة: لوجو واسم المنصة (الـ symbol موجود في index.html) */
export const brandHead = (title, sub) => `<div class="rph"><svg viewBox="0 0 64 64" width="46" height="46" aria-hidden="true"><use href="#lg"/></svg><div><b>${BRAND}</b><small>${esc(sub || "منصة الامتحانات")}</small></div></div>${title ? `<h2 class="h">${esc(title)}</h2>` : ""}`;
