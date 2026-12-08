/* ===== عرض كتالوج قسم واحد (للصفحات الثابتة) ===== */
(function () {
  var box = document.getElementById("list");
  var catId = document.body.getAttribute("data-cat");
  var q = "";
  var services = [];

  function cardHtml(s) {
    var img = s.image_url
      ? '<img src="' + SH.esc(s.image_url) + '" alt="' + SH.esc(s.name) + '" loading="lazy">'
      : SH.icon(SH.cat(s.category).icon);
    return '<div class="card">' +
      '<div class="card-top">' +
        '<div class="thumb">' + img + '</div>' +
        '<div class="card-body"><div class="card-name">' + SH.esc(s.name) + '</div>' +
        '<p class="card-desc">' + SH.esc(s.description || "") + '</p></div>' +
        '<div class="card-price">' + SH.money(s.price) + '</div>' +
      '</div>' +
      '<div class="card-actions">' +
        '<a class="btn btn-wa" href="' + SH.serviceWaLink(s) + '" target="_blank" rel="noopener">' + SH.icon("wa") + ' اطلب واتساب</a>' +
        '<a class="btn btn-line" href="order.html?id=' + encodeURIComponent(s.id) + '">اطلب من الموقع</a>' +
      '</div></div>';
  }

  function render() {
    var items = services.filter(function (s) {
      if (!q) return true;
      return (s.name + " " + (s.description || "")).toLowerCase().indexOf(q.toLowerCase()) >= 0;
    });
    box.innerHTML = items.length ? items.map(cardHtml).join("")
      : '<div class="empty">مفيش خدمة مطابقة. جرّب كلمة تانية أو كلّمنا على واتساب.</div>';
  }

  var input = document.getElementById("q");
  if (input) input.addEventListener("input", function (e) { q = e.target.value; render(); });

  SH.api("/rest/v1/sh_services?select=*&active=eq.true&category=eq." + encodeURIComponent(catId) + "&order=sort.asc")
    .then(function (rows) { services = rows || []; render(); })
    .catch(function () { box.innerHTML = '<div class="note err">مش قادر أحمّل الخدمات دلوقتي. جرّب تحدّث الصفحة.</div>'; });
})();
