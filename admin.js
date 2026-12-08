/* ===== الشاعر — لوحة الإدارة ===== */
(function () {
  var C = SH.cfg;
  var state = { token: null, orders: [], services: [], filter: "all", tab: "orders", cat: "all" };

  function $(id) { return document.getElementById(id); }

  /* ---------- الدخول ---------- */
  function login(pw) {
    return fetch(C.supabaseUrl + "/auth/v1/token?grant_type=password", {
      method: "POST",
      headers: { "apikey": C.supabaseKey, "Content-Type": "application/json" },
      body: JSON.stringify({ email: C.adminEmail, password: pw })
    }).then(function (r) {
      return r.text().then(function (t) {
        var d = {}; try { d = JSON.parse(t); } catch (e) {}
        if (!r.ok) throw new Error(d.error_description || d.msg || d.message || "الباسورد غلط");
        return d;
      });
    });
  }

  function saveSession(d) {
    state.token = d.access_token;
    try {
      sessionStorage.setItem("sh_admin", JSON.stringify({
        t: d.access_token, e: Date.now() + (d.expires_in ? d.expires_in * 1000 : 3600000)
      }));
    } catch (e) {}
  }
  function loadSession() {
    try {
      var s = JSON.parse(sessionStorage.getItem("sh_admin") || "null");
      if (s && s.t && s.e > Date.now() + 60000) { state.token = s.t; return true; }
    } catch (e) {}
    return false;
  }
  function logout() {
    state.token = null;
    try { sessionStorage.removeItem("sh_admin"); } catch (e) {}
    $("panelView").style.display = "none";
    $("loginView").style.display = "block";
    $("outBtn").style.display = "none";
  }

  /* ---------- تحميل البيانات ---------- */
  function loadAll() {
    return Promise.all([
      SH.api("/rest/v1/sh_orders?select=*&order=created_at.desc&limit=300", { token: state.token }),
      SH.api("/rest/v1/sh_services?select=*&order=sort.asc", { token: state.token })
    ]).then(function (res) {
      state.orders = res[0] || [];
      state.services = res[1] || [];
      renderStats(); renderOrders(); renderSvcCats(); renderServices();
    }).catch(function (e) {
      if (e.status === 401 || e.status === 403) { logout(); SH.toast("الجلسة خلصت، ادخل تاني", "err"); }
      else SH.toast(e.message || "مش قادر أحمّل البيانات", "err");
    });
  }

  /* ---------- الإحصائيات ---------- */
  function renderStats() {
    var o = state.orders;
    var pending = o.filter(function (x) { return x.status === "pending"; }).length;
    var confirmed = o.filter(function (x) { return x.status === "confirmed"; }).length;
    var rejected = o.filter(function (x) { return x.status === "rejected"; }).length;
    var sum = o.filter(function (x) { return x.status === "confirmed"; })
      .reduce(function (a, x) { return a + Number(x.price || 0); }, 0);
    $("stats").innerHTML =
      '<div class="stat blue"><div class="n">' + pending + '</div><div class="l">مستني تأكيد</div></div>' +
      '<div class="stat green"><div class="n">' + confirmed + '</div><div class="l">مؤكد</div></div>' +
      '<div class="stat red"><div class="n">' + rejected + '</div><div class="l">مرفوض</div></div>' +
      '<div class="stat gold"><div class="n">' + SH.money(sum) + '</div><div class="l">إجمالي المؤكد</div></div>';
  }

  /* ---------- الطلبات ---------- */
  var FILTERS = [
    { id: "all", label: "الكل" },
    { id: "pending", label: "مستني تأكيد" },
    { id: "unpaid", label: "مستني الدفع" },
    { id: "confirmed", label: "مؤكد" },
    { id: "rejected", label: "مرفوض" }
  ];
  function renderFilters() {
    $("filters").innerHTML = FILTERS.map(function (f) {
      return '<button type="button" class="fchip' + (state.filter === f.id ? " on" : "") + '" data-f="' + f.id + '">' + f.label + '</button>';
    }).join("");
    Array.prototype.forEach.call($("filters").querySelectorAll(".fchip"), function (el) {
      el.onclick = function () { state.filter = el.getAttribute("data-f"); renderFilters(); renderOrders(); };
    });
  }

  function waCustomer(o) {
    var num = String(o.customer_phone || "").replace(/[^0-9]/g, "");
    if (num.indexOf("0") === 0) num = "20" + num.slice(1);
    var txt = "طلبك " + o.code + " (" + o.service_name + ") اتأكد ✅";
    return "https://wa.me/" + num + "?text=" + encodeURIComponent(txt);
  }

  function orderHtml(o) {
    var m = SH.statusMeta(o.status);
    var kv = function (k, v) { return v ? '<div class="kv"><span class="k">' + k + '</span><span class="v">' + SH.esc(v) + '</span></div>' : ""; };
    var acts = "";
    if (o.status !== "confirmed") acts += '<button class="btn btn-ok" data-act="confirmed" data-id="' + o.id + '">تأكيد</button>';
    if (o.status !== "rejected") acts += '<button class="btn btn-danger" data-act="rejected" data-id="' + o.id + '">رفض</button>';
    acts += '<a class="btn btn-wa" href="' + waCustomer(o) + '" target="_blank" rel="noopener">واتساب</a>';
    return '<div class="order">' +
      '<div class="order-h"><span class="order-code">' + SH.esc(o.code) + '</span><span class="badge ' + m.cls + '">' + m.label + '</span></div>' +
      '<div class="order-svc">' + SH.esc(o.service_name) + ' · ' + SH.money(o.price) + '</div>' +
      kv("العميل", o.customer_name) +
      kv("الموبايل", o.customer_phone) +
      kv("البيانات", o.field_value) +
      kv("ملاحظات", o.note) +
      kv("حوّل من", (o.payment_ref || "") + (o.payment_method ? " (" + ({ vodafone_cash: "فودافون كاش", instapay: "إنستا باي", usdt: "USDT" }[o.payment_method] || o.payment_method) + ")" : "")) +
      kv("التاريخ", SH.fmtDate(o.created_at)) +
      kv("ملاحظة الإدارة", o.admin_note) +
      '<div class="order-actions">' + acts + '</div>' +
      '<div style="display:flex;gap:6px;margin-top:8px">' +
        '<input class="input" data-note="' + o.id + '" placeholder="ملاحظة للعميل (اختياري)" value="' + SH.esc(o.admin_note || "") + '" style="padding:9px 11px;font-size:12.5px">' +
        '<button class="btn btn-line" data-savenote="' + o.id + '">حفظ</button>' +
      '</div>' +
    '</div>';
  }

  function renderOrders() {
    var list = state.orders.filter(function (o) { return state.filter === "all" || o.status === state.filter; });
    $("ordersList").innerHTML = list.length
      ? list.map(orderHtml).join("")
      : '<div class="empty">مفيش طلبات في القسم ده.</div>';
  }

  function setStatus(id, status) {
    var body = { status: status };
    if (status === "confirmed") body.confirmed_at = new Date().toISOString();
    SH.api("/rest/v1/sh_orders?id=eq." + id, { method: "PATCH", body: body, token: state.token, prefer: "return=minimal" })
      .then(function () {
        var o = state.orders.filter(function (x) { return x.id === id; })[0];
        if (o) { o.status = status; if (body.confirmed_at) o.confirmed_at = body.confirmed_at; }
        renderStats(); renderOrders();
        SH.toast(status === "confirmed" ? "الطلب اتأكد" : "الطلب اترفض", "ok");
      })
      .catch(function (e) { SH.toast(e.message || "مش قادر أحدّث الطلب", "err"); });
  }

  function saveNote(id) {
    var input = document.querySelector('[data-note="' + id + '"]');
    var val = input ? input.value.trim() : "";
    SH.api("/rest/v1/sh_orders?id=eq." + id, { method: "PATCH", body: { admin_note: val }, token: state.token, prefer: "return=minimal" })
      .then(function () {
        var o = state.orders.filter(function (x) { return x.id === id; })[0];
        if (o) o.admin_note = val;
        renderOrders(); SH.toast("الملاحظة اتحفظت", "ok");
      })
      .catch(function (e) { SH.toast(e.message || "مش قادر أحفظ الملاحظة", "err"); });
  }

  /* ---------- الخدمات ---------- */
  function catOptions(sel) {
    return (C.categories || []).map(function (c) {
      return '<option value="' + SH.esc(c.id) + '"' + (c.id === sel ? " selected" : "") + '>' + SH.esc(c.name) + '</option>';
    }).join("");
  }

  function serviceHtml(s) {
    var img = s.image_url ? '<img src="' + SH.esc(s.image_url) + '" alt="">' : SH.icon(SH.cat(s.category).icon);
    return '<details class="order">' +
      '<summary style="display:flex;align-items:center;gap:9px;cursor:pointer;list-style:none">' +
        '<span class="thumb" style="width:38px;height:38px;border-radius:11px">' + img + '</span>' +
        '<span style="flex:1;min-width:0"><span style="font-weight:800;font-size:14px;display:block">' + SH.esc(s.name) + '</span>' +
        '<span style="font-size:11.5px;color:var(--muted)">' + SH.esc(SH.cat(s.category).name) + ' · ' + (s.active ? "ظاهر" : "مخفي") + '</span></span>' +
        '<span class="card-price">' + SH.money(s.price) + '</span>' +
      '</summary>' +
      '<div style="margin-top:11px">' +
        '<div class="field"><label>الاسم</label><input class="input" data-f="name" data-id="' + s.id + '" value="' + SH.esc(s.name) + '"></div>' +
        '<div class="field"><label>السعر (ج.م)</label><input class="input" type="number" inputmode="decimal" data-f="price" data-id="' + s.id + '" value="' + SH.esc(s.price) + '"></div>' +
        '<div class="field"><label>الوصف</label><textarea class="input" data-f="description" data-id="' + s.id + '">' + SH.esc(s.description || "") + '</textarea></div>' +
        '<div class="field"><label>القسم</label><select class="select" data-f="category" data-id="' + s.id + '">' + catOptions(s.category) + '</select></div>' +
        '<div class="field"><label>البيانات المطلوبة</label><input class="input" data-f="field_label" data-id="' + s.id + '" value="' + SH.esc(s.field_label || "") + '"></div>' +
        '<div class="field"><label>ترتيب الظهور</label><input class="input" type="number" inputmode="numeric" data-f="sort" data-id="' + s.id + '" value="' + SH.esc(s.sort) + '"></div>' +
        '<div class="field"><label>الصورة</label><input class="input" type="file" accept="image/*" data-img="' + s.id + '"></div>' +
        '<div class="order-actions">' +
          '<button class="btn btn-gold" data-savesvc="' + s.id + '">حفظ</button>' +
          '<button class="btn btn-line" data-toggle="' + s.id + '">' + (s.active ? "إخفاء" : "إظهار") + '</button>' +
          '<button class="btn btn-danger" data-del="' + s.id + '">حذف</button>' +
        '</div>' +
      '</div>' +
    '</details>';
  }

  function renderSvcCats() {
    var box = $("svcCats");
    var cats = C.categories || [];
    var html = '<button type="button" class="fchip' + (state.cat === "all" ? " on" : "") + '" data-cat="all">الكل</button>';
    cats.forEach(function (c) {
      html += '<button type="button" class="fchip' + (state.cat === c.id ? " on" : "") + '" data-cat="' + SH.esc(c.id) + '">' + SH.esc(c.name) + '</button>';
    });
    box.innerHTML = html;
    Array.prototype.forEach.call(box.querySelectorAll(".fchip"), function (el) {
      el.onclick = function () {
        state.cat = el.getAttribute("data-cat");
        renderSvcCats(); renderServices();
        $("addToggle").textContent = state.cat === "all" ? "+ إضافة خدمة جديدة" : "+ إضافة خدمة في «" + SH.cat(state.cat).name + "»";
        if (state.cat !== "all") { $("a_cat").value = state.cat; }
      };
    });
  }

  function renderServices() {
    var list = state.services.filter(function (s) { return state.cat === "all" || s.category === state.cat; });
    $("servicesList").innerHTML = list.length
      ? list.map(serviceHtml).join("")
      : '<div class="empty">مفيش خدمات في القسم ده. اضغط «إضافة خدمة جديدة».</div>';
  }

  function saveService(id) {
    var body = {};
    Array.prototype.forEach.call(document.querySelectorAll('[data-id="' + id + '"]'), function (el) {
      var f = el.getAttribute("data-f");
      body[f] = f === "price" || f === "sort" ? Number(el.value || 0) : el.value.trim();
    });
    body.updated_at = new Date().toISOString();
    SH.api("/rest/v1/sh_services?id=eq." + id, { method: "PATCH", body: body, token: state.token, prefer: "return=minimal" })
      .then(function () {
        var s = state.services.filter(function (x) { return x.id === id; })[0];
        if (s) { for (var k in body) s[k] = body[k]; }
        renderServices(); SH.toast("الخدمة اتحفظت", "ok");
      })
      .catch(function (e) { SH.toast(e.message || "مش قادر أحفظ", "err"); });
  }

  function toggleService(id) {
    var s = state.services.filter(function (x) { return x.id === id; })[0];
    if (!s) return;
    SH.api("/rest/v1/sh_services?id=eq." + id, { method: "PATCH", body: { active: !s.active }, token: state.token, prefer: "return=minimal" })
      .then(function () { s.active = !s.active; renderServices(); SH.toast(s.active ? "الخدمة ظاهرة" : "الخدمة مخفية", "ok"); })
      .catch(function (e) { SH.toast(e.message || "مش قادر أغيّر الحالة", "err"); });
  }

  function deleteService(id) {
    if (!confirm("تحذف الخدمة دي نهائي؟ الطلبات القديمة هتفضل زي ما هي.")) return;
    SH.api("/rest/v1/sh_services?id=eq." + id, { method: "DELETE", token: state.token, prefer: "return=minimal" })
      .then(function () {
        state.services = state.services.filter(function (x) { return x.id !== id; });
        renderServices(); SH.toast("الخدمة اتحذفت", "ok");
      })
      .catch(function (e) { SH.toast(e.message || "مش قادر أحذف", "err"); });
  }

  /* ---------- رفع صورة ---------- */
  function compress(file, max, q) {
    return new Promise(function (res, rej) {
      var img = new Image(), url = URL.createObjectURL(file);
      img.onload = function () {
        var sc = Math.min(1, max / Math.max(img.width, img.height));
        var cv = document.createElement("canvas");
        cv.width = Math.max(1, Math.round(img.width * sc));
        cv.height = Math.max(1, Math.round(img.height * sc));
        cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
        URL.revokeObjectURL(url);
        cv.toBlob(function (b) { b ? res(b) : rej(new Error("مش قادر أجهّز الصورة")); }, "image/jpeg", q);
      };
      img.onerror = function () { URL.revokeObjectURL(url); rej(new Error("الملف مش صورة صالحة")); };
      img.src = url;
    });
  }

  function uploadImage(file) {
    return compress(file, 720, 0.82).then(function (blob) {
      var name = "srv-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7) + ".jpg";
      return fetch(C.supabaseUrl + "/storage/v1/object/sh-images/" + name, {
        method: "POST",
        headers: {
          "apikey": C.supabaseKey,
          "Authorization": "Bearer " + state.token,
          "Content-Type": "image/jpeg",
          "x-upsert": "true"
        },
        body: blob
      }).then(function (r) {
        if (!r.ok) return r.text().then(function (t) { throw new Error("رفع الصورة فشل: " + t.slice(0, 100)); });
        return C.supabaseUrl + "/storage/v1/object/public/sh-images/" + name;
      });
    });
  }

  /* ---------- إضافة خدمة ---------- */
  function addService() {
    var name = $("a_name").value.trim();
    var price = Number($("a_price").value || 0);
    if (!name) { SH.toast("اكتب اسم الخدمة", "err"); return; }
    var fieldSel = $("a_field").value;
    var fieldLabel = fieldSel === "none" ? null : (fieldSel === "custom" ? ($("a_fieldCustom").value.trim() || "البيانات المطلوبة") : fieldSel);
    var btn = $("a_save"); btn.disabled = true; btn.textContent = "بنحفظ…";
    var imgInput = $("a_img");
    var imgTask = (imgInput.files && imgInput.files[0]) ? uploadImage(imgInput.files[0]) : Promise.resolve(null);
    imgTask.then(function (imgUrl) {
      var body = {
        id: "srv-" + Date.now().toString(36),
        name: name,
        category: $("a_cat").value,
        price: price,
        description: $("a_desc").value.trim(),
        field_label: fieldLabel,
        field_required: !!fieldLabel,
        field_hint: fieldLabel ? "اكتب " + fieldLabel : null,
        sort: Number($("a_sort").value || 200),
        active: true,
        image_url: imgUrl
      };
      return SH.api("/rest/v1/sh_services", { method: "POST", body: body, token: state.token, prefer: "return=representation" })
        .then(function (rows) {
          state.services.push((rows && rows[0]) || body);
          state.services.sort(function (a, b) { return (a.sort || 0) - (b.sort || 0); });
          renderServices();
          $("a_name").value = ""; $("a_price").value = ""; $("a_desc").value = ""; $("a_img").value = "";
          $("addForm").style.display = "none";
          SH.toast("الخدمة اتضافت وظهرت على الموقع", "ok");
        });
    }).catch(function (e) {
      SH.toast(e.message || "مش قادر أضيف الخدمة", "err");
    }).then(function () {
      btn.disabled = false; btn.textContent = "حفظ الخدمة";
    });
  }

  /* ---------- إكسل ---------- */
  function exportXlsx() {
    var rows = [["رقم الطلب", "التاريخ", "الخدمة", "السعر", "الحالة", "العميل", "الموبايل", "البيانات", "ملاحظات", "طريقة الدفع", "رقم العملية", "ملاحظة الإدارة"]];
    state.orders.forEach(function (o) {
      rows.push([o.code, SH.fmtDate(o.created_at), o.service_name, Number(o.price || 0),
        SH.statusMeta(o.status).label, o.customer_name || "", o.customer_phone || "", o.field_value || "",
        o.note || "", o.payment_method || "", o.payment_ref || "", o.admin_note || ""]);
    });
    var head = rows[0].map(function (h) { return { v: h, b: true }; });
    var data = [{ cells: head }].concat(rows.slice(1).map(function (r) { return { cells: r }; }));
    var blob = new Blob([window.MaroorXlsx.build([{
      name: "الطلبات", rows: data, freeze: 1,
      cols: [15, 18, 24, 10, 14, 18, 15, 24, 26, 14, 20, 24]
    }])], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "الشاعر-الطلبات-" + new Date().toISOString().slice(0, 10) + ".xlsx";
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
  }

  /* ---------- الأحداث ---------- */
  function bindPanel() {
    $("outBtn").onclick = logout;
    $("refreshBtn").onclick = function () { SH.toast("بنحدّث…"); loadAll(); };
    $("exportBtn").onclick = exportXlsx;

    Array.prototype.forEach.call(document.querySelectorAll(".tab"), function (t) {
      t.onclick = function () {
        state.tab = t.getAttribute("data-tab");
        Array.prototype.forEach.call(document.querySelectorAll(".tab"), function (x) { x.classList.toggle("on", x === t); });
        $("tabOrders").style.display = state.tab === "orders" ? "block" : "none";
        $("tabServices").style.display = state.tab === "services" ? "block" : "none";
        $("tabAccount").style.display = state.tab === "account" ? "block" : "none";
      };
    });

    document.addEventListener("click", function (e) {
      var t = e.target.closest ? e.target.closest("[data-act],[data-savenote],[data-savesvc],[data-toggle],[data-del]") : null;
      if (!t) return;
      if (t.hasAttribute("data-act")) setStatus(t.getAttribute("data-act") === "confirmed" ? t.getAttribute("data-id") : t.getAttribute("data-id"), t.getAttribute("data-act"));
      else if (t.hasAttribute("data-savenote")) saveNote(t.getAttribute("data-savenote"));
      else if (t.hasAttribute("data-savesvc")) saveService(t.getAttribute("data-savesvc"));
      else if (t.hasAttribute("data-toggle")) toggleService(t.getAttribute("data-toggle"));
      else if (t.hasAttribute("data-del")) deleteService(t.getAttribute("data-del"));
    });

    document.addEventListener("change", function (e) {
      var el = e.target;
      if (el.hasAttribute && el.hasAttribute("data-img") && el.files && el.files[0]) {
        var id = el.getAttribute("data-img");
        SH.toast("بنرفع الصورة…");
        uploadImage(el.files[0]).then(function (url) {
          return SH.api("/rest/v1/sh_services?id=eq." + id, { method: "PATCH", body: { image_url: url }, token: state.token, prefer: "return=minimal" })
            .then(function () {
              var s = state.services.filter(function (x) { return x.id === id; })[0];
              if (s) s.image_url = url;
              renderServices(); SH.toast("الصورة اتغيّرت", "ok");
            });
        }).catch(function (err) { SH.toast(err.message || "الرفع فشل", "err"); });
      }
    });

    $("addToggle").onclick = function () {
      var f = $("addForm");
      f.style.display = f.style.display === "none" ? "block" : "none";
    };
    $("a_field").onchange = function () {
      $("a_fieldCustomWrap").style.display = $("a_field").value === "custom" ? "block" : "none";
    };
    $("a_cat").innerHTML = catOptions(state.cat !== "all" ? state.cat : (C.categories[0] || {}).id);
    $("a_save").onclick = addService;
    $("p_save").onclick = changePassword;
    renderFilters();
  }

  function changePassword() {
    var cur = $("p_cur").value, nw = $("p_new").value, nw2 = $("p_new2").value;
    var msg = $("p_msg"), btn = $("p_save");
    function fail(t) { msg.innerHTML = '<div class="note err" style="margin-top:10px">' + SH.esc(t) + '</div>'; }
    if (!cur || !nw) return fail("اكتب الباسورد الحالي والجديد");
    if (nw.length < 8) return fail("الباسورد الجديد لازم ٨ حروف على الأقل");
    if (nw !== nw2) return fail("تأكيد الباسورد مش مطابق");
    btn.disabled = true; btn.textContent = "بنغيّر…";
    msg.innerHTML = "";
    login(cur).then(function (d) {
      return fetch(C.supabaseUrl + "/auth/v1/user", {
        method: "PUT",
        headers: {
          "apikey": C.supabaseKey,
          "Authorization": "Bearer " + d.access_token,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ password: nw })
      }).then(function (r) {
        return r.text().then(function (t) {
          var j = {}; try { j = JSON.parse(t); } catch (e) {}
          if (!r.ok) throw new Error(j.msg || j.message || j.error_description || "مش قادر أغيّر الباسورد");
          saveSession(d);
          $("p_cur").value = ""; $("p_new").value = ""; $("p_new2").value = "";
          msg.innerHTML = '<div class="note ok" style="margin-top:10px">الباسورد اتغيّر. استخدم الجديد في الدخول من المرة الجاية.</div>';
        });
      });
    }).catch(function (e) {
      fail(e.message === "Invalid login credentials" ? "الباسورد الحالي غلط" : (e.message || "حصل خطأ"));
    }).then(function () { btn.disabled = false; btn.textContent = "تغيير الباسورد"; });
  }

  function showPanel() {
    $("loginView").style.display = "none";
    $("panelView").style.display = "block";
    $("outBtn").style.display = "grid";
    bindPanel();
    loadAll();
  }

  /* ---------- بداية ---------- */
  $("siteBtn").innerHTML = SH.icon("back");
  $("loginBtn").onclick = function () {
    var pw = $("pw").value;
    if (!pw) { SH.toast("اكتب الباسورد", "err"); return; }
    var b = $("loginBtn"); b.disabled = true; b.textContent = "بندخل…";
    login(pw).then(function (d) {
      saveSession(d); $("pw").value = ""; showPanel();
    }).catch(function (e) {
      $("loginMsg").innerHTML = '<div class="note err" style="margin-top:10px">' + SH.esc(e.message || "الدخول فشل") + '</div>';
    }).then(function () { b.disabled = false; b.textContent = "دخول"; });
  };
  $("pw").addEventListener("keydown", function (e) { if (e.key === "Enter") $("loginBtn").click(); });

  if (loadSession()) showPanel();
})();
