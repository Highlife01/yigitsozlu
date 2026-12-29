(() => {
  'use strict';

  // Mobile drawer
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
    window.addEventListener('resize', () => {
      if (window.innerWidth > 992 && !drawer.hidden) setMenuOpen(false);
    });
  }

  if (!window.BlogStore) return;

  const pillsEl = document.querySelector('[data-category-pills]');
  const searchEl = document.querySelector('[data-blog-search]');
  const featuredSlot = document.querySelector('[data-featured-slot]');
  const gridEl = document.querySelector('[data-blog-grid]');

  let posts = window.BlogStore.getPublished();
  let categories = ['Tümü', ...window.BlogStore.getCategories(true)];
  let activeCategory = 'Tümü';

  const refreshFromStore = () => {
    posts = window.BlogStore.getPublished();
    categories = ['Tümü', ...window.BlogStore.getCategories(true)];
    if (!categories.includes(activeCategory)) activeCategory = 'Tümü';
    renderPills();
    renderPosts();
  };

  const normalize = (str) => window.BlogStore.slugify(String(str || ''));

  const buildCard = (post) => {
    const a = document.createElement('a');
    a.className = 'blog-card';
    a.href = `./yazi.html?slug=${encodeURIComponent(post.slug)}`;
    a.appendChild(window.BlogStore.createCoverElement(post));

    const body = document.createElement('div');
    body.className = 'blog-card__body';

    const date = document.createElement('span');
    date.className = 'blog-card__date';
    date.textContent = `${window.BlogStore.formatDateTR(post.date)} · ${post.author}`;

    const title = document.createElement('h2');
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
  };

  const buildFeatured = (post) => {
    const a = document.createElement('a');
    a.className = 'featured-post';
    a.href = `./yazi.html?slug=${encodeURIComponent(post.slug)}`;
    a.appendChild(window.BlogStore.createCoverElement(post));

    const body = document.createElement('div');
    body.className = 'featured-post__body';

    const eyebrow = document.createElement('span');
    eyebrow.className = 'eyebrow';
    eyebrow.textContent = `Öne çıkan · ${post.category}`;

    const title = document.createElement('h2');
    title.textContent = post.title;

    const excerpt = document.createElement('p');
    excerpt.className = 'office-bio__text';
    excerpt.textContent = post.excerpt;

    const meta = document.createElement('span');
    meta.className = 'blog-card__date';
    meta.textContent = `${window.BlogStore.formatDateTR(post.date)} · ${post.readTime} · ${post.author}`;

    const cta = document.createElement('span');
    cta.className = 'blog-card__foot';
    cta.textContent = 'Rehberi incele →';

    body.appendChild(eyebrow);
    body.appendChild(title);
    body.appendChild(excerpt);
    body.appendChild(meta);
    body.appendChild(cta);
    a.appendChild(body);
    return a;
  };

  const renderPills = () => {
    if (!pillsEl) return;
    pillsEl.replaceChildren(
      ...categories.map((cat) => {
        const count = cat === 'Tümü' ? posts.length : posts.filter((p) => p.category === cat).length;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'nice-chip';
        btn.setAttribute('aria-pressed', String(cat === activeCategory));
        btn.textContent = `${cat} (${count})`;
        btn.addEventListener('click', () => {
          activeCategory = cat;
          renderPills();
          renderPosts();
        });
        return btn;
      })
    );
  };

  const renderPosts = () => {
    if (!gridEl || !featuredSlot) return;
    const q = normalize(searchEl ? searchEl.value : '');
    const filtered = posts.filter((post) => {
      if (activeCategory !== 'Tümü' && post.category !== activeCategory) return false;
      if (!q) return true;
      const hay = normalize(`${post.title} ${post.category} ${post.excerpt} ${post.content}`);
      return hay.includes(q);
    });

    featuredSlot.replaceChildren();
    if (!filtered.length) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      const h = document.createElement('h2');
      h.textContent = 'Aramanızla eşleşen yazı bulunamadı';
      const p = document.createElement('p');
      p.textContent = 'Farklı bir anahtar kelime deneyebilir veya filtreleri temizleyebilirsiniz.';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn--secondary btn--compact';
      btn.textContent = 'Filtreyi temizle';
      btn.addEventListener('click', () => {
        activeCategory = 'Tümü';
        if (searchEl) searchEl.value = '';
        renderPills();
        renderPosts();
      });
      empty.appendChild(h);
      empty.appendChild(p);
      empty.appendChild(btn);
      gridEl.replaceChildren(empty);
      return;
    }

    let listForGrid = filtered;
    if (!q && activeCategory === 'Tümü' && filtered.length > 1) {
      const featured = filtered.find((p) => p.featured) || filtered[0];
      featuredSlot.appendChild(buildFeatured(featured));
      listForGrid = filtered.filter((p) => p.id !== featured.id);
    }

    gridEl.replaceChildren(...listForGrid.map(buildCard));
  };

  if (searchEl) searchEl.addEventListener('input', renderPosts);
  renderPills();
  renderPosts();
  window.addEventListener('yigitsozlu:posts-updated', refreshFromStore);
  window.BlogStore.syncFromCloud?.();
})();
