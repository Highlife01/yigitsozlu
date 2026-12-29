/* Step-by-step Trademark Application Workflow (6769 s. SMK / TÜRKPATENT EPATS) */

export const TM_STEPS = [
  {
    num: 1,
    key: "on_arastirma",
    short: "Ön Araştırma",
    title: "Başvuru & Ön Araştırma",
    law: "SMK m. 5–6",
    desc: "Benzerlik taraması, ayırt edicilik kontrolü ve Nice sınıflarının netleştirilmesi.",
    checks: [
      { id: "c1_sim", label: "TÜRKPATENT benzerlik ve fonetik ön araştırması yapıldı" },
      { id: "c1_abs", label: "Mutlak ret nedenleri (SMK m. 5) değerlendirildi" },
      { id: "c1_nice", label: "Nice sınıfları ve mal/hizmet listesi müvekkil ile teyit edildi" },
      { id: "c1_poa", label: "Başvuru sahibi bilgileri ve vekaletname alındı" }
    ]
  },
  {
    num: 2,
    key: "evrak_harc",
    short: "Evrak & Harç",
    title: "Evrak & Harç Hazırlığı",
    law: "EPATS Hazırlık",
    desc: "Logo/örnek dosyası, rüçhan belgeleri, resmi harç teklifi ve ödeme onayı.",
    checks: [
      { id: "c2_draft", label: "EPATS başvuru formu taslağı oluşturuldu" },
      { id: "c2_quote", label: "Harç ve vekalet ücreti dökümü müvekkile iletildi" },
      { id: "c2_paid", label: "Resmi harç ve vekalet ödemesi tahsil edildi" },
      { id: "c2_ok", label: "Müvekkilden son başvuru onayı alındı" }
    ]
  },
  {
    num: 3,
    key: "basvuru_yapildi",
    short: "EPATS Başvuru",
    title: "EPATS Başvurusu Yapıldı",
    law: "SMK m. 11",
    desc: "TÜRKPATENT başvuru numarası ve öncelik/koruma tarihinin alınması.",
    checks: [
      { id: "c3_filed", label: "EPATS üzerinden resmi başvuru gönderildi" },
      { id: "c3_receipt", label: "Başvuru alındı belgesi / dekont arşivlendi" },
      { id: "c3_notify", label: "Başvuru numarası müvekkile bildirildi" }
    ]
  },
  {
    num: 4,
    key: "kurum_inceleme",
    short: "Kurum İnceleme",
    title: "Şekli & Mutlak Ret İncelemesi",
    law: "SMK m. 15",
    desc: "Kurum incelemesi, varsa eksiklik/ret tebliği ve +2 ay itiraz süresi takibi.",
    checks: [
      { id: "c4_formal", label: "Şekli eksiklik kontrolü takip edildi" },
      { id: "c4_absres", label: "Mutlak ret inceleme sonucu sisteme işlendi" },
      { id: "c4_reply", label: "Varsa ret / eksiklik itirazı 2 aylık sürede verildi" }
    ]
  },
  {
    num: 5,
    key: "bulten_yayimi",
    short: "Bülten (2 Ay)",
    title: "Resmi Marka Bülteni Yayımı",
    law: "SMK m. 16 & m. 18",
    desc: "Bültende yayım ve üçüncü kişilerin 2 aylık itiraz süresinin izlenmesi.",
    checks: [
      { id: "c5_pub", label: "Bülten yayımı doğrulandı ve müvekkile bildirildi" },
      { id: "c5_cal", label: "2 aylık itiraz bitiş tarihi takvime işlendi" },
      { id: "c5_opp", label: "Varsa itirazlara karşı görüş / kullanım ispatı verildi" }
    ]
  },
  {
    num: 6,
    key: "tescil_tamam",
    short: "Tescil & 10 Yıl",
    title: "Tescil, Belge & Koruma",
    law: "SMK m. 22–23 & 26",
    desc: "Tescil ücreti, belge teslimi, 5 yıl kullanım kontrolü ve 10 yıl yenileme.",
    checks: [
      { id: "c6_fee", label: "Tescil belgesi ücreti süresi içinde ödendi" },
      { id: "c6_cert", label: "Tescil belgesi müvekkile teslim edildi" },
      { id: "c6_renew", label: "5 yıl kullanım ve 10 yıl yenileme tarihleri takvime eklendi" }
    ]
  }
];

export const MARK_TYPES = [
  "Kelime Markası",
  "Şekil / Logo",
  "Kelime + Şekil",
  "Slogan",
  "3 Boyutlu",
  "Ses / Diğer"
];

export const SECTOR_PRESETS = [
  { key: "tekstil", label: "Tekstil (24, 25, 35)", classes: ["24", "25", "35"] },
  { key: "gida", label: "Gıda (29, 30, 32, 35)", classes: ["29", "30", "32", "35"] },
  { key: "yazilim", label: "Yazılım (09, 38, 42)", classes: ["09", "38", "42"] },
  { key: "restoran", label: "Kafe/Restoran (30, 43)", classes: ["30", "43"] },
  { key: "kozmetik", label: "Kozmetik (03, 05, 35, 44)", classes: ["03", "05", "35", "44"] },
  { key: "insaat", label: "İnşaat (19, 36, 37, 42)", classes: ["19", "36", "37", "42"] },
  { key: "makine", label: "Makine (07, 11, 35, 37)", classes: ["07", "11", "35", "37"] },
  { key: "eticaret", label: "E-ticaret (35, 39)", classes: ["35", "39"] }
];

const ALL_CLASSES = Array.from({ length: 45 }, (_, i) => String(i + 1).padStart(2, "0"));

