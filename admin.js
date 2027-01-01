import {db} from "./firebase.js";
import {collection, query, where, getDocs, doc, getDoc, setDoc, updateDoc, deleteDoc, deleteField, documentId, orderBy, limit, getCountFromServer, serverTimestamp, writeBatch} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import {$, esc, toast, ic, SK, friendly, errBox, roleLabel} from "./ui.js";
import {finished, endAt, fdt, tms, now} from "./time.js";
import {downloadCsv, brandHead} from "./report.js";
import {SUBJECTS, digits, checkAcc, saveAcc} from "./account.js";

const TABS = [["pending","قيد المراجعة"],["active","مفعّلة"],["frozen","مجمّدة"],["banned","محظورة"]];
export const ADMIN_NAV = [["home","مركز القيادة","home"],["acc","المستخدمين","users"],["tea","المدرسين والمحتوى","book"],["rep","التقارير","exam"],["dev","الأجهزة","phone"],["err","الأخطاء","net"],["log","سجل العمليات","doc"],["mnt","وضع الصيانة","gear"]];
let sec = "home", go = null;
export const adminSec = () => sec;
export const goAdmin = k => { if (go) go(k); };
const SUB = [["lec","المحاضرات"],["exm","الامتحانات"],["hw","الواجبات"],["stu","الطلاب"]];
const TN = {explain:"شرح", homework:"واجب", exam:"امتحان"};
const tel = n => n ? `<a href="tel:${esc(n)}" dir="ltr">${esc(n)}</a>` : "";
const fm = ms => ms ? new Date(ms).toLocaleString("ar-EG", {dateStyle:"medium", timeStyle:"short"}) : "—";
const LOAD = SK;
const ERR = errBox("net", "تعذّر التحميل", "اتأكد من النت وحاول تاني.", "إعادة تحميل الصفحة");
const get = async (c, ...w) => (await getDocs(query(collection(db, c), ...w))).docs.map(x => ({id: x.id, ...x.data()}));
const back = (id, t = "رجوع") => `<button id="${id}" class="lnk" type="button">${ic("back", 18)} ${t}</button>`;

