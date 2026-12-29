// SafirMail (Natro Kurumsal E-posta) full webmail module for Yiğitsözlü Dashboard

const DEFAULT_MAIL_SETTINGS = {
  senderName: "Yiğitsözlü Marka Patent",
  replyTo: "info@yigitsozlupatent.com",
  signatureEnabled: true,
  signatureHtml: `<table style="font-family:Arial,sans-serif;font-size:13px;color:#1a2b42;border-collapse:collapse;"><tr><td style="padding-right:14px;border-right:2px solid #c2410c;"><img src="https://markapatent-68356.web.app/images/logo-yigitsozlu.png" alt="Yiğitsözlü Marka Patent" width="148" style="display:block;"></td><td style="padding-left:14px;line-height:1.5;"><strong style="color:#1a4585;">Av. Oğuz Yiğitsözlü</strong><br><span style="color:#52647c;">Marka &amp; Patent Vekili · Arabulucu (Sicil 5110)</span><br>Tel: <a href="tel:+903223525545" style="color:#1a4585;text-decoration:none;">0322 352 55 45</a> · WhatsApp: <a href="https://wa.me/905326078176" style="color:#1a4585;text-decoration:none;">0532 607 81 76</a><br><a href="mailto:info@yigitsozlupatent.com" style="color:#c2410c;text-decoration:none;">info@yigitsozlupatent.com</a> · <a href="https://yigitsozlupatent.com" style="color:#1a4585;text-decoration:none;">yigitsozlupatent.com</a></td></tr></table>`,
  autoReplyEnabled: false,
  autoReplyStart: "",
  autoReplyEnd: "",
  autoReplySubject: "Mesajınız Bize Ulaştı — Yiğitsözlü Marka Patent",
  autoReplyBody: "Merhaba,\n\nOfis dışında olduğumuz için mesajınıza en kısa sürede dönüş yapılacaktır. Acil durumlarda 0322 352 55 45 numarasından ulaşabilirsiniz.\n\nSaygılarımızla,\nYiğitsözlü Marka Patent"
};

let smTab = "mail"; // mail | contacts | signature | rules | autoreply | server
let smFolder = "INBOX"; // actual IMAP path or "__STARRED__" or "__DRAFTS__"
let smSearch = "";
let smFilter = "all"; // all | unread | flagged | attachments
let smSelectedId = null;
let smChecked = new Set();
let smViewMode = "html"; // html | text
let smSyncing = false;
let smContactSearch = "";
let smAutoSyncDone = false;

