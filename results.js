import {db} from "./firebase.js";
import {collection, query, where, getDocs, doc, getDoc, setDoc, updateDoc, deleteField, writeBatch} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import {$, esc, toast, ic, SK, friendly, showErr} from "./ui.js";
import {urlImgs} from "./media.js";
import {finished, endAt, fdt} from "./time.js";
import {downloadCsv, examHeader} from "./report.js";

/* الكسر (الدرجة / الكلية) بيتكتب شمال ليمين، وإلا الاتجاه العربي بيقلب الرقمين ويبان 6 / 2 بدل 2 / 6 */
const fr = (x, y) => `<bdi dir="ltr">${x} / ${y}</bdi>`;
const ms = t => t && t.toMillis ? t.toMillis() : 0;
const mm = s => Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0");
const ft = t => new Date(t).toLocaleTimeString("ar-EG", {hour: "2-digit", minute: "2-digit"});
const dday = t => new Date(t).toLocaleDateString("ar-EG", {weekday: "long", day: "numeric", month: "long", year: "numeric"});
const dtm = t => new Date(t).toLocaleTimeString("ar-EG", {hour: "2-digit", minute: "2-digit"});

export async function examResults(el, uid, exam, back, openId){
  el.innerHTML = SK;
  let key = {}, names = {}, atts = [], legacyMat = false, links = [], roster = null;
  const meta = {teacher: "", group: "", lecture: "", item: ""};
  try {
    const raw = (await getDoc(doc(db, "exams", exam.id))).data();
    legacyMat = raw.materials !== undefined;
    exam = {...exam, ...raw};
    try { const an = await getDoc(doc(db, "exams", exam.id, "analysis", "main")); if (an.exists()) exam.materials = an.data().materials || []; } catch (e) {}
    if (!exam.questions) exam.questions = (await getDoc(doc(db, "exams", exam.id, "paper", "main"))).data().questions;
    key = (await getDoc(doc(db, "exams", exam.id, "key", "main"))).data().answers;
    links = (await getDocs(query(collection(db, "links"), where("teacherUid", "==", uid)))).docs.map(x => x.data());
    links.forEach(x => { names[x.studentUid] = x.studentName; });
    atts = (await getDocs(query(collection(db, "attempts"), where("teacherUid", "==", uid), where("examId", "==", exam.id)))).docs.map(x => ({id: x.id, ...x.data()}));
    /* سجل الخروج والتركيز الطالب هو اللي بيكتبه، فمانقبلش منه غير أرقام عشان مايتحقنش كود في صفحة المدرس */
    const num = v => Number.isFinite(v) ? v : 0, clean = l => Array.isArray(l) ? l.map(x => ({t: num(x && x.t), d: num(x && x.d), p: !!(x && x.p)})) : [];
    atts.forEach(a => { a.exits = clean(a.exits); a.blurs = clean(a.blurs); });
  } catch (e) { showErr(el, e, () => examResults(el, uid, exam, back, openId)); return; }
  /* بيانات ترويسة الطباعة: المدرس والمجموعة والمحاضرة، ومين المفروض يمتحن (طلاب المجموعة دي بس مش كل طلاب المدرس) */
  try {
    const [tu, lc] = await Promise.all([getDoc(doc(db, "users", uid)), getDoc(doc(db, "lectures", exam.lectureId))]);
    if (tu.exists()) meta.teacher = tu.data().name || "";
    if (lc.exists()) {
      const L = lc.data(), pt = (L.parts || []).find(p => p.id === (exam.partId || exam.id));
      meta.lecture = L.title || ""; meta.item = pt ? pt.title || "" : "";
      const gn = x => !x ? "" : x.grade === "غير محدد" ? (x.label || "") : (x.grade || "") + (x.label ? " · " + x.label : "");
      if (L.groupId === "__shared") {
        const S = await getDocs(query(collection(db, "shares"), where("teacherUid", "==", uid), where("lectureId", "==", exam.lectureId)));
        roster = new Set(S.docs.map(z => z.data().studentUid));
        let from = ""; if (L.shareFrom) { try { const g0 = await getDoc(doc(db, "groups", L.shareFrom)); if (g0.exists()) from = gn(g0.data()); } catch (e) {} }
        meta.group = "طلاب مختارين" + (from ? " (من " + from + ")" : "");
      } else {
        const g = await getDoc(doc(db, "groups", L.groupId)); if (g.exists()) meta.group = gn(g.data());
        roster = new Set(links.filter(x => x.groupId === L.groupId && x.status !== "suspended").map(x => x.studentUid));
      }
    }
  } catch (e) {}
  const qs = exam.questions, total = qs.reduce((s, q) => s + q.points, 0);
  const fin = a => finished(a, exam);
  const auto = (a, q) => (a.answers || {})[q.id] === key[q.id] ? q.points : 0;
  const gr = (a, q) => (a.grades || {})[q.id] ?? (q.type === "essay" ? null : auto(a, q));
  const score = a => qs.reduce((s, q) => s + (gr(a, q) || 0), 0);
  const pending = a => qs.some(q => q.type === "essay" && (a.grades || {})[q.id] == null);
  const secs = a => Math.max(0, (endAt(a, exam) - ms(a.startedAt)) / 1000);
  const outT = a => fdt(endAt(a, exam)) + (a.submitted ? "" : " (انتهى وقته)");
  const xs = a => (a.exits || []).filter(x => !(x.p && x.d <= 90)), xt = a => xs(a).reduce((s, x) => s + x.d, 0);
  const lvl = a => !xs(a).length ? "g" : xs(a).length <= 2 && xt(a) < 60 ? "y" : "r";
  const bl = a => (a.blurs || []).filter(x => !(x.p && x.d <= 90)), bt = a => bl(a).reduce((s, x) => s + x.d, 0);
  const pct = s => total ? Math.round(s / total * 100) : 0;
  const run = async fn => { try { await fn(); } catch (e) { toast(friendly(e)); } };
  const upExam = async p => { await updateDoc(doc(db, "exams", exam.id), p); Object.assign(exam, p); };
  /* روابط التحليل في مستند لوحدها، عشان الطالب مايقراهاش قبل ما نتيجته تظهر */
  const saveMat = async m => {
    await setDoc(doc(db, "exams", exam.id, "analysis", "main"), {materials: m});
    if (legacyMat) { try { await updateDoc(doc(db, "exams", exam.id), {materials: deleteField()}); legacyMat = false; } catch (e) {} }
    exam.materials = m;
  };

  const data = () => {
    const f = atts.filter(fin).sort((a, b) => score(b) - score(a) || secs(a) - secs(b)), inprog = atts.filter(a => !fin(a)), seen = new Set(atts.map(a => a.studentUid));
    return {f, inprog, absent: roster ? [...roster].filter(u => !seen.has(u)).map(u => names[u] || "طالب").sort((a, b) => String(a).localeCompare(String(b), "ar")) : []};
  };
  const per = a => { const o = {}; qs.forEach(q => { o[q.id] = gr(a, q) || 0; }); return o; };
  const keyOut = () => { const o = {}; qs.forEach(q => { if (q.type !== "essay" && key[q.id] != null) o[q.id] = key[q.id]; }); return o; };
  const release = async () => {
    const f = atts.filter(fin);
    for (let i = 0; i < f.length; i += 400) {
      const b = writeBatch(db);
      f.slice(i, i + 400).forEach(a => b.update(doc(db, "attempts", a.id), {result: {score: score(a), total, per: per(a), ...(exam.showKey ? {key: keyOut()} : {})}, released: true}));
      await b.commit();
    }
    f.forEach(a => { a.released = true; });
  };
  /* صفوف الترويسة المطبوعة (اللي مالهاش قيمة بتتشال) */
  const examInfo = () => {
    const a = exam.start, b = exam.end, same = a && b && new Date(a).toDateString() === new Date(b).toDateString();
    return [
      ["المدرس", meta.teacher], ["المجموعة", meta.group], ["المحاضرة", meta.lecture],
      ["الامتحان", exam.title + (meta.item && meta.item !== exam.title ? " (" + meta.item + ")" : "")],
      ["التاريخ", a ? dday(a) + (!same && b ? " إلى " + dday(b) : "") : ""],
      ["الوقت", a && b ? (same ? "من " + dtm(a) + " إلى " + dtm(b) : "من " + dday(a) + " " + dtm(a) + " إلى " + dday(b) + " " + dtm(b)) : ""],
      ["المدة", exam.duration ? exam.duration + " دقيقة" : ""], ["الدرجة الكلية", String(total)], ["عدد الأسئلة", String(qs.length)]
    ];
  };
  const exportCsv = () => {
    const {f, inprog, absent} = data(), nm = a => names[a.studentUid] || "طالب";
    const head = ["الترتيب", "الاسم", "الدرجة", "الدرجة الكلية", "النسبة %", "دخل", "خلّص", "الوقت (دقيقة)", "مرات الخروج", "ثواني الخروج", "مرات فقدان التركيز", "ثواني فقدان التركيز", "الحالة"];
    const row = (a, i, st) => [i, nm(a), score(a), total, pct(score(a)), fdt(ms(a.startedAt)), outT(a), (secs(a) / 60).toFixed(1), xs(a).length, xt(a), bl(a).length, bt(a), st];
    const lines = [head, ...f.map((a, i) => row(a, i + 1, pending(a) ? "مقالي لم يُصحح" : "تم")), ...inprog.map(a => row(a, "", "لسه بيحل")), ...absent.map(n => ["", n, "", total, "", "", "", "", "", "", "", "", "لم يدخل"]), [], ...examInfo().filter(r => r[1]).map(r => [r[0], r[1]])];
    downloadCsv("نتائج-" + exam.title + ".csv", lines);
  };
  let rpQ = qs.length <= 12, rpX = true;
  function report(){
    const {f, inprog, absent} = data(), sc = f.map(score), n = sc.length, avg = n ? sc.reduce((s, x) => s + x, 0) / n : 0;
    const low = sc.filter(x => total && x / total < .5).length, stamp = new Date().toLocaleString("ar-EG", {dateStyle: "medium", timeStyle: "short"});
    const dash = k => "<td>—</td>".repeat(k), qn = rpQ ? qs.length : 0, xn = rpX ? 2 : 0;
    const head = `<tr><th>#</th><th>الاسم</th><th>الدرجة</th><th>%</th><th>الحالة</th><th>دخل</th><th>خلّص</th><th>المدة</th>${rpX ? "<th>خروج</th><th>تركيز</th>" : ""}${rpQ ? qs.map((q, i) => `<th>س${i + 1}<small>(${q.points})</small></th>`).join("") : ""}</tr>`;
    const fin2 = f.map((a, i) => { const lw = total && score(a) / total < .5; return `<tr${lw ? ' class="lowr"' : ""}><td>${i + 1}</td><td>${esc(names[a.studentUid] || "طالب")}</td><td>${fr(score(a), total)}</td><td>${pct(score(a))}%</td><td>${pending(a) ? "مقالي لم يُصحح" : lw ? "أقل من 50%" : "تم"}</td><td>${esc(fdt(ms(a.startedAt)))}</td><td>${esc(outT(a))}</td><td dir="ltr">${mm(secs(a))}</td>${rpX ? `<td>${xs(a).length} · ${xt(a)}ث</td><td>${bl(a).length} · ${bt(a)}ث</td>` : ""}${rpQ ? qs.map(q => { const g = gr(a, q); return `<td>${g == null ? "—" : g}</td>`; }).join("") : ""}</tr>`; }).join("");
    const prog = inprog.map(a => `<tr><td>—</td><td>${esc(names[a.studentUid] || "طالب")}</td><td>—</td><td>—</td><td>لسه بيحل</td><td>${esc(fdt(ms(a.startedAt)))}</td>${dash(2 + xn + qn)}</tr>`).join("");
    const abs = absent.map(nm => `<tr class="absr"><td>—</td><td>${esc(nm)}</td><td>—</td><td>—</td><td>لم يدخل</td>${dash(3 + xn + qn)}</tr>`).join("");
    el.innerHTML = `<div class="card noprint"><button id="bk" class="lnk" type="button">${ic("back", 18)} رجوع</button>
<label class="cons"><input type="checkbox" id="tq"${rpQ ? " checked" : ""}><span>درجة كل سؤال لكل طالب (الأحسن تطبعها بالعرض)</span></label>
<label class="cons"><input type="checkbox" id="tx"${rpX ? " checked" : ""}><span>الخروج من الصفحة وفقدان التركيز</span></label>
<button id="pp" class="btn p full" type="button">طباعة / حفظ PDF</button><button id="pa" class="btn s full" type="button">طباعة ورقة كل طالب (كل طالب في صفحة)</button><p class="muted small">من قايمة الطباعة اختار "حفظ كـ PDF".</p></div>
<div class="card rpt" style="margin-top:14px"><style>@page{size:A4 ${rpQ ? "landscape" : "portrait"};margin:10mm}</style>${examHeader(examInfo(), "تقرير نتائج الامتحان")}
<div class="sumg"><div><b>${atts.length + absent.length}</b><small>المفروض يمتحنوا</small></div><div><b>${n}</b><small>سلّموا</small></div><div><b>${inprog.length}</b><small>لسه بيحلوا</small></div><div><b>${absent.length}</b><small>لم يدخلوا</small></div><div><b>${avg.toFixed(1)}</b><small>المتوسط (${pct(avg)}%)</small></div><div><b>${n ? Math.max(...sc) : 0}</b><small>الأعلى</small></div><div><b>${n ? Math.min(...sc) : 0}</b><small>الأقل</small></div><div><b>${low}</b><small>أقل من 50%</small></div></div>
<table class="tbl"><thead>${head}</thead><tbody>${fin2 || ""}${prog}${abs}${!fin2 && !prog && !abs ? `<tr><td colspan="${8 + xn + qn}" class="muted center">لسه ما حدش سلّم.</td></tr>` : ""}</tbody></table>
<p class="muted small center">طُبع بتاريخ ${esc(stamp)} · Examora</p></div>`;
    $("#bk", el).onclick = home;
    $("#pp", el).onclick = () => window.print();
    $("#pa", el).onclick = printAll;
    $("#tq", el).onchange = e => { rpQ = e.target.checked; report(); };
    $("#tx", el).onchange = e => { rpX = e.target.checked; report(); };
  }

  function home(){
    const f = atts.filter(fin).sort((a, b) => score(b) - score(a) || secs(a) - secs(b));
    const pend = f.filter(pending).length, rel = f.length && f.every(a => a.released), rv = f.reduce((s, a) => s + Object.keys(a.reviews || {}).length, 0), ro = exam.reviewUntil > Date.now();
    const wr = qs.map((q, i) => q.type === "essay" ? null : {i, n: f.filter(a => auto(a, q) === 0).length}).filter(Boolean).sort((a, b) => b.n - a.n)[0];
    el.innerHTML = `<div class="card"><button id="bk" class="lnk" type="button">${ic("back", 18)} رجوع</button><h2 class="h" style="margin-top:10px">${esc(exam.title)}</h2>
<p>دخل: <b>${atts.length}</b> · سلّم: <b>${f.length}</b> · لسه ما خلصش: <b>${atts.length - f.length}</b></p>
${wr && f.length ? `<p class="muted">أكتر سؤال اتغلط فيه: سؤال ${wr.i + 1} (${wr.n} طالب)</p>` : ""}
${pend ? `<p class="err">فيه ${pend} ورقة مقالي لسه ما اتصححتش.</p>` : ""}${rv ? `<p class="muted">طلبات المراجعة: ${rv}</p>` : ""}
${qs.some(q => q.type === "essay") && f.length ? '<button id="bq" class="btn p full" type="button">تصحيح المقالي سؤال سؤال</button>' : ""}
<button id="rl" class="btn p full" type="button" ${pend || !f.length ? "disabled" : ""}>${rel ? "تحديث النتيجة عند الطلاب" : "إظهار النتيجة للطلاب"}</button>
<button id="rq" class="btn s full" type="button"${qs.some(q => q.type === "essay") ? "" : " hidden"}>${ro ? "إيقاف طلبات المراجعة" : "تفعيل طلبات المراجعة"}</button>
<button id="sk" class="btn s full" type="button">${exam.showKey ? "إخفاء الإجابات الصحيحة عن الطلاب" : "إظهار الإجابات الصحيحة للطلاب"}</button><p class="muted small">الإجابات الصحيحة بعد إظهار النتيجة: ${exam.showKey ? "ظاهرة" : "مخفية"} للطلاب.</p>
<div class="acts"><button id="xl" class="btn s" type="button" style="flex:1">تصدير Excel</button><button id="pr" class="btn s" type="button" style="flex:1">طباعة / PDF</button></div></div>
<div class="card" style="margin-top:14px;overflow-x:auto"><table class="tbl"><tr><th>#</th><th>الاسم</th><th>الدرجة</th><th>دخل</th><th>خلّص</th><th>المدة</th><th>خروج</th><th>تركيز</th><th></th></tr>${f.map((a, i) => `<tr><td>${i + 1}</td><td>${esc(names[a.studentUid] || "طالب")}</td><td>${fr(score(a), total)}</td><td>${esc(fdt(ms(a.startedAt)))}</td><td>${esc(outT(a))}</td><td dir="ltr">${mm(secs(a))}</td><td><span class="dot ${lvl(a)}"></span> ${xs(a).length} · ${xt(a)}ث</td><td>${bl(a).length} · ${bt(a)}ث</td><td><button class="btn s sm" type="button" data-p="${a.id}">${pending(a) ? "صحّح" : "فتح"}</button></td></tr>`).join("") || '<tr><td colspan="9" class="muted center">لسه ما حدش سلّم.</td></tr>'}</table></div>
<div class="card" style="margin-top:14px"><h2 class="h">التحليل (روابط PDF أو فيديو)</h2>${(exam.materials || []).map((m, i) => `<div class="item lrow"><div class="lt"><b>${esc(m.title)}</b></div><button class="ab" type="button" data-md="${i}" aria-label="مسح">${ic("trash", 18)}</button></div>`).join("")}<button id="ma" class="btn s full" type="button">+ إضافة رابط</button><p class="muted small">بيظهر للطالب بعد إظهار النتيجة.</p></div>`;
    $("#bk", el).onclick = back;
    const bq = $("#bq", el); if (bq) bq.onclick = () => byQuestion();
    $("#rl", el).onclick = () => run(async () => { await release(); toast("النتيجة ظهرت للطلاب"); home(); });
    $("#sk", el).onclick = () => run(async () => { await upExam({showKey: !exam.showKey}); if (rel) await release(); toast(exam.showKey ? "الإجابات الصحيحة هتظهر للطلاب" : "الإجابات الصحيحة مخفية"); home(); });
    $("#xl", el).onclick = () => run(async () => { exportCsv(); });
    $("#pr", el).onclick = report;
    $("#rq", el).onclick = () => run(async () => {
      if (ro) await upExam({reviewUntil: 0});
      else { const h = +prompt("طلبات المراجعة تفضل متاحة لمدة كام ساعة؟", "24"); if (!(h > 0)) return; await upExam({reviewUntil: Date.now() + h * 3600000, essayIds: qs.filter(q => q.type === "essay").map(q => q.id)}); }
      home();
    });
    $("#ma", el).onclick = () => run(async () => {
      const t = prompt("عنوان الرابط (مثال: حل الامتحان)"); if (!t) return;
      const u = prompt("الصق الرابط (يبدأ بـ https)"); if (!u || !/^https?:\/\//.test(u.trim())) return toast("الرابط لازم يبدأ بـ https");
      await saveMat([...(exam.materials || []), {title: t.trim(), url: u.trim()}]); home();
    });
    el.querySelectorAll("[data-md]").forEach(b => b.onclick = () => run(async () => { const m = [...(exam.materials || [])]; m.splice(+b.dataset.md, 1); await saveMat(m); home(); }));
    el.querySelectorAll("[data-p]").forEach(b => b.onclick = () => paper(atts.find(a => a.id === b.dataset.p)));
  }

  /* تصحيح سؤال مقالي واحد لكل الطلاب ورا بعض */
  function byQuestion(qid){
    const es = qs.filter(q => q.type === "essay"), q = es.find(x => x.id === qid) || es[0];
    const list = data().f, left = x => list.filter(a => (a.grades || {})[x.id] == null).length;
    el.innerHTML = `<div class="card"><button id="bk" class="lnk" type="button">${ic("back", 18)} رجوع</button><h2 class="h" style="margin-top:10px">تصحيح سؤال سؤال</h2><div class="acts" style="flex-wrap:wrap">${es.map(x => `<button class="btn ${x.id === q.id ? "p" : "s"} sm" type="button" data-qq="${x.id}">سؤال ${qs.indexOf(x) + 1}${left(x) ? " (" + left(x) + ")" : " ✓"}</button>`).join("")}</div><p class="qt">${esc(q.text)}</p>${urlImgs(q.imgs, 160)}<p class="muted small">الدرجة من ${q.points}</p></div>${list.map(a => { const v = (a.answers || {})[q.id]; return `<div class="card" style="margin-top:14px"><b>${esc(names[a.studentUid] || "طالب")}</b><p style="white-space:pre-wrap">${v == null || v === "" ? "—" : esc(v)}</p>${urlImgs((a.answers || {})[q.id + "_i"])}${(a.reviews || {})[q.id] ? `<p class="err">طلب مراجعة: ${esc(a.reviews[q.id].text)}</p>` : ""}<label class="lb">الدرجة</label><input class="plain" type="number" min="0" max="${q.points}" step="0.5" data-a="${a.id}" value="${(a.grades || {})[q.id] ?? ""}"></div>`; }).join("")}<div class="card" style="margin-top:14px"><button id="sv" class="btn p full" type="button">حفظ درجات السؤال</button><p id="msg" class="err"></p></div>`;
    $("#bk", el).onclick = home;
    el.querySelectorAll("[data-qq]").forEach(b => b.onclick = () => byQuestion(b.dataset.qq));
    $("#sv", el).onclick = () => run(async () => {
      const ch = [];
      for (const i of el.querySelectorAll("[data-a]")) {
        if (i.value === "") continue;
        const v = +i.value, a = list.find(x => x.id === i.dataset.a);
        if (!(v >= 0 && v <= q.points)) return $("#msg", el).textContent = "الدرجة لازم تكون من 0 لـ " + q.points;
        if ((a.grades || {})[q.id] !== v) ch.push([a, v]);
      }
      for (let i = 0; i < ch.length; i += 400) {
        const b = writeBatch(db);
        ch.slice(i, i + 400).forEach(([a, v]) => b.update(doc(db, "attempts", a.id), {["grades." + q.id]: v}));
        await b.commit();
      }
      ch.forEach(([a, v]) => { a.grades = {...(a.grades || {}), [q.id]: v}; });
      toast("تم الحفظ (اضغط تحديث النتيجة لو كانت ظاهرة)"); byQuestion(q.id);
    });
  }

  /* ورقة طالب جاهزة للطباعة: ترويسة الامتحان + بيانات الطالب + كل سؤال بإجابته والإجابة الصح والدرجة */
  function paperHtml(a){
    const nm = names[a.studentUid] || "طالب", st = fin(a), s = score(a), kv = (k, v) => `<div class="ehi"><small>${k}</small><b>${v}</b></div>`;
    const ans = q => { const v = (a.answers || {})[q.id]; return v == null || v === "" ? "لم يُجب" : q.type === "mcq" ? esc(q.options[v]) : q.type === "tf" ? (v ? "صح" : "خطأ") : esc(v); };
    const right = q => q.type === "mcq" ? esc(q.options[key[q.id]]) : key[q.id] ? "صح" : "خطأ";
    const exs = (a.exits || []).filter(x => !(x.p && x.d <= 90)).slice(0, 12).map(x => `${ft(x.t)} (${x.d}ث)`).join("، ");
    const qh = qs.map((q, i) => {
      const g = gr(a, q), essay = q.type === "essay", ok = !essay && auto(a, q) > 0, tag = essay ? (g == null ? "لم يُصحح" : "") : ok ? "صح ✓" : "غلط ✗";
      return `<div class="pq"><div class="pqh"><b>سؤال ${i + 1}</b><span>${tag}</span><span class="pqs">${fr(g == null ? "—" : g, q.points)}</span></div><p class="qt">${esc(q.text)}</p>${urlImgs(q.imgs, 160)}<p><b>إجابة الطالب:</b> <span style="white-space:pre-wrap">${ans(q)}</span></p>${essay ? urlImgs((a.answers || {})[q.id + "_i"], 200) : `<p><b>الإجابة الصح:</b> ${right(q)}</p>`}${(a.reviews || {})[q.id] ? `<p><b>طلب مراجعة:</b> ${esc((a.reviews || {})[q.id].text)}</p>` : ""}</div>`;
    }).join("");
    return `<div class="rpt"><style>@page{size:A4 portrait;margin:12mm}</style>${examHeader(examInfo(), "ورقة الطالب")}
<div class="eh"><div class="ehg">${kv("الطالب", esc(nm))}${kv("الدرجة", st ? `${fr(s, total)} (${pct(s)}%)${pending(a) ? " · فيه مقالي لم يُصحح" : ""}` : "لسه بيحل")}${kv("دخل", esc(fdt(ms(a.startedAt))))}${kv("خلّص", esc(outT(a)))}${kv("المدة", `<span dir="ltr">${mm(secs(a))}</span>`)}${kv("خروج / تركيز", `${xs(a).length} مرة (${xt(a)}ث) / ${bl(a).length} مرة (${bt(a)}ث)`)}</div>${exs ? `<p class="muted small" style="margin:8px 0 0">أوقات الخروج: ${esc(exs)}</p>` : ""}</div>
${qh}<p class="muted small center">طُبع بتاريخ ${esc(new Date().toLocaleString("ar-EG", {dateStyle: "medium", timeStyle: "short"}))} · Examora</p></div>`;
  }
  function printAll(){
    const {f, inprog} = data(), all = [...f, ...inprog];
    el.innerHTML = `<div class="card noprint"><button id="bk" class="lnk" type="button">${ic("back", 18)} رجوع</button><p class="muted small">${all.length} ورقة، كل طالب في صفحة جديدة، مرتبين حسب الترتيب.</p><button id="pp" class="btn p full" type="button">طباعة الكل / حفظ PDF</button></div>${all.map(a => `<div class="pg">${paperHtml(a)}</div>`).join("") || '<p class="muted center">لسه ما حدش دخل الامتحان.</p>'}`;
    $("#bk", el).onclick = report;
    $("#pp", el).onclick = () => window.print();
  }

  function paper(a){
    const show = q => { const v = (a.answers || {})[q.id]; return v == null || v === "" ? "—" : q.type === "mcq" ? esc(q.options[v]) : q.type === "tf" ? (v ? "صح" : "خطأ") : esc(v); };
    const rvw = q => (a.reviews || {})[q.id];
    el.innerHTML = `<div class="noprint"><div class="card"><button id="bk" class="lnk" type="button">${ic("back", 18)} رجوع</button><button id="p1" class="btn s sm" type="button" style="margin-inline-start:10px">طباعة ورقة الطالب</button><h2 class="h" style="margin-top:10px">${esc(names[a.studentUid] || "طالب")} · ${fr(score(a), total)}</h2><p class="muted small">دخل: ${esc(fdt(ms(a.startedAt)))} · خلّص: ${esc(outT(a))}</p>${(a.exits || []).length ? `<p class="muted small">خروج من الصفحة: ${(a.exits || []).map(x => `${ft(x.t)} (${x.d}ث${x.p ? " · رفع صورة" : ""})`).join("، ")}</p>` : ""}${(a.blurs || []).length ? `<p class="muted small">فقدان التركيز: ${(a.blurs || []).map(x => `${ft(x.t)} (${x.d}ث${x.p ? " · رفع صورة" : ""})`).join("، ")}</p>` : ""}</div>${qs.map((q, i) => `<div class="card" style="margin-top:14px"><b>سؤال ${i + 1}</b> <small class="muted">(${q.points} درجة)</small><p class="qt">${esc(q.text)}</p>${urlImgs(q.imgs, 120)}<p><b>إجابة الطالب:</b> <span style="white-space:pre-wrap">${show(q)}</span></p>${q.type === "essay" ? urlImgs((a.answers || {})[q.id + "_i"]) : ""}${q.type !== "essay" ? `<p class="${auto(a, q) ? "muted" : "err"}">${auto(a, q) ? "صح ✓" : "غلط"} · الإجابة الصح: ${q.type === "mcq" ? esc(q.options[key[q.id]]) : key[q.id] ? "صح" : "خطأ"}</p>` : ""}${rvw(q) ? `<p class="err">طلب مراجعة: ${esc(rvw(q).text)}</p>` : ""}${q.type === "essay" || rvw(q) ? `<label class="lb">${q.type === "essay" ? "الدرجة" : "تعديل الدرجة"}</label><input class="plain" type="number" min="0" max="${q.points}" step="0.5" data-q="${q.id}" data-m="${q.points}" value="${(a.grades || {})[q.id] ?? ""}">` : ""}</div>`).join("")}<div class="card" style="margin-top:14px"><button id="sv" class="btn p full" type="button">حفظ الدرجات</button><p id="msg" class="err"></p></div></div><div class="prt">${paperHtml(a)}</div>`;
    $("#bk", el).onclick = home;
    $("#p1", el).onclick = () => window.print();
    $("#sv", el).onclick = () => run(async () => {
      const g = {...(a.grades || {})};
      for (const i of el.querySelectorAll("[data-q]")) {
        if (i.value === "") continue;
        const v = +i.value;
        if (!(v >= 0 && v <= +i.dataset.m)) return $("#msg", el).textContent = "الدرجة لازم تكون من 0 لـ " + i.dataset.m;
        g[i.dataset.q] = v;
      }
      await updateDoc(doc(db, "attempts", a.id), {grades: g}); a.grades = g; toast("تم الحفظ (اضغط تحديث النتيجة لو كانت ظاهرة)"); home();
    });
  }
  const first = openId && atts.find(a => a.id === openId);
  if (first) paper(first); else home();
}
