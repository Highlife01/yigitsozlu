import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";
import {
  getAuth,
  GoogleAuthProvider,
  EmailAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  reauthenticateWithCredential,
  updatePassword,
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js";
import {
  getFirestore,
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  orderBy,
  limit,
  onSnapshot,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js";
import { getFunctions, httpsCallable } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-functions.js";
import {
  getMailInboxUnreadCount,
  triggerAutoMailSyncOnce,
  renderSafirMailView,
  bindSafirMailEvents
} from "./safirmail.js?v=20261229r";
import {
  TM_STEPS,
  calcAppProgress,
  getAppCriticalDate,
  makeSeedApplications,
  renderApplicationsList,
  renderApplicationDetail,
  openNewTrademarkWizard,
  buildA4ApplicationHtml
} from "./trademark-manager.js?v=20261229j";

const FIREBASE_CONFIG = {
  apiKey: "AIzaSyAQFKOvkkd_zaRF36f0m3ee3mbeOv7UDXo",
  authDomain: "markapatent-68356.firebaseapp.com",
  projectId: "markapatent-68356",
  storageBucket: "markapatent-68356.firebasestorage.app",
  messagingSenderId: "71912524429",
  appId: "1:71912524429:web:23835e6973166604d870c4",
  measurementId: "G-6M7BTNVT2E"
};

const PRIMARY_SUPERADMIN_EMAIL = "cebrailkara@gmail.com";
const STORE_KEY = "oy_ip_suite_v2";
const BLOG_STORE_KEY = "yigitsozlu_blog_posts_v1";
const DAY_MS = 86400000;

const PIPELINE_STATUSES = [
  { id: "new", label: "Yeni Başvuru", badge: "pill" },
  { id: "research", label: "Ön Araştırma", badge: "pill-gold" },
  { id: "quoted", label: "Teklif Gönderildi", badge: "pill-teal" },
  { id: "filed", label: "Başvuru Yapıldı", badge: "pill" },
  { id: "bulletin", label: "Bülten Takibinde", badge: "pill-gold" },
  { id: "won", label: "Tescil Edildi", badge: "pill-green" },
  { id: "lost", label: "Olumsuz / İptal", badge: "pill-red" }
];

const QUOTE_STATUSES = ["Taslak", "Gönderildi", "Ödeme Bekliyor", "Tahsil Edildi"];

const TOPIC_LABELS = {
  marka: "Marka Tescili ve İtiraz",
  patent: "Patent / Faydalı Model",
  tasarim: "Endüstriyel Tasarım",
  telif: "Telif ve Haksız Rekabet",
  arabuluculuk: "Arabuluculuk",
  diger: "Diğer Hukuki Konular"
};

const PORTFOLIO_STAGES = [
  "Şekli İnceleme",
  "Bülten Yayımı (2 Ay)",
  "İtiraz / Karşı Görüş",
  "Tescil Bekliyor",
  "Tescilli",
  "Yenileme Yaklaşıyor"
];

const COVER_THEMES = [
  { key: "cobalt", label: "Petrol & Altın" },
  { key: "obsidian", label: "Koyu Çam" },
  { key: "teal", label: "Zümrüt" },
  { key: "indigo", label: "Derin Teal" },
  { key: "slate", label: "Arduvaz" },
  { key: "bronze", label: "Bronz" }
];

const QUICK_TAGS = ["Acil", "Marka", "Patent", "Bülten İtirazı", "Kurumsal", "Tekrar Ara", "WhatsApp"];

const DEFAULT_TEMPLATES = [
  {
    id: "tpl_first",
    name: "İlk Dönüş ve Ön İnceleme",
    subject: "Av. Oğuz Yiğitsözlü — Başvurunuz Hakkında",
    body: "Sayın {{AD}},\n\nİletişiminiz {{REF}} bize ulaştı. Kayıt ve menfaat çatışması kontrolü tamamlandıktan sonra ayrıntılı değerlendirmemizi paylaşacağız.\n\nSaygılarımla,\nAv. Oğuz Yiğitsözlü\n0322 352 55 45"
  },
  {
    id: "tpl_research",
    name: "Marka Ön Araştırma Raporu",
    subject: "Marka Benzerlik Araştırması Özeti",
    body: "Sayın {{AD}},\n\nTalep ettiğiniz işaret için ilgili Nice sınıfları kapsamında ön benzerlik taraması tamamlanmıştır. Uygun olduğunuzda görüşme planlayarak başvuru stratejisini netleştirebiliriz.\n\nSaygılarımla,\nAv. Oğuz Yiğitsözlü"
  },
  {
    id: "tpl_bulletin",
    name: "Resmi Bülten İtiraz Uyarısı (2 Ay)",
    subject: "Önemli Süre Bildirimi — Marka Bülten Takibi",
    body: "Sayın {{AD}},\n\nBülten izleme kapsamında markanıza benzer olabilecek bir başvuru tespit edilmiştir. 6769 s. SMK m. 18 uyarınca 2 aylık yasal itiraz süresi bulunduğundan en kısa sürede dönüşünüzü rica ederiz.\n\nSaygılarımla,\nAv. Oğuz Yiğitsözlü"
  },
  {
    id: "tpl_renewal",
    name: "10 Yıllık Yenileme Hatırlatması",
    subject: "Marka Tescil Yenileme Süresi Hatırlatması",
    body: "Sayın {{AD}},\n\nTescilli markanızın 10 yıllık koruma süresi yaklaşmaktadır. Hak kaybı yaşanmaması için yenileme talebi ve resmi harç sürecini başlatabiliriz.\n\nSaygılarımla,\nAv. Oğuz Yiğitsözlü"
  },
  {
    id: "tpl_mediation",
    name: "Arabuluculuk İlk Oturum Daveti",
    subject: "Arabuluculuk Oturum Bilgisi — Sicil 5110",
    body: "Sayın {{AD}},\n\n6325 s. HUAK kapsamında yürütülecek arabuluculuk ilk oturumu için tarih ve saat bilgisini teyit etmenizi rica ederiz.\n\nSaygılarımla,\nArb. Av. Oğuz Yiğitsözlü"
  }
];

const VIEW_TITLES = {
  overview: "Genel Bakış",
  applications: "Marka Başvuruları",
  appDetail: "Başvuru Detayı",
  bulletin: "Bülten & Marka Arama",
  inbox: "Gelen Kutusu",
  crm: "CRM Panosu",
  clients: "Müvekkiller",
  portfolio: "Dosya Portföyü",
  deadlines: "Süre ve Takvim",
  finance: "Teklif ve Harç",
  safirmail: "SafirMail (Posta)",
  emails: "Şablon ve İmza",
  cms: "Blog ve SSS",
  seo: "SEO ve GEO Skoru",
  access: "Yetki ve Güvenlik",
  notifications: "Bildirimler",
  settings: "Ayarlar ve Yedek"
};

const VIEW_HASH_MAP = {
  overview: "genel-bakis",
  applications: "marka-basvurulari",
  bulletin: "bulten-arama",
  inbox: "gelen-kutusu",
  crm: "crm",
  clients: "muvekkiller",
  portfolio: "portfoy",
  deadlines: "sure-takvim",
  finance: "teklif-harc",
  safirmail: "safirmail",
  emails: "eposta-imza",
  cms: "blog-sss",
  seo: "seo-geo",
  access: "yetki-guvenlik",
  notifications: "bildirimler",
  settings: "ayarlar"
};

const ROLE_LABELS = {
  superadmin: "Süperadmin",
  admin: "Yönetici",
  editor: "Editör",
  local: "Yerel"
};

function escapeHtml(v) {
  return String(v ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function dateOffset(days) {
  return new Date(Date.now() + days * DAY_MS).toISOString().slice(0, 10);
}

function daysFromToday(isoDate) {
  if (!isoDate) return null;
  const d = new Date(String(isoDate).slice(0, 10) + "T00:00:00");
  if (!Number.isFinite(d.getTime())) return null;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((d.getTime() - today.getTime()) / DAY_MS);
}

function formatDate(iso) {
  if (!iso) return "—";
  const parts = String(iso).slice(0, 10).split("-");
  return parts.length === 3 ? `${parts[2]}.${parts[1]}.${parts[0]}` : String(iso);
}

function formatDateTime(val, fallbackIso = "") {
  const ms = toTimestampMs(val);
  if (ms) {
    return new Date(ms).toLocaleString("tr-TR", {
      day: "2-digit", month: "2-digit", year: "numeric",
      hour: "2-digit", minute: "2-digit"
    });
  }
  return formatDate(fallbackIso);
}

function toTimestampMs(val) {
  if (!val) return 0;
  if (typeof val.toMillis === "function") return val.toMillis();
  if (typeof val.seconds === "number") return val.seconds * 1000;
  const ms = new Date(val).getTime();
  return Number.isFinite(ms) ? ms : 0;
}

function money(val) {
  return `₺${Number(val || 0).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function phoneClean(raw) {
  const digits = String(raw || "").replace(/\D/g, "");
  if (digits.startsWith("0") && digits.length === 11) return "90" + digits.slice(1);
  if (digits.length === 10) return "90" + digits;
  return digits;
}

function slugifyTr(title) {
  return String(title || "")
    .replace(/[çÇ]/g, "c")
    .replace(/[ğĞ]/g, "g")
    .replace(/[ıİI]/g, "i")
    .replace(/[öÖ]/g, "o")
    .replace(/[şŞ]/g, "s")
    .replace(/[üÜ]/g, "u")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80) || ("yazi-" + Date.now());
}

function estimateReadTime(content) {
  const words = String(content || "").trim().split(/\s+/).filter(Boolean).length;
  return `${Math.max(1, Math.round(words / 185))} dk`;
}

function slaInfo(isoDate) {
  const d = daysFromToday(isoDate);
  if (d === null) return { text: "Yeni", cls: "pill-muted" };
  const age = Math.abs(d);
  if (age <= 1) return { text: "≤ 24 saat", cls: "pill-green" };
  if (age <= 2) return { text: `${age} gün`, cls: "pill-gold" };
  return { text: `${age} gün bekliyor`, cls: "pill-red" };
}

function makeSeedState() {
  return {
    isSampleSeeded: true,
    leads: [
      {
        id: "lead-1", ref: "OY-2601", fullName: "Örnek Başvuru — Çukurova Gıda Ltd.",
        contact: "0500 000 00 01", city: "Adana", topic: "marka", priority: "urgent",
        status: "new", unread: true, tags: ["Marka", "Bülten İtirazı"],
        message: "Sınıf 29 ve 30 için benzer marka yayını hakkında 2 aylık itiraz değerlendirmesi (örnek kayıt).",
        notes: [{ text: "Ön inceleme dosyası açıldı (örnek not).", at: dateOffset(-1) }],
        createdAt: dateOffset(-1)
      },
      {
        id: "lead-2", ref: "OY-2602", fullName: "Örnek Başvuru — Güney Makine A.Ş.",
        contact: "ornek@example.com", city: "Mersin", topic: "patent", priority: "high",
        status: "research", unread: true, tags: ["Patent", "Kurumsal"],
        message: "Otomasyon düzeneği için ulusal patent / faydalı model uygunluk incelemesi (örnek kayıt).",
        notes: [], createdAt: dateOffset(-4)
      },
      {
        id: "lead-3", ref: "OY-2603", fullName: "Örnek Başvuru — Toros Tekstil",
        contact: "0500 000 00 03", city: "Adana", topic: "tasarim", priority: "normal",
        status: "quoted", unread: false, tags: ["Kurumsal"],
        message: "Yeni sezon ambalaj ve ürün formu için çoklu tasarım başvurusu (örnek kayıt).",
        notes: [], createdAt: dateOffset(-9)
      },
      {
        id: "lead-4", ref: "OY-2604", fullName: "Örnek Başvuru — İş Hukuku Dosyası",
        contact: "0500 000 00 04", city: "Gaziantep", topic: "arabuluculuk", priority: "normal",
        status: "filed", unread: false, tags: ["Tekrar Ara"],
        message: "Dava şartı iş hukuku arabuluculuğu ilk oturum planlaması (örnek kayıt).",
        notes: [], createdAt: dateOffset(-16)
      },
      {
        id: "lead-5", ref: "OY-2605", fullName: "Örnek Başvuru — Seyhan Yazılım",
        contact: "0500 000 00 05", city: "Adana", topic: "marka", priority: "normal",
        status: "won", unread: false, tags: ["Marka"],
        message: "Sınıf 09, 38, 42 ulusal marka tescili tamamlandı (örnek kayıt).",
        notes: [], createdAt: dateOffset(-42)
      }
    ],
    portfolio: [
      {
        id: "pf-1", fileNo: "2026/00101", title: "Örnek Marka Dosyası A", client: "Örnek Müvekkil Ltd.",
        type: "Marka", classes: "29, 30, 35", stage: "Bülten Yayımı (2 Ay)",
        filingDate: dateOffset(-95), deadlineDate: dateOffset(12), renewalDate: dateOffset(3550), notes: "Bülten takip uyarısı aktif."
      },
      {
        id: "pf-2", fileNo: "2025/04412", title: "Örnek Faydalı Model B", client: "Örnek Sanayi A.Ş.",
        type: "Faydalı Model", classes: "IPC B65G", stage: "Şekli İnceleme",
        filingDate: dateOffset(-180), deadlineDate: dateOffset(42), renewalDate: dateOffset(3470), notes: "Araştırma raporu bekleniyor."
      },
      {
        id: "pf-3", fileNo: "2017/08821", title: "Örnek Tescilli Marka C", client: "Örnek Tekstil",
        type: "Marka", classes: "24, 25", stage: "Yenileme Yaklaşıyor",
        filingDate: "2017-01-20", deadlineDate: dateOffset(22), renewalDate: "2027-01-20", notes: "Müvekkile yenileme hatırlatması gönderilecek."
      },
      {
        id: "pf-4", fileNo: "2024/01980", title: "Örnek Endüstriyel Tasarım D", client: "Örnek Ambalaj",
        type: "Tasarım", classes: "Locarno 09-01", stage: "Tescilli",
        filingDate: "2024-03-11", deadlineDate: "", renewalDate: "2029-03-11", notes: ""
      }
    ],
    reminders: [
      { id: "rem-1", title: "Arabuluculuk İlk Oturum (Örnek)", type: "Arabuluculuk", date: dateOffset(5), note: "Seyhan ofis görüşme odası." },
      { id: "rem-2", title: "Geri Arama — Toros Tekstil (Örnek)", type: "Geri Arama", date: dateOffset(2), note: "Çoklu tasarım teklif teyidi." }
    ],
    quotes: [
      {
        id: "q-1", no: "TKL-2601", client: "Örnek Müvekkil Ltd.",
        subject: "Marka Ön Araştırma ve 3 Sınıf Başvuru",
        officialFee: 6800, attorneyFee: 14500, includeVat: true, status: "Ödeme Bekliyor", date: dateOffset(-5)
      },
      {
        id: "q-2", no: "TKL-2602", client: "Örnek Sanayi A.Ş.",
        subject: "Bülten Yayını İtiraz Dosyası",
        officialFee: 1950, attorneyFee: 9500, includeVat: true, status: "Tahsil Edildi", date: dateOffset(-18)
      }
    ],
    emails: [
      { id: "em-1", to: "ornek@example.com", subject: "Marka Benzerlik Araştırması Özeti", ref: "OY-2602", date: dateOffset(-3) }
    ],
    templates: DEFAULT_TEMPLATES.map((t) => ({ ...t })),
    cloudPosts: [],
    faqs: [
      { id: "f-1", q: "Marka tescil koruması kaç yıl sürer?", a: "Başvuru tarihinden itibaren 10 yıl sürer ve her 10 yılda bir yenilenebilir (6769 s. SMK m. 23).", status: "Yayında" },
      { id: "f-2", q: "Yayımlanan bir markaya itiraz süresi ne kadardır?", a: "Resmi Marka Bülteni’nde yayım tarihinden itibaren 2 aydır (SMK m. 18).", status: "Yayında" }
    ],
    admins: [],
    applications: makeSeedApplications(dateOffset),
    bulletinIndex: [],
    audit: [
      { at: new Date().toLocaleString("tr-TR"), actor: "Sistem", action: "Örnek önizleme verileri yüklendi." }
    ],
    settings: {
      officeName: "Yiğitsözlü Marka Patent ve Hukuk Bürosu",
      lawyerName: "Av. Oğuz Yiğitsözlü",
      address: "Kayalıbağ Mah. İnönü Cad. Günep Plaza Kat: 1 No: 103, Seyhan, Adana",
      phone: "0322 352 55 45",
      email: "info@yigitsozlupatent.com",
      hours: "",
      barNo: "2292",
      tbbNo: "60397",
      mediationNo: "5110",
      vatRate: 20,
      urgentDays: 30,
      soundEnabled: true,
      autoReply: false,
      postsAuthoritative: false
    },
    widgets: {
      showFunnel: true,
      showCities: true,
      showTrend: true
    }
  };
}

function makeEmptyCloudState() {
  const base = makeSeedState();
  return {
    ...base,
    isSampleSeeded: false,
    leads: [],
    portfolio: [],
    reminders: [],
    quotes: [],
    emails: [],
    cloudPosts: [],
    faqs: [],
    admins: [],
    applications: [],
    bulletinIndex: [],
    mailMessages: [],
    mailFolders: [],
    mailContacts: [],
    mailRules: [],
    mailDrafts: [],
    mailSettings: {},
    mailSyncState: {},
    mailAutoReplyState: {},
    audit: []
  };
}

function loadLocalState() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORE_KEY) || "null");
    if (raw && Array.isArray(raw.leads)) {
      const def = makeSeedState();
      return {
        ...def,
        ...raw,
        settings: { ...def.settings, ...(raw.settings || {}) },
        widgets: { ...def.widgets, ...(raw.widgets || {}) },
        templates: Array.isArray(raw.templates) && raw.templates.length ? raw.templates : def.templates,
        reminders: Array.isArray(raw.reminders) ? raw.reminders : [],
        applications: Array.isArray(raw.applications) ? raw.applications : def.applications,
        admins: Array.isArray(raw.admins) ? raw.admins : []
      };
    }
  } catch {}
  const seeded = makeSeedState();
  saveLocalState(seeded);
  return seeded;
}

function saveLocalState(s) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(s)); } catch {}
}

function readSharedBlogPosts() {
  try {
    const saved = JSON.parse(localStorage.getItem(BLOG_STORE_KEY) || "null");
    if (Array.isArray(saved)) return saved;
  } catch {}
  return Array.isArray(window.DEFAULT_BLOG_POSTS) ? window.DEFAULT_BLOG_POSTS.map((p) => ({ ...p })) : [];
}

function buildSignatureHtml(s) {
  const emailLine = s.email
    ? `<br><strong style="color:#1a4585;">E:</strong> <a href="mailto:${escapeHtml(s.email)}" style="color:#184d9a;text-decoration:none;font-weight:600;">${escapeHtml(s.email)}</a>`
    : "";
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="540" bgcolor="#ffffff" style="max-width:540px;width:100%;border-collapse:collapse;background:#ffffff;font-family:'Segoe UI',Arial,sans-serif;color:#0a2026;border:1px solid #d5e0e0;border-radius:12px;"><tr><td colspan="2" height="4" bgcolor="#1a4585" style="background:linear-gradient(90deg,#1a4585 0%,#1a4585 68%,#c2410c 68%,#c2410c 100%);font-size:0;line-height:0;">&nbsp;</td></tr><tr><td width="4" bgcolor="#c2410c" style="width:4px;background:#c2410c;font-size:0;line-height:0;">&nbsp;</td><td style="padding:16px 20px;"><div style="font-size:17px;font-weight:800;color:#1a4585;line-height:1.2;">${escapeHtml(s.lawyerName)}</div><div style="font-size:12px;font-weight:700;color:#184d9a;margin-top:3px;">Marka ve Patent Vekili • Uzman Arabulucu</div><div style="font-size:11px;color:#536b72;margin-top:2px;">Adana Barosu ${escapeHtml(s.barNo)} • TBB ${escapeHtml(s.tbbNo)} • Arabuluculuk ${escapeHtml(s.mediationNo)}</div><div style="margin-top:10px;padding-top:10px;border-top:1px solid #d5e0e0;font-size:12px;line-height:1.65;color:#2c434a;"><strong style="color:#1a4585;">T:</strong> <a href="tel:${escapeHtml(phoneClean(s.phone))}" style="color:#1a4585;text-decoration:none;font-weight:600;">${escapeHtml(s.phone)}</a>${emailLine}<br><strong style="color:#1a4585;">W:</strong> <a href="https://www.yigitsozlupatent.com" style="color:#1a4585;text-decoration:none;font-weight:600;">www.yigitsozlupatent.com</a><br><strong style="color:#1a4585;">Adres:</strong> ${escapeHtml(s.address)}</div></td></tr></table>`;
}

function playChime() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(587.33, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain); gain.connect(ctx.destination);
    osc.start(); osc.stop(ctx.currentTime + 0.36);
  } catch {}
}

function notifyDesktop(title, body) {
  try {
    if ("Notification" in window && Notification.permission === "granted") {
      new Notification(title, { body });
    }
  } catch {}
}

function mapAuthError(err) {
  const code = err?.code || "";
  if (code === "auth/invalid-credential" || code === "auth/wrong-password" || code === "auth/user-not-found") {
    return "E-posta veya şifre hatalı.";
  }
  if (code === "auth/invalid-email") return "Geçerli bir e-posta adresi girin.";
  if (code === "auth/too-many-requests") return "Çok fazla deneme yapıldı. Lütfen birkaç dakika bekleyin.";
  if (code === "auth/user-disabled") return "Bu hesap devre dışı bırakılmış.";
  if (code === "auth/popup-closed-by-user") return "Google giriş penceresi kapatıldı.";
  if (code === "auth/network-request-failed") return "Ağ bağlantısı kurulamadı. İnternet bağlantınızı kontrol edin.";
  if (code === "auth/requires-recent-login") return "Güvenlik için lütfen mevcut şifrenizi doğrulayın veya tekrar giriş yapın.";
  if (code === "auth/weak-password") return "Yeni şifre en az 6 karakter olmalıdır.";
  return "Giriş işlemi tamamlanamadı. Bilgilerinizi ve bağlantınızı kontrol edin.";
}

const fbApp = getApps().length ? getApp() : initializeApp(FIREBASE_CONFIG);
const auth = getAuth(fbApp);
const functionsClient = getFunctions(fbApp, "europe-west1");
auth.languageCode = "tr";

function buildMailCtx() {
  return {
    state,
    mode,
    isAdmin: isAdminRole,
    soundEnabled: () => Boolean(state.settings?.soundEnabled),
    playChime,
    notifyDesktop,
    toast,
    openModal,
    closeModal,
    render,
    renderIfMail: () => { if (activeView === "safirmail") render(); else updateSidebarBadges(); },
    callFn: (name, data) => httpsCallable(functionsClient, name)(data),
    saveDoc: (col, id, data, merge = false) => mode === "cloud"
      ? setDoc(doc(db, col, id), data, { merge }).catch((err) => toast(`Kaydetme hatası: ${err?.message}`, true))
      : Promise.resolve(toast("Canlı kayıt için Firebase girişi gerekli.", true)),
    deleteDocByPath: (col, id) => mode === "cloud"
      ? deleteDoc(doc(db, col, id)).catch((err) => toast(`Silme hatası: ${err?.message}`, true))
      : Promise.resolve()
  };
}
const db = getFirestore(fbApp);
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

let mode = "local";
let currentUser = null;
let currentRole = "local"; // "superadmin" | "admin" | "editor" | "local"
let currentClaims = {};
let state = loadLocalState();
let activeView = "overview";
let rangeFilter = "all";
let crmMode = "kanban";
let crmSearch = "";
let inboxFilter = "active";
let inboxSearch = "";
let selectedLeadId = state.leads[0]?.id || null;
let bulkSelected = new Set();
let pfFilterType = "all";
let pfSearch = "";
let cmsSearch = "";
let cmsStatusFilter = "all";
let tmSearch = "";
let tmStepFilter = "all";
let selectedTmId = null;
let selectedTmStep = null;
let bulletinSearch = "";
let bulletinClass = "";
let deadlineRange = 60;
let unsubs = [];
let seenSubmissions = new Set();
let submissionsLoadedOnce = false;
let pendingRender = false;
let isExplicitSignOut = false;

const $ = (id) => document.getElementById(id);

const isSuperAdminRole = () => mode === "cloud" && currentRole === "superadmin";
const isAdminRole = () => mode === "local" || currentRole === "superadmin" || currentRole === "admin";
const canManageContent = () => mode === "local" || ["superadmin", "admin", "editor"].includes(currentRole);

function toast(msg, isErr = false) {
  const el = $("toast");
  if (!el) return;
  el.textContent = msg;
  el.className = "toast show" + (isErr ? " err" : "");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => { el.className = "toast"; }, 3200);
}

function logAudit(action) {
  const entry = {
    at: new Date().toLocaleString("tr-TR"),
    actor: currentUser?.email || "Yerel Önizleme",
    action
  };
  state.audit.unshift(entry);
  state.audit = state.audit.slice(0, 100);
  if (mode === "local") saveLocalState(state);
  else addDoc(collection(db, "auditLogs"), { ...entry, createdAt: serverTimestamp() }).catch(() => {});
}

function persist() {
  if (mode === "local") saveLocalState(state);
  updateSidebarBadges();
}

function urgentDeadlineCount() {
  const thresh = Number(state.settings.urgentDays || 30);
  const pfCount = state.portfolio.filter((p) => { const d = daysFromToday(p.deadlineDate || p.renewalDate); return d !== null && d <= thresh; }).length;
  const remCount = state.reminders.filter((r) => { const d = daysFromToday(r.date); return d !== null && d <= thresh; }).length;
  const tmCount = (state.applications || []).filter((a) => getAppCriticalDate(a, daysFromToday).some((c) => c.days <= thresh && c.days >= -30)).length;
  return pfCount + remCount + tmCount;
}

function updateSidebarBadges() {
  const unread = state.leads.filter((l) => l.unread && l.status !== "lost").length;
  const urgent = urgentDeadlineCount();
  const activeTm = (state.applications || []).filter((a) => Number(a.currentStep || 1) < 6).length;
  const uEl = $("sbUnread"); if (uEl) { uEl.hidden = unread === 0; uEl.textContent = String(unread); }
  const tbU = $("tbUnreadBadge"); if (tbU) { tbU.hidden = unread === 0; tbU.textContent = String(unread); }
  const tbInbox = $("tbInboxBtn"); if (tbInbox) tbInbox.classList.toggle("has-unread", unread > 0);
  const tmEl = $("sbAppsCount"); if (tmEl) { tmEl.hidden = activeTm === 0; tmEl.textContent = String(activeTm); }
  const pEl = $("sbPortfolioCount"); if (pEl) { pEl.hidden = state.portfolio.length === 0; pEl.textContent = String(state.portfolio.length); }
  const sEl = $("sbUrgent"); if (sEl) { sEl.hidden = urgent === 0; sEl.textContent = String(urgent); }
  const aEl = $("sbAdminsCount"); if (aEl) { aEl.hidden = !state.admins.length; aEl.textContent = String(state.admins.length); }
  const mailUnread = getMailInboxUnreadCount(state);
  const mEl = $("sbMailUnread"); if (mEl) { mEl.hidden = mailUnread === 0; mEl.textContent = String(mailUnread); }
}

function applyRoleBadges() {
  const sbRole = $("sbRoleBadge");
  const tbRole = $("tbRole");
  const label = ROLE_LABELS[currentRole] || "Yerel";
  const cls = `role-badge role-${currentRole}`;
  if (sbRole) { sbRole.textContent = label; sbRole.className = cls; }
  if (tbRole) { tbRole.textContent = label; tbRole.className = `${cls} hide-sm`; tbRole.hidden = mode !== "cloud"; }

  const tbInbox = $("tbInboxBtn");
  if (tbInbox) tbInbox.hidden = mode === "cloud" && currentRole === "editor";
  const adminOnlyViews = new Set(["applications", "appDetail", "bulletin", "safirmail", "inbox", "crm", "clients", "portfolio", "deadlines", "finance", "emails", "settings"]);
  document.querySelectorAll(".sb-btn").forEach((btn) => {
    const v = btn.dataset.view;
    if (mode === "cloud" && currentRole === "editor") {
      btn.hidden = adminOnlyViews.has(v);
    } else {
      btn.hidden = false;
    }
  });
}

function statusMeta(id) { return PIPELINE_STATUSES.find((s) => s.id === id) || PIPELINE_STATUSES[0]; }

function quoteTotal(q) {
  const official = Number(q.officialFee || 0);
  const attorney = Number(q.attorneyFee || 0);
  const vat = q.includeVat ? attorney * (Number(state.settings.vatRate || 20) / 100) : 0;
  return { official, attorney, vat, grand: official + attorney + vat };
}

function filterByRange(items, dateKey = "createdAt") {
  if (rangeFilter === "all") return items;
  const days = rangeFilter === "7d" ? 7 : rangeFilter === "30d" ? 30 : 365;
  const cutoff = Date.now() - days * DAY_MS;
  return items.filter((item) => {
    const val = item[dateKey]; if (!val) return true;
    const ms = toTimestampMs(val);
    return ms ? ms >= cutoff : true;
  });
}

function downloadFile(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a"); a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

function csvDownload(filename, headers, rows) {
  const esc = (c) => `"${String(c ?? "").replaceAll('"', '""')}"`;
  const csv = "\uFEFF" + [headers.map(esc).join(";"), ...rows.map((r) => r.map(esc).join(";"))].join("\n");
  downloadFile(filename, csv, "text/csv;charset=utf-8;");
  toast(`${filename} indirildi.`);
}

function exportIcs(title, isoDate, note) {
  const dt = String(isoDate).replaceAll("-", "");
  const ics = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Yigitsozlu//IPSuite//TR", "BEGIN:VEVENT",
    `UID:${Date.now()}@yigitsozlu`, `DTSTART;VALUE=DATE:${dt}`,
    `SUMMARY:${title.replace(/\r?\n/g, " ")}`, `DESCRIPTION:${String(note || "").replace(/\r?\n/g, " ")}`,
    "END:VEVENT", "END:VCALENDAR"
  ].join("\r\n");
  downloadFile(`sure-${dt}.ics`, ics, "text/calendar;charset=utf-8;");
  toast("Takvim dosyası (.ics) indirildi.");
}

function openModal(title, bodyHtml, onMount) {
  const root = $("modalRoot"), box = $("modalBox");
  box.innerHTML = `<div class="modal-head"><h2 style="font-size:18px;color:var(--petrol);">${escapeHtml(title)}</h2><button type="button" class="btn btn-outline btn-sm" data-close-modal>Kapat</button></div>${bodyHtml}`;
  root.hidden = false;
  box.querySelector("[data-close-modal]").addEventListener("click", closeModal);
  if (onMount) onMount(box);
}

function closeModal() {
  $("modalRoot").hidden = true;
  $("modalBox").innerHTML = "";
  if (pendingRender) {
    pendingRender = false;
    render();
  }
}

function demoBannerHtml() {
  if (mode === "cloud" || !state.isSampleSeeded) return "";
  return `<div class="demo-banner"><span><strong>Yerel Önizleme (ÖRNEK VERİ):</strong> Değişiklikler bu tarayıcıda saklanır. Gerçek bulut senkronu için Firebase Auth ile giriş yapın.</span><button type="button" class="btn btn-outline btn-sm" id="clearSampleBtn">Örnek Verileri Temizle</button></div>`;
}

function scheduleSnapshotRender() {
  updateSidebarBadges();
  const modalOpen = $("modalRoot") && !$("modalRoot").hidden;
  const active = document.activeElement;
  const isTyping = active && $("content")?.contains(active) && ["INPUT", "TEXTAREA", "SELECT"].includes(active.tagName);
  if (modalOpen || isTyping) {
    pendingRender = true;
    return;
  }
  render();
}

function renderOverview() {
  const leads = filterByRange(state.leads, "createdAt");
  const openLeads = leads.filter((l) => l.status !== "won" && l.status !== "lost");
  const urgentCount = urgentDeadlineCount();
  const pendingFees = state.quotes.filter((q) => q.status === "Ödeme Bekliyor" || q.status === "Gönderildi").reduce((sum, q) => sum + quoteTotal(q).grand, 0);

  const r = 48, circ = 2 * Math.PI * r;
  const segments = [
    { label: "Yeni / Araştırma", count: leads.filter((l) => l.status === "new" || l.status === "research").length, color: "#1a4585" },
    { label: "Teklif / Başvuru", count: leads.filter((l) => ["quoted", "filed", "bulletin"].includes(l.status)).length, color: "#c2410c" },
    { label: "Tescil Edildi", count: leads.filter((l) => l.status === "won").length, color: "#15803d" },
    { label: "Olumsuz", count: leads.filter((l) => l.status === "lost").length, color: "#b8c8c8" }
  ];
  const total = Math.max(1, leads.length);
  let offset = 0;
  const arcs = segments.filter((s) => s.count > 0).map((s) => {
    const len = (s.count / total) * circ;
    const svg = `<circle cx="64" cy="64" r="${r}" fill="none" stroke="${s.color}" stroke-width="18" stroke-dasharray="${len.toFixed(1)} ${circ.toFixed(1)}" stroke-dashoffset="${(-offset).toFixed(1)}" transform="rotate(-90 64 64)"/>`;
    offset += len; return svg;
  }).join("");

  const funnelSteps = [
    { label: "Gelen Başvuru", count: state.leads.length },
    { label: "Ön Araştırma+", count: state.leads.filter((l) => !["new", "lost"].includes(l.status)).length },
    { label: "Teklif / Süreç", count: state.leads.filter((l) => ["quoted", "filed", "bulletin", "won"].includes(l.status)).length },
    { label: "Tescil Tamam", count: state.leads.filter((l) => l.status === "won").length }
  ];
  const maxFunnel = Math.max(1, funnelSteps[0].count);

  const cityMap = {};
  leads.forEach((l) => { const c = l.city || "Belirtilmedi"; cityMap[c] = (cityMap[c] || 0) + 1; });
  const cities = Object.entries(cityMap).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const maxCity = Math.max(1, ...cities.map((c) => c[1]));

  const topicCounts = Object.entries(TOPIC_LABELS).map(([k, label]) => ({ label, count: leads.filter((l) => l.topic === k).length })).filter((x) => x.count > 0);
  const maxTopic = Math.max(1, ...topicCounts.map((t) => t.count));

  const months = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(); d.setMonth(d.getMonth() - i);
    const key = d.toISOString().slice(0, 7);
    months.push({ lbl: d.toLocaleDateString("tr-TR", { month: "short" }), count: state.leads.filter((l) => String(l.createdAt || "").startsWith(key)).length });
  }
  const maxM = Math.max(1, ...months.map((m) => m.count));

  return `
    ${demoBannerHtml()}
    <div class="exec-hero">
      <div>
        <h2>${escapeHtml(state.settings.lawyerName)} — Komuta Merkezi</h2>
        <p>${new Date().toLocaleDateString("tr-TR", { weekday: "long", day: "numeric", month: "long", year: "numeric" })} • ${urgentCount} kritik süre, ${state.leads.filter((l) => l.unread).length} okunmamış talep${isSuperAdminRole() ? " • Süperadmin oturumu aktif" : ""}.</p>
      </div>
      <div class="exec-hero__actions">
        <button type="button" class="btn btn-gold btn-sm" id="heroAddTm">+ Marka Başvurusu</button>
        <button type="button" class="btn btn-outline btn-sm" style="background:rgba(255,255,255,0.08);border-color:rgba(255,255,255,0.22);color:#fff;" id="heroAddLead">+ Talep</button>
        <button type="button" class="btn btn-outline btn-sm" style="background:rgba(255,255,255,0.08);border-color:rgba(255,255,255,0.22);color:#fff;" id="heroAddPf">+ Dosya</button>
        <button type="button" class="btn btn-outline btn-sm" style="background:rgba(255,255,255,0.08);border-color:rgba(255,255,255,0.22);color:#fff;" id="heroAddQuote">+ Teklif</button>
        ${isSuperAdminRole() ? `<button type="button" class="btn btn-outline btn-sm" style="background:rgba(255,150,54,0.18);border-color:rgba(255,150,54,0.52);color:#ffedd5;" data-go="access">Yetki Paneli</button>` : ""}
      </div>
    </div>

    <div class="page-head">
      <div><h1>Genel Bakış</h1><p>Dönem bazlı CRM performansı, sınai mülkiyet süreleri ve tahsilat özeti.</p></div>
      <div class="head-actions">
        <div class="range-pills">
          ${[["7d", "7 Gün"], ["30d", "30 Gün"], ["365d", "Bu Yıl"], ["all", "Tümü"]].map(([k, lbl]) =>
            `<button type="button" class="r-pill ${rangeFilter === k ? "active" : ""}" data-range="${k}">${lbl}</button>`
          ).join("")}
        </div>
        <button type="button" class="btn btn-outline btn-sm" id="customizeWidgetsBtn">Görünüm</button>
        <button type="button" class="btn btn-outline btn-sm" id="exportOverviewCsv">CSV</button>
      </div>
    </div>

    <div class="kpi-grid">
      <div class="card kpi" data-go="applications"><div class="kpi-label">Marka Başvuruları (Adım Adım)</div><div class="kpi-val">${(state.applications || []).filter((a) => Number(a.currentStep || 1) < 6).length}</div><span class="kpi-delta">${(state.applications || []).length} toplam takip dosyası</span></div>
      <div class="card kpi gold" data-go="deadlines"><div class="kpi-label">Kritik Süreler (≤ ${state.settings.urgentDays} Gün)</div><div class="kpi-val">${urgentCount}</div><span class="kpi-delta warn">Bülten, itiraz ve yenileme</span></div>
      <div class="card kpi teal" data-go="inbox"><div class="kpi-label">Açık Talepler</div><div class="kpi-val">${openLeads.length}</div><span class="kpi-delta">${state.leads.filter((l) => l.unread).length} okunmamış</span></div>
      <div class="card kpi green" data-go="finance"><div class="kpi-label">Bekleyen Tahsilat (KDV Dahil)</div><div class="kpi-val">${money(pendingFees).replace(",00", "")}</div><span class="kpi-delta">${state.quotes.length} teklif kaydı</span></div>
    </div>

    <div class="card" style="margin-bottom:18px;">
      <div class="card-head">
        <h3>Gelen İletişim Mesajları ${state.leads.filter((l) => l.unread).length ? `<span class="pill pill-red" style="margin-left:6px;">${state.leads.filter((l) => l.unread).length} okunmamış</span>` : ""}</h3>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          ${mode === "cloud" ? `<button type="button" class="btn btn-outline btn-sm" id="refreshInboxBtn">Yenile</button>` : ""}
          <button type="button" class="btn btn-gold btn-sm" data-go="inbox">Gelen Kutusu →</button>
        </div>
      </div>
      ${mode !== "cloud" ? `<div class="sync-note" style="margin:12px 18px 0;">Canlı iletişim formundan (<code>/iletisim</code>) gönderilen mesajlar yalnızca Firebase hesabınızla giriş yaptığınızda (<strong>Anlık Senkron</strong>) bu ekranda görünür.</div>` : ""}
      <div class="msg-feed">
        ${state.leads.slice(0, 5).map((l) => {
          const wa = phoneClean(l.contact);
          const isPh = wa.length >= 10 && !String(l.contact || "").includes("@");
          return `<div class="msg-row ${l.unread ? "is-unread" : ""}">
            <div class="msg-row-main">
              <div class="msg-row-head">
                <strong>${escapeHtml(l.fullName)}</strong>
                <span class="mono" style="font-size:11px;color:var(--muted);">${escapeHtml(l.ref || "")}</span>
                ${l.unread ? `<span class="pill pill-red">Yeni</span>` : ""}
                ${l.source === "web_form" ? `<span class="pill pill-teal">Web Formu</span>` : `<span class="pill pill-muted">Panel</span>`}
                <span class="pill ${statusMeta(l.status).badge}">${escapeHtml(statusMeta(l.status).label)}</span>
              </div>
              <div class="msg-row-meta">
                <span class="mono">${escapeHtml(l.contact)}</span>
                <span>${escapeHtml(TOPIC_LABELS[l.topic] || l.topic)}</span>
                <span>${escapeHtml(l.city || "—")}</span>
                <span class="mono">${escapeHtml(formatDateTime(l.serverTime, l.createdAt))}</span>
              </div>
              <p class="msg-snippet">${escapeHtml(l.message)}</p>
            </div>
            <div class="msg-row-actions">
              ${l.unread ? `<button type="button" class="btn btn-outline btn-sm" data-mark-read-lead="${escapeHtml(l.id)}">Okundu</button>` : ""}
              ${isPh ? `<a class="btn btn-teal btn-sm" href="https://wa.me/${encodeURIComponent(wa)}?text=${encodeURIComponent(`Merhaba ${l.fullName}, Av. Oğuz Yiğitsözlü bürosundan ${l.ref || ""} nolu başvurunuz hakkında ulaşıyoruz.`)}" target="_blank" rel="noopener noreferrer">WhatsApp</a>` : ""}
              <button type="button" class="btn btn-dark btn-sm" data-open-lead="${escapeHtml(l.id)}">Aç</button>
            </div>
          </div>`;
        }).join("") || `<div class="empty">Henüz iletişim formundan gelen mesaj yok. <strong>/iletisim</strong> formundan gönderilen tüm talepler anlık olarak buraya ve Gelen Kutusu’na düşer.</div>`}
      </div>
    </div>

    <div class="card" style="margin-bottom:18px;">
      <div class="card-head"><h3>Aktif Marka Başvuruları (Adım Adım Süreç)</h3><button type="button" class="btn btn-gold btn-sm" data-go="applications">Tümünü Yönet →</button></div>
      <div class="table-wrap"><table>
        <thead><tr><th>Ref / Marka</th><th>Müvekkil</th><th>Sınıf</th><th>Aşama (6 Adım)</th><th></th></tr></thead>
        <tbody>
          ${(state.applications || []).slice(0, 4).map((a) => {
            const cur = Number(a.currentStep || 1);
            const prog = calcAppProgress(a);
            return `<tr><td><strong>${escapeHtml(a.brandName)}</strong><div class="mono" style="font-size:11px;color:var(--muted);">${escapeHtml(a.ref)}${a.filingNo ? ` • ${escapeHtml(a.filingNo)}` : ""}</div></td><td>${escapeHtml(a.clientName)}</td><td class="mono">${escapeHtml((a.classes || []).join(", ") || "—")}</td><td><div class="mini-stepper">${TM_STEPS.map((st) => `<span class="mini-dot ${st.num < cur ? "done" : st.num === cur ? "curr" : ""}"></span>`).join("")}</div> <span style="font-size:12px;margin-left:6px;font-weight:600;">${cur}/6 ${escapeHtml(TM_STEPS[cur - 1].short)} (${prog.pct}%)</span></td><td class="td-actions"><button type="button" class="btn btn-outline btn-sm" data-open-tm="${escapeHtml(a.id)}">Aç</button></td></tr>`;
          }).join("") || `<tr><td colspan="5" class="empty">Henüz aktif marka başvurusu yok. Üstteki <strong>+ Marka Başvurusu</strong> düğmesiyle 6 aşamalı süreci başlatabilirsiniz.</td></tr>`}
        </tbody>
      </table></div>
    </div>

    <div class="grid-2">
      <div class="card">
        <div class="card-head"><h3>Konu Bazlı Talep Dağılımı</h3><button type="button" class="btn btn-outline btn-sm" data-go="crm">CRM Panosu</button></div>
        <div class="card-pad">
          ${topicCounts.map((t, i) => `<div class="bar-row"><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(t.label)}</span><div class="bar-track"><div class="bar-fill ${i % 3 === 1 ? "gold" : i % 3 === 2 ? "teal" : ""}" style="width:${Math.round((t.count / maxTopic) * 100)}%"></div></div><span class="bar-num">${t.count}</span></div>`).join("") || `<div class="empty">Bu dönemde kayıt yok.</div>`}
        </div>
      </div>

      <div class="card">
        <div class="card-head"><h3>Süreç Aşamaları</h3></div>
        <div class="card-pad">
          <div class="donut-wrap">
            <svg class="donut-svg" viewBox="0 0 128 128" aria-label="Süreç dağılımı">
              <circle cx="64" cy="64" r="${r}" fill="none" stroke="#e3eaea" stroke-width="18"/>
              ${arcs}
              <text x="64" y="69" text-anchor="middle" font-family="Newsreader, Georgia, serif" font-weight="800" font-size="22" fill="#1a4585">${leads.length}</text>
            </svg>
            <div class="donut-legend">
              ${segments.map((s) => `<div class="donut-row"><span><span class="dot" style="background:${s.color}"></span>${escapeHtml(s.label)}</span><strong class="mono">${s.count}</strong></div>`).join("")}
            </div>
          </div>
        </div>
      </div>
    </div>

    ${(state.widgets.showTrend || state.widgets.showFunnel || state.widgets.showCities) ? `
      <div class="grid-3">
        ${state.widgets.showTrend ? `<div class="card"><div class="card-head"><h3>Aylık Başvuru Trendi</h3></div><div class="card-pad"><div class="col-chart">${months.map((m) => `<div class="col-wrap"><span class="col-val">${m.count}</span><div class="col-bar" style="height:${Math.max(6, Math.round((m.count / maxM) * 96))}px;"></div><span class="col-lbl">${escapeHtml(m.lbl)}</span></div>`).join("")}</div></div></div>` : ""}
        ${state.widgets.showFunnel ? `<div class="card"><div class="card-head"><h3>Dönüşüm Hunisi</h3></div><div class="card-pad">${funnelSteps.map((f, i) => `<div class="bar-row" style="grid-template-columns:115px 1fr 48px;"><span>${escapeHtml(f.label)}</span><div class="bar-track"><div class="bar-fill ${i === 3 ? "teal" : "gold"}" style="width:${Math.round((f.count / maxFunnel) * 100)}%"></div></div><span class="bar-num">${Math.round((f.count / maxFunnel) * 100)}%</span></div>`).join("")}</div></div>` : ""}
        ${state.widgets.showCities ? `<div class="card"><div class="card-head"><h3>Şehir Dağılımı</h3></div><div class="card-pad">${cities.map(([city, cnt]) => `<div class="bar-row" style="grid-template-columns:110px 1fr 34px;"><span>${escapeHtml(city)}</span><div class="bar-track"><div class="bar-fill" style="width:${Math.round((cnt / maxCity) * 100)}%"></div></div><span class="bar-num">${cnt}</span></div>`).join("") || `<div class="empty">Veri yok.</div>`}</div></div>` : ""}
      </div>
    ` : ""}

    <div class="grid-eq">
      <div class="card">
        <div class="card-head"><h3>Yaklaşan Yasal Süreler</h3><button type="button" class="btn btn-outline btn-sm" data-go="deadlines">Takvim</button></div>
        <div class="table-wrap"><table>
          <thead><tr><th>Dosya</th><th>Müvekkil</th><th>Son Tarih</th><th>Kalan</th></tr></thead>
          <tbody>
            ${state.portfolio.slice(0, 5).map((p) => {
              const target = p.deadlineDate || p.renewalDate; const d = daysFromToday(target);
              const badge = d === null ? "pill-muted" : d < 0 ? "pill-red" : d <= 30 ? "pill-gold" : "pill-green";
              const lbl = d === null ? "Takipte" : d < 0 ? `${Math.abs(d)} gün geçti` : `${d} gün`;
              return `<tr><td><strong>${escapeHtml(p.title)}</strong><div class="mono" style="font-size:11px;color:var(--muted);">${escapeHtml(p.fileNo)}</div></td><td>${escapeHtml(p.client)}</td><td class="mono">${escapeHtml(formatDate(target))}</td><td><span class="pill ${badge}">${lbl}</span></td></tr>`;
            }).join("") || `<tr><td colspan="4" class="empty">Kayıtlı dosya yok.</td></tr>`}
          </tbody>
        </table></div>
      </div>

      <div class="card">
        <div class="card-head"><h3>Son Başvurular &amp; SLA</h3><button type="button" class="btn btn-outline btn-sm" data-go="inbox">Gelen Kutusu</button></div>
        <div class="table-wrap"><table>
          <thead><tr><th>Başvuru</th><th>Aşama</th><th>SLA</th></tr></thead>
          <tbody>
            ${state.leads.slice(0, 5).map((l) => {
              const sla = slaInfo(l.createdAt);
              return `<tr data-open-lead="${escapeHtml(l.id)}" style="cursor:pointer;"><td><strong>${escapeHtml(l.fullName)}</strong><div class="mono" style="font-size:11px;color:var(--muted);">${escapeHtml(l.ref)}</div></td><td><span class="pill ${statusMeta(l.status).badge}">${escapeHtml(statusMeta(l.status).label)}</span></td><td><span class="pill ${sla.cls}">${sla.text}</span></td></tr>`;
            }).join("") || `<tr><td colspan="3" class="empty">Henüz başvuru yok.</td></tr>`}
          </tbody>
        </table></div>
      </div>
    </div>
  `;
}

