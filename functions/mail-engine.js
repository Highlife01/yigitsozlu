'use strict';

const { ImapFlow } = require('imapflow');
const { simpleParser } = require('mailparser');
const nodemailer = require('nodemailer');
const MailComposer = require('nodemailer/lib/mail-composer');

const MAIL_HOST = 'mail.kurumsaleposta.com';
const IMAP_PORT = 993;
const SMTP_PORT = 465;
const MAIL_USER = 'info@yigitsozlupatent.com';
const DEFAULT_SENDER_NAME = 'Yiğitsözlü Marka Patent';
const MAX_MESSAGES_PER_FOLDER_INITIAL = 100;
const MAX_TEXT_LEN = 120000;
const MAX_HTML_LEN = 220000;
const SYNC_COOLDOWN_MS = 90 * 1000;
const LOCK_TTL_MS = 3 * 60 * 1000;
const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;
const DEFAULT_ENSURE_FOLDERS = ['Sent', 'Drafts', 'Trash'];

function folderKey(path) {
  return Buffer.from(String(path || ''), 'utf8')
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function messageDocId(path, uidValidity, uid) {
  return `m_${folderKey(path)}_${String(uidValidity || 0)}_${String(uid)}`;
}

function contactDocId(email) {
  return `c_${String(email || '').trim().toLowerCase().replace(/[^a-z0-9._-]+/g, '_').slice(0, 120)}`;
}

function clip(str, max) {
  const s = String(str || '');
  return s.length > max ? s.slice(0, max) : s;
}

function buildSnippet(text, html) {
  const base = text && text.trim()
    ? text
    : String(html || '')
        .replace(/<style[\s\S]*?<\/style>/gi, ' ')
        .replace(/<script[\s\S]*?<\/script>/gi, ' ')
        .replace(/<[^>]+>/g, ' ');
  return base.replace(/\s+/g, ' ').trim().slice(0, 220);
}

function normalizeAddressList(addrObj) {
  if (!addrObj) return [];
  const list = Array.isArray(addrObj) ? addrObj : [addrObj];
  const out = [];
  for (const item of list) {
    if (!item) continue;
    if (Array.isArray(item.value)) {
      for (const v of item.value) {
        if (v && v.address) {
          out.push({ name: String(v.name || '').trim(), address: String(v.address).trim().toLowerCase() });
        }
      }
    } else if (item.address) {
      out.push({ name: String(item.name || '').trim(), address: String(item.address).trim().toLowerCase() });
    }
  }
  return out;
}

function detectSpecialUse(path, imapSpecialUse) {
  if (imapSpecialUse) return imapSpecialUse;
  const low = String(path || '').toLowerCase();
  if (low === 'inbox') return '\\Inbox';
  if (low === 'sent' || low === 'sent items' || low === 'sent messages' || low === 'gönderilmiş') return '\\Sent';
  if (low === 'drafts' || low === 'taslaklar') return '\\Drafts';
  if (low === 'spam' || low === 'junk' || low === 'istenmeyen') return '\\Junk';
  if (low === 'trash' || low === 'deleted items' || low === 'çöp kutusu') return '\\Trash';
  return '';
}

function displayFolderName(path, specialUse) {
  const map = {
    '\\Inbox': 'Gelen Kutusu',
    '\\Sent': 'Gönderilmiş',
    '\\Drafts': 'Taslaklar',
    '\\Junk': 'Spam',
    '\\Trash': 'Çöp Kutusu'
  };
  return map[specialUse] || String(path || '').split('/').pop() || path;
}

function createImapClient(password) {
  return new ImapFlow({
    host: MAIL_HOST,
    port: IMAP_PORT,
    secure: true,
    auth: { user: MAIL_USER, pass: password },
    logger: false,
    connectionTimeout: 20000,
    greetingTimeout: 15000,
    socketTimeout: 45000
  });
}

function createSmtpTransport(password) {
  return nodemailer.createTransport({
    host: MAIL_HOST,
    port: SMTP_PORT,
    secure: true,
    auth: { user: MAIL_USER, pass: password },
    connectionTimeout: 20000,
    greetingTimeout: 15000,
    socketTimeout: 45000
  });
}

function turkeyDateIso() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Istanbul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(new Date());
}

