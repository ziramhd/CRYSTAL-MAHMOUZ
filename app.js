/**
 * CRYSTAL MAHMOUZ - Main Frontend Application Script
 * Dynamic product delivery, instant search engine, and advanced client filters
 * Multi-page compatible (index.html, produit.html)
 */

const CONFIG = {
  // Local storage keys
  LS_GITHUB_TOKEN: 'cm_github_token',
  LS_GITHUB_OWNER: 'cm_github_owner',
  LS_GITHUB_REPO: 'cm_github_repo',
  LS_GITHUB_BRANCH: 'cm_github_branch',
  LS_PRODUCTS_CACHE: 'cm_products_cache',
  
  // Default values
  WHATSAPP_NUMBER: '212600000000', // Default phone number for showroom WhatsApp
  DEFAULT_BRANCH: 'main'
};

// Global State
let productsState = [];

// Global categories config
let categoriesConfig = {
  'lustres': 'Lustres',
  'suspensions': 'Suspensions',
  'lampadaires': 'Lampadaires',
  'berrads': 'Berrads',
  'verres': 'Verres',
  'sucriers': 'Sucriers',
  'tableaux': 'Tableaux',
  'miroirs': 'Miroirs',
  'horloges': 'Horloges'
};

export function getCategoriesConfig() {
  const stored = localStorage.getItem('cm_categories_config');
  if (stored) {
    try {
      const parsed = JSON.parse(stored);
      const oldKeys = ['lustres', 'suspensions', 'tableaux', 'verres', 'appliques', 'lampadaires', 'exterieur'];
      const parsedKeys = Object.keys(parsed);
      const isExactlyOld = parsedKeys.length === oldKeys.length && oldKeys.every(k => parsedKeys.includes(k));
      if (isExactlyOld) {
        localStorage.setItem('cm_categories_config', JSON.stringify(categoriesConfig));
      } else {
        categoriesConfig = parsed;
      }
    } catch(e) {}
  } else {
    localStorage.setItem('cm_categories_config', JSON.stringify(categoriesConfig));
  }
  return categoriesConfig;
}

export function saveCategoriesConfig(newConfig) {
  categoriesConfig = { ...newConfig };
  localStorage.setItem('cm_categories_config', JSON.stringify(categoriesConfig));
}

export function serializeProductsWithConfig(cleanProductsList) {
  // Read fresh config
  const freshConfig = getCategoriesConfig();
  const configObj = {
    id: "config_categories",
    categories_config: freshConfig
  };
  return [...cleanProductsList, configObj];
}

function processLoadedRawProducts(rawArray) {
  if (!Array.isArray(rawArray)) return [];
  
  // Find config block if exists
  const configBlock = rawArray.find(item => item && item.id === 'config_categories');
  if (configBlock && configBlock.categories_config) {
    const loadedConfig = configBlock.categories_config;
    const oldKeys = ['lustres', 'suspensions', 'tableaux', 'verres', 'appliques', 'lampadaires', 'exterieur'];
    const loadedKeys = Object.keys(loadedConfig);
    const isExactlyOld = loadedKeys.length === oldKeys.length && oldKeys.every(k => loadedKeys.includes(k));
    if (isExactlyOld) {
      localStorage.setItem('cm_categories_config', JSON.stringify(categoriesConfig));
      localStorage.setItem('cm_local_modified', 'true');
    } else {
      categoriesConfig = { ...loadedConfig };
      localStorage.setItem('cm_categories_config', JSON.stringify(categoriesConfig));
    }
  } else {
    // If none found, see if we have locally edited ones in localStorage
    const stored = localStorage.getItem('cm_categories_config');
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        const oldKeys = ['lustres', 'suspensions', 'tableaux', 'verres', 'appliques', 'lampadaires', 'exterieur'];
        const parsedKeys = Object.keys(parsed);
        const isExactlyOld = parsedKeys.length === oldKeys.length && oldKeys.every(k => parsedKeys.includes(k));
        if (isExactlyOld) {
          localStorage.setItem('cm_categories_config', JSON.stringify(categoriesConfig));
        } else {
          categoriesConfig = parsed;
        }
      } catch (e) {}
    }
  }
  
  // Filter out any configurations so the app only receives true products
  return rawArray.filter(item => item && item.id !== 'config_categories');
}