function renderInbox() {
  const q = inboxSearch.trim().toLocaleLowerCase("tr-TR");
  const filtered = state.leads.filter((l) => {
    if (inboxFilter === "unread" && !l.unread) return false;
    if (inboxFilter === "urgent" && l.priority !== "urgent") return false;
    if (q && !(`${l.fullName} ${l.ref} ${l.contact} ${l.message}`).toLocaleLowerCase("tr-TR").includes(q)) return false;
    return true;
  });
  if (!filtered.some((l) => l.id === selectedLeadId)) selectedLeadId = filtered[0]?.id || null;
  const active = filtered.find((l) => l.id === selectedLeadId) || null;
  const waNum = active ? phoneClean(active.contact) : "";
  const isPhone = waNum.length >= 10 && !String(active?.contact || "").includes("@");

  return `
    ${demoBannerHtml()}
    ${mode !== "cloud" ? `<div class="sync-note"><strong>Not:</strong> Şu an <strong>Yerel Önizleme</strong> modundasınız. Canlı iletişim formundan (<code>/iletisim</code>) gelen mesajları görmek için çıkış yapıp Firebase hesabınızla giriş yapın.</div>` : ""}
    <div class="page-head">
      <div><h1>Gelen Kutusu</h1><p>Canlı web formu başvuruları, SLA süresi, WhatsApp yanıtı ve tek tıkla dosyaya dönüştürme.</p></div>
      <div class="head-actions">
        <button type="button" class="r-pill ${inboxFilter === "active" ? "active" : ""}" data-inbox-filter="active">Tümü (${state.leads.length})</button>
        <button type="button" class="r-pill ${inboxFilter === "unread" ? "active" : ""}" data-inbox-filter="unread">Okunmamış (${state.leads.filter((l) => l.unread).length})</button>
        <button type="button" class="r-pill ${inboxFilter === "urgent" ? "active" : ""}" data-inbox-filter="urgent">Acil (${state.leads.filter((l) => l.priority === "urgent").length})</button>
        ${mode === "cloud" ? `<button type="button" class="btn btn-outline btn-sm" id="refreshInboxBtn">Yenile</button>` : ""}
        <button type="button" class="btn btn-gold btn-sm" id="addLeadInView">+ Başvuru</button>
      </div>
    </div>
    ${bulkSelected.size > 0 ? `<div class="bulk-bar"><span><strong>${bulkSelected.size}</strong> başvuru seçildi</span><div style="display:flex;gap:8px;flex-wrap:wrap;"><button type="button" class="btn btn-outline btn-sm" id="bulkMarkRead">Okundu İşaretle</button><button type="button" class="btn btn-gold btn-sm" id="bulkToQuoted">Teklif Aşamasına Al</button><button type="button" class="btn btn-danger btn-sm" id="bulkDelete">Seçilenleri Sil</button><button type="button" class="btn btn-outline btn-sm" id="bulkClear">İptal</button></div></div>` : ""}
    <div class="inbox-grid">
      <div class="card">
        <div class="toolbar"><input class="input" style="max-width:none;" placeholder="Ad, ref no veya mesaj ara…" value="${escapeHtml(inboxSearch)}" id="inboxSearchInput"></div>
        <div class="inbox-list">
          ${filtered.map((l) => `
            <div class="inbox-item ${l.id === selectedLeadId ? "active" : ""} ${l.unread ? "unread" : ""}">
              <input type="checkbox" ${bulkSelected.has(l.id) ? "checked" : ""} data-bulk-id="${escapeHtml(l.id)}" aria-label="${escapeHtml(l.fullName)} seç" style="margin-top:4px;accent-color:var(--petrol);">
              <button type="button" style="border:0;background:transparent;padding:0;text-align:left;flex:1;min-width:0;cursor:pointer;" data-pick-lead="${escapeHtml(l.id)}">
                <div style="display:flex;justify-content:space-between;gap:6px;align-items:center;"><strong style="font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(l.fullName)}</strong><span class="mono" style="font-size:10.5px;color:var(--muted);">${escapeHtml(formatDate(l.createdAt))}</span></div>
                <div style="font-size:11.5px;color:var(--muted);margin-top:2px;">${escapeHtml(TOPIC_LABELS[l.topic] || l.topic)}</div>
                <div style="display:flex;gap:5px;margin-top:6px;flex-wrap:wrap;"><span class="pill ${statusMeta(l.status).badge}">${escapeHtml(statusMeta(l.status).label)}</span>${l.priority === "urgent" ? `<span class="pill pill-red">Acil</span>` : ""}${l.source === "web_form" ? `<span class="pill pill-teal">Web</span>` : ""}</div>
              </button>
            </div>
          `).join("") || `<div class="empty">Başvuru bulunamadı.</div>`}
        </div>
      </div>

      <div class="card card-pad">
        ${active ? `
          <div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:flex-start;">
            <div><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;"><span class="mono" style="font-size:11.5px;color:var(--muted);">${escapeHtml(active.ref)}</span><span class="pill ${slaInfo(active.createdAt).cls}">${slaInfo(active.createdAt).text}</span>${active.source === "web_form" ? `<span class="pill pill-teal">Web Formu</span>` : `<span class="pill pill-muted">Panel</span>`}<span class="mono" style="font-size:11px;color:var(--muted);">${escapeHtml(formatDateTime(active.serverTime, active.createdAt))}</span></div><h2 style="font-size:21px;margin-top:4px;color:var(--petrol);">${escapeHtml(active.fullName)}</h2></div>
            <div style="display:flex;gap:7px;flex-wrap:wrap;">
              ${isPhone ? `<a class="btn btn-teal btn-sm" href="https://wa.me/${encodeURIComponent(waNum)}?text=${encodeURIComponent(`Merhaba ${active.fullName}, Av. Oğuz Yiğitsözlü bürosundan ${active.ref} nolu başvurunuz hakkında ulaşıyoruz.`)}" target="_blank" rel="noopener noreferrer">WhatsApp</a>` : ""}
              ${isPhone ? `<a class="btn btn-outline btn-sm" href="tel:+${encodeURIComponent(waNum)}">Ara</a>` : ""}
              <button type="button" class="btn btn-gold btn-sm" data-start-tm-lead="${escapeHtml(active.id)}">Marka Başvurusu Başlat</button>
              <button type="button" class="btn btn-dark btn-sm" data-convert-lead="${escapeHtml(active.id)}">Dosyaya Dönüştür</button>
              <button type="button" class="btn btn-outline btn-sm" data-compose-for="${escapeHtml(active.id)}">E-posta</button>
              <button type="button" class="btn btn-danger btn-sm" data-delete-lead="${escapeHtml(active.id)}">Sil</button>
            </div>
          </div>
          <div class="inbox-meta">
            <div class="meta-box"><span>İletişim</span><strong class="mono">${escapeHtml(active.contact)}</strong></div>
            <div class="meta-box"><span>Şehir</span><strong>${escapeHtml(active.city || "Belirtilmedi")}</strong></div>
            <div class="meta-box"><span>Konu</span><strong>${escapeHtml(TOPIC_LABELS[active.topic] || active.topic)}</strong></div>
          </div>
          <div class="form-grid" style="margin-bottom:14px;">
            <div class="field"><label for="leadStatusSel">Aşama</label><select id="leadStatusSel" class="select" data-status-lead="${escapeHtml(active.id)}">${PIPELINE_STATUSES.map((s) => `<option value="${s.id}" ${active.status === s.id ? "selected" : ""}>${s.label}</option>`).join("")}</select></div>
            <div class="field"><label for="leadPrioSel">Öncelik</label><select id="leadPrioSel" class="select" data-prio-lead="${escapeHtml(active.id)}"><option value="normal" ${active.priority === "normal" ? "selected" : ""}>Normal</option><option value="high" ${active.priority === "high" ? "selected" : ""}>Yüksek</option><option value="urgent" ${active.priority === "urgent" ? "selected" : ""}>Acil</option></select></div>
          </div>
          <div style="padding:14px;border-radius:10px;background:var(--surface-2);border:1px solid var(--border);margin-bottom:14px;"><div style="font-size:11.5px;font-weight:700;color:var(--muted);margin-bottom:6px;">Başvuru Özeti</div><p style="font-size:13.5px;line-height:1.6;white-space:pre-wrap;">${escapeHtml(active.message)}</p></div>
          <div style="margin-bottom:16px;"><div style="font-size:12px;font-weight:700;color:var(--ink-2);">Etiketler</div><div class="tag-row">${QUICK_TAGS.map((t) => `<button type="button" class="tag-chip ${(active.tags || []).includes(t) ? "active" : ""}" data-toggle-tag="${escapeHtml(t)}" data-tag-lead="${escapeHtml(active.id)}">${escapeHtml(t)}</button>`).join("")}</div></div>
          <div><div style="font-size:12px;font-weight:700;color:var(--ink-2);margin-bottom:6px;">Dahili Dosya Notları</div><div class="note-list">${(active.notes || []).map((n) => `<div class="note-item"><div>${escapeHtml(n.text)}</div><div class="mono" style="font-size:11px;color:var(--muted);margin-top:4px;">${escapeHtml(formatDate(n.at))}</div></div>`).join("") || `<div style="font-size:12.5px;color:var(--muted);">Henüz dahili not eklenmemiş.</div>`}</div><form id="addNoteForm" style="display:flex;gap:8px;margin-top:10px;" data-note-lead="${escapeHtml(active.id)}"><input class="input" name="note" placeholder="Görüşme veya araştırma notu ekleyin…" required><button class="btn btn-dark btn-sm" type="submit">Ekle</button></form></div>
        ` : `<div class="empty">Soldaki listeden bir başvuru seçin.</div>`}
      </div>
    </div>
  `;
}

