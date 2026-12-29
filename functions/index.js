'use strict';

const admin = require('firebase-admin');
const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { onSchedule } = require('firebase-functions/v2/scheduler');
const { defineSecret } = require('firebase-functions/params');
const { simpleParser } = require('mailparser');
const {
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
  fetchQuotaSafe,
  buildRawMime,
  findFolderBySpecialUse,
  syncMailbox
} = require('./mail-engine');

if (!admin.apps.length) {
  admin.initializeApp();
}
const db = admin.firestore();

const SAFIRMAIL_PASS = defineSecret('SAFIRMAIL_PASS');
const REGION = 'europe-west1';
const PRIMARY_SUPERADMIN = 'cebrailkara@gmail.com';

async function assertAdmin(request) {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'Bu işlem için oturum açmanız gerekiyor.');
  }
  const tok = request.auth.token || {};
  const email = String(tok.email || '').toLowerCase();
  const verified = tok.email_verified === true;
  if (
    tok.superadmin === true ||
    tok.role === 'superadmin' ||
    tok.admin === true ||
    tok.role === 'admin' ||
    (verified && email === PRIMARY_SUPERADMIN)
  ) {
    return { uid: request.auth.uid, email };
  }
  if (verified && email) {
    const snap = await db.doc(`admins/${email}`).get();
    if (snap.exists) {
      const d = snap.data() || {};
      if (d.status !== 'disabled' && ['superadmin', 'admin'].includes(d.role)) {
        return { uid: request.auth.uid, email };
      }
    }
  }
  throw new HttpsError('permission-denied', 'SafirMail erişimi yalnızca yetkili yöneticilere açıktır.');
}

function parseEmailList(raw) {
  return String(raw || '')
    .split(/[,;\n]+/)
    .map((s) => s.trim())
    .filter((s) => s.includes('@'))
    .slice(0, 30);
}

// 1. Automatic 2-hour scheduled sync (Europe/Istanbul)
exports.safirmailScheduledSync = onSchedule(
  {
    region: REGION,
    schedule: '0 */2 * * *',
    timeZone: 'Europe/Istanbul',
    secrets: [SAFIRMAIL_PASS],
    memory: '512MiB',
    timeoutSeconds: 180
  },
  async () => {
    const pass = SAFIRMAIL_PASS.value();
    const res = await syncMailbox(db, pass, 'schedule', true);
    console.log('Scheduled SafirMail sync:', JSON.stringify(res));
  }
);

// 2. On-demand sync (called on dashboard load with force=false, on Yenile click with force=true)
exports.mailSync = onCall(
  {
    region: REGION,
    secrets: [SAFIRMAIL_PASS],
    memory: '512MiB',
    timeoutSeconds: 180
  },
  async (request) => {
    await assertAdmin(request);
    const force = Boolean(request.data?.force);
    const trigger = force ? 'manual' : 'auto';
    return await syncMailbox(db, SAFIRMAIL_PASS.value(), trigger, force);
  }
);

