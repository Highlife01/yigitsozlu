(() => {
  'use strict';

  // Sticky header elevation
  const header = document.querySelector('[data-header]');
  if (header) {
    const onScrollHeader = () => header.classList.toggle('is-scrolled', window.scrollY > 16);
    window.addEventListener('scroll', onScrollHeader, { passive: true });
    onScrollHeader();
  }

  // Mobile navigation drawer
  const toggle = document.querySelector('[data-menu-toggle]');
  const drawer = document.querySelector('[data-menu-drawer]');
  const iconOpen = document.querySelector('[data-menu-icon-open]');
  const iconClose = document.querySelector('[data-menu-icon-close]');
  if (toggle && drawer) {
    const setMenuOpen = (isOpen) => {
      toggle.setAttribute('aria-expanded', String(isOpen));
      toggle.setAttribute('aria-label', isOpen ? 'Menüyü kapat' : 'Menüyü aç');
      drawer.hidden = !isOpen;
      if (iconOpen) iconOpen.hidden = isOpen;
      if (iconClose) iconClose.hidden = !isOpen;
    };
    toggle.addEventListener('click', () => setMenuOpen(drawer.hidden));
    drawer.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => setMenuOpen(false)));
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !drawer.hidden) {
        setMenuOpen(false);
        toggle.focus();
      }
    });
    window.addEventListener('resize', () => {
      if (window.innerWidth > 992 && !drawer.hidden) setMenuOpen(false);
    });
  }

  // Toast helper
  const toast = document.querySelector('[data-toast]');
  let toastTimer = null;
  const showToast = (msg) => {
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('is-visible'), 2400);
  };

  const copyText = async (value) => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      const tmp = document.createElement('textarea');
      tmp.value = value;
      tmp.style.position = 'fixed';
      tmp.style.opacity = '0';
      document.body.appendChild(tmp);
      tmp.select();
      document.execCommand('copy');
      tmp.remove();
    }
  };

  document.querySelectorAll('[data-copy]').forEach((btn) => {
    const labelSpan = btn.querySelector('span');
    const originalText = labelSpan ? labelSpan.textContent : btn.textContent;
    btn.addEventListener('click', async () => {
      await copyText(btn.dataset.copy);
      btn.classList.add('is-copied');
      if (labelSpan) labelSpan.textContent = 'Kopyalandı';
      else btn.textContent = 'Kopyalandı';
      showToast(btn.dataset.copyLabel || 'Kopyalandı');
      setTimeout(() => {
        btn.classList.remove('is-copied');
        if (labelSpan) labelSpan.textContent = originalText;
        else btn.textContent = originalText;
      }, 1800);
    });
  });

  // Scroll-spy for same-page nav links
  const navLinks = Array.from(document.querySelectorAll('[data-nav-links] .nav__link[href^="#"]'));
  const spySections = navLinks
    .map((link) => document.getElementById(link.getAttribute('href').slice(1)))
    .filter(Boolean);
  if (navLinks.length && spySections.length && 'IntersectionObserver' in window) {
    const spy = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (!visible?.target?.id) return;
        navLinks.forEach((link) => link.classList.toggle('is-active', link.getAttribute('href') === `#${visible.target.id}`));
      },
      { rootMargin: '-25% 0px -60% 0px', threshold: [0.05, 0.3] }
    );
    spySections.forEach((sec) => spy.observe(sec));
  }

  // Reveal choreography with generous lookahead
  const revealEls = Array.from(document.querySelectorAll('[data-reveal]'));
  if (revealEls.length) {
    const revealPassedAndVisible = () => {
      const vh = window.innerHeight || document.documentElement.clientHeight;
      revealEls.forEach((el) => {
        if (el.classList.contains('is-visible')) return;
        if (el.getBoundingClientRect().top <= vh + 160) el.classList.add('is-visible');
      });
    };
    if ('IntersectionObserver' in window && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const ro = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting || entry.boundingClientRect.top < window.innerHeight + 160) {
              entry.target.classList.add('is-visible');
              ro.unobserve(entry.target);
            }
          });
        },
        { rootMargin: '0px 0px 160px 0px', threshold: 0 }
      );
      revealEls.forEach((el) => ro.observe(el));
      window.addEventListener('scroll', revealPassedAndVisible, { passive: true });
      window.addEventListener('scrollend', revealPassedAndVisible, { passive: true });
      window.addEventListener('hashchange', revealPassedAndVisible);
      document.querySelectorAll('a[href^="#"]').forEach((link) => {
        link.addEventListener('click', () => {
          setTimeout(revealPassedAndVisible, 120);
          setTimeout(revealPassedAndVisible, 500);
          setTimeout(revealPassedAndVisible, 950);
        });
      });
      revealPassedAndVisible();
      setTimeout(revealPassedAndVisible, 250);
    } else {
      revealEls.forEach((el) => el.classList.add('is-visible'));
    }
  }

  // ------------------------------------------------------------------------
  // Dual-Tab Search Switcher (Marka Ön Kontrol | Alan Adı) + 5-Stage Analysis
  // ------------------------------------------------------------------------
  const searchTabs = Array.from(document.querySelectorAll('[data-search-tab]'));
  const searchPanes = Array.from(document.querySelectorAll('[data-search-pane]'));
  searchTabs.forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.searchTab;
      searchTabs.forEach((b) => b.setAttribute('aria-selected', String(b === btn)));
      searchPanes.forEach((p) => { p.hidden = p.dataset.searchPane !== target; });
    });
  });

  const domainForm = document.querySelector('[data-domain-check]');
  const domainInput = document.getElementById('domain-name');
  const domainResults = document.querySelector('[data-domain-results]');
  const domainList = document.querySelector('[data-domain-list]');
  const domainTitle = document.querySelector('[data-domain-title]');
  const domainCta = document.querySelector('[data-send-domain]');
  if (domainForm && domainInput && domainResults && domainList) {
    domainForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const raw = domainInput.value.trim();
      const slug = trToAscii(raw.toLocaleLowerCase('tr')).replace(/[^a-z0-9-]+/g, '').slice(0, 48);
      if (slug.length < 2) {
        domainInput.focus();
        showToast('Lütfen en az 2 karakterlik bir isim yazın.');
        return;
      }
      if (domainTitle) domainTitle.textContent = `“${slug}” için önerilen alan adları`;
      const exts = ['.com.tr', '.tr', '.com', '.net', '.org', '.io'];
      domainList.replaceChildren(...exts.map((ext) => {
        const full = `${slug}${ext}`;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'domain-chip';
        btn.textContent = full;
        btn.addEventListener('click', async () => {
          await copyText(full);
          showToast(`${full} kopyalandı.`);
        });
        return btn;
      }));
      if (domainCta) {
        const params = new URLSearchParams({ konu: 'marka', marka: `${raw} (${slug}.com.tr / .com)`, sektor: 'genel' });
        domainCta.setAttribute('href', `./iletisim.html?${params.toString()}`);
      }
      domainResults.hidden = false;
    });
  }

  const ANALYSIS_STAGES = [
    {
      law: '6769 s. SMK m. 6/1', step: 'AŞAMA 01 / 05', title: 'Benzerlik Taraması',
      desc: 'Önceki marka kayıtlarıyla birebir eşitlik dışında Türkçe okunuş, harf değişimi ve kavramsal çağrışım incelenir.',
      items: ['Türkçe karakterli ve ASCII yazım varyasyonları', 'Okunuş (fonetik) benzerliği ve bitişik/ayrı yazımlar', 'Aynı ve ilişkili mal/hizmet sınıflarında çapraz tarama'],
      outcome: 'Çıktı: Potansiyel engel olabilecek önceki kayıtların öncelik sırasına göre ön listesi.'
    },
    {
      law: 'Nice Anlaşması (45 Sınıf)', step: 'AŞAMA 02 / 05', title: 'Nice Sınıf Seçimi',
      desc: 'Marka koruması tüm sektörleri değil başvurulan sınıfları kapsar. Eksik sınıf koruma boşluğu, gereksiz sınıf ise ek harç doğurur.',
      items: ['Mevcut ve yakın dönem faaliyet alanının eşleştirilmesi', 'Mallar (1–34) ve hizmetler (35–45) ayrımı', 'E-ticaret, pazaryeri ve perakende (35. sınıf) kontrolü'],
      outcome: 'Çıktı: Gereksiz maliyeti önleyen hedefe odaklı Nice sınıf planı.'
    },
    {
      law: '6769 s. SMK m. 5', step: 'AŞAMA 03 / 05', title: 'Mutlak Ret Kontrolü',
      desc: 'Önceki marka olmasa bile tanımlayıcı, genel cins adı veya yalnızca yer adı içeren işaretler reddedilebilir.',
      items: ['Sektörü doğrudan tarif eden kelimelerin tespiti', 'Ayırt edici unsur ve logo kompozisyonu dengesi', 'Kamu düzeni ve resmi amblem kısıtlamaları kontrolü'],
      outcome: 'Çıktı: Başvurunun ilk incelemede reddedilme olasılığına ilişkin ön değerlendirme.'
    },
    {
      law: 'SMK m. 6 & m. 18', step: 'AŞAMA 04 / 05', title: 'Risk & Çatışma Analizi',
      desc: 'Araştırmada çıkan kayıtların hukuki statüsü (tescilli, incelemede, reddedilmiş, hükümsüz) tek tek yorumlanır.',
      items: ['İncelemedeki başvuruların öncelik hakkı kontrolü', 'Önceki ret gerekçelerinin (mutlak/nispi) ayrıştırılması', '2 aylık bülten itiraz sürecinde olası itiraz senaryoları'],
      outcome: 'Çıktı: Somut dosya özelinde yüksek, orta veya düşük risk notu.'
    },
    {
      law: 'EPATS · Madrid / EUIPO', step: 'AŞAMA 05 / 05', title: 'Başvuru Stratejisi',
      desc: 'İnceleme bulgularına göre kelime markası mı logo markası mı seçileceği ve yurt dışı koruma yolu planlanır.',
      items: ['Kelime markası ile şekil+kelime markası karşılaştırması', 'Alan adı (.com.tr / .com) ve şirket unvanı uyumu', 'İhracat hedefi varsa Madrid Protokolü veya EUIPO planı'],
      outcome: 'Çıktı: Başvuruya hazır EPATS yol haritası ve şeffaf harç dökümü.'
    }
  ];
  const anBtns = Array.from(document.querySelectorAll('[data-analysis]'));
  const anLaw = document.querySelector('[data-an-law]');
  const anStep = document.querySelector('[data-an-step]');
  const anTitle = document.querySelector('[data-an-title]');
  const anDesc = document.querySelector('[data-an-desc]');
  const anList = document.querySelector('[data-an-list]');
  const anOutcome = document.querySelector('[data-an-outcome]');
  anBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const st = ANALYSIS_STAGES[Number(btn.dataset.analysis)];
      if (!st) return;
      anBtns.forEach((b) => b.setAttribute('aria-selected', String(b === btn)));
      if (anLaw) anLaw.textContent = st.law;
      if (anStep) anStep.textContent = st.step;
      if (anTitle) anTitle.textContent = st.title;
      if (anDesc) anDesc.textContent = st.desc;
      if (anList) anList.replaceChildren(...st.items.map((txt) => { const li = document.createElement('li'); li.textContent = txt; return li; }));
      if (anOutcome) {
        const strong = document.createElement('strong');
        strong.textContent = st.outcome.split(':')[0] + ':';
        anOutcome.replaceChildren(strong, document.createTextNode(st.outcome.slice(st.outcome.indexOf(':') + 1)));
      }
    });
  });

  // ------------------------------------------------------------------------
  // Interactive Marka Ön Araştırma & Varyant Kontrol Aracı (Hero)
  // ------------------------------------------------------------------------
  const niceData = {
    genel: { label: 'Genel / Tüm sektörler', codes: ['Tüm sınıflar'], desc: 'Başvurulan faaliyet alanına göre Nice 1–45 arasından uygun sınıflar seçilir.' },
    tekstil: { label: 'Tekstil ve giyim', codes: ['24', '25', '35'], desc: 'Kumaş (24), giyim ve ayakkabı (25) ile perakende satış (35).' },
    gida: { label: 'Gıda ve içecek', codes: ['29', '30', '32', '35'], desc: 'Temel gıdalar (29), kahve ve unlu mamuller (30), içecekler (32), ticaret (35).' },
    yazilim: { label: 'Yazılım ve teknoloji', codes: ['09', '38', '42'], desc: 'Yazılım ve cihazlar (09), iletişim (38), yazılım geliştirme ve SaaS (42).' },
    restoran: { label: 'Kafe ve restoran', codes: ['30', '43'], desc: 'Markalı gıda satışları (30), yiyecek içecek ve konaklama hizmetleri (43).' },
    insaat: { label: 'İnşaat ve mimarlık', codes: ['19', '36', '37', '42'], desc: 'Yapı malzemeleri (19), gayrimenkul (36), taahhüt (37), mimarlık (42).' },
    kozmetik: { label: 'Kozmetik ve sağlık', codes: ['03', '05', '35', '44'], desc: 'Kozmetik (03), medikal içerik (05), satış (35), bakım ve sağlık (44).' },
    makine: { label: 'Makine ve sanayi', codes: ['07', '11', '35', '37'], desc: 'Üretim makineleri (07), ısıtma ve soğutma (11), ticaret (35), bakım (37).' },
    eticaret: { label: 'E-ticaret ve perakende', codes: ['35', '39'], desc: 'Çevrimiçi mağaza ve pazaryeri (35) ile lojistik ve kargo (39).' }
  };

  const DESCRIPTIVE_TERMS = [
    'kahve', 'kafe', 'cafe', 'otel', 'hotel', 'market', 'shop', 'store', 'tekstil',
    'inşaat', 'insaat', 'yapı', 'yapi', 'emlak', 'yazılım', 'yazilim', 'teknoloji',
    'turizm', 'lojistik', 'kargo', 'gıda', 'gida', 'restoran', 'lokanta', 'fırın',
    'firin', 'kozmetik', 'sağlık', 'saglik', 'klinik', 'makine', 'sanayi', 'grup',
    'group', 'plus', 'pro', 'global', 'türkiye', 'turkiye', 'adana', 'istanbul',
    'ankara', 'izmir', 'mersin', 'en iyi', 'ucuz', 'kalite', 'fresh', 'gold', 'star'
  ];

  const trToAscii = (str) => str
    .replace(/ç/g, 'c').replace(/Ç/g, 'C')
    .replace(/ğ/g, 'g').replace(/Ğ/g, 'G')
    .replace(/ı/g, 'i').replace(/İ/g, 'I')
    .replace(/ö/g, 'o').replace(/Ö/g, 'O')
    .replace(/ş/g, 's').replace(/Ş/g, 'S')
    .replace(/ü/g, 'u').replace(/Ü/g, 'U');

  const generateVariants = (raw) => {
    const clean = raw.trim().replace(/\s+/g, ' ');
    const lower = clean.toLocaleLowerCase('tr');
    const ascii = trToAscii(lower);
    const list = new Set([clean]);
    if (ascii !== lower) list.add(ascii);
    if (clean.includes(' ')) {
      list.add(clean.replace(/\s+/g, ''));
      list.add(ascii.replace(/\s+/g, ''));
    }
    const phoneticRules = [
      ['k', 'c'], ['c', 'k'], ['s', 'z'], ['f', 'ph'], ['ph', 'f'],
      ['v', 'w'], ['w', 'v'], ['x', 'ks'], ['ks', 'x'], ['y', 'i']
    ];
    for (const [from, to] of phoneticRules) {
      if (ascii.includes(from) && list.size < 8) {
        const candidate = ascii.replace(from, to);
        if (candidate !== ascii) list.add(candidate);
      }
    }
    return Array.from(list).slice(0, 8);
  };

  const checkForm = document.querySelector('[data-brand-check]');
  const checkInput = document.getElementById('check-name');
  const checkSector = document.getElementById('check-sector');
  const checkResults = document.querySelector('[data-check-results]');
  const checkTitle = document.querySelector('[data-check-title]');
  const checkClasses = document.querySelector('[data-check-classes]');
  const checkVariants = document.querySelector('[data-check-variants]');
  const checkRisk = document.querySelector('[data-check-risk]');
  const sendCheckBtn = document.querySelector('[data-send-check]');

  let lastCheckedBrand = '';
  let lastCheckedSector = 'genel';

  const runBrandCheck = () => {
    if (!checkInput || !checkResults) return;
    const brand = checkInput.value.trim();
    if (brand.length < 2) {
      checkInput.focus();
      showToast('Lütfen en az 2 karakterlik bir marka adı yazın.');
      return;
    }

    const sectorKey = checkSector ? checkSector.value : 'genel';
    const sectorInfo = niceData[sectorKey] || niceData.genel;
    lastCheckedBrand = brand;
    lastCheckedSector = sectorKey;

    if (checkTitle) checkTitle.textContent = `“${brand}” için ön kontrol`;
    if (checkClasses) {
      checkClasses.textContent = sectorKey === 'genel'
        ? 'Nice: Faaliyet sınıfı seçilmedi'
        : `Nice Sınıfı: ${sectorInfo.codes.join(', ')}`;
    }

    if (checkVariants) {
      const variants = generateVariants(brand);
      checkVariants.replaceChildren(
        ...variants.map((v) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'variant-chip';
          btn.textContent = v;
          btn.title = 'Kopyalamak için tıklayın';
          btn.addEventListener('click', async () => {
            await copyText(v);
            showToast(`“${v}” kopyalandı — TÜRKPATENT aramasına yapıştırabilirsiniz.`);
          });
          return btn;
        })
      );
    }

    if (checkRisk) {
      const lower = brand.toLocaleLowerCase('tr');
      const ascii = trToAscii(lower);
      const hits = DESCRIPTIVE_TERMS.filter((term) => {
        const tAscii = trToAscii(term);
        return lower.split(/\s+/).includes(term) || ascii.split(/\s+/).includes(tAscii);
      });
      if (brand.length <= 3) {
        checkRisk.className = 'risk-note risk-note--warn';
        checkRisk.textContent = 'Kısa işaret (1–3 karakter): Ayırt edicilik ve görsel benzerlik riski daha yüksek olabilir; logo tasarımıyla birlikte değerlendirilmesi önerilir.';
      } else if (hits.length > 0) {
        checkRisk.className = 'risk-note risk-note--warn';
        checkRisk.textContent = `Tanımlayıcı / yer adı uyarısı (${hits.slice(0, 3).join(', ')}): Bu tür kelimeler tek başına SMK m. 5/1-c kapsamında ayırt edici bulunmayabilir. Özgün bir ek unsur eklenmesi veya vekil incelemesi önerilir.`;
      } else {
        checkRisk.className = 'risk-note';
        checkRisk.textContent = 'İlk kelime taramasında yaygın tanımlayıcı ifadeye rastlanmadı. Bu bir tescil garantisi değildir; resmî TÜRKPATENT sicilinde benzerlik taraması yapılmalıdır.';
      }
      if (sendCheckBtn) {
        const params = new URLSearchParams({ konu: 'marka', marka: brand, sektor: sectorKey });
        const target = sendCheckBtn.getAttribute('href') || '#iletisim';
        if (target.includes('iletisim')) {
          sendCheckBtn.setAttribute('href', `./iletisim.html?${params.toString()}`);
        }
      }
    }

    checkResults.hidden = false;
  };

  if (checkForm) {
    checkForm.addEventListener('submit', (e) => {
      e.preventDefault();
      runBrandCheck();
    });
  }

  document.querySelectorAll('[data-example-brand]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (checkInput) checkInput.value = btn.dataset.exampleBrand;
      if (checkSector && btn.dataset.exampleSector) checkSector.value = btn.dataset.exampleSector;
      runBrandCheck();
    });
  });

  if (sendCheckBtn) {
    sendCheckBtn.addEventListener('click', (e) => {
      const topicEl = document.getElementById('f-topic');
      const msgEl = document.getElementById('f-message');
      if (topicEl) topicEl.value = 'marka';
      if (msgEl && lastCheckedBrand) {
        const info = niceData[lastCheckedSector] || niceData.genel;
        const clsText = lastCheckedSector === 'genel' ? 'belirlenecek' : info.codes.join(', ');
        msgEl.value = `Marka adı: ${lastCheckedBrand}\nÖn sektör / Nice sınıfı: ${info.label} (${clsText})\nÖn araştırma ve tescil uygunluğu değerlendirmesi talep ediyorum.`;
      }
      if (!msgEl && lastCheckedBrand) {
        e.preventDefault();
        const params = new URLSearchParams({ konu: 'marka', marka: lastCheckedBrand, sektor: lastCheckedSector });
        window.location.href = `./iletisim.html?${params.toString()}`;
      }
    });
  }

  // ------------------------------------------------------------------------
  // Practice Area Tabs with Sliding Pill Indicator
  // ------------------------------------------------------------------------
  const tabButtons = Array.from(document.querySelectorAll('[data-tab]'));
  const indicator = document.querySelector('[data-tab-indicator]');
  const moveIndicator = (btn) => {
    if (!indicator || !btn) return;
    indicator.style.width = `${btn.offsetWidth}px`;
    indicator.style.transform = `translateX(${btn.offsetLeft - 5}px)`;
  };
  const activateTab = (key, moveFocus) => {
    let activeBtn = null;
    tabButtons.forEach((btn) => {
      const active = btn.dataset.tab === key;
      btn.setAttribute('aria-selected', String(active));
      btn.setAttribute('tabindex', active ? '0' : '-1');
      const panel = document.getElementById(btn.getAttribute('aria-controls'));
      if (panel) panel.hidden = !active;
      if (active) {
        activeBtn = btn;
        if (moveFocus) btn.focus();
      }
    });
    if (activeBtn) moveIndicator(activeBtn);
  };
  if (tabButtons.length) {
    const syncInitial = () => {
      const qTab = new URLSearchParams(window.location.search).get('tab');
      if (qTab && tabButtons.some((b) => b.dataset.tab === qTab)) {
        activateTab(qTab, false);
        return;
      }
      const current = tabButtons.find((b) => b.getAttribute('aria-selected') === 'true') || tabButtons[0];
      moveIndicator(current);
    };
    requestAnimationFrame(syncInitial);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(syncInitial);
    window.addEventListener('resize', syncInitial);
    tabButtons.forEach((btn, idx) => {
      btn.addEventListener('click', () => activateTab(btn.dataset.tab, false));
      btn.addEventListener('keydown', (e) => {
        let next = null;
        if (e.key === 'ArrowRight') next = (idx + 1) % tabButtons.length;
        else if (e.key === 'ArrowLeft') next = (idx - 1 + tabButtons.length) % tabButtons.length;
        else if (e.key === 'Home') next = 0;
        else if (e.key === 'End') next = tabButtons.length - 1;
        if (next !== null) {
          e.preventDefault();
          activateTab(tabButtons[next].dataset.tab, true);
        }
      });
    });
  }
  document.querySelectorAll('[data-jump-tab]').forEach((link) => {
    link.addEventListener('click', () => activateTab(link.dataset.jumpTab, false));
  });

  // ------------------------------------------------------------------------
  // Nice Sector Quick Guide + Full 45-Class Searchable Directory
  // ------------------------------------------------------------------------
  const niceBtns = Array.from(document.querySelectorAll('[data-nice-btn]'));
  const niceSelect = document.querySelector('[data-nice-select]');
  const niceLabel = document.querySelector('[data-nice-label]');
  const niceBadges = document.querySelector('[data-nice-badges]');
  const niceDesc = document.querySelector('[data-nice-desc]');
  const renderNice = (key) => {
    const item = niceData[key];
    if (!item || key === 'genel') return;
    niceBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.niceBtn === key)));
    if (niceSelect && niceSelect.value !== key) niceSelect.value = key;
    if (niceLabel) niceLabel.textContent = item.label;
    if (niceDesc) niceDesc.textContent = item.desc;
    if (niceBadges) {
      niceBadges.replaceChildren(
        ...item.codes.map((c) => {
          const s = document.createElement('span');
          s.className = 'nice-badge';
          s.textContent = c;
          return s;
        })
      );
    }
  };
  niceBtns.forEach((b) => b.addEventListener('click', () => renderNice(b.dataset.niceBtn)));
  if (niceSelect) niceSelect.addEventListener('change', () => renderNice(niceSelect.value));
  renderNice('tekstil');

  const ALL_NICE_45 = [
    ['01', 'mal', 'Sanayi, bilim, tarım kimyasalları ve gübreler'],
    ['02', 'mal', 'Boyalar, vernikler, lake ve pas önleyiciler'],
    ['03', 'mal', 'Kozmetik, temizlik, parfümeri ve kişisel bakım'],
    ['04', 'mal', 'Sınai yağlar, yakıtlar ve mumlar'],
    ['05', 'mal', 'İlaçlar, medikal ürünler ve hijyen malzemeleri'],
    ['06', 'mal', 'Adi metaller, yapı donanımları ve metal eşyalar'],
    ['07', 'mal', 'Üretim makineleri, motorlar ve tarım araçları'],
    ['08', 'mal', 'El aletleri, çatal bıçak takımları ve tıraş gereçleri'],
    ['09', 'mal', 'Bilgisayar yazılımı, elektronik cihazlar ve optik'],
    ['10', 'mal', 'Tıbbi, cerrahi ve dişçilik cihazları'],
    ['11', 'mal', 'Aydınlatma, ısıtma, soğutma ve havalandırma'],
    ['12', 'mal', 'Taşıtlar ve kara, hava, deniz ulaşım araçları'],
    ['13', 'mal', 'Ateşli silahlar, mühimmat ve havai fişekler'],
    ['14', 'mal', 'Kuyumculuk, değerli metaller ve saatler'],
    ['15', 'mal', 'Müzik aletleri'],
    ['16', 'mal', 'Kâğıt, karton, kırtasiye ve basılı yayınlar'],
    ['17', 'mal', 'Kauçuk, yalıtım malzemeleri ve esnek borular'],
    ['18', 'mal', 'Deri eşyalar, çantalar, bavullar ve şemsiyeler'],
    ['19', 'mal', 'Metal olmayan yapı ve inşaat malzemeleri'],
    ['20', 'mal', 'Mobilyalar, aynalar, resim çerçeveleri'],
    ['21', 'mal', 'Ev ve mutfak gereçleri, cam ve porselenler'],
    ['22', 'mal', 'Halatlar, çadırlar, tenteler ve dolgu maddeleri'],
    ['23', 'mal', 'Dokuma amaçlı iplikler'],
    ['24', 'mal', 'Kumaşlar, dokuma ürünleri ve ev tekstili'],
    ['25', 'mal', 'Giyim eşyaları, ayakkabılar ve başlıklar'],
    ['26', 'mal', 'Dantel, nakış, düğme ve tuhafiye ürünleri'],
    ['27', 'mal', 'Halılar, kilimler ve yer döşemeleri'],
    ['28', 'mal', 'Oyunlar, oyuncaklar ve spor malzemeleri'],
    ['29', 'mal', 'Et, süt ürünleri, yenilebilir yağlar ve bakliyat'],
    ['30', 'mal', 'Kahve, çay, unlu mamuller, şekerleme ve baharat'],
    ['31', 'mal', 'İşlenmemiş tarım ürünleri, tohumlar ve yemler'],
    ['32', 'mal', 'Alkolsüz içecekler, sular ve meyve suları'],
    ['33', 'mal', 'Alkollü içecekler (bira hariç)'],
    ['34', 'mal', 'Tütün ürünleri ve aksesuarları'],
    ['35', 'hizmet', 'Reklamcılık, perakende, e-ticaret ve pazaryeri'],
    ['36', 'hizmet', 'Sigorta, finans ve gayrimenkul hizmetleri'],
    ['37', 'hizmet', 'İnşaat, taahhüt, tamir ve bakım hizmetleri'],
    ['38', 'hizmet', 'Telekomünikasyon ve haberleşme hizmetleri'],
    ['39', 'hizmet', 'Taşımacılık, lojistik, kargo ve depolama'],
    ['40', 'hizmet', 'Malzeme işleme ve baskı hizmetleri'],
    ['41', 'hizmet', 'Eğitim, öğretim, spor ve kültürel etkinlikler'],
    ['42', 'hizmet', 'Yazılım geliştirme, SaaS, mimarlık ve mühendislik'],
    ['43', 'hizmet', 'Kafe, restoran, yiyecek-içecek ve konaklama'],
    ['44', 'hizmet', 'Tıbbi hizmetler, sağlık, bakım ve güzellik'],
    ['45', 'hizmet', 'Hukuki hizmetler, güvenlik ve kişisel danışmanlık']
  ];

  const dirToggle = document.querySelector('[data-nice-dir-toggle]');
  const dirPanel = document.getElementById('nice-dir-panel');
  const dirIcon = document.querySelector('[data-nice-dir-icon]');
  const dirGrid = document.querySelector('[data-nice-grid]');
  const dirSearch = document.querySelector('[data-nice-search]');
  const dirKindBtns = Array.from(document.querySelectorAll('[data-nice-kind]'));
  let activeKind = 'all';

  const renderDirectory = () => {
    if (!dirGrid) return;
    const q = (dirSearch ? dirSearch.value : '').trim().toLocaleLowerCase('tr');
    const qAscii = trToAscii(q);
    const filtered = ALL_NICE_45.filter(([num, kind, text]) => {
      if (activeKind !== 'all' && kind !== activeKind) return false;
      if (!q) return true;
      const hay = `${num} ${text}`.toLocaleLowerCase('tr');
      return hay.includes(q) || trToAscii(hay).includes(qAscii);
    });
    if (!filtered.length) {
      const empty = document.createElement('p');
      empty.className = 'nice-explorer__note';
      empty.textContent = 'Aramanızla eşleşen Nice sınıfı bulunamadı.';
      dirGrid.replaceChildren(empty);
      return;
    }
    dirGrid.replaceChildren(
      ...filtered.map(([num, kind, text]) => {
        const card = document.createElement('div');
        card.className = 'nice-row';
        const badge = document.createElement('span');
        badge.className = 'nice-row__num';
        badge.textContent = num;
        const body = document.createElement('div');
        body.className = 'nice-row__text';
        body.textContent = text;
        const kindTag = document.createElement('span');
        kindTag.className = 'nice-row__kind';
        kindTag.textContent = kind === 'mal' ? 'Mal sınıfı' : 'Hizmet sınıfı';
        body.appendChild(kindTag);
        card.appendChild(badge);
        card.appendChild(body);
        return card;
      })
    );
  };

  if (dirToggle && dirPanel) {
    dirToggle.addEventListener('click', () => {
      const open = dirPanel.hidden;
      dirPanel.hidden = !open;
      dirToggle.setAttribute('aria-expanded', String(open));
      if (dirIcon) dirIcon.textContent = open ? '−' : '+';
      if (open) renderDirectory();
    });
  }
  dirKindBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      activeKind = btn.dataset.niceKind;
      dirKindBtns.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      renderDirectory();
    });
  });
  if (dirSearch) dirSearch.addEventListener('input', renderDirectory);

  // ------------------------------------------------------------------------
  // Interactive TÜRKPATENT Timeline
  // ------------------------------------------------------------------------
  const phases = [
    {
      badge: 'Aşama 01 / 04',
      title: 'Ön araştırma ve başvuru',
      copy: 'Önceki tescillerle benzerlik taranır; uygun Nice sınıflarıyla EPATS üzerinden başvuru yapılır ve koruma tarihi alınır.',
      law: '6769 s. SMK m. 11',
      prep: 'Marka örneği ve hedef mal veya hizmet listesi',
      note: 'Büro hazırlığı tamamlandıktan sonra yasal süre başlar.'
    },
    {
      badge: 'Aşama 02 / 04',
      title: 'Kurum incelemesi',
      copy: 'Şekli eksiklikler ve mutlak ret nedenleri incelenir; ret kararına karşı tebliğden itibaren 2 ay içinde itiraz edilebilir.',
      law: '6769 s. SMK m. 5 ve m. 15',
      prep: 'Olası rette kullanım ispatı ve gerekçeli itiraz dosyası',
      note: 'Sorun yoksa başvuru bülten yayımına geçer.'
    },
    {
      badge: 'Aşama 03 / 04',
      title: 'Bülten yayımı',
      copy: 'Başvuru Resmî Marka Bülteni’nde yayımlanır; üçüncü kişiler 2 ay içinde itiraz edebilir.',
      law: '6769 s. SMK m. 16 ve m. 18',
      prep: 'İtiraz halinde karşı görüş, kullanım ispatı talebi ve delil sunumu',
      note: 'Aktif takip gerektiren en kritik yasal aşamadır.'
    },
    {
      badge: 'Aşama 04 / 04',
      title: 'Tescil ve koruma',
      copy: 'Tescil ücreti yatırıldıktan sonra belge düzenlenir ve koruma başvuru tarihinden itibaren 10 yıl sürer.',
      law: '6769 s. SMK m. 22 ve m. 23',
      prep: '10 yılda bir yenileme ve yeni benzer başvuruların izlenmesi',
      note: '5 yıl içinde Türkiye’de ciddi kullanım zorunludur.'
    }
  ];
  let currentPhase = 0;
  const phaseBtns = Array.from(document.querySelectorAll('[data-phase]'));
  const phaseBadge = document.querySelector('[data-phase-badge]');
  const phaseTitle = document.querySelector('[data-phase-title]');
  const phaseCopy = document.querySelector('[data-phase-copy]');
  const phaseLaw = document.querySelector('[data-phase-law]');
  const phasePrep = document.querySelector('[data-phase-prep]');
  const phaseNote = document.querySelector('[data-phase-note]');
  const setPhase = (idx) => {
    const safeIdx = (idx + phases.length) % phases.length;
    const d = phases[safeIdx];
    currentPhase = safeIdx;
    phaseBtns.forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.phase) === safeIdx)));
    if (phaseBadge) phaseBadge.textContent = d.badge;
    if (phaseTitle) phaseTitle.textContent = d.title;
    if (phaseCopy) phaseCopy.textContent = d.copy;
    if (phaseLaw) phaseLaw.textContent = d.law;
    if (phasePrep) phasePrep.textContent = d.prep;
    if (phaseNote) phaseNote.textContent = d.note;
  };
  phaseBtns.forEach((b) => b.addEventListener('click', () => setPhase(Number(b.dataset.phase))));
  document.querySelector('[data-phase-prev]')?.addEventListener('click', () => setPhase(currentPhase - 1));
  document.querySelector('[data-phase-next]')?.addEventListener('click', () => setPhase(currentPhase + 1));

  // Pre-fill topic from CTAs & cross-page query parameters (/iletisim?konu=...&marka=...&sektor=...)
  const topicSelect = document.getElementById('f-topic');
  document.querySelectorAll('[data-prefill-topic]').forEach((link) => {
    link.addEventListener('click', () => {
      if (topicSelect) topicSelect.value = link.dataset.prefillTopic;
    });
  });
  {
    const qs = new URLSearchParams(window.location.search);
    const qTopic = qs.get('konu');
    const qBrand = qs.get('marka');
    const qSector = qs.get('sektor') || 'genel';
    if (topicSelect && qTopic && Array.from(topicSelect.options).some((o) => o.value === qTopic)) {
      topicSelect.value = qTopic;
    }
    const msgEl = document.getElementById('f-message');
    if (msgEl && qBrand && !msgEl.value.trim()) {
      const info = niceData[qSector] || niceData.genel;
      const clsText = qSector === 'genel' ? 'belirlenecek' : info.codes.join(', ');
      msgEl.value = `Marka adı: ${qBrand}\nÖn sektör / Nice sınıfı: ${info.label} (${clsText})\nÖn araştırma ve tescil uygunluğu değerlendirmesi talep ediyorum.`;
    }
  }

  // Render latest 3 published posts from BlogStore (+ optional Firestore cloud sync)
  const homeBlog = document.querySelector('[data-home-blog]');
  const blogCountLabel = document.querySelector('[data-blog-count-label]');
  if (homeBlog && window.BlogStore) {
    const renderHomeBlog = () => {
      const published = window.BlogStore.getPublished();
      if (blogCountLabel) blogCountLabel.textContent = `Tüm yazılar (${published.length})`;
      const latest = published.slice(0, 3);
      homeBlog.replaceChildren(
        ...latest.map((post) => {
          const a = document.createElement('a');
          a.className = 'blog-card';
          a.href = `./yazi.html?slug=${encodeURIComponent(post.slug)}`;
          a.appendChild(window.BlogStore.createCoverElement(post, true));

          const body = document.createElement('div');
          body.className = 'blog-card__body';

          const date = document.createElement('span');
          date.className = 'blog-card__date';
          date.textContent = window.BlogStore.formatDateTR(post.date);

          const title = document.createElement('h3');
          title.className = 'blog-card__title';
          title.textContent = post.title;

          const excerpt = document.createElement('p');
          excerpt.className = 'blog-card__excerpt';
          excerpt.textContent = post.excerpt;

          const foot = document.createElement('span');
          foot.className = 'blog-card__foot';
          foot.textContent = 'Yazıyı oku →';

          body.appendChild(date);
          body.appendChild(title);
          body.appendChild(excerpt);
          body.appendChild(foot);
          a.appendChild(body);
          return a;
        })
      );
    };
    renderHomeBlog();
    window.addEventListener('yigitsozlu:posts-updated', renderHomeBlog);
    window.BlogStore.syncFromCloud?.();
  }

  // Sync public contact placeholders (email, hours) from Firestore settings/public_bundle
  const PUBLIC_PROJECT_ID = 'markapatent-68356';
  fetch(`https://firestore.googleapis.com/v1/projects/${PUBLIC_PROJECT_ID}/databases/(default)/documents/settings/public_bundle`)
    .then((res) => (res.ok ? res.json() : null))
    .then((data) => {
      const f = data?.fields;
      if (!f) return;
      const emailVal = f.email?.stringValue?.trim();
      const hoursVal = f.hours?.stringValue?.trim();
      if (emailVal) {
        document.querySelectorAll('[data-fill="email"]').forEach((el) => {
          const a = document.createElement('a');
          a.href = `mailto:${emailVal}`;
          a.textContent = emailVal;
          el.classList.remove('fill');
          el.replaceChildren(a);
        });
      }
      if (hoursVal) {
        document.querySelectorAll('[data-fill="hours"]').forEach((el) => {
          el.classList.remove('fill');
          el.textContent = hoursVal;
        });
      }
    })
    .catch(() => {});

  // Sync published FAQs from Firestore onto /rehber (graceful static fallback)
  const faqListEl = document.querySelector('.faq-list');
  if (faqListEl) {
    fetch(`https://firestore.googleapis.com/v1/projects/${PUBLIC_PROJECT_ID}/databases/(default)/documents:runQuery`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: 'faqs' }],
          where: { fieldFilter: { field: { fieldPath: 'status' }, op: 'EQUAL', value: { stringValue: 'published' } } },
          limit: 30
        }
      })
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((rows) => {
        const docs = (Array.isArray(rows) ? rows : []).map((r) => r.document).filter(Boolean);
        if (docs.length < 3) return;
        faqListEl.replaceChildren(...docs.map((d, idx) => {
          const det = document.createElement('details');
          det.className = 'faq-item';
          if (idx === 0) det.open = true;
          const sum = document.createElement('summary');
          sum.textContent = d.fields?.q?.stringValue || '';
          const body = document.createElement('div');
          body.className = 'faq-item__body';
          body.textContent = d.fields?.a?.stringValue || '';
          det.appendChild(sum); det.appendChild(body);
          return det;
        }));
      })
      .catch(() => {});
  }

  // Inquiry form connected directly to Firestore REST commit (with REQUEST_TIME transform)
  const form = document.querySelector('form[data-endpoint]');
  if (form) {
    const help = document.getElementById('enquiry-help');
    const nameInput = document.getElementById('f-name');
    const contactInput = document.getElementById('f-contact');
    const cityInput = document.getElementById('f-city');
    const messageInput = document.getElementById('f-message');
    const kvkkInput = document.getElementById('f-kvkk');
    const submitBtn = form.querySelector('button[type="submit"]');
    const submitLabel = submitBtn?.querySelector('span');
    const origLabel = submitLabel ? submitLabel.textContent : '';
    [nameInput, contactInput, messageInput, kvkkInput].forEach((el) => {
      if (!el) return;
      el.addEventListener('input', () => el.removeAttribute('aria-invalid'));
      el.addEventListener('change', () => el.removeAttribute('aria-invalid'));
    });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!help) return;
      const checks = [
        [nameInput, nameInput && nameInput.value.trim().length >= 2, 'Lütfen ad ve soyadınızı yazın.'],
        [contactInput, contactInput && contactInput.value.trim().length >= 5, 'Lütfen geçerli bir telefon numarası veya e-posta adresi girin.'],
        [messageInput, messageInput && messageInput.value.trim().length >= 10, 'Lütfen konuyla ilgili en az birkaç kelimelik özet yazın.'],
        [kvkkInput, kvkkInput && kvkkInput.checked, 'Devam etmek için bilgilendirme kutusunu işaretleyin.']
      ];
      for (const [el, ok, msg] of checks) {
        if (!ok) {
          if (el) {
            el.setAttribute('aria-invalid', 'true');
            el.setAttribute('aria-describedby', help.id);
            el.focus();
          }
          help.classList.add('is-error');
          help.textContent = msg;
          return;
        }
      }
      help.classList.remove('is-error');
      const fullName = nameInput.value.trim().slice(0, 120);
      const contact = contactInput.value.trim().slice(0, 160);
      const city = cityInput ? cityInput.value.trim().slice(0, 80) : '';
      const topic = topicSelect ? String(topicSelect.value || 'diger').slice(0, 40) : 'diger';
      const message = messageInput.value.trim().slice(0, 3000);
      const refCode = `OY-${String(Date.now()).slice(-4)}`;
      const docId = `sub-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const todayIso = new Date().toISOString().slice(0, 10);

      if (submitBtn) submitBtn.disabled = true;
      if (submitLabel) submitLabel.textContent = 'Gönderiliyor...';
      help.textContent = '';

      try {
        if (form.dataset.endpoint === 'firestore') {
          const docPath = `projects/${PUBLIC_PROJECT_ID}/databases/(default)/documents/submissions/${docId}`;
          const res = await fetch(
            `https://firestore.googleapis.com/v1/projects/${PUBLIC_PROJECT_ID}/databases/(default)/documents:commit`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                writes: [
                  {
                    update: {
                      name: docPath,
                      fields: {
                        ref: { stringValue: refCode },
                        fullName: { stringValue: fullName },
                        contact: { stringValue: contact },
                        city: { stringValue: city },
                        topic: { stringValue: topic },
                        priority: { stringValue: 'normal' },
                        status: { stringValue: 'new' },
                        unread: { booleanValue: true },
                        source: { stringValue: 'web_form' },
                        tags: { arrayValue: { values: [] } },
                        notes: { arrayValue: { values: [] } },
                        message: { stringValue: message },
                        createdAt: { stringValue: todayIso }
                      }
                    },
                    currentDocument: { exists: false },
                    updateTransforms: [
                      { fieldPath: 'serverTime', setToServerValue: 'REQUEST_TIME' }
                    ]
                  }
                ]
              })
            }
          );
          if (!res.ok) throw new Error('Firestore error');
          help.textContent = `Talebiniz alındı (Ref: ${refCode}). Menfaat çatışması kontrolü sonrasında sizinle iletişime geçilecektir.`;
          const oldRef = form.querySelector('.enquiry__ref-box');
          if (oldRef) oldRef.remove();
          const refBox = document.createElement('div');
          refBox.className = 'enquiry__ref-box';
          const refInfo = document.createElement('span');
          const strong = document.createElement('strong');
          strong.className = 'mono';
          strong.textContent = refCode;
          refInfo.appendChild(document.createTextNode('Başvuru referans numaranız: '));
          refInfo.appendChild(strong);
          const cpBtn = document.createElement('button');
          cpBtn.type = 'button';
          cpBtn.className = 'icon-btn';
          cpBtn.textContent = 'Referansı kopyala';
          cpBtn.addEventListener('click', async () => { await copyText(refCode); showToast(`${refCode} kopyalandı.`); });
          refBox.appendChild(refInfo); refBox.appendChild(cpBtn);
          help.insertAdjacentElement('afterend', refBox);
          showToast(`Talebiniz alındı (${refCode}).`);
          form.reset();
        } else if (!form.dataset.endpoint) {
          help.textContent = 'Henüz gönderilmedi: bu form sunucuya bağlı değildir. Doğrudan 0322 352 55 45 numarasından ulaşabilirsiniz.';
        } else {
          const res = await fetch(form.dataset.endpoint, { method: 'POST', body: new FormData(form) });
          help.textContent = res.ok
            ? 'Talebiniz alındı. Çatışma kontrolü sonrası dönüş yapılacaktır.'
            : 'İletim sırasında bir sorun oluştu. Lütfen 0322 352 55 45 numarasından ulaşın.';
        }
      } catch {
        help.classList.add('is-error');
        help.textContent = 'İletim sırasında bir sorun oluştu. Lütfen 0322 352 55 45 numarasından doğrudan ulaşın.';
      } finally {
        if (submitBtn) submitBtn.disabled = false;
        if (submitLabel) submitLabel.textContent = origLabel;
      }
    });
  }
})();