/**
 * Robust JSON Loader with hybrid live-GitHub and local CDN fallback caching.
 * Resolves the classic static GitHub Pages cache delay issue!
 */
export async function loadProducts() {
  let list = [];
  // If we have local modifications, prioritize the real-time cache to avoid GitHub api sync lag
  if (localStorage.getItem('cm_local_modified') === 'true') {
    const cached = localStorage.getItem(CONFIG.LS_PRODUCTS_CACHE);
    if (cached) {
      try {
        list = JSON.parse(cached);
        // FORCE REFRESH: If cache is stale or incomplete (has fewer than 40 items), reset cache keys to pull complete DB
        if (list.length < 40) {
          console.warn('L\'ancien cache détecté est incomplet, réinitialisation du stockage local pour charger tous les produits.');
          list = [];
          localStorage.removeItem('cm_local_modified');
          localStorage.removeItem(CONFIG.LS_PRODUCTS_CACHE);
        }
      } catch (e) {}
    }
  }

  if (list.length === 0) {
    // Check if we have GitHub API configs in localStorage or sessionStorage to pull fresh un-cached state
    const token = localStorage.getItem(CONFIG.LS_GITHUB_TOKEN);
    const owner = localStorage.getItem(CONFIG.LS_GITHUB_OWNER);
    const repo = localStorage.getItem(CONFIG.LS_GITHUB_REPO);
    const branch = localStorage.getItem(CONFIG.LS_GITHUB_BRANCH) || CONFIG.DEFAULT_BRANCH;

    if (token && owner && repo) {
      try {
        // Pull live to avoid stale cached builds
          const url = `https://api.github.com/repos/${owner}/${repo}/contents/products.json?ref=${branch}`;
        const r = await fetch(url, {
          headers: { 'Authorization': `token ${token}`, 'Accept': 'application/vnd.github.v3+json' }
        });
        if (r.ok) {
          const data = await r.json();
          const content = decodeURIComponent(escape(atob(data.content.replace(/\s/g, ''))));
          const liveProducts = JSON.parse(content);
          if (Array.isArray(liveProducts)) {
            list = liveProducts;
            localStorage.setItem(CONFIG.LS_PRODUCTS_CACHE, JSON.stringify(liveProducts));
          }
        }
      } catch (e) {
        console.warn('Unable to reach GitHub live products, falling back to local files:', e);
      }
    }
  }

  if (list.length < 15) {
    // Fallback 1: cache
    const cached = localStorage.getItem(CONFIG.LS_PRODUCTS_CACHE);
    if (cached) {
      try {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length >= 15) {
          list = parsed;
          // Fetch in background to update cache for next load only if no custom local modifications exist
          if (localStorage.getItem('cm_local_modified') !== 'true') {
            fetchLocalFile().then(localList => {
              if (localList && localList.length >= 15) {
                localStorage.setItem(CONFIG.LS_PRODUCTS_CACHE, JSON.stringify(localList));
              }
            });
          }
        }
      } catch(e) {}
    }
  }

  if (list == null || !Array.isArray(list) || list.length < 15) {
    list = await fetchLocalFile();
  }

  productsState = processLoadedRawProducts(list);
  return productsState;
}

async function fetchLocalFile() {
  try {
    let res = await fetch('/products.json');
    if (!res.ok) {
      res = await fetch('products.json');
    }
    if (!res.ok) throw new Error(`HTTP Error ${res.status}`);
    const data = await res.json();
    if (Array.isArray(data)) {
      return data;
    }
  } catch (error) {
    console.error('Core error loading products:', error);
  }
  return getFallbackProducts();
}

