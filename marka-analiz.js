(() => {
  'use strict';

  const form = document.getElementById('maForm');
  const brandInput = document.getElementById('maBrand');
  const typeSelect = document.getElementById('maType');
  const compareInput = document.getElementById('maCompare');
  const presetsEl = document.getElementById('maPresets');
  const niceGridEl = document.getElementById('maNiceGrid');
  const selectedLabel = document.getElementById('maSelectedLabel');
  const resetBtn = document.getElementById('maResetBtn');

  const outTitle = document.getElementById('maOutTitle');
  const scorePill = document.getElementById('maScorePill');
  const emptyEl = document.getElementById('maEmpty');
  const resultsEl = document.getElementById('maResults');
  const factorsEl = document.getElementById('maFactors');
  const variantsEl = document.getElementById('maVariants');
  const tmviewLink = document.getElementById('maTmviewLink');
  const sendBtn = document.getElementById('maSendBtn');
  const toastEl = document.querySelector('[data-toast]');

  if (!form || !brandInput || !niceGridEl) return;

  const PRESETS = [
    { key: 'tekstil', label: 'Tekstil (24,25,35)', classes: ['24', '25', '35'] },
    { key: 'gida', label: 'Gıda (29,30,32,35)', classes: ['29', '30', '32', '35'] },
    { key: 'yazilim', label: 'Yazılım (09,38,42)', classes: ['09', '38', '42'] },
    { key: 'restoran', label: 'Kafe (30,43)', classes: ['30', '43'] },
    { key: 'kozmetik', label: 'Kozmetik (03,05,35,44)', classes: ['03', '05', '35', '44'] },
    { key: 'insaat', label: 'İnşaat (19,36,37,42)', classes: ['19', '36', '37', '42'] },
    { key: 'eticaret', label: 'E-ticaret (35,39)', classes: ['35', '39'] }
  ];

  const DESCRIPTIVE = [
    'kahve', 'kafe', 'cafe', 'otel', 'hotel', 'market', 'shop', 'store', 'tekstil',
    'insaat', 'yapi', 'emlak', 'yazilim', 'teknoloji', 'turizm', 'lojistik', 'kargo',
    'gida', 'restoran', 'lokanta', 'firin', 'kozmetik', 'saglik', 'klinik', 'makine',
    'sanayi', 'grup', 'group', 'plus', 'pro', 'global', 'turkiye', 'adana', 'istanbul',
    'ankara', 'izmir', 'mersin', 'kalite', 'ucuz', 'fresh', 'gold', 'star'
  ];

  let selectedClasses = [];
  let toastTimer = null;

  const showToast = (msg) => {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('is-visible'), 2200);
  };

  const toAscii = (str) => String(str || '')
    .replace(/ç/g, 'c').replace(/Ç/g, 'c')
    .replace(/ğ/g, 'g').replace(/Ğ/g, 'g')
    .replace(/ı/g, 'i').replace(/İ/g, 'i').replace(/I/g, 'i')
    .replace(/ö/g, 'o').replace(/Ö/g, 'o')
    .replace(/ş/g, 's').replace(/Ş/g, 's')
    .replace(/ü/g, 'u').replace(/Ü/g, 'u')
    .toLowerCase();

  const toPhonetic = (str) => toAscii(str)
    .replace(/[^a-z0-9]/g, '')
    .replace(/ph/g, 'f')
    .replace(/ch/g, 'c')
    .replace(/sh/g, 's')
    .replace(/ck/g, 'k')
    .replace(/qu/g, 'k')
    .replace(/w/g, 'v')
    .replace(/q/g, 'k')
    .replace(/x/g, 'ks')
    .replace(/c/g, 'k')
    .replace(/z/g, 's')
    .replace(/y/g, 'i')
    .replace(/(.)\1+/g, '$1');

  const levenshtein = (a, b) => {
    const m = a.length, n = b.length;
    if (!m) return n;
    if (!n) return m;
    const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
    for (let i = 0; i <= m; i++) dp[i][0] = i;
    for (let j = 0; j <= n; j++) dp[0][j] = j;
    for (let i = 1; i <= m; i++) {
      for (let j = 1; j <= n; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
      }
    }
    return dp[m][n];
  };

  const simPct = (a, b) => {
    const maxLen = Math.max(a.length, b.length);
    if (!maxLen) return 0;
    return Math.round(((maxLen - levenshtein(a, b)) / maxLen) * 100);
  };

  const buildVariants = (raw) => {
    const clean = raw.trim().replace(/\s+/g, ' ');
    const ascii = toAscii(clean);
    const out = new Set([clean, ascii]);
    if (clean.includes(' ')) {
      out.add(clean.replace(/\s+/g, ''));
      out.add(ascii.replace(/\s+/g, ''));
    }
    [['k', 'c'], ['c', 'k'], ['s', 'z'], ['f', 'ph'], ['v', 'w']].forEach(([from, to]) => {
      if (ascii.includes(from) && out.size < 8) out.add(ascii.replace(from, to));
    });
    return [...out].filter(Boolean).slice(0, 8);
  };

  const renderNicePicker = () => {
    if (selectedLabel) {
      selectedLabel.textContent = selectedClasses.length ? selectedClasses.join(', ') : 'Seçilmedi';
    }
    niceGridEl.replaceChildren(...Array.from({ length: 45 }, (_, i) => {
      const code = String(i + 1).padStart(2, '0');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `ma-cls-btn${selectedClasses.includes(code) ? ' is-selected' : ''}`;
      btn.textContent = code;
      btn.setAttribute('aria-pressed', String(selectedClasses.includes(code)));
      btn.addEventListener('click', () => {
        selectedClasses = selectedClasses.includes(code)
          ? selectedClasses.filter((c) => c !== code)
          : [...selectedClasses, code].sort();
        renderNicePicker();
      });
      return btn;
    }));
  };

  if (presetsEl) {
    presetsEl.replaceChildren(...PRESETS.map((p) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'nice-chip';
      btn.textContent = p.label;
      btn.addEventListener('click', () => {
        selectedClasses = [...new Set([...selectedClasses, ...p.classes])].sort();
        renderNicePicker();
      });
      return btn;
    }));
  }

  const runAnalysis = () => {
    const brand = brandInput.value.trim();
    if (brand.length < 2) {
      brandInput.focus();
      showToast('Lütfen en az 2 karakterlik bir marka adı yazın.');
      return;
    }
    const compare = compareInput ? compareInput.value.trim() : '';
    const markType = typeSelect ? typeSelect.value : 'Kelime Markası';
    const bAscii = toAscii(brand).replace(/\s+/g, '');
    const bWords = toAscii(brand).split(/\s+/).filter(Boolean);
    const hits = DESCRIPTIVE.filter((d) => bWords.includes(d));

    const visualPct = compare ? simPct(bAscii, toAscii(compare).replace(/\s+/g, '')) : null;
    const phonePct = compare ? simPct(toPhonetic(brand), toPhonetic(compare)) : null;

    let riskPoints = 20;
    const factors = [];

    if (compare) {
      const vLevel = visualPct >= 75 ? 'err' : visualPct >= 50 ? 'warn' : 'ok';
      if (visualPct >= 75) riskPoints += 35;
      else if (visualPct >= 50) riskPoints += 18;
      factors.push({ title: '01 · Görsel / Yazım Benzerliği', badge: `%${visualPct}`, tone: vLevel, note: visualPct >= 75 ? 'Yüksek yazım yakınlığı — ret/itiraz riski belirgindir.' : visualPct >= 50 ? 'Orta düzey yazım yakınlığı — mal/hizmet kapsamı kritik.' : 'Yazım yönünden belirgin farklılık gözleniyor.' });

      const pLevel = phonePct >= 75 ? 'err' : phonePct >= 50 ? 'warn' : 'ok';
      if (phonePct >= 75) riskPoints += 30;
      else if (phonePct >= 50) riskPoints += 15;
      factors.push({ title: '02 · İşitsel / Fonetik Benzerlik', badge: `%${phonePct}`, tone: pLevel, note: phonePct >= 75 ? 'Türkçe okunuşları birbirine çok yakın (SMK m. 6/1).' : phonePct >= 50 ? 'Kısmi ses benzerliği mevcut; vurgulu hece kontrol edilmeli.' : 'İşitsel yönden ayrışma güçlü görünüyor.' });
    } else {
      factors.push({ title: '01 · Görsel / Yazım Benzerliği', badge: 'Sicil Gerekli', tone: 'neutral', note: 'Karşılaştırılacak rakip marka girilmedi. TÜRKPATENT ve TMview’de aşağıdaki varyasyonları tarayın.' });
      factors.push({ title: '02 · İşitsel / Fonetik Benzerlik', badge: 'Sicil Gerekli', tone: 'neutral', note: 'Okunuş varyasyonları otomatik üretildi; resmi sicilde çapraz kontrol önerilir.' });
    }

    const absTone = brand.length <= 3 ? 'warn' : hits.length > 0 ? 'warn' : 'ok';
    if (brand.length <= 3 || hits.length > 0) riskPoints += 20;
    factors.push({
      title: '03 · Ayırt Edicilik (SMK m. 5/1-c)',
      badge: hits.length > 0 ? 'Uyarı' : brand.length <= 3 ? 'Kısa İşaret' : 'Uygun',
      tone: absTone,
      note: hits.length > 0 ? `Tanımlayıcı / yer adı ifadesi (${hits.slice(0, 3).join(', ')}) içeriyor; özgün ek unsur veya logo önerilir.` : brand.length <= 3 ? 'Çok kısa işaretlerde logo kompozisyonu belirleyici olur.' : 'Yaygın tanımlayıcı ifade tespit edilmedi.'
    });

    const classTone = selectedClasses.length === 0 ? 'warn' : selectedClasses.length <= 4 ? 'ok' : 'neutral';
    if (selectedClasses.length === 0) riskPoints += 10;
    factors.push({
      title: '04 · Nice Sınıf Kapsamı',
      badge: selectedClasses.length ? `${selectedClasses.length} Sınıf` : 'Seçilmedi',
      tone: classTone,
      note: selectedClasses.length ? `Seçili sınıflar: ${selectedClasses.join(', ')}. Perakende/e-ticaret faaliyeti varsa 35. sınıfı değerlendirin.` : 'Doğru benzerlik incelemesi için 1–45 arasından faaliyet sınıflarınızı seçin.'
    });

    riskPoints = Math.min(98, riskPoints);
    const overallTone = riskPoints >= 70 ? 'err' : riskPoints >= 40 ? 'warn' : 'ok';
    const overallText = riskPoints >= 70 ? 'Yüksek Ön Risk' : riskPoints >= 40 ? 'Orta Ön Risk' : 'Düşük Ön Risk';
    factors.push({
      title: '05 · Önerilen Başvuru Stratejisi',
      badge: markType,
      tone: 'neutral',
      note: overallTone === 'err'
        ? 'Başvuru öncesi isimde değişiklik veya vekil ile detaylı hükümsüzlük/benzerlik incelemesi önerilir.'
        : hits.length > 0
          ? 'Kelime tek başına riskli olabileceğinden ayırt edici logo + kelime başvurusu değerlendirilebilir.'
          : 'TÜRKPATENT / TMview taramasında benzer kayıt yoksa EPATS başvurusu planlanabilir.'
    });

    if (outTitle) outTitle.textContent = `“${brand}” Ön Analiz Raporu`;
    if (scorePill) {
      scorePill.textContent = `${overallText}`;
      scorePill.className = `ma-score-pill ma-tone--${overallTone}`;
    }

    if (factorsEl) {
      factorsEl.replaceChildren(...factors.map((f) => {
        const card = document.createElement('div');
        card.className = 'ma-factor';
        const top = document.createElement('div');
        top.className = 'ma-factor__top';
        const t = document.createElement('strong');
        t.textContent = f.title;
        const b = document.createElement('span');
        b.className = `ma-badge ma-tone--${f.tone}`;
        b.textContent = f.badge;
        top.appendChild(t); top.appendChild(b);
        const p = document.createElement('p');
        p.textContent = f.note;
        card.appendChild(top); card.appendChild(p);
        return card;
      }));
    }

    if (variantsEl) {
      variantsEl.replaceChildren(...buildVariants(brand).map((v) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'variant-chip';
        btn.textContent = v;
        btn.addEventListener('click', async () => {
          try { await navigator.clipboard.writeText(v); } catch {}
          showToast(`“${v}” kopyalandı.`);
        });
        return btn;
      }));
    }

    if (tmviewLink) {
      const criteria = encodeURIComponent(JSON.stringify({ tmName: brand }));
      tmviewLink.setAttribute('href', `https://www.tmdn.org/tmview/#/tmview/results?page=1&pageSize=30&criteria=C&basicSearch=${encodeURIComponent(brand)}`);
      void criteria;
    }

    if (sendBtn) {
      const qs = new URLSearchParams({
        konu: 'marka',
        hizmet: 'Marka Ön Araştırma ve Analiz',
        marka: brand + (selectedClasses.length ? ` (Sınıf: ${selectedClasses.join(', ')})` : ''),
        sektor: 'genel'
      });
      sendBtn.setAttribute('href', `./iletisim.html?${qs.toString()}`);
    }

    if (emptyEl) emptyEl.hidden = true;
    if (resultsEl) resultsEl.hidden = false;
  };

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    runAnalysis();
  });

  resetBtn?.addEventListener('click', () => {
    form.reset();
    selectedClasses = [];
    renderNicePicker();
    if (emptyEl) emptyEl.hidden = false;
    if (resultsEl) resultsEl.hidden = true;
    if (outTitle) outTitle.textContent = 'Analiz Sonucu Bekleniyor';
    if (scorePill) { scorePill.textContent = '—'; scorePill.className = 'ma-score-pill'; }
  });

  renderNicePicker();

  const qs = new URLSearchParams(window.location.search);
  const qMarka = qs.get('marka');
  if (qMarka) {
    brandInput.value = qMarka;
    runAnalysis();
  }
})();
