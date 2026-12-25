/* المقدمة: أول زيارة بس، وقبل ما المستخدم يكون دخل الموقع قبل كده */
let seen = true;
try { seen = !!(localStorage.getItem("introSeen") || localStorage.getItem("lastRole")); } catch (e) {}
if (!seen && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
  const el = document.createElement("div");
  el.id = "intro";
  el.innerHTML = '<div class="st"><video src="intro.mp4" playsinline preload="auto"></video><svg viewBox="0 0 360 100" role="img" aria-label="Examora"><text x="180" y="60" text-anchor="middle">Examora</text><path d="M70 78Q180 96 292 70"></path></svg><div class="tg">امتحانك وواجبك في مكان واحد</div></div><button class="skip" type="button">تخطي</button>';
  document.body.appendChild(el);
  const v = el.querySelector("video");
  let done = false, guard;
  const name = () => el.classList.add("name");
  const close = () => {
    if (done) return;
    done = true; clearTimeout(guard); v.pause();
    try { localStorage.setItem("introSeen", "1"); } catch (e) {}
    el.classList.add("out");
    setTimeout(() => el.remove(), 800);
  };
  const finish = () => { name(); clearTimeout(guard); setTimeout(close, 2000); };
  v.ontimeupdate = () => { if (v.currentTime > 4.3) name(); };
  v.onended = finish;
  v.onerror = close;
  el.querySelector(".skip").onclick = close;
  guard = setTimeout(close, 15000);
  /* نجرّب بالصوت، ولو المتصفح منعه نشغّل صامت وأول لمسة تفتحه */
  v.play().catch(() => {
    v.muted = true;
    el.addEventListener("click", () => { if (!done && !v.ended) v.muted = false; }, {once: true});
    v.play().catch(close);
  });
}