function getFallbackProducts() {
  return [
    {
      "id": "LUST-CR-001",
      "nom": "Lustre Impérial 'Majesté d'Agadir'",
      "reference": "LUST-AG-01",
      "prix": 34000,
      "categorie": "lustres",
      "description": "Lustre sculptural d'une opulence digne des plus grands palais d'Agadir, paré de cristaux dorés et de bronze ciselé.",
      "images": [
        "https://images.unsplash.com/photo-1513506003901-1e6a35082bf5?w=800&q=80",
        "https://images.unsplash.com/photo-1583847268964-b28dc8f51f92?w=800&q=80",
        "https://images.unsplash.com/photo-1540518614846-7eded433c457?w=800&q=80"
      ],
      "image": "https://images.unsplash.com/photo-1513506003901-1e6a35082bf5?w=800&q=80",
      "date": "2026-06-01",
      "vedette": true,
      "nouveau": true
    },
    {
      "id": "LUST-CR-002",
      "nom": "Lustre d'Apparat 'Bahia Royal'",
      "reference": "LUST-BA-02",
      "prix": 28500,
      "categorie": "lustres",
      "description": "Inspiré des dentelles architecturales andalouses, ce lustre royal diffuse une lumière féerique en rosaces d'or.",
      "images": [
        "https://images.unsplash.com/photo-1543248939-ff40856f65d4?w=800&q=80",
        "https://images.unsplash.com/photo-1565814329452-e1efa11c5b89?w=800&q=80",
        "https://images.unsplash.com/photo-1571238052771-c6e35627d337?w=800&q=80"
      ],
      "image": "https://images.unsplash.com/photo-1543248939-ff40856f65d4?w=800&q=80",
      "date": "2026-06-02",
      "vedette": false,
      "nouveau": true
    },
    {
      "id": "LUST-CR-003",
      "nom": "Lustre Coupole 'Ottoman Royal'",
      "reference": "LUST-OT-03",
      "prix": 42000,
      "categorie": "lustres",
      "description": "Suspension dôme monumentale en filigrane de bronze doré, sertie de perles de cristal de roche taillées main.",
      "images": [
        "https://images.unsplash.com/photo-1565814329452-e1efa11c5b89?w=800&q=80",
        "https://images.unsplash.com/photo-1585412727339-54e4bae3bbf9?w=800&q=80",
        "https://images.unsplash.com/photo-1481277542470-605612bd2d61?w=800&q=80"
      ],
      "image": "https://images.unsplash.com/photo-1565814329452-e1efa11c5b89?w=800&q=80",
      "date": "2026-06-03",
      "vedette": true,
      "nouveau": false
    },
    {
      "id": "LUST-CR-004",
      "nom": "Lustre Cascade 'Moorish Glow'",
      "reference": "LUST-MO-04",
      "prix": 49000,
      "categorie": "lustres",
      "description": "Une cascade poétique combinant ambre chaud marocain et cristal pur biseauté sur monture de laiton brossé.",
      "images": [
        "https://images.unsplash.com/photo-1571238052771-c6e35627d337?w=800&q=80",
        "https://images.unsplash.com/photo-1513519245088-0e12902e5a38?w=800&q=80",
        "https://images.unsplash.com/photo-1563298723-dcfebaa392e3?w=800&q=80"
      ],
      "image": "https://images.unsplash.com/photo-1571238052771-c6e35627d337?w=800&q=80",
      "date": "2026-06-04",
      "vedette": true,
      "nouveau": true
    },
    {
      "id": "LUST-CR-005",
      "nom": "Lustre Couronne 'Etoile de l'Atlas'",
      "reference": "LUST-AT-05",
      "prix": 19500,
      "categorie": "lustres",
      "description": "Couronne octogonale sertie d'arabesques en relief, parfait pour un éclat enveloppant au-dessus d'un salon traditionnel.",
      "images": [
        "https://images.unsplash.com/photo-1585412727339-54e4bae3bbf9?w=800&q=80",
        "https://images.unsplash.com/photo-1505691938895-1758d7feb511?w=800&q=80",
        "https://images.unsplash.com/photo-1541123437800-1bb1317badc2?w=800&q=80"
      ],
      "image": "https://images.unsplash.com/photo-1585412727339-54e4bae3bbf9?w=800&q=80",
      "date": "2026-06-05",
      "vedette": false,
      "nouveau": false
    },
    {
      "id": "LUST-CR-006",
      "nom": "Lustre Palais 'Palais Glaoui'",
      "reference": "LUST-GL-06",
      "prix": 58000,
      "categorie": "lustres",
      "description": "Chef-d'œuvre impérial mariant le cristal soufflé bouche et une structure dorée martelée d'arabesques.",
      "images": [
        "https://images.unsplash.com/photo-1481277542470-605612bd2d61?w=800&q=80",
        "https://images.unsplash.com/photo-1539650116574-8efeb43e2750?w=800&q=80",
        "https://images.unsplash.com/photo-1500137595357-8f371426ab5a?w=800&q=80"
      ],
      "image": "https://images.unsplash.com/photo-1481277542470-605612bd2d61?w=800&q=80",
      "date": "2026-06-06",
      "vedette": true,
      "nouveau": false
    }
  ];
}

