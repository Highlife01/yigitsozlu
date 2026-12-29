// SafirMail — Outlook-Grade Corporate Webmail Client for Yiğitsözlü Dashboard

const DEFAULT_MAIL_SETTINGS = {
  senderName: "Yiğitsözlü Marka Patent",
  replyTo: "info@yigitsozlupatent.com",
  signatureEnabled: true,
  signatureHtml: `<table style="font-family:Arial,sans-serif;font-size:13px;color:#1a2b42;border-collapse:collapse;"><tr><td style="padding-right:14px;border-right:2px solid #c2410c;"><img src="https://www.yigitsozlupatent.com/images/logo-yigitsozlu.png" alt="Yiğitsözlü Marka Patent" width="148" style="display:block;"></td><td style="padding-left:14px;line-height:1.5;"><strong style="color:#1a4585;">Av. Oğuz Yiğitsözlü</strong><br><span style="color:#52647c;">Marka &amp; Patent Vekili · Arabulucu (Sicil 5110)</span><br>Tel: <a href="tel:+903223525545" style="color:#1a4585;text-decoration:none;">0322 352 55 45</a> · WhatsApp: <a href="https://wa.me/905326078176" style="color:#1a4585;text-decoration:none;">0532 607 81 76</a><br><a href="mailto:info@yigitsozlupatent.com" style="color:#c2410c;text-decoration:none;">info@yigitsozlupatent.com</a> · <a href="https://www.yigitsozlupatent.com" style="color:#1a4585;text-decoration:none;">www.yigitsozlupatent.com</a></td></tr></table>`,
  autoReplyEnabled: false,
  autoReplyStart: "",
  autoReplyEnd: "",
  autoReplySubject: "Mesajınız Bize Ulaştı — Yiğitsözlü Marka Patent",
  autoReplyBody: "Merhaba,\n\nOfis dışında olduğumuz için mesajınıza en kısa sürede dönüş yapılacaktır. Acil durumlarda 0322 352 55 45 numarasından ulaşabilirsiniz.\n\nSaygılarımızla,\nYiğitsözlü Marka Patent"
};

const CATEGORIES = [
  { id: "urgent", label: "Acil", color: "#dc2626", bg: "#fef2f2" },
  { id: "marka", label: "Marka", color: "#1a4585", bg: "#eff6ff" },
  { id: "patent", label: "Patent", color: "#0f766e", bg: "#f0fdfa" },
  { id: "client", label: "Müvekkil", color: "#b45309", bg: "#fffbeb" },
  { id: "official", label: "TÜRKPATENT", color: "#7c3aed", bg: "#f5f3ff" },
  { id: "payment", label: "Ödeme / Harç", color: "#15803d", bg: "#f0fdf4" }
];

const QUICK_REPLIES = [
  { label: "Alındı, inceliyoruz", text: "Merhaba,\n\nİletiniz tarafımıza ulaşmıştır. Gerekli ön incelemeyi yaptıktan sonra en kısa sürede sizinle iletişime geçeceğiz." },
  { label: "Ön görüşme planlayalım", text: "Merhaba,\n\nKonuyu ayrıntılı değerlendirmek adına telefonla veya ofisimizde kısa bir ön görüşme planlayabiliriz. Uygun olduğunuz gün ve saat aralığını paylaşabilir misiniz?" },
  { label: "Belge talep et", text: "Merhaba,\n\nİşleme devam edebilmemiz için ilgili marka adı/logosu, faaliyet alanı bilgisi ve varsa mevcut başvuru numaranızı bu e-postayı yanıtlayarak iletebilir misiniz?" }
];

const AVATAR_PALETTE = [
  "#1a4585", "#0f766e", "#9a3412", "#475569", "#5b21b6", "#166534", "#1d4ed8", "#854d0e"
];

let smTab = "mail"; // mail | contacts | signature | rules | autoreply | server
let smFolder = "INBOX"; // IMAP path | __FLAGGED__ | __PINNED__ | __SNOOZED__ | __DRAFTS__
let smFocusMode = "all"; // all | focused | unread
let smSearch = "";
let smFilter = "all"; // all | flagged | attachments
let smCategoryFilter = ""; // "" or category id
let smThreadMode = true;
let smLayout = "side"; // side | bottom | list
let smSelectedId = null;
let smExpandedThreadIds = new Set();
let smChecked = new Set();
let smViewMode = "html"; // html | text
let smSyncing = false;
let smContactSearch = "";
let smAutoSyncDone = false;
let smShowHeaders = false;
let smFolderRailOpen = true;
let smKbBound = false;
let smLastCtx = null;