// 3. Send email via SMTP SSL 465 + IMAP APPEND into Sent folder
exports.mailSend = onCall(
  {
    region: REGION,
    secrets: [SAFIRMAIL_PASS],
    memory: '512MiB',
    timeoutSeconds: 120
  },
  async (request) => {
    const actor = await assertAdmin(request);
    const data = request.data || {};
    const toList = parseEmailList(data.to);
    const ccList = parseEmailList(data.cc);
    const bccList = parseEmailList(data.bcc);
    if (!toList.length) {
      throw new HttpsError('invalid-argument', 'Geçerli en az bir alıcı (Kime) adresi girin.');
    }

    const subject = String(data.subject || '(Konusuz)').trim().slice(0, 300);
    const htmlBody = String(data.html || '').slice(0, 220000);
    const textBody = String(data.text || '').slice(0, 120000) || buildSnippet(htmlBody, '');
    const settingsSnap = await db.doc('mailSettings/config').get();
    const settings = settingsSnap.exists ? settingsSnap.data() : {};
    const senderName = String(settings.senderName || DEFAULT_SENDER_NAME).trim();
    const replyTo = String(data.replyTo || settings.replyTo || MAIL_USER).trim();

    let totalBytes = 0;
    const attachments = (Array.isArray(data.attachments) ? data.attachments : []).slice(0, 10).map((a) => {
      const buf = Buffer.from(String(a.contentBase64 || ''), 'base64');
      totalBytes += buf.length;
      if (totalBytes > MAX_ATTACHMENT_BYTES) {
        throw new HttpsError('invalid-argument', 'Toplam ek boyutu 10 MB sınırını aşıyor.');
      }
      return {
        filename: String(a.filename || 'dosya').slice(0, 180),
        contentType: String(a.contentType || 'application/octet-stream').slice(0, 120),
        content: buf
      };
    });

    const mailOptions = {
      from: `"${senderName.replace(/"/g, '')}" <${MAIL_USER}>`,
      to: toList.join(', '),
      cc: ccList.length ? ccList.join(', ') : undefined,
      bcc: bccList.length ? bccList.join(', ') : undefined,
      replyTo: replyTo || undefined,
      subject,
      text: textBody,
      html: htmlBody || undefined,
      inReplyTo: data.inReplyTo ? String(data.inReplyTo).slice(0, 300) : undefined,
      references: Array.isArray(data.references) && data.references.length ? data.references : (data.references ? String(data.references) : undefined),
      attachments
    };

    const pass = SAFIRMAIL_PASS.value();
    const smtp = createSmtpTransport(pass);
    const info = await smtp.sendMail(mailOptions);

    // Append sent copy to IMAP Sent folder & mark replied message if applicable
    const client = createImapClient(pass);
    let savedDocId = '';
    try {
      await client.connect();
      const sentPath = await findFolderBySpecialUse(client, '\\Sent', 'Sent');
      try { await client.mailboxCreate(sentPath); } catch {}
      const raw = await buildRawMime({ ...mailOptions, messageId: info.messageId });
      const appendRes = await client.append(sentPath, raw, ['\\Seen']);
      const uid = Number(appendRes?.uid || Date.now());
      const uidValidity = Number(appendRes?.uidValidity || 0);
      savedDocId = messageDocId(sentPath, uidValidity, uid);

      await db.collection('mailMessages').doc(savedDocId).set({
        folder: sentPath,
        uid,
        uidValidity,
        messageId: String(info.messageId || '').slice(0, 300),
        inReplyTo: mailOptions.inReplyTo || '',
        references: Array.isArray(mailOptions.references) ? mailOptions.references : [],
        from: { name: senderName, address: MAIL_USER },
        to: toList.map((address) => ({ name: '', address })),
        cc: ccList.map((address) => ({ name: '', address })),
        replyTo: { name: '', address: replyTo },
        subject,
        snippet: buildSnippet(textBody, htmlBody),
        text: clip(textBody, 120000),
        html: clip(htmlBody, 220000),
        date: new Date().toISOString(),
        dateMs: Date.now(),
        seen: true,
        flagged: false,
        answered: false,
        hasAttachments: attachments.length > 0,
        attachments: attachments.map((a, idx) => ({
          index: idx, filename: a.filename, contentType: a.contentType, size: a.content.length, contentId: ''
        })),
        syncedAt: new Date().toISOString()
      });

      if (data.sourceFolder && data.sourceUid) {
        const mbLock = await client.getMailboxLock(String(data.sourceFolder));
        try {
          await client.messageFlagsAdd({ uid: Number(data.sourceUid) }, ['\\Answered'], { uid: true });
        } finally {
          mbLock.release();
        }
        if (data.sourceDocId) {
          await db.collection('mailMessages').doc(String(data.sourceDocId)).update({ answered: true }).catch(() => {});
        }
      }
    } catch (err) {
      console.warn('IMAP Sent append warning:', err?.message);
    } finally {
      try { await client.logout(); } catch {}
    }

    if (data.draftId) {
      await db.collection('mailDrafts').doc(String(data.draftId)).delete().catch(() => {});
    }

    await db.collection('auditLogs').add({
      at: new Date().toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul' }),
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      actor: actor.email || 'admin',
      action: `SafirMail gönderildi: ${toList.join(', ')} — ${subject}`
    }).catch(() => {});

    return { ok: true, messageId: info.messageId || '', docId: savedDocId };
  }
);

// 4. Update Seen / Flagged flags on IMAP + Firestore
exports.mailUpdateFlags = onCall(
  {
    region: REGION,
    secrets: [SAFIRMAIL_PASS],
    memory: '256MiB',
    timeoutSeconds: 60
  },
  async (request) => {
    await assertAdmin(request);
    const items = Array.isArray(request.data?.items) ? request.data.items.slice(0, 100) : [];
    const seen = request.data?.seen;
    const flagged = request.data?.flagged;
    if (!items.length) return { ok: true, updated: 0 };

    const byFolder = new Map();
    for (const it of items) {
      const f = String(it.folder || '');
      if (!f || !it.uid) continue;
      if (!byFolder.has(f)) byFolder.set(f, []);
      byFolder.get(f).push(it);
    }

    const client = createImapClient(SAFIRMAIL_PASS.value());
    let updated = 0;
    try {
      await client.connect();
      for (const [folder, list] of byFolder.entries()) {
        const uids = list.map((x) => Number(x.uid)).filter((u) => u > 0);
        if (!uids.length) continue;
        const lock = await client.getMailboxLock(folder);
        try {
          if (typeof seen === 'boolean') {
            if (seen) await client.messageFlagsAdd(uids, ['\\Seen'], { uid: true });
            else await client.messageFlagsRemove(uids, ['\\Seen'], { uid: true });
          }
          if (typeof flagged === 'boolean') {
            if (flagged) await client.messageFlagsAdd(uids, ['\\Flagged'], { uid: true });
            else await client.messageFlagsRemove(uids, ['\\Flagged'], { uid: true });
          }
        } finally {
          lock.release();
        }
        const patch = {};
        if (typeof seen === 'boolean') patch.seen = seen;
        if (typeof flagged === 'boolean') patch.flagged = flagged;
        await Promise.all(list.map((it) => it.id ? db.collection('mailMessages').doc(String(it.id)).update(patch).catch(() => {}) : Promise.resolve()));
        updated += list.length;
      }
    } finally {
      try { await client.logout(); } catch {}
    }
    return { ok: true, updated };
  }
);

