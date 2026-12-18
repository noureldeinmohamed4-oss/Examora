import {auth, db, ADMIN_EMAIL} from "./firebase.js";
import {createUserWithEmailAndPassword, signInWithEmailAndPassword, sendPasswordResetEmail} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {doc, getDoc, writeBatch, serverTimestamp} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import {$, state, ic, friendly, POLICY_V} from "./ui.js";

const SUBJECTS = ["اللغة العربية","اللغة الإنجليزية","اللغة الفرنسية","الرياضيات","الفيزياء","الكيمياء","الأحياء","العلوم","التاريخ","الجغرافيا","الفلسفة والمنطق","علم النفس والاجتماع","الحاسب الآلي","مادة أخرى"];
const digits = s => String(s || "").replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/\D/g, "");
const phoneOk = p => /^01[0125]\d{8}$/.test(p);
const nameOk = n => n.trim().split(/\s+/).filter(w => w.length > 1).length >= 3;
const emailOk = e => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);
const ERR = {"auth/invalid-credential":"بيانات الدخول غير صحيحة","auth/user-not-found":"بيانات الدخول غير صحيحة","auth/wrong-password":"بيانات الدخول غير صحيحة","auth/email-already-in-use":"الإيميل مسجّل بالفعل","auth/network-request-failed":"مفيش إنترنت","auth/too-many-requests":"محاولات كتير، استنى شوية","auth/invalid-email":"الإيميل غير صحيح","auth/weak-password":"كلمة السر ضعيفة"};
const errMsg = e => ERR[e && e.code] || friendly(e) + (e && e.code ? " (" + e.code + ")" : "");
const fld = (id, ph, icon, type = "text", x = "", eye = false) => `<div class="fld"><span class="ic">${ic(icon)}</span><input id="${id}" type="${type}" placeholder="${ph}" aria-label="${ph}" ${x}>${eye ? `<button class="eye" type="button" aria-label="إظهار كلمة السر">${ic("eye")}</button>` : ""}</div>`;
const PW = fld("pw","كلمة السر","lock","password",'autocomplete="new-password"',true) + fld("pw2","تأكيد كلمة السر","lock","password",'autocomplete="new-password"',true);
const CONS = `<label class="cons"><input type="checkbox" id="agree"><span>قرأت وفاهم <button type="button" class="lnk" id="pl">سياسة الخصوصية والإرشادات</button> وموافق عليها</span></label>`;
const GEN = `<label class="lb">النوع</label><input type="hidden" id="gender"><div class="roles">${[["m", "ذكر"], ["f", "أنثى"]].map(([k, t]) => `<button type="button" data-g="${k}"><span>${t}</span></button>`).join("")}</div>`;
const fields = r => fld("name","الاسم ثلاثي","user","text",'autocomplete="name"') + GEN + fld("phone", r==="student" ? "رقم الطالب" : "رقم الهاتف", "phone", "tel", 'inputmode="numeric" autocomplete="tel"') + (r==="student" ? fld("parent","رقم ولي الأمر","users","tel",'inputmode="numeric"') : "") + fld("email","الإيميل","mail","email",'autocomplete="email"') + PW + (r==="student" ? "" : `<div class="fld"><span class="ic">${ic("book")}</span><select id="subject" aria-label="المادة"><option value="">المادة</option>${SUBJECTS.map(s => `<option>${s}</option>`).join("")}</select></div>`) + CONS;