function renderCrm() {
  const q = crmSearch.trim().toLocaleLowerCase("tr-TR");
  const rows = state.leads.filter((l) => !q || `${l.fullName} ${l.ref} ${l.city} ${l.contact}`.toLocaleLowerCase("tr-TR").includes(q));
  return `
    ${demoBannerHtml()}
    <div class="page-head">
      <div><h1>CRM Panosu</h1><p>Kanban ve tablo görünümünde tüm aday başvuruları yönetin.</p></div>
      <div class="head-actions">
        <input class="input" style="max-width:200px;min-height:36px;" placeholder="Ara…" id="crmSearchInput" value="${escapeHtml(crmSearch)}">
        <button type="button" class="r-pill ${crmMode === "kanban" ? "active" : ""}" data-crm-mode="kanban">Kanban</button>
        <button type="button" class="r-pill ${crmMode === "table" ? "active" : ""}" data-crm-mode="table">Tablo</button>
        <button type="button" class="btn btn-outline btn-sm" id="exportLeadsCsv">CSV</button>
        <button type="button" class="btn btn-gold btn-sm" id="addLeadInView">+ Başvuru</button>
      </div>
    </div>
    ${crmMode === "kanban" ? `<div class="kanban">${PIPELINE_STATUSES.slice(0, 6).map((st) => {
      const items = rows.filter((l) => l.status === st.id);
      return `<div class="kanban-col"><div class="kanban-head"><span>${escapeHtml(st.label)}</span><span class="pill pill-muted">${items.length}</span></div>${items.map((l) => `<div class="kanban-card"><strong data-open-lead="${escapeHtml(l.id)}" style="cursor:pointer;color:var(--petrol);">${escapeHtml(l.fullName)}</strong><div style="font-size:11.5px;color:var(--muted);">${escapeHtml(TOPIC_LABELS[l.topic] || l.topic)} • ${escapeHtml(l.city || "—")}</div><div class="mono" style="font-size:11px;color:var(--muted);">${escapeHtml(l.ref)}</div><select class="select" style="min-height:32px;font-size:12px;padding:4px 8px;" data-status-lead="${escapeHtml(l.id)}">${PIPELINE_STATUSES.map((opt) => `<option value="${opt.id}" ${opt.id === l.status ? "selected" : ""}>${opt.label}</option>`).join("")}</select></div>`).join("") || `<div style="font-size:12px;color:var(--muted);padding:6px;">Kayıt yok</div>`}</div>`;
    }).join("")}</div>` : `<div class="card"><div class="table-wrap"><table><thead><tr><th>Ref</th><th>Ad Soyad</th><th>Şehir</th><th>İletişim</th><th>Konu</th><th>Aşama</th><th></th></tr></thead><tbody>${rows.map((l) => `<tr><td class="mono">${escapeHtml(l.ref)}</td><td><strong>${escapeHtml(l.fullName)}</strong></td><td>${escapeHtml(l.city || "—")}</td><td class="mono">${escapeHtml(l.contact)}</td><td>${escapeHtml(TOPIC_LABELS[l.topic] || l.topic)}</td><td><span class="pill ${statusMeta(l.status).badge}">${escapeHtml(statusMeta(l.status).label)}</span></td><td><button type="button" class="btn btn-outline btn-sm" data-open-lead="${escapeHtml(l.id)}">Aç</button></td></tr>`).join("") || `<tr><td colspan="7" class="empty">Kayıt yok.</td></tr>`}</tbody></table></div></div>`}
  `;
}

function buildClientList() {
  const map = new Map();
  const touch = (name, patch) => {
    const key = String(name || "").trim(); if (!key) return null;
    if (!map.has(key)) map.set(key, { name: key, contact: "", city: "", leads: 0, files: 0, balance: 0 });
    const c = map.get(key); Object.assign(c, patch); return c;
  };
  state.leads.forEach((l) => { const c = touch(l.fullName, { contact: l.contact || "", city: l.city || "" }); if (c) c.leads += 1; });
  state.portfolio.forEach((p) => { const c = touch(p.client, {}); if (c) c.files += 1; });
  state.quotes.forEach((q) => { const c = touch(q.client, {}); if (c && q.status !== "Tahsil Edildi") c.balance += quoteTotal(q).grand; });
  return [...map.values()].sort((a, b) => (b.files + b.leads) - (a.files + a.leads));
}

function renderClients() {
  const list = buildClientList();
  return `${demoBannerHtml()}<div class="page-head"><div><h1>Müvekkiller ve Aday Rehberi</h1><p>CRM başvuruları, portföy dosyaları ve teklif bakiyelerinden otomatik derlenir.</p></div><button type="button" class="btn btn-outline btn-sm" id="exportClientsCsv">CSV İndir</button></div><div class="card"><div class="table-wrap"><table><thead><tr><th>Müvekkil / Firma</th><th>İletişim</th><th>Şehir</th><th>Başvuru</th><th>Dosya</th><th>Açık Bakiye</th></tr></thead><tbody>${list.map((c) => `<tr><td><strong>${escapeHtml(c.name)}</strong></td><td class="mono nowrap">${escapeHtml(c.contact || "—")}</td><td>${escapeHtml(c.city || "—")}</td><td class="mono">${c.leads}</td><td class="mono">${c.files}</td><td class="mono nowrap"><strong>${c.balance > 0 ? money(c.balance) : "—"}</strong></td></tr>`).join("") || `<tr><td colspan="6" class="empty">Kayıt yok.</td></tr>`}</tbody></table></div></div>`;
}

function renderPortfolio() {
  const q = pfSearch.trim().toLocaleLowerCase("tr-TR");
  const rows = state.portfolio.filter((p) => {
    if (pfFilterType !== "all" && p.type !== pfFilterType) return false;
    if (q && !`${p.fileNo} ${p.title} ${p.client} ${p.classes}`.toLocaleLowerCase("tr-TR").includes(q)) return false;
    return true;
  });
  return `
    ${demoBannerHtml()}
    <div class="page-head"><div><h1>Marka ve Patent Portföyü</h1><p>Düzenlenebilir dosya kaydı, yasal sayaçlar ve tek tıkla takvim (.ics) indirme.</p></div><div class="head-actions"><button type="button" class="btn btn-outline btn-sm" id="exportPortfolioCsv">CSV İndir</button><button type="button" class="btn btn-gold btn-sm" id="addPortfolioBtn">+ Yeni Dosya</button></div></div>
    <div class="card">
      <div class="toolbar"><input class="input" id="pfSearchInput" placeholder="Dosya no, işaret veya müvekkil…" value="${escapeHtml(pfSearch)}"><select class="select" id="pfTypeSelect"><option value="all" ${pfFilterType === "all" ? "selected" : ""}>Tüm Türler</option><option value="Marka" ${pfFilterType === "Marka" ? "selected" : ""}>Marka</option><option value="Patent" ${pfFilterType === "Patent" ? "selected" : ""}>Patent</option><option value="Faydalı Model" ${pfFilterType === "Faydalı Model" ? "selected" : ""}>Faydalı Model</option><option value="Tasarım" ${pfFilterType === "Tasarım" ? "selected" : ""}>Tasarım</option></select></div>
      <div class="table-wrap"><table><thead><tr><th>Dosya No</th><th>İşaret / Buluş</th><th>Müvekkil</th><th>Tür / Sınıf</th><th>Aşama</th><th>Kritik Tarih</th><th>Kalan</th><th>İşlem</th></tr></thead><tbody>
        ${rows.map((p) => {
          const target = p.deadlineDate || p.renewalDate; const d = daysFromToday(target);
          const badge = d === null ? "pill-muted" : d < 0 ? "pill-red" : d <= 30 ? "pill-gold" : "pill-green";
          const lbl = d === null ? "—" : d < 0 ? `${Math.abs(d)}g geçti` : `${d} gün`;
          return `<tr><td class="mono nowrap">${escapeHtml(p.fileNo)}</td><td><strong>${escapeHtml(p.title)}</strong>${p.notes ? `<div style="font-size:11.5px;color:var(--muted);">${escapeHtml(p.notes)}</div>` : ""}</td><td>${escapeHtml(p.client)}</td><td class="nowrap">${escapeHtml(p.type)}<div class="mono nowrap" style="font-size:11px;color:var(--muted);">${escapeHtml(p.classes)}</div></td><td><span class="pill">${escapeHtml(p.stage)}</span></td><td class="mono nowrap">${escapeHtml(formatDate(target))}</td><td><span class="pill ${badge}">${lbl}</span></td><td class="td-actions"><div class="row-actions"><button type="button" class="btn btn-outline btn-sm" data-edit-pf="${escapeHtml(p.id)}">Düzenle</button>${target ? `<button type="button" class="btn btn-outline btn-sm" data-ics-pf="${escapeHtml(p.id)}">.ics</button>` : ""}<button type="button" class="btn btn-danger btn-sm" data-del-portfolio="${escapeHtml(p.id)}">Sil</button></div></td></tr>`;
        }).join("") || `<tr><td colspan="8" class="empty">Dosya bulunamadı.</td></tr>`}
      </tbody></table></div>
    </div>
  `;
}

function renderDeadlines() {
  const combined = [
    ...(state.applications || []).flatMap((a) => getAppCriticalDate(a, daysFromToday).map((c) => ({ id: a.id, kind: "Marka Süreci", title: `${a.brandName} — ${c.label}`, sub: `${a.clientName} • ${c.law}`, date: c.date, days: c.days, isRem: false, isApp: true }))),
    ...state.portfolio.map((p) => ({ id: p.id, kind: "Portföy Süresi", title: `${p.title} (${p.fileNo})`, sub: p.stage, date: p.deadlineDate || p.renewalDate, days: daysFromToday(p.deadlineDate || p.renewalDate), isRem: false, isApp: false })),
    ...state.reminders.map((r) => ({ id: r.id, kind: r.type, title: r.title, sub: r.note || "", date: r.date, days: daysFromToday(r.date), isRem: true, isApp: false }))
  ].filter((x) => x.days !== null).sort((a, b) => a.days - b.days);
  const shown = deadlineRange === 9999 ? combined : combined.filter((x) => x.days <= deadlineRange);
  return `
    ${demoBannerHtml()}
    <div class="page-head"><div><h1>Süre ve Arabuluculuk Takvimi</h1><p>Bülten itiraz, yenileme ve arabuluculuk oturumları bulut senkronlu tek listede.</p></div><div class="head-actions">${[[15, "≤ 15 Gün"], [30, "≤ 30 Gün"], [60, "≤ 60 Gün"], [9999, "Tümü"]].map(([d, lbl]) => `<button type="button" class="r-pill ${deadlineRange === d ? "active" : ""}" data-dl-range="${d}">${lbl}</button>`).join("")}<button type="button" class="btn btn-gold btn-sm" id="addReminderBtn">+ Hatırlatma / Oturum</button></div></div>
    <div class="card"><div class="table-wrap"><table><thead><tr><th>Tür</th><th>Başlık</th><th>Açıklama</th><th>Tarih</th><th>Kalan</th><th>İşlem</th></tr></thead><tbody>
      ${shown.map((x) => `<tr><td><span class="pill ${x.isRem ? "pill-teal" : "pill"}">${escapeHtml(x.kind)}</span></td><td><strong>${escapeHtml(x.title)}</strong></td><td style="color:var(--muted);">${escapeHtml(x.sub)}</td><td class="mono nowrap">${escapeHtml(formatDate(x.date))}</td><td><span class="pill ${x.days < 0 ? "pill-red" : x.days <= 15 ? "pill-gold" : "pill-green"}">${x.days < 0 ? `${Math.abs(x.days)} gün geçti` : `${x.days} gün kaldı`}</span></td><td class="td-actions"><div class="row-actions"><button type="button" class="btn btn-outline btn-sm" data-ics-raw="${escapeHtml(x.title)}" data-ics-date="${escapeHtml(x.date)}" data-ics-note="${escapeHtml(x.sub)}">.ics</button>${x.isRem ? `<button type="button" class="btn btn-danger btn-sm" data-del-rem="${escapeHtml(x.id)}">Sil</button>` : ""}</div></td></tr>`).join("") || `<tr><td colspan="6" class="empty">Seçili aralıkta süre yok.</td></tr>`}
    </tbody></table></div></div>
  `;
}

function renderFinance() {
  const totals = state.quotes.reduce((acc, q) => {
    const t = quoteTotal(q); acc.official += t.official; acc.attorney += t.attorney; acc.vat += t.vat;
    if (q.status === "Tahsil Edildi") acc.collected += t.grand;
    return acc;
  }, { official: 0, attorney: 0, vat: 0, collected: 0 });
  return `
    ${demoBannerHtml()}
    <div class="page-head"><div><h1>Teklif, Harç ve Tahsilat</h1><p>Resmi harç, vekalet ücreti, KDV (%${state.settings.vatRate}) ve A4 teklif çıktısı.</p></div><div class="head-actions"><button type="button" class="btn btn-outline btn-sm" id="printReportBtn">A4 Özet Rapor</button><button type="button" class="btn btn-outline btn-sm" id="exportFinanceCsv">CSV</button><button type="button" class="btn btn-gold btn-sm" id="addQuoteBtn">+ Yeni Teklif</button></div></div>
    <div class="kpi-grid">
      <div class="card kpi"><div class="kpi-label">Resmi Harçlar</div><div class="kpi-val">${money(totals.official).replace(",00", "")}</div></div>
      <div class="card kpi gold"><div class="kpi-label">Vekalet Ücretleri</div><div class="kpi-val">${money(totals.attorney).replace(",00", "")}</div></div>
      <div class="card kpi teal"><div class="kpi-label">Tahsil Edilen (KDV Dahil)</div><div class="kpi-val">${money(totals.collected).replace(",00", "")}</div></div>
      <div class="card kpi green"><div class="kpi-label">KDV Tutarı</div><div class="kpi-val">${money(totals.vat).replace(",00", "")}</div></div>
    </div>
    <div class="card"><div class="table-wrap"><table><thead><tr><th>No</th><th>Müvekkil</th><th>Konu</th><th>Harç</th><th>Vekalet</th><th>Genel Toplam</th><th>Durum</th><th>İşlem</th></tr></thead><tbody>
      ${state.quotes.map((q) => {
        const t = quoteTotal(q);
        return `<tr><td class="mono nowrap">${escapeHtml(q.no)}</td><td><strong>${escapeHtml(q.client)}</strong></td><td>${escapeHtml(q.subject)}</td><td class="mono nowrap">${money(t.official)}</td><td class="mono nowrap">${money(t.attorney)}</td><td class="mono nowrap"><strong>${money(t.grand)}</strong></td><td><select class="select inline-select" data-quote-status="${escapeHtml(q.id)}" aria-label="Teklif durumu">${QUOTE_STATUSES.map((st) => `<option value="${escapeHtml(st)}" ${q.status === st ? "selected" : ""}>${escapeHtml(st)}</option>`).join("")}</select></td><td class="td-actions"><div class="row-actions"><button type="button" class="btn btn-outline btn-sm" data-edit-quote="${escapeHtml(q.id)}">Düzenle</button><button type="button" class="btn btn-outline btn-sm" data-print-quote="${escapeHtml(q.id)}">A4</button><button type="button" class="btn btn-danger btn-sm" data-del-quote="${escapeHtml(q.id)}">Sil</button></div></td></tr>`;
      }).join("") || `<tr><td colspan="8" class="empty">Henüz teklif kaydı yok.</td></tr>`}
    </tbody></table></div></div>
  `;
}