function isAutomatedSender(parsed, fromAddr) {
  const addr = String(fromAddr || '').toLowerCase();
  if (!addr || addr === MAIL_USER.toLowerCase()) return true;
  if (/^(no-?reply|noreply|mailer-daemon|postmaster|bounce|notifications?@)/.test(addr)) return true;
  const autoSub = String(parsed.headers?.get('auto-submitted') || '').toLowerCase();
  if (autoSub && autoSub !== 'no') return true;
  const prec = String(parsed.headers?.get('precedence') || '').toLowerCase();
  if (['bulk', 'list', 'junk', 'auto_reply'].includes(prec)) return true;
  return false;
}

async function ensureStandardFolders(client) {
  const listed = await client.list();
  const existing = new Set(listed.map((f) => String(f.path || '').toLowerCase()));
  for (const name of DEFAULT_ENSURE_FOLDERS) {
    if (!existing.has(name.toLowerCase())) {
      const hasSpecial = listed.some((f) => detectSpecialUse(f.path, f.specialUse) === detectSpecialUse(name, ''));
      if (!hasSpecial) {
        try {
          await client.mailboxCreate(name);
        } catch {
          // Folder may already exist or server may disallow creating it
        }
      }
    }
  }
  return await client.list();
}

async function fetchQuotaSafe(client) {
  try {
    const q = await client.getQuota('INBOX');
    if (q && q.storage) {
      return {
        used: Number(q.storage.used ?? q.storage.usage ?? 0),
        limit: Number(q.storage.limit || 0)
      };
    }
  } catch {
    // QUOTA extension may not be advertised by server
  }
  return null;
}

async function applyRulesToMessage(db, client, smtp, msgDoc, rules) {
  const activeRules = rules.filter((r) => r && r.enabled && r.value);
  if (!activeRules.length) return msgDoc;

  const fromText = `${msgDoc.from?.name || ''} ${msgDoc.from?.address || ''}`.toLowerCase();
  const toText = (msgDoc.to || []).map((t) => `${t.name || ''} ${t.address || ''}`).join(' ').toLowerCase();
  const subjText = String(msgDoc.subject || '').toLowerCase();
  const anyText = `${fromText} ${toText} ${subjText} ${String(msgDoc.snippet || '').toLowerCase()}`;

  for (const rule of activeRules) {
    const val = String(rule.value || '').trim().toLowerCase();
    if (!val) continue;
    const hay = rule.field === 'from' ? fromText : rule.field === 'to' ? toText : rule.field === 'subject' ? subjText : anyText;
    const matched = rule.operator === 'equals' ? hay.trim() === val : hay.includes(val);
    if (!matched) continue;

    try {
      if (rule.action === 'markRead' && !msgDoc.seen) {
        await client.messageFlagsAdd({ uid: msgDoc.uid }, ['\\Seen'], { uid: true });
        msgDoc.seen = true;
      } else if (rule.action === 'flag' && !msgDoc.flagged) {
        await client.messageFlagsAdd({ uid: msgDoc.uid }, ['\\Flagged'], { uid: true });
        msgDoc.flagged = true;
      } else if (rule.action === 'move' && rule.target && rule.target !== msgDoc.folder) {
        const res = await client.messageMove({ uid: msgDoc.uid }, rule.target, { uid: true });
        msgDoc.movedTo = rule.target;
        msgDoc.movedUid = res?.uidMap?.get?.(msgDoc.uid) || null;
      } else if (rule.action === 'forward' && rule.target && rule.target.includes('@') && rule.target.toLowerCase() !== MAIL_USER.toLowerCase()) {
        await smtp.sendMail({
          from: `"${DEFAULT_SENDER_NAME}" <${MAIL_USER}>`,
          to: rule.target.trim(),
          subject: `[Yönlendirildi] ${msgDoc.subject || '(Konusuz)'}`,
          text: `Gönderen: ${msgDoc.from?.name || ''} <${msgDoc.from?.address || ''}>\nTarih: ${msgDoc.date}\n\n${msgDoc.text || msgDoc.snippet || ''}`,
          headers: { 'Auto-Submitted': 'auto-replied', 'X-SafirMail-Forwarded': '1' }
        });
      }
    } catch (err) {
      console.warn('Rule execution failed:', rule.name || rule.id, err?.message);
    }
  }
  return msgDoc;
}

