#!/usr/bin/env node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const SITE_ID = process.env.FIREBASE_HOSTING_SITE || 'markapatent-68356';
const KEEP_COUNT = Math.max(1, Number(process.env.HOSTING_KEEP_COUNT || 5));
const DRY_RUN = process.argv.includes('--dry-run');

function loadAccessToken() {
  if (process.env.GOOGLE_ACCESS_TOKEN) return process.env.GOOGLE_ACCESS_TOKEN;
  const cfgPath = path.join(os.homedir(), '.config', 'configstore', 'firebase-tools.json');
  if (!fs.existsSync(cfgPath)) {
    throw new Error(`Firebase CLI token file not found: ${cfgPath}. Run "firebase login" first.`);
  }
  const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
  const token = cfg?.tokens?.access_token;
  if (!token) {
    throw new Error('No access_token found in firebase-tools.json. Run "firebase login" first.');
  }
  return token;
}

async function fetchJson(url, options = {}) {
  const res = await fetch(url, options);
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} for ${url}: ${text.slice(0, 300)}`);
  }
  return text ? JSON.parse(text) : {};
}

async function main() {
  const token = loadAccessToken();
  const headers = { Authorization: `Bearer ${token}` };
  const base = `https://firebasehosting.googleapis.com/v1beta1/sites/${SITE_ID}`;

  // Identify the currently active live release version so it is never deleted
  let liveVersionName = null;
  try {
    const releases = await fetchJson(`${base}/channels/live/releases?pageSize=1`, { headers });
    liveVersionName = releases?.releases?.[0]?.version?.name || null;
  } catch (err) {
    console.warn('Could not read live release:', err.message);
  }

  // Paginate through all hosting versions
  const versions = [];
  let pageToken = '';
  do {
    const url = `${base}/versions?pageSize=100${pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ''}`;
    const data = await fetchJson(url, { headers });
    if (Array.isArray(data.versions)) versions.push(...data.versions);
    pageToken = data.nextPageToken || '';
  } while (pageToken);

  const finalized = versions
    .filter((v) => v.status === 'FINALIZED' || v.status === 'CREATED')
    .sort((a, b) => new Date(b.createTime).getTime() - new Date(a.createTime).getTime());

  const keepSet = new Set(finalized.slice(0, KEEP_COUNT).map((v) => v.name));
  if (liveVersionName) keepSet.add(liveVersionName);

  const toDelete = finalized.filter((v) => !keepSet.has(v.name));
  console.log(`Site: ${SITE_ID} | Total non-deleted: ${finalized.length} | Keeping: ${keepSet.size} | Deleting: ${toDelete.length}`);

  for (const v of toDelete) {
    const shortId = v.name.split('/').pop();
    if (DRY_RUN) {
      console.log(`[dry-run] would delete version ${shortId} (${v.createTime})`);
      continue;
    }
    await fetchJson(`https://firebasehosting.googleapis.com/v1beta1/${v.name}`, {
      method: 'DELETE',
      headers
    });
    console.log(`Deleted version ${shortId} (${v.createTime})`);
  }
}

main().catch((err) => {
  console.error('Cleanup failed:', err.message);
  process.exit(1);
});
