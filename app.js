import {auth, db, ADMIN_EMAIL} from "./firebase.js";
import {onAuthStateChanged, signOut} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {doc, getDoc, setDoc, updateDoc, onSnapshot, serverTimestamp} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import {$, esc, state, ic, showErr, errBox, POLICY_V, roleLabel} from "./ui.js";
import {syncClock, now} from "./time.js";
import {initTheme, onTheme, setMode, tick} from "./theme.js";
import {openMenu, closeMenu} from "./menu.js";

window.__booted = true;
/* كل دور بيحمّل كوده لوحده وقت ما يحتاجه (الطالب مبيحمّلش كود المدرس والأدمن). آخر دور دخل بيتحمّل بدري بالتوازي مع تسجيل الدخول */
const MODS = {auth: () => import("./auth.js"), admin: () => import("./admin.js"), teacher: () => import("./teacher.js"), student: () => import("./student.js"), settings: () => import("./settings.js"), policy: () => import("./policy.js")};
const ML = {};
const mod = n => ML[n] || (ML[n] = MODS[n]().catch(e => { delete ML[n]; throw e; }));
const loadMod = async n => { try { return await mod(n); } catch (e) { showErr(app, e, () => route(auth.currentUser)); return null; } };
try { const lr = localStorage.getItem("lastRole"); mod(MODS[lr] ? lr : "auth").catch(() => {}); } catch (e) {}
const app = $("#app"), root = document.documentElement, th = $("#th"), lo = $("#lo"), hb = $("#hb"), mn = $("#mn");
const RN = {student: "طالب", teacher: "مدرس", admin: "أدمن"};
/* تلت مودات: فاتح وغروب وداكن. التلقائي بالوقت شغّال لحد ما المستخدم يختار */
const TH = [["light", "الوضع الفاتح", "sun"], ["sunset", "وضع الغروب", null], ["dark", "الوضع الداكن", "moon"]];
const sunset = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M3 18h18M7 18a5 5 0 0 1 10 0M12 4v5M9 7l3 3 3-3M5 12l1.5 1M19 12l-1.5 1"/></svg>';
th.innerHTML = '<span class="knob"></span>' + TH.map(([m, t, i]) => `<button type="button" data-m="${m}" aria-label="${t}">${i ? ic(i, 16) : sunset}</button>`).join("");
const lab = () => { const i = TH.findIndex(x => x[0] === root.dataset.theme); th.style.setProperty("--i", i < 0 ? 0 : i); th.querySelectorAll("button").forEach((b, j) => b.setAttribute("aria-pressed", j === i)); };
th.querySelectorAll("button").forEach(b => b.onclick = () => { setMode(b.dataset.m); tick(b.dataset.m); });
onTheme(lab);
initTheme();
lab();
lo.innerHTML = ic("out");
lo.onclick = () => signOut(auth);
mn.innerHTML = ic("menu", 22);

