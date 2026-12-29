import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js";
import {
  getFirestore,
  collection,
  doc,
  query,
  orderBy,
  onSnapshot,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js";

const FIREBASE_CONFIG = {
  apiKey: "AIzaSyAQFKOvkkd_zaRF36f0m3ee3mbeOv7UDXo",
  authDomain: "markapatent-68356.firebaseapp.com",
  projectId: "markapatent-68356",
  storageBucket: "markapatent-68356.firebasestorage.app",
  messagingSenderId: "71912524429",
  appId: "1:71912524429:web:23835e6973166604d870c4",
  measurementId: "G-6M7BTNVT2E"
};

const STORE_KEY = "oy_ip_dashboard_v1";
const DAY_MS = 86400000;

const PIPELINE_STATUSES = [
  { id: "new", label: "Yeni Başvuru", badge: "pill" },
  { id: "research", label: "Ön Araştırma", badge: "pill-amber" },
  { id: "quoted", label: "Teklif Gönderildi", badge: "pill-teal" },
  { id: "filed", label: "Başvuru Yapıldı", badge: "pill" },
  { id: "bulletin", label: "Bülten Takibinde", badge: "pill-amber" },
  { id: "won", label: "Tescil Edildi", badge: "pill-green" },
  { id: "lost", label: "Olumsuz / İptal", badge: "pill-red" }
];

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

const QUICK_TAGS = ["Acil", "Marka", "Patent", "Bülten İtirazı", "Kurumsal", "Tekrar Ara"];

const EMAIL_TEMPLATES = [
  {
    id: "first_reply",
    name: "İlk Dönüş ve Ön İnceleme",
    subject: "Av. Oğuz Yiğitsözlü — Başvurunuz Hakkında",
    body: (name = "Sayın İlgili", ref = "") =>
      `${name},\n\nİletişiminiz ${ref ? `(${ref}) ` : ""}bize ulaştı. Marka/patent kayıtları ve menfaat çatışması kontrolü tamamlandıktan sonra ayrıntılı değerlendirmemizi paylaşacağız.\n\nSaygılarımla,\nAv. Oğuz Yiğitsözlü\n0322 352 55 45`
  },
  {
    id: "research_ready",
    name: "Marka Ön Araştırma Raporu",
    subject: "Marka Benzerlik Araştırması Özeti",
    body: (name = "Sayın İlgili") =>
      `${name},\n\nTalep ettiğiniz işaret için ilgili Nice sınıfları kapsamında ön benzerlik taraması tamamlanmıştır. Uygun olduğunuzda görüşme planlayarak başvuru stratejisini netleştirebiliriz.\n\nSaygılarımla,\nAv. Oğuz Yiğitsözlü`
  },
  {
    id: "bulletin_alert",
    name: "Resmi Bülten İtiraz Uyarısı (2 Ay)",
    subject: "Önemli Süre Bildirimi — Marka Bülten Takibi",
    body: (name = "Sayın İlgili") =>
      `${name},\n\nBülten izleme kapsamında markanıza benzer olabilecek bir başvuru tespit edilmiştir. 6769 sayılı SMK m. 18 uyarınca yayım tarihinden itibaren 2 aylık yasal itiraz süresi bulunduğundan en kısa sürede dönüşünüzü rica ederiz.\n\nSaygılarımla,\nAv. Oğuz Yiğitsözlü`
  },
  {
    id: "renewal",
    name: "10 Yıllık Yenileme Hatırlatması",
    subject: "Marka Tescil Yenileme Süresi Hatırlatması",
    body: (name = "Sayın İlgili") =>
      `${name},\n\nTescilli markanızın 10 yıllık koruma süresi yaklaşmaktadır. Hak kaybı yaşanmaması için yenileme talebi ve resmi harç sürecini başlatabiliriz.\n\nSaygılarımla,\nAv. Oğuz Yiğitsözlü`
  },
  {
    id: "mediation",
    name: "Arabuluculuk İlk Oturum Daveti",
    subject: "Arabuluculuk Oturum Bilgisi — Sicil 5110",
    body: (name = "Sayın İlgili") =>
      `${name},\n\n6325 sayılı HUAK kapsamında yürütülecek arabuluculuk ilk oturumu için tarih ve saat bilgisini teyit etmenizi rica ederiz.\n\nSaygılarımla,\nArb. Av. Oğuz Yiğitsözlü`
  }
];

function escapeHtml(v) {
  return String(v ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function daysFromToday(isoDate) {
  if (!isoDate) return null;
  const d = new Date(isoDate + "T00:00:00");
  if (!Number.isFinite(d.getTime())) return null;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((d.getTime() - today.getTime()) / DAY_MS);
}

function dateOffset(days) {
  const d = new Date(Date.now() + days * DAY_MS);
  return d.toISOString().slice(0, 10);
}

function formatDate(iso) {
  if (!iso) return "—";
  const parts = String(iso).slice(0, 10).split("-");
  return parts.length === 3 ? `${parts[2]}.${parts[1]}.${parts[0]}` : String(iso);
}

function money(val) {
  return `₺${Number(val || 0).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function makeSeedState() {
  return {
    isSampleSeeded: true,
    leads: [
      {
        id: "lead-1",
        ref: "OY-2601",
        fullName: "Örnek Başvuru — Çukurova Gıda Ltd.",
        contact: "0500 000 00 01",
        city: "Adana",
        topic: "marka",
        priority: "urgent",
        status: "new",
        unread: true,
        tags: ["Marka", "Bülten İtirazı"],
        message: "Sınıf 29 ve 30 için benzer marka yayını hakkında 2 aylık itiraz değerlendirmesi (örnek kayıt).",
        notes: [{ text: "Ön inceleme dosyası açıldı (örnek not).", at: dateOffset(-1) }],
        createdAt: dateOffset(-1)
      },
      {
        id: "lead-2",
        ref: "OY-2602",
        fullName: "Örnek Başvuru — Güney Makine A.Ş.",
        contact: "ornek@example.com",
        city: "Mersin",
        topic: "patent",
        priority: "high",
        status: "research",
        unread: true,
        tags: ["Patent", "Kurumsal"],
        message: "Otomasyon düzeneği için ulusal patent / faydalı model uygunluk incelemesi talebi (örnek kayıt).",
        notes: [],
        createdAt: dateOffset(-4)
      },
      {
        id: "lead-3",
        ref: "OY-2603",
        fullName: "Örnek Başvuru — Toros Tekstil",
        contact: "0500 000 00 03",
        city: "Adana",
        topic: "tasarim",
        priority: "normal",
        status: "quoted",
        unread: false,
        tags: ["Kurumsal"],
        message: "Yeni sezon ambalaj ve ürün formu için çoklu endüstriyel tasarım başvurusu (örnek kayıt).",
        notes: [],
        createdAt: dateOffset(-9)
      },
      {
        id: "lead-4",
        ref: "OY-2604",
        fullName: "Örnek Başvuru — İş Hukuku Dosyası",
        contact: "0500 000 00 04",
        city: "Adana",
        topic: "arabuluculuk",
        priority: "normal",
        status: "filed",
        unread: false,
        tags: ["Tekrar Ara"],
        message: "Dava şartı iş hukuku arabuluculuğu için ilk oturum planlaması (örnek kayıt).",
        notes: [],
        createdAt: dateOffset(-16)
      }
    ],
    portfolio: [
      {
        id: "pf-1",
        fileNo: "2026/00101",
        title: "Örnek Marka Dosyası A",
        client: "Örnek Müvekkil Ltd.",
        type: "Marka",
        classes: "29, 30, 35",
        stage: "Bülten Yayımı (2 Ay)",
        filingDate: dateOffset(-95),
        deadlineDate: dateOffset(14),
        renewalDate: dateOffset(3550)
      },
      {
        id: "pf-2",
        fileNo: "2025/04412",
        title: "Örnek Faydalı Model B",
        client: "Örnek Sanayi A.Ş.",
        type: "Faydalı Model",
        classes: "IPC B65G",
        stage: "Şekli İnceleme",
        filingDate: dateOffset(-180),
        deadlineDate: dateOffset(42),
        renewalDate: dateOffset(3470)
      },
      {
        id: "pf-3",
        fileNo: "2017/08821",
        title: "Örnek Tescilli Marka C",
        client: "Örnek Tekstil",
        type: "Marka",
        classes: "24, 25",
        stage: "Yenileme Yaklaşıyor",
        filingDate: "2017-01-20",
        deadlineDate: dateOffset(22),
        renewalDate: "2027-01-20"
      },
      {
        id: "pf-4",
        fileNo: "2024/01980",
        title: "Örnek Endüstriyel Tasarım D",
        client: "Örnek Ambalaj",
        type: "Tasarım",
        classes: "Locarno 09-01",
        stage: "Tescilli",
        filingDate: "2024-03-11",
        deadlineDate: "",
        renewalDate: "2029-03-11"
      }
    ],
    quotes: [
      {
        id: "q-1",
        no: "TKL-2601",
        client: "Örnek Müvekkil Ltd.",
        subject: "Marka Ön Araştırma ve 3 Sınıf Başvuru",
        officialFee: 6800,
        attorneyFee: 14500,
        status: "Ödeme Bekliyor",
        date: dateOffset(-5)
      },
      {
        id: "q-2",
        no: "TKL-2602",
        client: "Örnek Sanayi A.Ş.",
        subject: "Bülten Yayını İtiraz Dosyası",
        officialFee: 1950,
        attorneyFee: 9500,
        status: "Tahsil Edildi",
        date: dateOffset(-18)
      }
    ],
    emails: [
      {
        id: "em-1",
        to: "ornek@example.com",
        subject: "Marka Benzerlik Araştırması Özeti",
        ref: "OY-2602",
        date: dateOffset(-3)
      }
    ],
    posts: [
      {
        id: "p-1",
        title: "6769 sayılı SMK kapsamında marka tescilinde mutlak ret nedenleri",
        category: "Marka Hukuku",
        status: "Yayında",
        date: dateOffset(-20)
      },
      {
        id: "p-2",
        title: "Resmi Marka Bülteni’ne 2 aylık itiraz sürecinde dikkat edilmesi gerekenler",
        category: "Süreç Rehberi",
        status: "Taslak",
        date: dateOffset(-6)
      }
    ],
    faqs: [
      {
        id: "f-1",
        q: "Marka tescil koruması kaç yıl sürer?",
        a: "Başvuru tarihinden itibaren 10 yıl sürer ve her 10 yılda bir yenilenebilir (6769 s. SMK m. 23).",
        status: "Yayında"
      },
      {
        id: "f-2",
        q: "Yayımlanan bir markaya itiraz süresi ne kadardır?",
        a: "Resmi Marka Bülteni’nde yayım tarihinden itibaren 2 aydır (SMK m. 18).",
        status: "Yayında"
      }
    ],
    audit: [
      { at: new Date().toLocaleString("tr-TR"), actor: "Sistem", action: "Örnek önizleme verileri yüklendi." }
    ],
    settings: {
      officeName: "Av. Oğuz Yiğitsözlü Hukuk ve Sınai Mülkiyet Bürosu",
      address: "Kayalıbağ Mah. İnönü Cad. Günep Plaza Kat: 1 No: 103, Seyhan, Adana",
      phone: "0322 352 55 45",
      email: "",
      hours: "",
      barNo: "2292",
      tbbNo: "60397",
      mediationNo: "5110",
      soundEnabled: true
    }
  };
}

function loadLocalState() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORE_KEY) || "null");
    if (raw && Array.isArray(raw.leads)) return raw;
  } catch {}
  const seeded = makeSeedState();
  saveLocalState(seeded);
  return seeded;
}

function saveLocalState(s) {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(s));
  } catch {}
}

// Firebase setup
const fbApp = getApps().length ? getApp() : initializeApp(FIREBASE_CONFIG);
const auth = getAuth(fbApp);
auth.languageCode = "tr";
const db = getFirestore(fbApp);
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

let mode = "local"; // "local" | "cloud"
let currentUser = null;
let state = loadLocalState();
let activeView = "overview";
let rangeFilter = "all";
let crmMode = "kanban";
let inboxFilter = "active";
let selectedLeadId = state.leads[0]?.id || null;
let unsubs = [];

const $ = (id) => document.getElementById(id);

function toast(msg, isErr = false) {
  const el = $("toast");
  if (!el) return;
  el.textContent = msg;
  el.className = "toast show" + (isErr ? " err" : "");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => { el.className = "toast"; }, 3000);
}

function logAudit(action) {
  const entry = {
    at: new Date().toLocaleString("tr-TR"),
    actor: currentUser?.email || "Yerel Önizleme",
    action
  };
  state.audit.unshift(entry);
  state.audit = state.audit.slice(0, 80);
  if (mode === "local") saveLocalState(state);
  else addDoc(collection(db, "auditLogs"), { ...entry, createdAt: serverTimestamp() }).catch(() => {});
}

function persist() {
  if (mode === "local") saveLocalState(state);
  updateSidebarBadges();
}

function updateSidebarBadges() {
  const unread = state.leads.filter((l) => l.unread && l.status !== "lost").length;
  const urgent = state.portfolio.filter((p) => {
    const d = daysFromToday(p.deadlineDate || p.renewalDate);
    return d !== null && d <= 30;
  }).length;
  const uEl = $("sbUnread");
  if (uEl) { uEl.hidden = unread === 0; uEl.textContent = String(unread); }
  const pEl = $("sbPortfolioCount");
  if (pEl) { pEl.hidden = state.portfolio.length === 0; pEl.textContent = String(state.portfolio.length); }
  const sEl = $("sbUrgent");
  if (sEl) { sEl.hidden = urgent === 0; sEl.textContent = String(urgent); }
}

function statusMeta(id) {
  return PIPELINE_STATUSES.find((s) => s.id === id) || PIPELINE_STATUSES[0];
}

function filterByRange(items, dateKey = "createdAt") {
  if (rangeFilter === "all") return items;
  const days = rangeFilter === "7d" ? 7 : rangeFilter === "30d" ? 30 : 365;
  const cutoff = Date.now() - days * DAY_MS;
  return items.filter((item) => {
    const val = item[dateKey];
    if (!val) return true;
    const ms = new Date(val).getTime();
    return Number.isFinite(ms) ? ms >= cutoff : true;
  });
}

function csvDownload(filename, headers, rows) {
  const esc = (c) => `"${String(c ?? "").replaceAll('"', '""')}"`;
  const csv = "\uFEFF" + [headers.map(esc).join(";"), ...rows.map((r) => r.map(esc).join(";"))].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
  toast(`${filename} indirildi.`);
}

function openModal(title, bodyHtml, onMount) {
  const root = $("modalRoot");
  const box = $("modalBox");
  box.innerHTML = `
    <div class="modal-head">
      <h2 style="font-size:18px;">${escapeHtml(title)}</h2>
      <button type="button" class="btn btn-outline btn-sm" data-close-modal>Kapat</button>
    </div>
    ${bodyHtml}
  `;
  root.hidden = false;
  box.querySelector("[data-close-modal]").addEventListener("click", closeModal);
  if (onMount) onMount(box);
}

function closeModal() {
  $("modalRoot").hidden = true;
  $("modalBox").innerHTML = "";
}

function demoBannerHtml() {
  if (mode === "cloud" || !state.isSampleSeeded) return "";
  return `
    <div class="demo-banner">
      <span><strong>Yerel Önizleme (ÖRNEK VERİ):</strong> Şu an tarayıcınızda örnek hukuk/marka kayıtları görüntüleniyor. Değişiklikler bu tarayıcıya kaydedilir.</span>
      <button type="button" class="btn btn-outline btn-sm" id="clearSampleBtn">Örnek Verileri Temizle</button>
    </div>
  `;
}

// ---------------------------------------------------------------------------
// Views
// ---------------------------------------------------------------------------
function renderOverview() {
  const leads = filterByRange(state.leads, "createdAt");
  const openLeads = leads.filter((l) => l.status !== "won" && l.status !== "lost");
  const urgentPf = state.portfolio.filter((p) => {
    const d = daysFromToday(p.deadlineDate || p.renewalDate);
    return d !== null && d <= 30;
  });
  const pendingFees = state.quotes
    .filter((q) => q.status === "Ödeme Bekliyor" || q.status === "Gönderildi")
    .reduce((sum, q) => sum + Number(q.officialFee || 0) + Number(q.attorneyFee || 0), 0);

  // Donut computation
  const stageCounts = [
    { label: "Yeni / Araştırma", count: leads.filter((l) => l.status === "new" || l.status === "research").length, color: "oklch(45% 0.19 258)" },
    { label: "Teklif / Başvuru", count: leads.filter((l) => l.status === "quoted" || l.status === "filed" || l.status === "bulletin").length, color: "oklch(54% 0.15 70)" },
    { label: "Tescil Edildi", count: leads.filter((l) => l.status === "won").length, color: "oklch(45% 0.13 150)" },
    { label: "Olumsuz", count: leads.filter((l) => l.status === "lost").length, color: "oklch(75% 0.016 252)" }
  ];
  const total = Math.max(1, leads.length);
  let acc = 0;
  const stops = stageCounts.map((s) => {
    const start = (acc / total) * 360;
    acc += s.count;
    const end = (acc / total) * 360;
    return `${s.color} ${start.toFixed(1)}deg ${end.toFixed(1)}deg`;
  }).join(", ");

  // Topic bars
  const topicCounts = Object.entries(TOPIC_LABELS).map(([k, label]) => ({
    label,
    count: leads.filter((l) => l.topic === k).length
  })).filter((x) => x.count > 0);
  const maxTopic = Math.max(1, ...topicCounts.map((t) => t.count));

  return `
    ${demoBannerHtml()}
    <div class="page-head">
      <div>
        <h1>Genel Bakış</h1>
        <p>Av. Oğuz Yiğitsözlü CRM, marka/patent süreleri ve büro özeti.</p>
      </div>
      <div class="head-actions">
        <div class="range-pills">
          ${[["7d", "7 Gün"], ["30d", "30 Gün"], ["365d", "Bu Yıl"], ["all", "Tümü"]].map(([k, lbl]) =>
            `<button type="button" class="r-pill ${rangeFilter === k ? "active" : ""}" data-range="${k}">${lbl}</button>`
          ).join("")}
        </div>
        <button type="button" class="btn btn-outline btn-sm" id="exportOverviewCsv">CSV İndir</button>
      </div>
    </div>

    <div class="kpi-grid">
      <div class="card kpi" data-go="inbox">
        <div class="kpi-label">Açık Başvurular</div>
        <div class="kpi-val">${openLeads.length}</div>
        <div class="kpi-sub">${state.leads.filter((l) => l.unread).length} okunmamış talep</div>
      </div>
      <div class="card kpi amber" data-go="deadlines">
        <div class="kpi-label">30 Gün İçinde Kritik Süre</div>
        <div class="kpi-val">${urgentPf.length}</div>
        <div class="kpi-sub">Bülten itiraz ve yenileme</div>
      </div>
      <div class="card kpi teal" data-go="portfolio">
        <div class="kpi-label">Takipteki Dosyalar</div>
        <div class="kpi-val">${state.portfolio.length}</div>
        <div class="kpi-sub">Marka, patent ve tasarım</div>
      </div>
      <div class="card kpi green" data-go="finance">
        <div class="kpi-label">Bekleyen Harç ve Vekalet</div>
        <div class="kpi-val">${money(pendingFees).replace(",00", "")}</div>
        <div class="kpi-sub">${state.quotes.length} teklif kaydı</div>
      </div>
    </div>

    <div class="grid-2">
      <div class="card">
        <div class="card-head">
          <h3>Konu Bazlı Dağılım</h3>
          <button type="button" class="btn btn-outline btn-sm" data-go="crm">CRM Panosu</button>
        </div>
        <div class="card-pad">
          ${topicCounts.map((t, i) => `
            <div class="bar-row">
              <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(t.label)}</span>
              <div class="bar-track"><div class="bar-fill ${i % 2 ? "teal" : ""}" style="width:${Math.round((t.count / maxTopic) * 100)}%"></div></div>
              <span class="bar-num">${t.count}</span>
            </div>
          `).join("") || `<div class="empty">Seçili dönemde kayıt yok.</div>`}
        </div>
      </div>

      <div class="card">
        <div class="card-head"><h3>Süreç Aşamaları</h3></div>
        <div class="card-pad">
          <div class="donut-wrap">
            <div class="donut" style="background:conic-gradient(${leads.length ? stops : "var(--border) 0deg 360deg"})">
              <div class="donut-hole">${leads.length}</div>
            </div>
            <div class="donut-legend">
              ${stageCounts.map((s) => `
                <div class="donut-row">
                  <span><span class="dot" style="background:${s.color}"></span>${escapeHtml(s.label)}</span>
                  <strong class="mono">${s.count}</strong>
                </div>
              `).join("")}
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="grid-eq">
      <div class="card">
        <div class="card-head">
          <h3>Yaklaşan Yasal Süreler</h3>
          <button type="button" class="btn btn-outline btn-sm" data-go="deadlines">Tümü</button>
        </div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Dosya</th><th>Müvekkil</th><th>Son Tarih</th><th>Durum</th></tr></thead>
            <tbody>
              ${state.portfolio.slice(0, 5).map((p) => {
                const target = p.deadlineDate || p.renewalDate;
                const d = daysFromToday(target);
                const badge = d === null ? "pill-muted" : d < 0 ? "pill-red" : d <= 30 ? "pill-amber" : "pill-green";
                const lbl = d === null ? "Takipte" : d < 0 ? `${Math.abs(d)} gün geçti` : `${d} gün kaldı`;
                return `<tr>
                  <td><strong>${escapeHtml(p.title)}</strong><div class="mono" style="font-size:11px;color:var(--muted);">${escapeHtml(p.fileNo)}</div></td>
                  <td>${escapeHtml(p.client)}</td>
                  <td class="mono">${escapeHtml(formatDate(target))}</td>
                  <td><span class="pill ${badge}">${lbl}</span></td>
                </tr>`;
              }).join("") || `<tr><td colspan="4" class="empty">Kayıtlı dosya yok.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>

      <div class="card">
        <div class="card-head">
          <h3>Son Gelen Başvurular</h3>
          <button type="button" class="btn btn-outline btn-sm" data-go="inbox">Gelen Kutusu</button>
        </div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Başvuru</th><th>Konu</th><th>Aşama</th></tr></thead>
            <tbody>
              ${state.leads.slice(0, 5).map((l) => {
                const st = statusMeta(l.status);
                return `<tr data-open-lead="${escapeHtml(l.id)}" style="cursor:pointer;">
                  <td><strong>${escapeHtml(l.fullName)}</strong><div class="mono" style="font-size:11px;color:var(--muted);">${escapeHtml(l.ref)}</div></td>
                  <td>${escapeHtml(TOPIC_LABELS[l.topic] || l.topic)}</td>
                  <td><span class="pill ${st.badge}">${escapeHtml(st.label)}</span></td>
                </tr>`;
              }).join("") || `<tr><td colspan="3" class="empty">Başvuru bulunmuyor.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;
}

function renderInbox() {
  const filtered = state.leads.filter((l) => inboxFilter === "unread" ? l.unread : true);
  if (!filtered.some((l) => l.id === selectedLeadId)) selectedLeadId = filtered[0]?.id || null;
  const active = filtered.find((l) => l.id === selectedLeadId) || null;

  return `
    ${demoBannerHtml()}
    <div class="page-head">
      <div>
        <h1>Gelen Kutusu</h1>
        <p>Web formu ve manuel başvuruları inceleyin, etiketleyin ve hızlı yanıt verin.</p>
      </div>
      <div class="head-actions">
        <button type="button" class="r-pill ${inboxFilter === "active" ? "active" : ""}" data-inbox-filter="active">Tümü (${state.leads.length})</button>
        <button type="button" class="r-pill ${inboxFilter === "unread" ? "active" : ""}" data-inbox-filter="unread">Okunmamış (${state.leads.filter((l) => l.unread).length})</button>
        <button type="button" class="btn btn-primary btn-sm" id="addLeadInView">+ Başvuru</button>
      </div>
    </div>

    <div class="inbox-grid">
      <div class="card inbox-list">
        ${filtered.map((l) => `
          <button type="button" class="inbox-item ${l.id === selectedLeadId ? "active" : ""} ${l.unread ? "unread" : ""}" data-pick-lead="${escapeHtml(l.id)}">
            <div style="display:flex;justify-content:space-between;gap:8px;align-items:center;">
              <strong style="font-size:13.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(l.fullName)}</strong>
              <span class="mono" style="font-size:11px;color:var(--muted);">${escapeHtml(formatDate(l.createdAt))}</span>
            </div>
            <div style="font-size:12px;color:var(--muted);margin-top:3px;">${escapeHtml(TOPIC_LABELS[l.topic] || l.topic)}</div>
            <div style="display:flex;gap:6px;margin-top:6px;flex-wrap:wrap;">
              <span class="pill ${statusMeta(l.status).badge}">${escapeHtml(statusMeta(l.status).label)}</span>
              ${l.priority === "urgent" ? `<span class="pill pill-red">Acil</span>` : ""}
            </div>
          </button>
        `).join("") || `<div class="empty">Görüntülenecek başvuru yok.</div>`}
      </div>

      <div class="card card-pad">
        ${active ? `
          <div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:flex-start;">
            <div>
              <span class="mono" style="font-size:11.5px;color:var(--muted);">${escapeHtml(active.ref)}</span>
              <h2 style="font-size:21px;margin-top:2px;">${escapeHtml(active.fullName)}</h2>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" class="btn btn-outline btn-sm" data-compose-for="${escapeHtml(active.id)}">E-posta Hazırla</button>
              <button type="button" class="btn btn-danger btn-sm" data-delete-lead="${escapeHtml(active.id)}">Sil</button>
            </div>
          </div>

          <div class="inbox-meta">
            <div class="meta-box"><span>İletişim</span><strong class="mono">${escapeHtml(active.contact)}</strong></div>
            <div class="meta-box"><span>Şehir</span><strong>${escapeHtml(active.city || "Belirtilmedi")}</strong></div>
            <div class="meta-box"><span>Konu</span><strong>${escapeHtml(TOPIC_LABELS[active.topic] || active.topic)}</strong></div>
          </div>

          <div class="field" style="margin-bottom:14px;">
            <label for="leadStatusSel">Aşama Güncelle</label>
            <select id="leadStatusSel" class="select" data-status-lead="${escapeHtml(active.id)}" style="max-width:260px;">
              ${PIPELINE_STATUSES.map((s) => `<option value="${s.id}" ${active.status === s.id ? "selected" : ""}>${s.label}</option>`).join("")}
            </select>
          </div>

          <div style="padding:14px;border-radius:10px;background:var(--surface-2);border:1px solid var(--border);margin-bottom:14px;">
            <div style="font-size:11.5px;font-weight:700;color:var(--muted);margin-bottom:6px;">Başvuru Özeti</div>
            <p style="font-size:13.5px;line-height:1.6;">${escapeHtml(active.message)}</p>
          </div>

          <div style="margin-bottom:16px;">
            <div style="font-size:12px;font-weight:700;color:var(--ink-2);">Hızlı Etiketler</div>
            <div class="tag-row">
              ${QUICK_TAGS.map((t) => `<button type="button" class="tag-chip ${(active.tags || []).includes(t) ? "active" : ""}" data-toggle-tag="${escapeHtml(t)}" data-tag-lead="${escapeHtml(active.id)}">${escapeHtml(t)}</button>`).join("")}
            </div>
          </div>

          <div>
            <div style="font-size:12px;font-weight:700;color:var(--ink-2);margin-bottom:6px;">Dahili Dosya Notları</div>
            <div class="note-list">
              ${(active.notes || []).map((n) => `<div class="note-item"><div>${escapeHtml(n.text)}</div><div class="mono" style="font-size:11px;color:var(--muted);margin-top:4px;">${escapeHtml(formatDate(n.at))}</div></div>`).join("") || `<div style="font-size:12.5px;color:var(--muted);">Henüz dahili not eklenmemiş.</div>`}
            </div>
            <form id="addNoteForm" style="display:flex;gap:8px;margin-top:10px;" data-note-lead="${escapeHtml(active.id)}">
              <input class="input" name="note" placeholder="Ön araştırma veya görüşme notu ekleyin…" required>
              <button class="btn btn-dark btn-sm" type="submit">Ekle</button>
            </form>
          </div>
        ` : `<div class="empty">Soldaki listeden bir başvuru seçin.</div>`}
      </div>
    </div>
  `;
}

function renderCrm() {
  return `
    ${demoBannerHtml()}
    <div class="page-head">
      <div>
        <h1>CRM / Başvurular</h1>
        <p>Tüm başvuruları Kanban panosu veya tablo görünümünde yönetin.</p>
      </div>
      <div class="head-actions">
        <button type="button" class="r-pill ${crmMode === "kanban" ? "active" : ""}" data-crm-mode="kanban">Kanban</button>
        <button type="button" class="r-pill ${crmMode === "table" ? "active" : ""}" data-crm-mode="table">Tablo</button>
        <button type="button" class="btn btn-outline btn-sm" id="exportLeadsCsv">CSV</button>
        <button type="button" class="btn btn-primary btn-sm" id="addLeadInView">+ Başvuru</button>
      </div>
    </div>

    ${crmMode === "kanban" ? `
      <div class="kanban">
        ${PIPELINE_STATUSES.slice(0, 6).map((st) => {
          const items = state.leads.filter((l) => l.status === st.id);
          return `
            <div class="kanban-col">
              <div class="kanban-head">
                <span>${escapeHtml(st.label)}</span>
                <span class="pill pill-muted">${items.length}</span>
              </div>
              ${items.map((l) => `
                <div class="kanban-card">
                  <strong data-open-lead="${escapeHtml(l.id)}" style="cursor:pointer;">${escapeHtml(l.fullName)}</strong>
                  <div style="font-size:11.5px;color:var(--muted);">${escapeHtml(TOPIC_LABELS[l.topic] || l.topic)}</div>
                  <div class="mono" style="font-size:11px;color:var(--muted);">${escapeHtml(l.ref)}</div>
                  <select class="select" style="min-height:32px;font-size:12px;padding:4px 8px;" data-status-lead="${escapeHtml(l.id)}">
                    ${PIPELINE_STATUSES.map((opt) => `<option value="${opt.id}" ${opt.id === l.status ? "selected" : ""}>${opt.label}</option>`).join("")}
                  </select>
                </div>
              `).join("") || `<div style="font-size:12px;color:var(--muted);padding:6px;">Kayıt yok</div>`}
            </div>
          `;
        }).join("")}
      </div>
    ` : `
      <div class="card">
        <div class="table-wrap">
          <table>
            <thead><tr><th>Ref</th><th>Ad Soyad</th><th>İletişim</th><th>Konu</th><th>Aşama</th><th>Tarih</th><th></th></tr></thead>
            <tbody>
              ${state.leads.map((l) => `
                <tr>
                  <td class="mono">${escapeHtml(l.ref)}</td>
                  <td><strong>${escapeHtml(l.fullName)}</strong></td>
                  <td class="mono">${escapeHtml(l.contact)}</td>
                  <td>${escapeHtml(TOPIC_LABELS[l.topic] || l.topic)}</td>
                  <td><span class="pill ${statusMeta(l.status).badge}">${escapeHtml(statusMeta(l.status).label)}</span></td>
                  <td class="mono">${escapeHtml(formatDate(l.createdAt))}</td>
                  <td><button type="button" class="btn btn-outline btn-sm" data-open-lead="${escapeHtml(l.id)}">Aç</button></td>
                </tr>
              `).join("") || `<tr><td colspan="7" class="empty">Kayıt bulunmuyor.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    `}
  `;
}

function renderPortfolio() {
  return `
    ${demoBannerHtml()}
    <div class="page-head">
      <div>
        <h1>Marka ve Patent Portföyü</h1>
        <p>TÜRKPATENT başvuru numaraları, Nice/Locarno sınıfları ve yasal süre takibi.</p>
      </div>
      <div class="head-actions">
        <button type="button" class="btn btn-outline btn-sm" id="exportPortfolioCsv">CSV İndir</button>
        <button type="button" class="btn btn-primary btn-sm" id="addPortfolioBtn">+ Yeni Dosya</button>
      </div>
    </div>

    <div class="card">
      <div class="table-wrap">
        <table>
          <thead><tr><th>Dosya No</th><th>İşaret / Buluş</th><th>Müvekkil</th><th>Tür / Sınıf</th><th>Aşama</th><th>Kritik Tarih</th><th>Kalan</th><th></th></tr></thead>
          <tbody>
            ${state.portfolio.map((p) => {
              const target = p.deadlineDate || p.renewalDate;
              const d = daysFromToday(target);
              const badge = d === null ? "pill-muted" : d < 0 ? "pill-red" : d <= 30 ? "pill-amber" : "pill-green";
              const lbl = d === null ? "—" : d < 0 ? `${Math.abs(d)} gün geçti` : `${d} gün`;
              return `<tr>
                <td class="mono">${escapeHtml(p.fileNo)}</td>
                <td><strong>${escapeHtml(p.title)}</strong></td>
                <td>${escapeHtml(p.client)}</td>
                <td>${escapeHtml(p.type)}<div class="mono" style="font-size:11px;color:var(--muted);">${escapeHtml(p.classes)}</div></td>
                <td><span class="pill">${escapeHtml(p.stage)}</span></td>
                <td class="mono">${escapeHtml(formatDate(target))}</td>
                <td><span class="pill ${badge}">${lbl}</span></td>
                <td class="row-actions">
                  <button type="button" class="btn btn-danger btn-sm" data-del-portfolio="${escapeHtml(p.id)}">Sil</button>
                </td>
              </tr>`;
            }).join("") || `<tr><td colspan="8" class="empty">Henüz dosya eklenmemiş.</td></tr>`}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function renderDeadlines() {
  const items = state.portfolio
    .map((p) => ({
      ...p,
      target: p.deadlineDate || p.renewalDate,
      days: daysFromToday(p.deadlineDate || p.renewalDate)
    }))
    .filter((p) => p.days !== null)
    .sort((a, b) => a.days - b.days);

  return `
    ${demoBannerHtml()}
    <div class="page-head">
      <div>
        <h1>Süre ve Takvim</h1>
        <p>2 aylık Resmi Marka Bülteni itiraz süreleri ve 10 yıllık yenileme hatırlatmaları.</p>
      </div>
    </div>

    <div class="grid-eq">
      <div class="card">
        <div class="card-head"><h3>Acil ve Yaklaşan Süreler (≤ 60 Gün)</h3></div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Dosya</th><th>Aşama</th><th>Tarih</th><th>Durum</th></tr></thead>
            <tbody>
              ${items.filter((i) => i.days <= 60).map((i) => `
                <tr>
                  <td><strong>${escapeHtml(i.title)}</strong><div class="mono" style="font-size:11px;color:var(--muted);">${escapeHtml(i.fileNo)}</div></td>
                  <td>${escapeHtml(i.stage)}</td>
                  <td class="mono">${escapeHtml(formatDate(i.target))}</td>
                  <td><span class="pill ${i.days < 0 ? "pill-red" : i.days <= 30 ? "pill-amber" : "pill"}">${i.days < 0 ? `${Math.abs(i.days)} gün geçti` : `${i.days} gün kaldı`}</span></td>
                </tr>
              `).join("") || `<tr><td colspan="4" class="empty">60 gün içinde kritik süre görünmüyor.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>

      <div class="card">
        <div class="card-head"><h3>Uzun Vadeli Yenilemeler</h3></div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Dosya</th><th>Müvekkil</th><th>Yenileme</th></tr></thead>
            <tbody>
              ${items.filter((i) => i.days > 60).map((i) => `
                <tr>
                  <td><strong>${escapeHtml(i.title)}</strong></td>
                  <td>${escapeHtml(i.client)}</td>
                  <td class="mono">${escapeHtml(formatDate(i.renewalDate || i.target))}</td>
                </tr>
              `).join("") || `<tr><td colspan="3" class="empty">Kayıt yok.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;
}

function renderFinance() {
  const totalOfficial = state.quotes.reduce((s, q) => s + Number(q.officialFee || 0), 0);
  const totalAttorney = state.quotes.reduce((s, q) => s + Number(q.attorneyFee || 0), 0);
  const collected = state.quotes.filter((q) => q.status === "Tahsil Edildi").reduce((s, q) => s + Number(q.officialFee || 0) + Number(q.attorneyFee || 0), 0);

  return `
    ${demoBannerHtml()}
    <div class="page-head">
      <div>
        <h1>Teklif ve Harç Takibi</h1>
        <p>TÜRKPATENT resmi harçları ve avukatlık vekalet ücretlerini ayrı izleyin.</p>
      </div>
      <div class="head-actions">
        <button type="button" class="btn btn-outline btn-sm" id="printReportBtn">A4 Özet Rapor</button>
        <button type="button" class="btn btn-primary btn-sm" id="addQuoteBtn">+ Yeni Teklif</button>
      </div>
    </div>

    <div class="kpi-grid">
      <div class="card kpi"><div class="kpi-label">Resmi Harç Toplamı</div><div class="kpi-val">${money(totalOfficial).replace(",00", "")}</div></div>
      <div class="card kpi teal"><div class="kpi-label">Vekalet Ücreti Toplamı</div><div class="kpi-val">${money(totalAttorney).replace(",00", "")}</div></div>
      <div class="card kpi green"><div class="kpi-label">Tahsil Edilen</div><div class="kpi-val">${money(collected).replace(",00", "")}</div></div>
      <div class="card kpi amber"><div class="kpi-label">Açık Teklifler</div><div class="kpi-val">${state.quotes.filter((q) => q.status !== "Tahsil Edildi").length}</div></div>
    </div>

    <div class="card">
      <div class="table-wrap">
        <table>
          <thead><tr><th>No</th><th>Müvekkil</th><th>Konu</th><th>Resmi Harç</th><th>Vekalet</th><th>Toplam</th><th>Durum</th><th></th></tr></thead>
          <tbody>
            ${state.quotes.map((q) => {
              const sum = Number(q.officialFee || 0) + Number(q.attorneyFee || 0);
              return `<tr>
                <td class="mono">${escapeHtml(q.no)}</td>
                <td><strong>${escapeHtml(q.client)}</strong></td>
                <td>${escapeHtml(q.subject)}</td>
                <td class="mono">${money(q.officialFee)}</td>
                <td class="mono">${money(q.attorneyFee)}</td>
                <td class="mono"><strong>${money(sum)}</strong></td>
                <td><span class="pill ${q.status === "Tahsil Edildi" ? "pill-green" : "pill-amber"}">${escapeHtml(q.status)}</span></td>
                <td><button type="button" class="btn btn-danger btn-sm" data-del-quote="${escapeHtml(q.id)}">Sil</button></td>
              </tr>`;
            }).join("") || `<tr><td colspan="8" class="empty">Teklif kaydı yok.</td></tr>`}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function renderEmails() {
  return `
    ${demoBannerHtml()}
    <div class="page-head">
      <div>
        <h1>E-posta Merkezi</h1>
        <p>Müvekkil bildirim şablonları ve gönderim kayıtları (SMTP yoksa varsayılan posta uygulamasında açılır).</p>
      </div>
      <button type="button" class="btn btn-primary btn-sm" id="composeEmailBtn">+ E-posta Hazırla</button>
    </div>

    <div class="grid-eq">
      <div class="card">
        <div class="card-head"><h3>Hazır Hukuki Şablonlar</h3></div>
        <div class="card-pad" style="display:grid;gap:10px;">
          ${EMAIL_TEMPLATES.map((t) => `
            <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;padding:12px;border:1px solid var(--border);border-radius:10px;background:var(--surface-2);">
              <div>
                <strong style="font-size:13.5px;">${escapeHtml(t.name)}</strong>
                <div style="font-size:12px;color:var(--muted);">${escapeHtml(t.subject)}</div>
              </div>
              <button type="button" class="btn btn-outline btn-sm" data-use-tpl="${escapeHtml(t.id)}">Kullan</button>
            </div>
          `).join("")}
        </div>
      </div>

      <div class="card">
        <div class="card-head"><h3>E-posta Kayıt Geçmişi</h3></div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Alıcı</th><th>Konu</th><th>Tarih</th></tr></thead>
            <tbody>
              ${state.emails.map((e) => `
                <tr>
                  <td class="mono">${escapeHtml(e.to)}</td>
                  <td>${escapeHtml(e.subject)}</td>
                  <td class="mono">${escapeHtml(formatDate(e.date))}</td>
                </tr>
              `).join("") || `<tr><td colspan="3" class="empty">Henüz kayıt yok.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;
}

function renderCms() {
  const isPub = (st) => st === "published" || st === "Yayında";
  const stLabel = (st) => (isPub(st) ? "Yayında" : "Taslak");
  return `
    ${demoBannerHtml()}
    <div class="page-head">
      <div>
        <h1>Yazılar ve SSS (Bilgi Merkezi)</h1>
        <p>TBB Reklam Yasağı Yönetmeliği’ne uygun bilgilendirici makaleler ve sıkça sorulan sorular.</p>
      </div>
      <div class="head-actions">
        <a href="../blog.html" class="btn btn-outline btn-sm">Blogu Aç ↗</a>
        <a href="../blog-yonetimi.html" class="btn btn-outline btn-sm">Gelişmiş Editör ↗</a>
        <button type="button" class="btn btn-outline btn-sm" id="addFaqBtn">+ SSS Ekle</button>
        <button type="button" class="btn btn-primary btn-sm" id="addPostBtn">+ Yazı Ekle</button>
      </div>
    </div>

    <div class="grid-eq">
      <div class="card">
        <div class="card-head"><h3>Makaleler</h3></div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Başlık</th><th>Kategori</th><th>Durum</th><th></th></tr></thead>
            <tbody>
              ${state.posts.map((p) => `
                <tr>
                  <td><strong>${escapeHtml(p.title)}</strong></td>
                  <td>${escapeHtml(p.category)}</td>
                  <td><span class="pill ${isPub(p.status) ? "pill-green" : "pill-muted"}">${escapeHtml(stLabel(p.status))}</span></td>
                  <td><button type="button" class="btn btn-danger btn-sm" data-del-post="${escapeHtml(p.id)}">Sil</button></td>
                </tr>
              `).join("") || `<tr><td colspan="4" class="empty">Yazı yok.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>

      <div class="card">
        <div class="card-head"><h3>SSS Yönetimi</h3></div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Soru</th><th>Durum</th><th></th></tr></thead>
            <tbody>
              ${state.faqs.map((f) => `
                <tr>
                  <td><strong>${escapeHtml(f.q)}</strong><div style="font-size:12px;color:var(--muted);margin-top:3px;">${escapeHtml(f.a)}</div></td>
                  <td><span class="pill ${f.status === "Yayında" ? "pill-green" : "pill-muted"}">${escapeHtml(f.status)}</span></td>
                  <td><button type="button" class="btn btn-danger btn-sm" data-del-faq="${escapeHtml(f.id)}">Sil</button></td>
                </tr>
              `).join("") || `<tr><td colspan="3" class="empty">SSS kaydı yok.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;
}

function renderSeo() {
  const checks = [
    ["robots.txt ve sitemap.xml", "Aktif", true, "Dashboard dizini arama motorlarından hariç tutuldu (Disallow: /dashboard/)."],
    ["llms.txt (Yapay Zeka Özeti)", "Aktif", true, "Hukuk bürosu bilgileri ve çalışma alanları yapılandırıldı."],
    ["Mobil Uyum ve Performans", "Aktif", true, "320px - 1920px arası taşma yok; yerel optimize edilmiş görseller."],
    ["TBB Reklam Yasağı Uyumu", "Aktif", true, "Abartılı vaat, sahte yorum ve sıralama iddiası içermez."],
    ["E-posta ve Çalışma Saatleri", state.settings.email && state.settings.hours ? "Tamam" : "Eksik", Boolean(state.settings.email && state.settings.hours), "Ayarlar bölümünden gerçek e-posta ve saatleri kaydedebilirsiniz."],
    ["Portre ve Görseller", "Tamam", true, "Av. Oğuz Yiğitsözlü gerçek portre görseli aktif; mimari görsel isteğe bağlı ofis fotoğrafıyla güncellenebilir."]
  ];

  return `
    <div class="page-head">
      <div>
        <h1>SEO ve GEO Sağlık</h1>
        <p>Arama motoru, yapay zeka dizinleme ve hukuki uyum kontrol listesi.</p>
      </div>
    </div>

    <div class="card">
      <div class="table-wrap">
        <table>
          <thead><tr><th>Kontrol Kalemi</th><th>Durum</th><th>Açıklama</th></tr></thead>
          <tbody>
            ${checks.map(([name, status, ok, note]) => `
              <tr>
                <td><strong>${escapeHtml(name)}</strong></td>
                <td><span class="pill ${ok ? "pill-green" : "pill-amber"}">${escapeHtml(status)}</span></td>
                <td>${escapeHtml(note)}</td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function renderSettings() {
  const s = state.settings;
  return `
    <div class="page-head">
      <div>
        <h1>Ayarlar ve Sistem Kayıtları</h1>
        <p>Büro iletişim bilgileri, tam JSON yedekleme ve işlem geçmişi.</p>
      </div>
      <div class="head-actions">
        <button type="button" class="btn btn-outline btn-sm" id="exportBackupBtn">JSON Yedek İndir</button>
        <button type="button" class="btn btn-outline btn-sm" id="resetSampleBtn">Örnek Verileri Sıfırla</button>
      </div>
    </div>

    <div class="grid-eq">
      <form id="settingsForm" class="card card-pad" style="display:grid;gap:12px;">
        <h3 style="font-size:15.5px;">Büro Bilgileri</h3>
        <div class="field"><label>Büro Adı</label><input class="input" name="officeName" value="${escapeHtml(s.officeName)}"></div>
        <div class="field"><label>Adres</label><input class="input" name="address" value="${escapeHtml(s.address)}"></div>
        <div class="form-grid">
          <div class="field"><label>Telefon</label><input class="input mono" name="phone" value="${escapeHtml(s.phone)}"></div>
          <div class="field"><label>Resmi E-posta</label><input class="input" type="email" name="email" value="${escapeHtml(s.email)}" placeholder="info@alanadi.av.tr"></div>
        </div>
        <div class="field"><label>Çalışma Saatleri</label><input class="input" name="hours" value="${escapeHtml(s.hours)}" placeholder="Hafta içi 09:00 - 18:00"></div>
        <div class="form-grid">
          <div class="field"><label>Baro Sicil</label><input class="input mono" name="barNo" value="${escapeHtml(s.barNo)}"></div>
          <div class="field"><label>Arabuluculuk Sicil</label><input class="input mono" name="mediationNo" value="${escapeHtml(s.mediationNo)}"></div>
        </div>
        <div><button class="btn btn-primary" type="submit">Bilgileri Kaydet</button></div>
      </form>

      <div class="card">
        <div class="card-head"><h3>Sistem Kayıtları (Audit Log)</h3></div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Zaman</th><th>Kullanıcı</th><th>İşlem</th></tr></thead>
            <tbody>
              ${state.audit.slice(0, 12).map((a) => `
                <tr>
                  <td class="mono" style="font-size:11.5px;">${escapeHtml(a.at)}</td>
                  <td style="font-size:12px;">${escapeHtml(a.actor)}</td>
                  <td>${escapeHtml(a.action)}</td>
                </tr>
              `).join("") || `<tr><td colspan="3" class="empty">Kayıt yok.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;
}

// ---------------------------------------------------------------------------
// Modals (Add Lead / Portfolio / Quote / Email / Global Search / A4 Report)
// ---------------------------------------------------------------------------
function openNewLeadModal() {
  openModal("Yeni Başvuru Kaydı", `
    <form id="mLeadForm" class="form-grid">
      <div class="field"><label>Ad Soyad *</label><input class="input" name="fullName" required></div>
      <div class="field"><label>Telefon / E-posta *</label><input class="input" name="contact" required></div>
      <div class="field"><label>Şehir</label><input class="input" name="city" value="Adana"></div>
      <div class="field"><label>Konu</label>
        <select class="select" name="topic">
          ${Object.entries(TOPIC_LABELS).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}
        </select>
      </div>
      <div class="field"><label>Öncelik</label>
        <select class="select" name="priority">
          <option value="normal">Normal</option>
          <option value="high">Yüksek</option>
          <option value="urgent">Acil</option>
        </select>
      </div>
      <div class="field"><label>Aşama</label>
        <select class="select" name="status">
          ${PIPELINE_STATUSES.map((s) => `<option value="${s.id}">${s.label}</option>`).join("")}
        </select>
      </div>
      <div class="field full"><label>Not / Özet *</label><textarea class="textarea" name="message" required></textarea></div>
      <div class="full" style="display:flex;justify-content:flex-end;gap:8px;">
        <button type="button" class="btn btn-outline" data-cancel>İptal</button>
        <button type="submit" class="btn btn-primary">Kaydet</button>
      </div>
    </form>
  `, (box) => {
    box.querySelector("[data-cancel]").onclick = closeModal;
    box.querySelector("#mLeadForm").onsubmit = async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const item = {
        id: "lead-" + Date.now(),
        ref: "OY-" + String(Date.now()).slice(-4),
        fullName: String(fd.get("fullName")).trim(),
        contact: String(fd.get("contact")).trim(),
        city: String(fd.get("city")).trim(),
        topic: String(fd.get("topic")),
        priority: String(fd.get("priority")),
        status: String(fd.get("status")),
        unread: true,
        tags: [],
        message: String(fd.get("message")).trim(),
        notes: [],
        createdAt: new Date().toISOString().slice(0, 10)
      };
      if (mode === "cloud") {
        await addDoc(collection(db, "submissions"), { ...item, serverTime: serverTimestamp() });
      } else {
        state.leads.unshift(item);
        selectedLeadId = item.id;
      }
      logAudit(`Yeni başvuru eklendi: ${item.fullName}`);
      persist();
      closeModal();
      render();
      toast("Başvuru kaydedildi.");
    };
  });
}

function openPortfolioModal() {
  openModal("Yeni Marka / Patent Dosyası", `
    <form id="mPfForm" class="form-grid">
      <div class="field"><label>Başvuru / Dosya No *</label><input class="input mono" name="fileNo" placeholder="2026/00123" required></div>
      <div class="field"><label>Tür</label>
        <select class="select" name="type">
          <option>Marka</option>
          <option>Patent</option>
          <option>Faydalı Model</option>
          <option>Tasarım</option>
        </select>
      </div>
      <div class="field full"><label>İşaret / Buluş Adı *</label><input class="input" name="title" required></div>
      <div class="field"><label>Müvekkil *</label><input class="input" name="client" required></div>
      <div class="field"><label>Sınıf (Nice / IPC / Locarno)</label><input class="input mono" name="classes" placeholder="25, 35"></div>
      <div class="field"><label>Aşama</label>
        <select class="select" name="stage">${PORTFOLIO_STAGES.map((s) => `<option>${s}</option>`).join("")}</select>
      </div>
      <div class="field"><label>Kritik Son Tarih</label><input class="input" type="date" name="deadlineDate"></div>
      <div class="full" style="display:flex;justify-content:flex-end;gap:8px;">
        <button type="button" class="btn btn-outline" data-cancel>İptal</button>
        <button type="submit" class="btn btn-primary">Dosyayı Ekle</button>
      </div>
    </form>
  `, (box) => {
    box.querySelector("[data-cancel]").onclick = closeModal;
    box.querySelector("#mPfForm").onsubmit = async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const item = {
        id: "pf-" + Date.now(),
        fileNo: String(fd.get("fileNo")).trim(),
        type: String(fd.get("type")),
        title: String(fd.get("title")).trim(),
        client: String(fd.get("client")).trim(),
        classes: String(fd.get("classes")).trim(),
        stage: String(fd.get("stage")),
        filingDate: new Date().toISOString().slice(0, 10),
        deadlineDate: String(fd.get("deadlineDate")),
        renewalDate: dateOffset(3650)
      };
      if (mode === "cloud") await addDoc(collection(db, "portfolio"), item);
      else state.portfolio.unshift(item);
      logAudit(`Portföy dosyası eklendi: ${item.fileNo}`);
      persist();
      closeModal();
      render();
      toast("Dosya eklendi.");
    };
  });
}

function openQuoteModal() {
  openModal("Yeni Teklif ve Harç Kaydı", `
    <form id="mQForm" class="form-grid">
      <div class="field"><label>Müvekkil *</label><input class="input" name="client" required></div>
      <div class="field"><label>Durum</label>
        <select class="select" name="status"><option>Taslak</option><option>Gönderildi</option><option>Ödeme Bekliyor</option><option>Tahsil Edildi</option></select>
      </div>
      <div class="field full"><label>Konu *</label><input class="input" name="subject" required></div>
      <div class="field"><label>Resmi Harç (₺)</label><input class="input mono" type="number" min="0" step="1" name="officialFee" value="0"></div>
      <div class="field"><label>Vekalet Ücreti (₺)</label><input class="input mono" type="number" min="0" step="1" name="attorneyFee" value="0"></div>
      <div class="full" style="display:flex;justify-content:flex-end;gap:8px;">
        <button type="button" class="btn btn-outline" data-cancel>İptal</button>
        <button type="submit" class="btn btn-primary">Kaydet</button>
      </div>
    </form>
  `, (box) => {
    box.querySelector("[data-cancel]").onclick = closeModal;
    box.querySelector("#mQForm").onsubmit = async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const item = {
        id: "q-" + Date.now(),
        no: "TKL-" + String(Date.now()).slice(-4),
        client: String(fd.get("client")).trim(),
        subject: String(fd.get("subject")).trim(),
        officialFee: Number(fd.get("officialFee") || 0),
        attorneyFee: Number(fd.get("attorneyFee") || 0),
        status: String(fd.get("status")),
        date: new Date().toISOString().slice(0, 10)
      };
      if (mode === "cloud") await addDoc(collection(db, "quotes"), item);
      else state.quotes.unshift(item);
      logAudit(`Teklif eklendi: ${item.no}`);
      persist();
      closeModal();
      render();
      toast("Teklif kaydedildi.");
    };
  });
}

function openEmailModal(lead = null, template = null) {
  const toVal = lead?.contact?.includes("@") ? lead.contact : "";
  const subjVal = template?.subject || "";
  const bodyVal = template ? template.body(lead?.fullName || "Sayın İlgili", lead?.ref || "") : "";
  openModal("E-posta Hazırla", `
    <form id="mEmForm" class="form-grid">
      <div class="field full"><label>Alıcı E-posta *</label><input class="input" type="email" name="to" value="${escapeHtml(toVal)}" required></div>
      <div class="field full"><label>Konu *</label><input class="input" name="subject" value="${escapeHtml(subjVal)}" required></div>
      <div class="field full"><label>İçerik *</label><textarea class="textarea" name="body" style="min-height:150px;" required>${escapeHtml(bodyVal)}</textarea></div>
      <div class="full" style="display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap;">
        <button type="button" class="btn btn-outline" id="logOnlyEmail">Sadece Kaydet</button>
        <button type="submit" class="btn btn-primary">Posta Uygulamasında Aç</button>
      </div>
    </form>
  `, (box) => {
    const saveEmail = async (openMailto) => {
      const f = box.querySelector("#mEmForm");
      const to = f.to.value.trim();
      const subject = f.subject.value.trim();
      const body = f.body.value.trim();
      if (!to || !subject) return;
      const entry = { id: "em-" + Date.now(), to, subject, ref: lead?.ref || "", date: new Date().toISOString().slice(0, 10) };
      if (mode === "cloud") await addDoc(collection(db, "emailLogs"), entry);
      else state.emails.unshift(entry);
      logAudit(`E-posta hazırlandı: ${to}`);
      persist();
      if (openMailto) window.open(`mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`, "_blank");
      closeModal();
      if (activeView === "emails") render();
      toast("E-posta kaydı oluşturuldu.");
    };
    box.querySelector("#logOnlyEmail").onclick = () => saveEmail(false);
    box.querySelector("#mEmForm").onsubmit = (e) => { e.preventDefault(); saveEmail(true); };
  });
}

function openSearchModal() {
  openModal("Hızlı Arama (Ctrl+K)", `
    <input class="input" id="gsInput" placeholder="Başvuru, marka no, müvekkil veya makale ara…" autofocus>
    <div id="gsResults" class="search-results"></div>
  `, (box) => {
    const input = box.querySelector("#gsInput");
    const res = box.querySelector("#gsResults");
    const run = () => {
      const q = input.value.trim().toLocaleLowerCase("tr-TR");
      const hits = [];
      state.leads.forEach((l) => {
        if (!q || l.fullName.toLocaleLowerCase("tr-TR").includes(q) || l.ref.toLowerCase().includes(q))
          hits.push({ label: l.fullName, sub: `Başvuru • ${l.ref}`, view: "inbox", id: l.id });
      });
      state.portfolio.forEach((p) => {
        if (!q || p.title.toLocaleLowerCase("tr-TR").includes(q) || p.fileNo.toLowerCase().includes(q))
          hits.push({ label: p.title, sub: `Dosya • ${p.fileNo}`, view: "portfolio" });
      });
      state.posts.forEach((p) => {
        if (!q || p.title.toLocaleLowerCase("tr-TR").includes(q))
          hits.push({ label: p.title, sub: "Makale", view: "cms" });
      });
      res.innerHTML = hits.slice(0, 12).map((h) => `
        <button type="button" class="search-item" data-gs-view="${h.view}" data-gs-id="${escapeHtml(h.id || "")}">
          <strong>${escapeHtml(h.label)}</strong>
          <span class="pill pill-muted">${escapeHtml(h.sub)}</span>
        </button>
      `).join("") || `<div class="empty">Eşleşen kayıt bulunamadı.</div>`;
      res.querySelectorAll("[data-gs-view]").forEach((btn) => {
        btn.onclick = () => {
          if (btn.dataset.gsId) selectedLeadId = btn.dataset.gsId;
          closeModal();
          go(btn.dataset.gsView);
        };
      });
    };
    input.oninput = run;
    run();
  });
}

function openA4Report() {
  const totalFees = state.quotes.reduce((s, q) => s + Number(q.officialFee || 0) + Number(q.attorneyFee || 0), 0);
  openModal("A4 Yönetici Özet Raporu", `
    <div class="a4-doc">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid var(--navy);padding-bottom:12px;">
        <div>
          <h3 style="font-size:18px;">${escapeHtml(state.settings.officeName)}</h3>
          <div style="font-size:12px;color:var(--muted);">Adana Barosu ${escapeHtml(state.settings.barNo)} • TBB ${escapeHtml(state.settings.tbbNo)} • Arabuluculuk ${escapeHtml(state.settings.mediationNo)}</div>
        </div>
        <div class="mono" style="font-size:12px;">${new Date().toLocaleDateString("tr-TR")}</div>
      </div>
      <div class="grid-eq" style="margin:0;">
        <div class="meta-box"><span>Açık Başvuru</span><strong>${state.leads.length}</strong></div>
        <div class="meta-box"><span>Takipteki Dosya</span><strong>${state.portfolio.length}</strong></div>
        <div class="meta-box"><span>Toplam Teklif Tutarı</span><strong>${money(totalFees)}</strong></div>
        <div class="meta-box"><span>Yayımlanmış İçerik</span><strong>${state.posts.length} makale, ${state.faqs.length} SSS</strong></div>
      </div>
      <p style="font-size:12px;color:var(--muted);">Adres: ${escapeHtml(state.settings.address)} • Tel: ${escapeHtml(state.settings.phone)}</p>
    </div>
    <div class="no-print" style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px;">
      <button type="button" class="btn btn-primary" id="printNowBtn">Yazdır / PDF Kaydet</button>
    </div>
  `, (box) => {
    box.querySelector("#printNowBtn").onclick = () => window.print();
  });
}

// ---------------------------------------------------------------------------
// View Routing & Event Binding
// ---------------------------------------------------------------------------
const VIEW_TITLES = {
  overview: "Genel Bakış",
  inbox: "Gelen Kutusu",
  crm: "CRM / Başvurular",
  portfolio: "Dosya Portföyü",
  deadlines: "Süre ve Takvim",
  finance: "Teklif ve Harç",
  emails: "E-posta Merkezi",
  cms: "Yazılar ve SSS",
  seo: "SEO ve GEO",
  settings: "Ayarlar ve Kayıtlar"
};

function go(view) {
  activeView = view;
  document.querySelectorAll(".sb-btn").forEach((b) => b.classList.toggle("active", b.dataset.view === view));
  $("tbTitle").textContent = VIEW_TITLES[view] || "Genel Bakış";
  $("sidebar").classList.remove("open");
  $("sbBackdrop").classList.remove("open");
  render();
}

function render() {
  const map = {
    overview: renderOverview,
    inbox: renderInbox,
    crm: renderCrm,
    portfolio: renderPortfolio,
    deadlines: renderDeadlines,
    finance: renderFinance,
    emails: renderEmails,
    cms: renderCms,
    seo: renderSeo,
    settings: renderSettings
  };
  const root = $("content");
  root.innerHTML = (map[activeView] || renderOverview)();
  bindContentEvents(root);
  updateSidebarBadges();
}

function bindContentEvents(root) {
  root.querySelectorAll("[data-go]").forEach((el) => el.addEventListener("click", () => go(el.dataset.go)));
  root.querySelectorAll("[data-range]").forEach((el) => el.addEventListener("click", () => { rangeFilter = el.dataset.range; render(); }));
  root.querySelectorAll("[data-inbox-filter]").forEach((el) => el.addEventListener("click", () => { inboxFilter = el.dataset.inboxFilter; render(); }));
  root.querySelectorAll("[data-crm-mode]").forEach((el) => el.addEventListener("click", () => { crmMode = el.dataset.crmMode; render(); }));

  root.querySelectorAll("[data-pick-lead]").forEach((el) => el.addEventListener("click", () => {
    selectedLeadId = el.dataset.pickLead;
    const item = state.leads.find((l) => l.id === selectedLeadId);
    if (item && item.unread) {
      item.unread = false;
      if (mode === "cloud") updateDoc(doc(db, "submissions", item.id), { unread: false }).catch(() => {});
      persist();
    }
    render();
  }));

  root.querySelectorAll("[data-open-lead]").forEach((el) => el.addEventListener("click", () => {
    selectedLeadId = el.dataset.openLead;
    go("inbox");
  }));

  root.querySelectorAll("[data-status-lead]").forEach((sel) => sel.addEventListener("change", () => {
    const item = state.leads.find((l) => l.id === sel.dataset.statusLead);
    if (!item) return;
    item.status = sel.value;
    if (mode === "cloud") updateDoc(doc(db, "submissions", item.id), { status: sel.value }).catch(() => {});
    logAudit(`${item.fullName} aşaması güncellendi: ${statusMeta(sel.value).label}`);
    persist();
    render();
    toast("Aşama güncellendi.");
  }));

  root.querySelectorAll("[data-toggle-tag]").forEach((btn) => btn.addEventListener("click", () => {
    const item = state.leads.find((l) => l.id === btn.dataset.tagLead);
    if (!item) return;
    const tag = btn.dataset.toggleTag;
    item.tags = item.tags || [];
    item.tags = item.tags.includes(tag) ? item.tags.filter((t) => t !== tag) : [...item.tags, tag];
    if (mode === "cloud") updateDoc(doc(db, "submissions", item.id), { tags: item.tags }).catch(() => {});
    persist();
    render();
  }));

  const noteForm = root.querySelector("#addNoteForm");
  if (noteForm) noteForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const item = state.leads.find((l) => l.id === noteForm.dataset.noteLead);
    const val = noteForm.note.value.trim();
    if (!item || !val) return;
    item.notes = item.notes || [];
    item.notes.unshift({ text: val, at: new Date().toISOString().slice(0, 10) });
    if (mode === "cloud") updateDoc(doc(db, "submissions", item.id), { notes: item.notes }).catch(() => {});
    persist();
    render();
    toast("Not eklendi.");
  });

  root.querySelectorAll("[data-delete-lead]").forEach((btn) => btn.addEventListener("click", () => {
    const id = btn.dataset.deleteLead;
    if (mode === "cloud") deleteDoc(doc(db, "submissions", id)).catch(() => {});
    state.leads = state.leads.filter((l) => l.id !== id);
    if (selectedLeadId === id) selectedLeadId = state.leads[0]?.id || null;
    logAudit("Başvuru silindi.");
    persist();
    render();
    toast("Başvuru silindi.");
  }));

  root.querySelectorAll("[data-compose-for]").forEach((btn) => btn.addEventListener("click", () => {
    const lead = state.leads.find((l) => l.id === btn.dataset.composeFor);
    openEmailModal(lead, EMAIL_TEMPLATES[0]);
  }));

  root.querySelectorAll("[data-del-portfolio]").forEach((btn) => btn.addEventListener("click", () => {
    const id = btn.dataset.delPortfolio;
    if (mode === "cloud") deleteDoc(doc(db, "portfolio", id)).catch(() => {});
    state.portfolio = state.portfolio.filter((p) => p.id !== id);
    persist();
    render();
    toast("Dosya silindi.");
  }));

  root.querySelectorAll("[data-del-quote]").forEach((btn) => btn.addEventListener("click", () => {
    const id = btn.dataset.delQuote;
    if (mode === "cloud") deleteDoc(doc(db, "quotes", id)).catch(() => {});
    state.quotes = state.quotes.filter((q) => q.id !== id);
    persist();
    render();
    toast("Teklif silindi.");
  }));

  root.querySelectorAll("[data-del-post]").forEach((btn) => btn.addEventListener("click", () => {
    const id = btn.dataset.delPost;
    if (mode === "cloud") deleteDoc(doc(db, "posts", id)).catch(() => {});
    state.posts = state.posts.filter((p) => p.id !== id);
    persist(); render(); toast("Yazı silindi.");
  }));

  root.querySelectorAll("[data-del-faq]").forEach((btn) => btn.addEventListener("click", () => {
    state.faqs = state.faqs.filter((f) => f.id !== btn.dataset.delFaq);
    persist(); render(); toast("SSS silindi.");
  }));

  root.querySelectorAll("[data-use-tpl]").forEach((btn) => btn.addEventListener("click", () => {
    const tpl = EMAIL_TEMPLATES.find((t) => t.id === btn.dataset.useTpl);
    openEmailModal(null, tpl);
  }));

  const bindClick = (id, fn) => { const el = root.querySelector("#" + id); if (el) el.addEventListener("click", fn); };
  bindClick("addLeadInView", openNewLeadModal);
  bindClick("addPortfolioBtn", openPortfolioModal);
  bindClick("addQuoteBtn", openQuoteModal);
  bindClick("composeEmailBtn", () => openEmailModal(null, null));
  bindClick("printReportBtn", openA4Report);

  bindClick("addPostBtn", () => {
    openModal("Yeni Bilgilendirme Yazısı", `
      <form id="mPostForm" style="display:grid;gap:12px;">
        <div class="field"><label>Başlık *</label><input class="input" name="title" required></div>
        <div class="form-grid">
          <div class="field"><label>Kategori</label><input class="input" name="category" value="Marka Tescili"></div>
          <div class="field"><label>Durum</label><select class="select" name="status"><option value="published">Yayında</option><option value="draft">Taslak</option></select></div>
        </div>
        <div class="field"><label>Kısa Özet</label><input class="input" name="excerpt" placeholder="Kartlarda görünecek kısa özet"></div>
        <div class="field"><label>İçerik (Markdown destekli)</label><textarea class="textarea" name="content" rows="6" placeholder="## Başlık&#10;&#10;Paragraf metni..."></textarea></div>
        <div style="display:flex;justify-content:flex-end;gap:8px;"><button class="btn btn-primary" type="submit">Kaydet</button></div>
      </form>
    `, (box) => {
      box.querySelector("#mPostForm").onsubmit = async (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const title = String(fd.get("title") || "").trim();
        const id = "p-" + Date.now();
        const slug = title.toLowerCase()
          .replace(/ç/g, "c").replace(/ğ/g, "g").replace(/ı/g, "i").replace(/ö/g, "o").replace(/ş/g, "s").replace(/ü/g, "u")
          .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
          .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || id;
        const post = {
          id,
          slug,
          title,
          category: String(fd.get("category") || "Marka Tescili").trim(),
          status: fd.get("status") === "draft" ? "draft" : "published",
          excerpt: String(fd.get("excerpt") || "").trim(),
          content: String(fd.get("content") || "").trim(),
          author: "Av. Oğuz Yiğitsözlü",
          coverTheme: "cobalt",
          date: new Date().toISOString().slice(0, 10)
        };
        if (mode === "cloud") {
          await setDoc(doc(db, "posts", id), { ...post, serverTime: serverTimestamp() }).catch(() => toast("Firestore yazma hatası.", true));
        }
        state.posts.unshift(post);
        persist(); closeModal(); render(); toast(mode === "cloud" ? "Yazı Firestore’a kaydedildi." : "Yazı eklendi.");
      };
    });
  });

  bindClick("addFaqBtn", () => {
    openModal("Yeni SSS Kaydı", `
      <form id="mFaqForm" style="display:grid;gap:12px;">
        <div class="field"><label>Soru *</label><input class="input" name="q" required></div>
        <div class="field"><label>Yanıt *</label><textarea class="textarea" name="a" required></textarea></div>
        <div style="display:flex;justify-content:flex-end;gap:8px;"><button class="btn btn-primary" type="submit">Kaydet</button></div>
      </form>
    `, (box) => {
      box.querySelector("#mFaqForm").onsubmit = (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        state.faqs.unshift({ id: "f-" + Date.now(), q: fd.get("q"), a: fd.get("a"), status: "Yayında" });
        persist(); closeModal(); render(); toast("SSS eklendi.");
      };
    });
  });

  bindClick("clearSampleBtn", () => {
    state.isSampleSeeded = false;
    state.leads = [];
    state.portfolio = [];
    state.quotes = [];
    state.emails = [];
    logAudit("Örnek veriler temizlendi.");
    persist();
    render();
    toast("Örnek veriler temizlendi.");
  });

  bindClick("resetSampleBtn", () => {
    state = makeSeedState();
    selectedLeadId = state.leads[0]?.id || null;
    persist();
    render();
    toast("Örnek veriler yeniden yüklendi.");
  });

  bindClick("exportOverviewCsv", () => csvDownload("basvurular.csv", ["Ref", "Ad Soyad", "İletişim", "Konu", "Aşama", "Tarih"], state.leads.map((l) => [l.ref, l.fullName, l.contact, TOPIC_LABELS[l.topic] || l.topic, statusMeta(l.status).label, l.createdAt])));
  bindClick("exportLeadsCsv", () => csvDownload("basvurular.csv", ["Ref", "Ad Soyad", "İletişim", "Konu", "Aşama", "Tarih"], state.leads.map((l) => [l.ref, l.fullName, l.contact, TOPIC_LABELS[l.topic] || l.topic, statusMeta(l.status).label, l.createdAt])));
  bindClick("exportPortfolioCsv", () => csvDownload("marka-patent-portfoy.csv", ["Dosya No", "İşaret/Buluş", "Müvekkil", "Tür", "Sınıf", "Aşama", "Kritik Tarih"], state.portfolio.map((p) => [p.fileNo, p.title, p.client, p.type, p.classes, p.stage, p.deadlineDate || p.renewalDate])));

  bindClick("exportBackupBtn", () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `yigitsozlu-yedek-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast("JSON yedeği indirildi.");
  });

  const sf = root.querySelector("#settingsForm");
  if (sf) sf.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(sf);
    state.settings = {
      ...state.settings,
      officeName: String(fd.get("officeName")).trim(),
      address: String(fd.get("address")).trim(),
      phone: String(fd.get("phone")).trim(),
      email: String(fd.get("email")).trim(),
      hours: String(fd.get("hours")).trim(),
      barNo: String(fd.get("barNo")).trim(),
      mediationNo: String(fd.get("mediationNo")).trim()
    };
    if (mode === "cloud") await setDoc(doc(db, "settings", "public_bundle"), state.settings, { merge: true }).catch(() => {});
    logAudit("Büro ayarları güncellendi.");
    persist();
    toast("Ayarlar kaydedildi.");
  });
}

// ---------------------------------------------------------------------------
// Cloud Sync & Auth Gate
// ---------------------------------------------------------------------------
function clearSubs() {
  unsubs.forEach((u) => { try { u(); } catch {} });
  unsubs = [];
}

function showApp(userMode, user = null) {
  mode = userMode;
  currentUser = user;
  $("gate").hidden = true;
  $("app").hidden = false;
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
  render();
}

function startCloudListeners() {
  clearSubs();
  try {
    unsubs.push(onSnapshot(query(collection(db, "submissions"), orderBy("serverTime", "desc")), (snap) => {
      state.leads = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      state.isSampleSeeded = false;
      render();
    }, () => toast("Firestore okuma izni veya kurallarını kontrol edin.", true)));
    unsubs.push(onSnapshot(collection(db, "portfolio"), (snap) => {
      state.portfolio = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      render();
    }, () => {}));
    unsubs.push(onSnapshot(collection(db, "quotes"), (snap) => {
      state.quotes = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      render();
    }, () => {}));
    unsubs.push(onSnapshot(collection(db, "posts"), (snap) => {
      if (snap.docs.length) {
        state.posts = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        render();
      }
    }, () => {}));
  } catch {}
}

function showGateError(msg) {
  const el = $("gateError");
  el.textContent = msg;
  el.classList.toggle("show", Boolean(msg));
}

$("gatePwToggle").addEventListener("click", () => {
  const pw = $("gatePassword");
  const show = pw.type === "password";
  pw.type = show ? "text" : "password";
  $("gatePwToggle").textContent = show ? "Gizle" : "Göster";
});

$("gateEmailForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  showGateError("");
  try {
    await signInWithEmailAndPassword(auth, $("gateEmail").value.trim(), $("gatePassword").value);
  } catch (err) {
    showGateError("Giriş başarısız. Firebase Auth ayarlarını veya e-posta/şifrenizi kontrol edin.");
  }
});

$("gateGoogleBtn").addEventListener("click", async () => {
  showGateError("");
  try {
    await signInWithPopup(auth, googleProvider);
  } catch {
    showGateError("Google ile giriş tamamlanamadı. Firebase Console üzerinden Google sağlayıcısını etkinleştirin veya Yerel Önizleme Modu ile inceleyin.");
  }
});

$("gateDemoBtn").addEventListener("click", () => {
  showGateError("");
  state = loadLocalState();
  showApp("local", null);
});

$("logoutBtn").addEventListener("click", async () => {
  clearSubs();
  if (mode === "cloud") await signOut(auth).catch(() => {});
  $("app").hidden = true;
  $("gate").hidden = false;
  currentUser = null;
});

document.querySelectorAll(".sb-btn").forEach((btn) => btn.addEventListener("click", () => go(btn.dataset.view)));
$("menuToggle").addEventListener("click", () => {
  $("sidebar").classList.toggle("open");
  $("sbBackdrop").classList.toggle("open");
});
$("sbBackdrop").addEventListener("click", () => {
  $("sidebar").classList.remove("open");
  $("sbBackdrop").classList.remove("open");
});
$("globalSearchBtn").addEventListener("click", openSearchModal);
$("quickPrintBtn").addEventListener("click", openA4Report);
$("quickNewLeadBtn").addEventListener("click", openNewLeadModal);
$("modalRoot").addEventListener("click", (e) => { if (e.target === $("modalRoot")) closeModal(); });

document.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k" && !$("app").hidden) {
    e.preventDefault();
    openSearchModal();
  }
  if (e.key === "Escape" && !$("modalRoot").hidden) closeModal();
});

onAuthStateChanged(auth, (user) => {
  if (user) {
    showApp("cloud", user);
    startCloudListeners();
  }
});
