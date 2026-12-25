(function () {
  try {
    var m = localStorage.getItem("themeMode") || localStorage.getItem("theme") || "auto";
    if (m !== "light" && m !== "sunset" && m !== "dark") { var h = new Date().getHours(); m = h >= 6 && h < 16 ? "light" : h >= 16 && h < 19 ? "sunset" : "dark"; }
    document.documentElement.setAttribute("data-theme", m);
  } catch (e) {}
})();
