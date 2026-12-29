(() => {
  'use strict';

  if (!window.BlogStore) return;
  const store = window.BlogStore;

  // Toast
  const toast = document.querySelector('[data-toast]');
  let toastTimer = null;
  const showToast = (msg) => {
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('is-visible'), 2500);
  };

  // DOM refs
  const kpiTotal = document.querySelector('[data-kpi-total]');
  const kpiPublished = document.querySelector('[data-kpi-published]');
  const kpiDraft = document.querySelector('[data-kpi-draft]');
  const kpiCategories = document.querySelector('[data-kpi-categories]');
  const searchInput = document.querySelector('[data-dash-search]');
  const catSelect = document.querySelector('[data-dash-cat]');
  const statusSelect = document.querySelector('[data-dash-status]');
  const tbody = document.querySelector('[data-dash-tbody]');
  const quickFilterBtns = Array.from(document.querySelectorAll('[data-quick-filter]'));

  // Editor modal refs
  const editorModal = document.querySelector('[data-editor-modal]');
  const editorHeading = document.querySelector('[data-editor-heading]');
  const editorError = document.querySelector('[data-editor-error]');
  const editorWritePane = document.querySelector('[data-editor-write]');
  const editorPreviewPane = document.querySelector('[data-editor-preview]');
  const previewBody = document.querySelector('[data-preview-body]');
  const editorTabBtns = Array.from(document.querySelectorAll('[data-editor-mode]'));
  const swatchPicker = document.querySelector('[data-swatch-picker]');
  const excerptCount = document.querySelector('[data-excerpt-count]');
  const readtimeLabel = document.querySelector('[data-editor-readtime]');

  const edTitle = document.getElementById('ed-title');
  const edSlug = document.getElementById('ed-slug');
  const edCategory = document.getElementById('ed-category');
  const edDate = document.getElementById('ed-date');
  const edStatus = document.getElementById('ed-status');
  const edAuthor = document.getElementById('ed-author');
  const edExcerpt = document.getElementById('ed-excerpt');
  const edContent = document.getElementById('ed-content');
  const edFeatured = document.getElementById('ed-featured');

  // Confirm modal refs
  const confirmModal = document.querySelector('[data-confirm-modal]');
  const confirmTitle = document.querySelector('[data-confirm-title]');
  const confirmText = document.querySelector('[data-confirm-text]');
  const confirmOk = document.querySelector('[data-confirm-ok]');
  let confirmAction = null;

  let editingId = null;
  let slugManuallyEdited = false;
  let selectedTheme = 'cobalt';

  const SWATCH_COLORS = {
    cobalt: '#1d4ed8',
    obsidian: '#0a162c',
    teal: '#0f766e',
    indigo: '#334195',
    slate: '#334155',
    bronze: '#7c5832'
  };

  const renderSwatches = () => {
    if (!swatchPicker) return;
    swatchPicker.replaceChildren(
      ...store.COVER_THEMES.map((theme) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'swatch-option';
        btn.setAttribute('aria-pressed', String(theme.key === selectedTheme));
        const dot = document.createElement('span');
        dot.className = 'swatch-option__dot';
        dot.style.background = SWATCH_COLORS[theme.key] || '#1d4ed8';
        btn.appendChild(dot);
        btn.appendChild(document.createTextNode(theme.label));
        btn.addEventListener('click', () => {
          selectedTheme = theme.key;
          renderSwatches();
        });
        return btn;
      })
    );
  };

  const openConfirm = (title, message, okLabel, onConfirm) => {
    confirmAction = onConfirm;
    if (confirmTitle) confirmTitle.textContent = title;
    if (confirmText) confirmText.textContent = message;
    if (confirmOk) confirmOk.textContent = okLabel;
    if (confirmModal) confirmModal.hidden = false;
  };

  const closeConfirm = () => {
    confirmAction = null;
    if (confirmModal) confirmModal.hidden = true;
  };

  confirmOk?.addEventListener('click', () => {
    if (typeof confirmAction === 'function') confirmAction();
    closeConfirm();
  });
  document.querySelectorAll('[data-confirm-cancel]').forEach((el) => el.addEventListener('click', closeConfirm));

  const setEditorMode = (mode) => {
    editorTabBtns.forEach((btn) => btn.setAttribute('aria-selected', String(btn.dataset.editorMode === mode)));
    const isPreview = mode === 'preview';
    if (editorWritePane) editorWritePane.hidden = isPreview;
    if (editorPreviewPane) editorPreviewPane.hidden = !isPreview;
    if (isPreview && previewBody) {
      store.renderContent(previewBody, edContent.value || 'Henüz içerik girilmedi.');
    }
  };

  editorTabBtns.forEach((btn) => {
    btn.addEventListener('click', () => setEditorMode(btn.dataset.editorMode));
  });

  const syncEditorHelpers = () => {
    if (excerptCount && edExcerpt) excerptCount.textContent = `${edExcerpt.value.length} / 220`;
    if (readtimeLabel && edContent) readtimeLabel.textContent = `Tahmini okuma: ${store.estimateReadTime(edContent.value)}`;
  };

  edTitle?.addEventListener('input', () => {
    if (!slugManuallyEdited && edSlug) edSlug.value = store.slugify(edTitle.value);
  });
  edSlug?.addEventListener('input', () => {
    slugManuallyEdited = Boolean(edSlug.value.trim());
  });
  edExcerpt?.addEventListener('input', syncEditorHelpers);
  edContent?.addEventListener('input', syncEditorHelpers);

  // Markdown insert helpers
  document.querySelectorAll('[data-insert-md]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!edContent) return;
      const start = edContent.selectionStart ?? edContent.value.length;
      const end = edContent.selectionEnd ?? start;
      const selected = edContent.value.slice(start, end) || 'Metin';
      const type = btn.dataset.insertMd;
      const map = {
        h2: `\n## ${selected}\n`,
        h3: `\n### ${selected}\n`,
        bold: `**${selected}**`,
        list: `\n- ${selected}`,
        quote: `\n> ${selected}\n`
      };
      const snippet = map[type] || selected;
      edContent.setRangeText(snippet, start, end, 'end');
      edContent.focus();
      syncEditorHelpers();
    });
  });

  const openEditor = (post = null) => {
    editingId = post ? post.id : null;
    slugManuallyEdited = Boolean(post);
    selectedTheme = post ? post.coverTheme : 'cobalt';
    if (editorHeading) editorHeading.textContent = post ? 'Yazıyı Düzenle' : 'Yeni Blog Yazısı';
    if (editorError) {
      editorError.hidden = true;
      editorError.textContent = '';
    }
    if (edTitle) edTitle.value = post ? post.title : '';
    if (edSlug) edSlug.value = post ? post.slug : '';
    if (edCategory) edCategory.value = post ? post.category : 'Marka Tescili';
    if (edDate) edDate.value = post ? post.date : new Date().toISOString().slice(0, 10);
    if (edStatus) edStatus.value = post ? post.status : 'published';
    if (edAuthor) edAuthor.value = post ? post.author : 'Av. Oğuz Yiğitsözlü';
    if (edExcerpt) edExcerpt.value = post ? post.excerpt : '';
    if (edContent) edContent.value = post ? post.content : '';
    if (edFeatured) edFeatured.checked = Boolean(post && post.featured);

    renderSwatches();
    syncEditorHelpers();
    setEditorMode('write');
    if (editorModal) editorModal.hidden = false;
    edTitle?.focus();
  };

  const closeEditor = () => {
    if (editorModal) editorModal.hidden = true;
    editingId = null;
  };

  document.querySelectorAll('[data-open-editor]').forEach((btn) => btn.addEventListener('click', () => openEditor(null)));
  document.querySelectorAll('[data-close-editor]').forEach((btn) => btn.addEventListener('click', closeEditor));

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (confirmModal && !confirmModal.hidden) closeConfirm();
      else if (editorModal && !editorModal.hidden) closeEditor();
    }
  });

  // Save post
  document.querySelector('[data-save-post]')?.addEventListener('click', () => {
    const title = edTitle ? edTitle.value.trim() : '';
    const category = edCategory ? edCategory.value.trim() : '';
    const excerpt = edExcerpt ? edExcerpt.value.trim() : '';
    const content = edContent ? edContent.value.trim() : '';

    if (title.length < 4 || !category || excerpt.length < 10 || content.length < 20) {
      if (editorError) {
        editorError.hidden = false;
        editorError.textContent = 'Lütfen başlık (en az 4 karakter), kategori, özet (en az 10 karakter) ve içerik (en az 20 karakter) alanlarını eksiksiz doldurun.';
      }
      setEditorMode('write');
      return;
    }

    const saved = store.save({
      id: editingId || undefined,
      title,
      slug: edSlug ? edSlug.value.trim() : '',
      category,
      date: edDate ? edDate.value : undefined,
      status: edStatus ? edStatus.value : 'published',
      author: edAuthor ? edAuthor.value.trim() || 'Av. Oğuz Yiğitsözlü' : 'Av. Oğuz Yiğitsözlü',
      excerpt,
      content,
      coverTheme: selectedTheme,
      featured: Boolean(edFeatured && edFeatured.checked),
      readTime: store.estimateReadTime(content)
    });

    closeEditor();
    refresh();
    showToast(editingId === saved.id ? `“${saved.title}” güncellendi.` : `“${saved.title}” kaydedildi.`);
  });

  // Refresh KPIs, category filter, and table
  const refreshCategoryDropdown = (posts) => {
    if (!catSelect) return;
    const prev = catSelect.value;
    const cats = Array.from(new Set(posts.map((p) => p.category).filter(Boolean)));
    catSelect.replaceChildren(
      ...['all', ...cats].map((cat) => {
        const opt = document.createElement('option');
        opt.value = cat;
        opt.textContent = cat === 'all' ? 'Tüm kategoriler' : cat;
        return opt;
      })
    );
    catSelect.value = cats.includes(prev) ? prev : 'all';
  };

  const refresh = () => {
    const all = store.getAll();
    const publishedCount = all.filter((p) => p.status === 'published').length;
    const draftCount = all.length - publishedCount;
    const catCount = new Set(all.map((p) => p.category)).size;

    if (kpiTotal) kpiTotal.textContent = String(all.length);
    if (kpiPublished) kpiPublished.textContent = String(publishedCount);
    if (kpiDraft) kpiDraft.textContent = String(draftCount);
    if (kpiCategories) kpiCategories.textContent = String(catCount);

    refreshCategoryDropdown(all);

    const q = store.slugify(searchInput ? searchInput.value : '');
    const cat = catSelect ? catSelect.value : 'all';
    const st = statusSelect ? statusSelect.value : 'all';

    const filtered = all.filter((post) => {
      if (cat !== 'all' && post.category !== cat) return false;
      if (st !== 'all' && post.status !== st) return false;
      if (!q) return true;
      return store.slugify(`${post.title} ${post.slug} ${post.category} ${post.excerpt}`).includes(q);
    });

    if (!tbody) return;
    if (!filtered.length) {
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = 5;
      td.style.textAlign = 'center';
      td.style.padding = '40px 16px';
      td.style.color = 'var(--color-muted)';
      td.textContent = 'Filtreye uygun blog yazısı bulunamadı.';
      tr.appendChild(td);
      tbody.replaceChildren(tr);
      return;
    }

    tbody.replaceChildren(
      ...filtered.map((post) => {
        const tr = document.createElement('tr');

        // Title cell
        const tdTitle = document.createElement('td');
        const cell = document.createElement('div');
        cell.className = 'post-cell';
        const swatch = document.createElement('span');
        swatch.className = `post-swatch post-swatch--${post.coverTheme}`;
        swatch.setAttribute('aria-hidden', 'true');
        const meta = document.createElement('div');
        const t = document.createElement('span');
        t.className = 'post-cell__title';
        t.textContent = post.title;
        if (post.featured) {
          const badge = document.createElement('span');
          badge.className = 'badge-featured';
          badge.textContent = 'ÖNE ÇIKAN';
          t.appendChild(badge);
        }
        const s = document.createElement('span');
        s.className = 'post-cell__slug';
        s.textContent = `/${post.slug} · ${post.readTime}`;
        meta.appendChild(t);
        meta.appendChild(s);
        cell.appendChild(swatch);
        cell.appendChild(meta);
        tdTitle.appendChild(cell);

        // Category cell
        const tdCat = document.createElement('td');
        const pill = document.createElement('span');
        pill.className = 'cat-pill';
        pill.textContent = post.category;
        tdCat.appendChild(pill);

        // Date cell
        const tdDate = document.createElement('td');
        tdDate.className = 'mono';
        tdDate.style.fontSize = '0.76rem';
        tdDate.style.whiteSpace = 'nowrap';
        tdDate.textContent = store.formatDateTR(post.date);

        // Status toggle cell
        const tdStatus = document.createElement('td');
        const stBtn = document.createElement('button');
        stBtn.type = 'button';
        stBtn.className = `status-pill-btn status-pill-btn--${post.status}`;
        stBtn.textContent = post.status === 'published' ? 'Yayında' : 'Taslak';
        stBtn.title = 'Durumu değiştirmek için tıklayın';
        stBtn.addEventListener('click', () => {
          const updated = store.toggleStatus(post.id);
          refresh();
          if (updated) showToast(updated.status === 'published' ? 'Yazı yayına alındı.' : 'Yazı taslağa alındı.');
        });
        tdStatus.appendChild(stBtn);

        // Actions cell
        const tdActions = document.createElement('td');
        const actions = document.createElement('div');
        actions.className = 'row-actions';

        const previewLink = document.createElement('a');
        previewLink.className = 'icon-btn';
        previewLink.href = `./yazi.html?slug=${encodeURIComponent(post.slug)}${post.status === 'draft' ? '&preview=1' : ''}`;
        previewLink.textContent = 'Gör';

        const editBtn = document.createElement('button');
        editBtn.type = 'button';
        editBtn.className = 'icon-btn';
        editBtn.textContent = 'Düzenle';
        editBtn.addEventListener('click', () => openEditor(post));

        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'icon-btn action-danger';
        delBtn.textContent = 'Sil';
        delBtn.addEventListener('click', () => {
          openConfirm(
            'Yazıyı Sil',
            `“${post.title}” başlıklı yazıyı silmek istediğinize emin misiniz?`,
            'Evet, Sil',
            () => {
              store.remove(post.id);
              refresh();
              showToast('Yazı silindi.');
            }
          );
        });

        actions.appendChild(previewLink);
        actions.appendChild(editBtn);
        actions.appendChild(delBtn);
        tdActions.appendChild(actions);

        tr.appendChild(tdTitle);
        tr.appendChild(tdCat);
        tr.appendChild(tdDate);
        tr.appendChild(tdStatus);
        tr.appendChild(tdActions);
        return tr;
      })
    );
  };

  // Filters & sidebar quick links
  searchInput?.addEventListener('input', refresh);
  catSelect?.addEventListener('change', refresh);
  statusSelect?.addEventListener('change', () => {
    quickFilterBtns.forEach((b) => b.classList.toggle('is-active', b.dataset.quickFilter === statusSelect.value));
    refresh();
  });
  quickFilterBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const f = btn.dataset.quickFilter;
      if (statusSelect) statusSelect.value = f;
      quickFilterBtns.forEach((b) => b.classList.toggle('is-active', b === btn));
      refresh();
    });
  });

  // Download helper
  const downloadFile = (filename, content, type) => {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  document.querySelector('[data-export-js]')?.addEventListener('click', () => {
    downloadFile('blog-data.js', store.exportJsFile(), 'application/javascript; charset=utf-8');
    showToast('blog-data.js indirildi. Sunucudaki dosyayla değiştirerek yayınlayabilirsiniz.');
  });

  document.querySelector('[data-export-json]')?.addEventListener('click', () => {
    downloadFile('yigitsozlu-blog-yedek.json', store.exportJson(), 'application/json; charset=utf-8');
    showToast('JSON yedeği indirildi.');
  });

  const importInput = document.querySelector('[data-import-input]');
  document.querySelector('[data-import-trigger]')?.addEventListener('click', () => importInput?.click());
  importInput?.addEventListener('change', async () => {
    const file = importInput.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const imported = store.importJson(text);
      refresh();
      showToast(`${imported.length} yazı başarıyla içe aktarıldı.`);
    } catch (err) {
      showToast(err.message || 'JSON dosyası okunamadı.');
    }
    importInput.value = '';
  });

  document.querySelector('[data-reset-trigger]')?.addEventListener('click', () => {
    openConfirm(
      'Varsayılanlara Dön',
      'Tarayıcıdaki yerel düzenlemeler silinerek başlangıçtaki 10 varsayılan blog yazısı geri yüklenecektir. Devam edilsin mi?',
      'Geri Yükle',
      () => {
        store.resetDefaults();
        refresh();
        showToast('Varsayılan 10 blog yazısı geri yüklendi.');
      }
    );
  });

  refresh();

  // Open new post modal if navigated via ?new=1
  if (new URLSearchParams(window.location.search).get('new') === '1') {
    openEditor(null);
  }
})();
