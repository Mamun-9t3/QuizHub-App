$(function () {
  const token = localStorage.getItem("token");
  if (!token) return;
  const role = localStorage.getItem("role");
  const links = $(".nav-links");
  links.find("a").filter(function () { return /(^|\/)login\.html$/.test(this.getAttribute("href")); }).remove();
  if (role !== "admin") links.find('a[href*="admin/"]').remove();
  $("<button>", { type: "button", class: "button secondary" }).text("Sign out")
    .on("click", function () {
      ["token", "role", "userName"].forEach(function (key) { localStorage.removeItem(key); });
      sessionStorage.removeItem("quizResult");
      location.href = "/login.html";
    }).appendTo(links);
});
