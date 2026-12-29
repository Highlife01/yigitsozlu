(() => {
  'use strict';

  const STORAGE_KEY = 'yigitsozlu_blog_posts_v1';
  const COVER_THEMES = [
    { key: 'cobalt', label: 'Safir' },
    { key: 'obsidian', label: 'Lacivert' },
    { key: 'teal', label: 'Petrol' },
    { key: 'indigo', label: 'İndigo' },
    { key: 'slate', label: 'Arduvaz' },
    { key: 'bronze', label: 'Bronz' }
  ];

  const MONTHS_TR = [
    'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
    'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'
  ];

  const getDefaults = () => {
    const raw = Array.isArray(window.DEFAULT_BLOG_POSTS) ? window.DEFAULT_BLOG_POSTS : [];
    return raw.map((item) => ({ ...item }));
  };

  const slugify = (text) => {
    const map = {
      'ç': 'c', 'Ç': 'c', 'ğ': 'g', 'Ğ': 'g',
      'ı': 'i', 'İ': 'i', 'I': 'i',
      'ö': 'o', 'Ö': 'o', 'ş': 's', 'Ş': 's',
      'ü': 'u', 'Ü': 'u'
    };
    return String(text || '')
      .replace(/[çÇğĞıİIöÖşŞüÜ]/g, (ch) => map[ch] || ch)
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 80) || 'yeni-yazi';
  };

  const estimateReadTime = (content) => {
    const words = String(content || '').trim().split(/\s+/).filter(Boolean).length;
    const mins = Math.max(1, Math.round(words / 185));
    return `${mins} dk`;
  };

  const formatDateTR = (isoDate) => {
    if (!isoDate) return '';
    const parts = String(isoDate).split('-').map(Number);
    if (parts.length !== 3 || parts.some(Number.isNaN)) return String(isoDate);
    const [year, month, day] = parts;
    const mName = MONTHS_TR[month - 1];
    return mName ? `${day} ${mName} ${year}` : String(isoDate);
  };

  const normalizePost = (raw) => ({
    id: String(raw.id || `post-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`),
    slug: slugify(raw.slug || raw.title),
    title: String(raw.title || 'Başlıksız Yazı').trim(),
    category: String(raw.category || 'Marka Tescili').trim(),
    excerpt: String(raw.excerpt || '').trim(),
    date: /^\d{4}-\d{2}-\d{2}$/.test(raw.date || '') ? raw.date : new Date().toISOString().slice(0, 10),
    readTime: String(raw.readTime || estimateReadTime(raw.content)).trim(),
    author: String(raw.author || 'Av. Oğuz Yiğitsözlü').trim(),
    status: raw.status === 'draft' ? 'draft' : 'published',
    coverTheme: COVER_THEMES.some((t) => t.key === raw.coverTheme) ? raw.coverTheme : 'cobalt',
    featured: Boolean(raw.featured),
    content: String(raw.content || '').trim()
  });

  const sortPosts = (list) => {
    return list.slice().sort((a, b) => {
      if (b.date !== a.date) return b.date.localeCompare(a.date);
      return b.id.localeCompare(a.id);
    });
  };

  const readRaw = () => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (!saved) return null;
      const parsed = JSON.parse(saved);
      return Array.isArray(parsed) ? parsed.map(normalizePost) : null;
    } catch {
      return null;
    }
  };

  const writeRaw = (posts) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(posts));
      return true;
    } catch {
      return false;
    }
  };

  const isLocalModified = () => {
    try {
      return window.localStorage.getItem(STORAGE_KEY) !== null;
    } catch {
      return false;
    }
  };

  const getAll = () => {
    const stored = readRaw();
    return sortPosts(stored !== null ? stored : getDefaults());
  };

  const getPublished = () => getAll().filter((p) => p.status === 'published');

  const getBySlug = (slug) => getAll().find((p) => p.slug === slug) || null;

  const getById = (id) => getAll().find((p) => p.id === id) || null;

  const getCategories = (publishedOnly = false) => {
    const src = publishedOnly ? getPublished() : getAll();
    return Array.from(new Set(src.map((p) => p.category).filter(Boolean)));
  };

  const ensureUniqueSlug = (posts, desiredSlug, excludeId) => {
    const base = slugify(desiredSlug);
    let candidate = base;
    let i = 2;
    while (posts.some((p) => p.slug === candidate && p.id !== excludeId)) {
      candidate = `${base}-${i}`;
      i += 1;
    }
    return candidate;
  };

  const save = (input) => {
    const posts = getAll();
    const existingIdx = posts.findIndex((p) => p.id === input.id);
    const normalized = normalizePost(input);
    normalized.slug = ensureUniqueSlug(posts, normalized.slug || normalized.title, normalized.id);
    if (!input.readTime) normalized.readTime = estimateReadTime(normalized.content);

    if (normalized.featured) {
      posts.forEach((p) => { p.featured = false; });
    }

    if (existingIdx >= 0) {
      posts[existingIdx] = normalized;
    } else {
      posts.unshift(normalized);
    }

    writeRaw(sortPosts(posts));
    return normalized;
  };

  const remove = (id) => {
    const posts = getAll().filter((p) => p.id !== id);
    writeRaw(posts);
    return posts;
  };

  const toggleStatus = (id) => {
    const posts = getAll();
    const target = posts.find((p) => p.id === id);
    if (!target) return null;
    target.status = target.status === 'published' ? 'draft' : 'published';
    writeRaw(posts);
    return target;
  };

  const resetDefaults = () => {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
    return getAll();
  };

  const exportJson = () => JSON.stringify(getAll(), null, 2);

  const exportJsFile = () => {
    const json = JSON.stringify(getAll(), null, 2);
    return `/* Yiğitsözlü Marka Patent — Blog Veri Dosyası */\nwindow.DEFAULT_BLOG_POSTS = ${json};\n`;
  };

  const importJson = (text) => {
    const parsed = JSON.parse(text);
    if (!Array.isArray(parsed)) {
      throw new Error('JSON dosyası bir yazı dizisi (array) olmalıdır.');
    }
    const cleaned = [];
    parsed.forEach((item) => {
      if (!item || typeof item !== 'object' || !item.title) return;
      const post = normalizePost(item);
      post.slug = ensureUniqueSlug(cleaned, post.slug, post.id);
      cleaned.push(post);
    });
    if (!cleaned.length) {
      throw new Error('İçe aktarılacak geçerli yazı bulunamadı.');
    }
    writeRaw(sortPosts(cleaned));
    return sortPosts(cleaned);
  };

  // Safe inline markdown formatter (**bold**, `code`) using DOM nodes only (zero innerHTML XSS)
  const appendInlineFormatted = (parent, text) => {
    const pattern = /(\*\*[^*]+\*\*|`[^`]+`)/g;
    const parts = String(text || '').split(pattern);
    parts.forEach((part) => {
      if (!part) return;
      if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
        const strong = document.createElement('strong');
        strong.textContent = part.slice(2, -2);
        parent.appendChild(strong);
      } else if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
        const code = document.createElement('code');
        code.className = 'inline-code';
        code.textContent = part.slice(1, -1);
        parent.appendChild(code);
      } else {
        parent.appendChild(document.createTextNode(part));
      }
    });
  };

  // Safe block renderer supporting ##, ###, -, >, and paragraphs
  // Returns list of generated H2 headings for Table of Contents
  const renderContent = (container, markdown) => {
    container.replaceChildren();
    const headings = [];
    const lines = String(markdown || '').replace(/\r\n/g, '\n').split('\n');
    let listEl = null;
    let paraLines = [];
    let quoteLines = [];

    const flushPara = () => {
      if (!paraLines.length) return;
      const p = document.createElement('p');
      appendInlineFormatted(p, paraLines.join(' '));
      container.appendChild(p);
      paraLines = [];
    };

    const flushList = () => {
      if (listEl) {
        container.appendChild(listEl);
        listEl = null;
      }
    };

    const flushQuote = () => {
      if (!quoteLines.length) return;
      const bq = document.createElement('blockquote');
      bq.className = 'article-callout';
      const p = document.createElement('p');
      appendInlineFormatted(p, quoteLines.join(' '));
      bq.appendChild(p);
      container.appendChild(bq);
      quoteLines = [];
    };

    lines.forEach((rawLine) => {
      const line = rawLine.trim();
      if (!line) {
        flushPara();
        flushList();
        flushQuote();
        return;
      }

      if (line.startsWith('### ')) {
        flushPara();
        flushList();
        flushQuote();
        const h3 = document.createElement('h3');
        h3.textContent = line.slice(4).trim();
        container.appendChild(h3);
      } else if (line.startsWith('## ')) {
        flushPara();
        flushList();
        flushQuote();
        const title = line.slice(3).trim();
        const id = `bolum-${slugify(title)}`;
        const h2 = document.createElement('h2');
        h2.id = id;
        h2.textContent = title;
        container.appendChild(h2);
        headings.push({ id, title });
      } else if (line.startsWith('- ') || line.startsWith('* ')) {
        flushPara();
        flushQuote();
        if (!listEl) listEl = document.createElement('ul');
        const li = document.createElement('li');
        appendInlineFormatted(li, line.slice(2).trim());
        listEl.appendChild(li);
      } else if (line.startsWith('> ')) {
        flushPara();
        flushList();
        quoteLines.push(line.slice(2).trim());
      } else {
        flushList();
        flushQuote();
        paraLines.push(line);
      }
    });

    flushPara();
    flushList();
    flushQuote();
    return headings;
  };

  // Minimal crisp geometric SVG art per blog cover theme (unique, zero broken stock images)
  const createCoverElement = (post, compact = false) => {
    const wrap = document.createElement('div');
    wrap.className = `blog-cover blog-cover--${post.coverTheme || 'cobalt'}${compact ? ' blog-cover--compact' : ''}`;
    wrap.setAttribute('aria-hidden', 'true');

    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 360 200');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('class', 'blog-cover__art');

    const add = (tag, attrs) => {
      const el = document.createElementNS(ns, tag);
      Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, String(v)));
      svg.appendChild(el);
    };

    // Subtle architectural grid + theme motif
    [60, 120, 180, 240, 300].forEach((x) => {
      add('line', { x1: x, y1: 0, x2: x, y2: 200, stroke: 'currentColor', 'stroke-opacity': '0.1', 'stroke-width': '1' });
    });
    [50, 100, 150].forEach((y) => {
      add('line', { x1: 0, y1: y, x2: 360, y2: y, stroke: 'currentColor', 'stroke-opacity': '0.1', 'stroke-width': '1' });
    });

    const theme = post.coverTheme || 'cobalt';
    if (theme === 'obsidian' || theme === 'indigo') {
      add('circle', { cx: 280, cy: 100, r: 62, stroke: 'currentColor', 'stroke-opacity': '0.28', 'stroke-width': '1.5' });
      add('circle', { cx: 280, cy: 100, r: 38, stroke: 'currentColor', 'stroke-opacity': '0.42', 'stroke-width': '1.5' });
      add('rect', { x: 256, y: 76, width: 48, height: 48, rx: 10, stroke: 'currentColor', 'stroke-opacity': '0.5', 'stroke-width': '1.5' });
    } else if (theme === 'teal') {
      add('rect', { x: 220, y: 40, width: 100, height: 100, rx: 20, stroke: 'currentColor', 'stroke-opacity': '0.28', 'stroke-width': '1.5' });
      add('rect', { x: 245, y: 65, width: 100, height: 100, rx: 20, stroke: 'currentColor', 'stroke-opacity': '0.42', 'stroke-width': '1.5' });
    } else if (theme === 'bronze') {
      add('polygon', { points: '280,32 340,68 340,136 280,172 220,136 220,68', stroke: 'currentColor', 'stroke-opacity': '0.32', 'stroke-width': '1.5' });
      add('polygon', { points: '280,58 318,80 318,124 280,146 242,124 242,80', stroke: 'currentColor', 'stroke-opacity': '0.45', 'stroke-width': '1.5' });
    } else {
      add('path', { d: 'M245 48 H315 V106 C315 135 280 156 280 156 C280 156 245 135 245 106 Z', stroke: 'currentColor', 'stroke-opacity': '0.42', 'stroke-width': '1.6' });
      add('path', { d: 'M264 98 L276 110 L299 84', stroke: 'currentColor', 'stroke-opacity': '0.6', 'stroke-width': '2', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
    }

    const cat = document.createElement('span');
    cat.className = 'blog-cover__tag';
    cat.textContent = post.category;

    const code = document.createElement('span');
    code.className = 'blog-cover__meta';
    code.textContent = post.readTime || '5 dk';

    wrap.appendChild(svg);
    wrap.appendChild(cat);
    wrap.appendChild(code);
    return wrap;
  };

  window.BlogStore = {
    STORAGE_KEY,
    COVER_THEMES,
    getAll,
    getPublished,
    getBySlug,
    getById,
    getCategories,
    save,
    remove,
    toggleStatus,
    resetDefaults,
    isLocalModified,
    exportJson,
    exportJsFile,
    importJson,
    slugify,
    estimateReadTime,
    formatDateTR,
    renderContent,
    createCoverElement
  };
})();