/**
 * Standard card rendering component
 */
export function getProductCardHTML(product, options = {}) {
  const isGrid = options.isGrid || false;
  const isNew = isProductNew(product.date) || product.nouveau;
  const badgeHTML = isNew ? `<div class="card-badge" style="position: absolute; top: 12px; left: 12px; background: var(--gold); color: #111; font-size: 10px; font-weight: 700; letter-spacing: 1.5px; text-transform: uppercase; padding: 4px 10px; border-radius: 3px; z-index:2;">Nouveau</div>` : '';
  const isFeatured = product.vedette ? `<div class="card-badge-feat" style="position: absolute; top: 12px; right: 12px; background: rgba(0,0,0,0.7); border:1px solid var(--gold); color: var(--gold); font-size: 9px; letter-spacing: 1px; text-transform: uppercase; padding: 3px 8px; border-radius: 3px; z-index:2;">✦ Vedette</div>` : '';

  const imageUrl = product.image || (product.images && product.images[0]) || 'https://images.unsplash.com/photo-1543248939-ff40856f65d4?w=600&q=80';

  return `
    <a href="produit.html?id=${encodeURIComponent(product.id)}" class="card ${isGrid ? 'grid-card' : ''}" id="card-${product.id}">
      <div class="card-img" style="position: relative; height: 260px; overflow: hidden;">
        ${badgeHTML}
        ${isFeatured}
        <img src="${imageUrl}" alt="${product.nom}" style="width: 100%; height: 100%; object-fit: cover; transition: transform 0.8s ease;" onerror="this.onerror=null; this.src='https://images.unsplash.com/photo-1513506003901-1e6a35082bf5?w=600&q=80'">
      </div>
      <div class="card-info" style="padding: 18px; display: flex; flex-direction: column; gap: 6px;">
        <span class="card-ref" style="font-size: 11px; color: var(--text-muted); letter-spacing: 1.2px; text-transform: uppercase;">Réf: ${product.reference || product.id}</span>
        <h3 class="card-name" style="font-family: 'Playfair Display', serif; font-size: 17px; color: var(--text); line-height: 1.3; font-weight:500;">${product.nom}</h3>
        <span class="card-price" style="color: var(--gold); font-size: 18px; font-weight: 600; margin-top: 4px;">${Number(product.prix).toLocaleString('fr-MA')} MAD</span>
      </div>
    </a>
  `;
}

function isProductNew(dateStr) {
  if (!dateStr) return false;
  const d = new TextEncoder() ? new Date(dateStr) : new Date();
  const now = new Date();
  const diffDays = (now - d) / (1000 * 60 * 60 * 24);
  return diffDays <= 30; // considered new if added within 30 days
}

/**
 * INDEX PAGES - Carousels & Highlights Injector
 */