function renderEmails() {
  return `
    ${demoBannerHtml()}
    <div class="page-head"><div><h1>E-posta ve İmza Merkezi</h1><p>Bulut senkronlu hukuki şablonlar ve Gmail/Outlook uyumlu HTML imza.</p></div><div class="head-actions"><button type="button" class="btn btn-outline btn-sm" id="addTemplateBtn">+ Yeni Şablon</button><button type="button" class="btn btn-gold btn-sm" id="composeEmailBtn">+ E-posta Hazırla</button></div></div>
    <div class="card card-pad" style="margin-bottom:18px;">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:12px;"><div><h3 style="font-size:15.5px;color:var(--petrol);">Kurumsal HTML E-posta İmzası</h3><p style="font-size:12.5px;color:var(--muted);">Ayarlardaki bilgilerle otomatik üretilir.</p></div><div style="display:flex;gap:8px;flex-wrap:wrap;"><button type="button" class="btn btn-dark btn-sm" id="copySigHtml">HTML Kodu Kopyala</button><button type="button" class="btn btn-outline btn-sm" id="copySigRich">Zengin İmza Kopyala</button></div></div>
      <div class="sig-preview">${buildSignatureHtml(state.settings)}</div>
    </div>
    <div class="grid-eq">
      <div class="card"><div class="card-head"><h3>Hazır Yanıt Şablonları (${state.templates.length})</h3></div><div class="card-pad" style="display:grid;gap:10px;">${state.templates.map((t) => `<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding:12px;border:1px solid var(--border);border-radius:10px;background:var(--surface-2);"><div style="min-width:0;"><strong style="font-size:13.5px;">${escapeHtml(t.name)}</strong><div style="font-size:12px;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(t.subject)}</div></div><div class="row-actions"><button type="button" class="btn btn-outline btn-sm" data-use-tpl="${escapeHtml(t.id)}">Kullan</button><button type="button" class="btn btn-outline btn-sm" data-edit-tpl="${escapeHtml(t.id)}">Düzenle</button><button type="button" class="btn btn-danger btn-sm" data-del-tpl="${escapeHtml(t.id)}">Sil</button></div></div>`).join("") || `<div class="empty">Şablon yok.</div>`}</div></div>
      <div class="card"><div class="card-head"><h3>Gönderim Kayıt Geçmişi</h3></div><div class="table-wrap"><table><thead><tr><th>Alıcı</th><th>Konu</th><th>Tarih</th></tr></thead><tbody>${state.emails.map((e) => `<tr><td class="mono">${escapeHtml(e.to)}</td><td>${escapeHtml(e.subject)}</td><td class="mono">${escapeHtml(formatDate(e.date))}</td></tr>`).join("") || `<tr><td colspan="3" class="empty">Henüz kayıt yok.</td></tr>`}</tbody></table></div></div>
    </div>
  `;
}

function getCmsPosts() {
  if (mode === "cloud") return Array.isArray(state.cloudPosts) ? state.cloudPosts : [];
  return readSharedBlogPosts();
}

function renderCms() {
  const allPosts = getCmsPosts();
  const isPub = (st) => st === "published" || st === "Yayında";
  const q = cmsSearch.trim().toLocaleLowerCase("tr-TR");
  const filteredPosts = allPosts.filter((p) => {
    if (cmsStatusFilter === "published" && !isPub(p.status)) return false;
    if (cmsStatusFilter === "draft" && isPub(p.status)) return false;
    if (q && !`${p.title} ${p.category} ${p.slug || ""}`.toLocaleLowerCase("tr-TR").includes(q)) return false;
    return true;
  });

  return `
    ${demoBannerHtml()}
    <div class="page-head">
      <div><h1>Blog ve SSS Yönetimi</h1><p>Canlı blog deposu (<code>posts</code>) ve SSS kayıtlarıyla doğrudan senkronize içerik merkezi.</p></div>
      <div class="head-actions">
        <a class="btn btn-outline btn-sm" href="/blog.html" target="_blank" rel="noopener">Blogu Gör</a>
        <a class="btn btn-dark btn-sm" href="/blog-yonetimi.html">Tam Editör</a>
        ${mode === "cloud" && allPosts.length === 0 ? `<button type="button" class="btn btn-teal btn-sm" id="seedDefaultPostsBtn">Varsayılan 10 Yazıyı Aktar</button>` : ""}
        <button type="button" class="btn btn-outline btn-sm" id="addFaqBtn">+ SSS Ekle</button>
        <button type="button" class="btn btn-gold btn-sm" id="addPostBtn">+ Yazı Ekle</button>
      </div>
    </div>
    <div class="grid-2" style="grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr);">
      <div class="card">
        <div class="card-head">
          <h3>Blog Yazıları (${mode === "cloud" ? `Firestore • ${allPosts.length}` : `Yerel • ${allPosts.length}`})</h3>
        </div>
        <div class="toolbar">
          <input class="input" id="cmsSearchInput" placeholder="Başlık veya kategori ara…" value="${escapeHtml(cmsSearch)}">
          <select class="select" id="cmsStatusSel">
            <option value="all" ${cmsStatusFilter === "all" ? "selected" : ""}>Tümü</option>
            <option value="published" ${cmsStatusFilter === "published" ? "selected" : ""}>Yayında</option>
            <option value="draft" ${cmsStatusFilter === "draft" ? "selected" : ""}>Taslak</option>
          </select>
        </div>
        <div class="card-pad">
          ${filteredPosts.length ? `<div style="display:grid;gap:8px;">${filteredPosts.map((p) => {
            const pub = isPub(p.status);
            const pid = p.id || p.slug;
            return `<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding:11px 12px;border:1px solid var(--border);border-radius:10px;background:var(--surface-2);flex-wrap:wrap;">
              <div style="min-width:0;flex:1;">
                <strong style="font-size:13.5px;display:block;">${escapeHtml(p.title)}${p.featured ? ` <span class="pill pill-gold" style="margin-left:4px;">Öne Çıkan</span>` : ""}</strong>
                <div style="font-size:11.5px;color:var(--muted);margin-top:2px;">${escapeHtml(p.category || "")} • ${escapeHtml(formatDate(p.date))} • ${escapeHtml(p.readTime || estimateReadTime(p.content))}</div>
              </div>
              <div class="row-actions">
                <button type="button" class="pill status-toggle ${pub ? "pill-green" : "pill-gold"}" data-toggle-post="${escapeHtml(pid)}" title="Durumu değiştir">${pub ? "Yayında" : "Taslak"}</button>
                <a class="btn btn-outline btn-sm" href="/yazi.html?slug=${encodeURIComponent(p.slug || "")}${pub ? "" : "&preview=1"}" target="_blank" rel="noopener">Gör</a>
                <button type="button" class="btn btn-outline btn-sm" data-edit-post="${escapeHtml(pid)}">Düzenle</button>
                <button type="button" class="btn btn-danger btn-sm" data-del-post="${escapeHtml(pid)}">Sil</button>
              </div>
            </div>`;
          }).join("")}</div>` : `<div class="empty">${mode === "cloud" && allPosts.length === 0 ? `Firestore henüz boş. Canlı sitede şu an varsayılan <strong>blog-data.js</strong> yazıları görünüyor; tümünü Firestore’dan yönetmek için yukarıdaki <strong>Varsayılan 10 Yazıyı Aktar</strong> düğmesine tıklayın veya <strong>+ Yazı Ekle</strong> ile başlayın.` : "Filtreye uygun blog yazısı bulunamadı."}</div>`}
        </div>
      </div>

      <div class="card">
        <div class="card-head"><h3>SSS Yönetimi (${state.faqs.length})</h3></div>
        <div class="table-wrap"><table><thead><tr><th>Soru</th><th>Durum</th><th>İşlem</th></tr></thead><tbody>${state.faqs.map((f) => {
          const pub = isPub(f.status);
          return `<tr><td><strong>${escapeHtml(f.q)}</strong><div style="font-size:12px;color:var(--muted);margin-top:3px;">${escapeHtml(f.a)}</div></td><td><button type="button" class="pill status-toggle ${pub ? "pill-green" : "pill-gold"}" data-toggle-faq="${escapeHtml(f.id)}">${pub ? "Yayında" : "Taslak"}</button></td><td class="td-actions"><div class="row-actions"><button type="button" class="btn btn-outline btn-sm" data-edit-faq="${escapeHtml(f.id)}">Düzenle</button><button type="button" class="btn btn-danger btn-sm" data-del-faq="${escapeHtml(f.id)}">Sil</button></div></td></tr>`;
        }).join("") || `<tr><td colspan="3" class="empty">Henüz SSS kaydı yok.</td></tr>`}</tbody></table></div>
      </div>
    </div>
  `;
}

function renderSeo() {
  const checks = [
    ["robots.txt ve sitemap.xml", true, 15, "Panel dizini arama motorlarından hariç; blog URL’leri sitemap’e eklendi."],
    ["llms.txt (Yapay Zeka Özeti)", true, 15, "Büro profili ve yasal dayanaklar AI tarayıcılara hazır."],
    ["JSON-LD / Canlı Form & Bulut Senkronu", true, 15, "Ana sayfa talep formu doğrudan Firestore’a yazılıyor."],
    ["Gerçek Avukat Portresi & 4K Görseller", true, 15, "av-oguz-yigitsozlu.jpg ve özgün kapaklar aktif."],
    ["TBB Reklam Yasağı Uyumu", true, 15, "Bilgilendirme odaklı dil, sahte yorum/istatistik yok."],
    ["Resmi E-posta Adresi", Boolean(state.settings.email), 15, state.settings.email || "Ayarlar bölümünden eklendiğinde canlı sitede otomatik görünür."],
    ["Çalışma Saatleri", Boolean(state.settings.hours), 10, state.settings.hours || "Ayarlar bölümünden eklendiğinde canlı sitede otomatik görünür."]
  ];
  const score = checks.reduce((s, [, ok, pts]) => s + (ok ? pts : 0), 0);
  const r = 46, circ = 2 * Math.PI * r, dash = (score / 100) * circ;
  return `
    <div class="page-head"><div><h1>SEO ve GEO Sağlık Merkezi</h1><p>Canlı teknik skor, Google önizlemesi ve iyileştirme adımları.</p></div><button type="button" class="btn btn-outline btn-sm" data-go="settings">Eksikleri Tamamla</button></div>
    <div class="grid-2">
      <div class="card card-pad" style="display:flex;align-items:center;gap:24px;flex-wrap:wrap;">
        <svg width="124" height="124" viewBox="0 0 120 120"><circle cx="60" cy="60" r="${r}" fill="none" stroke="#dce5e5" stroke-width="12"/><circle cx="60" cy="60" r="${r}" fill="none" stroke="${score >= 85 ? "#15803d" : "#c2410c"}" stroke-width="12" stroke-linecap="round" stroke-dasharray="${dash.toFixed(1)} ${circ.toFixed(1)}" transform="rotate(-90 60 60)"/><text x="60" y="66" text-anchor="middle" font-family="Newsreader, Georgia, serif" font-weight="800" font-size="24" fill="#1a4585">${score}</text></svg>
        <div><h2 style="font-size:20px;color:var(--petrol);">Genel Teknik Sağlık: ${score}/100</h2><p style="font-size:13px;color:var(--muted);margin-top:4px;">E-posta ve çalışma saatleri girildiğinde skor otomatik 100/100 olur ve canlı site güncellenir.</p></div>
      </div>
      <div class="card card-pad"><div style="font-size:11.5px;font-weight:700;color:var(--muted);margin-bottom:8px;">Google Arama Önizlemesi</div><div class="serp-box"><div class="serp-url">https://www.yigitsozlupatent.com</div><div class="serp-title">Yiğitsözlü Marka Patent | Marka ve Patent Vekili, Adana</div><div class="serp-desc">Adana Barosu’na kayıtlı Av. Oğuz Yiğitsözlü: marka tescili, patent, endüstriyel tasarım, fikri mülkiyet hukuku ve uzman arabuluculuk.</div></div></div>
    </div>
    <div class="card"><div class="table-wrap"><table><thead><tr><th>Kontrol</th><th>Puan</th><th>Durum</th><th>Not</th></tr></thead><tbody>${checks.map(([name, ok, pts, note]) => `<tr><td><strong>${escapeHtml(name)}</strong></td><td class="mono">${pts}</td><td><span class="pill ${ok ? "pill-green" : "pill-gold"}">${ok ? "Tamam" : "Bekliyor"}</span></td><td>${escapeHtml(note)}</td></tr>`).join("")}</tbody></table></div></div>
  `;
}

function renderAccess() {
  const isSA = isSuperAdminRole();
  const counts = [
    ["Marka Başvuru", (state.applications || []).length],
    ["Talepler", state.leads.length],
    ["Portföy", state.portfolio.length],
    ["Teklifler", state.quotes.length],
    ["Hatırlatma", state.reminders.length],
    ["Blog Yazısı", mode === "cloud" ? state.cloudPosts.length : readSharedBlogPosts().length],
    ["SSS", state.faqs.length],
    ["Şablon", state.templates.length],
    ["Yetkililer", state.admins.length],
    ["Denetim Kaydı", state.audit.length]
  ];
  return `
    ${demoBannerHtml()}
    <div class="page-head">
      <div>
        <h1>Yetki, Güvenlik ve Sistem Sağlığı</h1>
        <p>Süperadmin oturumu, rol bazlı erişim (RBAC), şifre güncelleme ve Firestore koleksiyon durumu.</p>
      </div>
      <div class="head-actions">
        <button type="button" class="btn btn-outline btn-sm" id="exportAuditCsv">Denetim Logu CSV</button>
        ${isSA ? `<button type="button" class="btn btn-teal btn-sm" id="seedDefaultPostsBtn2">10 Blog Yazısını Aktar</button>` : ""}
        ${isSA ? `<button type="button" class="btn btn-gold btn-sm" id="addAdminBtn">+ Yetkili Ekle</button>` : ""}
      </div>
    </div>

    <div class="grid-eq">
      <div class="card card-pad" style="display:grid;gap:14px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;">
          <h3 style="font-size:15.5px;color:var(--petrol);">Aktif Oturum Bilgisi</h3>
          <span class="role-badge role-${escapeHtml(currentRole)}">${escapeHtml(ROLE_LABELS[currentRole] || "Yerel")}</span>
        </div>
        <div class="access-kv">
          <div class="meta-box"><span>E-posta</span><strong class="mono">${escapeHtml(currentUser?.email || "Yerel Önizleme")}</strong></div>
          <div class="meta-box"><span>Doğrulama</span><strong>${currentUser?.emailVerified ? "Doğrulandı ✓" : mode === "cloud" ? "Doğrulanmadı" : "Çevrimdışı"}</strong></div>
          <div class="meta-box"><span>UID</span><strong class="mono">${escapeHtml(currentUser?.uid ? currentUser.uid.slice(0, 14) + "…" : "—")}</strong></div>
          <div class="meta-box"><span>Firebase Projesi</span><strong class="mono">${escapeHtml(FIREBASE_CONFIG.projectId)}</strong></div>
          <div class="meta-box"><span>Custom Claim</span><strong class="mono">${escapeHtml(currentClaims.superadmin ? "superadmin=true" : currentClaims.admin ? "admin=true" : currentClaims.role || "—")}</strong></div>
          <div class="meta-box"><span>Mod</span><strong>${mode === "cloud" ? "Canlı Firestore Senkron" : "Yerel Tarayıcı"}</strong></div>
        </div>
      </div>

      <div class="card card-pad" style="display:grid;gap:12px;">
        <h3 style="font-size:15.5px;color:var(--petrol);">Şifre Değiştir</h3>
        ${mode === "cloud" ? `
          <form id="changePasswordForm" style="display:grid;gap:10px;">
            <div class="field"><label for="cpCurrent">Mevcut Şifre</label><input id="cpCurrent" type="password" class="input" autocomplete="current-password" required></div>
            <div class="form-grid">
              <div class="field"><label for="cpNew">Yeni Şifre (en az 8 karakter)</label><input id="cpNew" type="password" class="input" autocomplete="new-password" minlength="8" required></div>
              <div class="field"><label for="cpConfirm">Yeni Şifre (Tekrar)</label><input id="cpConfirm" type="password" class="input" autocomplete="new-password" minlength="8" required></div>
            </div>
            <div style="display:flex;justify-content:flex-end;"><button type="submit" class="btn btn-dark btn-sm">Şifreyi Güncelle</button></div>
          </form>
        ` : `<p style="font-size:13px;color:var(--muted);line-height:1.6;">Şifre değişikliği için Firebase Auth ile bulut oturumu açmalısınız.</p>`}
      </div>
    </div>

    <div class="card card-pad" style="margin-bottom:18px;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;gap:10px;flex-wrap:wrap;">
        <h3 style="font-size:15.5px;color:var(--petrol);">Koleksiyon Sağlık Özeti</h3>
        <span class="pill ${mode === "cloud" ? "pill-green" : "pill-gold"}">${mode === "cloud" ? "Canlı Bağlantı Aktif" : "Yerel Önizleme"}</span>
      </div>
      <div class="health-grid">
        ${counts.map(([lbl, n]) => `<div class="health-card"><span>${escapeHtml(lbl)}</span><strong>${n}</strong></div>`).join("")}
      </div>
    </div>

    <div class="card">
      <div class="card-head">
        <h3>Yetkili Kullanıcı Dizini (<code>admins</code>)</h3>
        ${!isSA ? `<span class="pill pill-muted">Yalnızca Süperadmin düzenleyebilir</span>` : `<span class="pill pill-gold">Tam Yetki</span>`}
      </div>
      <div class="table-wrap"><table>
        <thead><tr><th>E-posta</th><th>Ad Soyad</th><th>Rol</th><th>Durum</th><th>İşlem</th></tr></thead>
        <tbody>
          ${state.admins.length ? state.admins.map((a) => {
            const locked = String(a.id || a.email || "").toLowerCase() === PRIMARY_SUPERADMIN_EMAIL;
            const disabled = a.status === "disabled";
            return `<tr>
              <td class="mono"><strong>${escapeHtml(a.email || a.id)}</strong>${locked ? ` <span class="pill pill-gold">Ana Süperadmin</span>` : ""}</td>
              <td>${escapeHtml(a.displayName || "—")}</td>
              <td>${isSA && !locked ? `<select class="select inline-select" data-admin-role="${escapeHtml(a.id)}"><option value="superadmin" ${a.role === "superadmin" ? "selected" : ""}>Süperadmin</option><option value="admin" ${a.role === "admin" ? "selected" : ""}>Yönetici</option><option value="editor" ${a.role === "editor" ? "selected" : ""}>Editör</option></select>` : `<span class="role-badge role-${escapeHtml(a.role || "admin")}">${escapeHtml(ROLE_LABELS[a.role] || a.role)}</span>`}</td>
              <td><span class="pill ${disabled ? "pill-red" : "pill-green"}">${disabled ? "Pasif" : "Aktif"}</span></td>
              <td class="td-actions">${isSA && !locked ? `<div class="row-actions"><button type="button" class="btn btn-outline btn-sm" data-toggle-admin="${escapeHtml(a.id)}">${disabled ? "Aktifleştir" : "Durdur"}</button><button type="button" class="btn btn-danger btn-sm" data-del-admin="${escapeHtml(a.id)}">Kaldır</button></div>` : `<span style="font-size:12px;color:var(--muted);">Korumalı</span>`}</td>
            </tr>`;
          }).join("") : `<tr><td colspan="5" class="empty">${isSA ? "Henüz yetkili dizini kaydı yok. Yukarıdan yeni yönetici veya editör ekleyebilirsiniz." : "Bu alanı yalnızca süperadmin görüntüleyebilir."}</td></tr>`}
        </tbody>
      </table></div>
    </div>
  `;
}

function renderNotifications() {
  return `
    <div class="page-head"><div><h1>Bildirim ve Uyarı Ayarları</h1><p>Kritik süre eşiği, sesli uyarı ve tarayıcı bildirim tercihleri.</p></div></div>
    <div class="grid-eq">
      <div class="card card-pad" style="display:grid;gap:14px;">
        <div class="field"><label for="urgentThreshSel">Kritik Süre Uyarı Eşiği (gün)</label><select id="urgentThreshSel" class="select">${[15, 30, 45, 60].map((d) => `<option value="${d}" ${Number(state.settings.urgentDays) === d ? "selected" : ""}>${d} gün</option>`).join("")}</select></div>
        <label style="display:flex;align-items:center;gap:10px;font-size:13.5px;"><input type="checkbox" id="soundToggle" ${state.settings.soundEnabled ? "checked" : ""} style="width:18px;height:18px;accent-color:var(--petrol);">Yeni başvuru ve hatırlatmalarda sesli uyarı çal</label>
        <div style="display:flex;gap:8px;flex-wrap:wrap;"><button type="button" class="btn btn-dark btn-sm" id="testChimeBtn">Test Sesi Çal</button><button type="button" class="btn btn-outline btn-sm" id="reqNotifPermBtn">Tarayıcı Bildirim İzni İste</button></div>
      </div>
      <div class="card card-pad"><h3 style="font-size:15px;margin-bottom:8px;">Canlı Otomasyon Notu</h3><p style="font-size:13px;color:var(--muted);line-height:1.6;">Ana sayfadaki talep formundan yeni bir başvuru geldiğinde panel açıksa anında sesli ve görsel uyarı üretilir. 2 aylık Resmi Marka Bülteni itiraz süreleri ve 10 yıllık yenilemeler eşik altına indiğinde kırmızı rozet gösterilir.</p></div>
    </div>
  `;
}

