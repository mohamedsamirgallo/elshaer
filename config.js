/* ============================================================
   الشاعر — ملف الإعدادات الوحيد
   كل حاجة بتتغير من هنا: الأرقام، أقسام الموقع، بيانات الدخول.
   ============================================================ */
window.SH_CONFIG = {
  brand: "الشاعر",
  tagline: "خدمات الموبايل والآيفون",
  supabaseUrl: "https://hrmdlhxdswdoyovbocsq.supabase.co",
  supabaseKey: "sb_publishable_CBZB8GeEny_fHUPHmk2Blw_sN6UmS3U",
  adminEmail: "admin@elshaer.app",

  /* ================= الأرقام اللي لازم تتغير ================= */
  /* رقم واتساب الدعم — بكود الدولة وبدون + وبدون مسافات */
  whatsapp: "201000000000",            /* ← بدّل ده: مثال 201012345678 */

  payment: {
    vodafoneCash: "01000000000",        /* ← بدّل ده: رقم فودافون كاش */
    instaPay: "name@instapay",          /* ← بدّل ده: عنوان إنستا باي */
    usdt: "TXXXXXXXXXXXXXXXXXXXXXXXXX", /* ← بدّل ده: عنوان محفظة USDT */
    usdtNetwork: "TRC20"
  },
  /* =========================================================== */

  categories: [
    { id: "activation", name: "التفعيل والكريديدت", icon: "key" },
    { id: "tools",      name: "أدوات للإيجار",      icon: "wrench" },
    { id: "check",      name: "فحص آيفون وآيباد",   icon: "search" },
    { id: "iphone",     name: "خدمات آيفون",        icon: "phone" }
  ]
};