export function initIndexUI() {
  const nouveautesGrid = document.getElementById('nouveautes-grid');
  
  if (productsState.length === 0) {
    const loaders = document.querySelectorAll('.loading');
    loaders.forEach(l => l.innerHTML = `<span style="color: var(--text-muted);">Aucun produit disponible pour le moment.</span>`);
    return;
  }

  // 1. Render Nouveautés (filters key "nouveau" or sorts by date)
  if (nouveautesGrid) {
    const listNew = [...productsState]
      .filter(p => p.nouveau || isProductNew(p.date))
      .sort((a,b) => new Date(b.date) - new Date(a.date))
      .slice(0, 8);

    if (listNew.length > 0) {
      nouveautesGrid.innerHTML = listNew.map(p => getProductCardHTML(p, { isGrid: true })).join('');
    } else {
      // If no marked news, show the newest additions overall
      const listRecent = [...productsState]
        .sort((a,b) => new Date(b.date) - new Date(a.date))
        .slice(0, 8);
      nouveautesGrid.innerHTML = listRecent.map(p => getProductCardHTML(p, { isGrid: true })).join('');
    }
  }

  // 2. Render each Category Carousel Dynamically
  const categories = getAllCategories(productsState);

  // Update Highlight Navbar inside #catalogue first so header navigation matches the dynamic categories perfectly!
  const navContainer = document.getElementById('catalogue');
  if (navContainer) {
    let navHTML = `<a href="#nouveautes" class="flex-shrink-0 border border-[#D4AF37]/25 text-[#A39E93] text-xs uppercase tracking-[1px] py-2 px-5 rounded-full hover:border-[#D4AF37] hover:text-[#D4AF37] transition-all font-medium">✦ Nouveautés</a>`;
    categories.forEach(cat => {
      navHTML += `
        <a href="categorie.html?cat=${cat.key}" class="flex-shrink-0 border border-[#D4AF37]/20 text-[#A39E93] text-xs uppercase tracking-[1px] py-2 px-5 rounded-full hover:border-[#D4AF37] hover:text-[#D4AF37] transition-all font-medium">${cat.label}</a>
      `;
    });
    navContainer.innerHTML = navHTML;
  }

  // Render carousel section shells
  const container = document.getElementById('dynamic-carousels-container');
  if (container) {
    let sectionsHTML = '';
    categories.forEach((cat, index) => {
      // Alternate background for visual rhythm
      const isBg = (index % 2 === 1);
      const bgStyleClass = isBg ? 'bg-[#0a0a0a]' : '';
      const limitContainerHTML = !isBg ? 'max-w-7xl mx-auto' : '';
      const wrapperStart = isBg ? '<div class="max-w-7xl mx-auto">' : '';
      const wrapperEnd = isBg ? '</div>' : '';
      
      sectionsHTML += `
        <section id="sec-${cat.key}" class="py-16 px-[5%] ${bgStyleClass} ${limitContainerHTML}">
          ${wrapperStart}
            <div class="text-center">
              <h2 class="font-['Playfair_Display'] text-[28px] md:text-[34px] text-[#D4AF37] font-normal">${cat.label}</h2>
              <p class="mt-1 mb-4">
                <a href="categorie.html?cat=${cat.key}" class="text-xs uppercase tracking-[2px] text-[#A39E93] hover:text-[#D4AF37] transition-all duration-200 font-sans font-semibold">Voir la collection exclusive ➔</a>
              </p>
            </div>
            <div class="section-line"></div>
            <div class="carousel-wrap">
              <button class="arrow-btn left" onclick="window.slideCarousel('car-${cat.key}', -900)">❮</button>
              <div class="carousel" id="car-${cat.key}">
                <!-- Populated below -->
              </div>
              <button class="arrow-btn right" onclick="window.slideCarousel('car-${cat.key}', 900)">❯</button>
            </div>
          ${wrapperEnd}
        </section>
      `;
    });
    container.innerHTML = sectionsHTML;
  }

  // Populate actual items for each dynamic carousel
  categories.forEach(cat => {
    const el = document.getElementById(`car-${cat.key}`);
    if (el) {
      const filtered = productsState.filter(p => p.categorie && p.categorie.toLowerCase() === cat.key.toLowerCase());
      if (filtered.length > 0) {
        const limited = filtered.slice(0, 5);
        el.innerHTML = limited.map(p => getProductCardHTML(p)).join('');
      } else {
        el.innerHTML = `
          <div style="padding: 40px; text-align: center; color: var(--text-muted); width: 100%; border: 1px dashed rgba(212,175,55,0.1); border-radius: 8px;">
            Pièces sur commande — Contactez notre Showroom
          </div>`;
      }
    }
  });
}

