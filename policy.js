import {POLICY_V, esc, ic, friendly} from "./ui.js";

/* رقم أو إيميل التواصل (للاستفسارات وطلبات حذف البيانات). اكتبه بين العلامتين، مثال: "01012345678" أو "help@example.com" */
export const CONTACT = "";

const S = [
  ["مين إحنا؟", [
    "Examora منصة تعليمية للمحاضرات والامتحانات والواجبات، بتربط كل مدرس بطلابه.",
    CONTACT ? "للاستفسار أو طلب حذف بياناتك تواصل معانا على: " + CONTACT : "للاستفسار أو طلب حذف بياناتك كلّم إدارة المنصة."
  ]],
  ["البيانات اللي بنجمعها", [
    "بيانات الحساب: الاسم ورقم الهاتف والإيميل، ورقم ولي الأمر للطالب، والمادة للمدرس.",
    "شغلك على المنصة: إجابات الامتحانات والواجبات ودرجاتها، والصور والملفات اللي بترفعها، وتقدّمك في مشاهدة الفيديوهات.",
    "بيانات تقنية: عنوان الـ IP ونوع الجهاز والمتصفح ووقت كل مرة بتفتح فيها المنصة، وعدد مرات وأوقات خروجك من صفحة الامتحان، والأخطاء التقنية اللي بتحصل."
  ]],
  ["ليه بنجمعها؟", [
    "عشان نشغّل حسابك ونصحّح شغلك ونوصّل نتيجتك.",
    "عشان المدرس يتابع طلابه.",
    "عشان نحمي الامتحانات والمحتوى من الغش والتسريب ونكتشف الحسابات المشبوهة.",
    "عشان نصلح الأخطاء ونحسّن المنصة."
  ]],
  ["مين بيشوف بياناتك؟", [
    "إنت: كل بياناتك.",
    "مدرسك: بيانات طلابه بس، يعني الاسم والأرقام والنتايج وسجل الامتحان.",
    "إدارة المنصة: كل البيانات اللي فوق، بما فيها عنوان الـ IP والجهاز، للأمان والدعم الفني.",
    "مش بنبيع بياناتك ومش بنستخدمها في إعلانات."
  ]],
  ["خدمات بنستعين بيها", [
    "Firebase من Google للحسابات وقاعدة البيانات، وCloudinary للصور والملفات، وYouTube لفيديوهات الشرح، وVercel لاستضافة الموقع. البيانات بتتعالج عندهم حسب سياساتهم."
  ]],
  ["حماية البيانات والاحتفاظ بيها", [
    "بنحدد مين يشوف إيه بصلاحيات صارمة وبنبذل جهدنا نحميها، لكن مفيش نظام مضمون 100%.",
    "بنحتفظ ببياناتك طول ما حسابك موجود، وبنمسحها بعد طلبك."
  ]],
  ["حقوقك", [
    "تقدر تطلب نسخة من بياناتك أو تعديلها أو حذفها من إدارة المنصة.",
    "لو عمرك أقل من 18 سنة، لازم ولي أمرك يعرف ويوافق على استخدامك للمنصة، وهو كمان يقدر يطلب بيانات ابنه أو حذفها."
  ]],
  ["إرشادات الاستخدام", [
    "حساب واحد لكل شخص، وماتشاركش كلمة سرك. الحساب بيشتغل على جهاز واحد في نفس الوقت.",
    "في الامتحان: افضل في صفحة الامتحان لحد ما تسلّم. خروجك منها أو انشغالك بحاجة تانية بيتسجل ويشوفه مدرسك.",
    "ممنوع الغش أو مساعدة حد يغش، وممنوع تدخل الامتحان بحساب حد تاني.",
    "ممنوع تصوير أو تسجيل أو نشر الامتحانات والفيديوهات والملفات. كل فيديو عليه اسمك ورقمك، فلو اتسرّب نعرف مصدره.",
    "احترم المدرسين والطلاب، وممنوع ترفع أي محتوى مسيء أو مخالف.",
    "مخالفة الإرشادات ممكن توقف حسابك."
  ]],
  ["التعديلات", [
    "ممكن نحدّث السياسة والإرشادات، ولو التغيير مهم هنطلب موافقتك عليه تاني. آخر تحديث: ديسمبر 2026."
  ]]
];

