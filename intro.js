/* المقدمة: أول زيارة بس، وقبل ما المستخدم يكون دخل الموقع قبل كده */
let seen = true;
try { seen = !!(localStorage.getItem("introSeen") || localStorage.getItem("lastRole")); } catch (e) {}
if (!seen && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
  const el = document.createElement("div");
  el.id = "intro";
  el.innerHTML = '<div class="st"><video src="intro.mp4" playsinline preload="auto"></video><svg viewBox="0 0 360 100" role="img" aria-label="Examora"><text x="180" y="60" text-anchor="middle">Examora</text><path d="M70 78Q180 96 292 70"></path></svg><div class="tg">امتحانك وواجبك في مكان واحد</div></div><div class="start"><button class="go" type="button">ابدأ رحلتك 📚</button></div><button class="skip" type="button">تخطي</button>';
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
  /* شاشة البداية: لقطة ثابتة من الفيديو، ولمسة الزرار هي اللي بتسمح بالصوت */
  v.onloadedmetadata = () => { if (!el.classList.contains("play")) v.currentTime = 2.5; };
  el.querySelector(".go").onclick = () => {
    el.classList.add("play");
    v.currentTime = 0;
    v.muted = false;
    guard = setTimeout(close, 15000);
    v.play().catch(() => { v.muted = true; v.play().catch(close); });
  };
}
