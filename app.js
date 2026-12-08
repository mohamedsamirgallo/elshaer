/* ===== الشاعر — أدوات مشتركة ===== */
(function () {
  var C = window.SH_CONFIG;

  function api(path, opts) {
    opts = opts || {};
    var headers = { "apikey": C.supabaseKey, "Content-Type": "application/json" };
    headers["Authorization"] = "Bearer " + (opts.token || C.supabaseKey);
    if (opts.prefer) headers["Prefer"] = opts.prefer;
    return fetch(C.supabaseUrl + path, {
      method: opts.method || "GET",
      headers: headers,
      body: opts.body ? JSON.stringify(opts.body) : undefined
    }).then(function (res) {
      return res.text().then(function (t) {
        var data = null;
        if (t) { try { data = JSON.parse(t); } catch (e) { data = t; } }
        if (!res.ok) {
          var m = (data && (data.message || data.error_description || data.error || data.hint || data.msg)) || ("خطأ " + res.status);
          if (typeof data === "string" && data.length < 200) m = data;
          var err = new Error(m); err.status = res.status; throw err;
        }
        return data;
      });
    });
  }

  function money(n) {
    var v = Number(n || 0);
    return v.toLocaleString("en-US", { maximumFractionDigits: 2 }) + " ج.م";
  }

  function waNumber() { return String(C.whatsapp || "").replace(/[^0-9]/g, ""); }

  function waLink(text) {
    return "https://wa.me/" + waNumber() + "?text=" + encodeURIComponent(text || "");
  }

  function serviceWaLink(svc) {
    var lines = [
      "السلام عليكم، عايز أطلب من " + C.brand + ":",
      "• الخدمة: " + svc.name,
      "• السعر: " + money(svc.price),
      "• البيانات (" + (svc.field_label || "IMEI أو السيريال") + "): "
    ];
    return waLink(lines.join("\n"));
  }

  function supportWaLink() {
    return waLink("السلام عليكم، محتاج مساعدة في " + C.brand + ".");
  }

  function cat(id) {
    var cs = C.categories || [];
    for (var i = 0; i < cs.length; i++) if (cs[i].id === id) return cs[i];
    return { id: id, name: "خدمات تانية", icon: "chip" };
  }

  function icon(name) { return (window.SH_ICONS && window.SH_ICONS[name]) || (window.SH_ICONS && window.SH_ICONS.chip) || ""; }

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  var STATUS = {
    unpaid:    { label: "بانتظار الدفع", cls: "unpaid" },
    pending:   { label: "مستني تأكيد",   cls: "pending" },
    confirmed: { label: "تم التأكيد",    cls: "confirmed" },
    rejected:  { label: "مرفوض",         cls: "rejected" }
  };
  function statusMeta(s) { return STATUS[s] || { label: s || "—", cls: "pending" }; }

  function fmtDate(iso) {
    if (!iso) return "";
    var d = new Date(iso);
    if (isNaN(d.getTime())) return "";
    try {
      return d.toLocaleString("ar-EG-u-nu-latn", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
    } catch (e) { return d.toISOString().slice(0, 16).replace("T", " "); }
  }

  var toastTimer;
  function toast(msg, type) {
    var el = document.getElementById("toast");
    if (!el) { el = document.createElement("div"); el.id = "toast"; el.className = "toast"; document.body.appendChild(el); }
    el.textContent = msg;
    el.className = "toast show " + (type || "");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.className = "toast " + (type || ""); }, 2600);
  }

  function copy(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () { toast("اتنسخ", "ok"); },
        function () { fallbackCopy(text); });
    }
    fallbackCopy(text);
  }
  function fallbackCopy(text) {
    var ta = document.createElement("textarea");
    ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select();
    try { document.execCommand("copy"); toast("اتنسخ", "ok"); } catch (e) { toast("مش قادر أنسخ", "err"); }
    document.body.removeChild(ta);
  }

  function qs(name) {
    var m = new RegExp("[?&]" + name + "=([^&]*)").exec(location.search);
    return m ? decodeURIComponent(m[1].replace(/\+/g, " ")) : "";
  }

  window.SH = {
    cfg: C, api: api, money: money, waLink: waLink, serviceWaLink: serviceWaLink,
    supportWaLink: supportWaLink, cat: cat, icon: icon, esc: esc, statusMeta: statusMeta,
    fmtDate: fmtDate, toast: toast, copy: copy, qs: qs
  };
})();