export function addMonthsIso(isoDate, months) {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}/.test(isoDate)) return "";
  const [y, m, d] = String(isoDate).slice(0, 10).split("-").map(Number);
  const dt = new Date(y, m - 1 + months, d);
  // Handle month-end clamping (e.g., Dec 31 + 2 mo -> Feb 28/29)
  if (dt.getDate() !== d) dt.setDate(0);
  const yyyy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, "0");
  const dd = String(dt.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export function addYearsIso(isoDate, years) {
  return addMonthsIso(isoDate, years * 12);
}

export function totalChecksCount() {
  return TM_STEPS.reduce((s, st) => s + st.checks.length, 0);
}

export function calcAppProgress(app) {
  const checks = app?.checklist || {};
  const total = totalChecksCount();
  const done = TM_STEPS.reduce((s, st) => s + st.checks.filter((c) => checks[c.id]).length, 0);
  return { done, total, pct: Math.round((done / Math.max(1, total)) * 100) };
}

export function stepChecksDone(app, stepNum) {
  const st = TM_STEPS.find((x) => x.num === stepNum);
  if (!st) return false;
  const checks = app?.checklist || {};
  return st.checks.every((c) => Boolean(checks[c.id]));
}

export function getAppCriticalDate(app, daysFromToday) {
  const candidates = [];
  if (app.examNoticeDate && ["Kısmi Ret", "Ret Kararı", "Eksiklik Bildirimi"].includes(app.examResult)) {
    candidates.push({ label: "Ret İtiraz Son Günü", date: addMonthsIso(app.examNoticeDate, 2), law: "SMK m. 15" });
  }
  if (app.publicationDate) {
    const oppEnd = addMonthsIso(app.publicationDate, 2);
    if (Number(app.currentStep || 1) <= 5) {
      candidates.push({ label: "Bülten İtiraz Bitiş", date: oppEnd, law: "SMK m. 18" });
    }
  }
  if (app.registrationFeeDeadline && app.registrationFeeStatus !== "Ödendi" && Number(app.currentStep || 1) === 6) {
    candidates.push({ label: "Tescil Ücreti Son Gün", date: app.registrationFeeDeadline, law: "SMK m. 22" });
  }
  if (app.filingDate) {
    candidates.push({ label: "5 Yıl Kullanım Kontrolü", date: addYearsIso(app.filingDate, 5), law: "SMK m. 26" });
    candidates.push({ label: "10 Yıl Yenileme", date: addYearsIso(app.filingDate, 10), law: "SMK m. 23" });
  }
  return candidates
    .map((c) => ({ ...c, days: daysFromToday(c.date) }))
    .filter((c) => c.days !== null)
    .sort((a, b) => a.days - b.days);
}

export function makeSeedApplications(dateOffset) {
  return [
    {
      id: "tm-seed-1",
      ref: "MB-2601",
      brandName: "Örnek Marka — Çukurova Roastery",
      markType: "Kelime + Şekil",
      clientName: "Örnek Çukurova Gıda Ltd.",
      clientContact: "0500 000 00 01",
      clientTaxId: "",
      clientCity: "Adana",
      classes: ["30", "35", "43"],
      goodsSummary: "Kahve, unlu mamuller, perakende satış ve kafe hizmetleri.",
      currentStep: 5,
      priority: "urgent",
      officialFee: 6800,
      attorneyFee: 14500,
      includeVat: true,
      feeStatus: "Tahsil Edildi",
      hasPriorityClaim: false,
      priorityDetails: "",
      logoRef: "cukurova-roastery-logo-v2.png",
      filingNo: "2026/001428",
      filingDate: dateOffset(-95),
      filingTime: "10:42",
      epatsRef: "EPATS-2026-991",
      examResult: "Kabul (Bültene Sevk)",
      examNoticeDate: "",
      bulletinNo: "2026/492",
      publicationDate: dateOffset(-42),
      oppositionStatus: "İtiraz Yok",
      opponentInfo: "",
      registrationNo: "",
      registrationDate: "",
      registrationFeeDeadline: "",
      registrationFeeStatus: "Bekliyor",
      certDeliveredDate: "",
      checklist: {
        c1_sim: true, c1_abs: true, c1_nice: true, c1_poa: true,
        c2_draft: true, c2_quote: true, c2_paid: true, c2_ok: true,
        c3_filed: true, c3_receipt: true, c3_notify: true,
        c4_formal: true, c4_absres: true, c4_reply: true,
        c5_pub: true, c5_cal: true
      },
      timeline: [
        { at: `${dateOffset(-95)} 10:42`, actor: "Örnek Sistem", text: "EPATS başvurusu tamamlandı (2026/001428)." },
        { at: `${dateOffset(-42)} 09:00`, actor: "Örnek Sistem", text: "2026/492 sayılı Resmi Marka Bülteni’nde yayımlandı." }
      ],
      notes: "Bülten itiraz bitiş tarihi yaklaşıyor (örnek kayıt).",
      createdAt: dateOffset(-102)
    },
    {
      id: "tm-seed-2",
      ref: "MB-2602",
      brandName: "Örnek Marka — TorosSoft Cloud",
      markType: "Kelime Markası",
      clientName: "Örnek Seyhan Yazılım A.Ş.",
      clientContact: "0500 000 00 05",
      clientTaxId: "",
      clientCity: "Adana",
      classes: ["09", "38", "42"],
      goodsSummary: "Bilgisayar yazılımı, iletişim hizmetleri ve SaaS platform geliştirme.",
      currentStep: 2,
      priority: "normal",
      officialFee: 6800,
      attorneyFee: 16000,
      includeVat: true,
      feeStatus: "Bekliyor",
      hasPriorityClaim: false,
      priorityDetails: "",
      logoRef: "",
      filingNo: "",
      filingDate: "",
      filingTime: "",
      epatsRef: "",
      examResult: "Bekleniyor",
      examNoticeDate: "",
      bulletinNo: "",
      publicationDate: "",
      oppositionStatus: "İtiraz Yok",
      opponentInfo: "",
      registrationNo: "",
      registrationDate: "",
      registrationFeeDeadline: "",
      registrationFeeStatus: "Bekliyor",
      certDeliveredDate: "",
      checklist: {
        c1_sim: true, c1_abs: true, c1_nice: true, c1_poa: true,
        c2_draft: true, c2_quote: true
      },
      timeline: [
        { at: `${dateOffset(-3)} 14:15`, actor: "Örnek Sistem", text: "Ön araştırma tamamlandı, Evrak & Harç aşamasına geçildi." }
      ],
      notes: "Müvekkil ödeme dekontu bekleniyor (örnek kayıt).",
      createdAt: dateOffset(-6)
    }
  ];
}

export function renderApplicationsList(ctx) {
  const { applications, stepFilter, search, escapeHtml, formatDate, daysFromToday, demoBannerHtml } = ctx;
  const q = String(search || "").trim().toLocaleLowerCase("tr-TR");
  const filtered = applications.filter((a) => {
    const step = Number(a.currentStep || 1);
    if (stepFilter === "urgent") {
      const crits = getAppCriticalDate(a, daysFromToday);
      if (!crits.some((c) => c.days <= 30 && c.days >= -7)) return false;
    } else if (stepFilter !== "all" && step !== Number(stepFilter)) {
      return false;
    }
    if (q) {
      const hay = `${a.ref} ${a.brandName} ${a.clientName} ${a.filingNo} ${a.registrationNo} ${(a.classes || []).join(" ")}`.toLocaleLowerCase("tr-TR");
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const activeCount = applications.filter((a) => Number(a.currentStep || 1) < 6).length;
  const bulletinCount = applications.filter((a) => Number(a.currentStep || 1) === 5).length;
  const regCount = applications.filter((a) => Number(a.currentStep || 1) === 6).length;
  const urgentCount = applications.filter((a) => getAppCriticalDate(a, daysFromToday).some((c) => c.days <= 30 && c.days >= -14)).length;

  return `
    ${demoBannerHtml()}
    <div class="page-head">
      <div>
        <h1>Marka Başvuruları (Adım Adım Yönetim)</h1>
        <p>6769 sayılı SMK &amp; EPATS yaşam döngüsüne göre 6 aşamalı kontrol listesi, otomatik yasal süreler ve işlem geçmişi.</p>
      </div>
      <div class="head-actions">
        <button type="button" class="btn btn-outline btn-sm" id="exportAppsCsv">CSV İndir</button>
        <button type="button" class="btn btn-gold btn-sm" id="newTmAppBtn">+ Yeni Marka Başvurusu</button>
      </div>
    </div>

    <div class="kpi-grid">
      <div class="card kpi" data-tm-filter="all"><div class="kpi-label">Aktif Başvuru</div><div class="kpi-val">${activeCount}</div><span class="kpi-delta">Toplam ${applications.length} kayıt</span></div>
      <div class="card kpi gold" data-tm-filter="urgent"><div class="kpi-label">Kritik Süre (≤ 30 Gün)</div><div class="kpi-val">${urgentCount}</div><span class="kpi-delta warn">İtiraz, ret ve yenileme</span></div>
      <div class="card kpi teal" data-tm-filter="5"><div class="kpi-label">Bülten Takibinde</div><div class="kpi-val">${bulletinCount}</div><span class="kpi-delta">SMK m. 18 (2 ay)</span></div>
      <div class="card kpi green" data-tm-filter="6"><div class="kpi-label">Tescil Tamamlandı</div><div class="kpi-val">${regCount}</div><span class="kpi-delta">10 yıl koruma</span></div>
    </div>

    <div class="card">
      <div class="toolbar">
        <input class="input" id="tmSearchInput" placeholder="Marka adı, ref, başvuru no veya müvekkil ara…" value="${escapeHtml(search)}">
        <div class="range-pills">
          <button type="button" class="r-pill ${stepFilter === "all" ? "active" : ""}" data-tm-filter="all">Tümü (${applications.length})</button>
          ${TM_STEPS.map((st) => {
            const cnt = applications.filter((a) => Number(a.currentStep || 1) === st.num).length;
            return `<button type="button" class="r-pill ${String(stepFilter) === String(st.num) ? "active" : ""}" data-tm-filter="${st.num}">${st.num}. ${st.short} (${cnt})</button>`;
          }).join("")}
          <button type="button" class="r-pill ${stepFilter === "urgent" ? "active" : ""}" data-tm-filter="urgent">Kritik</button>
        </div>
      </div>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Ref / Marka</th>
              <th>Müvekkil</th>
              <th>Tür / Sınıf</th>
              <th>İlerleme (6 Adım)</th>
              <th>Kritik Süre</th>
              <th>İşlem</th>
            </tr>
          </thead>
          <tbody>
            ${filtered.map((a) => {
              const cur = Number(a.currentStep || 1);
              const stepMeta = TM_STEPS[cur - 1] || TM_STEPS[0];
              const prog = calcAppProgress(a);
              const crits = getAppCriticalDate(a, daysFromToday);
              const nextCrit = crits.find((c) => c.days >= -30) || crits[0] || null;
              const badge = !nextCrit ? "pill-muted" : nextCrit.days < 0 ? "pill-red" : nextCrit.days <= 30 ? "pill-gold" : "pill-green";
              return `<tr>
                <td>
                  <button type="button" style="border:0;background:transparent;padding:0;text-align:left;color:var(--petrol);font-weight:700;cursor:pointer;" data-open-tm="${escapeHtml(a.id)}">${escapeHtml(a.brandName)}</button>
                  <div class="mono" style="font-size:11px;color:var(--muted);">${escapeHtml(a.ref)}${a.filingNo ? ` • ${escapeHtml(a.filingNo)}` : ""}</div>
                </td>
                <td>${escapeHtml(a.clientName)}<div style="font-size:11px;color:var(--muted);">${escapeHtml(a.clientCity || "")}</div></td>
                <td class="nowrap">
                  <span style="font-size:12px;font-weight:600;">${escapeHtml(a.markType)}</span>
                  <div class="mono" style="font-size:11px;color:var(--muted);">Sınıf: ${escapeHtml((a.classes || []).join(", ") || "Belirlenecek")}</div>
                </td>
                <td>
                  <div class="mini-stepper" aria-label="Adım ${cur}/6">
                    ${TM_STEPS.map((st) => `<span class="mini-dot ${st.num < cur ? "done" : st.num === cur ? "curr" : ""}" title="${st.num}. ${st.short}"></span>`).join("")}
                  </div>
                  <div style="font-size:11.5px;margin-top:4px;font-weight:600;color:var(--ink-2);">${cur}/6 ${escapeHtml(stepMeta.short)} <span class="mono" style="color:var(--teal);">(${prog.pct}%)</span></div>
                </td>
                <td>
                  ${nextCrit ? `<span class="pill ${badge}">${escapeHtml(nextCrit.label)}: ${nextCrit.days < 0 ? `${Math.abs(nextCrit.days)}g geçti` : `${nextCrit.days}g`}</span><div class="mono" style="font-size:10.5px;color:var(--muted);margin-top:2px;">${escapeHtml(formatDate(nextCrit.date))}</div>` : `<span class="pill pill-muted">Tarih bekleniyor</span>`}
                </td>
                <td class="td-actions">
                  <button type="button" class="btn btn-dark btn-sm" data-open-tm="${escapeHtml(a.id)}">Yönet →</button>
                </td>
              </tr>`;
            }).join("") || `<tr><td colspan="6" class="empty">Kayıtlı marka başvurusu bulunamadı. Yeni bir süreç başlatmak için <strong>+ Yeni Marka Başvurusu</strong> düğmesini veya Gelen Kutusu’ndan <strong>Marka Başvurusu Başlat</strong> seçeneğini kullanın.</td></tr>`}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

export function renderApplicationDetail(ctx) {
  const { app, viewStep, escapeHtml, formatDate, daysFromToday, money, vatRate, phoneClean } = ctx;
  const curStep = Number(app.currentStep || 1);
  const activeStep = Math.min(6, Math.max(1, Number(viewStep || curStep)));
  const stepMeta = TM_STEPS[activeStep - 1];
  const prog = calcAppProgress(app);
  const crits = getAppCriticalDate(app, daysFromToday);
  const official = Number(app.officialFee || 0);
  const attorney = Number(app.attorneyFee || 0);
  const vat = app.includeVat ? attorney * (Number(vatRate || 20) / 100) : 0;
  const grand = official + attorney + vat;
  const waNum = phoneClean(app.clientContact);
  const isPhone = waNum.length >= 10 && !String(app.clientContact || "").includes("@");
  const waMsg = `Sayın ${app.clientName}, “${app.brandName}” (${app.filingNo || app.ref}) marka başvurunuz şu an ${curStep}/6 "${TM_STEPS[curStep - 1].short}" aşamasındadır. Detaylı bilgi için ulaşabilirsiniz. — Av. Oğuz Yiğitsözlü`;

  const stepFieldsHtml = (() => {
    if (activeStep === 1) {
      return `
        <div class="form-grid">
          <div class="field full"><label>Marka Adı *</label><input class="input" name="brandName" value="${escapeHtml(app.brandName)}" required></div>
          <div class="field"><label>İşaret Türü</label><select class="select" name="markType">${MARK_TYPES.map((t) => `<option ${app.markType === t ? "selected" : ""}>${t}</option>`).join("")}</select></div>
          <div class="field"><label>Öncelik</label><select class="select" name="priority"><option value="normal" ${app.priority === "normal" ? "selected" : ""}>Normal</option><option value="high" ${app.priority === "high" ? "selected" : ""}>Yüksek</option><option value="urgent" ${app.priority === "urgent" ? "selected" : ""}>Acil</option></select></div>
          <div class="field"><label>Başvuru Sahibi / Firma</label><input class="input" name="clientName" value="${escapeHtml(app.clientName)}" required></div>
          <div class="field"><label>İletişim (Tel / E-posta)</label><input class="input mono" name="clientContact" value="${escapeHtml(app.clientContact)}"></div>
          <div class="field"><label>TC / VKN</label><input class="input mono" name="clientTaxId" value="${escapeHtml(app.clientTaxId || "")}"></div>
          <div class="field"><label>Şehir</label><input class="input" name="clientCity" value="${escapeHtml(app.clientCity || "")}"></div>
          <div class="field full"><label>Nice Sınıfları (virgülle, örn. 09, 35, 42)</label><input class="input mono" name="classes" value="${escapeHtml((app.classes || []).join(", "))}"></div>
          <div class="field full"><label>Mal ve Hizmet Listesi Özeti</label><textarea class="textarea" name="goodsSummary">${escapeHtml(app.goodsSummary || "")}</textarea></div>
        </div>
      `;
    }
    if (activeStep === 2) {
      return `
        <div class="form-grid">
          <div class="field"><label>Resmi Harç (₺)</label><input class="input mono" type="number" min="0" step="0.01" name="officialFee" value="${escapeHtml(official)}"></div>
          <div class="field"><label>Vekalet Ücreti (₺)</label><input class="input mono" type="number" min="0" step="0.01" name="attorneyFee" value="${escapeHtml(attorney)}"></div>
          <div class="field"><label>Ödeme Durumu</label><select class="select" name="feeStatus">${["Bekliyor", "Kısmi", "Tahsil Edildi"].map((s) => `<option ${app.feeStatus === s ? "selected" : ""}>${s}</option>`).join("")}</select></div>
          <div class="field"><label>Logo / Görsel Dosya Referansı</label><input class="input" name="logoRef" value="${escapeHtml(app.logoRef || "")}" placeholder="ör. marka-logo-v1.png"></div>
          <label class="full" style="display:flex;align-items:center;gap:8px;font-size:13px;"><input type="checkbox" name="includeVat" ${app.includeVat ? "checked" : ""} style="width:17px;height:17px;accent-color:var(--petrol);">Vekalet ücretine %${vatRate} KDV ekle</label>
          <label class="full" style="display:flex;align-items:center;gap:8px;font-size:13px;"><input type="checkbox" name="hasPriorityClaim" ${app.hasPriorityClaim ? "checked" : ""} style="width:17px;height:17px;accent-color:var(--petrol);">Rüçhan hakkı talebi var (6 ay Paris Sözleşmesi)</label>
          <div class="field full"><label>Rüçhan Bilgisi (Ülke / Tarih / No)</label><input class="input" name="priorityDetails" value="${escapeHtml(app.priorityDetails || "")}" placeholder="Yoksa boş bırakın"></div>
        </div>
        <div class="fee-summary-box" style="margin-top:12px;">
          <span>Resmi: <strong class="mono">${money(official)}</strong> • Vekalet: <strong class="mono">${money(attorney)}</strong> • KDV: <strong class="mono">${money(vat)}</strong></span>
          <strong>Genel Toplam: <span class="mono">${money(grand)}</span></strong>
        </div>
      `;
    }
    if (activeStep === 3) {
      return `
        <div class="form-grid">
          <div class="field"><label>TÜRKPATENT Başvuru No</label><input class="input mono" name="filingNo" value="${escapeHtml(app.filingNo || "")}" placeholder="2026/001234"></div>
          <div class="field"><label>Başvuru Tarihi (Koruma Başlangıcı)</label><input class="input" type="date" name="filingDate" value="${escapeHtml(app.filingDate || "")}"></div>
          <div class="field"><label>Başvuru Saati</label><input class="input mono" name="filingTime" value="${escapeHtml(app.filingTime || "")}" placeholder="14:30"></div>
          <div class="field"><label>EPATS Referans No</label><input class="input mono" name="epatsRef" value="${escapeHtml(app.epatsRef || "")}"></div>
        </div>
        ${app.filingDate ? `<div class="fee-summary-box" style="margin-top:12px;background:var(--teal-soft);border-color:rgba(15,118,110,0.3);"><span>Otomatik hesaplanan koruma tarihleri:</span><span>5 Yıl Kullanım: <strong class="mono">${formatDate(addYearsIso(app.filingDate, 5))}</strong> • 10 Yıl Yenileme: <strong class="mono">${formatDate(addYearsIso(app.filingDate, 10))}</strong></span></div>` : ""}
      `;
    }
    if (activeStep === 4) {
      const oppEnd = app.examNoticeDate ? addMonthsIso(app.examNoticeDate, 2) : "";
      return `
        <div class="form-grid">
          <div class="field"><label>Şekli &amp; Mutlak Ret Sonucu (SMK m. 5)</label><select class="select" name="examResult">${["Bekleniyor", "Kabul (Bültene Sevk)", "Eksiklik Bildirimi", "Kısmi Ret", "Ret Kararı"].map((r) => `<option ${app.examResult === r ? "selected" : ""}>${r}</option>`).join("")}</select></div>
          <div class="field"><label>Tebligat Tarihi (Ret/Eksiklik varsa)</label><input class="input" type="date" name="examNoticeDate" value="${escapeHtml(app.examNoticeDate || "")}"></div>
        </div>
        ${oppEnd ? `<div class="fee-summary-box" style="margin-top:12px;background:var(--red-soft);border-color:#fca5a5;"><span>SMK m. 15 / Eksiklik itiraz son günü (+2 ay):</span><strong class="mono">${formatDate(oppEnd)}</strong></div>` : ""}
      `;
    }
    if (activeStep === 5) {
      const pubEnd = app.publicationDate ? addMonthsIso(app.publicationDate, 2) : "";
      return `
        <div class="form-grid">
          <div class="field"><label>Resmi Marka Bülteni No</label><input class="input mono" name="bulletinNo" value="${escapeHtml(app.bulletinNo || "")}" placeholder="2026/495"></div>
          <div class="field"><label>Bülten Yayım Tarihi</label><input class="input" type="date" name="publicationDate" value="${escapeHtml(app.publicationDate || "")}"></div>
          <div class="field"><label>Üçüncü Kişi İtiraz Durumu</label><select class="select" name="oppositionStatus">${["İtiraz Yok", "İtiraz Geldi", "Karşı Görüş Verildi", "YİDK Karar Bekliyor"].map((o) => `<option ${app.oppositionStatus === o ? "selected" : ""}>${o}</option>`).join("")}</select></div>
          <div class="field"><label>İtiraz Eden / Özet</label><input class="input" name="opponentInfo" value="${escapeHtml(app.opponentInfo || "")}" placeholder="Varsa firma/dosya no"></div>
        </div>
        ${pubEnd ? `<div class="fee-summary-box" style="margin-top:12px;"><span>SMK m. 18 itiraz süresi son günü (+2 ay):</span><strong class="mono">${formatDate(pubEnd)}</strong></div>` : ""}
      `;
    }
    return `
      <div class="form-grid">
        <div class="field"><label>Tescil Numarası</label><input class="input mono" name="registrationNo" value="${escapeHtml(app.registrationNo || "")}"></div>
        <div class="field"><label>Tescil Karar Tarihi</label><input class="input" type="date" name="registrationDate" value="${escapeHtml(app.registrationDate || "")}"></div>
        <div class="field"><label>Tescil Ücreti Son Günü</label><input class="input" type="date" name="registrationFeeDeadline" value="${escapeHtml(app.registrationFeeDeadline || "")}"></div>
        <div class="field"><label>Tescil Ücreti Durumu</label><select class="select" name="registrationFeeStatus">${["Bekliyor", "Ödendi"].map((s) => `<option ${app.registrationFeeStatus === s ? "selected" : ""}>${s}</option>`).join("")}</select></div>
        <div class="field full"><label>Belge Teslim Tarihi</label><input class="input" type="date" name="certDeliveredDate" value="${escapeHtml(app.certDeliveredDate || "")}"></div>
      </div>
    `;
  })();

  return `
    <div style="margin-bottom:12px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
      <button type="button" class="btn btn-outline btn-sm" id="tmBackToList">← Tüm Marka Başvuruları</button>
      <span class="mono" style="font-size:12px;color:var(--muted);">Dosya Ref: ${escapeHtml(app.ref)}</span>
    </div>

    <div class="tm-hero">
      <div class="tm-hero-top">
        <div>
          <h2>${escapeHtml(app.brandName)}</h2>
          <div class="tm-hero-sub">
            <span>${escapeHtml(app.clientName)}</span>
            <span>• ${escapeHtml(app.markType)}</span>
            ${app.filingNo ? `<span class="mono">• No: ${escapeHtml(app.filingNo)}</span>` : ""}
            ${(app.classes || []).map((c) => `<span class="tm-class-chip">${escapeHtml(c)}</span>`).join("")}
          </div>
        </div>
        <div style="display:flex;gap:7px;flex-wrap:wrap;">
          ${isPhone ? `<a class="btn btn-teal btn-sm" href="https://wa.me/${encodeURIComponent(waNum)}?text=${encodeURIComponent(waMsg)}" target="_blank" rel="noopener noreferrer">WhatsApp</a>` : ""}
          <button type="button" class="btn btn-ghost-light btn-sm" id="tmMakeQuoteBtn">Teklif Oluştur</button>
          <button type="button" class="btn btn-ghost-light btn-sm" id="tmSyncPortfolioBtn">Portföye Aktar</button>
          <button type="button" class="btn btn-gold btn-sm" id="tmPrintBtn">A4 Rapor</button>
          <button type="button" class="btn btn-danger btn-sm" id="tmDeleteBtn">Sil</button>
        </div>
      </div>
      <div class="tm-progress-wrap">
        <span style="font-size:12px;color:#dbe9ec;white-space:nowrap;">Tamamlanma (${prog.done}/${prog.total} kontrol)</span>
        <div class="tm-progress-track"><div class="tm-progress-fill" style="width:${prog.pct}%"></div></div>
        <span class="tm-progress-pct">${prog.pct}%</span>
      </div>
    </div>

    <div class="stepper-bar" role="tablist" aria-label="Marka başvuru adımları">
      ${TM_STEPS.map((st) => {
        const isDone = st.num < curStep || (st.num === 6 && stepChecksDone(app, 6));
        const isCurrent = st.num === curStep;
        const isViewing = st.num === activeStep;
        return `<button type="button" class="step-node ${isDone ? "is-done" : ""} ${isCurrent ? "is-current" : ""} ${isViewing ? "is-viewing" : ""}" data-tm-step="${st.num}">
          <div class="step-node__top">
            <span class="step-node__num">${isDone ? "✓" : st.num}</span>
            <span class="mono" style="font-size:10px;color:var(--muted);">${escapeHtml(st.law)}</span>
          </div>
          <span class="step-node__lbl">${escapeHtml(st.short)}</span>
          <span class="step-node__sub">${isCurrent ? "Aktif Adım" : isDone ? "Tamamlandı" : "Bekliyor"}</span>
        </button>`;
      }).join("")}
    </div>

    <div class="tm-detail-grid">
      <div class="card card-pad">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;margin-bottom:14px;flex-wrap:wrap;">
          <div>
            <span class="pill ${activeStep === curStep ? "pill-gold" : activeStep < curStep ? "pill-green" : "pill-muted"}">Adım ${activeStep} / 6 • ${escapeHtml(stepMeta.law)}</span>
            <h3 style="font-size:18px;color:var(--petrol);margin-top:6px;">${escapeHtml(stepMeta.title)}</h3>
            <p style="font-size:12.5px;color:var(--muted);margin-top:2px;">${escapeHtml(stepMeta.desc)}</p>
          </div>
        </div>

        <form id="tmStepForm" data-step="${activeStep}">
          ${stepFieldsHtml}

          <div style="margin-top:18px;">
            <div style="font-size:12.5px;font-weight:700;color:var(--petrol);margin-bottom:8px;">Bu Adımın Kontrol Listesi</div>
            <div class="checklist-box">
              ${stepMeta.checks.map((c) => {
                const checked = Boolean(app.checklist?.[c.id]);
                return `<label class="check-item ${checked ? "is-checked" : ""}">
                  <input type="checkbox" data-tm-check="${c.id}" ${checked ? "checked" : ""}>
                  <span>${escapeHtml(c.label)}</span>
                </label>`;
              }).join("")}
            </div>
          </div>

          <div class="step-nav-bar">
            <button type="button" class="btn btn-outline btn-sm" id="tmPrevStepBtn" ${activeStep <= 1 ? "disabled" : ""}>← Önceki Adım</button>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="submit" class="btn btn-dark btn-sm">Bu Adımı Kaydet</button>
              ${activeStep < 6 ? `<button type="button" class="btn btn-gold btn-sm" id="tmAdvanceStepBtn">${activeStep >= curStep ? "Kaydet & Sonraki Adıma Geç →" : "Sonraki Adımı Gör →"}</button>` : ""}
            </div>
          </div>
        </form>
      </div>

      <div style="display:grid;gap:16px;">
        <div class="card card-pad">
          <h3 style="font-size:14.5px;color:var(--petrol);margin-bottom:10px;">Otomatik Yasal Süreler</h3>
          <div class="auto-dl-list">
            ${crits.map((c) => {
              const badge = c.days < 0 ? "pill-red" : c.days <= 30 ? "pill-gold" : "pill-green";
              return `<div class="auto-dl-item">
                <div><strong>${escapeHtml(c.label)}</strong><div class="mono" style="font-size:11px;color:var(--muted);">${escapeHtml(formatDate(c.date))} • ${escapeHtml(c.law)}</div></div>
                <div style="display:flex;gap:5px;align-items:center;">
                  <span class="pill ${badge}">${c.days < 0 ? `${Math.abs(c.days)}g geçti` : `${c.days}g`}</span>
                  <button type="button" class="btn btn-outline btn-sm" data-ics-raw="${escapeHtml(`${app.brandName} — ${c.label}`)}" data-ics-date="${escapeHtml(c.date)}" data-ics-note="${escapeHtml(c.law)}">.ics</button>
                </div>
              </div>`;
            }).join("") || `<div style="font-size:12.5px;color:var(--muted);">Başvuru tarihi, tebligat veya bülten yayım tarihi girildiğinde yasal süreler otomatik hesaplanır.</div>`}
          </div>
        </div>

        <div class="card card-pad">
          <h3 style="font-size:14.5px;color:var(--petrol);margin-bottom:8px;">Dosya Notu</h3>
          <form id="tmNoteForm" style="display:grid;gap:8px;">
            <textarea class="textarea" name="notes" rows="3" placeholder="Görüşme notları, özel uyarılar…">${escapeHtml(app.notes || "")}</textarea>
            <div style="display:flex;justify-content:flex-end;"><button type="submit" class="btn btn-outline btn-sm">Notu Kaydet</button></div>
          </form>
        </div>

        <div class="card card-pad">
          <h3 style="font-size:14.5px;color:var(--petrol);margin-bottom:10px;">Adım Geçmişi (${(app.timeline || []).length})</h3>
          <div class="timeline-feed">
            ${(app.timeline || []).slice(0, 20).map((t) => `<div class="tl-entry">${escapeHtml(t.text)}<time>${escapeHtml(t.at)} • ${escapeHtml(t.actor || "")}</time></div>`).join("") || `<div style="font-size:12px;color:var(--muted);">Henüz işlem kaydı yok.</div>`}
          </div>
        </div>
      </div>
    </div>
  `;
}

export function openNewTrademarkWizard({ openModal, closeModal, onCreate, prefill = null, vatRate = 20, money, escapeHtml }) {
  let step = 1;
  const draft = {
    brandName: prefill?.brandName || "",
    markType: "Kelime + Şekil",
    classes: prefill?.classes || [],
    goodsSummary: prefill?.goodsSummary || "",
    clientName: prefill?.clientName || "",
    clientContact: prefill?.clientContact || "",
    clientTaxId: "",
    clientCity: prefill?.clientCity || "Adana",
    officialFee: 0,
    attorneyFee: 0,
    includeVat: true,
    priority: prefill?.priority || "normal",
    notes: prefill?.notes || ""
  };

  const renderWiz = (box) => {
    const syncDraft = () => {
      const f = box.querySelector("#tmWizForm");
      if (!f) return;
      if (f.brandName) draft.brandName = f.brandName.value.trim();
      if (f.markType) draft.markType = f.markType.value;
      if (f.goodsSummary) draft.goodsSummary = f.goodsSummary.value.trim();
      if (f.clientName) draft.clientName = f.clientName.value.trim();
      if (f.clientContact) draft.clientContact = f.clientContact.value.trim();
      if (f.clientTaxId) draft.clientTaxId = f.clientTaxId.value.trim();
      if (f.clientCity) draft.clientCity = f.clientCity.value.trim();
      if (f.officialFee) draft.officialFee = Number(f.officialFee.value || 0);
      if (f.attorneyFee) draft.attorneyFee = Number(f.attorneyFee.value || 0);
      if (f.includeVat) draft.includeVat = f.includeVat.checked;
      if (f.priority) draft.priority = f.priority.value;
      if (f.notes) draft.notes = f.notes.value.trim();
    };

    const vat = draft.includeVat ? draft.attorneyFee * (Number(vatRate) / 100) : 0;
    const body = box.querySelector("#tmWizBody");
    body.innerHTML = `
      <div class="wizard-tabs">
        <button type="button" class="wizard-tab ${step === 1 ? "active" : ""}" data-wiz-go="1">1. Marka &amp; Sınıflar</button>
        <button type="button" class="wizard-tab ${step === 2 ? "active" : ""}" data-wiz-go="2">2. Başvuru Sahibi</button>
        <button type="button" class="wizard-tab ${step === 3 ? "active" : ""}" data-wiz-go="3">3. Harç &amp; Başlat</button>
      </div>
      <form id="tmWizForm" style="display:grid;gap:12px;">
        ${step === 1 ? `
          <div class="form-grid">
            <div class="field"><label>Marka Adı *</label><input class="input" name="brandName" value="${escapeHtml(draft.brandName)}" placeholder="Örn. Çukurova Roastery" required></div>
            <div class="field"><label>İşaret Türü</label><select class="select" name="markType">${MARK_TYPES.map((t) => `<option ${draft.markType === t ? "selected" : ""}>${t}</option>`).join("")}</select></div>
          </div>
          <div class="field">
            <label>Hızlı Sektör Sınıf Şablonları</label>
            <div style="display:flex;flex-wrap:wrap;gap:5px;">
              ${SECTOR_PRESETS.map((p) => `<button type="button" class="tag-chip" data-preset="${p.key}">${escapeHtml(p.label)}</button>`).join("")}
            </div>
          </div>
          <div class="field">
            <label>Nice Sınıfları (1–45, seçili: <span class="mono">${draft.classes.join(", ") || "yok"}</span>)</label>
            <div class="nice-picker">
              ${ALL_CLASSES.map((c) => `<button type="button" class="nice-pick-btn ${draft.classes.includes(c) ? "selected" : ""}" data-cls="${c}">${c}</button>`).join("")}
            </div>
          </div>
          <div class="field"><label>Mal / Hizmet Özeti</label><textarea class="textarea" name="goodsSummary" rows="2" placeholder="Örn. Kahve, kafe hizmetleri ve perakende satış">${escapeHtml(draft.goodsSummary)}</textarea></div>
        ` : step === 2 ? `
          <div class="form-grid">
            <div class="field"><label>Ad Soyad / Firma Ünvanı *</label><input class="input" name="clientName" value="${escapeHtml(draft.clientName)}" required></div>
            <div class="field"><label>Telefon veya E-posta *</label><input class="input mono" name="clientContact" value="${escapeHtml(draft.clientContact)}" required></div>
            <div class="field"><label>TC / Vergi Kimlik No</label><input class="input mono" name="clientTaxId" value="${escapeHtml(draft.clientTaxId)}"></div>
            <div class="field"><label>Şehir</label><input class="input" name="clientCity" value="${escapeHtml(draft.clientCity)}"></div>
          </div>
        ` : `
          <div class="form-grid">
            <div class="field"><label>Resmi Harç (₺)</label><input class="input mono" type="number" min="0" step="0.01" name="officialFee" value="${draft.officialFee}"></div>
            <div class="field"><label>Vekalet Ücreti (₺)</label><input class="input mono" type="number" min="0" step="0.01" name="attorneyFee" value="${draft.attorneyFee}"></div>
            <div class="field"><label>Öncelik</label><select class="select" name="priority"><option value="normal" ${draft.priority === "normal" ? "selected" : ""}>Normal</option><option value="high" ${draft.priority === "high" ? "selected" : ""}>Yüksek</option><option value="urgent" ${draft.priority === "urgent" ? "selected" : ""}>Acil</option></select></div>
            <label style="display:flex;align-items:center;gap:8px;font-size:13px;align-self:end;padding-bottom:8px;"><input type="checkbox" name="includeVat" ${draft.includeVat ? "checked" : ""} style="width:17px;height:17px;accent-color:var(--petrol);">KDV ekle (%${vatRate})</label>
          </div>
          <div class="fee-summary-box">
            <span><strong>${escapeHtml(draft.brandName || "Yeni Marka")}</strong> • ${draft.classes.length} sınıf (${draft.classes.join(", ") || "belirlenecek"})</span>
            <strong class="mono">Toplam: ${money(draft.officialFee + draft.attorneyFee + vat)}</strong>
          </div>
          <div class="field"><label>Başlangıç Notu</label><textarea class="textarea" name="notes" rows="3">${escapeHtml(draft.notes)}</textarea></div>
        `}
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding-top:10px;border-top:1px solid var(--border);">
          <button type="button" class="btn btn-outline btn-sm" id="wizPrev" ${step === 1 ? "disabled" : ""}>← Geri</button>
          <div style="display:flex;gap:8px;">
            <button type="button" class="btn btn-outline btn-sm" data-cancel-wiz>İptal</button>
            ${step < 3 ? `<button type="button" class="btn btn-gold btn-sm" id="wizNext">Devam Et →</button>` : `<button type="submit" class="btn btn-gold btn-sm">Başvuruyu Oluştur</button>`}
          </div>
        </div>
      </form>
    `;

    body.querySelector("[data-cancel-wiz]").onclick = closeModal;
    body.querySelectorAll("[data-wiz-go]").forEach((b) => b.onclick = () => { syncDraft(); step = Number(b.dataset.wizGo); renderWiz(box); });
    body.querySelector("#wizPrev")?.addEventListener("click", () => { syncDraft(); step = Math.max(1, step - 1); renderWiz(box); });
    body.querySelector("#wizNext")?.addEventListener("click", () => {
      syncDraft();
      if (step === 1 && draft.brandName.length < 2) { body.querySelector("[name='brandName']")?.focus(); return; }
      if (step === 2 && draft.clientName.length < 2) { body.querySelector("[name='clientName']")?.focus(); return; }
      step = Math.min(3, step + 1);
      renderWiz(box);
    });
    body.querySelectorAll("[data-cls]").forEach((b) => b.onclick = () => {
      syncDraft();
      const cls = b.dataset.cls;
      draft.classes = draft.classes.includes(cls) ? draft.classes.filter((x) => x !== cls) : [...draft.classes, cls].sort();
      renderWiz(box);
    });
    body.querySelectorAll("[data-preset]").forEach((b) => b.onclick = () => {
      syncDraft();
      const pr = SECTOR_PRESETS.find((x) => x.key === b.dataset.preset);
      if (pr) draft.classes = [...new Set([...draft.classes, ...pr.classes])].sort();
      renderWiz(box);
    });
    body.querySelector("#tmWizForm").onsubmit = async (e) => {
      e.preventDefault();
      syncDraft();
      if (draft.brandName.length < 2) { step = 1; renderWiz(box); return; }
      if (draft.clientName.length < 2) { step = 2; renderWiz(box); return; }
      await onCreate(draft);
      closeModal();
    };
  };

  openModal("Yeni Marka Başvurusu Sihirbazı", `<div id="tmWizBody"></div>`, (box) => renderWiz(box));
}

export function buildA4ApplicationHtml(app, settings, { escapeHtml, formatDate, daysFromToday, money }) {
  const prog = calcAppProgress(app);
  const crits = getAppCriticalDate(app, daysFromToday);
  const vat = app.includeVat ? Number(app.attorneyFee || 0) * (Number(settings.vatRate || 20) / 100) : 0;
  const grand = Number(app.officialFee || 0) + Number(app.attorneyFee || 0) + vat;
  return `
    <div class="a4-doc">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid var(--petrol);padding-bottom:12px;">
        <div>
          <h3 style="font-size:18px;color:var(--petrol);">${escapeHtml(settings.officeName)}</h3>
          <div style="font-size:11.5px;color:var(--muted);">${escapeHtml(settings.lawyerName)} • Adana Barosu ${escapeHtml(settings.barNo)} • TBB ${escapeHtml(settings.tbbNo)}</div>
        </div>
        <div style="text-align:right;" class="mono">
          <strong>${escapeHtml(app.ref)}</strong>
          <div style="font-size:11px;color:var(--muted);">${new Date().toLocaleDateString("tr-TR")}</div>
        </div>
      </div>

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;font-size:12.5px;">
        <div><strong>Marka:</strong> ${escapeHtml(app.brandName)}<br><strong>Tür:</strong> ${escapeHtml(app.markType)}<br><strong>Nice Sınıfları:</strong> <span class="mono">${escapeHtml((app.classes || []).join(", ") || "—")}</span></div>
        <div><strong>Müvekkil:</strong> ${escapeHtml(app.clientName)}<br><strong>Başvuru No:</strong> <span class="mono">${escapeHtml(app.filingNo || "—")}</span><br><strong>İlerleme:</strong> ${app.currentStep}/6 (${prog.pct}%)</div>
      </div>

      <table style="border:1px solid var(--border);font-size:12px;">
        <thead><tr><th>Adım</th><th>Yasal Dayanak</th><th>Durum</th></tr></thead>
        <tbody>
          ${TM_STEPS.map((st) => {
            const done = st.checks.filter((c) => app.checklist?.[c.id]).length;
            return `<tr><td><strong>${st.num}. ${escapeHtml(st.title)}</strong></td><td class="mono">${escapeHtml(st.law)}</td><td>${done}/${st.checks.length} tamam</td></tr>`;
          }).join("")}
        </tbody>
      </table>

      ${crits.length ? `<div style="font-size:12px;"><strong>Önemli Tarihler:</strong> ${crits.map((c) => `${escapeHtml(c.label)}: <span class="mono">${escapeHtml(formatDate(c.date))}</span>`).join(" • ")}</div>` : ""}
      <div style="font-size:12.5px;display:flex;justify-content:space-between;border-top:1px solid var(--border);padding-top:10px;">
        <span>Resmi Harç: <strong class="mono">${money(app.officialFee)}</strong> • Vekalet: <strong class="mono">${money(app.attorneyFee)}</strong></span>
        <span>Toplam (KDV dahil): <strong class="mono">${money(grand)}</strong> (${escapeHtml(app.feeStatus || "Bekliyor")})</span>
      </div>
      <p style="font-size:11px;color:var(--muted);">${escapeHtml(settings.address)} • Tel: ${escapeHtml(settings.phone)}</p>
    </div>
    <div class="no-print" style="display:flex;justify-content:flex-end;margin-top:14px;">
      <button type="button" class="btn btn-gold" id="printNowBtn">Yazdır / PDF Kaydet</button>
    </div>
  `;
}