function renderSettings() {
  const s = state.settings;
  return `
    <div class="page-head"><div><h1>Ayarlar, Yedekleme ve Kayıtlar</h1><p>Büro kimliği, JSON tam yedek indir / geri yükle ve sistem işlem günlüğü.</p></div><div class="head-actions"><button type="button" class="btn btn-outline btn-sm" id="exportBackupBtn">JSON Yedek İndir</button><label class="btn btn-outline btn-sm" style="cursor:pointer;">Yedek Yükle<input type="file" id="importBackupInput" accept="application/json" hidden></label>${mode === "local" ? `<button type="button" class="btn btn-outline btn-sm" id="resetSampleBtn">Örnek Veriyi Sıfırla</button>` : ""}</div></div>
    <div class="grid-eq">
      <form id="settingsForm" class="card card-pad" style="display:grid;gap:12px;">
        <h3 style="font-size:15.5px;color:var(--petrol);">Büro ve Sicil Bilgileri</h3>
        <p style="font-size:12px;color:var(--muted);">E-posta ve çalışma saatleri kaydedildiğinde canlı web sitesindeki iletişim kartlarına otomatik yansır.</p>
        <div class="field"><label>Büro Adı</label><input class="input" name="officeName" value="${escapeHtml(s.officeName)}"></div>
        <div class="field"><label>Avukat Adı</label><input class="input" name="lawyerName" value="${escapeHtml(s.lawyerName)}"></div>
        <div class="field"><label>Adres</label><input class="input" name="address" value="${escapeHtml(s.address)}"></div>
        <div class="form-grid"><div class="field"><label>Telefon</label><input class="input mono" name="phone" value="${escapeHtml(s.phone)}"></div><div class="field"><label>Resmi E-posta</label><input class="input" type="email" name="email" value="${escapeHtml(s.email)}" placeholder="info@alanadi.av.tr"></div></div>
        <div class="form-grid"><div class="field"><label>Çalışma Saatleri</label><input class="input" name="hours" value="${escapeHtml(s.hours)}" placeholder="Hafta içi 09:00 - 18:00"></div><div class="field"><label>Varsayılan KDV (%)</label><input class="input mono" type="number" name="vatRate" min="0" max="40" value="${escapeHtml(s.vatRate)}"></div></div>
        <div class="form-grid"><div class="field"><label>Baro Sicil</label><input class="input mono" name="barNo" value="${escapeHtml(s.barNo)}"></div><div class="field"><label>Arabuluculuk Sicil</label><input class="input mono" name="mediationNo" value="${escapeHtml(s.mediationNo)}"></div></div>
        <div><button class="btn btn-gold" type="submit">Bilgileri Kaydet</button></div>
      </form>
      <div class="card"><div class="card-head"><h3>Denetim Kaydı (Audit Log)</h3><button type="button" class="btn btn-outline btn-sm" id="exportAuditCsv2">CSV</button></div><div class="table-wrap" style="max-height:480px;overflow-y:auto;"><table><thead><tr><th>Zaman</th><th>Kullanıcı</th><th>İşlem</th></tr></thead><tbody>${state.audit.slice(0, 40).map((a) => `<tr><td class="mono" style="font-size:11px;white-space:nowrap;">${escapeHtml(a.at)}</td><td style="font-size:12px;">${escapeHtml(a.actor)}</td><td>${escapeHtml(a.action)}</td></tr>`).join("") || `<tr><td colspan="3" class="empty">Kayıt yok.</td></tr>`}</tbody></table></div></div>
    </div>
  `;
}

function openNewLeadModal() {
  openModal("Yeni Başvuru Kaydı", `<form id="mLeadForm" class="form-grid"><div class="field"><label>Ad Soyad *</label><input class="input" name="fullName" required></div><div class="field"><label>Telefon / E-posta *</label><input class="input" name="contact" required></div><div class="field"><label>Şehir</label><input class="input" name="city" value="Adana"></div><div class="field"><label>Konu</label><select class="select" name="topic">${Object.entries(TOPIC_LABELS).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}</select></div><div class="field"><label>Öncelik</label><select class="select" name="priority"><option value="normal">Normal</option><option value="high">Yüksek</option><option value="urgent">Acil</option></select></div><div class="field"><label>Aşama</label><select class="select" name="status">${PIPELINE_STATUSES.map((s) => `<option value="${s.id}">${s.label}</option>`).join("")}</select></div><div class="field full"><label>Not / Özet *</label><textarea class="textarea" name="message" required></textarea></div><div class="full" style="display:flex;justify-content:flex-end;gap:8px;"><button type="button" class="btn btn-outline" data-cancel>İptal</button><button type="submit" class="btn btn-gold">Kaydet</button></div></form>`, (box) => {
    box.querySelector("[data-cancel]").onclick = closeModal;
    box.querySelector("#mLeadForm").onsubmit = async (e) => {
      e.preventDefault(); const fd = new FormData(e.target);
      const id = "lead-" + Date.now();
      const payload = {
        ref: "OY-" + String(Date.now()).slice(-4),
        fullName: String(fd.get("fullName")).trim(),
        contact: String(fd.get("contact")).trim(),
        city: String(fd.get("city")).trim(),
        topic: String(fd.get("topic")),
        priority: String(fd.get("priority")),
        status: String(fd.get("status")),
        unread: true, tags: [], source: "dashboard",
        message: String(fd.get("message")).trim(),
        notes: [], createdAt: new Date().toISOString().slice(0, 10)
      };
      if (mode === "cloud") {
        await setDoc(doc(db, "submissions", id), { ...payload, serverTime: serverTimestamp() }).catch(() => toast("Firestore yazma hatası.", true));
      } else {
        state.leads.unshift({ id, ...payload });
        selectedLeadId = id;
      }
      if (state.settings.soundEnabled) playChime();
      logAudit(`Başvuru eklendi: ${payload.fullName}`); persist(); closeModal(); render(); toast("Başvuru kaydedildi.");
    };
  });
}

function openPortfolioModal(existing = null) {
  openModal(existing ? "Dosyayı Düzenle" : "Yeni Marka / Patent Dosyası", `<form id="mPfForm" class="form-grid"><div class="field"><label>Dosya No *</label><input class="input mono" name="fileNo" value="${escapeHtml(existing?.fileNo || "")}" required></div><div class="field"><label>Tür</label><select class="select" name="type">${["Marka", "Patent", "Faydalı Model", "Tasarım"].map((t) => `<option ${existing?.type === t ? "selected" : ""}>${t}</option>`).join("")}</select></div><div class="field full"><label>İşaret / Buluş Adı *</label><input class="input" name="title" value="${escapeHtml(existing?.title || "")}" required></div><div class="field"><label>Müvekkil *</label><input class="input" name="client" value="${escapeHtml(existing?.client || "")}" required></div><div class="field"><label>Sınıf</label><input class="input mono" name="classes" value="${escapeHtml(existing?.classes || "")}"></div><div class="field"><label>Aşama</label><select class="select" name="stage">${PORTFOLIO_STAGES.map((s) => `<option ${existing?.stage === s ? "selected" : ""}>${s}</option>`).join("")}</select></div><div class="field"><label>Kritik Son Tarih</label><input class="input" type="date" name="deadlineDate" value="${escapeHtml(existing?.deadlineDate || "")}"></div><div class="field"><label>Yenileme Tarihi</label><input class="input" type="date" name="renewalDate" value="${escapeHtml(existing?.renewalDate || dateOffset(3650))}"></div><div class="field full"><label>Notlar</label><input class="input" name="notes" value="${escapeHtml(existing?.notes || "")}"></div><div class="full" style="display:flex;justify-content:flex-end;gap:8px;"><button type="button" class="btn btn-outline" data-cancel>İptal</button><button type="submit" class="btn btn-gold">${existing ? "Güncelle" : "Ekle"}</button></div></form>`, (box) => {
    box.querySelector("[data-cancel]").onclick = closeModal;
    box.querySelector("#mPfForm").onsubmit = async (e) => {
      e.preventDefault(); const fd = new FormData(e.target);
      const data = { fileNo: String(fd.get("fileNo")).trim(), type: String(fd.get("type")), title: String(fd.get("title")).trim(), client: String(fd.get("client")).trim(), classes: String(fd.get("classes")).trim(), stage: String(fd.get("stage")), deadlineDate: String(fd.get("deadlineDate")), renewalDate: String(fd.get("renewalDate")), notes: String(fd.get("notes")).trim() };
      if (existing) {
        Object.assign(existing, data);
        if (mode === "cloud") await updateDoc(doc(db, "portfolio", existing.id), data).catch(() => toast("Dosya güncellenemedi.", true));
        logAudit(`Dosya güncellendi: ${data.fileNo}`);
      } else {
        const id = "pf-" + Date.now();
        const payload = { filingDate: new Date().toISOString().slice(0, 10), ...data };
        if (mode === "cloud") await setDoc(doc(db, "portfolio", id), payload).catch(() => toast("Dosya eklenemedi.", true));
        else state.portfolio.unshift({ id, ...payload });
        logAudit(`Dosya eklendi: ${data.fileNo}`);
      }
      persist(); closeModal(); render(); toast(existing ? "Dosya güncellendi." : "Dosya eklendi.");
    };
  });
}

function openQuoteModal(existing = null) {
  openModal(existing ? `Teklifi Düzenle — ${existing.no}` : "Yeni Teklif ve Harç Kaydı", `<form id="mQForm" class="form-grid"><div class="field"><label>Müvekkil *</label><input class="input" name="client" value="${escapeHtml(existing?.client || "")}" required></div><div class="field"><label>Durum</label><select class="select" name="status">${QUOTE_STATUSES.map((st) => `<option ${existing?.status === st ? "selected" : ""}>${st}</option>`).join("")}</select></div><div class="field full"><label>Konu *</label><input class="input" name="subject" value="${escapeHtml(existing?.subject || "")}" required></div><div class="field"><label>Resmi Harç (₺)</label><input class="input mono" type="number" min="0" step="0.01" name="officialFee" value="${escapeHtml(existing?.officialFee ?? 0)}"></div><div class="field"><label>Vekalet Ücreti (₺)</label><input class="input mono" type="number" min="0" step="0.01" name="attorneyFee" value="${escapeHtml(existing?.attorneyFee ?? 0)}"></div><label class="full" style="display:flex;align-items:center;gap:8px;font-size:13px;"><input type="checkbox" name="includeVat" ${(existing ? existing.includeVat : true) ? "checked" : ""} style="width:17px;height:17px;accent-color:var(--petrol);">Vekalet ücretine %${state.settings.vatRate} KDV ekle</label><div class="full" style="display:flex;justify-content:flex-end;gap:8px;"><button type="button" class="btn btn-outline" data-cancel>İptal</button><button type="submit" class="btn btn-gold">${existing ? "Güncelle" : "Kaydet"}</button></div></form>`, (box) => {
    box.querySelector("[data-cancel]").onclick = closeModal;
    box.querySelector("#mQForm").onsubmit = async (e) => {
      e.preventDefault(); const fd = new FormData(e.target);
      const data = {
        client: String(fd.get("client")).trim(),
        subject: String(fd.get("subject")).trim(),
        officialFee: Number(fd.get("officialFee") || 0),
        attorneyFee: Number(fd.get("attorneyFee") || 0),
        includeVat: fd.get("includeVat") === "on",
        status: String(fd.get("status"))
      };
      if (existing) {
        Object.assign(existing, data);
        if (mode === "cloud") await updateDoc(doc(db, "quotes", existing.id), data).catch(() => toast("Teklif güncellenemedi.", true));
        logAudit(`Teklif güncellendi: ${existing.no}`);
      } else {
        const id = "q-" + Date.now();
        const payload = { no: "TKL-" + String(Date.now()).slice(-4), ...data, date: new Date().toISOString().slice(0, 10) };
        if (mode === "cloud") await setDoc(doc(db, "quotes", id), payload).catch(() => toast("Teklif kaydedilemedi.", true));
        else state.quotes.unshift({ id, ...payload });
        logAudit(`Teklif oluşturuldu: ${payload.no}`);
      }
      persist(); closeModal(); render(); toast(existing ? "Teklif güncellendi." : "Teklif kaydedildi.");
    };
  });
}

function openPostModal(existing = null) {
  openModal(existing ? "Blog Yazısını Düzenle" : "Yeni Blog Yazısı", `
    <form id="mPostForm" style="display:grid;gap:12px;">
      <div class="field"><label>Başlık *</label><input class="input" name="title" value="${escapeHtml(existing?.title || "")}" required></div>
      <div class="form-grid">
        <div class="field"><label>Slug (URL)</label><input class="input mono" name="slug" value="${escapeHtml(existing?.slug || "")}" placeholder="otomatik-olusturulur"></div>
        <div class="field"><label>Kategori</label><input class="input" name="category" value="${escapeHtml(existing?.category || "Marka Tescili")}"></div>
      </div>
      <div class="form-grid">
        <div class="field"><label>Durum</label><select class="select" name="status"><option value="published" ${(existing?.status !== "draft" && existing?.status !== "Taslak") ? "selected" : ""}>Yayında</option><option value="draft" ${(existing?.status === "draft" || existing?.status === "Taslak") ? "selected" : ""}>Taslak</option></select></div>
        <div class="field"><label>Kapak Teması</label><select class="select" name="coverTheme">${COVER_THEMES.map((t) => `<option value="${t.key}" ${(existing?.coverTheme || "cobalt") === t.key ? "selected" : ""}>${t.label}</option>`).join("")}</select></div>
      </div>
      <div class="form-grid">
        <div class="field"><label>Yazar</label><input class="input" name="author" value="${escapeHtml(existing?.author || state.settings.lawyerName)}"></div>
        <div class="field"><label>Tarih</label><input class="input" type="date" name="date" value="${escapeHtml(existing?.date || new Date().toISOString().slice(0, 10))}"></div>
      </div>
      <div class="field"><label>Kısa Özet *</label><input class="input" name="excerpt" value="${escapeHtml(existing?.excerpt || "")}" maxlength="220" placeholder="Kartlarda görünecek 1–2 cümlelik özet" required></div>
      <div class="field"><label>İçerik (Markdown destekli) *</label><textarea class="textarea" name="content" rows="8" placeholder="## Başlık&#10;&#10;Bilgilendirici metin..." required>${escapeHtml(existing?.content || "")}</textarea></div>
      <label style="display:flex;align-items:center;gap:8px;font-size:13px;"><input type="checkbox" name="featured" ${existing?.featured ? "checked" : ""} style="width:17px;height:17px;accent-color:var(--petrol);">Blog arşivinde öne çıkan yazı olarak göster</label>
      <div style="display:flex;justify-content:flex-end;gap:8px;"><button type="button" class="btn btn-outline" data-cancel>İptal</button><button class="btn btn-gold" type="submit">${existing ? "Güncelle" : "Kaydet"}</button></div>
    </form>
  `, (box) => {
    box.querySelector("[data-cancel]").onclick = closeModal;
    box.querySelector("#mPostForm").onsubmit = async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const title = String(fd.get("title") || "").trim();
      const content = String(fd.get("content") || "").trim();
      const id = existing?.id || ("p-" + Date.now());
      const post = {
        slug: slugifyTr(String(fd.get("slug") || "").trim() || title),
        title,
        category: String(fd.get("category") || "Marka Tescili").trim(),
        status: fd.get("status") === "draft" ? "draft" : "published",
        coverTheme: String(fd.get("coverTheme") || "cobalt"),
        author: String(fd.get("author") || state.settings.lawyerName).trim(),
        date: String(fd.get("date") || new Date().toISOString().slice(0, 10)),
        excerpt: String(fd.get("excerpt") || "").trim(),
        content,
        readTime: estimateReadTime(content),
        featured: fd.get("featured") === "on"
      };
      if (mode === "cloud") {
        await setDoc(doc(db, "posts", id), { ...post, serverTime: serverTimestamp() }).catch(() => toast("Firestore yazma hatası.", true));
        await markPostsAuthoritative();
      } else {
        const list = readSharedBlogPosts();
        const idx = list.findIndex((p) => (p.id || p.slug) === id);
        const localObj = { id, ...post };
        if (post.featured) list.forEach((p) => { p.featured = false; });
        if (idx >= 0) list[idx] = localObj;
        else list.unshift(localObj);
        try { localStorage.setItem(BLOG_STORE_KEY, JSON.stringify(list)); } catch {}
      }
      logAudit(`Blog yazısı ${existing ? "güncellendi" : "eklendi"}: ${title}`);
      closeModal(); render();
      toast(mode === "cloud" ? `Yazı Firestore’a ${existing ? "güncellendi" : "kaydedildi"}.` : `Yazı ${existing ? "güncellendi" : "eklendi"}.`);
    };
  });
}

function openFaqModal(existing = null) {
  openModal(existing ? "SSS Düzenle" : "Yeni SSS Kaydı", `<form id="mFaqForm" style="display:grid;gap:12px;"><div class="field"><label>Soru *</label><input class="input" name="q" value="${escapeHtml(existing?.q || "")}" required></div><div class="field"><label>Yanıt *</label><textarea class="textarea" name="a" rows="4" required>${escapeHtml(existing?.a || "")}</textarea></div><div class="field"><label>Durum</label><select class="select" name="status"><option value="published" ${(existing?.status !== "draft" && existing?.status !== "Taslak") ? "selected" : ""}>Yayında</option><option value="draft" ${(existing?.status === "draft" || existing?.status === "Taslak") ? "selected" : ""}>Taslak</option></select></div><div style="display:flex;justify-content:flex-end;gap:8px;"><button type="button" class="btn btn-outline" data-cancel>İptal</button><button class="btn btn-gold" type="submit">${existing ? "Güncelle" : "Kaydet"}</button></div></form>`, (box) => {
    box.querySelector("[data-cancel]").onclick = closeModal;
    box.querySelector("#mFaqForm").onsubmit = async (e) => {
      e.preventDefault(); const fd = new FormData(e.target);
      const id = existing?.id || ("f-" + Date.now());
      const stRaw = String(fd.get("status"));
      const item = { q: String(fd.get("q")).trim(), a: String(fd.get("a")).trim(), status: stRaw === "draft" ? "Taslak" : "Yayında" };
      if (mode === "cloud") {
        await setDoc(doc(db, "faqs", id), { q: item.q, a: item.a, status: stRaw === "draft" ? "draft" : "published" }).catch(() => toast("SSS kaydedilemedi.", true));
      } else {
        if (existing) Object.assign(existing, item);
        else state.faqs.unshift({ id, ...item });
      }
      logAudit(`SSS ${existing ? "güncellendi" : "eklendi"}: ${item.q.slice(0, 40)}`);
      persist(); closeModal(); render(); toast(existing ? "SSS güncellendi." : "SSS eklendi.");
    };
  });
}

function openTemplateModal(existing = null) {
  openModal(existing ? "Şablonu Düzenle" : "Yeni E-posta Şablonu", `<form id="mTplForm" style="display:grid;gap:12px;"><div class="field"><label>Şablon Adı *</label><input class="input" name="name" value="${escapeHtml(existing?.name || "")}" required></div><div class="field"><label>Konu *</label><input class="input" name="subject" value="${escapeHtml(existing?.subject || "")}" required></div><div class="field"><label>Metin ({{AD}} ve {{REF}} kullanabilirsiniz) *</label><textarea class="textarea" name="body" rows="6" required>${escapeHtml(existing?.body || "")}</textarea></div><div style="display:flex;justify-content:flex-end;gap:8px;"><button type="button" class="btn btn-outline" data-cancel>İptal</button><button class="btn btn-gold" type="submit">${existing ? "Güncelle" : "Kaydet"}</button></div></form>`, (box) => {
    box.querySelector("[data-cancel]").onclick = closeModal;
    box.querySelector("#mTplForm").onsubmit = async (e) => {
      e.preventDefault(); const fd = new FormData(e.target);
      const id = existing?.id || ("tpl-" + Date.now());
      const data = { name: String(fd.get("name")).trim(), subject: String(fd.get("subject")).trim(), body: String(fd.get("body")).trim() };
      if (mode === "cloud") {
        await setDoc(doc(db, "emailTemplates", id), data).catch(() => toast("Şablon kaydedilemedi.", true));
      } else {
        if (existing) Object.assign(existing, data);
        else state.templates.push({ id, ...data });
      }
      persist(); closeModal(); render(); toast(existing ? "Şablon güncellendi." : "Şablon kaydedildi.");
    };
  });
}

function openAddAdminModal() {
  openModal("Yetkili Kullanıcı Ekle", `<form id="mAdminForm" style="display:grid;gap:12px;"><div class="field"><label>E-posta Adresi *</label><input class="input" type="email" name="email" placeholder="ornek@alanadi.com" required></div><div class="field"><label>Ad Soyad</label><input class="input" name="displayName" placeholder="Av. ..."></div><div class="field"><label>Yetki Rolü</label><select class="select" name="role"><option value="admin">Yönetici (CRM + Portföy + Blog)</option><option value="editor">Editör (Yalnızca Blog ve SSS)</option><option value="superadmin">Süperadmin (Tam Yetki)</option></select></div><p style="font-size:12px;color:var(--muted);line-height:1.5;">Eklenen kullanıcı Google ile veya Firebase Auth e-posta hesabı doğrulandığında bu rolle giriş yapabilir.</p><div style="display:flex;justify-content:flex-end;gap:8px;"><button type="button" class="btn btn-outline" data-cancel>İptal</button><button class="btn btn-gold" type="submit">Yetkilendir</button></div></form>`, (box) => {
    box.querySelector("[data-cancel]").onclick = closeModal;
    box.querySelector("#mAdminForm").onsubmit = async (e) => {
      e.preventDefault(); const fd = new FormData(e.target);
      const email = String(fd.get("email") || "").trim().toLowerCase();
      if (!email.includes("@")) return toast("Geçerli bir e-posta girin.", true);
      const data = {
        email,
        displayName: String(fd.get("displayName") || "").trim(),
        role: String(fd.get("role") || "admin"),
        status: "active",
        addedBy: currentUser?.email || "superadmin",
        updatedAt: new Date().toISOString()
      };
      if (mode === "cloud") {
        await setDoc(doc(db, "admins", email), data).catch(() => toast("Yetkili eklenemedi (Süperadmin gerekir).", true));
      } else {
        const idx = state.admins.findIndex((a) => (a.email || a.id) === email);
        if (idx >= 0) state.admins[idx] = { id: email, ...data };
        else state.admins.push({ id: email, ...data });
      }
      logAudit(`Yetkili eklendi: ${email} (${data.role})`);
      persist(); closeModal(); render(); toast(`${email} yetkilendirildi.`);
    };
  });
}

async function markPostsAuthoritative() {
  if (mode !== "cloud") return;
  state.settings.postsAuthoritative = true;
  await setDoc(doc(db, "settings", "public_bundle"), { postsAuthoritative: true }, { merge: true }).catch(() => {});
}

async function seedDefaultPostsToCloud() {
  if (mode !== "cloud") return toast("Önce bulut oturumu açın.", true);
  const defaults = Array.isArray(window.DEFAULT_BLOG_POSTS) ? window.DEFAULT_BLOG_POSTS : [];
  if (!defaults.length) return toast("Varsayılan blog verisi bulunamadı.", true);
  try {
    let count = 0;
    for (const p of defaults) {
      const id = p.id || ("post-" + slugifyTr(p.slug || p.title));
      const { id: _ignore, ...rest } = p;
      await setDoc(doc(db, "posts", id), { ...rest, status: rest.status || "published", serverTime: serverTimestamp() }, { merge: true });
      count += 1;
    }
    await markPostsAuthoritative();
    logAudit(`${count} varsayılan blog yazısı Firestore’a aktarıldı.`);
    toast(`${count} yazı Firestore’a aktarıldı.`);
  } catch {
    toast("Yazılar aktarılırken izin hatası oluştu.", true);
  }
}

function openA4Quote(q) {
  const t = quoteTotal(q);
  openModal(`A4 Teklif — ${q.no}`, `<div class="a4-doc"><div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid var(--petrol);padding-bottom:12px;"><div><h3 style="font-size:19px;color:var(--petrol);">${escapeHtml(state.settings.officeName)}</h3><div style="font-size:12px;color:var(--muted);">${escapeHtml(state.settings.lawyerName)} • Adana Barosu ${escapeHtml(state.settings.barNo)} • TBB ${escapeHtml(state.settings.tbbNo)}</div></div><div style="text-align:right;" class="mono"><strong>${escapeHtml(q.no)}</strong><div style="font-size:11.5px;color:var(--muted);">${escapeHtml(formatDate(q.date))}</div></div></div><div><strong>Sayın:</strong> ${escapeHtml(q.client)}<br><strong>Konu:</strong> ${escapeHtml(q.subject)}</div><table style="border:1px solid var(--border);"><thead><tr><th>Kalem</th><th style="text-align:right;">Tutar</th></tr></thead><tbody><tr><td>TÜRKPATENT Resmi Harç / Başvuru Gideri</td><td class="mono" style="text-align:right;">${money(t.official)}</td></tr><tr><td>Avukatlık / Vekalet Ücreti</td><td class="mono" style="text-align:right;">${money(t.attorney)}</td></tr>${q.includeVat ? `<tr><td>KDV (%${state.settings.vatRate})</td><td class="mono" style="text-align:right;">${money(t.vat)}</td></tr>` : ""}<tr style="background:var(--surface-2);"><td><strong>Genel Toplam</strong></td><td class="mono" style="text-align:right;"><strong>${money(t.grand)}</strong></td></tr></tbody></table><p style="font-size:11.5px;color:var(--muted);">${escapeHtml(state.settings.address)} • Tel: ${escapeHtml(state.settings.phone)}<br>Bu belge ön bilgi amaçlı ücret dökümüdür.</p></div><div class="no-print" style="display:flex;justify-content:flex-end;margin-top:14px;"><button type="button" class="btn btn-gold" id="printNowBtn">Yazdır / PDF Kaydet</button></div>`, (box) => { box.querySelector("#printNowBtn").onclick = () => window.print(); });
}