/**
 * DETAIL PAGE - Dynamic single product query & builder
 */
export function initProductUI() {
  const urlParams = new URLSearchParams(window.location.search);
  const productId = urlParams.get('id');

  if (!productId) {
    const detailContainer = document.getElementById('product-detail-container');
    if (detailContainer) {
      detailContainer.innerHTML = `
        <div style="text-align: center; padding: 100px 20px;">
          <h2 style="font-family:'Playfair Display', serif; color: var(--gold); font-size:32px;">Produit introuvable</h2>
          <p style="color: var(--text-muted); font-size:18px; margin: 20px 0 40px;">L'identifiant du produit est manquant ou invalide.</p>
          <a href="index.html" class="hero-cta">Retour à l'accueil</a>
        </div>`;
    }
    return;
  }

  const product = productsState.find(p => p.id === productId || p.reference === productId);

  if (!product) {
    const detailContainer = document.getElementById('product-detail-container');
    if (detailContainer) {
      detailContainer.innerHTML = `
        <div style="text-align: center; padding: 100px 20px;">
          <h2 style="font-family:'Playfair Display', serif; color: var(--gold); font-size:32px;">Produit non répertorié</h2>
          <p style="color: var(--text-muted); font-size:18px; margin: 20px 0 40px;">Désolé, cette pièce n'existe pas ou a été retirée du catalogue.</p>
          <a href="index.html" class="hero-cta">Retour à l'accueil</a>
        </div>`;
    }
    return;
  }

  // 1. Build document title
  document.title = `${product.nom} | CRYSTAL MAHMOUZ — Luxury Lighting`;

  // 2. Setup images list
  const pImages = product.images || [product.image];
  const mainImageSrc = pImages[0] || 'https://images.unsplash.com/photo-1543248939-ff40856f65d4?w=800&q=80';

  // 3. Elements mapping injection
  const galleryThumbnails = document.getElementById('gallery-thumbnails');
  const mainImageContainer = document.getElementById('main-image-container');

  if (mainImageContainer) {
    mainImageContainer.innerHTML = `
      <div class="zoom-box" id="zoom-box-wrapper" style="position: relative; overflow: hidden; cursor: crosshair; aspect-ratio: 1; border: 1px solid rgba(212,175,55,0.15); border-radius: 12px; display:flex; align-items:center; justify-content:center; background: #0c0c0c;">
        <img src="${mainImageSrc}" id="zoom-img" alt="${product.nom}" style="width: 100%; height: 100%; object-fit: cover; transform-origin: center center; transition: transform 0.1s ease-out;" onerror="this.onerror=null; this.src='https://images.unsplash.com/photo-1513506003901-1e6a35082bf5?w=800&q=80'">
      </div>
    `;
    setupZoomEngine();
  }

  if (galleryThumbnails && pImages.length > 0) {
    galleryThumbnails.innerHTML = pImages.map((img, idx) => `
      <div class="thumb ${idx === 0 ? 'active' : ''}" style="width: 76px; height: 76px; border-radius: 8px; border: 1px solid ${idx === 0 ? 'var(--gold)' : 'rgba(215,175,55,0.15)'}; overflow: hidden; cursor: pointer; transition: 0.3s; opacity: ${idx === 0 ? '1' : '0.6'};" onclick="switchMainImage('${img}', this)">
        <img src="${img}" alt="Vue ${idx + 1}" style="width: 100%; height: 100%; object-fit: cover;" onerror="this.onerror=null; this.src='https://images.unsplash.com/photo-1513506003901-1e6a35082bf5?w=800&q=80'">
      </div>
    `).join('');
  }

  // 4. Specs injection
  const pNom = document.getElementById('prod-nom');
  const pRef = document.getElementById('prod-ref');
  const pPrix = document.getElementById('prod-prix');
  const pCat = document.getElementById('prod-cat');
  const pCatLink = document.getElementById('prod-cat-link');
  const pDesc = document.getElementById('prod-desc');
  const badgeWrap = document.getElementById('prod-badge-wrap');

  if (pNom) pNom.textContent = product.nom;
  if (pRef) pRef.textContent = `Référence: ${product.reference || product.id}`;
  if (pPrix) pPrix.textContent = `${Number(product.prix).toLocaleString('fr-MA')} MAD`;
  if (pCat) pCat.textContent = getFriendlyCategoryName(product.categorie);
  if (pCatLink && product.categorie) {
    pCatLink.setAttribute('href', `categorie.html?cat=${encodeURIComponent(product.categorie.toLowerCase())}`);
  }
  if (pDesc) pDesc.textContent = product.description || "Aucune description fournie pour cette pièce d'exception. Veuillez contacter notre équipe de conseillers artistiques pour obtenir les dimensions et fiches techniques détaillées de ce luminaire.";

  if (badgeWrap) {
    let badges = '';
    if (product.nouveau || isProductNew(product.date)) {
      badges += `<span class="badge" style="background: var(--gold); color: #111; font-size: 11px; font-weight:700; padding:4px 12px; border-radius:3px; letter-spacing:1px; text-transform:uppercase;">Nouveauté</span>`;
    }
    if (product.vedette) {
      badges += `<span class="badge" style="border: 1px solid var(--gold); color: var(--gold); font-size: 11px; padding:3px 12px; border-radius:3px; letter-spacing:1.5px; text-transform:uppercase; background: rgba(212,175,55,0.1);">✦ Pièce Vedette</span>`;
    }
    badgeWrap.innerHTML = badges;
  }

  // 5. Setup Action WhatsApp Order Button!
  const waBtn = document.getElementById('btn-order-wa');
  if (waBtn) {
    const rawNum = CONFIG.WHATSAPP_NUMBER;
    const currentUrl = window.location.href;
    const customMessage = `Bonjour CRYSTAL MAHMOUZ,\n\nJe souhaiterais avoir plus d'informations ou passer commande du luminaire haut de gamme suivant :\n\n- Nom : ${product.nom}\n- Référence : ${product.reference || product.id}\n- Prix : ${Number(product.prix).toLocaleString('fr-MA')} MAD\n- Lien catalogue : ${currentUrl}\n\nMerci d'avance pour votre aide d'expert !`;
    const waUrl = `https://wa.me/${rawNum}?text=${encodeURIComponent(customMessage)}`;
    waBtn.setAttribute('href', waUrl);
    waBtn.setAttribute('target', '_blank');
  }

  // 5b. Setup elegant unified Share trigger for the product
  window.shareProductPrestige = function() {
    const shareMessage = `Découvrez cette pièce de prestige sur CRYSTAL MAHMOUZ :\n\n*${product.nom}*\nRef: ${product.reference || product.id}\n${Number(product.prix).toLocaleString('fr-MA')} MAD\n\nConsulter le catalogue de luxe ici :`;
    const shareData = {
      title: `Crystal Mahmouz - ${product.nom}`,
      text: shareMessage,
      url: window.location.href
    };

    if (navigator.share) {
      navigator.share(shareData)
        .catch((error) => {
          if (error.name !== 'AbortError') {
            copyToClipboardFallback();
          }
        });
    } else {
      copyToClipboardFallback();
    }

    function copyToClipboardFallback() {
      navigator.clipboard.writeText(window.location.href).then(() => {
        const toast = document.getElementById('copy-success-toast');
        if (toast) {
          toast.classList.remove('hidden');
          setTimeout(() => {
            toast.classList.add('hidden');
          }, 4500);
        }
      }).catch(() => {
        alert("Lien de prestige copié dans votre presse-papiers :\n" + window.location.href);
      });
    }
  };

  // 6. Similar Products Recommendation Engine
  const recommendedGrid = document.getElementById('recommandations-grid');
  if (recommendedGrid) {
    const similar = productsState
      .filter(p => p.categorie === product.categorie && p.id !== product.id)
      .slice(0, 4);

    if (similar.length > 0) {
      recommendedGrid.innerHTML = similar.map(p => getProductCardHTML(p, { isGrid: true })).join('');
    } else {
      // Fallback: newest premium overall
      const alternative = productsState
        .filter(p => p.id !== product.id)
        .slice(0, 4);
      recommendedGrid.innerHTML = alternative.map(p => getProductCardHTML(p, { isGrid: true })).join('');
    }
  }
}