export function renderAdmin(el, start){
  let accTab = "pending";
  if (start) sec = start;
  el.innerHTML = `<div id="ls"></div>`;
  const body = $("#ls", el);
  go = k => { sec = k; scrollTo(0, 0); ({home, acc: accounts, tea: teachers, rep: overview, err: errorsView, mnt: maintenance, dev: devices, log: auditView})[k](); };

  /* ---------- مركز القيادة ---------- */
  async function home(){
    body.innerHTML = LOAD;
    const t = now(), from = new Date(t - 30 * 864e5);
    const U = r => cntq("users", where("role", "==", r), where("status", "==", "active"));
    const [st, te, wait, opens] = await Promise.all([U("student"), U("teacher"),
      cntq("users", where("status", "==", "pending")), cntq("logins", where("at", ">=", new Date(t - 864e5)))]);
    let nu = null;
    try { nu = (await get("users", where("createdAt", ">=", from))).sort((a, b) => tms(b.createdAt) - tms(a.createdAt)); } catch (e) {}
    if (sec !== "home") return;
    const days = Array(30).fill(0);
    (nu || []).forEach(u => { const i = Math.floor((tms(u.createdAt) - from.getTime()) / 864e5); if (i >= 0) days[Math.min(29, i)]++; });
    const max = Math.max(1, ...days), pts = days.map((v, i) => `${(i * 300 / 29).toFixed(1)},${(84 - v / max * 76).toFixed(1)}`).join(" ");
    const card = (v, l, i, s) => `<div class="kc"><span>${ic(i, 20)}</span><small>${l}</small><b>${nf(v)}</b><small>${s}</small></div>`;
    const added = r => nu ? "+" + nf(nu.filter(u => u.role === r).length) + " في 30 يوم" : "";
    body.innerHTML = `<h2 class="h">${new Date(t).getHours() < 12 ? "صباح الخير" : "مساء الخير"}، مدير Examora 👋</h2><p class="muted">ملخص المنصة دلوقتي.</p>
<div class="acts" style="margin-bottom:14px"><button id="ex" class="btn s sm" type="button">تصدير الحسابات</button><button id="rf" class="btn p sm" type="button">تحديث البيانات</button></div>
${wait ? `<button id="gp" class="btn p full" type="button">${nf(wait)} طلب تسجيل مستني موافقتك</button>` : ""}
<div class="kg">${card(st, "الطلاب", "users", added("student"))}${card(te, "المدرسين", "cap", added("teacher"))}${card(opens, "فتحات المنصة", "login", "آخر 24 ساعة")}</div>
<div class="card"><p class="sgt">نمو التسجيلات (30 يوم)</p>${nu ? `<svg class="gch" viewBox="0 0 300 90" role="img" aria-label="التسجيلات اليومية خلال 30 يوم"><polygon points="0,90 ${pts} 300,90"/><polyline points="${pts}"/></svg><p class="muted small">${nf(nu.length)} حساب جديد · أعلى يوم: ${nf(Math.max(...days))}</p>` : '<p class="muted">تعذّر تحميل الرسمة.</p>'}</div>
<div class="card" style="margin-top:14px"><p class="sgt">آخر النشاط</p><div id="fd">${SK}</div></div>`;
    feed(nu || []);
    $("#ex", body).onclick = exportAccounts;
    $("#rf", body).onclick = home;
    const gp = $("#gp", body); if (gp) gp.onclick = () => { accTab = "pending"; go("acc"); };
  }

  /* ---------- آخر النشاط (من تواريخ البيانات نفسها) ---------- */
  async function feed(users){
    const last = async (c, f) => { try { return await get(c, orderBy(f, "desc"), limit(10)); } catch (e) { return []; } };
    const [st, sb, sm, ex, lc] = await Promise.all([last("attempts", "startedAt"), last("attempts", "submittedAt"), last("subs", "createdAt"), last("exams", "createdAt"), last("lectures", "createdAt")]);
    const cache = {}, one = (c, id) => cache[c + id] || (cache[c + id] = getDoc(doc(db, c, id)).then(z => z.exists() ? z.data() : {}).catch(() => ({})));
    const all = [
      ...users.slice(0, 10).map(u => [tms(u.createdAt), null, "سجّل حساب " + roleLabel(u.role, u.gender), u.name]),
      ...st.map(a => [tms(a.startedAt), a.studentUid, "دخل امتحان", "", a.examId]),
      ...sb.map(a => [tms(a.submittedAt), a.studentUid, "سلّم امتحان", "", a.examId]),
      ...sm.map(x => [tms(x.createdAt), x.studentUid, "سلّم واجب", ""]),
      ...ex.map(x => [tms(x.createdAt), x.teacherUid, "عمل امتحان: " + (x.title || ""), ""]),
      ...lc.map(x => [tms(x.createdAt), x.teacherUid, "عمل محاضرة: " + (x.title || ""), ""])
    ].filter(x => x[0]).sort((a, b) => b[0] - a[0]).slice(0, 20);
    const rows = await Promise.all(all.map(async ([t, uid, what, name, eid]) => {
      const n = name || (await one("users", uid)).name || "حساب محذوف", title = eid ? (await one("exams", eid)).title || "" : "";
      return `<div class="item"><b>${esc(n)}</b><small>${esc(what)}${title ? ": " + esc(title) : ""}</small><small class="muted">${esc(fdt(t))}</small></div>`;
    }));
    const box = $("#fd", body);
    if (box) box.innerHTML = rows.join("") || '<p class="muted">مفيش نشاط لسه.</p>';
  }

  /* ---------- وضع الصيانة ---------- */
  async function mntCard(){
    let s = {};
    try { const z = await getDoc(doc(db, "settings", "site")); if (z.exists()) s = z.data(); } catch (e) { toast("تعذّر قراءة وضع الصيانة. انشر القواعد الجديدة"); return; }
    if (sec !== "mnt" || $("#mnb", body)) return;
    body.insertAdjacentHTML("afterbegin", `<div class="card" style="margin-bottom:14px"><h2 class="h">وضع الصيانة: ${s.on ? "شغّال 🔧" : "مقفول"}</h2><label class="lb">الملاحظة اللي هتظهر للطلاب والمدرسين</label><textarea id="mnn" class="plain" rows="3" maxlength="300">${esc(s.note || "")}</textarea><button id="mnb" class="btn p full" type="button">${s.on ? "إيقاف الصيانة" : "تشغيل الصيانة"}</button>${s.on ? '<button id="mns" class="btn s full" type="button">حفظ الملاحظة</button>' : ""}</div>`);
    const save = async on => {
      try { await setDoc(doc(db, "settings", "site"), {on, note: $("#mnn", body).value.trim().slice(0, 300), at: serverTimestamp()}); }
      catch (e) { toast("ماتحفظش. انشر القواعد الجديدة"); return; }
      await audit(on ? "تشغيل/تحديث الصيانة" : "إيقاف الصيانة", "المنصة"); maintenance();
    };
    $("#mnb", body).onclick = async () => { if (!s.on && await ask("تشغيل الصيانة؟ الطلاب والمدرسين مش هيقدروا يدخلوا", false, "صيانة") === null) return; save(!s.on); };
    const ms = $("#mns", body); if (ms) ms.onclick = () => save(true);
  }

  /* ---------- صفحة الطالب وأدوات حل المشاكل ---------- */
  async function studentPage(r){
    body.innerHTML = LOAD;
    try {
      const w = where("studentUid", "==", r.id);
      const [links, atts, subs, ss] = await Promise.all([get("links", w), get("attempts", w), get("subs", w), getDoc(doc(db, "sessions", r.id))]);
      const groups = {};
      await Promise.all(links.map(async l => { groups[l.teacherUid] = await get("groups", where("teacherUid", "==", l.teacherUid)); }));
      const items = await Promise.all(atts.map(async a => {
        const [e, k, p] = await Promise.all([getDoc(doc(db, "exams", a.examId)), getDoc(doc(db, "exams", a.examId, "key", "main")), getDoc(doc(db, "exams", a.examId, "paper", "main"))]);
        const ex = e.exists() ? {id: a.examId, ...e.data()} : null, key = k.exists() ? k.data().answers || {} : {};
        const qs = (ex && ex.questions) || (p.exists() ? p.data().questions : []) || [];
        const gr = q => (a.grades || {})[q.id] ?? (q.type === "essay" ? null : ((a.answers || {})[q.id] === key[q.id] ? q.points : 0));
        return {a, ex, qs, gr, total: qs.reduce((s, q) => s + q.points, 0), score: () => qs.reduce((s, q) => s + (gr(q) || 0), 0)};
      }));
      const hw = await Promise.all(subs.map(async s => { const h = await getDoc(doc(db, "homeworks", s.partId)); return {s, title: h.exists() ? h.data().title : "واجب"}; }));
      body.innerHTML = `<div class="card">${back("bk")}<h2 class="h" style="margin-top:10px">${esc(r.name)}</h2><p class="small">رقمه: ${tel(r.phone)}${r.parentPhone ? " · ولي الأمر: " + tel(r.parentPhone) : ""}</p><p class="small" dir="ltr">${esc(r.email)}</p><p class="small muted">${ss.exists() ? "آخر ظهور: " + esc(fdt(tms(ss.data().at))) : ""}</p><div class="acts"><button id="lg" class="btn s sm" type="button">سجل الدخول</button><button id="ed" class="btn s sm" type="button">تعديل البيانات</button></div></div>
<div class="card" style="margin-top:14px"><h2 class="h">المدرسين (${links.length})</h2>${links.map(l => `<div class="item"><b>${esc(l.teacherName)}</b><small>${esc(l.subject)} · ${l.status === "suspended" ? "موقوف" : "نشط"}</small><select class="plain" data-l="${l.id}">${(groups[l.teacherUid] || []).map(g => `<option value="${g.id}"${g.id === l.groupId ? " selected" : ""}>${esc(g.grade + " · " + g.label)}</option>`).join("")}</select></div>`).join("") || '<p class="muted">مش مربوط بمدرس.</p>'}</div>
<div class="card" style="margin-top:14px"><h2 class="h">الامتحانات (${items.length})</h2>${items.map((x, i) => `<div class="item lrow"><div class="lt"><b>${esc(x.ex ? x.ex.title : "امتحان محذوف")}</b><small>${x.score()} / ${x.total} · ${x.a.submitted ? "سلّم" : "ماسلّمش"} · ${esc(fdt(tms(x.a.startedAt)))}</small></div>${x.ex ? `<button class="btn s sm" type="button" data-x="${i}">فتح</button>` : ""}</div>`).join("") || '<p class="muted">مفيش.</p>'}</div>
<div class="card" style="margin-top:14px"><h2 class="h">الواجبات (${hw.length})</h2>${hw.map(({s, title}) => `<div class="item"><b>${esc(title)}</b><small>${s.graded ? "اتصحح" : "مستني تصحيح"} · ${esc(fdt(tms(s.createdAt)))}</small></div>`).join("") || '<p class="muted">مفيش.</p>'}</div>`;
      $("#bk", body).onclick = accounts;
      $("#lg", body).onclick = () => loginLog(r);
      $("#ed", body).onclick = () => editAcc(r);
      body.querySelectorAll("[data-x]").forEach(b => b.onclick = () => attPage(r, items[+b.dataset.x]));
      body.querySelectorAll("[data-l]").forEach(sel => sel.onchange = async () => {
        if (await ask("نقل " + r.name + " للمجموعة المختارة؟", false, "نقل") === null) return studentPage(r);
        try { await updateDoc(doc(db, "links", sel.dataset.l), {groupId: sel.value}); await audit("نقل طالب لمجموعة", r.name); toast("اتنقل"); }
        catch (e) { toast(friendly(e)); }
        studentPage(r);
      });
    } catch (e) { body.innerHTML = ERR; }
  }

  function attPage(r, x){
    const {a, ex, qs, gr} = x, open = !ex.end || ex.end > now();
    body.innerHTML = `<div class="card">${back("bk")}<h2 class="h" style="margin-top:10px">${esc(ex.title)}</h2><p class="muted small">${esc(r.name)} · ${x.score()} / ${x.total}</p></div>
${qs.map((q, i) => { const v = (a.answers || {})[q.id]; return `<div class="card" style="margin-top:14px"><p class="qt">${i + 1}. ${esc(q.text || "سؤال بصورة")}</p><p class="small">إجابته: ${v == null || v === "" ? "—" : esc(q.type === "mcq" ? (q.options || [])[v] : q.type === "tf" ? (v ? "صح" : "خطأ") : v)}</p><label class="lb">الدرجة من ${q.points}</label><input class="plain" type="number" min="0" max="${q.points}" step="0.5" data-q="${i}" value="${gr(q) ?? ""}"></div>`; }).join("")}
<div class="card" style="margin-top:14px"><button id="sv" class="btn p full" type="button">حفظ الدرجات</button><button id="ro" class="btn s full" type="button"${open ? "" : " disabled"}>إعادة فتح الامتحان للطالب</button><p class="muted small">${open ? "إعادة الفتح بتمسح محاولته وإجاباته." : "وقت الامتحان خلص، المدرس لازم يمدّه الأول."}</p><p id="em" class="err"></p></div>`;
    $("#bk", body).onclick = () => studentPage(r);
    $("#sv", body).onclick = async () => {
      const up = {};
      for (const inp of body.querySelectorAll("[data-q]")) {
        const q = qs[+inp.dataset.q], v = +inp.value;
        if (inp.value === "" || v === gr(q)) continue;
        if (!(v >= 0 && v <= q.points)) return $("#em", body).textContent = "في درجة أكبر من درجة السؤال";
        up[q.id] = v;
      }
      const ids = Object.keys(up);
      if (!ids.length) return toast("مفيش تغيير");
      const grades = {...(a.grades || {}), ...up}, data = {grades};
      if (a.released && a.result) {
        const per = {...(a.result.per || {})}; ids.forEach(id => { per[id] = up[id]; });
        data.result = {...a.result, per, score: qs.reduce((s, q) => s + ((grades[q.id] ?? gr(q)) || 0), 0)};
      }
      try { await updateDoc(doc(db, "attempts", a.id), data); } catch (e) { return $("#em", body).textContent = friendly(e); }
      Object.assign(a, data); await audit("تعديل درجة", r.name + " · " + ex.title); toast("اتحفظ"); attPage(r, x);
    };
    $("#ro", body).onclick = async () => {
      if (await ask("هتتمسح محاولة " + r.name + " في " + ex.title, false, "فتح") === null) return;
      try { await deleteDoc(doc(db, "ips", a.id)); await deleteDoc(doc(db, "attempts", a.id)); }
      catch (e) { return $("#em", body).textContent = friendly(e); }
      await audit("إعادة فتح امتحان", r.name + " · " + ex.title); toast("يقدر يدخل الامتحان تاني"); studentPage(r);
    };
  }

  /* ---------- أجهزة الطلاب والمدرسين (من سجل فتح المنصة) ---------- */
  async function devices(){
    body.innerHTML = LOAD;
    const G = new Map();
    try {
      (await getDocs(query(collection(db, "logins"), orderBy("at", "desc"), limit(300)))).docs.forEach(x => { const d = x.data(); if (!G.has(d.uid)) G.set(d.uid, []); G.get(d.uid).push(d); });
    } catch (e) { body.innerHTML = ERR; return; }
    const R = await Promise.all([...G].map(async ([uid, L]) => { let u = {}; try { const z = await getDoc(doc(db, "users", uid)); if (z.exists()) u = z.data(); } catch (e) {} return {u, L}; }));
    if (sec !== "dev") return;
    const os = a => /iPhone/.test(a) ? "آيفون" : /iPad/.test(a) ? "آيباد" : /Android/.test(a) ? "أندرويد" : /Windows/.test(a) ? "كمبيوتر ويندوز" : /Mac OS/.test(a) ? "ماك" : /Linux/.test(a) ? "لينكس" : "جهاز غير معروف";
    const br = a => /SamsungBrowser/.test(a) ? "متصفح سامسونج" : /EdgA?\//.test(a) ? "Edge" : /OPR\//.test(a) ? "Opera" : /Firefox|FxiOS/.test(a) ? "Firefox" : /Chrome|CriOS/.test(a) ? "Chrome" : /Safari/.test(a) ? "Safari" : "";
    const dev = a => os(a || "") + (br(a || "") ? " · " + br(a || "") : "");
    const I = new Map();
    R.forEach(({u, L}) => L.forEach(x => { if (!x.ip) return; if (!I.has(x.ip)) I.set(x.ip, new Set()); I.get(x.ip).add(u); }));
    const same = [...I].filter(([, us]) => us.size > 1);
    const sameCard = `<div class="card" style="margin-bottom:14px"><h2 class="h">نفس الـ IP (${same.length})</h2><p class="muted small">للمعرفة بس، مش دليل غش.</p>${same.map(([ip, us]) => `<div class="item"><small dir="ltr">${esc(ip)}</small><b>${[...us].map(u => esc(u.name || "حساب محذوف")).join(" ، ")}</b></div>`).join("") || '<p class="muted">مفيش حسابين بنفس الـ IP في السجل.</p>'}</div>`;
    body.innerHTML = sameCard + `<div class="card"><h2 class="h">الأجهزة</h2><p class="muted small">من آخر 300 مرة فتحوا فيها المنصة. موديل الموبايل المتصفح غالباً مبيبعتهوش.</p><input id="dq" placeholder="بحث بالاسم أو الـ IP">${R.map(({u, L}) => `<div class="item"><b>${esc(u.name || "حساب محذوف")}</b><small>${u.role ? roleLabel(u.role, u.gender) : ""}</small>${[...new Set(L.map(x => dev(x.ua)))].map(n => { const x = L.find(z => dev(z.ua) === n); return `<small>📱 ${esc(n)} · ${esc(fdt(tms(x.at)))}</small><small dir="ltr">${esc(x.ip || "IP غير مسجّل")}</small>`; }).join("")}</div>`).join("") || '<p class="muted center">لسه مفيش سجل.</p>'}</div>`;
    $("#dq", body).oninput = e => { const k = e.target.value.trim().toLowerCase(); $("#dq", body).parentElement.querySelectorAll(".item").forEach(i => { i.hidden = !i.textContent.toLowerCase().includes(k); }); };
  }

  /* ---------- سجل عمليات الأدمن: إضافة بس، من غير تعديل أو مسح ---------- */
  async function audit(action, target){
    try { await setDoc(doc(collection(db, "audit")), {action, target: String(target || "").slice(0, 120), at: serverTimestamp()}); }
    catch (e) { toast("العملية تمت، بس متسجّلتش في السجل. راجع الـ rules"); }
  }
  async function auditView(){
    body.innerHTML = LOAD;
    let L;
    try { L = (await getDocs(query(collection(db, "audit"), orderBy("at", "desc"), limit(100)))).docs.map(x => x.data()); }
    catch (e) { body.innerHTML = '<div class="card"><p class="muted">السجل لسه مقفول. ضيف سطور audit في الـ rules.</p></div>'; return; }
    if (sec !== "log") return;
    body.innerHTML = `<div class="card"><h2 class="h">سجل العمليات</h2><p class="muted small">آخر 100 عملية.</p>${L.map(x => `<div class="item"><b>${esc(x.action)}</b><small>${esc(x.target)}</small><small>${esc(fdt(tms(x.at)))}</small></div>`).join("") || '<p class="muted center">لسه مفيش عمليات.</p>'}</div>`;
  }

  /* رسالة اختيارية قبل التجميد أو الحظر */
  const ask = (title, withMsg, word) => new Promise(res => {
    const d = document.createElement("div"); d.className = "asheet";
    d.innerHTML = `<div class="card"><h2 class="h">${esc(title)}</h2>${withMsg ? '<textarea class="plain" maxlength="300" placeholder="رسالة تظهر للشخص (اختياري)"></textarea>' : ""}${word ? `<input class="plain" data-w placeholder="اكتب «${word}» للتأكيد">` : ""}<div class="acts"><button class="btn p sm" type="button" data-ok>تأكيد</button><button class="btn s sm" type="button">إلغاء</button></div></div>`;
    document.body.appendChild(d);
    d.onclick = e => { const b = e.target.closest("button"); if (!b && e.target !== d) return; const t = d.querySelector("textarea"), w = d.querySelector("[data-w]"); if (b && b.hasAttribute("data-ok") && w && w.value.trim() !== word) { toast("اكتب «" + word + "» علشان نكمّل"); return; } d.remove(); res(b && b.hasAttribute("data-ok") ? (t ? t.value.trim() : "") : null); };
  });

  /* ---------- نظرة عامة (أرقام بالعدّ بس، من غير ما نقرا المستندات) ---------- */
  const cntq = async (c, ...w) => { try { return (await getCountFromServer(query(collection(db, c), ...w))).data().count; } catch (e) { return null; } };
  const nf = v => v == null ? "—" : Number(v).toLocaleString("ar-EG");
  async function overview(){
    body.innerHTML = LOAD;
    const t = now(), d0 = new Date(t); d0.setHours(0, 0, 0, 0);
    const U = (r, st) => cntq("users", where("role", "==", r), where("status", "==", st));
    const [sA, sP, tA, tP, sus, lec, exm, hw, o24, o7, attT, subT, err24] = await Promise.all([
      U("student", "active"), U("student", "pending"), U("teacher", "active"), U("teacher", "pending"),
      cntq("users", where("status", "==", "suspended")), cntq("lectures"), cntq("exams"), cntq("homeworks"),
      cntq("logins", where("at", ">=", new Date(t - 864e5))), cntq("logins", where("at", ">=", new Date(t - 7 * 864e5))),
      cntq("attempts", where("startedAt", ">=", d0)), cntq("subs", where("createdAt", ">=", d0)),
      cntq("errors", where("at", ">=", new Date(t - 864e5)))
    ]);
    let run = [], rec = [];
    try { run = (await get("exams", where("end", ">=", t))).filter(x => x.published && x.start <= t); } catch (e) {}
    try { rec = (await getDocs(query(collection(db, "logins"), orderBy("at", "desc"), limit(12)))).docs.map(x => x.data()); } catch (e) {}
    const nm = {};
    await Promise.all([...new Set(rec.map(x => x.uid))].map(async u => { try { const z = await getDoc(doc(db, "users", u)); if (z.exists()) nm[u] = z.data().name; } catch (e) {} }));
    const box = (v, l, c = "") => `<div class="st ${c}"><b>${nf(v)}</b><small>${l}</small></div>`;
    const wait = (sP || 0) + (tP || 0), est = (o24 || 0) * 90 + (attT || 0) * 15, pc = Math.min(100, Math.round(est / 500));
    body.innerHTML = `<div class="card rpt">${brandHead("", "نظرة عامة على المنصة · " + fm(t))}
${wait ? `<button id="gp" class="btn p full noprint" type="button">${nf(wait)} حساب بانتظار موافقتك</button>` : '<p class="muted center noprint">مفيش حسابات بانتظار الموافقة.</p>'}
<p class="sgt" style="margin-top:14px">الحسابات</p><div class="stg">${box(sA, "طلاب مفعّلون")}${box(tA, "مدرسين مفعّلون")}${box(sP, "طلاب بانتظار", sP ? "warn" : "")}${box(tP, "مدرسين بانتظار", tP ? "warn" : "")}${box(sus, "حسابات موقوفة")}</div>
<p class="sgt">النشاط</p><div class="stg">${box(o24, "فتح للمنصة (24 ساعة)")}${box(o7, "فتح للمنصة (7 أيام)")}${box(attT, "محاولات امتحان النهاردة")}${box(subT, "تسليمات واجب النهاردة")}${box(err24, "أخطاء آخر 24 ساعة", err24 ? "warn" : "")}</div>
<p class="sgt">المحتوى</p><div class="stg">${box(lec, "محاضرات")}${box(exm, "امتحانات")}${box(hw, "واجبات")}</div></div>
<div class="card" style="margin-top:14px"><p class="sgt">امتحانات شغّالة دلوقتي</p>${run.map(x => `<div class="item"><b>${esc(x.title)}</b><small>ينتهي ${esc(fm(x.end))}</small></div>`).join("") || '<p class="muted">مفيش امتحان شغّال دلوقتي.</p>'}</div>
<div class="card" style="margin-top:14px"><p class="sgt">آخر فتحات للمنصة</p>${rec.map(x => `<div class="item"><b>${esc(nm[x.uid] || "حساب")}</b><small dir="ltr">${esc(x.ip || "IP غير مسجّل")}</small><small>${esc(fdt(tms(x.at)))}</small></div>`).join("") || '<p class="muted">لسه مفيش سجل.</p>'}</div>
<div class="card noprint" style="margin-top:14px"><p class="sgt">تقدير الحمل (تقريبي)</p><div class="bar"><i style="width:${pc}%"></i></div><p class="muted small">القراءات المتوقعة آخر 24 ساعة: حوالي ${nf(est)} من 50,000 (${nf(pc)}%). رقم تقريبي جدًا مبني على عدد الفتحات والمحاولات، والرقم الحقيقي في Firebase ← Usage.</p></div>
<div class="card noprint" style="margin-top:14px"><p class="sgt">تقارير</p><button id="rt" class="btn s full" type="button">تقرير المدرسين</button><button id="ra" class="btn s full" type="button">تصدير الحسابات (CSV)</button><button id="rp" class="btn s full" type="button">طباعة النظرة العامة / حفظ PDF</button></div>`;
    const gp = $("#gp", body); if (gp) gp.onclick = () => { accTab = "pending"; go("acc"); };
    $("#rt", body).onclick = teacherReport;
    $("#ra", body).onclick = exportAccounts;
    $("#rp", body).onclick = () => window.print();
  }

  /* ---------- سجل الأخطاء ---------- */
  async function errorsView(){
    body.innerHTML = LOAD;
    let E = [];
    try { E = (await getDocs(query(collection(db, "errors"), orderBy("at", "desc"), limit(30)))).docs.map(x => ({id: x.id, ...x.data()})); } catch (e) { body.innerHTML = ERR; return; }
    const nm = {};
    await Promise.all([...new Set(E.map(x => x.uid))].map(async u => { try { const z = await getDoc(doc(db, "users", u)); if (z.exists()) nm[u] = z.data().name; } catch (e) {} }));
    body.innerHTML = `<div class="card"><p class="muted small">آخر ${E.length} خطأ حصل عند الطلاب والمدرسين. كل مستخدم بيتسجّل له خطأ واحد في الدقيقة بحد أقصى.</p>${E.length ? '<button id="ce" class="btn s full" type="button">مسح السجل</button>' : ""}</div><div class="card" style="margin-top:14px">${E.map(x => `<div class="item"><b dir="ltr">${esc(x.m)}</b><small>${esc(nm[x.uid] || "حساب")} · ${esc(x.page || "")} · ${esc(fdt(tms(x.at)))}</small><small dir="ltr">${esc(x.src || "")}</small><small class="muted" dir="ltr">${esc(String(x.ua || "").slice(0, 90))}</small></div>`).join("") || '<p class="muted center">مفيش أخطاء مسجّلة.</p>'}</div>`;
    const ce = $("#ce", body);
    if (ce) ce.onclick = async () => { if (await ask("مسح الأخطاء المعروضة", false, "مسح") === null) return; try { for (const x of E) await deleteDoc(doc(db, "errors", x.id)); await audit("مسح سجل الأخطاء", E.length + " خطأ"); } catch (e) { toast(friendly(e)); } errorsView(); };
  }

  async function teacherReport(){
    body.innerHTML = LOAD;
    let T = [];
    try { T = await get("users", where("role", "==", "teacher"), where("status", "==", "active")); } catch (e) { body.innerHTML = ERR; return; }
    const R = await Promise.all(T.map(async t => ({t,
      stu: await cntq("links", where("teacherUid", "==", t.id), where("status", "==", "active")),
      lec: await cntq("lectures", where("teacherUid", "==", t.id)),
      exm: await cntq("exams", where("teacherUid", "==", t.id)),
      hw: await cntq("homeworks", where("teacherUid", "==", t.id))})));
    R.sort((a, b) => (b.stu || 0) - (a.stu || 0));
    body.innerHTML = `<div class="card noprint">${back("bk")}<button id="pp" class="btn p full" type="button">طباعة / حفظ PDF</button><button id="cs" class="btn s full" type="button">تصدير CSV</button></div>
<div class="card rpt" style="margin-top:14px;overflow-x:auto">${brandHead("تقرير المدرسين", "تقرير المدرسين · " + fm(now()))}<table class="tbl"><tr><th>المدرس</th><th>المادة</th><th>طلاب</th><th>محاضرات</th><th>امتحانات</th><th>واجبات</th></tr>${R.map(r => `<tr><td>${esc(r.t.name)}</td><td>${esc(r.t.subject || "")}</td><td>${nf(r.stu)}</td><td>${nf(r.lec)}</td><td>${nf(r.exm)}</td><td>${nf(r.hw)}</td></tr>`).join("") || '<tr><td colspan="6" class="muted center">لسه مفيش مدرسين مفعّلين.</td></tr>'}</table></div>`;
    $("#bk", body).onclick = overview;
    $("#pp", body).onclick = () => window.print();
    $("#cs", body).onclick = () => downloadCsv("تقرير-المدرسين.csv", [["المدرس", "المادة", "طلاب", "محاضرات", "امتحانات", "واجبات"], ...R.map(r => [r.t.name, r.t.subject || "", r.stu ?? "", r.lec ?? "", r.exm ?? "", r.hw ?? ""])]);
  }

  async function exportAccounts(){
    toast("جاري التجهيز…");
    try {
      const L = await get("users"), RL = {student: "طالب", teacher: "مدرس"}, ST = {active: "مفعّل", pending: "قيد المراجعة", suspended: "مجمّد"};
      downloadCsv("الحسابات.csv", [["الاسم", "النوع", "الحالة", "المادة", "تاريخ التسجيل"], ...L.map(x => [x.name, RL[x.role] || x.role, x.banned ? "محظور" : ST[x.status] || x.status, x.subject || "", x.createdAt ? fm(tms(x.createdAt)) : ""])]);
    } catch (e) { toast(friendly(e)); }
  }

  /* ---------- الحسابات ---------- */
  function accounts(){
    let tab = accTab, rows = [], q = "", role = "";
    body.innerHTML = `<div class="card"><div class="tabs" id="tb"></div><input id="q" placeholder="بحث بالاسم أو الرقم"><select id="rl" class="plain"><option value="">طلاب ومدرسين</option><option value="student">طلاب بس</option><option value="teacher">مدرسين بس</option></select><div id="al"></div></div>`;
    const al = $("#al", body), tb = $("#tb", body);
    const drawTabs = () => {
      tb.innerHTML = TABS.map(([k,t]) => `<button type="button" data-t="${k}" class="${k===tab?"on":""}">${t}</button>`).join("");
      tb.querySelectorAll("button").forEach(b => b.onclick = () => { tab = accTab = b.dataset.t; drawTabs(); load(); });
    };
    const draw = () => {
      const k = q.trim().toLowerCase();
      const list = rows.filter(r => !role || r.role === role).filter(r => !k || [r.name, r.phone, r.parentPhone, r.email].some(x => String(x || "").toLowerCase().includes(k)));
      if (!list.length) { al.innerHTML = '<p class="muted center">مفيش حسابات هنا</p>'; return; }
      al.innerHTML = list.map(r => `<div class="item"><b>${esc(r.name)}</b><small>${roleLabel(r.role, r.gender)}${r.role==="teacher"?" · "+esc(r.subject):""}</small><small>الرقم: ${tel(r.phone)}</small>${r.parentPhone?`<small>ولي الأمر: ${tel(r.parentPhone)}</small>`:""}<small dir="ltr">${esc(r.email)}</small><div class="acts" style="flex-wrap:wrap">${({pending: [["ok","قبول"],["no","رفض"]], active: [["frz","تجميد"],["ban","حظر"]], frozen: [["ok","فك التجميد"],["ban","حظر"]], banned: [["ok","رفع الحظر"]]})[tab].map(([k,t]) => `<button class="btn ${k==="ok"?"p":"s"} sm" type="button" data-id="${r.id}" data-s="${k}">${t}</button>`).join("")}${r.role === "student" && tab !== "pending" ? `<button class="btn s sm" type="button" data-id="${r.id}" data-s="del">حذف نهائي</button>` : ""}${tab !== "pending" ? `<button class="btn p sm" type="button" data-dt="${r.id}">التفاصيل</button>` : ""}<button class="btn s sm" type="button" data-ed="${r.id}">تعديل</button><button class="btn s sm" type="button" data-lg="${r.id}">سجل الدخول</button></div></div>`).join("");
      al.querySelectorAll("[data-dt]").forEach(b => b.onclick = () => { const x = rows.find(y => y.id === b.dataset.dt); if (x.role === "teacher") teacher(x); else studentPage(x); });
      al.querySelectorAll("[data-ed]").forEach(b => b.onclick = () => editAcc(rows.find(x => x.id === b.dataset.ed)));
      al.querySelectorAll("[data-lg]").forEach(b => b.onclick = () => loginLog(rows.find(x => x.id === b.dataset.lg)));
      al.querySelectorAll("[data-id]").forEach(b => b.onclick = async () => {
        const r = rows.find(x => x.id === b.dataset.id), k = b.dataset.s;
        let note = "";
        if (k === "del") {
          if (await ask("حذف نهائي لـ " + r.name + " (" + (r.email || "") + "). مفيش رجوع", false, "حذف") === null) return;
        } else if (k !== "ok") {
          note = await ask(({no: "رفض ومسح بيانات ", frz: "تجميد ", ban: "حظر "})[k] + r.name, k !== "no", ({no: "رفض", ban: "حظر"})[k]);
          if (note === null) return;
        }
        b.disabled = true;
        try {
          if (k === "del") {
            /* بنوقفه الأول علشان مايكتبش حاجة أثناء المسح، ووثيقة المستخدم آخر حاجة علشان لو حصل خطأ تعيد المحاولة */
            await updateDoc(doc(db, "users", r.id), {status: "suspended"});
            for (const [c, f] of [["links","studentUid"],["attempts","studentUid"],["ips","studentUid"],["progress","studentUid"],["subs","studentUid"],["shares","studentUid"],["logins","uid"],["errors","uid"]]) {
              const d = (await getDocs(query(collection(db, c), where(f, "==", r.id)))).docs;
              for (let i = 0; i < d.length; i += 400) { const w = writeBatch(db); d.slice(i, i + 400).forEach(x => w.delete(x.ref)); await w.commit(); }
            }
            await deleteDoc(doc(db, "sessions", r.id));
            if (r.phone) await deleteDoc(doc(db, "phones", r.phone));
            await deleteDoc(doc(db, "private", r.id));
            await deleteDoc(doc(db, "users", r.id));
            toast("اتمسح. امسح إيميله من Authentication وملفاته من Cloudinary");
          } else if (k === "no") {
            if (r.phone) { try { await deleteDoc(doc(db, "phones", r.phone)); } catch (e) {} }
            await deleteDoc(doc(db, "private", r.id));
            await deleteDoc(doc(db, "users", r.id));
            toast("اترفض. امسح إيميله من Authentication في Firebase");
          } else {
            await updateDoc(doc(db, "users", r.id), k === "ok" ? {status: "active", banned: deleteField(), note: deleteField()} : {status: "suspended", banned: k === "ban", note});
            toast("تم");
          }
          await audit(({ok: "تفعيل حساب", no: "رفض طلب", frz: "تجميد حساب", ban: "حظر حساب", del: "حذف نهائي"})[k], r.name);
          load();
        } catch (e) { toast(friendly(e)); b.disabled = false; }
      });
    };
    async function load(){
      al.innerHTML = LOAD;
      try {
        const s = await getDocs(query(collection(db, "users"), where("status", "==", tab === "frozen" || tab === "banned" ? "suspended" : tab)));
        rows = await Promise.all(s.docs.map(async d => { const p = await getDoc(doc(db, "private", d.id)); return {id: d.id, ...d.data(), ...(p.exists() ? p.data() : {})}; }));
        if (tab === "frozen" || tab === "banned") rows = rows.filter(r => !!r.banned === (tab === "banned"));
        rows.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
        draw();
      } catch (e) { al.innerHTML = ERR; }
    }
    $("#rl", body).onchange = e => { role = e.target.value; draw(); };
    $("#q", body).oninput = e => { q = e.target.value; draw(); };
    drawTabs(); load();
  }


  /* ---------- سجل فتح المنصة لحساب (الـ IP والجهاز) ---------- */
  async function loginLog(r){
    if (!r) return;
    body.innerHTML = LOAD;
    let L = [];
    try { L = (await getDocs(query(collection(db, "logins"), where(documentId(), ">=", r.id + "_"), where(documentId(), "<=", r.id + "_\uf8ff"), orderBy(documentId(), "desc"), limit(40)))).docs.map(x => x.data()); }
    catch (e) { body.innerHTML = ERR; return; }
    const n = new Set(L.map(x => x.ip).filter(Boolean)).size;
    body.innerHTML = `<div class="card">${back("bk")}<h2 class="h" style="margin-top:10px">سجل دخول ${esc(r.name)}</h2><p class="muted small">آخر ${L.length} مرة فتح فيها المنصة · عدد الـ IP المختلفة: ${n}</p></div><div class="card" style="margin-top:14px">${L.map(x => `<div class="item"><small dir="ltr"><b>${esc(x.ip || "غير مسجّل")}</b></small><small>${esc(fdt(tms(x.at)))}</small><small class="muted" dir="ltr">${esc(String(x.ua || "").slice(0, 90))}</small></div>`).join("") || '<p class="muted center">لسه مفيش سجل.</p>'}</div>`;
    $("#bk", body).onclick = accounts;
  }

  /* ---------- تعديل بيانات حساب ---------- */
  function editAcc(r){
    if (!r) return;
    const st = r.role === "student", subs = SUBJECTS.includes(r.subject) || !r.subject ? SUBJECTS : [r.subject, ...SUBJECTS];
    body.innerHTML = `<div class="card">${back("bk")}<h2 class="h" style="margin-top:10px">تعديل ${st ? "طالب" : "مدرس"}</h2>
<label class="lb">الاسم</label><input id="en" class="plain" value="${esc(r.name)}">
<label class="lb">النوع</label><select id="eg" class="plain">${r.gender === "m" || r.gender === "f" ? "" : '<option value="">غير محدد</option>'}<option value="m"${r.gender === "m" ? " selected" : ""}>ذكر</option><option value="f"${r.gender === "f" ? " selected" : ""}>أنثى</option></select>
<label class="lb">الرقم</label><input id="ep" class="plain" inputmode="numeric" dir="ltr" value="${esc(r.phone || "")}">
${st ? `<label class="lb">رقم ولي الأمر</label><input id="ev" class="plain" inputmode="numeric" dir="ltr" value="${esc(r.parentPhone || "")}">` : `<label class="lb">المادة</label><select id="es" class="plain">${subs.map(x => `<option${x === r.subject ? " selected" : ""}>${esc(x)}</option>`).join("")}</select>`}
<label class="lb">الإيميل (للقراءة فقط)</label><input class="plain" dir="ltr" value="${esc(r.email || "")}" readonly>
<p class="muted small">الإيميل بيغيّره صاحب الحساب بنفسه من الإعدادات (برابط تحقق)، لأن الدخول بيعتمد عليه.</p>
<button id="sv" class="btn p full" type="button">حفظ</button><p id="em" class="err" role="alert"></p></div>`;
    $("#bk", body).onclick = accounts;
    $("#sv", body).onclick = async () => {
      const v = {name: $("#en", body).value.trim().replace(/\s+/g, " "), phone: digits($("#ep", body).value), gender: $("#eg", body).value};
      if (st) v.parent = digits($("#ev", body).value); else v.subject = $("#es", body).value;
      const m = $("#em", body), bad = checkAcc(r, v);
      if (bad) { m.textContent = bad; return; }
      if (!confirm("تحديث بيانات " + r.name + "؟")) return;
      const b = $("#sv", body); b.disabled = true; m.textContent = "";
      try { await saveAcc(r, v); await audit("تعديل بيانات حساب", r.name); toast("تم الحفظ"); accounts(); }
      catch (e) { m.textContent = e && e.ui ? e.message : "حصل خطأ: " + ((e && e.code) || "unknown") + ". اتأكد إن القواعد الجديدة منشورة."; b.disabled = false; }
    };
  }

  /* ---------- المدرسين ---------- */
  async function teachers(){
    body.innerHTML = LOAD;
    try {
      const ts = await get("users", where("role", "==", "teacher"), where("status", "==", "active"));
      body.innerHTML = `<div class="card"><h2 class="h">المدرسين (${ts.length})</h2>${ts.length ? ts.map(t => `<div class="item lrow"><div class="lt" data-t="${t.id}"><b>${esc(t.name)}</b><small>${esc(t.subject)}</small></div></div>`).join("") : '<p class="muted center">مفيش مدرسين مفعّلين</p>'}</div>`;
      body.querySelectorAll("[data-t]").forEach(b => b.onclick = () => teacher(ts.find(x => x.id === b.dataset.t)));
    } catch (e) { body.innerHTML = ERR; }
  }

  async function teacher(t, tab = "lec", data){
    if (!data) {
      body.innerHTML = LOAD;
      try {
        const w = where("teacherUid", "==", t.id);
        const [lects, exams, hws, links, atts, subs] = await Promise.all([get("lectures", w), get("exams", w), get("homeworks", w), get("links", w), get("attempts", w), get("subs", w)]);
        lects.sort((a, b) => a.order - b.order);
        data = {lects, exams, hws, links, atts, subs};
      } catch (e) { body.innerHTML = ERR; return; }
    }
    const {lects, exams, hws, links, atts, subs} = data;
    const names = {}; links.forEach(l => { names[l.studentUid] = l.studentName; });
    const view = {
      lec: () => lects.length ? lects.map(l => `<div class="item"><b>${esc(l.title)}</b>${l.hidden ? " <small class='muted'>مخفية</small>" : ""}${l.parts.length ? l.parts.map(p => `<small>${TN[p.type]} · ${esc(p.title)}</small>`).join("") : "<small>مفيش أجزاء</small>"}</div>`).join("") : '<p class="muted center">مفيش محاضرات</p>',
      exm: () => exams.length ? exams.map(e => { const a = atts.filter(x => x.examId === e.id); return `<div class="item lrow"><div class="lt"><b>${esc(e.title)}</b><small>${e.published ? "منشور" : "مسودة"} · ${e.qCount ?? (e.questions || []).length} سؤال · ينتهي ${fm(e.end)}</small><small>دخل ${a.length} · سلّم ${a.filter(x => finished(x, e)).length}</small></div><button class="btn s sm" type="button" data-e="${e.id}">الدرجات</button></div>`; }).join("") : '<p class="muted center">مفيش امتحانات</p>',
      hw: () => hws.length ? hws.map(h => { const s = subs.filter(x => x.partId === h.id); return `<div class="item lrow"><div class="lt"><b>${esc(h.title)}</b><small>تسليمات ${s.length}</small></div><button class="btn s sm" type="button" data-h="${h.id}">التسليمات</button></div>`; }).join("") : '<p class="muted center">مفيش واجبات</p>',
      stu: () => links.length ? links.map(l => `<div class="item"><b>${esc(l.studentName)}</b><small>${l.status === "suspended" ? "موقوف" : "نشط"}</small></div>`).join("") : '<p class="muted center">مفيش طلاب</p>'
    };
    body.innerHTML = `<div class="card">${back("bk", "رجوع للمدرسين")}<h2 class="h" style="margin-top:10px">${esc(t.name)} · ${esc(t.subject)}</h2><div class="tabs" id="st">${SUB.map(([k,x]) => `<button type="button" data-k="${k}" class="${k===tab?"on":""}">${x}</button>`).join("")}</div>${view[tab]()}</div>`;
    $("#bk", body).onclick = teachers;
    body.querySelectorAll("#st button").forEach(b => b.onclick = () => teacher(t, b.dataset.k, data));
    body.querySelectorAll("[data-e]").forEach(b => b.onclick = () => examGrades(t, exams.find(x => x.id === b.dataset.e), atts.filter(x => x.examId === b.dataset.e), names, () => teacher(t, "exm", data), data));
    body.querySelectorAll("[data-h]").forEach(b => b.onclick = () => hwGrades(hws.find(x => x.id === b.dataset.h), subs.filter(x => x.partId === b.dataset.h), names, () => teacher(t, "hw", data)));
  }

  async function examGrades(t, ex, atts, names, bk, data){
    body.innerHTML = LOAD;
    let key, qs; const ips = {};
    try {
      const k = await getDoc(doc(db, "exams", ex.id, "key", "main")); key = k.exists() ? k.data().answers : {};
      qs = ex.questions || (await getDoc(doc(db, "exams", ex.id, "paper", "main"))).data().questions;
      (await getDocs(query(collection(db, "ips"), where("examId", "==", ex.id)))).docs.forEach(x => { ips[x.data().studentUid] = x.data(); });
    } catch (e) { body.innerHTML = ERR; return; }
    const total = qs.reduce((s, q) => s + q.points, 0), fin = a => finished(a, ex), nm = u => names[u] || "طالب";
    const gr = (a, q) => (a.grades || {})[q.id] ?? (q.type === "essay" ? null : ((a.answers || {})[q.id] === key[q.id] ? q.points : 0));
    const score = a => qs.reduce((s, q) => s + (gr(a, q) || 0), 0);
    const pend = a => qs.some(q => q.type === "essay" && (a.grades || {})[q.id] == null);
    const rows = [...atts].sort((a, b) => score(b) - score(a));
    const ipOf = a => (ips[a.studentUid] && ips[a.studentUid].ip) || a.ip || "";
    const grp = {}; atts.forEach(a => { const p = ipOf(a); if (p) (grp[p] = grp[p] || []).push(a); });
    const mates = a => { const p = ipOf(a); return p && grp[p].length > 1 ? grp[p].filter(b => b.studentUid !== a.studentUid) : []; };
    const obj = qs.filter(q => q.type !== "essay" && key[q.id] != null);
    const sim = (a, b) => {
      let both = 0, same = 0, wrong = 0;
      obj.forEach(q => { const x = (a.answers || {})[q.id], y = (b.answers || {})[q.id]; if (x == null || y == null) return; both++; if (x === y) { same++; if (x !== key[q.id]) wrong++; } });
      return {both, same, wrong, pct: both ? Math.round(same / both * 100) : 0};
    };
    const simTxt = (a, b) => { const r = sim(a, b); return r.both ? `تطابق ${r.pct}% (${r.same} من ${r.both}) · غلط متطابق ${r.wrong}` : "لا يوجد أسئلة مشتركة"; };
    const pairs = [];
    Object.values(grp).forEach(g => { for (let i = 0; i < g.length; i++) for (let j = i + 1; j < g.length; j++) pairs.push({a: g[i], b: g[j], r: sim(g[i], g[j])}); });
    pairs.sort((x, y) => y.r.wrong - x.r.wrong || y.r.pct - x.r.pct);
    const ansTxt = (q, v) => v == null || v === "" ? "—" : q.type === "mcq" ? esc((q.options || [])[v]) : q.type === "tf" ? (v ? "صح" : "خطأ") : esc(String(v).slice(0, 80));
    const times = a => `دخل: ${esc(fdt(tms(a.startedAt)))} · خلّص: ${fin(a) ? esc(fdt(endAt(a, ex))) + (a.submitted ? "" : " (انتهى وقته)") : "لسه بيحل"}`;

    function render(){
      body.innerHTML = `<div class="card">${back("bk")}<h2 class="h" style="margin-top:10px">${esc(ex.title)}</h2><p class="muted small">${esc(t.name)} · الدرجة الكلية ${total}</p></div>
${pairs.length ? `<div class="card" style="margin-top:14px"><h2 class="h">نفس الـ IP (${pairs.length})</h2><p class="muted small">إشارة مش دليل: ممكن أخوات أو نفس الشبكة. الغلط المتطابق هو الأقوى.</p>${pairs.map(p => `<div class="item"><b>${esc(nm(p.a.studentUid))} و ${esc(nm(p.b.studentUid))}</b><small dir="ltr">${esc(ipOf(p.a))}</small><small class="${p.r.wrong >= 3 ? "badm" : ""}">${simTxt(p.a, p.b)}</small></div>`).join("")}</div>` : ""}
<div class="card" style="margin-top:14px;overflow-x:auto"><table class="tbl"><tr><th>#</th><th>الاسم</th><th>الدرجة</th><th>دخل</th><th>خلّص</th><th>IP</th><th>الحالة</th><th></th></tr>${rows.map((a, i) => `<tr><td>${i + 1}</td><td>${esc(nm(a.studentUid))}</td><td>${score(a)} / ${total}</td><td>${esc(fdt(tms(a.startedAt)))}</td><td>${fin(a) ? esc(fdt(endAt(a, ex))) : "—"}</td><td dir="ltr">${esc(ipOf(a) || "غير مسجّل")}${mates(a).length ? " ⚠" + mates(a).length : ""}</td><td>${a.submitted ? "سلّم" : fin(a) ? "انتهى وقته" : "لسه"}${pend(a) ? " · مقالي مستني" : ""}${a.released ? " · ظاهرة" : ""}</td><td><button class="btn s sm" type="button" data-u="${a.studentUid}">ملف</button></td></tr>`).join("") || '<tr><td colspan="8" class="muted center">لسه ما حدش دخل.</td></tr>'}</table></div>`;
      $("#bk", body).onclick = bk;
      body.querySelectorAll("[data-u]").forEach(b => b.onclick = () => stuFile(atts.find(a => a.studentUid === b.dataset.u)));
    }

    async function stuFile(a){
      body.innerHTML = LOAD;
      const uid = a.studentUid;
      const one = async (c, id) => { try { const z = await getDoc(doc(db, c, id)); return z.exists() ? z.data() : {}; } catch (e) { return {}; } };
      const [us, pr, ss] = await Promise.all([one("users", uid), one("private", uid), one("sessions", uid)]);
      const ip = ips[uid] || {}, log = ip.log || [], ms = mates(a);
      const others = ((data && data.atts) || []).filter(x => x.studentUid === uid && x.examId !== ex.id).map(x => { const e2 = ((data && data.exams) || []).find(z => z.id === x.examId); return {x, e2}; });
      const xl = (arr, w) => Array.isArray(arr) && arr.length ? `<p class="small"><b>${w} (${arr.length}):</b> ${arr.map(z => `${esc(fdt(Number(z && z.t) || 0))} (${Number(z && z.d) || 0}ث${z && z.p ? " · رفع صورة" : ""})`).join("، ")}</p>` : `<p class="muted small">${w}: لا يوجد</p>`;
      body.innerHTML = `<div class="card">${back("bk2", "رجوع للدرجات")}<h2 class="h" style="margin-top:10px">${esc(us.name || nm(uid))}</h2>
<p class="small muted">${us.createdAt ? "سجّل: " + esc(fdt(tms(us.createdAt))) + " · " : ""}${ss.at ? "آخر ظهور: " + esc(fdt(tms(ss.at))) : ""}</p>
<p class="small">${pr.phone ? "رقمه: " + tel(pr.phone) : ""} ${pr.parentPhone ? " · ولي الأمر: " + tel(pr.parentPhone) : ""}</p>${pr.email ? `<p class="small" dir="ltr">${esc(pr.email)}</p>` : ""}</div>
<div class="card" style="margin-top:14px"><h2 class="h">الامتحان ده</h2><p><b>${score(a)} / ${total}</b>${pend(a) ? " · مقالي مستني" : ""}</p><p class="small">${times(a)}</p>
<p class="small" dir="ltr">IP: ${esc(ipOf(a) || "غير مسجّل")}</p>${ip.ua ? `<p class="small muted" dir="ltr">${esc(ip.ua)}</p>` : ""}
${log.length ? `<p class="small"><b>دخول تاني للامتحان (${log.length}):</b></p>${log.map(z => `<p class="small muted" dir="ltr">${esc(fdt(z.t))} · ${esc(z.ip || "غير مسجّل")}${z.ip && z.ip !== ipOf(a) ? " ⚠ مختلف" : ""}</p>`).join("")}` : ""}
${xl(a.exits, "خروج من الصفحة")}${xl(a.blurs, "فقدان التركيز")}</div>
${ms.length ? `<div class="card" style="margin-top:14px"><h2 class="h">نفس الـ IP</h2>${ms.map(b => `<div class="item"><b>${esc(nm(b.studentUid))}</b><small class="${sim(a, b).wrong >= 3 ? "badm" : ""}">${simTxt(a, b)}</small></div>`).join("")}</div>` : ""}
<div class="card" style="margin-top:14px;overflow-x:auto"><h2 class="h">الإجابات</h2><table class="tbl"><tr><th>#</th><th>السؤال</th><th>إجابته</th><th>الصح</th></tr>${qs.map((q, i) => { const v = (a.answers || {})[q.id], g = gr(a, q); return `<tr><td>${i + 1}</td><td>${esc((q.text || "صورة").slice(0, 40))}</td><td>${ansTxt(q, v)}</td><td>${q.type === "essay" ? (g == null ? "لم يُصحح" : g + " / " + q.points) : `${ansTxt(q, key[q.id])} ${g >= q.points ? "✓" : "✗"}`}</td></tr>`; }).join("")}</table></div>
${others.length ? `<div class="card" style="margin-top:14px"><h2 class="h">امتحانات تانية عند نفس المدرس</h2>${others.map(({x, e2}) => `<div class="item"><b>${esc(e2 ? e2.title : "امتحان")}</b><small>${e2 ? (x.submitted ? "سلّم" : finished(x, e2) ? "انتهى وقته" : "لسه") + " · " : ""}دخل: ${esc(fdt(tms(x.startedAt)))} · خروج ${(x.exits || []).length} · تركيز ${(x.blurs || []).length}</small></div>`).join("")}</div>` : ""}`;
      $("#bk2", body).onclick = render;
    }
    render();
  }

  /* ---------- صيانة: ترحيلات بتتعمل مرة واحدة بعد نشر القواعد الجديدة ---------- */
  function maintenance(){
    mntCard();
    body.innerHTML = `<div class="card"><h2 class="h">صيانة</h2><p class="muted small">اعمل الترحيلات دي مرة واحدة بعد ما تنشر القواعد الجديدة. أمان تكرارها.</p><button id="m1" class="btn s full" type="button">ترحيل أسئلة الامتحانات القديمة</button><button id="m2" class="btn s full" type="button">ترحيل الـ IP القديم من المحاولات</button><button id="m3" class="btn s full" type="button">نقل نماذج الواجبات وروابط التحليل لمكان آمن</button><p id="mo" class="muted small" role="status"></p></div>`;
    const out = m => { $("#mo", body).textContent = m; };
    const run = async (b, fn) => { b.disabled = true; try { await fn(); } catch (e) { out("حصل خطأ: " + ((e && e.code) || "unknown") + ". اتأكد إن القواعد الجديدة منشورة."); } b.disabled = false; };
    $("#m1", body).onclick = e => run(e.currentTarget, async () => {
      out("جاري البحث…");
      const old = (await get("exams")).filter(x => Array.isArray(x.questions));
      if (!old.length) return out("مفيش امتحانات قديمة. كله اتنقل.");
      if (!confirm("هنقل أسئلة " + old.length + " امتحان لمستند فرعي. نكمل؟")) return out("");
      let n = 0;
      for (const x of old) {
        await setDoc(doc(db, "exams", x.id, "paper", "main"), {questions: x.questions});
        await updateDoc(doc(db, "exams", x.id), {qCount: x.questions.length, pts: x.questions.reduce((s, q) => s + (+q.points || 0), 0), essayIds: x.questions.filter(q => q.type === "essay").map(q => q.id), questions: deleteField()});
        n++; out("اتنقل " + n + " من " + old.length + "…");
      }
      out("خلص: اتنقل " + n + " امتحان.");
    });
    $("#m2", body).onclick = e => run(e.currentTarget, async () => {
      out("جاري البحث…");
      const old = await get("attempts", where("ip", "!=", ""));
      if (!old.length) return out("مفيش IP قديم في المحاولات.");
      if (!confirm("هننقل الـ IP من " + old.length + " محاولة لمكان الأدمن بس ونمسحه من المحاولة. نكمل؟")) return out("");
      let n = 0;
      for (const a of old) {
        const r = doc(db, "ips", a.id);
        if (!(await getDoc(r)).exists()) await setDoc(r, {examId: a.examId, studentUid: a.studentUid, teacherUid: a.teacherUid, ip: String(a.ip).slice(0, 64), ua: "", at: a.startedAt || new Date()});
        await updateDoc(doc(db, "attempts", a.id), {ip: deleteField()});
        n++; if (n % 5 === 0) out("اتنقل " + n + " من " + old.length + "…");
      }
      out("خلص: اتنقل " + n + " محاولة.");
    });
    $("#m3", body).onclick = e => run(e.currentTarget, async () => {
      out("جاري البحث…");
      const hs = (await get("homeworks")).filter(x => x.modelUrl), es = (await get("exams")).filter(x => x.materials !== undefined);
      if (!hs.length && !es.length) return out("مفيش حاجة تتنقل. كله في مكانه الآمن.");
      if (!confirm("هننقل نموذج إجابة " + hs.length + " واجب وروابط تحليل " + es.length + " امتحان لمكان الطالب مايقراش منه قبل وقته. نكمل؟")) return out("");
      let n = 0;
      for (const h of hs) {
        const r = doc(db, "homeworks", h.id, "model", "main");
        if (!(await getDoc(r)).exists()) await setDoc(r, {url: String(h.modelUrl)});
        await updateDoc(doc(db, "homeworks", h.id), {modelUrl: deleteField()});
        n++; out("اتنقل " + n + " من " + (hs.length + es.length) + "…");
      }
      for (const x of es) {
        const r = doc(db, "exams", x.id, "analysis", "main");
        if (!(await getDoc(r)).exists()) await setDoc(r, {materials: Array.isArray(x.materials) ? x.materials : []});
        await updateDoc(doc(db, "exams", x.id), {materials: deleteField()});
        n++; out("اتنقل " + n + " من " + (hs.length + es.length) + "…");
      }
      out("خلص: اتنقل " + n + ".");
    });
  }

  function hwGrades(h, subs, names, bk){
    body.innerHTML = `<div class="card">${back("bk")}<h2 class="h" style="margin-top:10px">${esc(h.title)}</h2><p class="muted small">التسليمات: ${subs.length}</p></div><div class="card" style="margin-top:14px;overflow-x:auto"><table class="tbl"><tr><th>الاسم</th><th>وقت التسليم</th></tr>${subs.map(s => `<tr><td>${esc(names[s.studentUid] || "طالب")}</td><td>${s.createdAt && s.createdAt.toMillis ? fm(s.createdAt.toMillis()) : "—"}</td></tr>`).join("") || '<tr><td colspan="2" class="muted center">لسه ما حدش سلّم.</td></tr>'}</table></div>`;
    $("#bk", body).onclick = bk;
  }

  go(sec);
}
