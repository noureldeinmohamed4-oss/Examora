export const state = {busy:false};
export const $ = (s, r = document) => r.querySelector(s);
export const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let tt;
export function toast(m){const t=$("#toast");t.textContent=m;t.classList.add("on");clearTimeout(tt);tt=setTimeout(()=>t.classList.remove("on"),3000)}
export const P = {
  phone:'<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/>',
  mail:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  lock:'<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  user:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  users:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6.5 6.5 0 0 1 3.5 6"/>',
  key:'<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M16 7l3 3"/>',
  book:'<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/><path d="M8 7h8"/>',
  eye:'<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeoff:'<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/><path d="M3 3l18 18"/>',
  login:'<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><path d="M10 17l5-5-5-5M15 12H3"/>',
  check:'<path d="M20 6 9 17l-5-5"/>',
  cap:'<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c0 1.5 2.7 3 6 3s6-1.5 6-3v-5"/>',
  board:'<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon:'<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
  out:'<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5M21 12H9"/>'
};
export const ic = (n, s = 20) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n]}</svg>`;
Object.assign(P, {
  copy:'<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  up:'<path d="m6 15 6-6 6 6"/>',
  down:'<path d="m6 9 6 6 6-6"/>',
  trash:'<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  back:'<path d="M9 6l6 6-6 6"/>',
  vid:'<rect x="3" y="5" width="14" height="14" rx="2"/><path d="m17 10 4-2v8l-4-2"/>',
  doc:'<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',
  exam:'<rect x="5" y="3" width="14" height="18" rx="2"/><path d="m9 12 2 2 4-4"/>'
});

Object.assign(P, {
  menu:'<path d="M4 7h16M4 12h16M4 17h16"/>',
  gear:'<path d="M4 8h10M18 8h2M4 16h2M10 16h10"/><circle cx="16" cy="8" r="2"/><circle cx="8" cy="16" r="2"/>',
  home:'<path d="M4 11l8-7 8 7"/><path d="M6 10v10h12V10"/>'
});

/* ---------- حالات التحميل والخطأ ---------- */
export const SK = '<div class="skw" role="status" aria-label="جاري التحميل"><div class="sk skh"></div><div class="sk"></div><div class="sk sks"></div><div class="sk skc"></div></div>';
const ILL = {
  net: '<path d="M30 44a48 48 0 0 1 68 0M41 55a32 32 0 0 1 46 0M52 66a16 16 0 0 1 24 0" fill="none" stroke="var(--primary)" stroke-width="5" stroke-linecap="round"/><circle cx="64" cy="76" r="4.5" fill="var(--accent)"/><path d="M36 24l56 58" stroke="var(--bad)" stroke-width="5" stroke-linecap="round"/>',
  busy: '<path d="M52 24h24M52 74h24" stroke="var(--primary)" stroke-width="5" stroke-linecap="round"/><path d="M54 24c0 14 10 18 10 24s-10 10-10 26M74 24c0 14-10 18-10 24s10 10 10 26" fill="none" stroke="var(--primary)" stroke-width="4" stroke-linecap="round"/><path d="M57 29h14l-7 14z" fill="var(--accent)"/><path d="M57 70h14l-7-14z" fill="var(--accent)" opacity=".4"/>',
  lock: '<path d="M54 46v-7a10 10 0 0 1 20 0v7" fill="none" stroke="var(--primary)" stroke-width="5" stroke-linecap="round"/><rect x="46" y="46" width="36" height="28" rx="8" fill="var(--surface)" stroke="var(--primary)" stroke-width="5"/><circle cx="64" cy="58" r="4" fill="var(--accent)"/><path d="M64 62v6" stroke="var(--accent)" stroke-width="4" stroke-linecap="round"/>',
  gen: '<rect x="44" y="24" width="40" height="52" rx="9" fill="var(--surface)" stroke="var(--primary)" stroke-width="5"/><path d="M57 45a7 7 0 1 1 10 6c-2 1.5-3 3-3 5.5" fill="none" stroke="var(--accent)" stroke-width="4.5" stroke-linecap="round"/><circle cx="64" cy="65" r="3" fill="var(--accent)"/>'
};
const EK = {
  net: ["مفيش اتصال", "النت ضعيف أو مقطوع. اتأكد من الاتصال وحاول تاني."],
  busy: ["الموقع مشغول", "الموقع مشغول شوية دلوقتي. استنى دقيقة وحاول تاني."],
  lock: ["مش مسموح", "الخطوة دي مش مسموحة لحسابك دلوقتي. جرّب تخرج وتدخل تاني، ولو اتكررت كلّم الأدمن."],
  gen: ["حصلت مشكلة", "حصلت مشكلة مش متوقعة. حاول تاني، ولو اتكررت بلّغ الأدمن."]
};
/* بنصنّف الخطأ: net (النت) / busy (الحصة أو الضغط) / lock (صلاحيات) / gen (غير متوقع) */
export const errKind = e => {
  const c = String((e && e.code) || "").replace(/^(auth|firestore|functions)\//, "");
  if (typeof navigator !== "undefined" && navigator.onLine === false) return "net";
  if (c === "network-request-failed" || c === "unavailable") return "net";
  if (c === "resource-exhausted" || c === "quota-exceeded" || c === "too-many-requests") return "busy";
  if (c === "permission-denied" || c === "unauthenticated" || c === "requires-recent-login") return "lock";
  return "gen";
};
/* رسالة لطيفة وواضحة بدل "حصل خطأ". الرسايل الجاهزة (e.ui / e.up) بتتحافظ عليها */
export const friendly = e => e && (e.ui || e.up) && e.message ? e.message : EK[errKind(e)][1];
export const errBox = (kind, title, text, label, code) => `<div class="eb" role="alert"><svg class="ei" viewBox="0 0 128 96" width="128" height="96" aria-hidden="true"><circle cx="64" cy="48" r="44" fill="var(--soft)"/>${ILL[kind] || ILL.gen}</svg><h3>${title}</h3><p>${text}</p>${label ? `<button class="btn p sm" type="button" data-reload>${label}</button>` : ""}${code ? `<small class="ec" dir="ltr">${esc(code)}</small>` : ""}</div>`;
export function showErr(el, e, retry, text){
  const k = errKind(e), code = String((e && e.code) || "");
  el.innerHTML = errBox(k, EK[k][0], text || friendly(e), retry ? "حاول تاني" : "", code);
  const b = el.querySelector("[data-reload]");
  if (b && retry) { b.removeAttribute("data-reload"); b.onclick = () => { retry(); }; }
}
document.addEventListener("click", e => { const b = e.target.closest && e.target.closest("[data-reload]"); if (b) location.reload(); });

/* رقم نسخة سياسة الخصوصية: لو زوّدته، كل المستخدمين هيطلب منهم يوافقوا تاني */
export const POLICY_V = 1;

/* النوع (ذكر/أنثى) ومسمّى الدور حسب النوع: طالب/طالبة ومدرس/مدرسة */
export const GL = {m: "ذكر", f: "أنثى"};
export const roleLabel = (role, g) => role === "teacher" ? (g === "f" ? "مدرسة" : "مدرس") : role === "student" ? (g === "f" ? "طالبة" : "طالب") : role === "admin" ? "أدمن" : "";