const body = () => S.map(([t, items]) => `<h3>${esc(t)}</h3><ul>${items.map(x => `<li>${esc(x)}</li>`).join("")}</ul>`).join("");

let box = null;
const onKey = e => { if (e.key === "Escape") closePolicy(); };
export function closePolicy(){
  if (!box) return;
  box.remove(); box = null;
  document.body.style.overflow = "";
  document.removeEventListener("keydown", onKey);
}
/* نافذة بتتفتح فوق أي شاشة (التسجيل أو الإعدادات) من غير ما نخسر اللي اتكتب */
export function openPolicy(){
  if (box) return;
  box = document.createElement("div");
  box.className = "pol";
  box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-label", "سياسة الخصوصية والإرشادات");
  box.innerHTML = `<div class="polh"><b>سياسة الخصوصية والإرشادات</b><button class="ib" type="button" aria-label="إغلاق">${ic("back", 22)}</button></div><div class="polc">${body()}<button class="btn p full" type="button" data-c style="margin-top:18px">تمام</button></div>`;
  document.body.appendChild(box);
  document.body.style.overflow = "hidden";
  document.addEventListener("keydown", onKey);
  const x = box.querySelector(".ib");
  x.onclick = closePolicy; box.querySelector("[data-c]").onclick = closePolicy; x.focus();
}

/* شاشة الموافقة للحسابات القديمة (أو لما رقم النسخة بيزيد): مبتتعداش غير بالموافقة أو الخروج */
export function renderConsent(el, onAccept, onLogout){
  el.innerHTML = `<div class="card cn"><h2 class="h">سياسة الخصوصية والإرشادات</h2><p class="muted small">قبل ما تكمّل، اقرا السياسة ووافق عليها.</p><div class="polb">${body()}</div><label class="cons"><input type="checkbox" id="ag"><span>قرأت السياسة والإرشادات وموافق عليها</span></label><p id="cm" class="err" role="alert"></p><button id="ok" class="btn p full" type="button" disabled>موافق وأكمل</button><button id="no" class="btn s full" type="button">خروج</button></div>`;
  const ag = el.querySelector("#ag"), ok = el.querySelector("#ok"), cm = el.querySelector("#cm");
  ag.onchange = () => { ok.disabled = !ag.checked; };
  el.querySelector("#no").onclick = onLogout;
  ok.onclick = async () => {
    ok.disabled = true; cm.textContent = "";
    try { await onAccept(POLICY_V); } catch (e) { cm.textContent = friendly(e); ok.disabled = !ag.checked; }
  };
}

/* شاشة مرة واحدة للحسابات القديمة: اختيار النوع (ذكر/أنثى) */
export function renderGender(el, onPick, onLogout){
  el.innerHTML = `<div class="card cn"><h2 class="h">كمّل بياناتك</h2><p class="muted small">اختار النوع. بيظهر في حسابك وعند إدارة المنصة، وبعد كده مبيتغيّرش غير من الإدارة.</p><div class="roles"><button type="button" data-g="m"><span>ذكر</span></button><button type="button" data-g="f"><span>أنثى</span></button></div><p id="gm" class="err" role="alert"></p><button id="gs" class="btn p full" type="button" disabled>حفظ</button><button id="gx" class="btn s full" type="button">خروج</button></div>`;
  let g = "";
  const bs = [...el.querySelectorAll("[data-g]")], sv = el.querySelector("#gs"), gm = el.querySelector("#gm");
  bs.forEach(b => b.onclick = () => { g = b.dataset.g; bs.forEach(x => x.classList.toggle("on", x === b)); sv.disabled = false; });
  el.querySelector("#gx").onclick = onLogout;
  sv.onclick = async () => { sv.disabled = true; gm.textContent = ""; try { await onPick(g); } catch (e) { gm.textContent = friendly(e); sv.disabled = false; } };
}