/**
 * Thumbnail Switch action
 */
window.switchMainImage = function(imgSrc, sender) {
  const mainImg = document.getElementById('zoom-img');
  if (mainImg) {
    mainImg.setAttribute('src', imgSrc);
  }
  document.querySelectorAll('#gallery-thumbnails .thumb').forEach(t => {
    t.style.borderColor = 'rgba(215,175,55,0.15)';
    t.style.opacity = '0.6';
  });
  if (sender) {
    sender.style.borderColor = 'var(--gold)';
    sender.style.opacity = '1';
  }
};

/**
 * High quality zoom element lens action (Mouse event-driven zoom coordinates)
 */
function setupZoomEngine() {
  const box = document.getElementById('zoom-box-wrapper');
  const img = document.getElementById('zoom-img');
  if (!box || !img) return;

  box.addEventListener('mousemove', (e) => {
    const rect = box.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    
    // Convert to percentage
    const xPercent = (x / rect.width) * 100;
    const yPercent = (y / rect.height) * 100;

    img.style.transformOrigin = `${xPercent}% ${yPercent}%`;
    img.style.transform = 'scale(2.0)';
  });

  box.addEventListener('mouseleave', () => {
    img.style.transform = 'scale(1.0)';
    img.style.transformOrigin = 'center center';
  });
}