let me = null, page = "home";   /* me = {uid, role, d, status} */
/* شاشات حالة الحساب: محطة الفحص (تحت المراجعة) والحساب المتجمّد (موقوف) */
const stage = '<div class="sc" aria-hidden="true"><div class="o"></div><div class="o o2"></div><div class="idc"><i></i><b></b><b></b><div class="laser"></div></div><div class="frost"><svg viewBox="0 0 164 176" fill="none" stroke="#fff" stroke-width="1.5"><path d="M0 30l40 22 12 30 36 12M52 82l-24 28M164 140l-44-12-18-32M120 128l-8 48"/><g transform="translate(60 62)" stroke="#14405f" stroke-width="4" stroke-linecap="round"><rect x="4" y="22" width="36" height="28" rx="6" fill="#eaf8ff"/><path d="M12 22v-8a10 10 0 0 1 20 0v8"/></g></svg></div></div>';
const pendingHtml = `<div class="sts wait">${stage}<h1>ملفك في محطة الفحص</h1><p>الأدمن بيراجع حسابك، وأول ما يوافق هتدخل على طول.</p><div class="steps"><span>✓ اتسجّلت</span><span class="now">بنراجع</span><span>تدخل</span></div></div>`;
const offHtml = d => `<div class="sts ice">${stage}<h1>${d && d.banned ? "حسابك محظور" : "حسابك متجمّد"}</h1><p>${d && d.note ? esc(d.note) : "الحساب موقوف حالياً."}</p><button class="btn s sm" type="button" data-out>خروج</button></div>`;
/* بنرسم الشاشة مرة واحدة علشان الحركة متعيدش مع كل فحص */
const showSt = (cls, html) => { if (!$(".sts." + cls, app)) app.innerHTML = html; };
app.addEventListener("click", e => { if (e.target.closest("[data-out]")) signOut(auth); if (e.target.closest("[data-rl]")) location.reload(); });
const home = () => {
  page = "home";
  if (!me) return;
  const m0 = me;
  if (m0.status === "pending") showSt("wait", pendingHtml);
  else if (m0.status === "suspended") showSt("ice", offHtml(m0.d));
  else {
    const k = m0.role === "admin" ? "admin" : m0.role === "student" ? "student" : "teacher";
    loadMod(k).then(m => { if (m && me === m0) { if (k === "admin") m.renderAdmin(app); else if (k === "student") m.renderStudent(app, m0.uid, m0.d); else m.renderTeacher(app, m0.uid, m0.d); } });
  }
};
const settings = () => { if (!me) return; page = "settings"; loadMod("settings").then(m => { if (m && me) m.renderSettings(app, me, home); }); };
const updMn = () => { mn.hidden = !(me && me.status === "active"); };
mn.onclick = async () => {
  const items = [], A = me && me.role === "admin" ? await loadMod("admin") : null;
  if (!me) return;
  if (A) {
    A.ADMIN_NAV.forEach(([k, label, icon]) => items.push({label, icon, active: page === "home" && A.adminSec() === k,
      on: () => { if (page === "home" && $("#ls", app)) A.goAdmin(k); else { page = "home"; A.renderAdmin(app, k); } }}));
    items.push({label: "الإعدادات", icon: "gear", on: settings, active: page === "settings"});
  } else if (me.status === "active") {
    items.push({label: "الرئيسية", icon: "home", on: home, active: page === "home"});
    items.push({label: "الإعدادات", icon: "gear", on: settings, active: page === "settings"});
  }
  openMenu({name: me ? me.d.name || "" : "", role: me ? roleLabel(me.role, me.d && me.d.gender) : "", items});
};

/* لو الإيميل اتغيّر (بعد التحقق)، بنحدّث الإيميل في بياناتنا وجدول الأرقام عشان الدخول بالرقم يفضل شغّال */
async function syncEmail(u){
  try {
    const k = "lastEmail:" + u.uid;
    if (localStorage.getItem(k) === u.email) return;
    const p = await getDoc(doc(db, "private", u.uid));
    if (p.exists()) {
      const x = p.data();
      if (x.email !== u.email) {
        await updateDoc(doc(db, "private", u.uid), {email: u.email});
        if (x.phone) { try { await updateDoc(doc(db, "phones", x.phone), {email: u.email}); } catch (e) {} }
      }
    }
    localStorage.setItem(k, u.email);
  } catch (e) {}
}

/* بنسجّل الـ IP كل مرة الطالب أو المدرس يفتح المنصة (الأدمن بس هو اللي بيشوفها) */
let lastLog = 0;
function logOpen(u, ip){
  if (!u || u.email === ADMIN_EMAIL) return;
  lastLog = Date.now();
  setDoc(doc(db, "logins", u.uid + "_" + Math.round(now())), {uid: u.uid, ip: String(ip || "").slice(0, 64), ua: String(navigator.userAgent || "").slice(0, 200), at: serverTimestamp()}).catch(() => {});
}
/* سجل الأخطاء: أي خطأ بيحصل عند الطالب أو المدرس بيتبعت للأدمن (خطأ واحد في الدقيقة بحد أقصى لكل مستخدم) */
function logErr(msg, src){
  const u = auth.currentUser; if (!u || u.email === ADMIN_EMAIL) return;
  const m = String(msg || "").slice(0, 300); if (!m || /ResizeObserver|Script error/i.test(m)) return;
  setDoc(doc(db, "errors", u.uid + "_" + Math.floor(now() / 60000)), {uid: u.uid, m, src: String(src || "").slice(0, 200), page: ((me && me.role) || "") + "/" + page, ua: String(navigator.userAgent || "").slice(0, 200), at: serverTimestamp()}).catch(() => {});
}
window.addEventListener("error", e => logErr(e.message, String(e.filename || "").split("/").pop() + ":" + (e.lineno || "")));
window.addEventListener("unhandledrejection", e => { const r = e.reason; logErr((r && (r.code || r.message)) || String(r || "rejection"), "promise"); });
document.addEventListener("visibilitychange", () => { if (!document.hidden && auth.currentUser && Date.now() - lastLog > 20 * 60000) { lastLog = Date.now(); syncClock().then(ip => logOpen(auth.currentUser, ip)); } });