// Scroll progress bar & staggered section reveals (progressive, reduced-motion safe)
(() => {
  'use strict';
  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Reading progress hairline
  const bar = document.createElement('div');
  bar.className = 'scroll-progress';
  bar.setAttribute('aria-hidden', 'true');
  document.body.appendChild(bar);

  let ticking = false;
  const updateBar = () => {
    const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const ratio = Math.min(1, Math.max(0, window.scrollY / max));
    bar.style.transform = `scaleX(${ratio.toFixed(4)})`;
    ticking = false;
  };
  window.addEventListener('scroll', () => {
    if (!ticking) {
      ticking = true;
      window.requestAnimationFrame(updateBar);
    }
  }, { passive: true });
  updateBar();

  // Staggered reveal on cards, sections, and FAQ items
  const targets = document.querySelectorAll('main section .section-head, main section .scope-card, main section .faq-item, main section .blog-card, main section .guide-card, .office__card, .enquiry');
  targets.forEach((el, i) => {
    if (el.hasAttribute('data-motion')) return;
    el.setAttribute('data-motion', '');
    el.style.setProperty('--motion-delay', `${(i % 4) * 55}ms`);
  });

  if (reduced || !('IntersectionObserver' in window)) {
    targets.forEach((el) => el.classList.add('is-visible'));
    return;
  }

  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        io.unobserve(entry.target);
      }
    });
  }, { threshold: 0.08, rootMargin: '0px 0px -36px 0px' });

  targets.forEach((el) => io.observe(el));
})();
