// ==============================================================================
// PORTAL.JS - Lógica de Micrositios de Clientes y Marcas B2B (ej. /redbull)
// ==============================================================================

document.addEventListener('DOMContentLoaded', async () => {
    // 1. Determinar el portal actual desde URL o pathname
    function getActivePortalSlug() {
        const urlParams = new URLSearchParams(window.location.search);
        const querySlug = urlParams.get('portal') || urlParams.get('brand') || urlParams.get('p');
        if (querySlug) return querySlug.toLowerCase().trim();

        const pathname = window.location.pathname.toLowerCase().replace(/\/+$/, '');
        const segments = pathname.split('/').filter(Boolean);
        
        // ej: /redbull o /portal/redbull
        if (segments.length === 1 && segments[0] !== 'portal' && !segments[0].endsWith('.html')) {
            return segments[0];
        }
        if (segments.length >= 2 && segments[0] === 'portal') {
            return segments[1].replace('.html', '');
        }

        // Si la página se llama redbull.html
        if (pathname.includes('redbull')) {
            return 'redbull';
        }

        return 'redbull'; // Default
    }

    const currentSlug = getActivePortalSlug();

    // DOM Elements
    const heroEl = document.getElementById('portalHero');
    const brandLogoEl = document.getElementById('portalBrandLogo');
    const brandFallbackEl = document.getElementById('portalBrandFallback');
    const heroTitleEl = document.getElementById('portalHeroTitle');
    const heroSubtitleEl = document.getElementById('portalHeroSubtitle');
    const productsGridEl = document.getElementById('portalProductsGrid');
    const resultsCountEl = document.getElementById('portalResultsCount');
    const clearFiltersBtn = document.getElementById('btnClearFilters');
    const drawerClearFiltersBtn = document.getElementById('btnDrawerClearFilters');
    
    // Mobile Drawer
    const btnOpenFilterDrawer = document.getElementById('btnOpenFilterDrawer');
    const btnCloseFilterDrawer = document.getElementById('btnCloseFilterDrawer');
    const drawerOverlay = document.getElementById('portalDrawerOverlay');

    // Modal Elements
    const modalOverlay = document.getElementById('portalModalOverlay');
    const btnCloseModal = document.getElementById('btnCloseModal');
    const modalImg = document.getElementById('modalImg');
    const modalSku = document.getElementById('modalSku');
    const modalTitle = document.getElementById('modalTitle');
    const modalDesc = document.getElementById('modalDesc');
    const btnModalSpecSheet = document.getElementById('btnModalSpecSheet');
    
    // Spec table cells (Exact 10 English fields)
    const specSku = document.getElementById('specSku');
    const specMaterialDesc = document.getElementById('specMaterialDesc');
    const specWidth = document.getElementById('specWidth');
    const specHeight = document.getElementById('specHeight');
    const specDepth = document.getElementById('specDepth');
    const specCubicFt = document.getElementById('specCubicFt');
    const specVoltage = document.getElementById('specVoltage');
    const specRefrigerant = document.getElementById('specRefrigerant');
    const specCanCapacity = document.getElementById('specCanCapacity');
    const specCertsRow = document.getElementById('specCertsRow');

    // Filter "Select All"
    const filterSelectAll = document.getElementById('filterSelectAll');
    const filterSelectAllDrawer = document.getElementById('filterSelectAllDrawer');

    // Data State
    let currentPortal = null;
    let portalProducts = [];
    let filteredProducts = [];
    let searchQuery = '';

    // Helper universal para proxies de imágenes (soporta rutas anidadas como /redbull/merchandisers)
    const toSafeUrl = (url) => {
        if (!url) return '';
        let resolved = url;
        if (typeof window.toProxiedStorageUrl === 'function') {
            resolved = window.toProxiedStorageUrl(url);
        }
        if (resolved && !resolved.startsWith('http://') && !resolved.startsWith('https://') && !resolved.startsWith('data:') && !resolved.startsWith('blob:') && !resolved.startsWith('/')) {
            resolved = '/' + resolved;
        }
        return resolved;
    };

    // 2. Cargar Datos del Portal y sus Productos
    async function loadPortalData() {
        const sb = window.imberaSupabase ? window.imberaSupabase.client() : null;

        // a) Buscar en Supabase directamente (100% Online)
        let portalFoundOnline = false;
        let productsFoundOnline = false;

        if (sb) {
            try {
                const { data: pData, error: pErr } = await sb.from('client_portals').select('*').eq('slug', currentSlug).single();
                if (pData && !pErr) {
                    currentPortal = pData;
                    portalFoundOnline = true;
                }
            } catch(e) {
                console.warn('Error fetching portal from Supabase:', e);
            }

            try {
                const { data: prodsData, error: prodsErr } = await sb.from('portal_products').select('*').eq('portal_slug', currentSlug).eq('is_active', true).order('display_order');
                if (!prodsErr && Array.isArray(prodsData)) {
                    portalProducts = prodsData;
                    productsFoundOnline = true;
                }
            } catch(e) {
                console.warn('Error fetching portal products from Supabase:', e);
            }
        }

        // b) Fallback de contingencia ÚNICAMENTE si Supabase no estuvo disponible
        if (!portalFoundOnline && !currentPortal) {
            try {
                const localPortals = JSON.parse(localStorage.getItem('imbera_client_portals') || '[]');
                const found = localPortals.find(p => p.slug === currentSlug);
                if (found) currentPortal = found;
            } catch(e) {}
        }

        if (!productsFoundOnline && portalProducts.length === 0) {
            try {
                const localProds = JSON.parse(localStorage.getItem('imbera_portal_products') || '[]');
                const found = localProds.filter(p => p.portal_slug === currentSlug && p.is_active !== false);
                if (found && found.length > 0) portalProducts = found;
            } catch(e) {}
        }

        // c) Último recurso estático sólo si la base de datos estaba vacía o inaccesible
        if (!currentPortal && window.IMBERA_PORTALS_DATA && Array.isArray(window.IMBERA_PORTALS_DATA.portals)) {
            currentPortal = window.IMBERA_PORTALS_DATA.portals.find(p => p.slug === currentSlug) || window.IMBERA_PORTALS_DATA.portals[0];
        }

        if (!productsFoundOnline && portalProducts.length === 0 && window.IMBERA_PORTALS_DATA && Array.isArray(window.IMBERA_PORTALS_DATA.products)) {
            portalProducts = window.IMBERA_PORTALS_DATA.products.filter(p => p.portal_slug === currentSlug && p.is_active !== false);
        } else if (portalProducts.length > 0 && window.IMBERA_PORTALS_DATA && Array.isArray(window.IMBERA_PORTALS_DATA.products)) {
            const localSlugProducts = window.IMBERA_PORTALS_DATA.products.filter(p => p.portal_slug === currentSlug);
            const localBySku = new Map();
            localSlugProducts.forEach(p => {
                if (p.sku) localBySku.set(String(p.sku).trim().toLowerCase(), p);
            });

            const seenSkus = new Set();
            portalProducts = portalProducts.map(p => {
                const key = p.sku ? String(p.sku).trim().toLowerCase() : '';
                if (key) seenSkus.add(key);
                const local = key ? localBySku.get(key) : null;
                if (!local) return p;

                return {
                    ...p,
                    is_active: local.is_active === false ? false : p.is_active,
                    title: local.title || p.title,
                    model_name: local.model_name || p.model_name,
                    image_url: local.image_url || p.image_url,
                    spec_sheet_url: local.spec_sheet_url || p.spec_sheet_url,
                    material_description: local.material_description || p.material_description,
                    description: local.description || p.description,
                    width_in: local.width_in || p.width_in,
                    height_in: local.height_in || p.height_in,
                    depth_in: local.depth_in || p.depth_in,
                    cubic_ft: local.cubic_ft || p.cubic_ft,
                    voltage: local.voltage || p.voltage,
                    can_capacity: local.can_capacity || p.can_capacity,
                    refrigerant: local.refrigerant || p.refrigerant,
                    certifications: local.certifications || p.certifications,
                    category: local.category || p.category || p.door_count,
                    categories: Array.isArray(local.categories) ? local.categories : p.categories,
                    pass_through: typeof local.pass_through === 'boolean' ? local.pass_through : p.pass_through
                };
            }).filter(p => p.is_active !== false);

            // Append any newly added active local baseline products not yet present in Supabase response
            localSlugProducts.forEach(lp => {
                const key = lp.sku ? String(lp.sku).trim().toLowerCase() : '';
                if (lp.is_active !== false && key && !seenSkus.has(key)) {
                    portalProducts.push(lp);
                    seenSkus.add(key);
                }
            });

            portalProducts.sort((a, b) => (a.display_order || 999) - (b.display_order || 999));
        }

        // Aplicar configuraciones de diseño
        applyPortalBranding(currentPortal);

        // Renderizar productos (con soporte para pre-filtro ?category= en URL)
        const initialCat = new URLSearchParams(window.location.search).get('category');
        if (initialCat && productsGridEl) {
            const target = initialCat.trim().toLowerCase();
            const catBoxes = document.querySelectorAll('.portal-filter-checkbox[data-group="category"]');
            if (catBoxes.length > 0) {
                catBoxes.forEach(cb => {
                    cb.checked = (cb.value.trim().toLowerCase() === target);
                });
                applyFilters();
                return;
            }
        }

        filteredProducts = [...portalProducts];
        renderProducts(filteredProducts);
    }

    // 3. Aplicar colores y branding dinámico
    function applyPortalBranding(portal) {
        if (!portal) return;

        // Custom properties en CSS
        const root = document.documentElement;
        if (portal.primary_color) root.style.setProperty('--portal-primary', portal.primary_color);
        if (portal.accent_color) root.style.setProperty('--portal-accent', portal.accent_color);
        if (portal.button_color) root.style.setProperty('--portal-button', portal.button_color);
        if (portal.button_text_color) root.style.setProperty('--portal-button-text', portal.button_text_color);

        // SEO y Título de pestaña
        const portalName = portal.name || 'Portal B2B';
        const pageTitle = portal.title || 'Merchandisers';
        if (!document.body.dataset.keepTitle) {
            document.title = `${pageTitle} | ${portalName} - Imbera Cooling`;
        }

        // Banner Hero
        if (heroEl && !heroEl.dataset.keepBg) {
            if (portal.banner_url) {
                heroEl.style.backgroundImage = `url('${toSafeUrl(portal.banner_url)}')`;
            } else {
                heroEl.style.backgroundImage = 'none';
                heroEl.style.backgroundColor = portal.primary_color || '#0C2340';
            }
        }

        // Logotipo de la marca
        if (brandLogoEl && brandFallbackEl && !brandLogoEl.dataset.keepLogo) {
            if (portal.logo_url) {
                brandLogoEl.alt = portalName;
                brandLogoEl.onerror = function() {
                    if (currentSlug === 'redbull' && !this.dataset.fallbackTried) {
                        this.dataset.fallbackTried = 'true';
                        this.src = '/images/redbull-logo.svg';
                        return;
                    }
                    brandLogoEl.style.display = 'none';
                    brandFallbackEl.innerText = portalName;
                    brandFallbackEl.style.display = 'block';
                };
                brandLogoEl.src = toSafeUrl(portal.logo_url);
                brandLogoEl.style.display = 'block';
                brandFallbackEl.style.display = 'none';
            } else {
                brandLogoEl.style.display = 'none';
                brandFallbackEl.innerText = portalName;
                brandFallbackEl.style.display = 'block';
            }
        }

        // Títulos en hero
        if (heroTitleEl && !heroTitleEl.dataset.keepText) {
            heroTitleEl.innerText = portal.title || 'Merchandisers';
        }
        if (heroSubtitleEl && !heroSubtitleEl.dataset.keepText) {
            heroSubtitleEl.innerText = portal.subtitle || '';
        }
    }

    function getProductCategories(p) {
        const list = [];
        if (Array.isArray(p.categories) && p.categories.length > 0) {
            p.categories.forEach(c => {
                if (c && typeof c === 'string') {
                    const clean = c.trim();
                    if (clean && !list.some(existing => existing.toLowerCase() === clean.toLowerCase())) {
                        list.push(clean);
                    }
                }
            });
        } else {
            const primary = (p.category || p.door_count || 'Single door').trim();
            if (primary) list.push(primary);
        }
        if (p.pass_through === true && !list.some(c => c.toLowerCase() === 'pass thru')) {
            list.push('Pass Thru');
        }
        return list.length > 0 ? list : ['Single door'];
    }

    // 4. Renderizar cuadrícula de productos
    function renderProducts(items) {
        if (!productsGridEl) return;

        if (resultsCountEl) {
            resultsCountEl.innerText = `${items.length} merchandisers found.`;
        }

        if (!items || items.length === 0) {
            productsGridEl.innerHTML = `
                <div class="portal-empty-state">
                    <i class="fa-solid fa-filter-circle-xmark"></i>
                    <h3>No matching merchandisers</h3>
                    <p>${searchQuery ? 'Try adjusting your search or category filters to see more results.' : 'Try selecting categories above to see more results.'}</p>
                </div>
            `;
            return;
        }

        productsGridEl.innerHTML = items.map(p => {
            const dims = formatDimensions(p);
            const imgSrc = toSafeUrl(p.image_url) || '/images/Enfriador_VR17.jpg';
            const modelName = p.title || p.sku || 'Merchandiser';
            const categoryName = getProductCategories(p).join(' · ');

            return `
                <div class="portal-card" data-sku="${escapeHtml(p.sku)}">
                    <div class="portal-card-thumb-wrap">
                        <img src="${imgSrc}" alt="${escapeHtml(modelName)}" class="portal-card-thumb" loading="lazy" onerror="if(!this.dataset.errored){this.dataset.errored='1';this.src='/images/Enfriador_VR17.jpg';}">
                    </div>
                    <span class="portal-card-sku">${escapeHtml(modelName)}</span>
                    <h3 class="portal-card-title">${escapeHtml(categoryName)}</h3>
                    <span class="portal-card-dims">${dims}</span>
                </div>
            `;
        }).join('');

        // Event listener a cada tarjeta para abrir el modal
        document.querySelectorAll('.portal-card').forEach(card => {
            card.addEventListener('click', () => {
                const sku = card.getAttribute('data-sku');
                const product = portalProducts.find(p => p.sku === sku);
                if (product) openProductModal(product);
            });
        });
    }

    function formatDimensions(p) {
        if (p.dimensions_text) return escapeHtml(p.dimensions_text);
        const w = p.width_in ? `${p.width_in}" (w)` : '';
        const h = p.height_in ? `${p.height_in}" (h)` : '';
        const d = p.depth_in ? `${p.depth_in}" (d)` : '';
        const parts = [w, h, d].filter(Boolean);
        return parts.length > 0 ? parts.join(' x ') : '';
    }

    // 5. Filtros Dinámicos (Categorías + Buscador en vivo por modelo)
    function getSelectedCategories() {
        const checkedBoxes = document.querySelectorAll('.portal-filter-checkbox[data-group="category"]:checked');
        return Array.from(checkedBoxes).map(cb => cb.value.trim().toLowerCase());
    }

    function syncSearchInputs(val) {
        searchQuery = String(val || '').trim().toLowerCase();
        document.querySelectorAll('.portal-search-input').forEach(inp => {
            if (inp.value !== val) inp.value = val;
            const clearBtn = inp.parentElement ? inp.parentElement.querySelector('.portal-search-clear') : null;
            if (clearBtn) clearBtn.classList.toggle('visible', Boolean(val));
        });
    }

    function applyFilters() {
        const selectedCats = getSelectedCategories();
        const allCategoryCheckboxes = document.querySelectorAll('.portal-filter-checkbox[data-group="category"]');
        
        // Sync "Select all" state
        const allChecked = selectedCats.length === allCategoryCheckboxes.length && allCategoryCheckboxes.length > 0;
        if (filterSelectAll) filterSelectAll.checked = allChecked;
        if (filterSelectAllDrawer) filterSelectAllDrawer.checked = allChecked;

        if (selectedCats.length === 0) {
            filteredProducts = [];
        } else {
            filteredProducts = portalProducts.filter(p => {
                const prodCats = getProductCategories(p).map(c => c.toLowerCase());
                if (!prodCats.some(c => selectedCats.includes(c))) return false;

                if (searchQuery) {
                    const haystack = [
                        p.title,
                        p.sku,
                        p.material_description,
                        ...getProductCategories(p),
                        p.description
                    ].filter(Boolean).join(' ').toLowerCase();
                    if (!haystack.includes(searchQuery)) return false;
                }
                return true;
            });
        }

        renderProducts(filteredProducts);
    }

    function toggleSelectAll(checked) {
        document.querySelectorAll('.portal-filter-checkbox[data-group="category"]').forEach(cb => {
            cb.checked = checked;
        });
        if (filterSelectAll) filterSelectAll.checked = checked;
        if (filterSelectAllDrawer) filterSelectAllDrawer.checked = checked;
        applyFilters();
    }

    function clearFilters() {
        syncSearchInputs('');
        toggleSelectAll(true);
    }

    document.addEventListener('input', (e) => {
        if (e.target.classList.contains('portal-search-input')) {
            syncSearchInputs(e.target.value);
            applyFilters();
        }
    });

    document.addEventListener('click', (e) => {
        const clearBtn = e.target.closest('.portal-search-clear');
        if (clearBtn) {
            syncSearchInputs('');
            applyFilters();
            const wrap = clearBtn.parentElement;
            const inp = wrap ? wrap.querySelector('.portal-search-input') : null;
            if (inp) inp.focus();
        }
    });

    // Sincronizar checkboxes entre desktop y drawer móvil
    document.addEventListener('change', (e) => {
        if (e.target.classList.contains('portal-filter-checkbox')) {
            const val = e.target.value;
            const checked = e.target.checked;
            document.querySelectorAll(`.portal-filter-checkbox[value="${val}"]`).forEach(cb => {
                cb.checked = checked;
            });
            applyFilters();
        } else if (e.target.id === 'filterSelectAll' || e.target.id === 'filterSelectAllDrawer') {
            toggleSelectAll(e.target.checked);
        }
    });

    if (clearFiltersBtn) clearFiltersBtn.addEventListener('click', clearFilters);
    if (drawerClearFiltersBtn) drawerClearFiltersBtn.addEventListener('click', clearFilters);

    // Mobile Drawer Controls
    if (btnOpenFilterDrawer && drawerOverlay) {
        btnOpenFilterDrawer.addEventListener('click', () => {
            drawerOverlay.classList.add('active');
        });
    }
    if (btnCloseFilterDrawer && drawerOverlay) {
        btnCloseFilterDrawer.addEventListener('click', () => {
            drawerOverlay.classList.remove('active');
        });
    }
    if (drawerOverlay) {
        drawerOverlay.addEventListener('click', (e) => {
            if (e.target === drawerOverlay) {
                drawerOverlay.classList.remove('active');
            }
        });
    }

    // 6. Certificaciones SVG Helper
    function renderCertBadges(certStr) {
        if (!certStr) return '-';
        const str = String(certStr).toLowerCase();
        const badges = [];

        // Energy Star 4.0
        if (str.includes('energy') || str.includes('star')) {
            badges.push(`<img src="/redbull/equipos/Energy_Star_logo.svg" alt="Energy Star 4.0" title="Energy Star 4.0" class="portal-cert-badge">`);
        }
        // NSF 7
        if (str.includes('nsf')) {
            badges.push(`<img src="/redbull/equipos/NFS.webp" alt="NSF 7" title="NSF 7" class="portal-cert-badge">`);
        }
        // UL
        if (str.includes('ul')) {
            badges.push(`<img src="/redbull/equipos/UL.webp" alt="UL Listed / Classified" title="UL" class="portal-cert-badge">`);
        }
        // DOE 17
        if (str.includes('doe')) {
            badges.push(`<img src="/redbull/equipos/DOE.svg" alt="DOE 17 Compliant" title="DOE 17 Compliant" class="portal-cert-badge">`);
        }

        if (badges.length === 0) {
            badges.push(`<img src="/redbull/equipos/Energy_Star_logo.svg" alt="Energy Star 4.0" title="Energy Star 4.0" class="portal-cert-badge">`);
            badges.push(`<img src="/redbull/equipos/NFS.webp" alt="NSF 7" title="NSF 7" class="portal-cert-badge">`);
            badges.push(`<img src="/redbull/equipos/UL.webp" alt="UL" title="UL" class="portal-cert-badge">`);
            badges.push(`<img src="/redbull/equipos/DOE.svg" alt="DOE 17" title="DOE 17" class="portal-cert-badge">`);
        }

        let extraNote = '';
        if (str.includes('proceso') || str.includes('process')) {
            extraNote = '<span style="font-size: 11px; color: #d97706; font-weight: 600; margin-left: 4px;">(in process)</span>';
        } else if (str.includes('tbc')) {
            extraNote = '<span style="font-size: 11px; color: #64748b; font-weight: 600; margin-left: 4px;">(TBC)</span>';
        }

        return badges.join('') + extraNote;
    }

    // 7. Modal de Especificaciones Técnicas (Exact 10 English fields)
    function openProductModal(p) {
        if (!modalOverlay) return;

        const imgSrc = toSafeUrl(p.image_url) || '/images/Enfriador_VR17.jpg';
        if (modalImg) modalImg.src = imgSrc;
        if (modalSku) modalSku.innerText = p.sku || '';
        if (modalTitle) modalTitle.innerText = p.title || '';
        if (modalDesc) modalDesc.innerText = p.material_description || p.description || 'Commercial cooler designed for high performance and visual impact.';

        // Technical Specifications (10 exact fields)
        if (specSku) specSku.innerText = p.sku || '-';
        if (specMaterialDesc) specMaterialDesc.innerText = p.material_description || p.description || '-';
        if (specWidth) specWidth.innerText = p.width_in ? `${p.width_in}` : '-';
        if (specHeight) specHeight.innerText = p.height_in ? `${p.height_in}` : '-';
        if (specDepth) specDepth.innerText = p.depth_in ? `${p.depth_in}` : '-';
        if (specCubicFt) specCubicFt.innerText = p.cubic_ft || '-';
        if (specVoltage) specVoltage.innerText = p.voltage || '-';
        if (specRefrigerant) specRefrigerant.innerText = p.refrigerant || p.weight_lbs || '-';
        if (specCanCapacity) specCanCapacity.innerText = p.can_capacity || p.amps || '-';

        const certsVal = p.certifications || p.electrical_req || 'Energy Star 4.0, UL NSF 7, DOE 17';
        if (specCertsRow) {
            specCertsRow.innerHTML = renderCertBadges(certsVal);
        }

        // Botón Ficha Técnica PDF (siempre visible debajo de la fotografía)
        const modalSpecNotice = document.getElementById('modalSpecNotice');
        if (modalSpecNotice) {
            modalSpecNotice.style.display = 'none';
            modalSpecNotice.innerText = '';
        }

        if (btnModalSpecSheet) {
            btnModalSpecSheet.style.display = 'inline-flex';
            if (p.spec_sheet_url) {
                btnModalSpecSheet.href = toSafeUrl(p.spec_sheet_url);
                btnModalSpecSheet.setAttribute('target', '_blank');
                btnModalSpecSheet.onclick = null;
            } else {
                btnModalSpecSheet.href = '#';
                btnModalSpecSheet.removeAttribute('target');
                btnModalSpecSheet.onclick = (e) => {
                    e.preventDefault();
                    if (modalSpecNotice) {
                        modalSpecNotice.innerText = `Spec sheet PDF for ${p.title || p.sku} will be available soon.`;
                        modalSpecNotice.style.display = 'block';
                    }
                };
            }
        }

        modalOverlay.classList.add('active');
        document.body.style.overflow = 'hidden';
    }

    function closeModal() {
        if (!modalOverlay) return;
        modalOverlay.classList.remove('active');
        document.body.style.overflow = '';
    }

    if (btnCloseModal) btnCloseModal.addEventListener('click', closeModal);
    if (modalOverlay) {
        modalOverlay.addEventListener('click', (e) => {
            if (e.target === modalOverlay) closeModal();
        });
    }
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && modalOverlay && modalOverlay.classList.contains('active')) {
            closeModal();
        }
    });

    // Navegación suave y estado activo para secciones (#home, #merchandisers, #about, #contact)
    const navLinks = document.querySelectorAll('.portal-nav-links a[href^="#"]');
    if (navLinks.length > 0) {
        const sectionIds = Array.from(navLinks).map(a => a.getAttribute('href').slice(1));
        const sections = sectionIds.map(id => document.getElementById(id)).filter(Boolean);

        navLinks.forEach(link => {
            link.addEventListener('click', (e) => {
                const targetId = link.getAttribute('href').slice(1);
                const targetEl = document.getElementById(targetId);
                if (targetEl) {
                    e.preventDefault();
                    targetEl.scrollIntoView({ behavior: 'smooth' });
                    navLinks.forEach(l => l.classList.remove('active'));
                    link.classList.add('active');
                }
            });
        });

        if (sections.length > 0 && 'IntersectionObserver' in window) {
            const observer = new IntersectionObserver((entries) => {
                entries.forEach(entry => {
                    if (entry.isIntersecting) {
                        const id = entry.target.id;
                        navLinks.forEach(l => {
                            l.classList.toggle('active', l.getAttribute('href') === `#${id}`);
                        });
                    }
                });
            }, { rootMargin: '-30% 0px -55% 0px' });

            sections.forEach(sec => observer.observe(sec));
        }
    }

    function escapeHtml(str) {
        if (!str) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    const RB_ACCESS_KEY = 'imbera_redbull_unlocked';
    const RB_ACCESS_VAL = 'granted';
    const RB_FALLBACK_HASH = '5d82836a18b4b0d6d81e79df5e65a46eaafe36f1fc580b4789e08bb49960eb3d';

    function isRedBullUnlocked() {
        try {
            if (window.localStorage && localStorage.getItem(RB_ACCESS_KEY) === RB_ACCESS_VAL) {
                return true;
            }
        } catch (e) {}
        try {
            if (window.sessionStorage && sessionStorage.getItem(RB_ACCESS_KEY) === RB_ACCESS_VAL) {
                return true;
            }
        } catch (e) {}
        return false;
    }

    function markRedBullUnlocked() {
        try {
            if (window.localStorage) localStorage.setItem(RB_ACCESS_KEY, RB_ACCESS_VAL);
        } catch (e) {}
        try {
            if (window.sessionStorage) sessionStorage.setItem(RB_ACCESS_KEY, RB_ACCESS_VAL);
        } catch (e) {}
        document.documentElement.classList.remove('rb-locked');
    }

    async function verifyRedBullPassword(password) {
        const cleanPwd = (password || '').trim();
        if (!cleanPwd) return false;

        try {
            const resp = await fetch('/api/redbull-auth', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ password: cleanPwd })
            });
            if (resp.ok) {
                const json = await resp.json();
                return Boolean(json && json.ok);
            }
            if (resp.status === 401 || resp.status === 400) {
                return false;
            }
        } catch (e) {
            // Fall through to SubtleCrypto check only if serverless endpoint is unavailable locally
        }

        if (window.crypto && window.crypto.subtle) {
            const data = new TextEncoder().encode(cleanPwd);
            const hashBuf = await window.crypto.subtle.digest('SHA-256', data);
            const hex = Array.from(new Uint8Array(hashBuf)).map(b => b.toString(16).padStart(2, '0')).join('');
            return hex === RB_FALLBACK_HASH;
        }

        return false;
    }

    function ensureRedBullAccess() {
        if (isRedBullUnlocked()) {
            document.documentElement.classList.remove('rb-locked');
            return Promise.resolve(true);
        }

        document.documentElement.classList.add('rb-locked');

        return new Promise((resolve) => {
            const existing = document.getElementById('rbAccessGate');
            if (existing) existing.remove();

            const gate = document.createElement('div');
            gate.id = 'rbAccessGate';
            gate.className = 'rb-gate-overlay';
            gate.setAttribute('role', 'dialog');
            gate.setAttribute('aria-modal', 'true');
            gate.setAttribute('aria-labelledby', 'rbGateTitle');

            gate.innerHTML = `
                <div class="rb-gate-top-logo">
                    <img src="/images/IMBERA_LOGOTIPO_FULL_COLOR_HORIZONTAL.png" alt="Imbera Cooling">
                </div>
                <div class="rb-gate-card">
                    <div class="rb-gate-brand-badge">
                        <img src="/images/redbull-logo.svg" alt="Red Bull" onerror="this.style.display='none'">
                    </div>
                    <h2 class="rb-gate-title" id="rbGateTitle">Authorized Access</h2>
                    <p class="rb-gate-subtitle">Enter the portal access password to view the Imbera × Red Bull® Merchandisers catalog.</p>
                    <form class="rb-gate-form" id="rbGateForm" autocomplete="off">
                        <div class="rb-gate-input-wrap">
                            <input type="password" id="rbGatePassword" class="rb-gate-input" placeholder="Enter password" required autofocus>
                            <button type="button" id="rbGateToggleVis" class="rb-gate-toggle-vis" aria-label="Show or hide password">
                                <i class="fa-solid fa-eye"></i>
                            </button>
                        </div>
                        <div class="rb-gate-error" id="rbGateError">Invalid password. Please verify and try again.</div>
                        <button type="submit" id="rbGateSubmit" class="rb-gate-submit">Enter Portal</button>
                    </form>
                    <p class="rb-gate-note">Access is remembered on this device so you will only need to enter it once.</p>
                </div>
            `;

            document.body.appendChild(gate);

            const form = document.getElementById('rbGateForm');
            const input = document.getElementById('rbGatePassword');
            const toggleBtn = document.getElementById('rbGateToggleVis');
            const errorEl = document.getElementById('rbGateError');
            const submitBtn = document.getElementById('rbGateSubmit');

            if (toggleBtn && input) {
                toggleBtn.addEventListener('click', () => {
                    const isPwd = input.type === 'password';
                    input.type = isPwd ? 'text' : 'password';
                    const icon = toggleBtn.querySelector('i');
                    if (icon) {
                        icon.className = isPwd ? 'fa-solid fa-eye-slash' : 'fa-solid fa-eye';
                    }
                    input.focus();
                });
            }

            if (input) {
                setTimeout(() => input.focus(), 50);
            }

            if (form) {
                form.addEventListener('submit', async (e) => {
                    e.preventDefault();
                    if (errorEl) errorEl.style.display = 'none';
                    if (submitBtn) {
                        submitBtn.disabled = true;
                        submitBtn.innerText = 'Verifying...';
                    }

                    const ok = await verifyRedBullPassword(input ? input.value : '');

                    if (ok) {
                        markRedBullUnlocked();
                        gate.remove();
                        resolve(true);
                    } else {
                        if (submitBtn) {
                            submitBtn.disabled = false;
                            submitBtn.innerText = 'Enter Portal';
                        }
                        if (errorEl) errorEl.style.display = 'block';
                        if (input) {
                            input.value = '';
                            input.focus();
                        }
                    }
                });
            }
        });
    }

    function initPortalContactForms() {
        const webhookUrl = 'https://default8059ac4314d440839d010804d7a579.80.environment.api.powerplatform.com:443/powerautomate/automations/direct/cu/18/workflows/f9f2be7048b2446b9fa90c0cf8864a97/triggers/manual/paths/invoke?api-version=1&sp=%2Ftriggers%2Fmanual%2Frun&sv=1.0&sig=WeBE8A3U7gpiXqEYiKhPB9V3UzWhXqCUzVXkdrDxUvg';

        const forms = [
            { formId: 'portalHomeContactForm', feedbackId: 'homeFormFeedback', sourceSuffix: 'home' },
            { formId: 'portalContactPageForm', feedbackId: 'contactPageFeedback', sourceSuffix: 'contact' }
        ];

        forms.forEach(({ formId, feedbackId, sourceSuffix }) => {
            const form = document.getElementById(formId);
            const feedback = document.getElementById(feedbackId);
            if (!form) return;

            form.addEventListener('submit', async (e) => {
                e.preventDefault();

                const submitBtn = form.querySelector('button[type="submit"]');
                const originalBtnHtml = submitBtn ? submitBtn.innerHTML : 'Send Inquiry';
                if (submitBtn) {
                    submitBtn.disabled = true;
                    submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Sending...';
                }
                if (feedback) feedback.style.display = 'none';

                const name = form.querySelector('[name="name"]')?.value?.trim() || '';
                const company = form.querySelector('[name="company"]')?.value?.trim() || '';
                const email = form.querySelector('[name="email"]')?.value?.trim() || '';
                const subject = form.querySelector('[name="subject"]')?.value?.trim() || '';
                const message = form.querySelector('[name="message"]')?.value?.trim() || '';

                const leadRow = {
                    full_name: name || 'Red Bull Portal Inquiry',
                    phone: '-',
                    email,
                    units_count: null,
                    state: company || 'Red Bull Portal',
                    product_interest: subject || 'Red Bull Merchandisers Inquiry',
                    message: company ? `[Company: ${company}] ${message}` : message,
                    source_page: `${currentSlug}_${sourceSuffix}`
                };

                const notifyPayload = {
                    nombre: company ? `${name} (${company})` : name,
                    email,
                    telefono: '-',
                    estado: company || 'Red Bull Portal',
                    modelo: subject || 'Red Bull Merchandisers Inquiry',
                    sku: 'Portal Red Bull',
                    cantidad: 'Portal Red Bull',
                    mensaje: message || 'Sin comentarios adicionales',
                    fecha: new Date().toLocaleString('es-MX', { timeZone: 'America/Mexico_City' })
                };

                let dbOk = false;
                let notifyOk = false;

                try {
                    const sb = window.imberaSupabase ? window.imberaSupabase.client() : null;
                    if (sb) {
                        const { error } = await sb.from('leads').insert([leadRow]);
                        if (!error) dbOk = true;
                        else console.warn('Portal lead DB notice:', error);
                    }
                } catch (err) {
                    console.warn('Portal lead DB error:', err);
                }

                try {
                    const res = await fetch('/api/notify-lead', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(notifyPayload)
                    });
                    if (res.ok) notifyOk = true;
                } catch (err) {
                    try {
                        const fallbackRes = await fetch(webhookUrl, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify(notifyPayload)
                        });
                        if (fallbackRes.ok) notifyOk = true;
                    } catch (fallbackErr) {
                        console.warn('Portal notify webhook error:', fallbackErr);
                    }
                }

                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.innerHTML = originalBtnHtml;
                }

                if (dbOk || notifyOk) {
                    if (feedback) {
                        feedback.style.color = '#00457C';
                        feedback.innerText = 'Thank you. Your inquiry has been sent to our team and we will follow up shortly.';
                        feedback.style.display = 'block';
                    }
                    form.reset();
                } else if (feedback) {
                    feedback.style.color = '#dc2626';
                    feedback.innerText = 'We could not deliver your message right now. Please try again or email marketing@imberacooling.com.';
                    feedback.style.display = 'block';
                }
            });
        });
    }

    // Inicializar
    if (currentSlug === 'redbull') {
        const unlocked = await ensureRedBullAccess();
        if (!unlocked) return;
    }

    initPortalContactForms();
    await loadPortalData();
});