function openA4Report() {
  const sum = state.quotes.reduce((s, q) => s + quoteTotal(q).grand, 0);
  openModal("A4 Yönetici Özet Raporu", `<div class="a4-doc"><div style="display:flex;justify-content:space-between;border-bottom:3px solid var(--petrol);padding-bottom:12px;"><div><h3 style="font-size:18px;color:var(--petrol);">${escapeHtml(state.settings.officeName)}</h3><div style="font-size:12px;color:var(--muted);">Adana Barosu ${escapeHtml(state.settings.barNo)} • TBB ${escapeHtml(state.settings.tbbNo)} • Arabuluculuk ${escapeHtml(state.settings.mediationNo)}</div></div><div class="mono" style="font-size:12px;">${new Date().toLocaleDateString("tr-TR")}</div></div><div class="grid-eq" style="margin:0;"><div class="meta-box"><span>Toplam Başvuru</span><strong>${state.leads.length}</strong></div><div class="meta-box"><span>Portföy Dosyası</span><strong>${state.portfolio.length}</strong></div><div class="meta-box"><span>Kritik Süre (≤ ${state.settings.urgentDays} gün)</span><strong>${urgentDeadlineCount()}</strong></div><div class="meta-box"><span>Teklif Toplamı (KDV Dahil)</span><strong>${money(sum)}</strong></div></div><p style="font-size:12px;color:var(--muted);">${escapeHtml(state.settings.address)} • Tel: ${escapeHtml(state.settings.phone)}</p></div><div class="no-print" style="display:flex;justify-content:flex-end;margin-top:14px;"><button type="button" class="btn btn-gold" id="printNowBtn">Yazdır / PDF Kaydet</button></div>`, (box) => { box.querySelector("#printNowBtn").onclick = () => window.print(); });
}

function openEmailModal(lead = null, tpl = null) {
  const toVal = lead?.contact?.includes("@") ? lead.contact : "";
  const body = tpl ? tpl.body.replaceAll("{{AD}}", lead?.fullName || "İlgili").replaceAll("{{REF}}", lead?.ref ? `(${lead.ref})` : "") : "";
  openModal("E-posta Hazırla", `<form id="mEmForm" class="form-grid"><div class="field full"><label>Alıcı *</label><input class="input" type="email" name="to" value="${escapeHtml(toVal)}" required></div><div class="field full"><label>Konu *</label><input class="input" name="subject" value="${escapeHtml(tpl?.subject || "")}" required></div><div class="field full"><label>İçerik *</label><textarea class="textarea" name="body" style="min-height:150px;" required>${escapeHtml(body)}</textarea></div><div class="full" style="display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap;"><button type="button" class="btn btn-outline" id="logOnlyEmail">Sadece Kaydet</button><button type="submit" class="btn btn-gold">Posta Uygulamasında Aç</button></div></form>`, (box) => {
    const goSave = async (launch) => {
      const f = box.querySelector("#mEmForm"); const to = f.to.value.trim(), subject = f.subject.value.trim(), content = f.body.value.trim();
      if (!to || !subject) return;
      const id = "em-" + Date.now();
      const entry = { to, subject, ref: lead?.ref || "", date: new Date().toISOString().slice(0, 10) };
      if (mode === "cloud") await setDoc(doc(db, "emailLogs", id), entry).catch(() => toast("Kayıt hatası.", true));
      else state.emails.unshift({ id, ...entry });
      logAudit(`E-posta kaydı: ${to}`); persist();
      if (launch) window.open(`mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(content)}`, "_blank");
      closeModal(); if (activeView === "emails") render(); toast("E-posta kaydedildi.");
    };
    box.querySelector("#logOnlyEmail").onclick = () => goSave(false);
    box.querySelector("#mEmForm").onsubmit = (e) => { e.preventDefault(); goSave(true); };
  });
}

function openSearchPalette() {
  openModal("Komut Paleti ve Hızlı Arama (Ctrl+K)", `<input class="input" id="gsInput" placeholder="Kayıt, dosya no, müvekkil veya modül ara…" autofocus><div id="gsResults" class="search-results"></div>`, (box) => {
    const input = box.querySelector("#gsInput"), res = box.querySelector("#gsResults");
    const run = () => {
      const q = input.value.trim().toLocaleLowerCase("tr-TR"); const hits = [];
      Object.entries(VIEW_TITLES).forEach(([k, v]) => {
        if (mode === "cloud" && currentRole === "editor" && !["overview", "cms", "seo", "access", "notifications"].includes(k)) return;
        if (!q || v.toLocaleLowerCase("tr-TR").includes(q)) hits.push({ label: v, sub: "Modüle Git", view: k });
      });
      state.leads.forEach((l) => { if (q && (`${l.fullName} ${l.ref}`).toLocaleLowerCase("tr-TR").includes(q)) hits.unshift({ label: l.fullName, sub: `Başvuru • ${l.ref}`, view: "inbox", id: l.id }); });
      (state.applications || []).forEach((a) => { if (q && (`${a.brandName} ${a.clientName} ${a.ref} ${a.filingNo || ""}`).toLocaleLowerCase("tr-TR").includes(q)) hits.unshift({ label: a.brandName, sub: `Marka Süreci (${a.currentStep}/6) • ${a.ref}`, view: "appDetail", tmId: a.id }); });
      state.portfolio.forEach((p) => { if (q && (`${p.title} ${p.fileNo} ${p.client}`).toLocaleLowerCase("tr-TR").includes(q)) hits.unshift({ label: p.title, sub: `Dosya • ${p.fileNo}`, view: "portfolio" }); });
      getCmsPosts().forEach((p) => { if (q && (`${p.title} ${p.category}`).toLocaleLowerCase("tr-TR").includes(q)) hits.unshift({ label: p.title, sub: "Blog Yazısı", view: "cms" }); });
      res.innerHTML = hits.slice(0, 12).map((h) => `<button type="button" class="search-item" data-gs-view="${h.view}" data-gs-id="${escapeHtml(h.id || "")}" data-gs-tm="${escapeHtml(h.tmId || "")}"><strong>${escapeHtml(h.label)}</strong><span class="pill pill-muted">${escapeHtml(h.sub)}</span></button>`).join("") || `<div class="empty">Sonuç bulunamadı.</div>`;
      res.querySelectorAll("[data-gs-view]").forEach((b) => b.onclick = () => {
        if (b.dataset.gsId) selectedLeadId = b.dataset.gsId;
        if (b.dataset.gsTm) { selectedTmId = b.dataset.gsTm; selectedTmStep = null; }
        closeModal(); go(b.dataset.gsView);
      });
    };
    input.oninput = run; run();
  });
}