function esc(v) {
  return String(v ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function fmtBytes(bytes) {
  const n = Number(bytes || 0);
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

function fmtQuotaBytes(bytes) {
  return fmtBytes(bytes);
}

function fmtMailTime(val) {
  const ms = typeof val === "number" ? val : new Date(val || "").getTime();
  if (!Number.isFinite(ms) || !ms) return "—";
  const d = new Date(ms);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) {
    return d.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
  }
  const yest = new Date(now); yest.setDate(now.getDate() - 1);
  if (d.toDateString() === yest.toDateString()) return `Dün ${d.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })}`;
  if (d.getFullYear() === now.getFullYear()) {
    return d.toLocaleDateString("tr-TR", { day: "2-digit", month: "short" });
  }
  return d.toLocaleDateString("tr-TR", { day: "2-digit", month: "2-digit", year: "2-digit" });
}

function fmtFullDate(val) {
  const ms = typeof val === "number" ? val : new Date(val || "").getTime();
  if (!Number.isFinite(ms) || !ms) return "—";
  return new Date(ms).toLocaleString("tr-TR", {
    weekday: "short", day: "2-digit", month: "long", year: "numeric",
    hour: "2-digit", minute: "2-digit"
  });
}

function dateGroupLabel(msg) {
  if (msg.pinned) return "Sabitlenmiş";
  const ms = Number(msg.dateMs || new Date(msg.date || "").getTime() || 0);
  if (!ms) return "Daha Eski";
  const d = new Date(ms);
  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startYesterday = startToday - 86400000;
  const startWeek = startToday - 6 * 86400000;
  const startMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  if (d.getTime() >= startToday) return "Bugün";
  if (d.getTime() >= startYesterday) return "Dün";
  if (d.getTime() >= startWeek) return "Bu Hafta";
  if (d.getTime() >= startMonth) return "Bu Ay";
  return "Daha Eski";
}

function initialsFor(name, email) {
  const base = String(name || email || "?").replace(/[<>"]/g, "").trim();
  const parts = base.split(/[\s.@_-]+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toLocaleUpperCase("tr-TR");
  return base.slice(0, 2).toLocaleUpperCase("tr-TR");
}

function avatarColor(seed) {
  let h = 0;
  const s = String(seed || "");
  for (let i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0;
  return AVATAR_PALETTE[Math.abs(h) % AVATAR_PALETTE.length];
}

function normalizeSubject(subj) {
  return String(subj || "")
    .replace(/^((\s*(re|fwd|fw|ynt|ilt|cvp)\s*:\s*)+)/i, "")
    .trim()
    .toLocaleLowerCase("tr-TR") || "(konusuz)";
}

function isFocusedMsg(m) {
  const addr = String(m.from?.address || "").toLowerCase();
  if (/no-?reply|noreply|bulten|newsletter|mailer-daemon|notification|marketing|kampanya|info@.*(indirim|duyuru)/.test(addr)) return false;
  return true;
}

function isSnoozedActive(m) {
  return Number(m.snoozedUntil || 0) > Date.now();
}

function fileExtBadge(name) {
  const ext = String(name || "").split(".").pop().toUpperCase().slice(0, 4);
  const map = { PDF: "#dc2626", DOC: "#1d4ed8", DOCX: "#1d4ed8", XLS: "#15803d", XLSX: "#15803d", JPG: "#b45309", JPEG: "#b45309", PNG: "#0f766e", ZIP: "#5b21b6", RAR: "#5b21b6" };
  return { ext: ext || "DOSYA", color: map[ext] || "#475569" };
}

function categoryObj(id) {
  return CATEGORIES.find((c) => c.id === id) || null;
}

function folderOrder(f) {
  const sp = f.specialUse || "";
  if (sp === "\\Inbox") return 0;
  if (sp === "\\Drafts") return 2;
  if (sp === "\\Sent") return 3;
  if (String(f.path || "").toLowerCase() === "archive") return 4;
  if (sp === "\\Junk") return 5;
  if (sp === "\\Trash") return 6;
  return 10;
}

function folderSvg(kind) {
  const s = `width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"`;
  if (kind === "\\Inbox") return `<svg ${s}><path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/></svg>`;
  if (kind === "\\Sent") return `<svg ${s}><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>`;
  if (kind === "\\Drafts") return `<svg ${s}><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>`;
  if (kind === "\\Junk") return `<svg ${s}><path d="M12 9v4m0 4h.01M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/></svg>`;
  if (kind === "\\Trash") return `<svg ${s}><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>`;
  if (kind === "archive") return `<svg ${s}><rect x="2" y="4" width="20" height="5" rx="1"/><path d="M4 9v9a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9"/><path d="M10 13h4"/></svg>`;
  if (kind === "flag") return `<svg ${s}><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg>`;
  if (kind === "pin") return `<svg ${s}><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/></svg>`;
  if (kind === "snooze") return `<svg ${s}><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>`;
  return `<svg ${s}><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>`;
}

function railIcon(tab) {
  const s = `width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"`;
  if (tab === "mail") return `<svg ${s}><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/></svg>`;
  if (tab === "contacts") return `<svg ${s}><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`;
  if (tab === "signature") return `<svg ${s}><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>`;
  if (tab === "rules") return `<svg ${s}><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/></svg>`;
  if (tab === "autoreply") return `<svg ${s}><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>`;
  return `<svg ${s}><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 0 1 0 4h-.09c-.66 0-1.25.4-1.51 1z"/></svg>`;
}

function sortedFolders(state) {
  const list = [...(state.mailFolders || [])];
  if (!list.length) {
    return [
      { key: "inbox", path: "INBOX", name: "Gelen Kutusu", specialUse: "\\Inbox", unseen: 0, messages: 0 },
      { key: "drafts", path: "Drafts", name: "Taslaklar", specialUse: "\\Drafts", unseen: 0, messages: 0 },
      { key: "sent", path: "Sent", name: "Gönderilmiş", specialUse: "\\Sent", unseen: 0, messages: 0 },
      { key: "spam", path: "Spam", name: "Spam", specialUse: "\\Junk", unseen: 0, messages: 0 },
      { key: "trash", path: "Trash", name: "Çöp Kutusu", specialUse: "\\Trash", unseen: 0, messages: 0 }
    ];
  }
  return list.sort((a, b) => folderOrder(a) - folderOrder(b) || String(a.name || "").localeCompare(String(b.name || ""), "tr"));
}

function findFolderPath(state, specialUse, fallback) {
  const f = (state.mailFolders || []).find((x) => x.specialUse === specialUse);
  return f ? f.path : fallback;
}

function buildIframeDoc(html, text) {
  const body = html && html.trim()
    ? html
    : `<pre style="white-space:pre-wrap;font-family:'Segoe UI',Inter,Arial,sans-serif;font-size:14px;line-height:1.65;margin:0;color:#1e293b;">${esc(text || "")}</pre>`;
  return `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><base target="_blank"><style>body{margin:0;padding:18px 20px;font-family:'Segoe UI',Inter,Arial,sans-serif;font-size:14px;line-height:1.65;color:#142235;word-break:break-word;background:#fff;}img{max-width:100%;height:auto;}table{max-width:100%!important;}a{color:#1a4585;}blockquote{border-left:3px solid #cbd5e1;margin:10px 0;padding-left:14px;color:#475569;}pre{white-space:pre-wrap;}</style></head><body>${body}</body></html>`;
}

function buildEmlDownload(msg) {
  const lines = [
    `From: ${msg.from?.name || ""} <${msg.from?.address || ""}>`,
    `To: ${(msg.to || []).map((t) => t.address).join(", ")}`,
    msg.cc?.length ? `Cc: ${msg.cc.map((t) => t.address).join(", ")}` : "",
    `Subject: ${msg.subject || ""}`,
    `Date: ${new Date(msg.dateMs || msg.date || Date.now()).toUTCString()}`,
    `Message-ID: ${msg.messageId || ""}`,
    `MIME-Version: 1.0`,
    `Content-Type: text/plain; charset=utf-8`,
    ``,
    msg.text || msg.snippet || ""
  ].filter((x, i, arr) => x !== "" || i >= arr.length - 2);
  const blob = new Blob([lines.join("\r\n")], { type: "message/rfc822" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${String(msg.subject || "ileti").replace(/[^a-zA-Z0-9_-]+/g, "_").slice(0, 48)}.eml`;
  a.click();
  URL.revokeObjectURL(url);
}

export function getMailInboxUnreadCount(state) {
  const inboxPath = findFolderPath(state, "\\Inbox", "INBOX");
  const msgs = state.mailMessages || [];
  if (msgs.length) return msgs.filter((m) => m.folder === inboxPath && !m.seen && !isSnoozedActive(m)).length;
  const f = (state.mailFolders || []).find((x) => x.path === inboxPath);
  return Number(f?.unseen || 0);
}

export function mergeMailSettings(raw) {
  return { ...DEFAULT_MAIL_SETTINGS, ...(raw || {}) };
}

export function triggerAutoMailSyncOnce(ctx) {
  if (smAutoSyncDone || ctx.mode !== "cloud" || !ctx.isAdmin()) return;
  smAutoSyncDone = true;
  runMailSync(ctx, false, true);
}

export async function runMailSync(ctx, force = true, silent = false) {
  if (ctx.mode !== "cloud") {
    if (!silent) ctx.toast("Canlı SafirMail eşitlemesi için Firebase hesabınızla giriş yapın.", true);
    return;
  }
  if (smSyncing) return;
  smSyncing = true;
  ctx.renderIfMail();
  try {
    const res = await ctx.callFn("mailSync", { force });
    const d = res?.data || {};
    if (d.skipped) {
      if (!silent && d.reason === "cooldown") ctx.toast("Gelen kutusu güncel (son 90 sn içinde eşitlendi).");
      if (!silent && d.reason === "locked") ctx.toast("Başka bir eşitleme sürüyor, birkaç saniye sonra tekrar deneyin.");
    } else {
      const n = Number(d.newMessages || 0);
      if (n > 0) {
        if (ctx.soundEnabled()) ctx.playChime();
        ctx.toast(`SafirMail: ${n} yeni ileti indirildi.`);
        ctx.notifyDesktop("Yeni E-posta — SafirMail", `${n} yeni ileti indirildi.`);
      } else if (!silent) {
        ctx.toast("SafirMail eşitlendi — tüm klasörler güncel.");
      }
    }
  } catch (err) {
    if (!silent) ctx.toast(`Eşitleme hatası: ${err?.message || "bağlantı hatası"}`, true);
  } finally {
    smSyncing = false;
    ctx.renderIfMail();
  }
}

function getFilteredMessages(ctx) {
  const { state } = ctx;
  const inboxPath = findFolderPath(state, "\\Inbox", "INBOX");
  const allMsgs = state.mailMessages || [];
  const q = smSearch.trim().toLocaleLowerCase("tr-TR");
  const isDrafts = smFolder === "__DRAFTS__";
  if (isDrafts) {
    return (state.mailDrafts || []).filter((d) => !q || `${d.to} ${d.subject} ${d.text}`.toLocaleLowerCase("tr-TR").includes(q));
  }
  return allMsgs.filter((m) => {
    if (smFolder === "__FLAGGED__") { if (!m.flagged) return false; }
    else if (smFolder === "__PINNED__") { if (!m.pinned) return false; }
    else if (smFolder === "__SNOOZED__") { if (!isSnoozedActive(m)) return false; }
    else {
      if (m.folder !== smFolder) return false;
      if (smFolder === inboxPath && isSnoozedActive(m)) return false;
    }
    if (smFocusMode === "unread" && m.seen) return false;
    if (smFocusMode === "focused" && !isFocusedMsg(m)) return false;
    if (smFilter === "flagged" && !m.flagged) return false;
    if (smFilter === "attachments" && !m.hasAttachments) return false;
    if (smCategoryFilter && !(m.categories || []).includes(smCategoryFilter)) return false;
    if (q && !`${m.from?.name || ""} ${m.from?.address || ""} ${(m.to || []).map((t) => t.address).join(" ")} ${m.subject || ""} ${m.snippet || ""} ${m.text || ""}`.toLocaleLowerCase("tr-TR").includes(q)) return false;
    return true;
  }).sort((a, b) => {
    if (Boolean(b.pinned) !== Boolean(a.pinned)) return b.pinned ? 1 : -1;
    return Number(b.dateMs || 0) - Number(a.dateMs || 0);
  });
}

function buildThreads(messages) {
  if (!smThreadMode) return messages.map((m) => ({ key: m.id, lead: m, items: [m] }));
  const map = new Map();
  for (const m of messages) {
    const key = normalizeSubject(m.subject);
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(m);
  }
  const threads = [];
  for (const [key, items] of map.entries()) {
    items.sort((a, b) => Number(b.dateMs || 0) - Number(a.dateMs || 0));
    threads.push({ key, lead: items[0], items });
  }
  threads.sort((a, b) => {
    if (Boolean(b.lead.pinned) !== Boolean(a.lead.pinned)) return b.lead.pinned ? 1 : -1;
    return Number(b.lead.dateMs || 0) - Number(a.lead.dateMs || 0);
  });
  return threads;
}

export function renderSafirMailView(ctx) {
  smLastCtx = ctx;
  const { state, mode } = ctx;
  const meta = state.mailSyncState || {};
  const settings = mergeMailSettings(state.mailSettings);
  const folders = sortedFolders(state);
  const allMsgs = state.mailMessages || [];
  const drafts = state.mailDrafts || [];
  const contacts = state.mailContacts || [];
  const rules = state.mailRules || [];
  const inboxUnread = getMailInboxUnreadCount(state);
  const trashPath = findFolderPath(state, "\\Trash", "Trash");
  const isDrafts = smFolder === "__DRAFTS__";
  const list = getFilteredMessages(ctx);
  if (!isDrafts && !list.some((m) => m.id === smSelectedId)) {
    smSelectedId = list[0]?.id || null;
  }
  const active = isDrafts ? null : list.find((m) => m.id === smSelectedId) || allMsgs.find((m) => m.id === smSelectedId) || null;
  const syncStatusClass = meta.lastError ? "err" : smSyncing ? "busy" : "ok";
  const syncLabel = smSyncing
    ? "Eşitleniyor…"
    : meta.lastSyncAt
      ? `Eşitlendi: ${fmtMailTime(meta.lastSyncAt)} · Oto 2 sa`
      : "Bekliyor · Oto 2 sa";

  const railItems = [
    ["mail", "Posta", inboxUnread],
    ["contacts", "Kişiler", 0],
    ["signature", "İmza", 0],
    ["rules", "Kurallar", 0],
    ["autoreply", "Otomatik Yanıt", settings.autoReplyEnabled ? 1 : 0],
    ["server", "Sunucu", 0]
  ];

  let mainContent = "";
  if (smTab === "mail") {
    mainContent = renderOutlookWorkspace(ctx, folders, allMsgs, drafts, list, active, trashPath, meta);
  } else if (smTab === "contacts") {
    mainContent = `<div class="ol-subpage">${renderContactsPane(contacts)}</div>`;
  } else if (smTab === "signature") {
    mainContent = `<div class="ol-subpage">${renderSignaturePane(settings)}</div>`;
  } else if (smTab === "rules") {
    mainContent = `<div class="ol-subpage">${renderRulesPane(rules, folders)}</div>`;
  } else if (smTab === "autoreply") {
    mainContent = `<div class="ol-subpage">${renderAutoReplyPane(settings, state.mailAutoReplyState || {})}</div>`;
  } else {
    mainContent = `<div class="ol-subpage">${renderServerPane(meta, folders)}</div>`;
  }

  return `
    <div class="ol-app">
      <!-- Outlook App Bar (Left Icon Rail) -->
      <nav class="ol-appbar" aria-label="SafirMail modülleri">
        ${railItems.map(([k, lbl, badge]) => `
          <button type="button" class="ol-rail-btn ${smTab === k ? "active" : ""}" data-sm-tab="${k}" title="${esc(lbl)}" aria-label="${esc(lbl)}">
            ${railIcon(k)}
            ${badge ? `<span class="ol-rail-badge">${badge}</span>` : ""}
          </button>
        `).join("")}
        <div class="ol-rail-spacer"></div>
        <button type="button" class="ol-rail-btn" id="smShortcutsBtn" title="Klavye kısayolları (?)" aria-label="Klavye kısayolları">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="M6 8h.01M10 8h.01M14 8h.01M18 8h.01M8 12h.01M12 12h.01M16 12h.01M7 16h10"/></svg>
        </button>
      </nav>

      <!-- Main Outlook Surface -->
      <div class="ol-main">
        ${mode !== "cloud" ? `<div class="sync-note" style="margin:8px 12px 0;"><strong>Yerel Önizleme:</strong> Canlı <code>info@yigitsozlupatent.com</code> Outlook istemcisi yalnızca Firebase yönetici oturumunda (<strong>Anlık Senkron</strong>) çalışır.</div>` : ""}

        <!-- Unified Outlook Search & Identity Bar -->
        <div class="ol-topbar">
          <button type="button" class="ol-icon-btn" id="smToggleRailBtn" title="Klasörleri gizle / göster" aria-label="Klasörler">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M3 12h18M3 6h18M3 18h18"/></svg>
          </button>
          <div class="ol-search-wrap">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
            <input id="smSearchInput" class="ol-search-input" placeholder="Posta ara: kimden, konu, içerik… ( / )" value="${esc(smSearch)}">
            ${smSearch ? `<button type="button" class="ol-search-clear" id="smSearchClearBtn" title="Temizle">×</button>` : ""}
          </div>
          <div class="ol-topbar-right">
            <span class="ol-sync-pill ${syncStatusClass}" title="${esc(meta.lastError || "mail.kurumsaleposta.com · IMAP 993 / SMTP 465")}">
              <span class="ol-dot"></span>
              <span>${esc(syncLabel)}</span>
            </span>
            <span class="ol-acct hide-md mono">info@yigitsozlupatent.com</span>
          </div>
        </div>

        ${smTab === "mail" ? renderCommandRibbon(ctx, folders, active, trashPath) : ""}

        ${mainContent}
      </div>
    </div>
  `;
}

function renderCommandRibbon(ctx, folders, active, trashPath) {
  const { mode } = ctx;
  const hasBulk = smChecked.size > 0;
  const target = active || null;
  const disabledAttr = !target && !hasBulk ? "disabled" : "";
  const isCloud = mode === "cloud";

  return `
    <div class="ol-ribbon" role="toolbar" aria-label="Posta komutları">
      <button type="button" class="ol-btn-primary" id="smComposeBtn" ${!isCloud ? "disabled" : ""}>
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M12 5v14M5 12h14"/></svg>
        <span>Yeni E-posta</span>
      </button>

      <div class="ol-rib-sep"></div>

      <button type="button" class="ol-rib-btn" id="smRefreshBtn" ${smSyncing || !isCloud ? "disabled" : ""} title="Natro sunucusundan yeni e-postaları indir">
        <svg class="${smSyncing ? "ol-spin" : ""}" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>
        <span>${smSyncing ? "İndiriliyor" : "Yenile"}</span>
      </button>

      <button type="button" class="ol-rib-btn ol-rib-ico" id="smRibDeleteBtn" ${disabledAttr || !isCloud ? "disabled" : ""} title="Çöpe taşı / Kalıcı sil (Delete)" aria-label="Sil">
        ${folderSvg("\\Trash")}
        <span class="ol-rib-lbl">${hasBulk ? `Sil (${smChecked.size})` : (target?.folder === trashPath ? "Kalıcı" : "Sil")}</span>
      </button>

      <button type="button" class="ol-rib-btn ol-rib-ico" id="smRibArchiveBtn" ${disabledAttr || !isCloud ? "disabled" : ""} title="Arşiv klasörüne taşı" aria-label="Arşiv">
        ${folderSvg("archive")}
        <span class="ol-rib-lbl">Arşiv</span>
      </button>

      <button type="button" class="ol-rib-btn ol-rib-ico" id="smRibSpamBtn" ${disabledAttr || !isCloud ? "disabled" : ""} title="Spam olarak bildir" aria-label="Spam">
        ${folderSvg("\\Junk")}
        <span class="ol-rib-lbl">Spam</span>
      </button>

      <div class="ol-rib-sep"></div>

      <button type="button" class="ol-rib-btn ol-rib-ico" id="smRibReadBtn" ${disabledAttr || !isCloud ? "disabled" : ""} title="Okundu / Okunmadı (U)" aria-label="Okundu">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/></svg>
        <span class="ol-rib-lbl">${hasBulk ? "Okundu" : (target?.seen ? "Okunmadı" : "Okundu")}</span>
      </button>

      <button type="button" class="ol-rib-btn ol-rib-ico ${target?.pinned ? "is-on" : ""}" id="smRibPinBtn" ${!target || !isCloud ? "disabled" : ""} title="Üste sabitle" aria-label="Sabitle">
        ${folderSvg("pin")}
        <span class="ol-rib-lbl">${target?.pinned ? "Çöz" : "Sabitle"}</span>
      </button>

      <button type="button" class="ol-rib-btn ol-rib-ico ${target?.flagged ? "is-on-warn" : ""}" id="smRibFlagBtn" ${!target || !isCloud ? "disabled" : ""} title="Bayrakla (S)" aria-label="Bayrakla">
        ${folderSvg("flag")}
        <span class="ol-rib-lbl">${target?.flagged ? "Kaldır" : "Bayrakla"}</span>
      </button>

      <select class="ol-rib-select" id="smRibCatSel" ${!target || !isCloud ? "disabled" : ""} title="Kategori etiketi ekle / kaldır">
        <option value="">Kategori</option>
        ${CATEGORIES.map((c) => `<option value="${c.id}">${(target?.categories || []).includes(c.id) ? "✓ " : ""}${c.label}</option>`).join("")}
      </select>

      <select class="ol-rib-select" id="smRibSnoozeSel" ${!target || !isCloud ? "disabled" : ""} title="İletiyi ertele (Snooze)">
        <option value="">Ertele</option>
        <option value="2h">2 saat sonra</option>
        <option value="tomorrow">Yarın 09:00</option>
        <option value="monday">Gelecek Pzt 09:00</option>
        <option value="clear">Ertelemeyi kaldır</option>
      </select>

      <select class="ol-rib-select" id="smRibMoveSel" ${disabledAttr || !isCloud ? "disabled" : ""} title="Klasöre taşı">
        <option value="">Taşı</option>
        ${folders.map((f) => `<option value="${esc(f.path)}">${esc(f.name)}</option>`).join("")}
      </select>

      <div class="ol-rib-spacer"></div>

      <button type="button" class="ol-rib-btn ol-rib-ico ${smThreadMode ? "is-on" : ""}" id="smThreadToggleBtn" title="Konuşma gruplamasını aç/kapat" aria-label="Konuşma">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
        <span class="ol-rib-lbl">Konuşma</span>
      </button>

      <select class="ol-rib-select" id="smLayoutSel" title="Görünüm düzeni">
        <option value="side" ${smLayout === "side" ? "selected" : ""}>Sağ Bölme</option>
        <option value="bottom" ${smLayout === "bottom" ? "selected" : ""}>Alt Bölme</option>
        <option value="list" ${smLayout === "list" ? "selected" : ""}>Liste</option>
      </select>
    </div>
  `;
}

function renderOutlookWorkspace(ctx, folders, allMsgs, drafts, list, active, trashPath, meta) {
  const { state } = ctx;
  const spamPath = findFolderPath(state, "\\Junk", "Spam");
  const isDrafts = smFolder === "__DRAFTS__";
  const flaggedCount = allMsgs.filter((m) => m.flagged).length;
  const pinnedCount = allMsgs.filter((m) => m.pinned).length;
  const snoozedCount = allMsgs.filter((m) => isSnoozedActive(m)).length;
  const quota = meta.quota;
  const quotaPct = quota && quota.limit > 0 ? Math.min(100, Math.round((quota.used / quota.limit) * 100)) : 0;

  const threads = isDrafts ? [] : buildThreads(list);
  let lastGroup = "";

  const activeThreadItems = active && smThreadMode
    ? allMsgs.filter((m) => normalizeSubject(m.subject) === normalizeSubject(active.subject))
        .sort((a, b) => Number(a.dateMs || 0) - Number(b.dateMs || 0))
    : (active ? [active] : []);

  const gridClass = `ol-workspace ${smFolderRailOpen ? "" : "rail-hidden"} layout-${smLayout}`;

  return `
    <div class="${gridClass}">
      <!-- Pane 1: Folder Tree -->
      <aside class="ol-folders" aria-label="Posta klasörleri">
        <div class="ol-fgroup">Hızlı Erişim</div>
        <button type="button" class="ol-fbtn ${smFolder === "__PINNED__" ? "active" : ""}" data-sm-folder="__PINNED__">
          <span class="ol-fbtn-l">${folderSvg("pin")}<span>Sabitlenmiş</span></span>
          ${pinnedCount ? `<span class="ol-fcnt muted">${pinnedCount}</span>` : ""}
        </button>
        <button type="button" class="ol-fbtn ${smFolder === "__FLAGGED__" ? "active" : ""}" data-sm-folder="__FLAGGED__">
          <span class="ol-fbtn-l">${folderSvg("flag")}<span>Bayraklı</span></span>
          ${flaggedCount ? `<span class="ol-fcnt muted">${flaggedCount}</span>` : ""}
        </button>
        <button type="button" class="ol-fbtn ${smFolder === "__SNOOZED__" ? "active" : ""}" data-sm-folder="__SNOOZED__">
          <span class="ol-fbtn-l">${folderSvg("snooze")}<span>Ertelenmiş</span></span>
          ${snoozedCount ? `<span class="ol-fcnt muted">${snoozedCount}</span>` : ""}
        </button>

        <div class="ol-fgroup">Klasörler</div>
        ${folders.filter((f) => folderOrder(f) < 10).map((f) => {
          const unread = f.specialUse === "\\Inbox"
            ? getMailInboxUnreadCount(state)
            : allMsgs.filter((m) => m.folder === f.path && !m.seen).length;
          const total = allMsgs.filter((m) => m.folder === f.path).length || Number(f.messages || 0);
          return `<button type="button" class="ol-fbtn ${smFolder === f.path ? "active" : ""}" data-sm-folder="${esc(f.path)}">
            <span class="ol-fbtn-l">${folderSvg(f.specialUse || (String(f.path).toLowerCase() === "archive" ? "archive" : ""))}<span>${esc(f.name)}</span></span>
            ${unread ? `<span class="ol-fcnt">${unread}</span>` : (total ? `<span class="ol-fcnt ghost">${total}</span>` : "")}
          </button>`;
        }).join("")}
        <button type="button" class="ol-fbtn ${isDrafts ? "active" : ""}" data-sm-folder="__DRAFTS__">
          <span class="ol-fbtn-l">${folderSvg("\\Drafts")}<span>Kayıtlı Taslaklar</span></span>
          ${drafts.length ? `<span class="ol-fcnt muted">${drafts.length}</span>` : ""}
        </button>

        <div class="ol-fgroup">
          <span>Özel Klasörler</span>
          <button type="button" class="ol-fadd" id="smAddFolderBtn" title="Yeni klasör oluştur">+</button>
        </div>
        ${folders.filter((f) => folderOrder(f) >= 10).map((f) => {
          const unread = allMsgs.filter((m) => m.folder === f.path && !m.seen).length;
          return `<div class="ol-fcustom">
            <button type="button" class="ol-fbtn ${smFolder === f.path ? "active" : ""}" data-sm-folder="${esc(f.path)}">
              <span class="ol-fbtn-l">${folderSvg("")}<span>${esc(f.name)}</span></span>
              ${unread ? `<span class="ol-fcnt">${unread}</span>` : ""}
            </button>
            <button type="button" class="ol-fmini" data-sm-ren-folder="${esc(f.path)}" title="Yeniden adlandır">✎</button>
            <button type="button" class="ol-fmini danger" data-sm-del-folder="${esc(f.path)}" title="Sil">×</button>
          </div>`;
        }).join("") || `<div class="ol-fempty">Özel klasör yok</div>`}

        <div class="ol-fgroup">Kategoriler</div>
        <div class="ol-cat-rail">
          ${CATEGORIES.map((c) => {
            const cnt = allMsgs.filter((m) => (m.categories || []).includes(c.id)).length;
            return `<button type="button" class="ol-cat-btn ${smCategoryFilter === c.id ? "active" : ""}" data-sm-cat-filter="${c.id}">
              <span class="ol-cat-dot" style="background:${c.color}"></span>
              <span>${c.label}</span>
              ${cnt ? `<small class="mono">${cnt}</small>` : ""}
            </button>`;
          }).join("")}
        </div>

        <div class="ol-quota">
          ${quota && quota.limit > 0 ? `
            <div class="ol-quota-top"><span>Depolama</span><span class="mono">${quotaPct}%</span></div>
            <div class="bar-track"><div class="bar-fill ${quotaPct > 85 ? "gold" : ""}" style="width:${quotaPct}%"></div></div>
            <small class="mono">${fmtQuotaBytes(quota.used)} / ${fmtQuotaBytes(quota.limit)}</small>
          ` : `<small>Sunucu kotası: hazır</small>`}
        </div>
      </aside>

      <!-- Pane 2: Message List -->
      <section class="ol-list-pane" aria-label="İleti listesi">
        <div class="ol-list-head">
          ${isDrafts ? `<div class="ol-focus-tabs"><span class="ol-ftab active">Taslaklar (${list.length})</span></div>` : `
            <div class="ol-focus-tabs">
              <button type="button" class="ol-ftab ${smFocusMode === "all" ? "active" : ""}" data-sm-focus="all">Tümü</button>
              <button type="button" class="ol-ftab ${smFocusMode === "focused" ? "active" : ""}" data-sm-focus="focused">Odaklı</button>
              <button type="button" class="ol-ftab ${smFocusMode === "unread" ? "active" : ""}" data-sm-focus="unread">Okunmamış</button>
            </div>
          `}
          <div class="ol-list-filters">
            ${!isDrafts ? `
              <button type="button" class="ol-chip-f ${smFilter === "flagged" ? "active" : ""}" data-sm-filter="flagged">Bayraklı</button>
              <button type="button" class="ol-chip-f ${smFilter === "attachments" ? "active" : ""}" data-sm-filter="attachments">📎 Ekli</button>
              ${smCategoryFilter ? `<button type="button" class="ol-chip-f active" data-sm-cat-filter="${esc(smCategoryFilter)}">${esc(categoryObj(smCategoryFilter)?.label || smCategoryFilter)} ×</button>` : ""}
            ` : ""}
            ${(smFolder === trashPath || smFolder === spamPath) && list.length ? `<button type="button" class="ol-link-danger" id="smEmptyFolderBtn">Klasörü boşalt</button>` : ""}
          </div>
        </div>

        <div class="ol-list-scroll">
          ${isDrafts ? (list.map((d) => `
            <div class="ol-row">
              <div class="ol-avatar" style="background:#64748b;">T</div>
              <button type="button" class="ol-row-body" data-sm-open-draft="${esc(d.id)}">
                <div class="ol-row-top"><strong>${esc(d.to || "(Alıcı yok)")}</strong><span class="mono">${fmtMailTime(d.updatedAt)}</span></div>
                <div class="ol-row-subj">[Taslak] ${esc(d.subject || "(Konusuz)")}</div>
                <div class="ol-row-snip">${esc((d.text || "").slice(0, 95) || "İçerik yok")}</div>
              </button>
              <button type="button" class="ol-fmini danger" data-sm-del-draft="${esc(d.id)}" title="Taslağı sil">×</button>
            </div>
          `).join("") || renderEmptyList("Kayıtlı taslak bulunmuyor", "Oluştururken Taslak Kaydet ile yarım bıraktığınız e-postalar burada listelenir.")) : (threads.map((th) => {
            const m = th.lead;
            const grp = dateGroupLabel(m);
            const grpHtml = grp !== lastGroup ? `<div class="ol-date-grp">${esc(grp)}</div>` : "";
            lastGroup = grp;
            const hasUnread = th.items.some((x) => !x.seen);
            const checked = smChecked.has(m.id);
            const isSel = active && (m.id === active.id || (smThreadMode && normalizeSubject(m.subject) === normalizeSubject(active.subject)));
            const avName = m.from?.name || m.from?.address || "?";
            return `${grpHtml}
              <div class="ol-row ${isSel ? "selected" : ""} ${hasUnread ? "unread" : ""} ${checked ? "checked" : ""}" data-sm-row="${esc(m.id)}">
                <div class="ol-av-wrap">
                  <div class="ol-avatar" style="background:${avatarColor(avName)}">${esc(initialsFor(m.from?.name, m.from?.address))}</div>
                  <input type="checkbox" class="ol-av-check" ${checked ? "checked" : ""} data-sm-check="${esc(m.id)}" aria-label="İletiyi seç">
                </div>
                <button type="button" class="ol-row-body" data-sm-pick="${esc(m.id)}">
                  <div class="ol-row-top">
                    <span class="ol-sender">${esc(avName)} ${th.items.length > 1 ? `<span class="ol-th-count">${th.items.length}</span>` : ""}</span>
                    <span class="ol-time mono">${fmtMailTime(m.dateMs || m.date)}</span>
                  </div>
                  <div class="ol-row-subj">
                    ${m.pinned ? `<span title="Sabitlenmiş">📌</span> ` : ""}
                    ${m.answered ? `<span class="ol-replied" title="Yanıtlandı">↩</span> ` : ""}
                    <span>${esc(m.subject || "(Konusuz)")}</span>
                    ${m.hasAttachments ? `<span title="Ek dosya">📎</span>` : ""}
                  </div>
                  <div class="ol-row-snip">${esc(m.snippet || "")}</div>
                  ${((m.categories || []).length || isSnoozedActive(m)) ? `<div class="ol-row-cats">
                    ${(m.categories || []).map((cid) => { const c = categoryObj(cid); return c ? `<span class="ol-cat-pill" style="color:${c.color};background:${c.bg};border-color:${c.color}33;">${esc(c.label)}</span>` : ""; }).join("")}
                    ${isSnoozedActive(m) ? `<span class="ol-cat-pill" style="color:#475569;background:#f1f5f9;">⏰ ${fmtMailTime(m.snoozedUntil)}</span>` : ""}
                  </div>` : ""}
                </button>
                <div class="ol-row-hover-acts">
                  <button type="button" data-sm-quick-read="${esc(m.id)}" title="${m.seen ? "Okunmadı yap" : "Okundu yap"}">✉</button>
                  <button type="button" class="${m.flagged ? "is-flagged" : ""}" data-sm-star="${esc(m.id)}" title="Bayrakla">⚑</button>
                  <button type="button" data-sm-quick-pin="${esc(m.id)}" title="Sabitle">📌</button>
                  <button type="button" data-sm-quick-del="${esc(m.id)}" title="Çöpe taşı">🗑</button>
                </div>
              </div>`;
          }).join("") || renderEmptyList("Bu görünümde ileti yok", "Yeni mailleri Natro sunucusundan çekmek için Yenile butonuna basabilir veya yeni bir e-posta gönderebilirsiniz."))}
        </div>
      </section>

      <!-- Pane 3: Reading Pane (Conversation Thread View) -->
      ${smLayout !== "list" ? `
        <section class="ol-reader-pane" aria-label="Okuma bölmesi">
          ${active ? renderReadingPane(active, activeThreadItems, folders, trashPath) : `
            <div class="ol-reader-empty">
              <div class="ol-empty-ico">
                <svg width="46" height="46" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.3"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/></svg>
              </div>
              <h3>Okumak için bir ileti seçin</h3>
              <p>Klavyede <code>J/K</code> ile iletiler arasında gezebilir, <code>R</code> ile yanıtlayabilir, <code>N</code> ile yeni e-posta başlatabilirsiniz.</p>
              <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin-top:6px;">
                <button type="button" class="ol-btn-primary" id="smEmptyComposeBtn">+ Yeni E-posta</button>
                <button type="button" class="btn btn-outline btn-sm" id="smEmptySyncBtn">Yenile (İndir)</button>
              </div>
            </div>
          `}
        </section>
      ` : ""}
    </div>
  `;
}

function renderEmptyList(title, desc) {
  return `<div class="ol-list-empty">
    <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/></svg>
    <strong>${esc(title)}</strong>
    <p>${esc(desc)}</p>
  </div>`;
}

function renderReadingPane(active, threadItems, folders, trashPath) {
  return `
    <div class="ol-reader-scroll">
      <div class="ol-subject-bar">
        <div>
          <h2>${esc(active.subject || "(Konusuz)")}</h2>
          <div class="ol-subj-badges">
            <span class="ol-folder-tag">${esc(active.folder)}</span>
            ${threadItems.length > 1 ? `<span class="ol-folder-tag">${threadItems.length} ileti</span>` : ""}
            ${(active.categories || []).map((cid) => {
              const c = categoryObj(cid);
              return c ? `<button type="button" class="ol-cat-pill click" data-sm-rm-cat="${esc(cid)}" style="color:${c.color};background:${c.bg};border-color:${c.color}44;" title="Kaldırmak için tıklayın">${esc(c.label)} ×</button>` : "";
            }).join("")}
            ${isSnoozedActive(active) ? `<span class="ol-folder-tag">⏰ ${fmtFullDate(active.snoozedUntil)}</span>` : ""}
          </div>
        </div>
        <div class="ol-subj-acts">
          <button type="button" class="btn btn-outline btn-sm" id="smToLeadBtn" title="CRM Gelen Kutusuna aktar">CRM Başvurusu</button>
          <button type="button" class="btn btn-outline btn-sm" id="smModeToggleBtn">${smViewMode === "html" ? "Düz Metin" : "HTML"}</button>
          <button type="button" class="btn btn-outline btn-sm" id="smEmlBtn" title=".eml olarak indir">.eml</button>
          <button type="button" class="btn btn-outline btn-sm" id="smPrintMsgBtn">Yazdır</button>
        </div>
      </div>

      <div class="ol-thread">
        ${threadItems.map((m, idx) => {
          const isLatest = idx === threadItems.length - 1 || m.id === active.id;
          const isExpanded = isLatest || smExpandedThreadIds.has(m.id);
          const avName = m.from?.name || m.from?.address || "?";
          if (!isExpanded) {
            return `<button type="button" class="ol-msg-card collapsed" data-sm-expand-msg="${esc(m.id)}">
              <div class="ol-avatar sm" style="background:${avatarColor(avName)}">${esc(initialsFor(m.from?.name, m.from?.address))}</div>
              <div class="ol-col-body"><strong>${esc(avName)}</strong><span>${esc(m.snippet || "")}</span></div>
              <span class="mono ol-col-time">${fmtMailTime(m.dateMs || m.date)}</span>
            </button>`;
          }
          return `<article class="ol-msg-card expanded">
            <header class="ol-msg-head">
              <div class="ol-avatar" style="background:${avatarColor(avName)}">${esc(initialsFor(m.from?.name, m.from?.address))}</div>
              <div class="ol-msg-who">
                <div class="ol-msg-from">
                  <strong>${esc(avName)}</strong>
                  <span class="mono">&lt;${esc(m.from?.address || "")}&gt;</span>
                </div>
                <div class="ol-msg-to">
                  <span>Kime: ${esc((m.to || []).map((t) => t.address).join(", ") || "—")}</span>
                  <button type="button" class="ol-details-btn" id="smToggleHeadersBtn">${smShowHeaders ? "Gizle ▴" : "Detaylar ▾"}</button>
                </div>
                ${smShowHeaders ? `<div class="ol-headers-box">
                  ${(m.cc || []).length ? `<div><strong>CC:</strong> <span class="mono">${esc(m.cc.map((t) => t.address).join(", "))}</span></div>` : ""}
                  <div><strong>Tarih:</strong> ${fmtFullDate(m.dateMs || m.date)}</div>
                  <div><strong>Klasör:</strong> <span class="mono">${esc(m.folder)}</span> · UID <span class="mono">${esc(m.uid)}</span></div>
                  ${m.messageId ? `<div><strong>Message-ID:</strong> <span class="mono">${esc(m.messageId)}</span></div>` : ""}
                </div>` : ""}
              </div>
              <div class="ol-msg-right">
                <span class="mono ol-msg-date">${fmtFullDate(m.dateMs || m.date)}</span>
                <div class="ol-msg-actions">
                  <button type="button" class="ol-mini-act" id="${m.id === active.id ? "smReplyBtn" : ""}" data-sm-reply-id="${esc(m.id)}" title="Yanıtla (R)">↩ Yanıtla</button>
                  <button type="button" class="ol-mini-act" data-sm-replyall-id="${esc(m.id)}" title="Tümünü Yanıtla">⇇ Tümü</button>
                  <button type="button" class="ol-mini-act" data-sm-fwd-id="${esc(m.id)}" title="İlet (F)">↪ İlet</button>
                </div>
              </div>
            </header>

            ${(m.attachments || []).length ? `<div class="ol-atts">
              ${m.attachments.map((a) => {
                const badge = fileExtBadge(a.filename);
                return `<button type="button" class="ol-att-card" data-sm-att-folder="${esc(m.folder)}" data-sm-att-uid="${esc(m.uid)}" data-sm-att="${esc(a.index)}" data-sm-att-name="${esc(a.filename)}">
                  <span class="ol-att-ext" style="background:${badge.color}">${esc(badge.ext)}</span>
                  <span class="ol-att-info"><strong>${esc(a.filename)}</strong><small class="mono">${fmtBytes(a.size)}</small></span>
                  <span class="ol-att-dl">↓</span>
                </button>`;
              }).join("")}
            </div>` : ""}

            <div class="ol-body-wrap">
              ${smViewMode === "html" && m.html
                ? `<iframe class="ol-iframe" sandbox="" title="E-posta içeriği" srcdoc="${esc(buildIframeDoc(m.html, m.text))}"></iframe>`
                : `<pre class="ol-plain">${esc(m.text || m.snippet || "(İçerik boş)")}</pre>`}
            </div>
          </article>`;
        }).join("")}
      </div>

      <!-- Quick Replies Dock (Outlook Suggested Replies) -->
      <div class="ol-quick-replies">
        <span class="ol-qr-lbl">Hızlı yanıtlar:</span>
        ${QUICK_REPLIES.map((qr, i) => `<button type="button" class="ol-qr-chip" data-sm-qr="${i}">${esc(qr.label)}</button>`).join("")}
      </div>

      <div class="ol-reader-foot">
        <button type="button" class="ol-btn-primary" data-sm-reply-id="${esc(active.id)}">↩ Yanıtla</button>
        <button type="button" class="btn btn-outline btn-sm" data-sm-replyall-id="${esc(active.id)}">⇇ Tümünü Yanıtla</button>
        <button type="button" class="btn btn-outline btn-sm" data-sm-fwd-id="${esc(active.id)}">↪ İlet</button>
        <button type="button" class="btn btn-danger btn-sm" style="margin-left:auto;" id="smFootDelBtn">${active.folder === trashPath ? "Kalıcı Sil" : "Çöpe Taşı"}</button>
      </div>
    </div>
  `;
}

function renderContactsPane(contacts) {
  const q = smContactSearch.trim().toLocaleLowerCase("tr-TR");
  const rows = contacts.filter((c) => !q || `${c.name} ${c.email} ${c.company} ${c.phone}`.toLocaleLowerCase("tr-TR").includes(q));
  return `
    <div class="card">
      <div class="card-head">
        <h3>Kişiler ve Rehber (${contacts.length})</h3>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <input class="input" style="max-width:240px;min-height:34px;" id="smContactSearch" placeholder="Kişi veya şirket ara…" value="${esc(smContactSearch)}">
          <button type="button" class="ol-btn-primary" id="smAddContactBtn">+ Yeni Kişi</button>
        </div>
      </div>
      <div class="table-wrap"><table>
        <thead><tr><th>Kişi</th><th>E-posta</th><th>Telefon</th><th>Şirket</th><th>Kaynak</th><th></th></tr></thead>
        <tbody>
          ${rows.map((c) => `<tr>
            <td><div style="display:flex;align-items:center;gap:10px;"><span class="ol-avatar sm" style="background:${avatarColor(c.name || c.email)}">${esc(initialsFor(c.name, c.email))}</span><strong>${esc(c.name)}</strong></div></td>
            <td class="mono">${esc(c.email)}</td>
            <td class="mono">${esc(c.phone || "—")}</td>
            <td>${esc(c.company || "—")}</td>
            <td><span class="pill ${c.source === "auto" ? "pill-teal" : "pill-muted"}">${c.source === "auto" ? "Otomatik" : "Manuel"}</span></td>
            <td class="td-actions">
              <button type="button" class="btn btn-gold btn-sm" data-sm-mail-to="${esc(c.email)}">Yaz</button>
              <button type="button" class="btn btn-danger btn-sm" data-sm-del-contact="${esc(c.id)}">Sil</button>
            </td>
          </tr>`).join("") || `<tr><td colspan="6" class="empty">Henüz kişi yok. Gelen maillerden otomatik birikir veya <strong>+ Yeni Kişi</strong> ile ekleyebilirsiniz.</td></tr>`}
        </tbody>
      </table></div>
    </div>
  `;
}

function renderSignaturePane(s) {
  return `
    <div class="grid-eq">
      <form id="smSigForm" class="card card-pad" style="display:grid;gap:12px;">
        <h3 style="font-size:16px;color:var(--petrol);">E-posta Kimliği ve Kurumsal İmza</h3>
        <div class="form-grid">
          <div class="field"><label>Gönderen Adı</label><input class="input" name="senderName" value="${esc(s.senderName)}"></div>
          <div class="field"><label>Yanıt Adresi (Reply-To)</label><input class="input mono" name="replyTo" value="${esc(s.replyTo)}"></div>
        </div>
        <label style="display:flex;align-items:center;gap:10px;font-size:13.5px;"><input type="checkbox" name="signatureEnabled" ${s.signatureEnabled ? "checked" : ""} style="width:18px;height:18px;accent-color:var(--petrol);">Yeni e-postalara ve yanıtlara imzayı otomatik ekle</label>
        <div class="field">
          <label>İmza HTML (logo ve renk destekler)</label>
          <textarea class="textarea mono" name="signatureHtml" rows="8" style="font-size:12px;">${esc(s.signatureHtml)}</textarea>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button class="ol-btn-primary" type="submit">İmzayı Kaydet</button>
          <button class="btn btn-outline btn-sm" type="button" id="smResetSigBtn">Varsayılan Logo İmzasını Yükle</button>
        </div>
      </form>
      <div class="card card-pad">
        <h3 style="font-size:15.5px;color:var(--petrol);margin-bottom:10px;">Canlı İmza Önizleme</h3>
        <div class="sm-sig-preview"><iframe sandbox="" class="sm-iframe-sig" srcdoc="${esc(`<!doctype html><html><body style="margin:0;padding:12px;">${s.signatureHtml}</body></html>`)}"></iframe></div>
      </div>
    </div>
  `;
}

function renderRulesPane(rules, folders) {
  return `
    <div class="grid-eq">
      <form id="smRuleForm" class="card card-pad" style="display:grid;gap:12px;">
        <h3 style="font-size:16px;color:var(--petrol);">Yeni Gelen Kutusu Kuralı</h3>
        <div class="field"><label>Kural Adı *</label><input class="input" name="name" placeholder="Örn. TÜRKPATENT bildirimleri" required></div>
        <div class="form-grid">
          <div class="field"><label>Alan</label><select class="select" name="field"><option value="from">Gönderen</option><option value="subject">Konu</option><option value="to">Alıcı</option><option value="any">Tümü</option></select></div>
          <div class="field"><label>Koşul</label><select class="select" name="operator"><option value="contains">İçeriyorsa</option><option value="equals">Eşitse</option></select></div>
        </div>
        <div class="field"><label>Aranacak Metin *</label><input class="input" name="value" placeholder="Örn. turkpatent.gov.tr" required></div>
        <div class="form-grid">
          <div class="field"><label>Eylem</label><select class="select" name="action"><option value="move">Klasöre taşı</option><option value="markRead">Okundu işaretle</option><option value="flag">Bayrakla</option><option value="forward">E-postaya yönlendir</option></select></div>
          <div class="field"><label>Hedef</label><input class="input" name="target" list="smFolderDatalist" placeholder="Örn. Spam veya isim@site.com">
            <datalist id="smFolderDatalist">${folders.map((f) => `<option value="${esc(f.path)}">`).join("")}</datalist>
          </div>
        </div>
        <div><button class="ol-btn-primary" type="submit">Kuralı Ekle</button></div>
        <small style="color:var(--muted);line-height:1.5;">Kurallar her 2 saatlik otomatik indirmede ve manuel <strong>Yenile</strong> eşitlemesinde gelen kutusuna düşen yeni iletilere uygulanır.</small>
      </form>
      <div class="card">
        <div class="card-head"><h3>Aktif Kurallar (${rules.length})</h3></div>
        <div class="table-wrap"><table>
          <thead><tr><th>Kural</th><th>Koşul</th><th>Eylem</th><th></th></tr></thead>
          <tbody>
            ${rules.map((r) => `<tr>
              <td><strong>${esc(r.name)}</strong></td>
              <td style="font-size:12px;">${esc(r.field)} ${r.operator === "equals" ? "=" : "∋"} <code>${esc(r.value)}</code></td>
              <td style="font-size:12px;">${esc(r.action)}${r.target ? ` → ${esc(r.target)}` : ""}</td>
              <td class="td-actions">
                <button type="button" class="btn btn-outline btn-sm" data-sm-toggle-rule="${esc(r.id)}">${r.enabled ? "Durdur" : "Aktif Et"}</button>
                <button type="button" class="btn btn-danger btn-sm" data-sm-del-rule="${esc(r.id)}">Sil</button>
              </td>
            </tr>`).join("") || `<tr><td colspan="4" class="empty">Henüz kural tanımlanmadı.</td></tr>`}
          </tbody>
        </table></div>
      </div>
    </div>
  `;
}

function renderAutoReplyPane(s, autoState) {
  const repliedCount = Object.keys(autoState?.replied || {}).length;
  return `
    <div class="grid-eq">
      <form id="smAutoReplyForm" class="card card-pad" style="display:grid;gap:12px;">
        <h3 style="font-size:16px;color:var(--petrol);">Otomatik Yanıtlayıcı (Ofis Dışı)</h3>
        <label style="display:flex;align-items:center;gap:10px;font-size:14px;font-weight:600;"><input type="checkbox" name="autoReplyEnabled" ${s.autoReplyEnabled ? "checked" : ""} style="width:18px;height:18px;accent-color:var(--petrol);">Otomatik yanıtlayıcı aktif</label>
        <div class="form-grid">
          <div class="field"><label>Başlangıç Tarihi</label><input class="input" type="date" name="autoReplyStart" value="${esc(s.autoReplyStart || "")}"></div>
          <div class="field"><label>Bitiş Tarihi</label><input class="input" type="date" name="autoReplyEnd" value="${esc(s.autoReplyEnd || "")}"></div>
        </div>
        <div class="field"><label>Yanıt Konusu</label><input class="input" name="autoReplySubject" value="${esc(s.autoReplySubject)}"></div>
        <div class="field"><label>Yanıt Metni</label><textarea class="textarea" name="autoReplyBody" rows="6">${esc(s.autoReplyBody)}</textarea></div>
        <div><button class="ol-btn-primary" type="submit">Kaydet</button></div>
      </form>
      <div class="card card-pad" style="display:grid;gap:10px;align-content:start;">
        <h3 style="font-size:15.5px;color:var(--petrol);">Döngü Koruması</h3>
        <p style="font-size:13px;color:var(--muted);line-height:1.6;"><code>noreply</code>, <code>mailer-daemon</code>, toplu bültenler ve kendi adresinizden gelen iletilere otomatik yanıt gönderilmez. Her gönderene belirlenen aralıkta yalnızca <strong>1 kez</strong> yanıt verilir.</p>
        <div class="meta-box"><span>Otomatik yanıt verilen kişi</span><strong class="mono">${repliedCount}</strong></div>
      </div>
    </div>
  `;
}

function renderServerPane(meta, folders) {
  const quota = meta.quota;
  return `
    <div class="grid-eq">
      <div class="card card-pad" style="display:grid;gap:12px;">
        <h3 style="font-size:16px;color:var(--petrol);">Sunucu, Zamanlayıcı ve Kota</h3>
        <div class="access-kv">
          <div class="meta-box"><span>Hesap</span><strong class="mono">info@yigitsozlupatent.com</strong></div>
          <div class="meta-box"><span>Sunucu</span><strong class="mono">mail.kurumsaleposta.com</strong></div>
          <div class="meta-box"><span>Gelen (IMAP SSL)</span><strong class="mono">Port 993</strong></div>
          <div class="meta-box"><span>Giden (SMTP SSL)</span><strong class="mono">Port 465</strong></div>
          <div class="meta-box"><span>Otomatik İndirme</span><strong>Her 2 saatte bir</strong></div>
          <div class="meta-box"><span>Klasör Sayısı</span><strong class="mono">${folders.length}</strong></div>
          <div class="meta-box"><span>Son Tetikleyici</span><strong>${esc(meta.lastTrigger || "—")}</strong></div>
          <div class="meta-box"><span>Kota</span><strong class="mono">${quota && quota.limit ? `${fmtQuotaBytes(quota.used)} / ${fmtQuotaBytes(quota.limit)}` : "—"}</strong></div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" class="ol-btn-primary" id="smTestConnBtn">Bağlantıyı Test Et</button>
          <button type="button" class="btn btn-dark btn-sm" id="smForceSyncBtn">Şimdi Eşitle</button>
          <a class="btn btn-outline btn-sm" href="https://mail.kurumsaleposta.com" target="_blank" rel="noopener noreferrer">Natro Webmail ↗</a>
        </div>
      </div>
      <div class="card card-pad" style="display:grid;gap:10px;align-content:start;">
        <h3 style="font-size:15.5px;color:var(--petrol);">Güvenlik ve Kısayollar</h3>
        <p style="font-size:13px;color:var(--muted);line-height:1.6;">Şifre kodlarda veya GitHub’da tutulmaz; yalnızca <strong>Google Cloud Secret Manager</strong> (<code>SAFIRMAIL_PASS</code>) içinde saklanır. HTML iletiler izole <code>&lt;iframe sandbox=""&gt;</code> içinde çalışır.</p>
        <div class="ol-shortcuts-inline">
          <span><kbd>J</kbd>/<kbd>K</kbd> Gezin</span>
          <span><kbd>R</kbd> Yanıtla</span>
          <span><kbd>F</kbd> İlet</span>
          <span><kbd>N</kbd> Yeni</span>
          <span><kbd>U</kbd> Okundu</span>
          <span><kbd>S</kbd> Bayrak</span>
          <span><kbd>/</kbd> Ara</span>
          <span><kbd>Del</kbd> Çöpe</span>
        </div>
      </div>
    </div>
  `;
}

function openShortcutsModal(ctx) {
  ctx.openModal("Klavye Kısayolları (Outlook)", `
    <div class="ol-kb-grid">
      <div><kbd>J</kbd> / <kbd>↓</kbd><span>Sonraki ileti</span></div>
      <div><kbd>K</kbd> / <kbd>↑</kbd><span>Önceki ileti</span></div>
      <div><kbd>N</kbd><span>Yeni e-posta yaz</span></div>
      <div><kbd>R</kbd><span>Yanıtla</span></div>
      <div><kbd>Shift</kbd> + <kbd>R</kbd><span>Tümünü yanıtla</span></div>
      <div><kbd>F</kbd><span>İlet</span></div>
      <div><kbd>U</kbd><span>Okundu / Okunmadı</span></div>
      <div><kbd>S</kbd><span>Bayrakla / Kaldır</span></div>
      <div><kbd>Delete</kbd><span>Çöp Kutusu'na taşı</span></div>
      <div><kbd>/</kbd><span>Arama kutusuna odaklan</span></div>
      <div><kbd>Ctrl</kbd> + <kbd>Enter</kbd><span>Açık mesajı gönder</span></div>
      <div><kbd>?</kbd><span>Bu pencereyi aç</span></div>
    </div>
  `);
}

function openComposeModal(ctx, preset = {}) {
  const settings = mergeMailSettings(ctx.state.mailSettings);
  const templates = ctx.state.templates || [];
  const contacts = ctx.state.mailContacts || [];
  let pendingFiles = [];
  let isExpanded = false;
  const initHtml = preset.html !== undefined
    ? preset.html
    : (settings.signatureEnabled ? `<br><br>${settings.signatureHtml}` : "");

  ctx.openModal(preset.title || "Yeni E-posta", `
    <form id="smComposeForm" class="sm-compose-form">
      <div class="ol-compose-hdr">
        <div class="ol-cf-row"><label>Kime</label><input class="input mono" name="to" list="smContactsDatalist" value="${esc(preset.to || "")}" placeholder="ornek@alanadi.com" required></div>
        <div class="ol-cf-row"><label>CC</label><input class="input mono" name="cc" list="smContactsDatalist" value="${esc(preset.cc || "")}" placeholder="İsteğe bağlı kopya"></div>
        <div class="ol-cf-row"><label>BCC</label><input class="input mono" name="bcc" list="smContactsDatalist" value="${esc(preset.bcc || "")}" placeholder="Gizli kopya"></div>
        <div class="ol-cf-row"><label>Konu</label><input class="input" name="subject" value="${esc(preset.subject || "")}" placeholder="Konu başlığı" required></div>
        <datalist id="smContactsDatalist">${contacts.map((c) => `<option value="${esc(c.email)}">${esc(c.name || "")}</option>`).join("")}</datalist>
      </div>

      <div class="sm-compose-bar">
        <button type="button" class="btn btn-outline btn-sm" data-cmd="bold" title="Kalın"><strong>B</strong></button>
        <button type="button" class="btn btn-outline btn-sm" data-cmd="italic" title="İtalik"><em>I</em></button>
        <button type="button" class="btn btn-outline btn-sm" data-cmd="underline" title="Altı çizili"><u>U</u></button>
        <button type="button" class="btn btn-outline btn-sm" data-cmd="strikeThrough" title="Üstü çizili"><s>S</s></button>
        <button type="button" class="btn btn-outline btn-sm" data-cmd="justifyLeft" title="Sola hizala">≡</button>
        <button type="button" class="btn btn-outline btn-sm" data-cmd="justifyCenter" title="Ortala">≣</button>
        <button type="button" class="btn btn-outline btn-sm" data-cmd="insertUnorderedList" title="Madde listesi">• Liste</button>
        <button type="button" class="btn btn-outline btn-sm" data-cmd="insertOrderedList" title="Numaralı liste">1. Liste</button>
        <button type="button" class="btn btn-outline btn-sm" id="smInsertLinkBtn" title="Bağlantı ekle">🔗</button>
        <button type="button" class="btn btn-outline btn-sm" data-cmd="removeFormat" title="Biçimlendirmeyi temizle">Tx</button>
        <button type="button" class="btn btn-outline btn-sm" id="smInsertSigBtn">İmza</button>
        ${templates.length ? `<select class="select" style="width:auto;min-height:30px;font-size:12px;" id="smTemplatePick"><option value="">Şablon…</option>${templates.map((t, i) => `<option value="${i}">${esc(t.name)}</option>`).join("")}</select>` : ""}
        <button type="button" class="btn btn-outline btn-sm" style="margin-left:auto;" id="smExpandComposeBtn" title="Genişlet">⛶</button>
      </div>

      <div id="smEditor" class="sm-editor" contenteditable="true">${initHtml}</div>

      <div id="smDropZone" class="ol-dropzone">
        <label class="btn btn-outline btn-sm" style="cursor:pointer;">📎 Dosya Ekle<input type="file" id="smFileInput" multiple hidden></label>
        <span style="font-size:12px;color:var(--muted);">veya dosyaları buraya sürükleyip bırakın (en fazla 10 MB)</span>
        <div id="smFileList" class="sm-file-list"></div>
      </div>

      <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center;">
        <div style="display:flex;gap:8px;align-items:center;">
          <button type="submit" class="ol-btn-primary" id="smSendSubmitBtn">Gönder</button>
          <button type="button" class="btn btn-outline btn-sm" id="smSaveDraftBtn">Taslak Kaydet</button>
          <span class="hide-sm" style="font-size:11.5px;color:var(--muted);"><kbd>Ctrl</kbd>+<kbd>Enter</kbd></span>
        </div>
        <button type="button" class="btn btn-outline btn-sm" data-close-compose>İptal</button>
      </div>
    </form>
  `, (box) => {
    const editor = box.querySelector("#smEditor");
    const fileListEl = box.querySelector("#smFileList");
    const form = box.querySelector("#smComposeForm");
    const dropZone = box.querySelector("#smDropZone");
    box.classList.add("ol-modal-wide");

    box.querySelector("[data-close-compose]").onclick = () => { box.classList.remove("ol-modal-wide", "ol-modal-full"); ctx.closeModal(); };
    box.querySelector("#smExpandComposeBtn").addEventListener("click", () => {
      isExpanded = !isExpanded;
      box.classList.toggle("ol-modal-full", isExpanded);
    });
    box.querySelectorAll("[data-cmd]").forEach((b) => b.addEventListener("click", () => {
      editor.focus();
      document.execCommand(b.dataset.cmd, false, null);
    }));
    box.querySelector("#smInsertLinkBtn")?.addEventListener("click", () => {
      const url = window.prompt("Bağlantı URL'si (https://...):");
      if (url && /^https?:\/\//i.test(url)) {
        editor.focus();
        document.execCommand("createLink", false, url);
      }
    });
    box.querySelector("#smInsertSigBtn")?.addEventListener("click", () => {
      editor.insertAdjacentHTML("beforeend", `<br><br>${settings.signatureHtml}`);
    });
    box.querySelector("#smTemplatePick")?.addEventListener("change", (e) => {
      const t = templates[Number(e.target.value)];
      if (!t) return;
      if (!form.subject.value) form.subject.value = t.subject || "";
      editor.innerHTML = `<p>${esc(t.body || "").replace(/\n/g, "<br>")}</p>${settings.signatureEnabled ? `<br>${settings.signatureHtml}` : ""}`;
    });

    const addFiles = (files) => {
      const total = [...pendingFiles, ...files].reduce((s, f) => s + f.size, 0);
      if (total > 10 * 1024 * 1024) { ctx.toast("Toplam ek boyutu 10 MB limitini aşamaz.", true); return; }
      pendingFiles.push(...files);
      fileListEl.innerHTML = pendingFiles.map((f, i) => `<span class="sm-att-chip">${esc(f.name)} (${fmtBytes(f.size)}) <button type="button" data-rm-file="${i}" style="border:0;background:transparent;cursor:pointer;font-weight:700;">×</button></span>`).join("");
      fileListEl.querySelectorAll("[data-rm-file]").forEach((btn) => btn.addEventListener("click", () => {
        pendingFiles.splice(Number(btn.dataset.rmFile), 1); addFiles([]);
      }));
    };
    box.querySelector("#smFileInput").addEventListener("change", (e) => addFiles([...(e.target.files || [])]));
    dropZone.addEventListener("dragover", (e) => { e.preventDefault(); dropZone.classList.add("drag"); });
    dropZone.addEventListener("dragleave", () => dropZone.classList.remove("drag"));
    dropZone.addEventListener("drop", (e) => { e.preventDefault(); dropZone.classList.remove("drag"); addFiles([...(e.dataTransfer?.files || [])]); });

    box.querySelector("#smSaveDraftBtn").addEventListener("click", async () => {
      const id = preset.draftId || `draft-${Date.now()}`;
      await ctx.saveDoc("mailDrafts", id, {
        to: form.to.value.trim(), cc: form.cc.value.trim(), bcc: form.bcc.value.trim(),
        subject: form.subject.value.trim(), html: editor.innerHTML, text: editor.innerText || "",
        inReplyTo: preset.inReplyTo || "", references: preset.references || [],
        updatedAt: new Date().toISOString()
      });
      box.classList.remove("ol-modal-wide", "ol-modal-full");
      ctx.toast("Taslak kaydedildi.");
      ctx.closeModal();
    });

    form.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); form.requestSubmit(); }
    });

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const btn = box.querySelector("#smSendSubmitBtn");
      btn.disabled = true; btn.textContent = "Gönderiliyor…";
      try {
        const attachments = await Promise.all(pendingFiles.map((f) => new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve({ filename: f.name, contentType: f.type || "application/octet-stream", contentBase64: String(reader.result || "").split(",")[1] || "" });
          reader.onerror = reject;
          reader.readAsDataURL(f);
        })));
        await ctx.callFn("mailSend", {
          to: form.to.value.trim(), cc: form.cc.value.trim(), bcc: form.bcc.value.trim(),
          subject: form.subject.value.trim(), html: editor.innerHTML, text: editor.innerText || "",
          inReplyTo: preset.inReplyTo || "", references: preset.references || [],
          sourceFolder: preset.sourceFolder || "", sourceUid: preset.sourceUid || 0,
          sourceDocId: preset.sourceDocId || "", draftId: preset.draftId || "",
          attachments
        });
        box.classList.remove("ol-modal-wide", "ol-modal-full");
        ctx.closeModal();
        ctx.toast("E-posta gönderildi ve Gönderilmiş klasörüne kaydedildi.");
      } catch (err) {
        ctx.toast(`Gönderim hatası: ${err?.message || "SMTP hatası"}`, true);
        btn.disabled = false; btn.textContent = "Gönder";
      }
    });
  });
}

function makeQuoteHtml(m) {
  return `<br><br><blockquote style="border-left:3px solid #cbd5e1;padding-left:12px;color:#475569;margin:10px 0;"><strong>${esc(m.from?.name || m.from?.address)}</strong> (${esc(fmtFullDate(m.dateMs || m.date))}):<br>${m.html || esc(m.text || "").replace(/\n/g, "<br>")}</blockquote>`;
}

function snoozeTimestamp(kind) {
  const now = new Date();
  if (kind === "2h") return Date.now() + 2 * 3600000;
  if (kind === "tomorrow") {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 9, 0, 0);
    return d.getTime();
  }
  if (kind === "monday") {
    const day = now.getDay();
    const diff = (8 - day) % 7 || 7;
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diff, 9, 0, 0);
    return d.getTime();
  }
  return 0;
}

function ensureKeyboardHandler() {
  if (smKbBound) return;
  smKbBound = true;
  document.addEventListener("keydown", (e) => {
    const ctx = smLastCtx;
    if (!ctx || window.location.hash !== "#safirmail" || smTab !== "mail") return;
    const tag = document.activeElement?.tagName;
    const inEditable = ["INPUT", "TEXTAREA", "SELECT"].includes(tag) || document.activeElement?.isContentEditable;
    const modalOpen = !document.getElementById("modalRoot")?.hidden;
    if (inEditable || modalOpen) return;

    const list = getFilteredMessages(ctx);
    const active = list.find((m) => m.id === smSelectedId) || null;
    const key = e.key.toLowerCase();

    if (key === "/") {
      e.preventDefault();
      document.getElementById("smSearchInput")?.focus();
    } else if (key === "?") {
      e.preventDefault();
      openShortcutsModal(ctx);
    } else if (key === "n") {
      e.preventDefault();
      if (ctx.mode === "cloud") openComposeModal(ctx);
    } else if (key === "j" || e.key === "ArrowDown") {
      e.preventDefault();
      if (!list.length) return;
      const idx = list.findIndex((m) => m.id === smSelectedId);
      const next = list[Math.min(list.length - 1, idx + 1)];
      if (next) { smSelectedId = next.id; ctx.render(); }
    } else if (key === "k" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!list.length) return;
      const idx = list.findIndex((m) => m.id === smSelectedId);
      const prev = list[Math.max(0, idx - 1)];
      if (prev) { smSelectedId = prev.id; ctx.render(); }
    } else if (key === "r" && active) {
      e.preventDefault();
      const s = mergeMailSettings(ctx.state.mailSettings);
      if (e.shiftKey) {
        openComposeModal(ctx, {
          title: "Tümünü Yanıtla",
          to: active.from?.address || "",
          cc: [...(active.to || []), ...(active.cc || [])].map((x) => x.address).filter((a) => a && a !== "info@yigitsozlupatent.com" && a !== active.from?.address).join(", "),
          subject: /^re:/i.test(active.subject) ? active.subject : `Re: ${active.subject || ""}`,
          html: `<br><br>${s.signatureEnabled ? s.signatureHtml : ""}${makeQuoteHtml(active)}`,
          inReplyTo: active.messageId || "", references: [...(active.references || []), active.messageId].filter(Boolean),
          sourceFolder: active.folder, sourceUid: active.uid, sourceDocId: active.id
        });
      } else {
        openComposeModal(ctx, {
          title: "Yanıtla",
          to: active.replyTo?.address || active.from?.address || "",
          subject: /^re:/i.test(active.subject) ? active.subject : `Re: ${active.subject || ""}`,
          html: `<br><br>${s.signatureEnabled ? s.signatureHtml : ""}${makeQuoteHtml(active)}`,
          inReplyTo: active.messageId || "", references: [...(active.references || []), active.messageId].filter(Boolean),
          sourceFolder: active.folder, sourceUid: active.uid, sourceDocId: active.id
        });
      }
    } else if (key === "f" && active) {
      e.preventDefault();
      const s = mergeMailSettings(ctx.state.mailSettings);
      openComposeModal(ctx, {
        title: "İlet",
        subject: /^fwd:/i.test(active.subject) ? active.subject : `Fwd: ${active.subject || ""}`,
        html: `<br><br>${s.signatureEnabled ? s.signatureHtml : ""}${makeQuoteHtml(active)}`
      });
    } else if (key === "u" && active && ctx.mode === "cloud") {
      e.preventDefault();
      active.seen = !active.seen;
      ctx.callFn("mailUpdateFlags", { items: [{ id: active.id, folder: active.folder, uid: active.uid }], seen: active.seen }).catch(() => {});
      ctx.render();
    } else if (key === "s" && active && ctx.mode === "cloud") {
      e.preventDefault();
      active.flagged = !active.flagged;
      ctx.callFn("mailUpdateFlags", { items: [{ id: active.id, folder: active.folder, uid: active.uid }], flagged: active.flagged }).catch(() => {});
      ctx.render();
    } else if (e.key === "Delete" && active && ctx.mode === "cloud") {
      e.preventDefault();
      const trash = findFolderPath(ctx.state, "\\Trash", "Trash");
      if (active.folder === trash) {
        if (!window.confirm("Bu ileti kalıcı silinsin mi?")) return;
        ctx.callFn("mailDeleteMessages", { items: [{ id: active.id, folder: active.folder, uid: active.uid }] }).catch(() => {});
      } else {
        ctx.callFn("mailMoveMessages", { items: [{ id: active.id, folder: active.folder, uid: active.uid }], targetFolder: trash }).catch(() => {});
      }
      smSelectedId = null;
    }
  });
}

export function bindSafirMailEvents(root, ctx) {
  smLastCtx = ctx;
  ensureKeyboardHandler();
  const { state, mode, callFn, toast, render } = ctx;
  const on = (id, fn) => { const el = root.querySelector("#" + id); if (el) el.addEventListener("click", fn); };
  const trashPath = findFolderPath(state, "\\Trash", "Trash");
  const spamPath = findFolderPath(state, "\\Junk", "Spam");
  const allMsgs = state.mailMessages || [];
  const active = allMsgs.find((m) => m.id === smSelectedId) || null;
  const settings = mergeMailSettings(state.mailSettings);
  const targetItems = () => smChecked.size > 0
    ? allMsgs.filter((m) => smChecked.has(m.id)).map((m) => ({ id: m.id, folder: m.folder, uid: m.uid }))
    : (active ? [{ id: active.id, folder: active.folder, uid: active.uid }] : []);

  // Rail / tabs / search
  root.querySelectorAll("[data-sm-tab]").forEach((b) => b.addEventListener("click", () => { smTab = b.dataset.smTab; render(); }));
  root.querySelectorAll("[data-sm-folder]").forEach((b) => b.addEventListener("click", () => { smFolder = b.dataset.smFolder; smChecked.clear(); smSelectedId = null; render(); }));
  root.querySelectorAll("[data-sm-focus]").forEach((b) => b.addEventListener("click", () => { smFocusMode = b.dataset.smFocus; render(); }));
  root.querySelectorAll("[data-sm-filter]").forEach((b) => b.addEventListener("click", () => { smFilter = smFilter === b.dataset.smFilter ? "all" : b.dataset.smFilter; render(); }));
  root.querySelectorAll("[data-sm-cat-filter]").forEach((b) => b.addEventListener("click", () => { smCategoryFilter = smCategoryFilter === b.dataset.smCatFilter ? "" : b.dataset.smCatFilter; render(); }));

  on("smToggleRailBtn", () => { smFolderRailOpen = !smFolderRailOpen; render(); });
  on("smShortcutsBtn", () => openShortcutsModal(ctx));
  on("smThreadToggleBtn", () => { smThreadMode = !smThreadMode; render(); });
  root.querySelector("#smLayoutSel")?.addEventListener("change", (e) => { smLayout = e.target.value; render(); });

  const sInp = root.querySelector("#smSearchInput");
  if (sInp) sInp.addEventListener("input", () => { smSearch = sInp.value; render(); });
  on("smSearchClearBtn", () => { smSearch = ""; render(); });
  const cInp = root.querySelector("#smContactSearch");
  if (cInp) cInp.addEventListener("input", () => { smContactSearch = cInp.value; render(); });

  // Compose / sync
  on("smComposeBtn", () => openComposeModal(ctx));
  on("smEmptyComposeBtn", () => openComposeModal(ctx));
  on("smRefreshBtn", () => runMailSync(ctx, true, false));
  on("smEmptySyncBtn", () => runMailSync(ctx, true, false));
  on("smForceSyncBtn", () => runMailSync(ctx, true, false));

  // Ribbon actions
  on("smRibDeleteBtn", async () => {
    const items = targetItems(); if (!items.length) return;
    const allTrash = items.every((it) => it.folder === trashPath);
    if (allTrash) {
      if (!window.confirm(`${items.length} ileti kalıcı silinsin mi?`)) return;
      await callFn("mailDeleteMessages", { items }).catch((e) => toast(e?.message, true));
      toast("Kalıcı olarak silindi.");
    } else {
      await callFn("mailMoveMessages", { items, targetFolder: trashPath }).catch((e) => toast(e?.message, true));
      toast("Çöp Kutusu'na taşındı.");
    }
    smChecked.clear(); smSelectedId = null;
  });
  on("smFootDelBtn", () => root.querySelector("#smRibDeleteBtn")?.click());
  on("smRibArchiveBtn", async () => {
    const items = targetItems(); if (!items.length) return;
    await callFn("mailMoveMessages", { items, targetFolder: "Archive" }).catch((e) => toast(e?.message, true));
    smChecked.clear(); smSelectedId = null; toast("Arşivlendi.");
  });
  on("smRibSpamBtn", async () => {
    const items = targetItems(); if (!items.length) return;
    await callFn("mailMoveMessages", { items, targetFolder: spamPath }).catch((e) => toast(e?.message, true));
    smChecked.clear(); smSelectedId = null; toast("Spam klasörüne taşındı.");
  });
  on("smRibReadBtn", async () => {
    const items = targetItems(); if (!items.length) return;
    const nextSeen = smChecked.size > 0 ? true : !active?.seen;
    await callFn("mailUpdateFlags", { items, seen: nextSeen }).catch(() => {});
    if (active && smChecked.size === 0) active.seen = nextSeen;
    smChecked.clear(); render(); toast(nextSeen ? "Okundu işaretlendi." : "Okunmadı işaretlendi.");
  });
  on("smRibPinBtn", async () => {
    if (!active) return;
    const next = !active.pinned; active.pinned = next;
    await ctx.saveDoc("mailMessages", active.id, { pinned: next }, true);
    render(); toast(next ? "Üste sabitlendi." : "Sabitleme kaldırıldı.");
  });
  on("smRibFlagBtn", async () => {
    if (!active) return;
    active.flagged = !active.flagged;
    await callFn("mailUpdateFlags", { items: [{ id: active.id, folder: active.folder, uid: active.uid }], flagged: active.flagged }).catch(() => {});
    render();
  });
  root.querySelector("#smRibCatSel")?.addEventListener("change", async (e) => {
    const cid = e.target.value; e.target.value = "";
    if (!active || !cid) return;
    const cur = new Set(active.categories || []);
    cur.has(cid) ? cur.delete(cid) : cur.add(cid);
    active.categories = [...cur];
    await ctx.saveDoc("mailMessages", active.id, { categories: active.categories }, true);
    render();
  });
  root.querySelectorAll("[data-sm-rm-cat]").forEach((b) => b.addEventListener("click", async () => {
    if (!active) return;
    active.categories = (active.categories || []).filter((x) => x !== b.dataset.smRmCat);
    await ctx.saveDoc("mailMessages", active.id, { categories: active.categories }, true);
    render();
  }));
  root.querySelector("#smRibSnoozeSel")?.addEventListener("change", async (e) => {
    const kind = e.target.value; e.target.value = "";
    if (!active || !kind) return;
    const until = snoozeTimestamp(kind);
    active.snoozedUntil = until;
    await ctx.saveDoc("mailMessages", active.id, { snoozedUntil: until }, true);
    toast(until ? `Ertelendi: ${fmtFullDate(until)}` : "Erteleme kaldırıldı.");
    if (until) smSelectedId = null;
    render();
  });
  root.querySelector("#smRibMoveSel")?.addEventListener("change", async (e) => {
    const target = e.target.value; e.target.value = "";
    const items = targetItems(); if (!items.length || !target) return;
    await callFn("mailMoveMessages", { items, targetFolder: target }).catch((err) => toast(err?.message, true));
    smChecked.clear(); smSelectedId = null; toast(`Taşındı: ${target}`);
  });

  // Row selection & hover quick actions
  root.querySelectorAll("[data-sm-check]").forEach((cb) => cb.addEventListener("change", (e) => {
    e.stopPropagation();
    cb.checked ? smChecked.add(cb.dataset.smCheck) : smChecked.delete(cb.dataset.smCheck);
    render();
  }));
  root.querySelectorAll("[data-sm-pick]").forEach((b) => b.addEventListener("click", () => {
    smSelectedId = b.dataset.smPick;
    smShowHeaders = false;
    const item = allMsgs.find((m) => m.id === smSelectedId);
    if (item && !item.seen && mode === "cloud") {
      item.seen = true;
      callFn("mailUpdateFlags", { items: [{ id: item.id, folder: item.folder, uid: item.uid }], seen: true }).catch(() => {});
    }
    render();
  }));
  root.querySelectorAll("[data-sm-star]").forEach((b) => b.addEventListener("click", (e) => {
    e.stopPropagation();
    const item = allMsgs.find((m) => m.id === b.dataset.smStar); if (!item) return;
    item.flagged = !item.flagged;
    if (mode === "cloud") callFn("mailUpdateFlags", { items: [{ id: item.id, folder: item.folder, uid: item.uid }], flagged: item.flagged }).catch(() => {});
    render();
  }));
  root.querySelectorAll("[data-sm-quick-read]").forEach((b) => b.addEventListener("click", (e) => {
    e.stopPropagation();
    const item = allMsgs.find((m) => m.id === b.dataset.smQuickRead); if (!item) return;
    item.seen = !item.seen;
    if (mode === "cloud") callFn("mailUpdateFlags", { items: [{ id: item.id, folder: item.folder, uid: item.uid }], seen: item.seen }).catch(() => {});
    render();
  }));
  root.querySelectorAll("[data-sm-quick-pin]").forEach((b) => b.addEventListener("click", async (e) => {
    e.stopPropagation();
    const item = allMsgs.find((m) => m.id === b.dataset.smQuickPin); if (!item) return;
    item.pinned = !item.pinned;
    await ctx.saveDoc("mailMessages", item.id, { pinned: item.pinned }, true);
    render();
  }));
  root.querySelectorAll("[data-sm-quick-del]").forEach((b) => b.addEventListener("click", async (e) => {
    e.stopPropagation();
    const item = allMsgs.find((m) => m.id === b.dataset.smQuickDel); if (!item) return;
    await callFn("mailMoveMessages", { items: [{ id: item.id, folder: item.folder, uid: item.uid }], targetFolder: trashPath }).catch((err) => toast(err?.message, true));
    if (smSelectedId === item.id) smSelectedId = null;
    toast("Çöp Kutusu'na taşındı.");
  }));

  // Thread expand / headers / view mode / print / eml
  root.querySelectorAll("[data-sm-expand-msg]").forEach((b) => b.addEventListener("click", () => {
    const id = b.dataset.smExpandMsg;
    smExpandedThreadIds.has(id) ? smExpandedThreadIds.delete(id) : smExpandedThreadIds.add(id);
    render();
  }));
  on("smToggleHeadersBtn", () => { smShowHeaders = !smShowHeaders; render(); });
  on("smModeToggleBtn", () => { smViewMode = smViewMode === "html" ? "text" : "html"; render(); });
  on("smEmlBtn", () => active && buildEmlDownload(active));
  on("smPrintMsgBtn", () => {
    if (!active) return;
    const w = window.open("", "_blank", "width=820,height=700");
    if (!w) return;
    w.document.write(buildIframeDoc(`<h2>${esc(active.subject)}</h2><p><strong>Kimden:</strong> ${esc(active.from?.name || "")} &lt;${esc(active.from?.address || "")}&gt;<br><strong>Tarih:</strong> ${esc(fmtFullDate(active.dateMs || active.date))}</p><hr>${active.html || `<pre>${esc(active.text)}</pre>`}`, active.text));
    w.document.close(); w.focus(); w.print();
  });

  // Reply / Reply All / Forward / Quick Replies
  root.querySelectorAll("[data-sm-reply-id]").forEach((b) => b.addEventListener("click", () => {
    const m = allMsgs.find((x) => x.id === b.dataset.smReplyId); if (!m) return;
    openComposeModal(ctx, {
      title: "Yanıtla",
      to: m.replyTo?.address || m.from?.address || "",
      subject: /^re:/i.test(m.subject) ? m.subject : `Re: ${m.subject || ""}`,
      html: `<br><br>${settings.signatureEnabled ? settings.signatureHtml : ""}${makeQuoteHtml(m)}`,
      inReplyTo: m.messageId || "", references: [...(m.references || []), m.messageId].filter(Boolean),
      sourceFolder: m.folder, sourceUid: m.uid, sourceDocId: m.id
    });
  }));
  root.querySelectorAll("[data-sm-replyall-id]").forEach((b) => b.addEventListener("click", () => {
    const m = allMsgs.find((x) => x.id === b.dataset.smReplyallId); if (!m) return;
    openComposeModal(ctx, {
      title: "Tümünü Yanıtla",
      to: m.from?.address || "",
      cc: [...(m.to || []), ...(m.cc || [])].map((x) => x.address).filter((a) => a && a !== "info@yigitsozlupatent.com" && a !== m.from?.address).join(", "),
      subject: /^re:/i.test(m.subject) ? m.subject : `Re: ${m.subject || ""}`,
      html: `<br><br>${settings.signatureEnabled ? settings.signatureHtml : ""}${makeQuoteHtml(m)}`,
      inReplyTo: m.messageId || "", references: [...(m.references || []), m.messageId].filter(Boolean),
      sourceFolder: m.folder, sourceUid: m.uid, sourceDocId: m.id
    });
  }));
  root.querySelectorAll("[data-sm-fwd-id]").forEach((b) => b.addEventListener("click", () => {
    const m = allMsgs.find((x) => x.id === b.dataset.smFwdId); if (!m) return;
    openComposeModal(ctx, {
      title: "İlet",
      subject: /^fwd:/i.test(m.subject) ? m.subject : `Fwd: ${m.subject || ""}`,
      html: `<br><br>${settings.signatureEnabled ? settings.signatureHtml : ""}${makeQuoteHtml(m)}`
    });
  }));
  root.querySelectorAll("[data-sm-qr]").forEach((b) => b.addEventListener("click", () => {
    if (!active) return;
    const qr = QUICK_REPLIES[Number(b.dataset.smQr)]; if (!qr) return;
    openComposeModal(ctx, {
      title: `Hızlı Yanıt — ${qr.label}`,
      to: active.replyTo?.address || active.from?.address || "",
      subject: /^re:/i.test(active.subject) ? active.subject : `Re: ${active.subject || ""}`,
      html: `<p>${esc(qr.text).replace(/\n/g, "<br>")}</p>${settings.signatureEnabled ? `<br>${settings.signatureHtml}` : ""}${makeQuoteHtml(active)}`,
      inReplyTo: active.messageId || "", references: [...(active.references || []), active.messageId].filter(Boolean),
      sourceFolder: active.folder, sourceUid: active.uid, sourceDocId: active.id
    });
  }));

  // CRM conversion & attachment download
  on("smToLeadBtn", async () => {
    if (!active) return;
    await ctx.saveDoc("submissions", `sub-mail-${Date.now()}`, {
      ref: `OY-${String(Date.now()).slice(-4)}`,
      fullName: active.from?.name || active.from?.address || "E-posta Talebi",
      contact: active.from?.address || "", city: "", topic: "marka",
      priority: "normal", status: "new", unread: true, source: "safirmail",
      tags: ["E-posta"], notes: [],
      message: `Konu: ${active.subject || ""}\n\n${(active.text || active.snippet || "").slice(0, 2600)}`,
      createdAt: new Date().toISOString().slice(0, 10)
    });
    toast("İleti CRM Gelen Kutusuna aktarıldı.");
  });
  root.querySelectorAll("[data-sm-att]").forEach((btn) => btn.addEventListener("click", async () => {
    toast("Ek indiriliyor…");
    try {
      const res = await callFn("mailGetAttachment", {
        folder: btn.dataset.smAttFolder, uid: Number(btn.dataset.smAttUid),
        index: Number(btn.dataset.smAtt), filename: btn.dataset.smAttName
      });
      const d = res?.data; if (!d?.contentBase64) throw new Error("Boş dosya");
      const bin = Uint8Array.from(atob(d.contentBase64), (c) => c.charCodeAt(0));
      const url = URL.createObjectURL(new Blob([bin], { type: d.contentType || "application/octet-stream" }));
      const a = document.createElement("a"); a.href = url; a.download = d.filename || "ek"; a.click();
      URL.revokeObjectURL(url); toast(`${d.filename} indirildi.`);
    } catch (err) { toast(`Ek indirilemedi: ${err?.message}`, true); }
  }));

  // Folder CRUD & empty
  on("smEmptyFolderBtn", async () => {
    if (!window.confirm(`“${smFolder}” klasöründeki tüm iletiler kalıcı silinsin mi?`)) return;
    await callFn("mailDeleteMessages", { emptyFolder: smFolder }).catch((e) => toast(e?.message, true));
    toast("Klasör temizlendi.");
  });
  on("smAddFolderBtn", async () => {
    const name = window.prompt("Yeni klasör adı (ör. Müvekkiller veya TÜRKPATENT):");
    if (!name || !name.trim()) return;
    try { await callFn("mailManageFolder", { action: "create", path: name.trim() }); toast(`Klasör oluşturuldu: ${name.trim()}`); }
    catch (err) { toast(`Hata: ${err?.message}`, true); }
  });
  root.querySelectorAll("[data-sm-ren-folder]").forEach((b) => b.addEventListener("click", async () => {
    const oldP = b.dataset.smRenFolder;
    const np = window.prompt(`“${oldP}” için yeni ad:`, oldP);
    if (!np || !np.trim() || np.trim() === oldP) return;
    try { await callFn("mailManageFolder", { action: "rename", path: oldP, newPath: np.trim() }); if (smFolder === oldP) smFolder = np.trim(); toast("Klasör yeniden adlandırıldı."); }
    catch (err) { toast(`Hata: ${err?.message}`, true); }
  }));
  root.querySelectorAll("[data-sm-del-folder]").forEach((b) => b.addEventListener("click", async () => {
    const p = b.dataset.smDelFolder;
    if (!window.confirm(`“${p}” klasörü ve içindekiler silinsin mi?`)) return;
    try { await callFn("mailManageFolder", { action: "delete", path: p }); if (smFolder === p) smFolder = "INBOX"; toast("Klasör silindi."); }
    catch (err) { toast(`Hata: ${err?.message}`, true); }
  }));

  // Drafts / Contacts / Signature / Rules / AutoReply / Server
  root.querySelectorAll("[data-sm-open-draft]").forEach((b) => b.addEventListener("click", () => {
    const d = (state.mailDrafts || []).find((x) => x.id === b.dataset.smOpenDraft);
    if (d) openComposeModal(ctx, { title: "Taslağı Düzenle", draftId: d.id, to: d.to, cc: d.cc, bcc: d.bcc, subject: d.subject, html: d.html, inReplyTo: d.inReplyTo, references: d.references });
  }));
  root.querySelectorAll("[data-sm-del-draft]").forEach((b) => b.addEventListener("click", async () => {
    await ctx.deleteDocByPath("mailDrafts", b.dataset.smDelDraft); toast("Taslak silindi.");
  }));
  on("smAddContactBtn", () => ctx.openModal("Yeni Kişi Ekle", `
    <form id="smContactForm" class="form-grid">
      <div class="field"><label>Ad Soyad *</label><input class="input" name="name" required></div>
      <div class="field"><label>E-posta *</label><input class="input mono" type="email" name="email" required></div>
      <div class="field"><label>Telefon</label><input class="input mono" name="phone"></div>
      <div class="field"><label>Şirket</label><input class="input" name="company"></div>
      <div class="field full"><label>Not</label><input class="input" name="notes"></div>
      <div class="full" style="display:flex;justify-content:flex-end;gap:8px;"><button type="submit" class="ol-btn-primary">Kaydet</button></div>
    </form>`, (box) => {
    box.querySelector("#smContactForm").addEventListener("submit", async (e) => {
      e.preventDefault(); const fd = new FormData(e.target);
      const email = String(fd.get("email")).trim().toLowerCase();
      await ctx.saveDoc("mailContacts", `c_${email.replace(/[^a-z0-9._-]+/g, "_")}`, {
        name: String(fd.get("name")).trim(), email,
        phone: String(fd.get("phone")).trim(), company: String(fd.get("company")).trim(),
        notes: String(fd.get("notes")).trim(), source: "manual", updatedAt: new Date().toISOString()
      });
      ctx.closeModal(); toast("Kişi kaydedildi.");
    });
  }));
  root.querySelectorAll("[data-sm-mail-to]").forEach((b) => b.addEventListener("click", () => openComposeModal(ctx, { to: b.dataset.smMailTo })));
  root.querySelectorAll("[data-sm-del-contact]").forEach((b) => b.addEventListener("click", async () => {
    await ctx.deleteDocByPath("mailContacts", b.dataset.smDelContact); toast("Kişi silindi.");
  }));
  root.querySelector("#smSigForm")?.addEventListener("submit", async (e) => {
    e.preventDefault(); const fd = new FormData(e.target);
    await ctx.saveDoc("mailSettings", "config", {
      senderName: String(fd.get("senderName")).trim(),
      replyTo: String(fd.get("replyTo")).trim(),
      signatureEnabled: Boolean(fd.get("signatureEnabled")),
      signatureHtml: String(fd.get("signatureHtml"))
    }, true);
    toast("İmza kaydedildi.");
  });
  on("smResetSigBtn", async () => {
    await ctx.saveDoc("mailSettings", "config", { signatureHtml: DEFAULT_MAIL_SETTINGS.signatureHtml }, true);
    toast("Varsayılan logo imzası yüklendi.");
  });
  root.querySelector("#smRuleForm")?.addEventListener("submit", async (e) => {
    e.preventDefault(); const fd = new FormData(e.target);
    await ctx.saveDoc("mailRules", `rule-${Date.now()}`, {
      name: String(fd.get("name")).trim(), field: String(fd.get("field")),
      operator: String(fd.get("operator")), value: String(fd.get("value")).trim(),
      action: String(fd.get("action")), target: String(fd.get("target") || "").trim(),
      enabled: true, createdAt: new Date().toISOString()
    });
    toast("Kural eklendi.");
  });
  root.querySelectorAll("[data-sm-toggle-rule]").forEach((b) => b.addEventListener("click", async () => {
    const r = (state.mailRules || []).find((x) => x.id === b.dataset.smToggleRule); if (!r) return;
    await ctx.saveDoc("mailRules", r.id, { enabled: !r.enabled }, true);
    toast(r.enabled ? "Kural durduruldu." : "Kural etkinleştirildi.");
  }));
  root.querySelectorAll("[data-sm-del-rule]").forEach((b) => b.addEventListener("click", async () => {
    await ctx.deleteDocByPath("mailRules", b.dataset.smDelRule); toast("Kural silindi.");
  }));
  root.querySelector("#smAutoReplyForm")?.addEventListener("submit", async (e) => {
    e.preventDefault(); const fd = new FormData(e.target);
    await ctx.saveDoc("mailSettings", "config", {
      autoReplyEnabled: Boolean(fd.get("autoReplyEnabled")),
      autoReplyStart: String(fd.get("autoReplyStart") || ""),
      autoReplyEnd: String(fd.get("autoReplyEnd") || ""),
      autoReplySubject: String(fd.get("autoReplySubject")).trim(),
      autoReplyBody: String(fd.get("autoReplyBody"))
    }, true);
    toast("Otomatik yanıtlayıcı kaydedildi.");
  });
  on("smTestConnBtn", async () => {
    toast("IMAP/SMTP bağlantısı test ediliyor…");
    try {
      const res = await callFn("mailTestConnection", {});
      const d = res?.data || {};
      toast(`Bağlantı başarılı! ${d.host} (${d.folderCount} klasör)`);
    } catch (err) { toast(`Test başarısız: ${err?.message}`, true); }
  });
}