export function getFriendlyCategoryName(key) {
  if (!key) return "Luminaires";
  const dict = getCategoriesConfig();
  return dict[key.toLowerCase()] || (key.charAt(0).toUpperCase() + key.slice(1));
}

export function getAllCategories(products) {
  const dict = getCategoriesConfig();
  const keys = Object.keys(dict);
  return keys.map(key => ({
    key: key,
    label: dict[key]
  }));
}

/**
 * SEARH OVERLAYS & AUTO-SUGGESTION
 */
let searchTimer;
export function querySearch(keyword) {
  clearTimeout(searchTimer);
  const qStr = keyword.trim().toLowerCase();
  
  const searchResultsOverlay = document.getElementById('search-results');
  const searchGrid = document.getElementById('search-grid');
  const searchTitle = document.getElementById('search-title');

  if (!qStr) {
    if (searchResultsOverlay) searchResultsOverlay.classList.remove('active');
    document.body.style.overflow = '';
    return;
  }

  // Active searching
  searchTimer = setTimeout(() => {
    const terms = qStr.split(' ');
    const results = productsState.filter(p => {
      const srcStr = `${p.nom} ${p.id} ${p.reference || ''} ${p.categorie} ${p.description || ''}`.toLowerCase();
      return terms.every(t => srcStr.includes(t));
    });

    if (searchTitle) {
      searchTitle.textContent = `${results.length} création${results.length !== 1 ? 's' : ''} trouvée${results.length !== 1 ? 's' : ''} pour "${keyword}"`;
    }

    if (searchGrid) {
      if (results.length > 0) {
        searchGrid.innerHTML = results.map(p => getProductCardHTML(p, { isGrid: true })).join('');
      } else {
        searchGrid.innerHTML = `
          <div style="grid-column: 1/-1; text-align: center; padding: 80px 20px; color: var(--text-muted);">
            <span style="font-size: 32px; display:block; margin-bottom:12px;">🔍</span>
            Aucune pièce ne correspond à votre recherche.<br>
            <span style="font-size: 14px; font-style: italic;">Essayez d'autres mots clés (ex: Cristal, Or, Laiton...)</span>
          </div>`;
      }
    }

    if (searchResultsOverlay) searchResultsOverlay.classList.add('active');
    document.body.style.overflow = 'hidden'; // Lock scrolling
  }, 200);
}

// Global hook to make search close easily
window.closeSearch = function() {
  const searchResultsOverlay = document.getElementById('search-results');
  const searchInput = document.getElementById('search-input');
  if (searchResultsOverlay) searchResultsOverlay.classList.remove('active');
  if (searchInput) searchInput.value = '';
  document.body.style.overflow = '';
};

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') window.closeSearch();
});