function parseHashRoute() {
  const raw = String(window.location.hash || "").replace(/^#/, "").trim();
  if (!raw) return null;
  if (raw.startsWith("basvuru/")) {
    const id = decodeURIComponent(raw.slice(8));
    if (id) { selectedTmId = id; return { view: "appDetail", tmId: id }; }
  }
  const found = Object.entries(VIEW_HASH_MAP).find(([, h]) => h === raw);
  return found ? { view: found[0] } : null;
}

function go(view, updateHash = true) {
  if (mode === "cloud" && currentRole === "editor" && !["overview", "cms", "seo", "access", "notifications"].includes(view)) {
    view = "cms";
  }
  if (view === "appDetail" && !selectedTmId) view = "applications";
  activeView = view;
  const navKey = view === "appDetail" ? "applications" : view;
  document.querySelectorAll(".sb-btn").forEach((b) => b.classList.toggle("active", b.dataset.view === navKey));
  $("tbTitle").textContent = VIEW_TITLES[view] || "Genel Bakış";
  $("sidebar").classList.remove("open"); $("sbBackdrop").classList.remove("open");
  if (updateHash) {
    const nextHash = view === "appDetail" && selectedTmId
      ? `#basvuru/${encodeURIComponent(selectedTmId)}`
      : `#${VIEW_HASH_MAP[view] || "genel-bakis"}`;
    if (window.location.hash !== nextHash) history.pushState(null, "", nextHash);
  }
  render();
}

function createTmAppFromWizard(prefill = null) {
  openNewTrademarkWizard({
    openModal, closeModal, prefill, vatRate: state.settings.vatRate, money, escapeHtml,
    onCreate: async (draft) => {
      const id = "tm-" + Date.now();
      const nowStr = new Date().toLocaleString("tr-TR");
      const item = {
        ref: "MB-" + String(Date.now()).slice(-4),
        brandName: draft.brandName,
        markType: draft.markType,
        clientName: draft.clientName,
        clientContact: draft.clientContact,
        clientTaxId: draft.clientTaxId,
        clientCity: draft.clientCity,
        classes: draft.classes,
        goodsSummary: draft.goodsSummary,
        currentStep: 1,
        priority: draft.priority,
        officialFee: draft.officialFee,
        attorneyFee: draft.attorneyFee,
        includeVat: draft.includeVat,
        feeStatus: "Bekliyor",
        hasPriorityClaim: false, priorityDetails: "", logoRef: "",
        filingNo: "", filingDate: "", filingTime: "", epatsRef: "",
        examResult: "Bekleniyor", examNoticeDate: "",
        bulletinNo: "", publicationDate: "", oppositionStatus: "İtiraz Yok", opponentInfo: "",
        registrationNo: "", registrationDate: "", registrationFeeDeadline: "", registrationFeeStatus: "Bekliyor", certDeliveredDate: "",
        checklist: {},
        timeline: [{ at: nowStr, actor: currentUser?.email || "Yerel Önizleme", text: "Marka başvuru dosyası oluşturuldu (Adım 1: Ön Araştırma)." }],
        notes: draft.notes,
        createdAt: new Date().toISOString().slice(0, 10)
      };
      if (mode === "cloud") {
        await setDoc(doc(db, "applications", id), item).catch(() => toast("Marka başvurusu kaydedilemedi.", true));
      }
      state.applications = [{ id, ...item }, ...(state.applications || [])];
      if (state.settings.soundEnabled) playChime();
      logAudit(`Marka başvurusu başlatıldı: ${item.brandName} (${item.ref})`);
      persist();
      selectedTmId = id; selectedTmStep = 1;
      go("appDetail");
      toast(`${item.brandName} başvurusu adım adım takip için açıldı.`);
    }
  });
}

function renderApplicationsView() {
  return renderApplicationsList({
    applications: state.applications || [],
    stepFilter: tmStepFilter,
    search: tmSearch,
    escapeHtml, formatDate, daysFromToday, demoBannerHtml
  });
}

function renderAppDetailView() {
  const app = (state.applications || []).find((a) => a.id === selectedTmId);
  if (!app) {
    activeView = "applications";
    return renderApplicationsView();
  }
  return renderApplicationDetail({
    app,
    viewStep: selectedTmStep || app.currentStep || 1,
    escapeHtml, formatDate, daysFromToday, money,
    vatRate: state.settings.vatRate,
    phoneClean
  });
}

function renderBulletinSearch() {
  const idx = Array.isArray(state.bulletinIndex) ? state.bulletinIndex : [];
  const allCombined = [
    ...idx.map((b) => ({ src: "Bülten", name: b.brandName || b.name || "", owner: b.owner || "", classes: b.classes || "", no: b.fileNo || b.bulletinNo || "", status: b.status || "Bültende" })),
    ...(state.applications || []).map((a) => ({ src: "Başvurumuz", name: a.brandName, owner: a.clientName, classes: (a.classes || []).join(", "), no: a.filingNo || a.ref, status: `Adım ${a.currentStep}/6` })),
    ...state.portfolio.map((p) => ({ src: "Portföy", name: p.title, owner: p.client, classes: p.classes || "", no: p.fileNo, status: p.stage }))
  ];
  const qRaw = bulletinSearch.trim();
  const q = slugifyTr(qRaw).replace(/-/g, "");
  const c = bulletinClass.trim();
  const matches = allCombined.filter((row) => {
    if (c && !String(row.classes || "").includes(c)) return false;
    if (!q) return true;
    const hay = slugifyTr(`${row.name} ${row.owner} ${row.no}`).replace(/-/g, "");
    return hay.includes(q);
  });

  const tmviewUrl = `https://www.tmdn.org/tmview/#/tmview/results?page=1&pageSize=30&criteria=C${qRaw ? `&basicSearch=${encodeURIComponent(qRaw)}` : ""}`;
  return `
    ${demoBannerHtml()}
    <div class="page-head">
      <div>
        <h1>Bülten &amp; Marka Arama</h1>
        <p>Kendi büro portföyünüz, aktif başvurularınız ve içe aktardığınız haftalık Resmi Marka Bülteni (<code>bulletinIndex</code>) kayıtları içinde yasal tarama yapın.</p>
      </div>
      <div class="head-actions">
        <a class="btn btn-outline btn-sm" href="https://www.turkpatent.gov.tr/marka-arastirma" target="_blank" rel="noopener noreferrer">TÜRKPATENT Resmi ↗</a>
        <a class="btn btn-outline btn-sm" href="${escapeHtml(tmviewUrl)}" target="_blank" rel="noopener noreferrer">TMview (TR Entegre) ↗</a>
        <label class="btn btn-gold btn-sm" style="cursor:pointer;">Bülten JSON/CSV Yükle<input type="file" id="importBulletinInput" accept=".json,.csv,application/json,text/csv" hidden></label>
      </div>
    </div>

    <div class="kpi-grid">
      <div class="card kpi"><div class="kpi-label">Bülten İndeksi</div><div class="kpi-val">${idx.length}</div><span class="kpi-delta">İçe aktarılan kayıt</span></div>
      <div class="card kpi gold"><div class="kpi-label">Aktif Başvurumuz</div><div class="kpi-val">${(state.applications || []).length}</div><span class="kpi-delta">6 aşamalı takip</span></div>
      <div class="card kpi teal"><div class="kpi-label">Portföy Kaydı</div><div class="kpi-val">${state.portfolio.length}</div><span class="kpi-delta">Tescilli &amp; takipli</span></div>
      <div class="card kpi green"><div class="kpi-label">Eşleşen Sonuç</div><div class="kpi-val">${matches.length}</div><span class="kpi-delta">Anlık filtre</span></div>
    </div>

    <div class="card">
      <div class="toolbar">
        <input class="input" id="bulSearchInput" placeholder="Marka adı, sahip veya başvuru no ara…" value="${escapeHtml(bulletinSearch)}">
        <input class="input mono" style="max-width:140px;" id="bulClassInput" placeholder="Sınıf (ör. 35)" value="${escapeHtml(bulletinClass)}">
      </div>
      <div class="table-wrap"><table>
        <thead><tr><th>Kaynak</th><th>Marka / İşaret</th><th>Sahip / Müvekkil</th><th>No</th><th>Sınıf</th><th>Durum</th></tr></thead>
        <tbody>
          ${matches.slice(0, 60).map((m) => `<tr>
            <td><span class="pill ${m.src === "Bülten" ? "pill-gold" : m.src === "Başvurumuz" ? "pill-teal" : "pill-muted"}">${escapeHtml(m.src)}</span></td>
            <td><strong>${escapeHtml(m.name)}</strong></td>
            <td>${escapeHtml(m.owner || "—")}</td>
            <td class="mono nowrap">${escapeHtml(m.no || "—")}</td>
            <td class="mono nowrap">${escapeHtml(m.classes || "—")}</td>
            <td><span class="pill pill-muted">${escapeHtml(m.status)}</span></td>
          </tr>`).join("") || `<tr><td colspan="6" class="empty">Eşleşen kayıt yok. Haftalık bülten dosyanızı (<code>brandName, owner, fileNo, classes, status</code>) yukarıdan içe aktarabilir veya doğrudan <strong>TÜRKPATENT / TMview</strong> bağlantısını açabilirsiniz.</td></tr>`}
        </tbody>
      </table></div>
    </div>
  `;
}

function render() {
  const activeEl = document.activeElement;
  const preserveId = activeEl && ["inboxSearchInput", "crmSearchInput", "pfSearchInput", "cmsSearchInput", "tmSearchInput", "bulSearchInput", "bulClassInput", "smSearchInput", "smContactSearch"].includes(activeEl.id) ? activeEl.id : null;
  const selStart = preserveId ? activeEl.selectionStart : null;
  const selEnd = preserveId ? activeEl.selectionEnd : null;
  const views = {
    overview: renderOverview, applications: renderApplicationsView, appDetail: renderAppDetailView,
    bulletin: renderBulletinSearch,
    safirmail: () => renderSafirMailView(buildMailCtx()),
    inbox: renderInbox, crm: renderCrm, clients: renderClients,
    portfolio: renderPortfolio, deadlines: renderDeadlines, finance: renderFinance,
    emails: renderEmails, cms: renderCms, seo: renderSeo, access: renderAccess,
    notifications: renderNotifications, settings: renderSettings
  };
  const root = $("content");
  root.classList.toggle("content--mail", activeView === "safirmail");
  root.innerHTML = (views[activeView] || renderOverview)();
  bindEvents(root); updateSidebarBadges();
  if (preserveId) {
    const nextEl = root.querySelector("#" + preserveId);
    if (nextEl) {
      nextEl.focus();
      try { if (selStart !== null && selEnd !== null) nextEl.setSelectionRange(selStart, selEnd); } catch {}
    }
  }
}

function saveSettingsPatch(patch) {
  state.settings = { ...state.settings, ...patch };
  if (mode === "cloud") {
    setDoc(doc(db, "settings", "public_bundle"), patch, { merge: true }).catch(() => {});
  }
  persist();
}

function bindEvents(root) {
  const on = (id, fn) => { const el = root.querySelector("#" + id); if (el) el.addEventListener("click", fn); };
  if (activeView === "safirmail") bindSafirMailEvents(root, buildMailCtx());
  root.querySelectorAll("[data-go]").forEach((el) => el.addEventListener("click", () => go(el.dataset.go)));
  root.querySelectorAll("[data-range]").forEach((el) => el.addEventListener("click", () => { rangeFilter = el.dataset.range; render(); }));
  root.querySelectorAll("[data-inbox-filter]").forEach((el) => el.addEventListener("click", () => { inboxFilter = el.dataset.inboxFilter; render(); }));
  root.querySelectorAll("[data-crm-mode]").forEach((el) => el.addEventListener("click", () => { crmMode = el.dataset.crmMode; render(); }));
  root.querySelectorAll("[data-dl-range]").forEach((el) => el.addEventListener("click", () => { deadlineRange = Number(el.dataset.dlRange); render(); }));

  on("heroAddTm", () => createTmAppFromWizard(null));
  on("newTmAppBtn", () => createTmAppFromWizard(null));
  on("heroAddLead", openNewLeadModal); on("addLeadInView", openNewLeadModal);
  on("exportAppsCsv", () => csvDownload("marka-basvurulari.csv", ["Ref", "Marka Adı", "Müvekkil", "Tür", "Sınıflar", "Adım", "Başvuru No", "Başvuru Tarihi", "Bülten Tarihi", "Tescil No"], (state.applications || []).map((a) => [a.ref, a.brandName, a.clientName, a.markType, (a.classes || []).join(", "), `${a.currentStep}/6`, a.filingNo, a.filingDate, a.publicationDate, a.registrationNo])));

  const tmSearchInp = root.querySelector("#tmSearchInput");
  if (tmSearchInp) tmSearchInp.addEventListener("input", () => { tmSearch = tmSearchInp.value; render(); });
  const bulInp = root.querySelector("#bulSearchInput");
  if (bulInp) bulInp.addEventListener("input", () => { bulletinSearch = bulInp.value; render(); });
  const bulCls = root.querySelector("#bulClassInput");
  if (bulCls) bulCls.addEventListener("input", () => { bulletinClass = bulCls.value; render(); });
  const impBul = root.querySelector("#importBulletinInput");
  if (impBul) impBul.addEventListener("change", async () => {
    const file = impBul.files?.[0]; if (!file) return;
    try {
      const text = await file.text();
      let rows = [];
      if (file.name.toLowerCase().endsWith(".json")) {
        const parsed = JSON.parse(text);
        if (!Array.isArray(parsed)) throw new Error("JSON dizisi bekleniyor.");
        rows = parsed;
      } else {
        const lines = text.replace(/\r\n/g, "\n").split("\n").filter(Boolean);
        const sep = lines[0].includes(";") ? ";" : ",";
        const headers = lines[0].split(sep).map((h) => h.replace(/^"|"$/g, "").trim().toLowerCase());
        rows = lines.slice(1).map((ln) => {
          const cols = ln.split(sep).map((c) => c.replace(/^"|"$/g, "").trim());
          const obj = {};
          headers.forEach((h, i) => { obj[h] = cols[i] || ""; });
          return {
            brandName: obj.brandname || obj.marka || obj.title || obj.ad || cols[0],
            owner: obj.owner || obj.sahip || obj.client || cols[1] || "",
            fileNo: obj.fileno || obj.basvuruno || obj.no || cols[2] || "",
            classes: obj.classes || obj.sinif || obj.nice || cols[3] || "",
            status: obj.status || obj.durum || "Bültende"
          };
        });
      }
      const valid = rows.filter((r) => r && (r.brandName || r.name)).slice(0, 200);
      if (!valid.length) throw new Error("Geçerli kayıt bulunamadı.");
      for (let i = 0; i < valid.length; i++) {
        const r = valid[i];
        const id = `bul-${Date.now()}-${i}`;
        const item = { brandName: String(r.brandName || r.name).trim(), owner: String(r.owner || "").trim(), fileNo: String(r.fileNo || "").trim(), classes: String(r.classes || "").trim(), status: String(r.status || "Bültende").trim() };
        if (mode === "cloud") await setDoc(doc(db, "bulletinIndex", id), item);
        else state.bulletinIndex.unshift({ id, ...item });
      }
      logAudit(`${valid.length} bülten kaydı içe aktarıldı.`);
      persist(); render(); toast(`${valid.length} bülten kaydı eklendi.`);
    } catch (err) {
      toast(err.message || "Dosya okunamadı.", true);
    }
    impBul.value = "";
  });
  root.querySelectorAll("[data-tm-filter]").forEach((el) => el.addEventListener("click", () => { tmStepFilter = el.dataset.tmFilter; render(); }));
  root.querySelectorAll("[data-open-tm]").forEach((el) => el.addEventListener("click", () => {
    selectedTmId = el.dataset.openTm; selectedTmStep = null; go("appDetail");
  }));
  on("tmBackToList", () => { selectedTmId = null; selectedTmStep = null; go("applications"); });

  // Trademark detail step-by-step interactions
  const activeTm = (state.applications || []).find((a) => a.id === selectedTmId);
  const saveTmPatch = async (patch, logText = null) => {
    if (!activeTm) return;
    const timeline = [...(activeTm.timeline || [])];
    if (logText) timeline.unshift({ at: new Date().toLocaleString("tr-TR"), actor: currentUser?.email || "Yerel Önizleme", text: logText });
    const fullPatch = { ...patch, timeline: timeline.slice(0, 60) };
    Object.assign(activeTm, fullPatch);
    if (mode === "cloud") await updateDoc(doc(db, "applications", activeTm.id), fullPatch).catch(() => toast("Güncelleme hatası.", true));
    persist();
  };
  const collectStepFormPatch = (formEl) => {
    const fd = new FormData(formEl);
    const stepNum = Number(formEl.dataset.step);
    const patch = {};
    if (stepNum === 1) {
      patch.brandName = String(fd.get("brandName") || activeTm.brandName).trim();
      patch.markType = String(fd.get("markType") || activeTm.markType);
      patch.priority = String(fd.get("priority") || "normal");
      patch.clientName = String(fd.get("clientName") || activeTm.clientName).trim();
      patch.clientContact = String(fd.get("clientContact") || "").trim();
      patch.clientTaxId = String(fd.get("clientTaxId") || "").trim();
      patch.clientCity = String(fd.get("clientCity") || "").trim();
      patch.classes = String(fd.get("classes") || "").split(/[,\s]+/).map((s) => s.trim()).filter(Boolean);
      patch.goodsSummary = String(fd.get("goodsSummary") || "").trim();
    } else if (stepNum === 2) {
      patch.officialFee = Number(fd.get("officialFee") || 0);
      patch.attorneyFee = Number(fd.get("attorneyFee") || 0);
      patch.feeStatus = String(fd.get("feeStatus") || "Bekliyor");
      patch.logoRef = String(fd.get("logoRef") || "").trim();
      patch.includeVat = fd.get("includeVat") === "on";
      patch.hasPriorityClaim = fd.get("hasPriorityClaim") === "on";
      patch.priorityDetails = String(fd.get("priorityDetails") || "").trim();
    } else if (stepNum === 3) {
      patch.filingNo = String(fd.get("filingNo") || "").trim();
      patch.filingDate = String(fd.get("filingDate") || "");
      patch.filingTime = String(fd.get("filingTime") || "").trim();
      patch.epatsRef = String(fd.get("epatsRef") || "").trim();
    } else if (stepNum === 4) {
      patch.examResult = String(fd.get("examResult") || "Bekleniyor");
      patch.examNoticeDate = String(fd.get("examNoticeDate") || "");
    } else if (stepNum === 5) {
      patch.bulletinNo = String(fd.get("bulletinNo") || "").trim();
      patch.publicationDate = String(fd.get("publicationDate") || "");
      patch.oppositionStatus = String(fd.get("oppositionStatus") || "İtiraz Yok");
      patch.opponentInfo = String(fd.get("opponentInfo") || "").trim();
    } else if (stepNum === 6) {
      patch.registrationNo = String(fd.get("registrationNo") || "").trim();
      patch.registrationDate = String(fd.get("registrationDate") || "");
      patch.registrationFeeDeadline = String(fd.get("registrationFeeDeadline") || "");
      patch.registrationFeeStatus = String(fd.get("registrationFeeStatus") || "Bekliyor");
      patch.certDeliveredDate = String(fd.get("certDeliveredDate") || "");
    }
    return patch;
  };

  root.querySelectorAll("[data-tm-step]").forEach((btn) => btn.addEventListener("click", () => {
    selectedTmStep = Number(btn.dataset.tmStep); render();
  }));
  root.querySelectorAll("[data-tm-check]").forEach((cb) => cb.addEventListener("change", async () => {
    if (!activeTm) return;
    const key = cb.dataset.tmCheck;
    const checklist = { ...(activeTm.checklist || {}), [key]: cb.checked };
    const lbl = cb.closest("label")?.textContent?.trim() || key;
    await saveTmPatch({ checklist }, `${cb.checked ? "Tamamlandı" : "Geri alındı"}: ${lbl}`);
    render();
  }));
  const tmStepForm = root.querySelector("#tmStepForm");
  if (tmStepForm) tmStepForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const sNum = Number(tmStepForm.dataset.step);
    await saveTmPatch(collectStepFormPatch(tmStepForm), `Adım ${sNum} (${TM_STEPS[sNum - 1].short}) bilgileri kaydedildi.`);
    render(); toast(`Adım ${sNum} kaydedildi.`);
  });
  on("tmPrevStepBtn", () => {
    const curV = selectedTmStep || Number(activeTm?.currentStep || 1);
    if (curV > 1) { selectedTmStep = curV - 1; render(); }
  });
  on("tmAdvanceStepBtn", async () => {
    if (!tmStepForm || !activeTm) return;
    const sNum = Number(tmStepForm.dataset.step);
    const patch = collectStepFormPatch(tmStepForm);
    const nextStep = Math.min(6, sNum + 1);
    const isAdvancing = nextStep > Number(activeTm.currentStep || 1);
    if (isAdvancing) patch.currentStep = nextStep;
    await saveTmPatch(patch, isAdvancing ? `Adım ${sNum} tamamlandı → Adım ${nextStep} (${TM_STEPS[nextStep - 1].short}) başlatıldı.` : `Adım ${sNum} kaydedildi.`);
    selectedTmStep = nextStep;
    logAudit(`${activeTm.brandName}: Adım ${nextStep}/${TM_STEPS.length}`);
    render();
    toast(isAdvancing ? `Adım ${nextStep} (${TM_STEPS[nextStep - 1].short}) aşamasına geçildi!` : "Sonraki adıma geçildi.");
  });
  const tmNoteForm = root.querySelector("#tmNoteForm");
  if (tmNoteForm) tmNoteForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const notes = String(tmNoteForm.notes.value || "").trim();
    await saveTmPatch({ notes }, "Dosya notu güncellendi.");
    render(); toast("Not kaydedildi.");
  });
  on("tmPrintBtn", () => {
    if (!activeTm) return;
    openModal(`A4 Marka Süreç Raporu — ${activeTm.ref}`, buildA4ApplicationHtml(activeTm, state.settings, { escapeHtml, formatDate, daysFromToday, money }), (box) => {
      box.querySelector("#printNowBtn").onclick = () => window.print();
    });
  });
  on("tmMakeQuoteBtn", async () => {
    if (!activeTm) return;
    const id = "q-" + Date.now();
    const q = { no: "TKL-" + String(Date.now()).slice(-4), client: activeTm.clientName, subject: `${activeTm.brandName} Marka Başvurusu (${(activeTm.classes || []).join(", ") || "Sınıf belirlenecek"})`, officialFee: Number(activeTm.officialFee || 0), attorneyFee: Number(activeTm.attorneyFee || 0), includeVat: Boolean(activeTm.includeVat), status: activeTm.feeStatus === "Tahsil Edildi" ? "Tahsil Edildi" : "Gönderildi", date: new Date().toISOString().slice(0, 10) };
    if (mode === "cloud") await setDoc(doc(db, "quotes", id), q).catch(() => toast("Teklif hatası.", true));
    else state.quotes.unshift({ id, ...q });
    logAudit(`Marka başvurusundan teklif oluşturuldu: ${q.no}`); persist(); toast(`${q.no} teklif modülüne aktarıldı.`);
  });
  on("tmSyncPortfolioBtn", async () => {
    if (!activeTm) return;
    const id = "pf-" + activeTm.id;
    const crits = getAppCriticalDate(activeTm, daysFromToday);
    const nextDeadline = crits.find((c) => c.days >= -30)?.date || "";
    const ren = activeTm.filingDate ? `${Number(activeTm.filingDate.slice(0, 4)) + 10}${activeTm.filingDate.slice(4)}` : dateOffset(3650);
    const pf = { fileNo: activeTm.filingNo || activeTm.ref, title: activeTm.brandName, client: activeTm.clientName, type: "Marka", classes: (activeTm.classes || []).join(", "), stage: TM_STEPS[(activeTm.currentStep || 1) - 1].short, filingDate: activeTm.filingDate || new Date().toISOString().slice(0, 10), deadlineDate: nextDeadline, renewalDate: ren, notes: `Kaynak: ${activeTm.ref} (Adım ${activeTm.currentStep}/6)` };
    if (mode === "cloud") await setDoc(doc(db, "portfolio", id), pf, { merge: true }).catch(() => toast("Portföy aktarım hatası.", true));
    else {
      const idx = state.portfolio.findIndex((p) => p.id === id);
      if (idx >= 0) state.portfolio[idx] = { id, ...pf };
      else state.portfolio.unshift({ id, ...pf });
    }
    logAudit(`Marka başvurusu portföye aktarıldı: ${activeTm.ref}`); persist(); toast("Portföy kaydı güncellendi.");
  });
  on("tmDeleteBtn", async () => {
    if (!activeTm) return;
    if (!window.confirm(`“${activeTm.brandName}” başvurusu silinsin mi?`)) return;
    if (mode === "cloud") await deleteDoc(doc(db, "applications", activeTm.id)).catch(() => {});
    state.applications = (state.applications || []).filter((a) => a.id !== activeTm.id);
    logAudit(`Marka başvurusu silindi: ${activeTm.ref}`);
    selectedTmId = null; selectedTmStep = null; persist(); go("applications"); toast("Başvuru silindi.");
  });

  root.querySelectorAll("[data-start-tm-lead]").forEach((btn) => btn.addEventListener("click", () => {
    const lead = state.leads.find((l) => l.id === btn.dataset.startTmLead); if (!lead) return;
    const brandMatch = String(lead.message || "").match(/Marka adı:\s*([^\n]+)/i);
    const extracted = brandMatch ? brandMatch[1].trim() : "";
    createTmAppFromWizard({
      brandName: extracted,
      clientName: lead.fullName,
      clientContact: lead.contact,
      clientCity: lead.city || "Adana",
      priority: lead.priority || "normal",
      goodsSummary: String(lead.message || "").slice(0, 240),
      notes: `Web talebinden oluşturuldu (${lead.ref}).`
    });
  }));
  on("heroAddPf", () => openPortfolioModal(null)); on("addPortfolioBtn", () => openPortfolioModal(null));
  on("heroAddQuote", () => openQuoteModal(null)); on("addQuoteBtn", () => openQuoteModal(null));
  on("printReportBtn", openA4Report); on("composeEmailBtn", () => openEmailModal(null, null));

  on("customizeWidgetsBtn", () => {
    openModal("Genel Bakış Bileşenleri", `<div style="display:grid;gap:12px;">${[["showTrend", "Aylık Başvuru Trendi"], ["showFunnel", "Dönüşüm Hunisi"], ["showCities", "Şehir Dağılımı"]].map(([k, lbl]) => `<label style="display:flex;align-items:center;gap:10px;font-size:14px;"><input type="checkbox" data-w-key="${k}" ${state.widgets[k] ? "checked" : ""} style="width:18px;height:18px;accent-color:var(--petrol);">${lbl}</label>`).join("")}</div>`, (box) => {
      box.querySelectorAll("[data-w-key]").forEach((cb) => cb.addEventListener("change", () => { state.widgets[cb.dataset.wKey] = cb.checked; persist(); render(); }));
    });
  });

  const inboxInp = root.querySelector("#inboxSearchInput"); if (inboxInp) inboxInp.addEventListener("input", () => { inboxSearch = inboxInp.value; render(); });
  const crmInp = root.querySelector("#crmSearchInput"); if (crmInp) crmInp.addEventListener("input", () => { crmSearch = crmInp.value; render(); });
  const pfInp = root.querySelector("#pfSearchInput"); if (pfInp) pfInp.addEventListener("input", () => { pfSearch = pfInp.value; render(); });
  const pfSel = root.querySelector("#pfTypeSelect"); if (pfSel) pfSel.addEventListener("change", () => { pfFilterType = pfSel.value; render(); });
  const cmsInp = root.querySelector("#cmsSearchInput"); if (cmsInp) cmsInp.addEventListener("input", () => { cmsSearch = cmsInp.value; render(); });
  const cmsSel = root.querySelector("#cmsStatusSel"); if (cmsSel) cmsSel.addEventListener("change", () => { cmsStatusFilter = cmsSel.value; render(); });

  root.querySelectorAll("[data-bulk-id]").forEach((cb) => cb.addEventListener("change", () => { cb.checked ? bulkSelected.add(cb.dataset.bulkId) : bulkSelected.delete(cb.dataset.bulkId); render(); }));
  on("bulkClear", () => { bulkSelected.clear(); render(); });
  on("bulkMarkRead", () => { state.leads.forEach((l) => { if (bulkSelected.has(l.id)) { l.unread = false; if (mode === "cloud") updateDoc(doc(db, "submissions", l.id), { unread: false }).catch(() => {}); } }); bulkSelected.clear(); persist(); render(); toast("Okundu işaretlendi."); });
  on("bulkToQuoted", () => { state.leads.forEach((l) => { if (bulkSelected.has(l.id)) { l.status = "quoted"; if (mode === "cloud") updateDoc(doc(db, "submissions", l.id), { status: "quoted" }).catch(() => {}); } }); bulkSelected.clear(); persist(); render(); toast("Teklif aşamasına taşındı."); });
  on("bulkDelete", () => { const ids = [...bulkSelected]; if (mode === "cloud") ids.forEach((id) => deleteDoc(doc(db, "submissions", id)).catch(() => {})); state.leads = state.leads.filter((l) => !bulkSelected.has(l.id)); bulkSelected.clear(); logAudit(`${ids.length} başvuru toplu silindi.`); persist(); render(); toast("Seçili başvurular silindi."); });

  root.querySelectorAll("[data-pick-lead]").forEach((el) => el.addEventListener("click", () => {
    selectedLeadId = el.dataset.pickLead; const item = state.leads.find((l) => l.id === selectedLeadId);
    if (item?.unread) { item.unread = false; if (mode === "cloud") updateDoc(doc(db, "submissions", item.id), { unread: false }).catch(() => {}); persist(); }
    render();
  }));
  on("refreshInboxBtn", refreshSubmissions);
  root.querySelectorAll("[data-mark-read-lead]").forEach((btn) => btn.addEventListener("click", () => {
    const item = state.leads.find((l) => l.id === btn.dataset.markReadLead); if (!item) return;
    item.unread = false;
    if (mode === "cloud") updateDoc(doc(db, "submissions", item.id), { unread: false }).catch(() => {});
    persist(); render(); toast("Okundu olarak işaretlendi.");
  }));
  root.querySelectorAll("[data-open-lead]").forEach((el) => el.addEventListener("click", () => {
    selectedLeadId = el.dataset.openLead;
    const item = state.leads.find((l) => l.id === selectedLeadId);
    if (item?.unread) {
      item.unread = false;
      if (mode === "cloud") updateDoc(doc(db, "submissions", item.id), { unread: false }).catch(() => {});
      persist();
    }
    go("inbox");
  }));
  root.querySelectorAll("[data-status-lead]").forEach((sel) => sel.addEventListener("change", () => {
    const item = state.leads.find((l) => l.id === sel.dataset.statusLead); if (!item) return;
    item.status = sel.value; if (mode === "cloud") updateDoc(doc(db, "submissions", item.id), { status: sel.value }).catch(() => {});
    logAudit(`${item.fullName} aşaması: ${statusMeta(sel.value).label}`); persist(); render(); toast("Aşama güncellendi.");
  }));
  root.querySelectorAll("[data-prio-lead]").forEach((sel) => sel.addEventListener("change", () => {
    const item = state.leads.find((l) => l.id === sel.dataset.prioLead); if (!item) return;
    item.priority = sel.value; if (mode === "cloud") updateDoc(doc(db, "submissions", item.id), { priority: sel.value }).catch(() => {});
    persist(); render(); toast("Öncelik güncellendi.");
  }));
  root.querySelectorAll("[data-toggle-tag]").forEach((btn) => btn.addEventListener("click", () => {
    const item = state.leads.find((l) => l.id === btn.dataset.tagLead); if (!item) return;
    item.tags = item.tags || []; item.tags = item.tags.includes(btn.dataset.toggleTag) ? item.tags.filter((t) => t !== btn.dataset.toggleTag) : [...item.tags, btn.dataset.toggleTag];
    if (mode === "cloud") updateDoc(doc(db, "submissions", item.id), { tags: item.tags }).catch(() => {});
    persist(); render();
  }));
  root.querySelectorAll("[data-convert-lead]").forEach((btn) => btn.addEventListener("click", async () => {
    const lead = state.leads.find((l) => l.id === btn.dataset.convertLead); if (!lead) return;
    const id = "pf-" + Date.now();
    const pf = { fileNo: "2026/" + String(Date.now()).slice(-5), title: `${lead.fullName} Dosyası`, client: lead.fullName, type: lead.topic === "patent" ? "Patent" : lead.topic === "tasarim" ? "Tasarım" : "Marka", classes: "", stage: "Şekli İnceleme", filingDate: new Date().toISOString().slice(0, 10), deadlineDate: dateOffset(60), renewalDate: dateOffset(3650), notes: `Kaynak: ${lead.ref}` };
    if (mode === "cloud") {
      await setDoc(doc(db, "portfolio", id), pf).catch(() => toast("Firestore yazma hatası.", true));
      await updateDoc(doc(db, "submissions", lead.id), { status: "filed" }).catch(() => {});
    } else state.portfolio.unshift({ id, ...pf });
    lead.status = "filed";
    logAudit(`Başvuru dosyaya dönüştürüldü: ${lead.ref} -> ${pf.fileNo}`); persist(); go("portfolio"); toast("Dosya portföyüne eklendi.");
  }));
  root.querySelectorAll("[data-compose-for]").forEach((btn) => btn.addEventListener("click", () => openEmailModal(state.leads.find((l) => l.id === btn.dataset.composeFor), state.templates[0])));
  root.querySelectorAll("[data-delete-lead]").forEach((btn) => btn.addEventListener("click", () => {
    const id = btn.dataset.deleteLead;
    const item = state.leads.find((l) => l.id === id);
    if (!window.confirm(`“${item?.fullName || "Bu başvuru"}” kaydı silinsin mi?`)) return;
    if (mode === "cloud") deleteDoc(doc(db, "submissions", id)).catch(() => {});
    state.leads = state.leads.filter((l) => l.id !== id); if (selectedLeadId === id) selectedLeadId = state.leads[0]?.id || null;
    logAudit("Başvuru silindi."); persist(); render(); toast("Silindi.");
  }));
  const noteForm = root.querySelector("#addNoteForm");
  if (noteForm) noteForm.addEventListener("submit", (e) => {
    e.preventDefault(); const item = state.leads.find((l) => l.id === noteForm.dataset.noteLead);
    const val = noteForm.note.value.trim(); if (!item || !val) return;
    item.notes = item.notes || []; item.notes.unshift({ text: val, at: new Date().toISOString().slice(0, 10) });
    if (mode === "cloud") updateDoc(doc(db, "submissions", item.id), { notes: item.notes }).catch(() => {});
    persist(); render(); toast("Not eklendi.");
  });

  root.querySelectorAll("[data-edit-pf]").forEach((btn) => btn.addEventListener("click", () => openPortfolioModal(state.portfolio.find((p) => p.id === btn.dataset.editPf))));
  root.querySelectorAll("[data-del-portfolio]").forEach((btn) => btn.addEventListener("click", () => { const id = btn.dataset.delPortfolio; if (mode === "cloud") deleteDoc(doc(db, "portfolio", id)).catch(() => {}); state.portfolio = state.portfolio.filter((p) => p.id !== id); logAudit("Portföy dosyası silindi."); persist(); render(); toast("Dosya silindi."); }));
  root.querySelectorAll("[data-ics-pf]").forEach((btn) => btn.addEventListener("click", () => { const p = state.portfolio.find((x) => x.id === btn.dataset.icsPf); if (p) exportIcs(`${p.title} (${p.fileNo})`, p.deadlineDate || p.renewalDate, `${p.client} • ${p.stage}`); }));
  root.querySelectorAll("[data-ics-raw]").forEach((btn) => btn.addEventListener("click", () => exportIcs(btn.dataset.icsRaw, btn.dataset.icsDate, btn.dataset.icsNote)));
  root.querySelectorAll("[data-del-rem]").forEach((btn) => btn.addEventListener("click", () => {
    const id = btn.dataset.delRem;
    if (mode === "cloud") deleteDoc(doc(db, "reminders", id)).catch(() => {});
    state.reminders = state.reminders.filter((r) => r.id !== id); persist(); render(); toast("Hatırlatma silindi.");
  }));
  on("addReminderBtn", () => {
    openModal("Yeni Hatırlatma / Oturum", `<form id="mRemForm" class="form-grid"><div class="field full"><label>Başlık *</label><input class="input" name="title" required></div><div class="field"><label>Tür</label><select class="select" name="type"><option>Arabuluculuk</option><option>Geri Arama</option><option>Bülten İtirazı</option><option>Duruşma</option></select></div><div class="field"><label>Tarih *</label><input class="input" type="date" name="date" value="${dateOffset(7)}" required></div><div class="field full"><label>Not</label><input class="input" name="note"></div><div class="full" style="display:flex;justify-content:flex-end;"><button class="btn btn-gold" type="submit">Ekle</button></div></form>`, (box) => {
      box.querySelector("#mRemForm").onsubmit = async (e) => {
        e.preventDefault(); const fd = new FormData(e.target);
        const id = "rem-" + Date.now();
        const item = { title: String(fd.get("title")).trim(), type: String(fd.get("type")), date: String(fd.get("date")), note: String(fd.get("note") || "").trim() };
        if (mode === "cloud") await setDoc(doc(db, "reminders", id), item).catch(() => toast("Hatırlatma kaydedilemedi.", true));
        else state.reminders.unshift({ id, ...item });
        logAudit(`Hatırlatma eklendi: ${item.title}`);
        persist(); closeModal(); render(); toast("Hatırlatma eklendi.");
      };
    });
  });

  root.querySelectorAll("[data-print-quote]").forEach((btn) => btn.addEventListener("click", () => openA4Quote(state.quotes.find((q) => q.id === btn.dataset.printQuote))));
  root.querySelectorAll("[data-edit-quote]").forEach((btn) => btn.addEventListener("click", () => openQuoteModal(state.quotes.find((q) => q.id === btn.dataset.editQuote))));
  root.querySelectorAll("[data-quote-status]").forEach((sel) => sel.addEventListener("change", () => {
    const q = state.quotes.find((x) => x.id === sel.dataset.quoteStatus); if (!q) return;
    q.status = sel.value;
    if (mode === "cloud") updateDoc(doc(db, "quotes", q.id), { status: sel.value }).catch(() => toast("Durum güncellenemedi.", true));
    logAudit(`Teklif durumu: ${q.no} -> ${sel.value}`); persist(); render(); toast("Teklif durumu güncellendi.");
  }));
  root.querySelectorAll("[data-del-quote]").forEach((btn) => btn.addEventListener("click", () => { const id = btn.dataset.delQuote; if (mode === "cloud") deleteDoc(doc(db, "quotes", id)).catch(() => {}); state.quotes = state.quotes.filter((q) => q.id !== id); logAudit("Teklif silindi."); persist(); render(); toast("Teklif silindi."); }));

  root.querySelectorAll("[data-use-tpl]").forEach((btn) => btn.addEventListener("click", () => openEmailModal(null, state.templates.find((t) => t.id === btn.dataset.useTpl))));
  root.querySelectorAll("[data-edit-tpl]").forEach((btn) => btn.addEventListener("click", () => openTemplateModal(state.templates.find((t) => t.id === btn.dataset.editTpl))));
  root.querySelectorAll("[data-del-tpl]").forEach((btn) => btn.addEventListener("click", () => {
    const id = btn.dataset.delTpl;
    if (mode === "cloud") deleteDoc(doc(db, "emailTemplates", id)).catch(() => {});
    state.templates = state.templates.filter((t) => t.id !== id); persist(); render(); toast("Şablon silindi.");
  }));
  on("addTemplateBtn", () => openTemplateModal(null));

  on("copySigHtml", () => {
    if (!navigator.clipboard?.writeText) return toast("Tarayıcı kopyalama desteği kapalı.", true);
    navigator.clipboard.writeText(buildSignatureHtml(state.settings)).then(() => toast("HTML imza kodu kopyalandı.")).catch(() => toast("Kopyalama başarısız.", true));
  });
  on("copySigRich", async () => {
    try { await navigator.clipboard.write([new ClipboardItem({ "text/html": new Blob([buildSignatureHtml(state.settings)], { type: "text/html" }) })]); toast("Zengin imza kopyalandı."); }
    catch { toast("HTML Kodu Kopyala düğmesini kullanın."); }
  });

  on("addPostBtn", () => openPostModal(null));
  on("seedDefaultPostsBtn", seedDefaultPostsToCloud);
  on("seedDefaultPostsBtn2", seedDefaultPostsToCloud);
  root.querySelectorAll("[data-edit-post]").forEach((btn) => btn.addEventListener("click", () => {
    const id = btn.dataset.editPost;
    const found = getCmsPosts().find((p) => (p.id || p.slug) === id);
    if (found) openPostModal(found);
  }));
  root.querySelectorAll("[data-toggle-post]").forEach((btn) => btn.addEventListener("click", async () => {
    const id = btn.dataset.togglePost;
    const list = getCmsPosts();
    const target = list.find((p) => (p.id || p.slug) === id); if (!target) return;
    const next = (target.status === "published" || target.status === "Yayında") ? "draft" : "published";
    if (mode === "cloud") {
      await updateDoc(doc(db, "posts", id), { status: next }).catch(() => toast("Durum güncellenemedi.", true));
      await markPostsAuthoritative();
    } else {
      target.status = next;
      try { localStorage.setItem(BLOG_STORE_KEY, JSON.stringify(list)); } catch {}
    }
    logAudit(`Blog durumu: ${target.title} -> ${next}`); render(); toast(next === "published" ? "Yazı yayına alındı." : "Yazı taslağa alındı.");
  }));
  root.querySelectorAll("[data-del-post]").forEach((btn) => btn.addEventListener("click", async () => {
    const id = btn.dataset.delPost;
    if (mode === "cloud") {
      await deleteDoc(doc(db, "posts", id)).catch(() => toast("Silme hatası.", true));
      await markPostsAuthoritative();
    } else {
      const list = readSharedBlogPosts().filter((p) => (p.id || p.slug) !== id);
      try { localStorage.setItem(BLOG_STORE_KEY, JSON.stringify(list)); } catch {}
    }
    logAudit("Blog yazısı silindi."); render(); toast("Yazı silindi.");
  }));

  on("addFaqBtn", () => openFaqModal(null));
  root.querySelectorAll("[data-edit-faq]").forEach((btn) => btn.addEventListener("click", () => openFaqModal(state.faqs.find((f) => f.id === btn.dataset.editFaq))));
  root.querySelectorAll("[data-toggle-faq]").forEach((btn) => btn.addEventListener("click", async () => {
    const f = state.faqs.find((x) => x.id === btn.dataset.toggleFaq); if (!f) return;
    const nextPub = !(f.status === "published" || f.status === "Yayında");
    f.status = nextPub ? "Yayında" : "Taslak";
    if (mode === "cloud") await updateDoc(doc(db, "faqs", f.id), { status: nextPub ? "published" : "draft" }).catch(() => {});
    persist(); render(); toast(nextPub ? "SSS yayında." : "SSS taslakta.");
  }));
  root.querySelectorAll("[data-del-faq]").forEach((btn) => btn.addEventListener("click", () => {
    const id = btn.dataset.delFaq;
    if (mode === "cloud") deleteDoc(doc(db, "faqs", id)).catch(() => {});
    state.faqs = state.faqs.filter((f) => f.id !== id); logAudit("SSS silindi."); persist(); render(); toast("SSS silindi.");
  }));

  on("addAdminBtn", openAddAdminModal);
  root.querySelectorAll("[data-admin-role]").forEach((sel) => sel.addEventListener("change", async () => {
    const id = sel.dataset.adminRole;
    if (id === PRIMARY_SUPERADMIN_EMAIL) return;
    const a = state.admins.find((x) => x.id === id); if (!a) return;
    a.role = sel.value;
    if (mode === "cloud") await updateDoc(doc(db, "admins", id), { role: sel.value, updatedAt: new Date().toISOString() }).catch(() => toast("Rol güncellenemedi.", true));
    logAudit(`Yetki rolü değiştirildi: ${id} -> ${sel.value}`); persist(); render(); toast("Rol güncellendi.");
  }));
  root.querySelectorAll("[data-toggle-admin]").forEach((btn) => btn.addEventListener("click", async () => {
    const id = btn.dataset.toggleAdmin;
    if (id === PRIMARY_SUPERADMIN_EMAIL) return;
    const a = state.admins.find((x) => x.id === id); if (!a) return;
    const next = a.status === "disabled" ? "active" : "disabled";
    a.status = next;
    if (mode === "cloud") await updateDoc(doc(db, "admins", id), { status: next, updatedAt: new Date().toISOString() }).catch(() => toast("Durum güncellenemedi.", true));
    logAudit(`Yetkili durumu: ${id} -> ${next}`); persist(); render(); toast(next === "active" ? "Hesap aktifleştirildi." : "Hesap durduruldu.");
  }));
  root.querySelectorAll("[data-del-admin]").forEach((btn) => btn.addEventListener("click", async () => {
    const id = btn.dataset.delAdmin;
    if (id === PRIMARY_SUPERADMIN_EMAIL) return toast("Ana süperadmin kaldırılamaz.", true);
    if (mode === "cloud") await deleteDoc(doc(db, "admins", id)).catch(() => toast("Kaldırma hatası.", true));
    state.admins = state.admins.filter((x) => x.id !== id);
    logAudit(`Yetkili kaldırıldı: ${id}`); persist(); render(); toast("Yetkili kaldırıldı.");
  }));

  const cpForm = root.querySelector("#changePasswordForm");
  if (cpForm) cpForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const cur = root.querySelector("#cpCurrent").value;
    const nxt = root.querySelector("#cpNew").value;
    const cnf = root.querySelector("#cpConfirm").value;
    if (nxt.length < 8) return toast("Yeni şifre en az 8 karakter olmalıdır.", true);
    if (nxt !== cnf) return toast("Yeni şifreler eşleşmiyor.", true);
    try {
      const cred = EmailAuthProvider.credential(currentUser.email, cur);
      await reauthenticateWithCredential(currentUser, cred);
      await updatePassword(currentUser, nxt);
      cpForm.reset();
      logAudit("Oturum şifresi güncellendi.");
      toast("Şifreniz başarıyla güncellendi.");
    } catch (err) {
      toast(mapAuthError(err), true);
    }
  });

  const urgentSel = root.querySelector("#urgentThreshSel"); if (urgentSel) urgentSel.addEventListener("change", () => { saveSettingsPatch({ urgentDays: Number(urgentSel.value) }); toast("Uyarı eşiği güncellendi."); });
  const soundCb = root.querySelector("#soundToggle"); if (soundCb) soundCb.addEventListener("change", () => { saveSettingsPatch({ soundEnabled: soundCb.checked }); toast("Ses ayarı kaydedildi."); });
  on("testChimeBtn", playChime);
  on("reqNotifPermBtn", () => { if (!("Notification" in window)) return toast("Desteklenmiyor.", true); Notification.requestPermission().then((p) => toast(p === "granted" ? "İzin verildi." : "İzin reddedildi.")); });

  on("clearSampleBtn", () => { state.isSampleSeeded = false; state.leads = []; state.portfolio = []; state.quotes = []; state.reminders = []; state.emails = []; logAudit("Örnek veriler temizlendi."); persist(); render(); toast("Örnek veriler temizlendi."); });
  on("resetSampleBtn", () => { state = makeSeedState(); selectedLeadId = state.leads[0]?.id || null; persist(); render(); toast("Örnek veriler yenilendi."); });

  on("exportOverviewCsv", () => csvDownload("basvurular.csv", ["Ref", "Ad Soyad", "Şehir", "İletişim", "Konu", "Aşama", "Tarih"], state.leads.map((l) => [l.ref, l.fullName, l.city, l.contact, TOPIC_LABELS[l.topic] || l.topic, statusMeta(l.status).label, l.createdAt])));
  on("exportLeadsCsv", () => csvDownload("basvurular.csv", ["Ref", "Ad Soyad", "Şehir", "İletişim", "Konu", "Aşama", "Tarih"], state.leads.map((l) => [l.ref, l.fullName, l.city, l.contact, TOPIC_LABELS[l.topic] || l.topic, statusMeta(l.status).label, l.createdAt])));
  on("exportPortfolioCsv", () => csvDownload("portfoy.csv", ["Dosya No", "İşaret/Buluş", "Müvekkil", "Tür", "Sınıf", "Aşama", "Kritik Tarih"], state.portfolio.map((p) => [p.fileNo, p.title, p.client, p.type, p.classes, p.stage, p.deadlineDate || p.renewalDate])));
  on("exportFinanceCsv", () => csvDownload("teklif-harc.csv", ["No", "Müvekkil", "Konu", "Harç", "Vekalet", "Genel Toplam", "Durum"], state.quotes.map((q) => { const t = quoteTotal(q); return [q.no, q.client, q.subject, t.official, t.attorney, t.grand, q.status]; })));
  on("exportClientsCsv", () => csvDownload("muvekkiller.csv", ["Müvekkil", "İletişim", "Şehir", "Başvuru", "Dosya", "Açık Bakiye"], buildClientList().map((c) => [c.name, c.contact, c.city, c.leads, c.files, c.balance])));
  on("exportAuditCsv", () => csvDownload("denetim-log.csv", ["Zaman", "Kullanıcı", "İşlem"], state.audit.map((a) => [a.at, a.actor, a.action])));
  on("exportAuditCsv2", () => csvDownload("denetim-log.csv", ["Zaman", "Kullanıcı", "İşlem"], state.audit.map((a) => [a.at, a.actor, a.action])));
  on("exportBackupBtn", () => { downloadFile(`yigitsozlu-yedek-${dateOffset(0)}.json`, JSON.stringify(state, null, 2), "application/json"); toast("JSON yedeği indirildi."); });

  const imp = root.querySelector("#importBackupInput");
  if (imp) imp.addEventListener("change", () => {
    const file = imp.files?.[0]; if (!file) return; const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!Array.isArray(parsed.leads)) throw new Error();
        state = { ...makeSeedState(), ...parsed, isSampleSeeded: false };
        logAudit(`Yedek geri yüklendi: ${file.name}`); persist(); render(); toast("JSON yedeği geri yüklendi.");
      } catch { toast("Geçersiz yedek dosyası.", true); }
    };
    reader.readAsText(file);
  });

  const sf = root.querySelector("#settingsForm");
  if (sf) sf.addEventListener("submit", async (e) => {
    e.preventDefault(); const fd = new FormData(sf);
    const patch = {
      officeName: String(fd.get("officeName")).trim(),
      lawyerName: String(fd.get("lawyerName")).trim(),
      address: String(fd.get("address")).trim(),
      phone: String(fd.get("phone")).trim(),
      email: String(fd.get("email")).trim(),
      hours: String(fd.get("hours")).trim(),
      vatRate: Number(fd.get("vatRate") || 20),
      barNo: String(fd.get("barNo")).trim(),
      mediationNo: String(fd.get("mediationNo")).trim()
    };
    state.settings = { ...state.settings, ...patch };
    if (mode === "cloud") await setDoc(doc(db, "settings", "public_bundle"), patch, { merge: true }).catch(() => toast("Ayarlar kaydedilemedi.", true));
    logAudit("Büro ayarları güncellendi."); persist(); toast("Ayarlar kaydedildi ve canlı siteye yansıtıldı.");
  });
}