async function maybeSendAutoReply(db, smtp, parsed, msgDoc, settings, autoState) {
  if (!settings || !settings.autoReplyEnabled) return false;
  const fromAddr = msgDoc.from?.address || '';
  if (isAutomatedSender(parsed, fromAddr)) return false;

  const today = turkeyDateIso();
  if (settings.autoReplyStart && today < settings.autoReplyStart) return false;
  if (settings.autoReplyEnd && today > settings.autoReplyEnd) return false;

  const repliedMap = { ...(autoState.replied || {}) };
  const safeKey = fromAddr.toLowerCase().replace(/\./g, '_');
  const lastDate = repliedMap[safeKey];
  if (lastDate && (!settings.autoReplyStart || lastDate >= settings.autoReplyStart)) return false;

  try {
    await smtp.sendMail({
      from: `"${settings.senderName || DEFAULT_SENDER_NAME}" <${MAIL_USER}>`,
      to: fromAddr,
      subject: settings.autoReplySubject || `Otomatik Yanıt: ${msgDoc.subject || 'Mesajınız'}`,
      text: settings.autoReplyBody || 'Mesajınız bize ulaştı. En kısa sürede dönüş yapılacaktır.',
      inReplyTo: msgDoc.messageId || undefined,
      headers: { 'Auto-Submitted': 'auto-replied', 'Precedence': 'auto_reply' }
    });
    repliedMap[safeKey] = today;
    const keys = Object.keys(repliedMap);
    if (keys.length > 500) {
      keys.slice(0, keys.length - 500).forEach((k) => delete repliedMap[k]);
    }
    autoState.replied = repliedMap;
    await db.doc('mailSyncState/autoReply').set({ replied: repliedMap, updatedAt: new Date().toISOString() }, { merge: true });
    return true;
  } catch (err) {
    console.warn('Auto-reply failed:', err?.message);
    return false;
  }
}

async function buildRawMime(mailOpts) {
  const composer = new MailComposer(mailOpts);
  return await composer.compile().build();
}

async function findFolderBySpecialUse(client, specialUse, fallbackName) {
  const listed = await client.list();
  const match = listed.find((f) => detectSpecialUse(f.path, f.specialUse) === specialUse);
  return match ? match.path : fallbackName;
}