export function renderAuth(el, onDone){
  let mode = "login", role = "student";
  const keep = {};
  const v = id => { const x = $("#" + id, el); return x ? x.value : ""; };
  const draw = () => {
    const lg = mode === "login";
    el.innerHTML = `<div class="card auth"><svg class="lg" viewBox="0 0 64 64" role="img" aria-label="Examora"><use href="#lg"/></svg><div class="name">Examora</div><h1>${lg ? "مرحباً بعودتك" : "إنشاء حساب جديد"}</h1><p class="sub">${lg ? "سجّل الدخول لمتابعة رحلتك التعليمية" : "اختار نوع حسابك وكمّل بياناتك"}</p><form id="f" novalidate>${lg ? fld("id","الإيميل أو رقم الهاتف","user","text",'autocomplete="username"') + fld("pw","كلمة السر","lock","password",'autocomplete="current-password"',true) + '<button type="button" class="lnk fp" id="fp">نسيت كلمة السر؟</button>' : `<div class="roles">${[["student","طالب","cap"],["teacher","مدرس","board"]].map(([k,t,i]) => `<button type="button" data-r="${k}" class="${k===role?"on":""}">${ic(i,24)}<span>${t}</span></button>`).join("")}</div>${fields(role)}`}<p id="msg" class="err" role="alert"></p><button class="btn p full" id="go" type="submit">${ic(lg?"login":"check")}<span>${lg ? "سجّل دخول" : "إنشاء الحساب"}</span></button></form><p class="alt">${lg ? "لا أملك حساب؟" : "لدي حساب؟"} <button type="button" class="lnk" id="sw">${lg ? "إنشاء حساب جديد" : "تسجيل الدخول"}</button></p><p class="alt"><button type="button" class="lnk" id="pl2">سياسة الخصوصية والإرشادات</button></p></div>`;
    Object.entries(keep).forEach(([i, x]) => { const n = $("#" + i, el); if (n) n.value = x; });
    el.querySelectorAll(".eye").forEach(b => b.onclick = () => { const i = b.parentNode.querySelector("input"), s = i.type === "password"; i.type = s ? "text" : "password"; b.innerHTML = ic(s ? "eyeoff" : "eye"); });
    el.querySelectorAll("[data-r]").forEach(b => b.onclick = () => { ["name","phone","email","gender"].forEach(i => { if ($("#" + i, el)) keep[i] = v(i); }); role = b.dataset.r; draw(); });
    const fp = $("#fp", el); if (fp) fp.onclick = async () => { const msg = $("#msg", el); msg.style.color = ""; msg.textContent = ""; const id = v("id").trim(); if (!id) { msg.textContent = "اكتب الإيميل أو رقمك الأول"; return; } try { let email = id; if (!id.includes("@")) { const p = digits(id); const s = phoneOk(p) ? await getDoc(doc(db, "phones", p)) : null; email = s && s.exists() ? s.data().email : ""; } if (email) await sendPasswordResetEmail(auth, email); msg.style.color = "var(--accent)"; msg.textContent = "لو الحساب موجود، هيوصلك رابط على الإيميل."; } catch (x) { msg.textContent = errMsg(x); } };
    $("#sw", el).onclick = () => { mode = lg ? "register" : "login"; draw(); };
    const sg = () => { const x = $("#gender", el); el.querySelectorAll("[data-g]").forEach(b => b.classList.toggle("on", !!x && b.dataset.g === x.value)); };
    el.querySelectorAll("[data-g]").forEach(b => b.onclick = () => { $("#gender", el).value = b.dataset.g; sg(); });
    sg();
    const op = () => import("./policy.js").then(m => m.openPolicy());
    ["pl", "pl2"].forEach(i => { const b = $("#" + i, el); if (b) b.onclick = op; });
    $("#f", el).onsubmit = async e => {
      e.preventDefault();
      const go = $("#go", el), msg = $("#msg", el);
      msg.style.color = ""; msg.textContent = ""; go.disabled = true;
      try { const m = lg ? await login(v) : await register(role, v); if (m) msg.textContent = m; else onDone(); }
      catch (x) { msg.textContent = errMsg(x); }
      go.disabled = false;
    };
  };
  draw();
}

async function login(v){
  const id = v("id").trim(), pw = v("pw");
  if (!id || !pw) return "اكتب الإيميل أو الرقم وكلمة السر";
  let email;
  if (id.toLowerCase() === "admin") email = ADMIN_EMAIL;
  else if (id.includes("@")) email = id;
  else {
    const p = digits(id);
    if (!phoneOk(p)) return "الرقم غير صحيح";
    const s = await getDoc(doc(db, "phones", p));
    if (!s.exists()) return "بيانات الدخول غير صحيحة";
    email = s.data().email;
  }
  await signInWithEmailAndPassword(auth, email, pw);
  return "";
}

async function register(role, v){
  const st = role === "student";
  const name = v("name").trim(), phone = digits(v("phone")), parent = digits(v("parent"));
  const email = v("email").trim().toLowerCase(), pw = v("pw"), pw2 = v("pw2");
  const subject = v("subject");
  if (!nameOk(name)) return "اكتب الاسم ثلاثي (الأول والثاني والثالث)";
  const gender = v("gender"); if (gender !== "m" && gender !== "f") return "اختار ذكر أو أنثى";
  if (!phoneOk(phone)) return "الرقم غير صحيح (11 رقم يبدأ بـ 01)";
  if (st) {
    if (!phoneOk(parent)) return "رقم ولي الأمر غير صحيح";
    if (parent === phone) return "رقم ولي الأمر لازم يكون غير رقم الطالب";
  } else if (!subject) return "اختار المادة";
  if (!emailOk(email)) return "الإيميل غير صحيح";
  if (pw.length < 8) return "كلمة السر 8 حروف على الأقل";
  if (pw !== pw2) return "تأكيد كلمة السر غير مطابق";
  const ag = $("#agree"); if (!ag || !ag.checked) return "لازم توافق على سياسة الخصوصية والإرشادات قبل ما تكمّل";
  if ((await getDoc(doc(db, "phones", phone))).exists()) return "الرقم مسجّل بالفعل";
  state.busy = true;
  let cred;
  try {
    cred = await createUserWithEmailAndPassword(auth, email, pw);
    const uid = cred.user.uid, b = writeBatch(db);
    b.set(doc(db, "users", uid), {name, role, status: "pending", createdAt: serverTimestamp(), gender, consent: {v: POLICY_V, at: serverTimestamp()}, ...(st ? {teachers: []} : {subject})});
    b.set(doc(db, "private", uid), {phone, email, ...(st ? {parentPhone: parent} : {})});
    b.set(doc(db, "phones", phone), {uid, email});
    await b.commit();
  } catch (x) {
    if (cred) await cred.user.delete().catch(() => {});
    state.busy = false;
    throw x;
  }
  state.busy = false;
  return "";
}
