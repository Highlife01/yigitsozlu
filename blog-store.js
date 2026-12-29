(() => {
  'use strict';

  const STORAGE_KEY = 'yigitsozlu_blog_posts_v1';
  const COVER_THEMES = [
    { key: 'cobalt', label: 'Petrol & Altın' },
    { key: 'obsidian', label: 'Koyu Çam' },
    { key: 'teal', label: 'Zümrüt' },
    { key: 'indigo', label: 'Derin Teal' },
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
      .slice(0, 80);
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
    slug: slugify(raw.slug || raw.title) || 'yeni-yazi',
    title: String(raw.title || 'Başlıksız Yazı').trim(),
    category: String(raw.category || 'Marka Tescili').trim(),
    excerpt: String(raw.excerpt || '').trim(),
    date: /^\d{4}-\d{2}-\d{2}$/.test(raw.date || '') ? raw.date : new Date().toISOString().slice(0, 10),
    readTime: String(raw.readTime || estimateReadTime(raw.content)).trim(),
    author: String(raw.author || 'Av. Oğuz Yiğitsözlü').trim(),
    status: raw.status === 'draft' ? 'draft' : 'published',
    coverTheme: COVER_THEMES.some((t) => t.key === raw.coverTheme) ? raw.coverTheme : 'cobalt',
    coverImage: typeof raw.coverImage === 'string' && /^(\.\/|\/|https:\/\/)/.test(raw.coverImage.trim()) ? raw.coverImage.trim() : '',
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

  const CLOUD_PROJECT_ID = 'markapatent-68356';
  let cloudPostsCache = null;
  let cloudPostsAuthoritative = false;

  const isLocalModified = () => {
    try {
      return window.localStorage.getItem(STORAGE_KEY) !== null;
    } catch {
      return false;
    }
  };

  const getAll = () => {
    if (Array.isArray(cloudPostsCache) && cloudPostsAuthoritative) {
      return sortPosts(cloudPostsCache);
    }
    const stored = readRaw();
    if (stored !== null) return sortPosts(stored);
    if (Array.isArray(cloudPostsCache) && cloudPostsCache.length) {
      const merged = new Map(getDefaults().map((p) => [p.slug, p]));
      cloudPostsCache.forEach((cp) => merged.set(cp.slug, cp));
      return sortPosts(Array.from(merged.values()));
    }
    return sortPosts(getDefaults());
  };

  const setCloudPosts = (docs, authoritative = false) => {
    cloudPostsCache = Array.isArray(docs) ? docs.map(normalizePost) : [];
    cloudPostsAuthoritative = Boolean(authoritative);
    window.dispatchEvent(new CustomEvent('yigitsozlu:posts-updated'));
  };

  // Non-blocking Firestore public REST sync for published posts (matches firestore.rules)
  const fromFsVal = (v) => {
    if (!v || typeof v !== 'object') return undefined;
    if ('stringValue' in v) return v.stringValue;
    if ('booleanValue' in v) return v.booleanValue;
    if ('integerValue' in v) return Number(v.integerValue);
    if ('doubleValue' in v) return Number(v.doubleValue);
    return undefined;
  };

  const syncFromCloud = async (opts = {}) => {
    if (!opts.force && isLocalModified()) return getAll();
    try {
      const base = `https://firestore.googleapis.com/v1/projects/${CLOUD_PROJECT_ID}/databases/(default)/documents`;
      const [bundleRes, res] = await Promise.all([
        fetch(`${base}/settings/public_bundle`).catch(() => null),
        fetch(`${base}:runQuery`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            structuredQuery: {
              from: [{ collectionId: 'posts' }],
              where: {
                fieldFilter: {
                  field: { fieldPath: 'status' },
                  op: 'EQUAL',
                  value: { stringValue: 'published' }
                }
              },
              limit: 100
            }
          })
        })
      ]);
      let isAuth = false;
      if (bundleRes && bundleRes.ok) {
        const bJson = await bundleRes.json();
        isAuth = Boolean(fromFsVal(bJson?.fields?.postsAuthoritative));
      }
      if (!res.ok) return getAll();
      const rows = await res.json();
      const docs = (Array.isArray(rows) ? rows : [])
        .map((row) => row.document)
        .filter(Boolean)
        .map((docObj) => {
          const f = docObj.fields || {};
          const docId = String(docObj.name || '').split('/').pop();
          return normalizePost({
            id: docId,
            slug: fromFsVal(f.slug) || fromFsVal(f.title),
            title: fromFsVal(f.title),
            category: fromFsVal(f.category),
            excerpt: fromFsVal(f.excerpt) || '',
            content: fromFsVal(f.content) || '',
            date: fromFsVal(f.date),
            readTime: fromFsVal(f.readTime),
            author: fromFsVal(f.author) || 'Av. Oğuz Yiğitsözlü',
            coverTheme: fromFsVal(f.coverTheme) || 'cobalt',
            coverImage: fromFsVal(f.coverImage) || '',
            featured: Boolean(fromFsVal(f.featured)),
            status: 'published'
          });
        });
      if (docs.length || isAuth) {
        cloudPostsCache = docs;
        cloudPostsAuthoritative = isAuth;
        window.dispatchEvent(new CustomEvent('yigitsozlu:posts-updated'));
      }
    } catch {
      // Fallback silently to local/default posts when offline or Firestore isn't initialized
    }
    return getAll();
  };

  const getPublished = () => getAll().filter((p) => p.status === 'published');

  const getBySlug = (slug) => getAll().find((p) => p.slug === slug) || null;

  const getById = (id) => getAll().find((p) => p.id === id) || null;

  const getCategories = (publishedOnly = false) => {
    const src = publishedOnly ? getPublished() : getAll();
    return Array.from(new Set(src.map((p) => p.category).filter(Boolean)));
  };

  const ensureUniqueSlug = (posts, desiredSlug, excludeId) => {
    const base = slugify(desiredSlug) || 'yeni-yazi';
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

  // Bespoke 16:9 HD editorial covers per article slug (fallback: theme covers)
  const SLUG_IMAGES = {
    'marka-tescili-oncesi-on-arastirma-neden-kritik': './images/blog-01-on-arastirma.jpg',
    'marka-patent-faydali-model-ve-tasarim-farklari': './images/blog-02-farklar-rehberi.jpg',
    'nice-siniflandirmasi-dogru-sinif-secim-rehberi': './images/blog-03-nice-siniflari.jpg',
    'karistirilma-ihtimali-ve-marka-benzerlik-kriterleri': './images/blog-04-benzerlik-kriterleri.jpg',
    'resmi-marka-bulteni-yayimi-ve-itiraz-sureci': './images/blog-05-bulten-itiraz.jpg',
    'kelime-markasi-mi-logo-markasi-mi-tercih-edilmeli': './images/blog-06-kelime-mi-logo-mu.jpg',
    'patent-ve-faydali-modelde-yenilik-ve-teknigin-bilinen-durumu': './images/blog-07-patent-yenilik.jpg',
    'endustriyel-tasarim-tescili-ve-locarno-siniflandirmasi': './images/blog-08-tasarim-locarno.jpg',
    'yazilim-ve-dijital-urunlerde-telif-marka-ve-patent': './images/blog-09-yazilim-telif.jpg',
    'uluslararasi-marka-tescili-madrid-protokolu-ve-euipo': './images/blog-10-uluslararasi-tescil.jpg'
  };

  // Bespoke 4K (3840x2160) architectural studio covers per blog theme (for custom posts)
  const THEME_IMAGES = {
    cobalt: './images/cover-marka-4k.jpg',
    obsidian: './images/cover-patent-4k.jpg',
    bronze: './images/cover-tasarim-4k.jpg',
    slate: './images/cover-rehber-4k.jpg',
    teal: './images/cover-telif-4k.jpg',
    indigo: './images/cover-uluslararasi-4k.jpg'
  };

  const getCoverImage = (post) => {
    if (!post) return THEME_IMAGES.cobalt;
    if (post.coverImage) return post.coverImage;
    if (post.slug && SLUG_IMAGES[post.slug]) return SLUG_IMAGES[post.slug];
    return THEME_IMAGES[post.coverTheme] || THEME_IMAGES.cobalt;
  };

  const createCoverElement = (post, compact = false) => {
    const wrap = document.createElement('div');
    const theme = post.coverTheme || 'cobalt';
    wrap.className = `blog-cover blog-cover--${theme}${compact ? ' blog-cover--compact' : ''}`;
    wrap.setAttribute('aria-hidden', 'true');

    const img = document.createElement('img');
    img.className = 'blog-cover__img';
    img.src = getCoverImage(post);
    img.alt = '';
    img.width = 1344;
    img.height = 756;
    img.loading = 'lazy';
    img.decoding = 'async';

    const cat = document.createElement('span');
    cat.className = 'blog-cover__tag';
    cat.textContent = post.category;

    const code = document.createElement('span');
    code.className = 'blog-cover__meta';
    code.textContent = post.readTime || '5 dk';

    wrap.appendChild(img);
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
    syncFromCloud,
    setCloudPosts,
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
    getCoverImage,
    createCoverElement
  };
})();