async function syncMailbox(db, password, trigger = 'manual', force = false) {
  const metaRef = db.doc('mailSyncState/meta');
  const lockRef = db.doc('mailSyncState/lock');
  const nowMs = Date.now();

  const [metaSnap, lockSnap] = await Promise.all([metaRef.get(), lockRef.get()]);
  const meta = metaSnap.exists ? metaSnap.data() : {};
  const lock = lockSnap.exists ? lockSnap.data() : {};

  if (!force && meta.lastSyncMs && nowMs - Number(meta.lastSyncMs) < SYNC_COOLDOWN_MS) {
    return {
      skipped: true,
      reason: 'cooldown',
      lastSyncAt: meta.lastSyncAt || '',
      lastSyncMs: meta.lastSyncMs,
      newMessages: 0
    };
  }

  if (lock.running && lock.startedMs && nowMs - Number(lock.startedMs) < LOCK_TTL_MS) {
    return {
      skipped: true,
      reason: 'locked',
      lastSyncAt: meta.lastSyncAt || '',
      lastSyncMs: meta.lastSyncMs || 0,
      newMessages: 0
    };
  }

  await lockRef.set({ running: true, startedMs: nowMs, trigger });

  const client = createImapClient(password);
  const smtp = createSmtpTransport(password);
  let totalNew = 0;
  let folderCount = 0;
  let quota = null;

  try {
    const [settingsSnap, rulesSnap, autoSnap, existingFoldersSnap] = await Promise.all([
      db.doc('mailSettings/config').get(),
      db.collection('mailRules').get(),
      db.doc('mailSyncState/autoReply').get(),
      db.collection('mailFolders').get()
    ]);

    const settings = settingsSnap.exists ? settingsSnap.data() : {};
    const rules = rulesSnap.docs.map((d) => ({ ...d.data(), id: d.id }));
    const autoState = autoSnap.exists ? autoSnap.data() : { replied: {} };
    const existingFolderDocs = new Map(existingFoldersSnap.docs.map((d) => [d.id, d.data()]));

    await client.connect();
    const rawFolders = await ensureStandardFolders(client);
    const folders = rawFolders.sort((a, b) => {
      const sa = detectSpecialUse(a.path, a.specialUse) === '\\Inbox' ? 0 : 1;
      const sb = detectSpecialUse(b.path, b.specialUse) === '\\Inbox' ? 0 : 1;
      return sa - sb;
    });
    quota = await fetchQuotaSafe(client);
    const activeFolderKeys = new Set();

    for (const f of folders) {
      if (f.flags && f.flags.has && f.flags.has('\\Noselect')) continue;
      const fPath = f.path;
      const fKey = folderKey(fPath);
      activeFolderKeys.add(fKey);
      const specialUse = detectSpecialUse(fPath, f.specialUse);
      const prevMeta = existingFolderDocs.get(fKey) || {};
      folderCount += 1;

      const lockMb = await client.getMailboxLock(fPath);
      try {
        const mb = client.mailbox;
        const uidValidity = Number(mb.uidValidity || 0);
        const totalMessages = Number(mb.exists || 0);
        const isFreshValidity = Number(prevMeta.uidValidity || 0) !== uidValidity;
        let lastUid = isFreshValidity ? 0 : Number(prevMeta.lastUid || 0);

        let unseenCount = 0;
        const recentUids = new Set();
        const batchWrites = [];

        if (totalMessages > 0) {
          // 1) Reconcile flags & detect server-side deletions on the latest window
          const windowStart = Math.max(1, totalMessages - MAX_MESSAGES_PER_FOLDER_INITIAL + 1);
          const allRecent = [];
          for await (const msg of client.fetch(`${windowStart}:*`, { uid: true, flags: true })) {
            const u = Number(msg.uid);
            recentUids.add(u);
            if (!msg.flags || !msg.flags.has('\\Seen')) unseenCount += 1;
            allRecent.push({ uid: u, seen: Boolean(msg.flags?.has('\\Seen')), flagged: Boolean(msg.flags?.has('\\Flagged')), answered: Boolean(msg.flags?.has('\\Answered')) });
          }

          // Reconcile existing Firestore docs for this folder
          const fsSnap = await db.collection('mailMessages').where('folder', '==', fPath).get();
          const fsByUid = new Map();
          for (const d of fsSnap.docs) {
            const data = d.data() || {};
            fsByUid.set(Number(data.uid), { ref: d.ref, ...data });
          }

          for (const r of allRecent) {
            const ex = fsByUid.get(r.uid);
            if (ex && (ex.seen !== r.seen || ex.flagged !== r.flagged || ex.answered !== r.answered)) {
              batchWrites.push(ex.ref.update({ seen: r.seen, flagged: r.flagged, answered: r.answered }));
            }
          }

          // Remove docs whose UIDs vanished from mailbox (deleted in Natro webmail)
          const minWindowUid = allRecent.length ? Math.min(...allRecent.map((x) => x.uid)) : 0;
          for (const [uid, ex] of fsByUid.entries()) {
            if (!recentUids.has(uid) && uid >= minWindowUid && Number(ex.uidValidity || 0) === uidValidity) {
              batchWrites.push(ex.ref.delete());
            }
          }

          // 2) Fetch full bodies for new UIDs only
          const newUids = allRecent.map((x) => x.uid).filter((u) => u > lastUid && !fsByUid.has(u)).sort((a, b) => a - b);
          for (const u of newUids) {
            const rawMsg = await client.fetchOne(String(u), { uid: true, flags: true, source: true }, { uid: true });
            if (!rawMsg || !rawMsg.source) continue;
            const parsed = await simpleParser(rawMsg.source);
            const fromArr = normalizeAddressList(parsed.from);
            const fromObj = fromArr[0] || { name: '', address: '' };
            const toArr = normalizeAddressList(parsed.to);
            const ccArr = normalizeAddressList(parsed.cc);
            const replyToArr = normalizeAddressList(parsed.replyTo);
            const textBody = clip(parsed.text || '', MAX_TEXT_LEN);
            const htmlBody = clip(typeof parsed.html === 'string' ? parsed.html : '', MAX_HTML_LEN);
            const msgDate = parsed.date instanceof Date && Number.isFinite(parsed.date.getTime()) ? parsed.date : new Date();
            const attachments = (parsed.attachments || []).map((att, idx) => ({
              index: idx,
              filename: String(att.filename || `ek-${idx + 1}`).slice(0, 180),
              contentType: String(att.contentType || 'application/octet-stream').slice(0, 120),
              size: Number(att.size || (att.content ? att.content.length : 0)),
              contentId: String(att.contentId || '').slice(0, 120)
            }));

            let msgDoc = {
              folder: fPath,
              uid: u,
              uidValidity,
              messageId: String(parsed.messageId || '').slice(0, 300),
              inReplyTo: String(parsed.inReplyTo || '').slice(0, 300),
              references: Array.isArray(parsed.references) ? parsed.references.slice(-10) : (parsed.references ? [String(parsed.references)] : []),
              from: fromObj,
              to: toArr.slice(0, 30),
              cc: ccArr.slice(0, 30),
              replyTo: replyToArr[0] || null,
              subject: String(parsed.subject || '(Konusuz)').slice(0, 300),
              snippet: buildSnippet(textBody, htmlBody),
              text: textBody,
              html: htmlBody,
              date: msgDate.toISOString(),
              dateMs: msgDate.getTime(),
              seen: Boolean(rawMsg.flags?.has('\\Seen')),
              flagged: Boolean(rawMsg.flags?.has('\\Flagged')),
              answered: Boolean(rawMsg.flags?.has('\\Answered')),
              hasAttachments: attachments.length > 0,
              attachments,
              syncedAt: new Date().toISOString()
            };

            if (specialUse === '\\Inbox' && trigger !== 'initial') {
              const resDoc = await applyRulesToMessage(db, client, smtp, msgDoc, rules);
              if (!resDoc.movedTo) {
                await maybeSendAutoReply(db, smtp, parsed, resDoc, settings, autoState);
              }
              if (resDoc.movedTo) {
                // Skip saving under INBOX; moved folder will pick it up on next pass (or immediately)
                if (u > lastUid) lastUid = u;
                totalNew += 1;
                continue;
              }
              msgDoc = resDoc;
            }

            const docId = messageDocId(fPath, uidValidity, u);
            await db.collection('mailMessages').doc(docId).set(msgDoc);
            if (u > lastUid) lastUid = u;
            totalNew += 1;

            // Auto-save external contact
            if (fromObj.address && fromObj.address !== MAIL_USER.toLowerCase() && specialUse === '\\Inbox') {
              const cRef = db.collection('mailContacts').doc(contactDocId(fromObj.address));
              const cSnap = await cRef.get();
              if (!cSnap.exists) {
                await cRef.set({
                  name: fromObj.name || fromObj.address.split('@')[0],
                  email: fromObj.address,
                  phone: '',
                  company: '',
                  notes: 'Otomatik eklendi (SafirMail)',
                  source: 'auto',
                  updatedAt: new Date().toISOString()
                });
              }
            }
          }
        } else {
          // Folder emptied on server
          const fsSnap = await db.collection('mailMessages').where('folder', '==', fPath).get();
          fsSnap.docs.forEach((d) => batchWrites.push(d.ref.delete()));
        }

        if (batchWrites.length) {
          await Promise.all(batchWrites);
        }

        await db.collection('mailFolders').doc(fKey).set({
          key: fKey,
          path: fPath,
          name: displayFolderName(fPath, specialUse),
          specialUse,
          messages: totalMessages,
          unseen: unseenCount,
          uidValidity,
          lastUid,
          updatedAt: new Date().toISOString()
        });
      } finally {
        lockMb.release();
      }
    }

    // Remove stale folders that no longer exist on server
    for (const key of existingFolderDocs.keys()) {
      if (!activeFolderKeys.has(key)) {
        await db.collection('mailFolders').doc(key).delete();
      }
    }

    const doneIso = new Date().toISOString();
    await metaRef.set({
      lastSyncAt: doneIso,
      lastSyncMs: Date.now(),
      lastTrigger: trigger,
      lastError: '',
      newMessagesLastSync: totalNew,
      folderCount,
      quota,
      account: MAIL_USER,
      host: MAIL_HOST
    }, { merge: true });

    return {
      skipped: false,
      lastSyncAt: doneIso,
      lastSyncMs: Date.now(),
      newMessages: totalNew,
      folderCount,
      quota
    };
  } catch (err) {
    const msg = String(err?.message || 'IMAP senkron hatası').slice(0, 260);
    await metaRef.set({ lastError: msg, lastErrorAt: new Date().toISOString(), lastTrigger: trigger }, { merge: true });
    throw err;
  } finally {
    try { await client.logout(); } catch {}
    await lockRef.set({ running: false, finishedMs: Date.now() }, { merge: true }).catch(() => {});
  }
}

module.exports = {
  MAIL_HOST,
  IMAP_PORT,
  SMTP_PORT,
  MAIL_USER,
  DEFAULT_SENDER_NAME,
  MAX_ATTACHMENT_BYTES,
  folderKey,
  messageDocId,
  clip,
  buildSnippet,
  detectSpecialUse,
  displayFolderName,
  createImapClient,
  createSmtpTransport,
  ensureStandardFolders,
  fetchQuotaSafe,
  buildRawMime,
  findFolderBySpecialUse,
  syncMailbox
};
