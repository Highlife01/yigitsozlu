(() => {
  'use strict';

  const toggle = document.querySelector('[data-menu-toggle]');
  const drawer = document.querySelector('[data-menu-drawer]');
  const iconOpen = document.querySelector('[data-menu-icon-open]');
  const iconClose = document.querySelector('[data-menu-icon-close]');
  if (toggle && drawer) {
    const setMenuOpen = (isOpen) => {
      toggle.setAttribute('aria-expanded', String(isOpen));
      drawer.hidden = !isOpen;
      if (iconOpen) iconOpen.hidden = isOpen;
      if (iconClose) iconClose.hidden = !isOpen;
    };
    toggle.addEventListener('click', () => setMenuOpen(drawer.hidden));
    drawer.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => setMenuOpen(false)));
  }

  const toast = document.querySelector('[data-toast]');
  let timer = null;
  const showToast = (msg) => {
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.add('is-visible');
    clearTimeout(timer);
    timer = setTimeout(() => toast.classList.remove('is-visible'), 2200);
  };

  if (!window.BlogStore) return;

  const params = new URLSearchParams(window.location.search);
  const slug = params.get('slug') || '';
  const allowDraft = params.get('preview') === '1';

  const post = window.BlogStore.getBySlug(slug);
  const catEl = document.querySelector('[data-art-cat]');
  const titleEl = document.querySelector('[data-art-title]');
  const excerptEl = document.querySelector('[data-art-excerpt]');
  const metaEl = document.querySelector('[data-art-meta]');
  const bodyEl = document.querySelector('[data-art-body]');
  const tocEl = document.querySelector('[data-art-toc]');
  const tocListEl = document.querySelector('[data-art-toc-list]');
  const relatedEl = document.querySelector('[data-art-related]');

  const renderArticle = () => {
    const post = window.BlogStore.getBySlug(slug);
    if (!post || (post.status === 'draft' && !allowDraft)) return false;

    document.title = `${post.title} | Yiğitsözlü Marka Patent`;
    // Dynamic SEO / GEO tags + BlogPosting JSON-LD
    const canonicalUrl = `https://markapatent-68356.web.app/yazi?slug=${encodeURIComponent(post.slug)}`;
    const setMeta = (selector, attr, val) => {
      const el = document.querySelector(selector);
      if (el && val) el.setAttribute(attr, val);
    };
    setMeta('meta[name="description"]', 'content', post.excerpt);
    setMeta('link[data-seo-canonical]', 'href', canonicalUrl);
    setMeta('meta[property="og:title"]', 'content', `${post.title} | Yiğitsözlü Marka Patent`);
    setMeta('meta[property="og:description"]', 'content', post.excerpt);
    setMeta('meta[property="og:url"]', 'content', canonicalUrl);
    setMeta('meta[name="twitter:title"]', 'content', `${post.title} | Yiğitsözlü Marka Patent`);
    setMeta('meta[name="twitter:description"]', 'content', post.excerpt);

    const coverRel = window.BlogStore.getCoverImage ? window.BlogStore.getCoverImage(post) : './images/og-yigitsozlu.jpg';
    const coverAbs = coverRel.startsWith('https://')
      ? coverRel
      : `https://markapatent-68356.web.app/${coverRel.replace(/^\.\//, '').replace(/^\//, '')}`;
    setMeta('meta[property="og:image"]', 'content', coverAbs);
    setMeta('meta[name="twitter:image"]', 'content', coverAbs);

    let ldEl = document.getElementById('article-jsonld');
    if (!ldEl) {
      ldEl = document.createElement('script');
      ldEl.id = 'article-jsonld';
      ldEl.type = 'application/ld+json';
      document.head.appendChild(ldEl);
    }
    ldEl.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'BlogPosting',
          headline: post.title,
          description: post.excerpt,
          datePublished: post.date,
          dateModified: post.updatedAt || post.date,
          inLanguage: 'tr-TR',
          articleSection: post.category,
          mainEntityOfPage: canonicalUrl,
          url: canonicalUrl,
          image: coverAbs,
          author: {
            '@type': 'Person',
            name: post.author || 'Av. Oğuz Yiğitsözlü',
            jobTitle: 'Avukat, Marka ve Patent Vekili, Uzman Arabulucu'
          },
          publisher: {
            '@type': 'LegalService',
            '@id': 'https://markapatent-68356.web.app/#firm',
            name: 'Yiğitsözlü Marka Patent',
            logo: {
              '@type': 'ImageObject',
              url: 'https://markapatent-68356.web.app/images/logo-yigitsozlu.png'
            }
          }
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Ana Sayfa', item: 'https://markapatent-68356.web.app/' },
            { '@type': 'ListItem', position: 2, name: 'Blog', item: 'https://markapatent-68356.web.app/blog' },
            { '@type': 'ListItem', position: 3, name: post.title, item: canonicalUrl }
          ]
        }
      ]
    });

    if (catEl) catEl.textContent = post.category;
    if (titleEl) titleEl.textContent = post.title;
    if (excerptEl) excerptEl.textContent = post.excerpt;

    if (metaEl) {
      const items = [
        post.author,
        window.BlogStore.formatDateTR(post.date),
        `${post.readTime} okuma`
      ];
      if (post.status === 'draft') items.push('TASLAK ÖNİZLEME');
      metaEl.replaceChildren(
        ...items.map((txt) => {
          const span = document.createElement('span');
          span.textContent = txt;
          return span;
        })
      );
    }

    if (bodyEl) {
      const headings = window.BlogStore.renderContent(bodyEl, post.content);
      let hIdx = 0;
      bodyEl.querySelectorAll('h2').forEach((h2) => {
        if (/^\s*\d+[\.\)]/.test(h2.textContent || '')) return;
        hIdx += 1;
        h2.setAttribute('data-sec-num', String(hIdx).padStart(2, '0'));
      });
      if (tocEl && tocListEl && headings.length >= 2) {
        tocListEl.replaceChildren(
          ...headings.map(({ id, title }) => {
            const li = document.createElement('li');
            const a = document.createElement('a');
            a.href = `#${id}`;
            a.textContent = title.replace(/^\s*\d+[\.\)]\s*/, '');
            li.appendChild(a);
            return li;
          })
        );
        tocEl.hidden = false;
      }
    }

    if (relatedEl) {
      const allPublished = window.BlogStore.getPublished().filter((p) => p.id !== post.id);
      const sameCat = allPublished.filter((p) => p.category === post.category);
      const rest = allPublished.filter((p) => p.category !== post.category);
      const picks = [...sameCat, ...rest].slice(0, 3);
      relatedEl.replaceChildren(
        ...picks.map((item) => {
          const a = document.createElement('a');
          a.className = 'related-item';
          a.href = `./yazi.html?slug=${encodeURIComponent(item.slug)}`;
          const cat = document.createElement('span');
          cat.className = 'related-item__cat';
          cat.textContent = item.category;
          const t = document.createElement('span');
          t.className = 'related-item__title';
          t.textContent = item.title;
          a.appendChild(cat);
          a.appendChild(t);
          return a;
        })
      );
    }
    const prevNextEl = document.querySelector('[data-art-prevnext]');
    if (prevNextEl) {
      const ordered = window.BlogStore.getPublished();
      const idx = ordered.findIndex((p) => p.id === post.id);
      const prevPost = idx >= 0 && idx + 1 < ordered.length ? ordered[idx + 1] : null;
      const nextPost = idx > 0 ? ordered[idx - 1] : null;
      const cards = [];
      if (prevPost) {
        const a = document.createElement('a');
        a.className = 'prev-next-card';
        a.href = `./yazi.html?slug=${encodeURIComponent(prevPost.slug)}`;
        const dir = document.createElement('span'); dir.className = 'prev-next-card__dir'; dir.textContent = '← Önceki Yazı';
        const ttl = document.createElement('span'); ttl.className = 'prev-next-card__title'; ttl.textContent = prevPost.title;
        a.appendChild(dir); a.appendChild(ttl); cards.push(a);
      }
      if (nextPost) {
        const a = document.createElement('a');
        a.className = 'prev-next-card prev-next-card--next';
        a.href = `./yazi.html?slug=${encodeURIComponent(nextPost.slug)}`;
        const dir = document.createElement('span'); dir.className = 'prev-next-card__dir'; dir.textContent = 'Sonraki Yazı →';
        const ttl = document.createElement('span'); ttl.className = 'prev-next-card__title'; ttl.textContent = nextPost.title;
        a.appendChild(dir); a.appendChild(ttl); cards.push(a);
      }
      if (cards.length) { prevNextEl.replaceChildren(...cards); prevNextEl.hidden = false; }
      else prevNextEl.hidden = true;
    }

    return true;
  };

  if (!renderArticle()) {
    window.BlogStore.syncFromCloud?.().then(() => {
      if (renderArticle()) return;
      document.title = 'Yazı bulunamadı | Yiğitsözlü Marka Patent';
      if (titleEl) titleEl.textContent = 'Yazı bulunamadı';
      if (excerptEl) excerptEl.textContent = 'Aradığınız blog yazısı yayından kaldırılmış veya bağlantı hatalı olabilir.';
      if (bodyEl) {
        const p = document.createElement('p');
        p.textContent = 'Tüm güncel rehber yazılara dönmek için Blog arşivini ziyaret edebilirsiniz.';
        bodyEl.replaceChildren(p);
      }
    });
  } else {
    window.BlogStore.syncFromCloud?.().then(() => renderArticle());
  }

  const copyBtn = document.querySelector('[data-share-copy]');
  if (copyBtn) {
    copyBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(window.location.href);
      } catch {
        const tmp = document.createElement('textarea');
        tmp.value = window.location.href;
        tmp.style.position = 'fixed';
        tmp.style.opacity = '0';
        document.body.appendChild(tmp);
        tmp.select();
        document.execCommand('copy');
        tmp.remove();
      }
      showToast('Yazı bağlantısı kopyalandı.');
    });
  }
})();