// 5. Move messages between folders
exports.mailMoveMessages = onCall(
  {
    region: REGION,
    secrets: [SAFIRMAIL_PASS],
    memory: '256MiB',
    timeoutSeconds: 90
  },
  async (request) => {
    await assertAdmin(request);
    const items = Array.isArray(request.data?.items) ? request.data.items.slice(0, 100) : [];
    const targetFolder = String(request.data?.targetFolder || '').trim();
    if (!items.length || !targetFolder) {
      throw new HttpsError('invalid-argument', 'Taşınacak iletiler ve hedef klasör gerekli.');
    }

    const byFolder = new Map();
    for (const it of items) {
      const f = String(it.folder || '');
      if (!f || !it.uid || f === targetFolder) continue;
      if (!byFolder.has(f)) byFolder.set(f, []);
      byFolder.get(f).push(it);
    }

    const client = createImapClient(SAFIRMAIL_PASS.value());
    let moved = 0;
    try {
      await client.connect();
      try { await client.mailboxCreate(targetFolder); } catch {}
      for (const [folder, list] of byFolder.entries()) {
        const lock = await client.getMailboxLock(folder);
        try {
          for (const it of list) {
            await client.messageMove({ uid: Number(it.uid) }, targetFolder, { uid: true });
            if (it.id) {
              await db.collection('mailMessages').doc(String(it.id)).delete().catch(() => {});
            }
            moved += 1;
          }
        } finally {
          lock.release();
        }
      }
    } finally {
      try { await client.logout(); } catch {}
    }

    // Re-sync moved messages cleanly so new folder UIDs & counts match IMAP
    if (moved > 0) {
      await syncMailbox(db, SAFIRMAIL_PASS.value(), 'move', true).catch(() => {});
    }
    return { ok: true, moved };
  }
);

// 6. Permanently delete messages (or empty Trash)
exports.mailDeleteMessages = onCall(
  {
    region: REGION,
    secrets: [SAFIRMAIL_PASS],
    memory: '256MiB',
    timeoutSeconds: 90
  },
  async (request) => {
    await assertAdmin(request);
    const emptyFolder = String(request.data?.emptyFolder || '').trim();
    const items = Array.isArray(request.data?.items) ? request.data.items.slice(0, 100) : [];

    const client = createImapClient(SAFIRMAIL_PASS.value());
    let deleted = 0;
    try {
      await client.connect();
      if (emptyFolder) {
        const lock = await client.getMailboxLock(emptyFolder);
        try {
          if (client.mailbox.exists > 0) {
            await client.messageDelete('1:*');
          }
        } finally {
          lock.release();
        }
        const snap = await db.collection('mailMessages').where('folder', '==', emptyFolder).get();
        await Promise.all(snap.docs.map((d) => d.ref.delete()));
        deleted = snap.size;
      } else {
        const byFolder = new Map();
        for (const it of items) {
          const f = String(it.folder || '');
          if (!f || !it.uid) continue;
          if (!byFolder.has(f)) byFolder.set(f, []);
          byFolder.get(f).push(it);
        }
        for (const [folder, list] of byFolder.entries()) {
          const lock = await client.getMailboxLock(folder);
          try {
            const uids = list.map((x) => Number(x.uid)).filter((u) => u > 0);
            if (uids.length) await client.messageDelete(uids, { uid: true });
          } finally {
            lock.release();
          }
          await Promise.all(list.map((it) => it.id ? db.collection('mailMessages').doc(String(it.id)).delete().catch(() => {}) : Promise.resolve()));
          deleted += list.length;
        }
      }
    } finally {
      try { await client.logout(); } catch {}
    }

    if (deleted > 0) {
      await syncMailbox(db, SAFIRMAIL_PASS.value(), 'delete', true).catch(() => {});
    }
    return { ok: true, deleted };
  }
);

