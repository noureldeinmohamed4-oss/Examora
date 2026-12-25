const root = document.documentElement;
export const MODES = ["auto", "light", "sunset", "dark"];
export const getMode = () => { try { const m = localStorage.getItem("themeMode") || localStorage.getItem("theme"); return MODES.includes(m) ? m : "auto"; } catch (e) { return "auto"; } };
/* على ساعة الجهاز: فاتح من 6 الصبح، غروب من 4 العصر، داكن من 7 بالليل */
export const dayTheme = (d = new Date()) => { const h = d.getHours(); return h >= 6 && h < 16 ? "light" : h >= 16 && h < 19 ? "sunset" : "dark"; };
const COLORS = {light: "#1F4E79", sunset: "#2D2639", dark: "#0B141D"};
let cb = null;
export const onTheme = f => { cb = f; };
export const applyTheme = () => {
  const m = getMode(), t = m === "auto" ? dayTheme() : m;
  /* المود التلقائي ميتغيرش وسط الامتحان */
  if (m === "auto" && root.dataset.theme && document.querySelector(".exbar")) return;
  root.dataset.theme = t;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = COLORS[t];
  if (cb) cb();
  document.dispatchEvent(new Event("themechange"));
};
export const setMode = m => { try { localStorage.setItem("themeMode", m); } catch (e) {} root.removeAttribute("data-theme"); applyTheme(); };
export const initTheme = () => { applyTheme(); setInterval(applyTheme, 60000); document.addEventListener("visibilitychange", () => { if (!document.hidden) applyTheme(); }); };

/* تكة خفيفة عند تغيير المود */
export const tickOn = () => { try { return localStorage.getItem("tick") !== "0"; } catch (e) { return true; } };
export const setTick = on => { try { localStorage.setItem("tick", on ? "1" : "0"); } catch (e) {} };
let ac;
export const tick = mode => {
  if (!tickOn() || document.querySelector(".exbar")) return;
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime;
    o.frequency.value = {light: 880, sunset: 660, dark: 440}[mode] || 660;
    g.gain.setValueAtTime(.08, t); g.gain.exponentialRampToValueAtTime(.001, t + .09);
    o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + .1);
  } catch (e) {}
};