function esc(v) {
  return String(v ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function fmtMailDate(val) {
  const ms = typeof val === "number" ? val : new Date(val || "").getTime();
  if (!Number.isFinite(ms) || !ms) return "—";
  const d = new Date(ms);
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  if (sameDay) return d.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
  return d.toLocaleString("tr-TR", { day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit" });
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

function folderOrder(f) {
  const sp = f.specialUse || "";
  if (sp === "\\Inbox") return 0;
  if (sp === "\\Sent") return 2;
  if (sp === "\\Drafts") return 3;
  if (sp === "\\Junk") return 4;
  if (sp === "\\Trash") return 5;
  return 10;
}

function sortedFolders(state) {
  const list = [...(state.mailFolders || [])];
  if (!list.length) {
    return [
      { key: "inbox", path: "INBOX", name: "Gelen Kutusu", specialUse: "\\Inbox", unseen: 0, messages: 0 },
      { key: "sent", path: "Sent", name: "Gönderilmiş", specialUse: "\\Sent", unseen: 0, messages: 0 },
      { key: "drafts", path: "Drafts", name: "Taslaklar", specialUse: "\\Drafts", unseen: 0, messages: 0 },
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

function isSystemFolder(path) {
  return ["inbox", "sent", "drafts", "spam", "trash"].includes(String(path || "").toLowerCase());
}

function buildIframeDoc(html, text) {
  const body = html && html.trim()
    ? html
    : `<pre style="white-space:pre-wrap;font-family:Inter,Arial,sans-serif;font-size:13.5px;line-height:1.6;margin:0;">${esc(text || "")}</pre>`;
  return `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><base target="_blank"><style>body{margin:0;padding:16px;font-family:Inter,Arial,sans-serif;font-size:13.5px;line-height:1.6;color:#142235;word-break:break-word;background:#fff;}img{max-width:100%;height:auto;}table{max-width:100%!important;}a{color:#1a4585;}blockquote{border-left:3px solid #cbd5e1;margin:8px 0;padding-left:12px;color:#475569;}</style></head><body>${body}</body></html>`;
}

export function getMailInboxUnreadCount(state) {
  const inboxPath = findFolderPath(state, "\\Inbox", "INBOX");
  const msgs = state.mailMessages || [];
  if (msgs.length) return msgs.filter((m) => m.folder === inboxPath && !m.seen).length;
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
      if (!silent && d.reason === "cooldown") ctx.toast("Gelen kutusu zaten güncel (son 90 sn içinde eşitlendi).");
      if (!silent && d.reason === "locked") ctx.toast("Başka bir eşitleme devam ediyor, lütfen bekleyin.");
    } else {
      const n = Number(d.newMessages || 0);
      if (n > 0) {
        if (ctx.soundEnabled()) ctx.playChime();
        ctx.toast(`SafirMail: ${n} yeni ileti indirildi.`);
        ctx.notifyDesktop("Yeni E-posta — SafirMail", `${n} yeni ileti indirildi.`);
      } else if (!silent) {
        ctx.toast("SafirMail eşitlendi — yeni ileti yok.");
      }
    }
  } catch (err) {
    if (!silent) ctx.toast(`SafirMail eşitleme hatası: ${err?.message || "bağlantı hatası"}`, true);
  } finally {
    smSyncing = false;
    ctx.renderIfMail();
  }
}

export function renderSafirMailView(ctx) {
  const { state, mode } = ctx;
  const meta = state.mailSyncState || {};
  const settings = mergeMailSettings(state.mailSettings);
  const folders = sortedFolders(state);
  const allMsgs = state.mailMessages || [];
  const drafts = state.mailDrafts || [];
  const contacts = state.mailContacts || [];
  const rules = state.mailRules || [];
  const inboxUnread = getMailInboxUnreadCount(state);

  const subTabs = [
    ["mail", `Posta${inboxUnread ? ` (${inboxUnread})` : ""}`],
    ["contacts", `Kişiler (${contacts.length})`],
    ["signature", "İmza"],
    ["rules", `Kurallar (${rules.length})`],
    ["autoreply", `Otomatik Yanıt${settings.autoReplyEnabled ? " ●" : ""}`],
    ["server", "Sunucu & Kota"]
  ];

  const syncLine = meta.lastSyncAt
    ? `Son eşitleme: ${fmtMailDate(meta.lastSyncAt)} · Otomatik: 2 saatte bir`
    : "Henüz ilk eşitleme yapılmadı · Otomatik: 2 saatte bir";

  let bodyHtml = "";
  if (smTab === "mail") bodyHtml = renderMailPane(ctx, folders, allMsgs, drafts, meta);
  else if (smTab === "contacts") bodyHtml = renderContactsPane(contacts);
  else if (smTab === "signature") bodyHtml = renderSignaturePane(settings);
  else if (smTab === "rules") bodyHtml = renderRulesPane(rules, folders);
  else if (smTab === "autoreply") bodyHtml = renderAutoReplyPane(settings, state.mailAutoReplyState || {});
  else bodyHtml = renderServerPane(meta, folders);

  return `
    ${mode !== "cloud" ? `<div class="sync-note"><strong>Yerel Önizleme:</strong> Canlı <code>info@yigitsozlupatent.com</code> SafirMail bağlantısı yalnızca Firebase yönetici oturumunda (<strong>Anlık Senkron</strong>) çalışır.</div>` : ""}
    <div class="page-head sm-head">
      <div>
        <h1>SafirMail — Kurumsal E-posta</h1>
        <p class="sm-sync-meta">${esc(syncLine)}${meta.lastError ? ` · <span style="color:var(--red);">Hata: ${esc(meta.lastError)}</span>` : ""}</p>
      </div>
      <div class="head-actions">
        <button type="button" class="btn btn-outline btn-sm" id="smRefreshBtn" ${smSyncing || mode !== "cloud" ? "disabled" : ""}>${smSyncing ? "Eşitleniyor…" : "Yenile (İndir)"}</button>
        <button type="button" class="btn btn-gold btn-sm" id="smComposeBtn" ${mode !== "cloud" ? "disabled" : ""}>+ Yeni E-posta</button>
      </div>
    </div>

    <div class="sm-tabs">
      ${subTabs.map(([k, lbl]) => `<button type="button" class="r-pill ${smTab === k ? "active" : ""}" data-sm-tab="${k}">${esc(lbl)}</button>`).join("")}
    </div>

    ${bodyHtml}
  `;
}

function renderMailPane(ctx, folders, allMsgs, drafts, meta) {
  const trashPath = findFolderPath(ctx.state, "\\Trash", "Trash");
  const spamPath = findFolderPath(ctx.state, "\\Junk", "Spam");
  const isDrafts = smFolder === "__DRAFTS__";
  const isStarred = smFolder === "__STARRED__";
  const q = smSearch.trim().toLocaleLowerCase("tr-TR");

  let list = [];
  if (isDrafts) {
    list = drafts.filter((d) => !q || `${d.to} ${d.subject} ${d.text}`.toLocaleLowerCase("tr-TR").includes(q));
  } else {
    list = allMsgs.filter((m) => {
      if (isStarred) { if (!m.flagged) return false; }
      else if (m.folder !== smFolder) return false;
      if (smFilter === "unread" && m.seen) return false;
      if (smFilter === "flagged" && !m.flagged) return false;
      if (smFilter === "attachments" && !m.hasAttachments) return false;
      if (q && !`${m.from?.name || ""} ${m.from?.address || ""} ${m.subject || ""} ${m.snippet || ""} ${m.text || ""}`.toLocaleLowerCase("tr-TR").includes(q)) return false;
      return true;
    }).sort((a, b) => Number(b.dateMs || 0) - Number(a.dateMs || 0));
  }

  if (!isDrafts && !list.some((m) => m.id === smSelectedId)) smSelectedId = list[0]?.id || null;
  const active = isDrafts ? null : list.find((m) => m.id === smSelectedId) || null;
  const activeFolderObj = folders.find((f) => f.path === smFolder);
  const quota = meta.quota;
  const quotaPct = quota && quota.limit > 0 ? Math.min(100, Math.round((quota.used / quota.limit) * 100)) : 0;
  const starredCount = allMsgs.filter((m) => m.flagged).length;

  return `
    <div class="sm-shell">
      <aside class="card sm-folders">
        <div class="sm-folder-list">
          ${folders.filter((f) => folderOrder(f) < 10).map((f) => {
            const cnt = allMsgs.filter((m) => m.folder === f.path && !m.seen).length || Number(f.unseen || 0);
            const activeCls = smFolder === f.path ? "active" : "";
            return `<button type="button" class="sm-fbtn ${activeCls}" data-sm-folder="${esc(f.path)}"><span>${esc(f.name)}</span>${cnt ? `<span class="sm-fcnt">${cnt}</span>` : ""}</button>`;
          }).join("")}
          <button type="button" class="sm-fbtn ${isStarred ? "active" : ""}" data-sm-folder="__STARRED__"><span>★ Yıldızlı</span>${starredCount ? `<span class="sm-fcnt muted">${starredCount}</span>` : ""}</button>
          <button type="button" class="sm-fbtn ${isDrafts ? "active" : ""}" data-sm-folder="__DRAFTS__"><span>Kayıtlı Taslaklar</span>${drafts.length ? `<span class="sm-fcnt muted">${drafts.length}</span>` : ""}</button>
          <div class="sm-folder-sep">Özel Klasörler <button type="button" class="sm-mini-add" id="smAddFolderBtn" title="Klasör oluştur">+</button></div>
          ${folders.filter((f) => folderOrder(f) >= 10).map((f) => {
            const cnt = allMsgs.filter((m) => m.folder === f.path && !m.seen).length;
            return `<div class="sm-custom-row">
              <button type="button" class="sm-fbtn ${smFolder === f.path ? "active" : ""}" data-sm-folder="${esc(f.path)}"><span>${esc(f.name)}</span>${cnt ? `<span class="sm-fcnt">${cnt}</span>` : ""}</button>
              <button type="button" class="sm-x-btn" data-sm-del-folder="${esc(f.path)}" title="Sil">×</button>
            </div>`;
          }).join("") || `<div class="sm-empty-small">Henüz özel klasör yok.</div>`}
        </div>
        ${quota && quota.limit > 0 ? `<div class="sm-quota"><div><span>Kota</span><span class="mono">${quotaPct}%</span></div><div class="bar-track"><div class="bar-fill ${quotaPct > 85 ? "gold" : ""}" style="width:${quotaPct}%"></div></div><small class="mono">${fmtQuotaBytes(quota.used)} / ${fmtQuotaBytes(quota.limit)}</small></div>` : `<div class="sm-quota"><small>Hesap: <strong class="mono">info@yigitsozlupatent.com</strong></small></div>`}
      </aside>

      <section class="card sm-list-col">
        <div class="sm-list-tools">
          <input class="input" id="smSearchInput" placeholder="Kimden, konu veya içerik ara…" value="${esc(smSearch)}">
          ${!isDrafts ? `<div class="sm-filter-row">
            ${[["all", "Tümü"], ["unread", "Okunmamış"], ["flagged", "Yıldızlı"], ["attachments", "Ekli"]].map(([k, lbl]) => `<button type="button" class="sm-fpill ${smFilter === k ? "active" : ""}" data-sm-filter="${k}">${lbl}</button>`).join("")}
            ${(smFolder === trashPath || smFolder === spamPath) && list.length ? `<button type="button" class="btn btn-danger btn-sm" style="margin-left:auto;min-height:26px;padding:2px 8px;font-size:11px;" id="smEmptyFolderBtn">Temizle</button>` : ""}
          </div>` : ""}
        </div>

        ${!isDrafts && smChecked.size > 0 ? `<div class="sm-bulk">
          <span><strong>${smChecked.size}</strong> seçili</span>
          <button type="button" class="btn btn-outline btn-sm" id="smBulkRead">Okundu</button>
          <button type="button" class="btn btn-outline btn-sm" id="smBulkUnread">Okunmadı</button>
          <select class="select sm-bulk-sel" id="smBulkMove"><option value="">Taşı…</option>${folders.map((f) => `<option value="${esc(f.path)}">${esc(f.name)}</option>`).join("")}</select>
          <button type="button" class="btn btn-danger btn-sm" id="smBulkDel">${smFolder === trashPath ? "Kalıcı Sil" : "Çöpe"}</button>
        </div>` : ""}

        <div class="sm-msg-list">
          ${isDrafts ? (list.map((d) => `
            <div class="sm-msg-item">
              <button type="button" class="sm-msg-btn" data-sm-open-draft="${esc(d.id)}">
                <div class="sm-msg-top"><strong>${esc(d.to || "(Alıcı yok)")}</strong><span class="mono">${fmtMailDate(d.updatedAt)}</span></div>
                <div class="sm-msg-subj">${esc(d.subject || "(Konusuz taslak)")}</div>
                <div class="sm-msg-snip">${esc((d.text || "").slice(0, 90))}</div>
              </button>
              <button type="button" class="sm-x-btn" data-sm-del-draft="${esc(d.id)}" title="Taslağı sil">×</button>
            </div>
          `).join("") || `<div class="empty">Kayıtlı taslak yok.</div>`) : (list.map((m) => `
            <div class="sm-msg-item ${m.id === smSelectedId ? "active" : ""} ${!m.seen ? "unread" : ""}">
              <input type="checkbox" ${smChecked.has(m.id) ? "checked" : ""} data-sm-check="${esc(m.id)}" aria-label="İletiyi seç" style="margin-top:4px;accent-color:var(--petrol);">
              <button type="button" class="sm-star ${m.flagged ? "on" : ""}" data-sm-star="${esc(m.id)}" aria-label="Yıldızla">${m.flagged ? "★" : "☆"}</button>
              <button type="button" class="sm-msg-btn" data-sm-pick="${esc(m.id)}">
                <div class="sm-msg-top"><strong>${esc(m.from?.name || m.from?.address || "Bilinmeyen")}</strong><span class="mono">${fmtMailDate(m.dateMs || m.date)}</span></div>
                <div class="sm-msg-subj">${m.answered ? "↩ " : ""}${esc(m.subject || "(Konusuz)")} ${m.hasAttachments ? `<span title="Ek dosya">📎</span>` : ""}</div>
                <div class="sm-msg-snip">${esc(m.snippet || "")}</div>
              </button>
            </div>
          `).join("") || `<div class="empty">${activeFolderObj ? esc(activeFolderObj.name) : "Klasör"} içinde ileti yok.<br><small style="color:var(--muted);">Yeni gelen mailleri çekmek için <strong>Yenile (İndir)</strong> butonuna tıklayın.</small></div>`)}
        </div>
      </section>

      <section class="card sm-reader">
        ${active ? `
          <div class="sm-reader-head">
            <div>
              <h2>${esc(active.subject || "(Konusuz)")}</h2>
              <div class="sm-reader-meta">
                <div><strong>Kimden:</strong> ${esc(active.from?.name || "")} <span class="mono">&lt;${esc(active.from?.address || "")}&gt;</span></div>
                <div><strong>Kime:</strong> <span class="mono">${esc((active.to || []).map((t) => t.address).join(", "))}</span></div>
                ${(active.cc || []).length ? `<div><strong>CC:</strong> <span class="mono">${esc(active.cc.map((t) => t.address).join(", "))}</span></div>` : ""}
                <div class="mono" style="font-size:11.5px;color:var(--muted);">${fmtMailDate(active.dateMs || active.date)} · ${esc(active.folder)}</div>
              </div>
            </div>
            <div class="sm-reader-actions">
              <button type="button" class="btn btn-gold btn-sm" id="smReplyBtn">Yanıtla</button>
              <button type="button" class="btn btn-outline btn-sm" id="smReplyAllBtn">Tümü</button>
              <button type="button" class="btn btn-outline btn-sm" id="smForwardBtn">İlet</button>
              <button type="button" class="btn btn-outline btn-sm" id="smToggleUnreadBtn">${active.seen ? "Okunmadı" : "Okundu"}</button>
              <button type="button" class="btn btn-outline btn-sm" id="smToLeadBtn">Başvuruya Dönüştür</button>
              <select class="select sm-move-sel" id="smMoveOneSel"><option value="">Taşı…</option>${folders.filter((f) => f.path !== active.folder).map((f) => `<option value="${esc(f.path)}">${esc(f.name)}</option>`).join("")}</select>
              <button type="button" class="btn btn-outline btn-sm" id="smModeToggleBtn">${smViewMode === "html" ? "Düz Metin" : "HTML"}</button>
              <button type="button" class="btn btn-outline btn-sm" id="smPrintMsgBtn">Yazdır</button>
              <button type="button" class="btn btn-danger btn-sm" id="smDeleteOneBtn">${active.folder === trashPath ? "Kalıcı Sil" : "Çöpe"}</button>
            </div>
          </div>

          ${(active.attachments || []).length ? `<div class="sm-atts">
            <strong>Ekler (${active.attachments.length}):</strong>
            ${active.attachments.map((a) => `<button type="button" class="sm-att-chip" data-sm-att="${esc(String(a.index))}" data-sm-att-name="${esc(a.filename)}">📎 ${esc(a.filename)} <small class="mono">(${fmtBytes(a.size)})</small></button>`).join("")}
          </div>` : ""}

          <div class="sm-body-wrap">
            ${smViewMode === "html" && active.html
              ? `<iframe class="sm-iframe" sandbox="" title="E-posta içeriği" srcdoc="${esc(buildIframeDoc(active.html, active.text))}"></iframe>`
              : `<pre class="sm-plain">${esc(active.text || active.snippet || "(İçerik boş)")}</pre>`}
          </div>
        ` : `<div class="empty" style="padding:48px 20px;">Okumak için ortadaki listeden bir e-posta seçin veya <strong>+ Yeni E-posta</strong> ile gönderim yapın.</div>`}
      </section>
    </div>
  `;
}

function renderContactsPane(contacts) {
  const q = smContactSearch.trim().toLocaleLowerCase("tr-TR");
  const rows = contacts.filter((c) => !q || `${c.name} ${c.email} ${c.company} ${c.phone}`.toLocaleLowerCase("tr-TR").includes(q));
  return `
    <div class="card">
      <div class="card-head">
        <h3>SafirMail Rehberi (Kişiler)</h3>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <input class="input" style="max-width:220px;min-height:34px;" id="smContactSearch" placeholder="Kişi ara…" value="${esc(smContactSearch)}">
          <button type="button" class="btn btn-gold btn-sm" id="smAddContactBtn">+ Kişi Ekle</button>
        </div>
      </div>
      <div class="table-wrap"><table>
        <thead><tr><th>Ad Soyad</th><th>E-posta</th><th>Telefon</th><th>Şirket</th><th>Kaynak</th><th></th></tr></thead>
        <tbody>
          ${rows.map((c) => `<tr>
            <td><strong>${esc(c.name)}</strong></td>
            <td class="mono">${esc(c.email)}</td>
            <td class="mono">${esc(c.phone || "—")}</td>
            <td>${esc(c.company || "—")}</td>
            <td><span class="pill ${c.source === "auto" ? "pill-teal" : "pill-muted"}">${c.source === "auto" ? "Otomatik" : "Manuel"}</span></td>
            <td class="td-actions">
              <button type="button" class="btn btn-gold btn-sm" data-sm-mail-to="${esc(c.email)}">Yaz</button>
              <button type="button" class="btn btn-danger btn-sm" data-sm-del-contact="${esc(c.id)}">Sil</button>
            </td>
          </tr>`).join("") || `<tr><td colspan="6" class="empty">Henüz kişi yok. Gelen maillerden otomatik eklenir veya <strong>+ Kişi Ekle</strong> ile ekleyebilirsiniz.</td></tr>`}
        </tbody>
      </table></div>
    </div>
  `;
}

function renderSignaturePane(s) {
  return `
    <div class="grid-eq">
      <form id="smSigForm" class="card card-pad" style="display:grid;gap:12px;">
        <h3 style="font-size:16px;color:var(--petrol);">Kurumsal E-posta Kimliği &amp; İmza</h3>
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
          <button class="btn btn-gold" type="submit">İmzayı Kaydet</button>
          <button class="btn btn-outline" type="button" id="smResetSigBtn">Varsayılan Logo İmzasını Yükle</button>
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
        <h3 style="font-size:16px;color:var(--petrol);">Yeni Filtre / Yönlendirme Kuralı</h3>
        <div class="field"><label>Kural Adı *</label><input class="input" name="name" placeholder="Örn. TÜRKPATENT bildirimleri" required></div>
        <div class="form-grid">
          <div class="field"><label>Alan</label><select class="select" name="field"><option value="from">Gönderen</option><option value="subject">Konu</option><option value="to">Alıcı</option><option value="any">Tümü</option></select></div>
          <div class="field"><label>Koşul</label><select class="select" name="operator"><option value="contains">İçeriyorsa</option><option value="equals">Eşitse</option></select></div>
        </div>
        <div class="field"><label>Aranacak Metin *</label><input class="input" name="value" placeholder="Örn. turkpatent.gov.tr" required></div>
        <div class="form-grid">
          <div class="field"><label>Eylem</label><select class="select" name="action" id="smRuleActionSel"><option value="move">Klasöre taşı</option><option value="markRead">Okundu işaretle</option><option value="flag">Yıldızla</option><option value="forward">E-postaya yönlendir</option></select></div>
          <div class="field"><label>Hedef (Klasör veya E-posta)</label><input class="input" name="target" list="smFolderDatalist" placeholder="Örn. Spam veya isim@site.com">
            <datalist id="smFolderDatalist">${folders.map((f) => `<option value="${esc(f.path)}">`).join("")}</datalist>
          </div>
        </div>
        <div><button class="btn btn-gold" type="submit">Kuralı Ekle</button></div>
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
        <h3 style="font-size:16px;color:var(--petrol);">Otomatik Yanıtlayıcı (Tatil / Ofis Dışı)</h3>
        <label style="display:flex;align-items:center;gap:10px;font-size:14px;font-weight:600;"><input type="checkbox" name="autoReplyEnabled" ${s.autoReplyEnabled ? "checked" : ""} style="width:18px;height:18px;accent-color:var(--petrol);">Otomatik yanıtlayıcı aktif</label>
        <div class="form-grid">
          <div class="field"><label>Başlangıç Tarihi (opsiyonel)</label><input class="input" type="date" name="autoReplyStart" value="${esc(s.autoReplyStart || "")}"></div>
          <div class="field"><label>Bitiş Tarihi (opsiyonel)</label><input class="input" type="date" name="autoReplyEnd" value="${esc(s.autoReplyEnd || "")}"></div>
        </div>
        <div class="field"><label>Yanıt Konusu</label><input class="input" name="autoReplySubject" value="${esc(s.autoReplySubject)}"></div>
        <div class="field"><label>Yanıt Metni</label><textarea class="textarea" name="autoReplyBody" rows="6">${esc(s.autoReplyBody)}</textarea></div>
        <div><button class="btn btn-gold" type="submit">Kaydet</button></div>
      </form>
      <div class="card card-pad" style="display:grid;gap:10px;align-content:start;">
        <h3 style="font-size:15.5px;color:var(--petrol);">Çalışma Prensibi</h3>
        <p style="font-size:13px;color:var(--muted);line-height:1.6;">Döngü koruması aktiftir: <code>noreply</code>, <code>mailer-daemon</code>, toplu bültenler ve kendi adresinizden gelen iletilere otomatik yanıt gönderilmez. Aynı gönderene belirlenen aralıkta yalnızca <strong>1 kez</strong> yanıt verilir.</p>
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
        <h3 style="font-size:16px;color:var(--petrol);">SafirMail Sunucu &amp; Zamanlayıcı Bilgileri</h3>
        <div class="access-kv">
          <div class="meta-box"><span>Hesap</span><strong class="mono">info@yigitsozlupatent.com</strong></div>
          <div class="meta-box"><span>Sunucu</span><strong class="mono">mail.kurumsaleposta.com</strong></div>
          <div class="meta-box"><span>Gelen (IMAP SSL)</span><strong class="mono">Port 993</strong></div>
          <div class="meta-box"><span>Giden (SMTP SSL)</span><strong class="mono">Port 465</strong></div>
          <div class="meta-box"><span>Otomatik İndirme</span><strong>Her 2 saatte bir (00:00, 02:00…)</strong></div>
          <div class="meta-box"><span>Klasör Sayısı</span><strong class="mono">${folders.length}</strong></div>
          <div class="meta-box"><span>Son Tetikleyici</span><strong>${esc(meta.lastTrigger || "—")}</strong></div>
          <div class="meta-box"><span>Kota</span><strong class="mono">${quota && quota.limit ? `${fmtQuotaBytes(quota.used)} / ${fmtQuotaBytes(quota.limit)}` : "Sunucu bildirmiyor"}</strong></div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" class="btn btn-gold btn-sm" id="smTestConnBtn">Bağlantıyı Test Et</button>
          <button type="button" class="btn btn-dark btn-sm" id="smForceSyncBtn">Şimdi Eşitle</button>
          <a class="btn btn-outline btn-sm" href="https://mail.kurumsaleposta.com" target="_blank" rel="noopener noreferrer">Natro Webmail ↗</a>
        </div>
      </div>
      <div class="card card-pad" style="display:grid;gap:10px;align-content:start;">
        <h3 style="font-size:15.5px;color:var(--petrol);">Güvenlik Mimarisi</h3>
        <p style="font-size:13px;color:var(--muted);line-height:1.6;">E-posta şifresi kaynak kodunda, GitHub’da veya tarayıcıda <strong>asla</strong> tutulmaz; yalnızca <strong>Google Cloud Secret Manager</strong> (<code>SAFIRMAIL_PASS</code>) içinde şifreli olarak saklanır. Tüm HTML iletiler XSS saldırılarına karşı izole <code>&lt;iframe sandbox=""&gt;</code> içinde görüntülenir.</p>
        <p style="font-size:12.5px;color:var(--muted);line-height:1.55;">Natro şifrenizi değiştirirseniz sunucu tarafında yalnızca <code>firebase functions:secrets:set SAFIRMAIL_PASS</code> komutunu yeniden çalıştırmanız yeterlidir.</p>
      </div>
    </div>
  `;
}

function openComposeModal(ctx, preset = {}) {
  const settings = mergeMailSettings(ctx.state.mailSettings);
  const templates = ctx.state.templates || [];
  let pendingFiles = [];
  const initHtml = preset.html !== undefined
    ? preset.html
    : (settings.signatureEnabled ? `<br><br>${settings.signatureHtml}` : "");

  ctx.openModal(preset.title || "Yeni E-posta Gönder", `
    <form id="smComposeForm" class="sm-compose-form">
      <div class="form-grid">
        <div class="field full"><label>Kime *</label><input class="input mono" name="to" value="${esc(preset.to || "")}" placeholder="ornek@alanadi.com" required></div>
        <div class="field"><label>CC</label><input class="input mono" name="cc" value="${esc(preset.cc || "")}"></div>
        <div class="field"><label>BCC</label><input class="input mono" name="bcc" value="${esc(preset.bcc || "")}"></div>
        <div class="field full"><label>Konu *</label><input class="input" name="subject" value="${esc(preset.subject || "")}" required></div>
      </div>
      <div class="sm-compose-bar">
        <button type="button" class="btn btn-outline btn-sm" data-cmd="bold"><strong>B</strong></button>
        <button type="button" class="btn btn-outline btn-sm" data-cmd="italic"><em>I</em></button>
        <button type="button" class="btn btn-outline btn-sm" data-cmd="underline"><u>U</u></button>
        <button type="button" class="btn btn-outline btn-sm" data-cmd="insertUnorderedList">• Liste</button>
        <button type="button" class="btn btn-outline btn-sm" id="smInsertLinkBtn">Link</button>
        <button type="button" class="btn btn-outline btn-sm" id="smInsertSigBtn">İmza Ekle</button>
        ${templates.length ? `<select class="select" style="width:auto;min-height:32px;font-size:12px;" id="smTemplatePick"><option value="">Şablon uygula…</option>${templates.map((t, i) => `<option value="${i}">${esc(t.name)}</option>`).join("")}</select>` : ""}
      </div>
      <div id="smEditor" class="sm-editor" contenteditable="true">${initHtml}</div>
      <div class="sm-attach-row">
        <label class="btn btn-outline btn-sm" style="cursor:pointer;">📎 Dosya Ekle<input type="file" id="smFileInput" multiple hidden></label>
        <div id="smFileList" class="sm-file-list"></div>
      </div>
      <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center;">
        <button type="button" class="btn btn-outline btn-sm" id="smSaveDraftBtn">Taslak Kaydet</button>
        <div style="display:flex;gap:8px;">
          <button type="button" class="btn btn-outline" data-close-compose>İptal</button>
          <button type="submit" class="btn btn-gold" id="smSendSubmitBtn">Gönder</button>
        </div>
      </div>
    </form>
  `, (box) => {
    const editor = box.querySelector("#smEditor");
    const fileListEl = box.querySelector("#smFileList");
    const form = box.querySelector("#smComposeForm");

    box.querySelector("[data-close-compose]").onclick = ctx.closeModal;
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

    const renderFiles = () => {
      fileListEl.innerHTML = pendingFiles.map((f, i) => `<span class="sm-att-chip">${esc(f.name)} (${fmtBytes(f.size)}) <button type="button" data-rm-file="${i}" style="border:0;background:transparent;cursor:pointer;font-weight:700;">×</button></span>`).join("");
      fileListEl.querySelectorAll("[data-rm-file]").forEach((btn) => btn.addEventListener("click", () => {
        pendingFiles.splice(Number(btn.dataset.rmFile), 1); renderFiles();
      }));
    };

    box.querySelector("#smFileInput").addEventListener("change", (e) => {
      const added = [...(e.target.files || [])];
      const total = [...pendingFiles, ...added].reduce((s, f) => s + f.size, 0);
      if (total > 10 * 1024 * 1024) {
        ctx.toast("Toplam ek boyutu 10 MB limitini aşamaz.", true);
        return;
      }
      pendingFiles.push(...added);
      renderFiles();
    });

    box.querySelector("#smSaveDraftBtn").addEventListener("click", async () => {
      const id = preset.draftId || `draft-${Date.now()}`;
      await ctx.saveDoc("mailDrafts", id, {
        to: form.to.value.trim(),
        cc: form.cc.value.trim(),
        bcc: form.bcc.value.trim(),
        subject: form.subject.value.trim(),
        html: editor.innerHTML,
        text: editor.innerText || "",
        inReplyTo: preset.inReplyTo || "",
        references: preset.references || [],
        updatedAt: new Date().toISOString()
      });
      ctx.toast("Taslak kaydedildi.");
      ctx.closeModal();
    });

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const btn = box.querySelector("#smSendSubmitBtn");
      btn.disabled = true; btn.textContent = "Gönderiliyor…";
      try {
        const attachments = await Promise.all(pendingFiles.map((f) => new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => {
            const b64 = String(reader.result || "").split(",")[1] || "";
            resolve({ filename: f.name, contentType: f.type || "application/octet-stream", contentBase64: b64 });
          };
          reader.onerror = reject;
          reader.readAsDataURL(f);
        })));
        await ctx.callFn("mailSend", {
          to: form.to.value.trim(),
          cc: form.cc.value.trim(),
          bcc: form.bcc.value.trim(),
          subject: form.subject.value.trim(),
          html: editor.innerHTML,
          text: editor.innerText || "",
          inReplyTo: preset.inReplyTo || "",
          references: preset.references || [],
          sourceFolder: preset.sourceFolder || "",
          sourceUid: preset.sourceUid || 0,
          sourceDocId: preset.sourceDocId || "",
          draftId: preset.draftId || "",
          attachments
        });
        ctx.closeModal();
        ctx.toast("E-posta gönderildi ve Gönderilmiş klasörüne kaydedildi.");
      } catch (err) {
        ctx.toast(`Gönderim hatası: ${err?.message || "SMTP hatası"}`, true);
        btn.disabled = false; btn.textContent = "Gönder";
      }
    });
  });
}

export function bindSafirMailEvents(root, ctx) {
  const { state, mode, callFn, toast, render } = ctx;
  const on = (id, fn) => { const el = root.querySelector("#" + id); if (el) el.addEventListener("click", fn); };
  const trashPath = findFolderPath(state, "\\Trash", "Trash");
  const allMsgs = state.mailMessages || [];
  const active = allMsgs.find((m) => m.id === smSelectedId) || null;

  root.querySelectorAll("[data-sm-tab]").forEach((b) => b.addEventListener("click", () => { smTab = b.dataset.smTab; render(); }));
  root.querySelectorAll("[data-sm-folder]").forEach((b) => b.addEventListener("click", () => { smFolder = b.dataset.smFolder; smChecked.clear(); smSelectedId = null; render(); }));
  root.querySelectorAll("[data-sm-filter]").forEach((b) => b.addEventListener("click", () => { smFilter = b.dataset.smFilter; render(); }));
  on("smRefreshBtn", () => runMailSync(ctx, true, false));
  on("smForceSyncBtn", () => runMailSync(ctx, true, false));
  on("smComposeBtn", () => openComposeModal(ctx));

  const sInp = root.querySelector("#smSearchInput");
  if (sInp) sInp.addEventListener("input", () => { smSearch = sInp.value; render(); });
  const cInp = root.querySelector("#smContactSearch");
  if (cInp) cInp.addEventListener("input", () => { smContactSearch = cInp.value; render(); });

  root.querySelectorAll("[data-sm-check]").forEach((cb) => cb.addEventListener("change", () => {
    cb.checked ? smChecked.add(cb.dataset.smCheck) : smChecked.delete(cb.dataset.smCheck);
    render();
  }));

  root.querySelectorAll("[data-sm-pick]").forEach((b) => b.addEventListener("click", async () => {
    smSelectedId = b.dataset.smPick;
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

  on("smToggleUnreadBtn", () => {
    if (!active) return;
    active.seen = !active.seen;
    if (mode === "cloud") callFn("mailUpdateFlags", { items: [{ id: active.id, folder: active.folder, uid: active.uid }], seen: active.seen }).catch(() => {});
    render();
  });
  on("smModeToggleBtn", () => { smViewMode = smViewMode === "html" ? "text" : "html"; render(); });
  on("smPrintMsgBtn", () => {
    if (!active) return;
    const w = window.open("", "_blank", "width=820,height=700");
    if (!w) return;
    w.document.write(buildIframeDoc(`<h2>${esc(active.subject)}</h2><p><strong>Kimden:</strong> ${esc(active.from?.name || "")} &lt;${esc(active.from?.address || "")}&gt;<br><strong>Tarih:</strong> ${esc(fmtMailDate(active.dateMs || active.date))}</p><hr>${active.html || `<pre>${esc(active.text)}</pre>`}`, active.text));
    w.document.close(); w.focus(); w.print();
  });

  const makeQuote = (m) => `<br><br><blockquote style="border-left:3px solid #cbd5e1;padding-left:12px;color:#475569;margin:8px 0;"><strong>${esc(m.from?.name || m.from?.address)}</strong> (${esc(fmtMailDate(m.dateMs || m.date))}):<br>${m.html || esc(m.text || "").replace(/\n/g, "<br>")}</blockquote>`;
  const settings = mergeMailSettings(state.mailSettings);

  on("smReplyBtn", () => active && openComposeModal(ctx, {
    title: "Yanıtla",
    to: active.replyTo?.address || active.from?.address || "",
    subject: /^re:/i.test(active.subject) ? active.subject : `Re: ${active.subject || ""}`,
    html: `<br><br>${settings.signatureEnabled ? settings.signatureHtml : ""}${makeQuote(active)}`,
    inReplyTo: active.messageId || "",
    references: [...(active.references || []), active.messageId].filter(Boolean),
    sourceFolder: active.folder, sourceUid: active.uid, sourceDocId: active.id
  }));
  on("smReplyAllBtn", () => active && openComposeModal(ctx, {
    title: "Tümünü Yanıtla",
    to: active.from?.address || "",
    cc: [...(active.to || []), ...(active.cc || [])].map((x) => x.address).filter((a) => a && a !== "info@yigitsozlupatent.com" && a !== active.from?.address).join(", "),
    subject: /^re:/i.test(active.subject) ? active.subject : `Re: ${active.subject || ""}`,
    html: `<br><br>${settings.signatureEnabled ? settings.signatureHtml : ""}${makeQuote(active)}`,
    inReplyTo: active.messageId || "",
    references: [...(active.references || []), active.messageId].filter(Boolean),
    sourceFolder: active.folder, sourceUid: active.uid, sourceDocId: active.id
  }));
  on("smForwardBtn", () => active && openComposeModal(ctx, {
    title: "İlet",
    subject: /^fwd:/i.test(active.subject) ? active.subject : `Fwd: ${active.subject || ""}`,
    html: `<br><br>${settings.signatureEnabled ? settings.signatureHtml : ""}${makeQuote(active)}`
  }));

  const moveSel = root.querySelector("#smMoveOneSel");
  if (moveSel) moveSel.addEventListener("change", async () => {
    if (!active || !moveSel.value) return;
    try {
      await callFn("mailMoveMessages", { items: [{ id: active.id, folder: active.folder, uid: active.uid }], targetFolder: moveSel.value });
      smSelectedId = null; toast(`Taşındı: ${moveSel.value}`);
    } catch (err) { toast(`Taşıma hatası: ${err?.message}`, true); }
  });

  on("smDeleteOneBtn", async () => {
    if (!active) return;
    try {
      if (active.folder === trashPath) {
        if (!window.confirm("Bu ileti kalıcı olarak silinsin mi?")) return;
        await callFn("mailDeleteMessages", { items: [{ id: active.id, folder: active.folder, uid: active.uid }] });
        toast("Kalıcı olarak silindi.");
      } else {
        await callFn("mailMoveMessages", { items: [{ id: active.id, folder: active.folder, uid: active.uid }], targetFolder: trashPath });
        toast("Çöp Kutusu'na taşındı.");
      }
      smSelectedId = null;
    } catch (err) { toast(`Silme hatası: ${err?.message}`, true); }
  });

  on("smToLeadBtn", async () => {
    if (!active) return;
    const id = `sub-mail-${Date.now()}`;
    await ctx.saveDoc("submissions", id, {
      ref: `OY-${String(Date.now()).slice(-4)}`,
      fullName: active.from?.name || active.from?.address || "E-posta Talebi",
      contact: active.from?.address || "",
      city: "",
      topic: "marka",
      priority: "normal",
      status: "new",
      unread: true,
      source: "safirmail",
      tags: ["E-posta"],
      notes: [],
      message: `Konu: ${active.subject || ""}\n\n${(active.text || active.snippet || "").slice(0, 2600)}`,
      createdAt: new Date().toISOString().slice(0, 10)
    });
    toast("İleti Gelen Kutusu (CRM) başvurularına aktarıldı.");
  });

  root.querySelectorAll("[data-sm-att]").forEach((btn) => btn.addEventListener("click", async () => {
    if (!active) return;
    toast("Ek indiriliyor…");
    try {
      const res = await callFn("mailGetAttachment", {
        folder: active.folder, uid: active.uid,
        index: Number(btn.dataset.smAtt), filename: btn.dataset.smAttName
      });
      const d = res?.data; if (!d?.contentBase64) throw new Error("Boş dosya");
      const bin = Uint8Array.from(atob(d.contentBase64), (c) => c.charCodeAt(0));
      const blob = new Blob([bin], { type: d.contentType || "application/octet-stream" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a"); a.href = url; a.download = d.filename || "ek"; a.click();
      URL.revokeObjectURL(url);
      toast(`${d.filename} indirildi.`);
    } catch (err) { toast(`Ek indirilemedi: ${err?.message}`, true); }
  }));

  // Bulk actions
  const checkedItems = () => allMsgs.filter((m) => smChecked.has(m.id)).map((m) => ({ id: m.id, folder: m.folder, uid: m.uid }));
  on("smBulkRead", async () => {
    const items = checkedItems(); smChecked.clear();
    await callFn("mailUpdateFlags", { items, seen: true }).catch(() => {});
    toast("Okundu işaretlendi.");
  });
  on("smBulkUnread", async () => {
    const items = checkedItems(); smChecked.clear();
    await callFn("mailUpdateFlags", { items, seen: false }).catch(() => {});
    toast("Okunmadı işaretlendi.");
  });
  root.querySelector("#smBulkMove")?.addEventListener("change", async (e) => {
    if (!e.target.value) return;
    const items = checkedItems(); smChecked.clear();
    await callFn("mailMoveMessages", { items, targetFolder: e.target.value }).catch((err) => toast(err?.message, true));
    toast(`Taşındı: ${e.target.value}`);
  });
  on("smBulkDel", async () => {
    const items = checkedItems(); smChecked.clear();
    if (smFolder === trashPath) {
      if (!window.confirm(`${items.length} ileti kalıcı silinsin mi?`)) return;
      await callFn("mailDeleteMessages", { items }).catch((err) => toast(err?.message, true));
      toast("Kalıcı olarak silindi.");
    } else {
      await callFn("mailMoveMessages", { items, targetFolder: trashPath }).catch((err) => toast(err?.message, true));
      toast("Çöp Kutusu'na taşındı.");
    }
  });
  on("smEmptyFolderBtn", async () => {
    if (!window.confirm(`“${smFolder}” klasöründeki tüm iletiler kalıcı silinsin mi?`)) return;
    await callFn("mailDeleteMessages", { emptyFolder: smFolder }).catch((err) => toast(err?.message, true));
    toast("Klasör temizlendi.");
  });

  // Folders
  on("smAddFolderBtn", async () => {
    const name = window.prompt("Yeni klasör adı (ör. Müvekkiller veya Bülten):");
    if (!name || !name.trim()) return;
    try { await callFn("mailManageFolder", { action: "create", path: name.trim() }); toast(`Klasör oluşturuldu: ${name.trim()}`); }
    catch (err) { toast(`Klasör oluşturulamadı: ${err?.message}`, true); }
  });
  root.querySelectorAll("[data-sm-del-folder]").forEach((b) => b.addEventListener("click", async () => {
    const p = b.dataset.smDelFolder;
    if (!window.confirm(`“${p}” klasörü ve içindekiler silinsin mi?`)) return;
    try { await callFn("mailManageFolder", { action: "delete", path: p }); if (smFolder === p) smFolder = "INBOX"; toast("Klasör silindi."); }
    catch (err) { toast(err?.message, true); }
  }));

  // Drafts
  root.querySelectorAll("[data-sm-open-draft]").forEach((b) => b.addEventListener("click", () => {
    const d = (state.mailDrafts || []).find((x) => x.id === b.dataset.smOpenDraft);
    if (d) openComposeModal(ctx, { title: "Taslağı Düzenle", draftId: d.id, to: d.to, cc: d.cc, bcc: d.bcc, subject: d.subject, html: d.html, inReplyTo: d.inReplyTo, references: d.references });
  }));
  root.querySelectorAll("[data-sm-del-draft]").forEach((b) => b.addEventListener("click", async () => {
    await ctx.deleteDocByPath("mailDrafts", b.dataset.smDelDraft);
    toast("Taslak silindi.");
  }));

  // Contacts
  on("smAddContactBtn", () => ctx.openModal("Yeni Kişi Ekle", `
    <form id="smContactForm" class="form-grid">
      <div class="field"><label>Ad Soyad *</label><input class="input" name="name" required></div>
      <div class="field"><label>E-posta *</label><input class="input mono" type="email" name="email" required></div>
      <div class="field"><label>Telefon</label><input class="input mono" name="phone"></div>
      <div class="field"><label>Şirket</label><input class="input" name="company"></div>
      <div class="field full"><label>Not</label><input class="input" name="notes"></div>
      <div class="full" style="display:flex;justify-content:flex-end;gap:8px;"><button type="submit" class="btn btn-gold">Kaydet</button></div>
    </form>`, (box) => {
    box.querySelector("#smContactForm").addEventListener("submit", async (e) => {
      e.preventDefault(); const fd = new FormData(e.target);
      const email = String(fd.get("email")).trim().toLowerCase();
      const id = `c_${email.replace(/[^a-z0-9._-]+/g, "_")}`;
      await ctx.saveDoc("mailContacts", id, {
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

  // Signature
  root.querySelector("#smSigForm")?.addEventListener("submit", async (e) => {
    e.preventDefault(); const fd = new FormData(e.target);
    await ctx.saveDoc("mailSettings", "config", {
      senderName: String(fd.get("senderName")).trim(),
      replyTo: String(fd.get("replyTo")).trim(),
      signatureEnabled: Boolean(fd.get("signatureEnabled")),
      signatureHtml: String(fd.get("signatureHtml"))
    }, true);
    toast("İmza ve kimlik kaydedildi.");
  });
  on("smResetSigBtn", async () => {
    await ctx.saveDoc("mailSettings", "config", { signatureHtml: DEFAULT_MAIL_SETTINGS.signatureHtml }, true);
    toast("Varsayılan logo imzası yüklendi.");
  });

  // Rules
  root.querySelector("#smRuleForm")?.addEventListener("submit", async (e) => {
    e.preventDefault(); const fd = new FormData(e.target);
    await ctx.saveDoc("mailRules", `rule-${Date.now()}`, {
      name: String(fd.get("name")).trim(),
      field: String(fd.get("field")),
      operator: String(fd.get("operator")),
      value: String(fd.get("value")).trim(),
      action: String(fd.get("action")),
      target: String(fd.get("target") || "").trim(),
      enabled: true,
      createdAt: new Date().toISOString()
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

  // Auto-reply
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

  // Server test
  on("smTestConnBtn", async () => {
    toast("IMAP/SMTP bağlantısı test ediliyor…");
    try {
      const res = await callFn("mailTestConnection", {});
      const d = res?.data || {};
      toast(`Bağlantı başarılı! ${d.host} (${d.folderCount} klasör)`);
    } catch (err) { toast(`Bağlantı testi başarısız: ${err?.message}`, true); }
  });
}