// 7. Folder CRUD (create, rename, delete)
exports.mailManageFolder = onCall(
  {
    region: REGION,
    secrets: [SAFIRMAIL_PASS],
    memory: '256MiB',
    timeoutSeconds: 60
  },
  async (request) => {
    await assertAdmin(request);
    const action = String(request.data?.action || '');
    const path = String(request.data?.path || '').trim().slice(0, 80);
    const newPath = String(request.data?.newPath || '').trim().slice(0, 80);
    if (!path || !['create', 'rename', 'delete'].includes(action)) {
      throw new HttpsError('invalid-argument', 'Geçerli klasör işlemi ve adı girin.');
    }
    if (['inbox', 'sent', 'drafts', 'spam', 'trash'].includes(path.toLowerCase()) && action !== 'create') {
      throw new HttpsError('failed-precondition', 'Sistem klasörleri silinemez veya yeniden adlandırılamaz.');
    }

    const client = createImapClient(SAFIRMAIL_PASS.value());
    try {
      await client.connect();
      if (action === 'create') {
        await client.mailboxCreate(path);
        const fKey = folderKey(path);
        const sp = detectSpecialUse(path, '');
        await db.collection('mailFolders').doc(fKey).set({
          key: fKey, path, name: displayFolderName(path, sp), specialUse: sp,
          messages: 0, unseen: 0, uidValidity: 0, lastUid: 0, updatedAt: new Date().toISOString()
        });
      } else if (action === 'rename') {
        if (!newPath) throw new HttpsError('invalid-argument', 'Yeni klasör adı gerekli.');
        await client.mailboxRename(path, newPath);
      } else if (action === 'delete') {
        await client.mailboxDelete(path);
        await db.collection('mailFolders').doc(folderKey(path)).delete().catch(() => {});
        const snap = await db.collection('mailMessages').where('folder', '==', path).get();
        await Promise.all(snap.docs.map((d) => d.ref.delete()));
      }
    } finally {
      try { await client.logout(); } catch {}
    }

    await syncMailbox(db, SAFIRMAIL_PASS.value(), 'folder', true).catch(() => {});
    return { ok: true };
  }
);

// 8. On-demand attachment download
exports.mailGetAttachment = onCall(
  {
    region: REGION,
    secrets: [SAFIRMAIL_PASS],
    memory: '512MiB',
    timeoutSeconds: 60
  },
  async (request) => {
    await assertAdmin(request);
    const folder = String(request.data?.folder || '');
    const uid = Number(request.data?.uid || 0);
    const index = Number(request.data?.index ?? -1);
    const filename = String(request.data?.filename || '');
    if (!folder || !uid) {
      throw new HttpsError('invalid-argument', 'Klasör ve ileti UID bilgisi gerekli.');
    }

    const client = createImapClient(SAFIRMAIL_PASS.value());
    try {
      await client.connect();
      const lock = await client.getMailboxLock(folder);
      try {
        const rawMsg = await client.fetchOne(String(uid), { uid: true, source: true }, { uid: true });
        if (!rawMsg || !rawMsg.source) throw new HttpsError('not-found', 'İleti sunucuda bulunamadı.');
        const parsed = await simpleParser(rawMsg.source);
        const atts = parsed.attachments || [];
        const target = (index >= 0 && atts[index]) || atts.find((a) => a.filename === filename);
        if (!target) throw new HttpsError('not-found', 'Ek dosya bulunamadı.');
        if (target.content.length > 12 * 1024 * 1024) {
          throw new HttpsError('resource-exhausted', 'Ek dosya 12 MB tarayıcı indirme limitini aşıyor; Natro Webmail üzerinden indirebilirsiniz.');
        }
        return {
          filename: target.filename || `ek-${index + 1}`,
          contentType: target.contentType || 'application/octet-stream',
          contentBase64: target.content.toString('base64')
        };
      } finally {
        lock.release();
      }
    } finally {
      try { await client.logout(); } catch {}
    }
  }
);

// 9. Test IMAP + SMTP connectivity and return mailbox quota
exports.mailTestConnection = onCall(
  {
    region: REGION,
    secrets: [SAFIRMAIL_PASS],
    memory: '256MiB',
    timeoutSeconds: 45
  },
  async (request) => {
    await assertAdmin(request);
    const pass = SAFIRMAIL_PASS.value();
    const client = createImapClient(pass);
    const smtp = createSmtpTransport(pass);
    let quota = null;
    let folderCount = 0;
    try {
      await client.connect();
      const list = await client.list();
      folderCount = list.length;
      quota = await fetchQuotaSafe(client);
    } finally {
      try { await client.logout(); } catch {}
    }
    await smtp.verify();
    return { ok: true, host: MAIL_HOST, imapPort: IMAP_PORT, smtpPort: SMTP_PORT, account: MAIL_USER, folderCount, quota };
  }
);