let pt, sessUid = null, unsub = null, clk = false;
async function route(u){
  if (state.busy) return;
  clearTimeout(pt);
  lo.hidden = hb.hidden = !u;
  if (u && !clk) { clk = true; syncClock().then(ip => logOpen(u, ip)); }
  if (!u) { me = null; page = "home"; updMn(); closeMenu(); sessUid = null; if (unsub) { unsub(); unsub = null; } if (!$("#f", app)) { const m = await loadMod("auth"); if (m && !auth.currentUser && !$("#f", app)) m.renderAuth(app, () => route(auth.currentUser)); } return; }
  if (u.email === ADMIN_EMAIL) { me = {uid: u.uid, role: "admin", d: {name: "الأدمن"}, status: "active"}; updMn(); try { localStorage.setItem("lastRole", "admin"); } catch (e) {} if (page === "home" && !$("#ls", app)) { const m = await loadMod("admin"); if (m && page === "home" && !$("#ls", app)) m.renderAdmin(app); } return; }
  if (sessUid !== u.uid) { sessUid = u.uid; if (unsub) unsub(); let SID; try { SID = localStorage.getItem("sid_" + u.uid); if (!SID) { SID = crypto.randomUUID(); localStorage.setItem("sid_" + u.uid, SID); } } catch (e) { SID = SID || crypto.randomUUID(); } setDoc(doc(db, "sessions", u.uid), {sid: SID, at: serverTimestamp()}).then(() => { unsub = onSnapshot(doc(db, "sessions", u.uid), s => { if (s.exists() && s.data().sid !== SID) { alert("الحساب اتفتح من جهاز تاني"); signOut(auth); } }); }).catch(() => {}); }
  /* وضع الصيانة: الأدمن بيعدّي، والباقي بيشوف الملاحظة */
  let mt = null;
  try { const z = await getDoc(doc(db, "settings", "site")); if (z.exists() && z.data().on) mt = z.data(); } catch (e) {}
  if (mt) { me = null; updMn(); closeMenu(); app.innerHTML = `<div class="card center"><h2 class="h">المنصة تحت الصيانة 🔧</h2><p class="muted" style="white-space:pre-wrap">${esc(mt.note || "هنرجع قريب.")}</p><button class="btn p full" type="button" data-rl>حاول تاني</button><button class="btn s full" type="button" data-out>خروج</button></div>`; return; }
  let s;
  try { s = await getDoc(doc(db, "users", u.uid)); }
  catch (e) { showErr(app, e, () => route(auth.currentUser)); return; }
  if (!s.exists()) { app.innerHTML = errBox("gen", "الحساب مش مكتمل", "اخرج وسجّل دخول من جديد، ولو اتكررت كلّم الأدمن."); return; }
  const d = s.data();
  if (d.status !== "suspended" && !(d.consent && d.consent.v >= POLICY_V)) {
    me = null; updMn();
    const m = await loadMod("policy");
    if (m) m.renderConsent(app, async v => { await updateDoc(doc(db, "users", u.uid), {consent: {v, at: serverTimestamp()}}); route(auth.currentUser); }, () => signOut(auth));
    return;
  }
  if (d.status !== "suspended" && d.gender !== "m" && d.gender !== "f") {
    me = null; updMn();
    const m = await loadMod("policy");
    if (m) m.renderGender(app, async g => { await updateDoc(doc(db, "users", u.uid), {gender: g}); route(auth.currentUser); }, () => signOut(auth));
    return;
  }
  me = {uid: u.uid, role: d.role, d, status: d.status};
  try { localStorage.setItem("lastRole", d.role); } catch (e) {}
  updMn();
  if (d.status === "pending") { if (page === "home") showSt("wait", pendingHtml); pt = setTimeout(() => route(auth.currentUser), 30000); }
  else if (d.status === "suspended") { if (page === "home") showSt("ice", offHtml(d)); }
  else if (d.role === "student") { syncEmail(u); if (page === "home" && !$(".stu", app)) { const m = await loadMod("student"); if (m && page === "home" && !$(".stu", app)) m.renderStudent(app, u.uid, d); } }
  else if (d.role === "teacher") { syncEmail(u); if (page === "home" && !$(".tch", app)) { const m = await loadMod("teacher"); if (m && page === "home" && !$(".tch", app)) m.renderTeacher(app, u.uid, d); } }
  else app.innerHTML = `<div class="card center"><h2 class="h">أهلاً ${esc(d.name.split(" ")[0])}</h2><p class="muted">${d.role === "teacher" ? "مدرس · " + esc(d.subject) : "طالب"}</p>${d.role === "teacher" ? `<p>كودك<br><b class="code" dir="ltr">${esc(d.code)}</b></p>` : ""}<p class="muted">المحاضرات والامتحانات قريباً</p></div>`;
}
onAuthStateChanged(auth, route);