function clearSubs() {
  unsubs.forEach((u) => { try { u(); } catch {} });
  unsubs = [];
  submissionsLoadedOnce = false;
  seenSubmissions = new Set();
}

async function resolveUserRole(user) {
  const email = String(user.email || "").toLowerCase();
  const tokenRes = await user.getIdTokenResult(true);
  const claims = tokenRes?.claims || {};
  currentClaims = claims;

  if (claims.superadmin === true || claims.role === "superadmin" || (user.emailVerified && email === PRIMARY_SUPERADMIN_EMAIL)) {
    return "superadmin";
  }
  if (claims.admin === true || claims.role === "admin") {
    return "admin";
  }
  if (claims.role === "editor") {
    return "editor";
  }

  // Fallback to Firestore /admins/{emailLower} role document
  if (user.emailVerified && email) {
    try {
      const snap = await getDoc(doc(db, "admins", email));
      if (snap.exists()) {
        const d = snap.data() || {};
        if (d.status !== "disabled" && ["superadmin", "admin", "editor"].includes(d.role)) {
          return d.role;
        }
      }
    } catch {}
  }
  return null;
}

function showApp(userMode, user = null, role = "local") {
  mode = userMode; currentUser = user; currentRole = role;
  $("gate").hidden = true; $("app").hidden = false;
  const tbMode = $("tbMode");
  if (mode === "cloud") {
    tbMode.textContent = "Anlık Senkron";
    tbMode.classList.add("live");
    $("sbUser").textContent = user?.email || "Yetkili Kullanıcı";
  } else {
    tbMode.textContent = "Yerel Önizleme";
    tbMode.classList.remove("live");
    $("sbUser").textContent = "Yerel Önizleme Modu";
  }
  applyRoleBadges();
  const hashRoute = parseHashRoute();
  if (hashRoute) {
    activeView = hashRoute.view;
    if (hashRoute.tmId) selectedTmId = hashRoute.tmId;
  }
  if (mode === "cloud" && role === "editor" && !["overview", "cms", "seo", "access", "notifications"].includes(activeView)) {
    activeView = "cms";
  }
  const navKey = activeView === "appDetail" ? "applications" : activeView;
  document.querySelectorAll(".sb-btn").forEach((b) => b.classList.toggle("active", b.dataset.view === navKey));
  $("tbTitle").textContent = VIEW_TITLES[activeView] || "Genel Bakış";
  render();
}

async function refreshSubmissions() {
  if (mode !== "cloud" || !isAdminRole()) return;
  try {
    const snap = await getDocs(collection(db, "submissions"));
    const docs = snap.docs.map((d) => ({ ...d.data(), id: d.id }));
    docs.sort((a, b) => toTimestampMs(b.serverTime || b.createdAt) - toTimestampMs(a.serverTime || a.createdAt));
    seenSubmissions = new Set(docs.map((d) => d.id));
    submissionsLoadedOnce = true;
    state.leads = docs;
    state.isSampleSeeded = false;
    scheduleSnapshotRender();
    toast(`${docs.length} mesaj senkronize edildi.`);
  } catch (err) {
    toast(`Mesajlar yenilenemedi (${err?.code || "hata"}).`, true);
  }
}

function startCloudListeners() {
  clearSubs();
  const canAdmin = isAdminRole();
  const canSA = isSuperAdminRole();

  try {
    if (canAdmin) {
      unsubs.push(onSnapshot(collection(db, "submissions"), (snap) => {
        const docs = snap.docs.map((d) => ({ ...d.data(), id: d.id }));
        docs.sort((a, b) => toTimestampMs(b.serverTime || b.createdAt) - toTimestampMs(a.serverTime || a.createdAt));

        if (submissionsLoadedOnce) {
          const fresh = docs.filter((d) => !seenSubmissions.has(d.id) && d.unread);
          if (fresh.length) {
            if (state.settings.soundEnabled) playChime();
            toast(`Yeni mesaj: ${fresh[0].fullName}`);
            notifyDesktop("Yeni İletişim Mesajı — Yiğitsözlü Panel", `${fresh[0].fullName} (${fresh[0].ref || "Web"})`);
          }
        }
        seenSubmissions = new Set(docs.map((d) => d.id));
        submissionsLoadedOnce = true;

        state.leads = docs;
        state.isSampleSeeded = false;
        scheduleSnapshotRender();
      }, (err) => toast(`Başvuru mesajları yüklenemedi (${err?.code || "izin hatası"}).`, true)));

      unsubs.push(onSnapshot(collection(db, "applications"), (snap) => {
        state.applications = snap.docs.map((d) => ({ ...d.data(), id: d.id }))
          .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
        scheduleSnapshotRender();
      }, () => {}));

      unsubs.push(onSnapshot(collection(db, "bulletinIndex"), (snap) => {
        state.bulletinIndex = snap.docs.map((d) => ({ ...d.data(), id: d.id }));
        scheduleSnapshotRender();
      }, () => {}));

      unsubs.push(onSnapshot(collection(db, "portfolio"), (snap) => {
        state.portfolio = snap.docs.map((d) => ({ ...d.data(), id: d.id }))
          .sort((a, b) => String(b.filingDate || "").localeCompare(String(a.filingDate || "")));
        scheduleSnapshotRender();
      }, () => {}));

      unsubs.push(onSnapshot(collection(db, "quotes"), (snap) => {
        state.quotes = snap.docs.map((d) => ({ ...d.data(), id: d.id }))
          .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
        scheduleSnapshotRender();
      }, () => {}));

      unsubs.push(onSnapshot(collection(db, "reminders"), (snap) => {
        state.reminders = snap.docs.map((d) => ({ ...d.data(), id: d.id }))
          .sort((a, b) => String(a.date || "").localeCompare(String(b.date || "")));
        scheduleSnapshotRender();
      }, () => {}));

      unsubs.push(onSnapshot(collection(db, "emailLogs"), (snap) => {
        state.emails = snap.docs.map((d) => ({ ...d.data(), id: d.id }))
          .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
        scheduleSnapshotRender();
      }, () => {}));

      unsubs.push(onSnapshot(collection(db, "emailTemplates"), (snap) => {
        state.templates = snap.docs.length
          ? snap.docs.map((d) => ({ ...d.data(), id: d.id }))
          : DEFAULT_TEMPLATES.map((t) => ({ ...t }));
        scheduleSnapshotRender();
      }, () => {}));

      // SafirMail real-time Firestore listeners
      unsubs.push(onSnapshot(query(collection(db, "mailMessages"), orderBy("dateMs", "desc"), limit(300)), (snap) => {
        state.mailMessages = snap.docs.map((d) => ({ ...d.data(), id: d.id }));
        scheduleSnapshotRender();
      }, () => {}));
      unsubs.push(onSnapshot(collection(db, "mailFolders"), (snap) => {
        state.mailFolders = snap.docs.map((d) => ({ ...d.data(), id: d.id }));
        scheduleSnapshotRender();
      }, () => {}));
      unsubs.push(onSnapshot(collection(db, "mailContacts"), (snap) => {
        state.mailContacts = snap.docs.map((d) => ({ ...d.data(), id: d.id }))
          .sort((a, b) => String(a.name || a.email || "").localeCompare(String(b.name || b.email || ""), "tr"));
        scheduleSnapshotRender();
      }, () => {}));
      unsubs.push(onSnapshot(collection(db, "mailRules"), (snap) => {
        state.mailRules = snap.docs.map((d) => ({ ...d.data(), id: d.id }));
        scheduleSnapshotRender();
      }, () => {}));
      unsubs.push(onSnapshot(collection(db, "mailDrafts"), (snap) => {
        state.mailDrafts = snap.docs.map((d) => ({ ...d.data(), id: d.id }));
        scheduleSnapshotRender();
      }, () => {}));
      unsubs.push(onSnapshot(doc(db, "mailSettings", "config"), (snap) => {
        state.mailSettings = snap.exists() ? snap.data() : {};
        scheduleSnapshotRender();
      }, () => {}));
      unsubs.push(onSnapshot(doc(db, "mailSyncState", "meta"), (snap) => {
        state.mailSyncState = snap.exists() ? snap.data() : {};
        scheduleSnapshotRender();
      }, () => {}));
      unsubs.push(onSnapshot(doc(db, "mailSyncState", "autoReply"), (snap) => {
        state.mailAutoReplyState = snap.exists() ? snap.data() : {};
        scheduleSnapshotRender();
      }, () => {}));

      // Auto-download latest emails when admin enters the dashboard (90s cooldown server-side)
      triggerAutoMailSyncOnce(buildMailCtx());
    }

    unsubs.push(onSnapshot(collection(db, "posts"), (snap) => {
      state.cloudPosts = snap.docs.map((d) => ({ ...d.data(), id: d.id }))
        .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
      scheduleSnapshotRender();
    }, () => {}));

    unsubs.push(onSnapshot(collection(db, "faqs"), (snap) => {
      state.faqs = snap.docs.map((d) => {
        const data = d.data() || {};
        return { ...data, id: d.id, status: data.status === "draft" ? "Taslak" : "Yayında" };
      });
      scheduleSnapshotRender();
    }, () => {}));

    unsubs.push(onSnapshot(doc(db, "settings", "public_bundle"), (snap) => {
      if (snap.exists()) {
        state.settings = { ...state.settings, ...snap.data() };
        scheduleSnapshotRender();
      }
    }, () => {}));

    unsubs.push(onSnapshot(query(collection(db, "auditLogs"), orderBy("createdAt", "desc"), limit(100)), (snap) => {
      state.audit = snap.docs.map((d) => ({ ...d.data(), id: d.id }));
      scheduleSnapshotRender();
    }, () => {}));

    if (canSA) {
      unsubs.push(onSnapshot(collection(db, "admins"), (snap) => {
        state.admins = snap.docs.map((d) => ({ ...d.data(), id: d.id }))
          .sort((a, b) => String(a.email || a.id).localeCompare(String(b.email || b.id)));
        scheduleSnapshotRender();
      }, () => {}));
    }
  } catch {}
}

function showGateError(msg) {
  const el = $("gateError"); el.textContent = msg; el.classList.toggle("show", Boolean(msg));
  if (msg) showGateInfo("");
}
function showGateInfo(msg) {
  const el = $("gateInfo"); if (!el) return;
  el.textContent = msg; el.classList.toggle("show", Boolean(msg));
}

$("gatePwToggle").addEventListener("click", () => {
  const pw = $("gatePassword"); const show = pw.type === "password";
  pw.type = show ? "text" : "password"; $("gatePwToggle").textContent = show ? "Gizle" : "Göster";
});

$("gateEmailForm").addEventListener("submit", async (e) => {
  e.preventDefault(); showGateError(""); showGateInfo("");
  const btn = $("gateEmailBtn"); btn.disabled = true;
  try {
    isExplicitSignOut = false;
    await signInWithEmailAndPassword(auth, $("gateEmail").value.trim(), $("gatePassword").value);
  } catch (err) {
    showGateError(mapAuthError(err));
  } finally {
    btn.disabled = false;
  }
});

$("gateResetBtn").addEventListener("click", async () => {
  showGateError(""); showGateInfo("");
  const email = $("gateEmail").value.trim();
  if (!email || !email.includes("@")) {
    showGateError("Şifre sıfırlama bağlantısı için önce e-posta adresinizi yazın.");
    $("gateEmail").focus();
    return;
  }
  try {
    await sendPasswordResetEmail(auth, email);
    showGateInfo(`${email} adresine şifre sıfırlama bağlantısı gönderildi.`);
  } catch (err) {
    showGateError(mapAuthError(err));
  }
});

$("gateGoogleBtn").addEventListener("click", async () => {
  showGateError(""); showGateInfo("");
  try {
    isExplicitSignOut = false;
    await signInWithPopup(auth, googleProvider);
  } catch (err) {
    showGateError(mapAuthError(err));
  }
});

$("gateDemoBtn").addEventListener("click", () => {
  showGateError(""); showGateInfo("");
  state = loadLocalState();
  showApp("local", null, "local");
});

$("logoutBtn").addEventListener("click", async () => {
  isExplicitSignOut = true;
  clearSubs();
  if (mode === "cloud") await signOut(auth).catch(() => {});
  $("app").hidden = true; $("gate").hidden = false;
  currentUser = null; currentRole = "local"; currentClaims = {};
  showGateError(""); showGateInfo("Oturum kapatıldı.");
});

document.querySelectorAll(".sb-btn").forEach((btn) => btn.addEventListener("click", () => go(btn.dataset.view)));
$("menuToggle").addEventListener("click", () => { $("sidebar").classList.toggle("open"); $("sbBackdrop").classList.toggle("open"); });
$("sbBackdrop").addEventListener("click", () => { $("sidebar").classList.remove("open"); $("sbBackdrop").classList.remove("open"); });
$("tbInboxBtn").addEventListener("click", () => go("inbox"));
$("globalSearchBtn").addEventListener("click", openSearchPalette);
$("quickPrintBtn").addEventListener("click", openA4Report);
$("quickNewLeadBtn").addEventListener("click", openNewLeadModal);
$("modalRoot").addEventListener("click", (e) => { if (e.target === $("modalRoot")) closeModal(); });
document.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k" && !$("app").hidden) { e.preventDefault(); openSearchPalette(); }
  if (e.key === "Escape" && !$("modalRoot").hidden) closeModal();
});
window.addEventListener("hashchange", () => {
  if ($("app").hidden) return;
  const route = parseHashRoute();
  if (route) go(route.view, false);
});

onAuthStateChanged(auth, async (user) => {
  if (!user) {
    clearSubs();
    if (!isExplicitSignOut && mode !== "local") {
      $("app").hidden = true; $("gate").hidden = false;
    }
    return;
  }
  const role = await resolveUserRole(user);
  if (!role) {
    clearSubs();
    await signOut(auth).catch(() => {});
    $("app").hidden = true; $("gate").hidden = false;
    showGateError(`Erişim reddedildi: ${user.email || "Bu hesap"} yetkili süperadmin, yönetici veya editör listesinde değil.`);
    return;
  }
  state = makeEmptyCloudState();
  showApp("cloud", user, role);
  startCloudListeners();
});
