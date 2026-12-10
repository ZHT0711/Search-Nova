// ==UserScript==
// @name         Search Nova — Bing / 百度 / Google
// @namespace    local.search-nova
// @version      1.5.1
// @description  克制纯净 Nova 外观与紫红暖渐变悬停光晕；双列短列优先瀑布流与三行摘要展开、单行快筛栏、统一胶囊分页、卡片操作菜单与骨架/熔断状态；无远程运行依赖。
// @author       基于朋友提供的 Search Material 3 Expressive 9.2 改编
// @homepageURL  https://github.com/ZHT0711/Search-Nova
// @downloadURL  https://raw.githubusercontent.com/ZHT0711/Search-Nova/main/Search-Nova.user.js
// @updateURL    https://raw.githubusercontent.com/ZHT0711/Search-Nova/main/Search-Nova.user.js
// @match        https://www.bing.com/*
// @match        https://cn.bing.com/*
// @match        https://www.baidu.com/*
// @match        https://ipv6.baidu.com/*
// @match        https://www1.baidu.com/*
// @match        https://www.google.com/search*
// @match        https://www.google.com.hk/search*
// @match        https://www.google.co.jp/search*
// @match        https://www.google.com.tw/search*
// @match        https://www.google.co.uk/search*
// @match        https://www.google.de/search*
// @match        https://www.google.fr/search*
// @match        https://encrypted.google.com/search*
// @match        https://www.google.com/
// @match        https://www.google.com.hk/
// @match        https://www.google.com.sg/search*
// @match        https://www.google.ca/search*
// @match        https://www.google.com.au/search*
// @match        https://www.google.co.kr/search*
// @match        https://m.baidu.com/s*
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_addValueChangeListener
// @noframes
// @run-at       document-start
// ==/UserScript==

(function initializeNova() {
    'use strict';
    if (!document.documentElement) {
        const observer = new MutationObserver(() => {
            if (document.documentElement) { observer.disconnect(); initializeNova(); }
        });
        observer.observe(document, { childList: true });
        return;
    }
    if (document.documentElement.dataset.searchNovaLoaded) return;
    document.documentElement.dataset.searchNovaLoaded = '1';
    function detectSiteKey() {
        const h = location.hostname.toLowerCase();
        if (['www.bing.com', 'cn.bing.com'].includes(h)) return 'bing';
        if (['www.baidu.com', 'ipv6.baidu.com', 'www1.baidu.com', 'm.baidu.com'].includes(h)) return 'baidu';
        if (/^(?:www|encrypted)\.google\.(?:com|com\.hk|co\.jp|com\.tw|co\.uk|de|fr|com\.sg|ca|com\.au|co\.kr)$/.test(h)) return 'google';
        return null;
    }

    const SITE_KEY = detectSiteKey();
    if (!SITE_KEY) return;

    const ADAPTERS = {
        bing: {
            key: 'bing',
            label: 'Bing',
            isSerp: () => {
                if (new URLSearchParams(location.search).get('showconv') === '1' || document.body?.classList.contains('b_sydConvMode')) return false;
                return /^\/search\b/i.test(location.pathname) || Boolean(document.getElementById('b_results'));
            },
            getQuery: (urlStr = location.href) => {
                try { return (new URL(urlStr, location.origin).searchParams.get('q') || '').trim().toLowerCase(); }
                catch { return ''; }
            },
            getSearchKey: () => {
                const sp = new URLSearchParams(location.search);
                return `bing|${location.pathname}|${(sp.get('q') || '').trim().toLowerCase()}|${sp.get('ensearch') || ''}|${sp.get('filters') || ''}`;
            },
            resultsSelector: '#b_results',
            contentScopeSelector: '#b_content',
            cardMatchSelector: 'li.b_algo, li.b_ans:not(:empty)',



            preloader: {
                enabled: true,
                offsetParam: 'first',
                offsetStep: 10,
                initialOffsetBase: 1,
                findNextLink: (doc) => doc.querySelector('#b_results a.sb_pagN[href], a.sb_pagN[href]'),
                extractItems: (doc) => {
                    const results = doc.querySelector('#b_results');
                    if (!results) return [];
                    return Array.from(results.children).filter(node => {
                        if (node.tagName !== 'LI') return false;
                        const cls = node.classList;
                        if (cls.contains('b_pag') || cls.contains('b_msg') || cls.contains('b_top')) return false;
                        if (node.querySelector('#brsv3, #b_mrs_DynamicMRS')) return false;
                        return Boolean(node.textContent.trim() || node.querySelector('img, div.rms_iac'));
                    });
                },
                getInsertAnchor: (root) => root.querySelector(':scope > li.b_pag'),
                getItemDedupKey: (el) => {
                    const href = el.querySelector('h2 a[href]')?.getAttribute('href') || '';
                    if (href.includes('/ck/a')) {
                        try {
                            const u = new URL(href, location.origin).searchParams.get('u') || '';
                            if (u.startsWith('a1')) return atob(u.slice(2).replace(/-/g, '+').replace(/_/g, '/'));
                        } catch {}
                    }
                    if (href && !href.includes('/ck/a')) return href;
                    const title = (el.querySelector('h2')?.textContent || '').trim().toLowerCase();
                    const cite = (el.querySelector('cite')?.textContent || '').trim().toLowerCase();
                    return title ? `${title}|${cite}` : href;
                }
            }
        },
        baidu: {
            key: 'baidu',
            label: '百度',
            isSerp: () => location.hostname === 'm.baidu.com' ? /^\/s(?:\/|$)/i.test(location.pathname) && Boolean(document.querySelector('#page #page-bd #results')) : /^\/s\b/i.test(location.pathname) || Boolean(document.getElementById('content_left')),
            getQuery: (urlStr = location.href) => {
                try {
                    const sp = new URL(urlStr, location.origin).searchParams;
                    return (sp.get('wd') || sp.get('word') || '').trim().toLowerCase();
                } catch { return ''; }
            },
            getSearchKey: () => {
                const sp = new URLSearchParams(location.search);
                return `baidu|${location.pathname}|${(sp.get('wd') || sp.get('word') || '').trim().toLowerCase()}|${sp.get('tn') || ''}`;
            },
            resultsSelector: location.hostname === 'm.baidu.com' ? '#page #page-bd #results' : '#content_left',
            contentScopeSelector: location.hostname === 'm.baidu.com' ? '#page #page-bd #results' : '#content_left',
            cardMatchSelector: '.c-container, .result, .result-op',



            preloader: {
                enabled: location.hostname !== 'm.baidu.com',
                offsetParam: 'pn',
                offsetStep: 10,
                initialOffsetBase: 0,
                findNextLink: (doc) => {
                    const links = doc.querySelectorAll('#page a.n[href], #page a[href]');
                    for (const a of links) {
                        if ((a.textContent || '').includes('下一页')) return a;
                    }
                    return null;
                },
                extractItems: (doc) => {
                    const left = doc.querySelector('#content_left');
                    if (!left) return [];
                    return Array.from(left.children).filter(node => {
                        if (node.nodeType !== 1 || node.tagName === 'STYLE' || node.tagName === 'SCRIPT') return false;
                        if (node.id === 'rs' || node.id === 'rs_new') return false;
                        if (!node.classList.contains('c-container') && !node.classList.contains('result') && !node.classList.contains('result-op')) return false;
                        if (node.hasAttribute('ac-ad-hide')) return false;
                        return Boolean(node.textContent.trim() || node.querySelector('img'));
                    });
                },
                getInsertAnchor: (root) => root.querySelector(':scope > #rs, :scope > #rs_new, :scope > #nova-pager-bar'),
                getItemDedupKey: (el) => {
                    const mu = el.getAttribute('mu');
                    if (mu) return mu;
                    const href = el.querySelector('h3 a[href], .c-title a[href]')?.getAttribute('href') || '';
                    if (href && !href.includes('/link?url=')) return href;
                    const title = (el.querySelector('h3, .c-title')?.textContent || '').trim().toLowerCase();
                    const src = (el.querySelector('.c-showurl, .cosc-source-text')?.textContent || '').trim().toLowerCase();
                    return title ? `${title}|${src}` : href;
                }
            }
        },
        google: {
            key: 'google',
            label: 'Google',
            isSerp: () => {
                if (!/^\/search\b/i.test(location.pathname)) return false;
                const sp = new URLSearchParams(location.search);
                const tbm = sp.get('tbm') || '';
                const udm = sp.get('udm') || '';
                if (/^(isch|lcl|shop|flm|vid)$/i.test(tbm) || /^(2|7|18|28|36|39|50)$/.test(udm)) return false;
                return true;
            },
            getQuery: (urlStr = location.href) => {
                try { return (new URL(urlStr, location.origin).searchParams.get('q') || '').trim().toLowerCase(); }
                catch { return ''; }
            },
            getSearchKey: () => {
                const sp = new URLSearchParams(location.search);
                return `google|${location.pathname}|${(sp.get('q') || '').trim().toLowerCase()}|${sp.get('start') || '0'}|${sp.get('tbm') || ''}|${sp.get('udm') || ''}`;
            },
            resultsSelector: '#center_col, #main #rso, #search #rso',
            // 扩大到 #main，覆盖顶部 #atvcap 中的 AI 概览缩略图以及 #rcnt / #rhs
            contentScopeSelector: '#main',
            cardMatchSelector: '.nova-g-card',



            preloader: {
                enabled: true,
                offsetParam: 'start',
                offsetStep: 10,
                initialOffsetBase: 0,
                findNextLink: (doc) => doc.querySelector('a#pnnext[href]'),
                extractItems: (doc) => {
                    const rso = doc.querySelector('#center_col #rso, #main #rso, #search #rso, #rso');
                    if (!rso) return [];
                    return [...rso.querySelectorAll('.MjjYud, .ULSxyf')].filter(node => {
                        if (node.parentElement?.closest('.MjjYud, .ULSxyf')) return false;
                        return Boolean(node.querySelector('h3, a[href], .A6K0A, .vt6azd'));
                    });
                },
                getInsertAnchor: (root) => root.querySelector(':scope > #nova-pager-bar'),
                getItemDedupKey: (el) => {
                    const href = el.querySelector('a[href]:has(h3), .yuRUbf a[href]')?.getAttribute('href') || '';
                    if (href.startsWith('/url?')) {
                        try { return new URL(href, location.origin).searchParams.get('q') || href; } catch {}
                    }
                    return href;
                }
            }
        }
    };

    const adapter = ADAPTERS[SITE_KEY];

// Search Nova — standalone theme foundation. No remote libraries or font downloads.
    const STORAGE_KEY = 'search_nova_preferences_v1';
    const GLOBAL_STORAGE_KEY = 'search_nova_global_v1';
    const DEFAULTS = {
        mode: 'auto',
        accent: 'violet',
        layout: 'auto',
        compact: false,
        autoPager: true,
        quickBar: true,
        directLinks: true,
        vimNav: true,
        cleanAds: true,
        blockedDomains: []
    };
    const HAS_GM_STORE = typeof GM_getValue === 'function' && typeof GM_setValue === 'function';

    function normalizeDomainList(list) {
        if (!Array.isArray(list)) return [];
        const out = [];
        for (const item of list) {
            const d = String(item || '').trim().toLowerCase().replace(/^(?:https?:\/\/)?(?:www\.)?/, '').replace(/\/.*$/, '');
            if (d && /^[a-z0-9.-]+\.[a-z]{2,}$/i.test(d) && !out.includes(d)) out.push(d);
        }
        return out.slice(0, 200);
    }

    function readRawPrefs() {
        let local = {};
        try { local = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') || {}; } catch {}
        if (!HAS_GM_STORE) return local;
        let shared = null;
        try {
            const raw = GM_getValue(GLOBAL_STORAGE_KEY, null);
            shared = typeof raw === 'string' ? JSON.parse(raw) : raw;
        } catch {}
        if (!shared || typeof shared !== 'object') return local;
        const siteLayout = shared.layoutBySite && typeof shared.layoutBySite === 'object' ? shared.layoutBySite[SITE_KEY] : undefined;
        return {
            mode: shared.mode ?? local.mode,
            accent: shared.accent ?? local.accent,
            layout: siteLayout ?? local.layout ?? shared.layout,
            compact: shared.compact ?? local.compact,
            autoPager: shared.autoPager ?? local.autoPager,
            quickBar: shared.quickBar ?? local.quickBar,
            directLinks: shared.directLinks ?? local.directLinks,
            vimNav: shared.vimNav ?? local.vimNav,
            cleanAds: shared.cleanAds ?? local.cleanAds,
            blockedDomains: shared.blockedDomains ?? local.blockedDomains
        };
    }

    function applyPrefsObject(raw) {
        const src = raw && typeof raw === 'object' ? raw : {};
        state.mode = ['auto', 'light', 'dark'].includes(src.mode) ? src.mode : DEFAULTS.mode;
        state.accent = ['violet', 'blue'].includes(src.accent) ? src.accent : DEFAULTS.accent;
        state.layout = ['auto', 'single', 'double'].includes(src.layout) ? src.layout : DEFAULTS.layout;
        state.compact = src.compact === true;
        state.autoPager = src.autoPager !== false;
        state.quickBar = src.quickBar !== false;
        state.directLinks = src.directLinks !== false;
        state.vimNav = src.vimNav !== false;
        state.cleanAds = src.cleanAds !== false;
        state.blockedDomains = normalizeDomainList(src.blockedDomains);
    }

    const state = { ...DEFAULTS, blockedDomains: [] };
    applyPrefsObject(readRawPrefs());

    const scheduleIdle = window.requestIdleCallback
        ? fn => window.requestIdleCallback(fn, { timeout: 900 })
        : fn => setTimeout(fn, 100);

    function savePreferences() {
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch {}
        if (HAS_GM_STORE) {
            try {
                const prevRaw = GM_getValue(GLOBAL_STORAGE_KEY, null);
                const prev = (typeof prevRaw === 'string' ? JSON.parse(prevRaw) : prevRaw) || {};
                const layoutBySite = { ...(prev.layoutBySite && typeof prev.layoutBySite === 'object' ? prev.layoutBySite : {}), [SITE_KEY]: state.layout };
                GM_setValue(GLOBAL_STORAGE_KEY, {
                    mode: state.mode,
                    accent: state.accent,
                    compact: state.compact,
                    autoPager: state.autoPager,
                    quickBar: state.quickBar,
                    directLinks: state.directLinks,
                    vimNav: state.vimNav,
                    cleanAds: state.cleanAds,
                    blockedDomains: state.blockedDomains,
                    layoutBySite
                });
            } catch {}
        }
    }

    let headReadyObserver = null;

    function ensureHeadPlacement() {
        const head = document.head;
        if (!head) return;
        const meta = document.querySelector('meta[name="darkreader-lock"][data-nova-dr-lock]');
        if (meta && meta.parentElement !== head) {
            head.prepend(meta);
        }
        const style = document.getElementById('search-nova-styles');
        if (style && style.parentElement !== head) {
            head.appendChild(style);
        }
    }

    function watchForHeadCreation() {
        if (document.head || headReadyObserver) return;
        headReadyObserver = new MutationObserver(() => {
            if (document.head) {
                headReadyObserver.disconnect();
                headReadyObserver = null;
                ensureHeadPlacement();
            }
        });
        headReadyObserver.observe(document.documentElement, { childList: true });
    }

    function syncDarkReaderLock(active) {
        const host = document.head || document.documentElement;
        if (!host) return;
        const existing = document.querySelector('meta[name="darkreader-lock"][data-nova-dr-lock]');
        if (active) {
            if (!existing) {
                const meta = document.createElement('meta');
                meta.name = 'darkreader-lock';
                meta.dataset.novaDrLock = '1';
                if (document.head) document.head.prepend(meta);
                else host.prepend(meta);
            } else if (document.head && existing.parentElement !== document.head) {
                document.head.prepend(existing);
            }
            if (!document.head) watchForHeadCreation();
        } else if (existing) {
            existing.remove();
        }
    }

    function syncPageModeClasses() {
        const root = document.documentElement;
        const nativeMobile = isNativeMobilePage(), nativeBing = isNativeBingPage();
        const serp = adapter.isSerp();
        const prepaint = !serp && nativeMobile && /^\/s(?:\/|$)/i.test(location.pathname) && document.readyState === 'loading';
        root.classList.toggle(`nova-site-${SITE_KEY}`, !nativeMobile && !nativeBing);
        root.classList.toggle('nova-native-bing', nativeBing);
        root.classList.toggle('nova-site-bing-mobile', nativeBing);
        root.classList.toggle('nova-native-mobile', nativeMobile);
        root.classList.toggle('nova-site-baidu-mobile', nativeMobile);
        root.classList.toggle('nova-prepaint', prepaint);
        root.classList.toggle('nova-serp', serp);
        root.classList.toggle('nova-clean-ads', serp && state.cleanAds);
        syncDarkReaderLock(serp);
        ensureHeadPlacement();
        const companion = readCompanionLayout();
        root.classList.toggle('nova-ac', companion.present);
        root.classList.toggle('nova-ac-two', companion.columns === 2);
        root.classList.toggle('nova-ac-multi', companion.columns > 2);
        syncLayoutState(companion);
    }

    function mountStyle(id, css) {
        let node = document.getElementById(id);
        if (!node) {
            node = document.createElement('style');
            node.id = id;
            (document.head || document.documentElement).appendChild(node);
        }
        if (node.textContent !== css) node.textContent = css;
        return node;
    }

    // Palette and radii use Firefox 161.0.1's packaged design-system/tokens-shared.css,
    // including the browser.nova.enabled overrides. These are local web tokens,
    // not a claim that a userscript can read the browser's private chrome theme.
    function renderTheme() {
        const root = document.documentElement;
        root.dataset.novaMode = state.mode;
        root.dataset.novaAccent = state.accent;
        root.classList.toggle('nova-compact', state.compact);
        root.classList.toggle('nova-autopager', state.autoPager && adapter.preloader.enabled);
        syncPageModeClasses();
        updateControls();
    }

    function findBaikeSubcardContainer(li) {
        const candidates = li.querySelectorAll('.b_caption > div, .b_caption > div > div, .b_rich > div, .b_algo_group');
        for (const box of candidates) {
            if (box.closest('.b_inline_ajax_rs, .rcimgcol, .b_tpcn')) continue;
            const kids = Array.from(box.children).filter(k => k.tagName === 'DIV' || k.tagName === 'A' || k.tagName === 'ARTICLE');
            if (kids.length >= 2 && kids.length <= 4) {
                const richKids = kids.filter(k => (k.textContent || '').trim().length > 35);
                if (richKids.length >= 2) return box;
            }
        }
        return null;
    }

    function enhanceBingImageAnswerCard(li) {
        if (!li || li.dataset.novaImgFixed === '1') return;
        li.dataset.novaImgFixed = '1';
        li.classList.add('nova-img-ans');

        li.querySelectorAll('.iacf_plan, .iacf_crsl > div, [class*="imgGrid"], ul.b_hList').forEach(plan => {
            if (plan.closest('.rel_ent_w, .b_slidebar')) return;
            const tiles = Array.from(plan.children).filter(c => c.nodeType === 1 && c.querySelector('img, div.rms_iac'));
            if (tiles.length === 5 || tiles.length === 10 || tiles.length === 8 || tiles.length === 4) {
                plan.classList.add('nova-img-grid');
                plan.style.setProperty('--nova-img-cols', String((tiles.length === 4 || tiles.length === 8) ? 4 : 5));
            }
        });
    }

    function classifyBingCard(li, idx) {
        if (!li || li.nodeType !== 1 || li.tagName !== 'LI' || li.dataset.novaClassified === '1') return;
        li.dataset.novaClassified = '1';

        const cls = li.classList;
        const hasImgAns = Boolean(li.querySelector('.acfImgAns, .b_imgans, .iacf_plan, .iaheader'));
        if (
            cls.contains('b_top') || cls.contains('b_topborder') || cls.contains('b_algoBorder') ||
            (cls.contains('b_ans') && li.children.length > 0) || hasImgAns ||
            li.querySelector('.b_vidAns, .b_wpt_container, #brsv3, #b_mrs_DynamicMRS, table')
        ) {
            li.classList.add('nova-fullspan');
            if (hasImgAns) enhanceBingImageAnswerCard(li);
            return;
        }
        if (cls.contains('b_algo') && idx <= 1) {
            const sub = findBaikeSubcardContainer(li);
            if (sub) {
                li.classList.add('nova-fullspan', 'nova-hero-card');
                if (sub.childElementCount === 4) sub.classList.add('nova-baike-2x2');
            }
        }
    }

    function classifyBaiduCard(node, idx) {
        if (!node || node.nodeType !== 1 || node.dataset.novaClassified === '1') return;
        if (!node.classList.contains('c-container') && !node.classList.contains('result') && !node.classList.contains('result-op')) return;
        node.dataset.novaClassified = '1';
        node.classList.add('nova-bd-card');

        const tpl = (node.getAttribute('tpl') || '').toLowerCase();
        const isHeroTpl = /(bk_polysemy|exactqa|sigma|recommend|video|img|image|short_video|music|game|aladdin|ai_)/.test(tpl);
        if (isHeroTpl || node.querySelector('table, .c-img-group') || (idx === 0 && node.classList.contains('result-op'))) {
            node.classList.add('nova-fullspan');
            if (idx === 0) node.classList.add('nova-hero-card');
        }
    }

    function classifyGoogleItem(el, isFirstOverall) {
        if (!el || el.nodeType !== 1 || el.tagName !== 'DIV' || el.dataset.novaClassified === '1') return;
        el.dataset.novaClassified = '1';

        const hasVisibleContent = Boolean(
            el.querySelector('.A6K0A, .vt6azd, #eKIzJc, .YzCcne, .vtSz8d, h3, a[href], g-section-with-header, .oIk2Cb')
        );
        if (!hasVisibleContent) {
            el.classList.add('nova-g-empty');
            return;
        }

        el.classList.add('nova-g-card');

        const isAiOverview = Boolean(el.querySelector('#eKIzJc, .YzCcne'));
        const isVideoBlock = Boolean(el.querySelector('.vtSz8d'));
        const isWideWidget = isAiOverview || isVideoBlock || el.classList.contains('ULSxyf') || Boolean(
            el.querySelector('g-scrolling-carousel, .related-question-pair, g-section-with-header, table, [data-attrid="images universal"]') ||
            !el.querySelector('h3')
        );

        if (isWideWidget || (isFirstOverall && el.querySelectorAll('a[href]').length >= 6)) {
            el.classList.add('nova-fullspan');
            if (isAiOverview) el.classList.add('nova-g-ai');
        }
    }

    // Search engine compatibility correction.
const polishedAiRoots = new WeakMap();
    const polishedBaiduCards = new WeakMap();

    function isNativeMaskRgb(bg) {
        return bg === 'rgb(255, 255, 255)' || bg === 'rgb(31, 31, 31)' ||
            bg === 'rgb(32, 33, 36)' || bg === 'rgb(24, 24, 24)' || bg === 'rgb(16, 18, 24)' ||
            bg === 'rgb(240, 244, 249)' || bg === 'rgb(233, 238, 246)' ||
            bg === 'rgb(248, 249, 250)' || bg === 'rgb(241, 243, 244)';
    }

    function hasNativeGradientMask(bgImg) {
        return Boolean(bgImg && (
            bgImg.includes('255, 255, 255') || bgImg.includes('31, 31, 31') ||
            bgImg.includes('32, 33, 36') || bgImg.includes('24, 24, 24') ||
            bgImg.includes('240, 244, 249') || bgImg.includes('233, 238, 246') ||
            bgImg.includes('248, 249, 250') || bgImg.includes('241, 243, 244')
        ));
    }

    // Search engine compatibility correction (batched read -> write, reversible CSS classes).
    function polishGoogleAiOverview() {
        document.querySelectorAll('#eKIzJc, .YzCcne').forEach(root => {
            if (root.classList.contains('YzCcne') && root.parentElement?.closest('#eKIzJc, .YzCcne')) return;
            const nodes = [...root.querySelectorAll('div, section, aside')];
            const sig = `${root.childElementCount}|${nodes.length}|${(root.textContent || '').length >> 6}`;
            if (polishedAiRoots.get(root) === sig) return;
            polishedAiRoots.set(root, sig);

            const host = root.closest('.nova-g-ai-standalone, .nova-g-card') || root;
            const hostRect = host.getBoundingClientRect();
            const safeRight = hostRect.right - 30;
            const expandBtns = [...root.querySelectorAll('[role="button"][aria-expanded]')];

            // Read phase: measure styles and geometry before any DOM mutation.
            const fadeMasks = [], insetCards = [], transparents = [], splitGrids = [], expandWraps = [];
            for (const el of nodes) {
                const cs = getComputedStyle(el);
                if (hasNativeGradientMask(cs.backgroundImage)) {
                    fadeMasks.push(el);
                } else if (isNativeMaskRgb(cs.backgroundColor)) {
                    const hasBorder = parseFloat(cs.borderTopWidth) > 0 || parseFloat(cs.borderLeftWidth) > 0;
                    if (hasBorder) insetCards.push(el);
                    else transparents.push(el);
                }
                if (hostRect.width > 700 && el.children.length === 2 && (cs.display === 'grid' || cs.display === 'flex')) {
                    const r = el.getBoundingClientRect();
                    if (r.width >= hostRect.width * 0.72) {
                        const [c1, c2] = el.children;
                        const r1 = c1.getBoundingClientRect();
                        const r2 = c2.getBoundingClientRect();
                        if (r1.width >= 380 && r2.left > r1.right - 20 && r2.right > safeRight) splitGrids.push(el);
                    }
                }
            }
            for (const btn of expandBtns) {
                const wrap = btn.parentElement;
                if (wrap && wrap !== root) expandWraps.push(wrap);
            }

            // Write phase: apply reversible semantic classes (no hard-coded pixel max-width locks).
            fadeMasks.forEach(el => el.classList.add('nova-ai-fade-mask'));
            insetCards.forEach(el => el.classList.add('nova-ai-inset-card'));
            transparents.forEach(el => el.classList.add('nova-ai-transparent'));
            splitGrids.forEach(el => el.classList.add('nova-ai-split-grid'));
            expandWraps.forEach(el => el.classList.add('nova-ai-expand-bar'));
        });
    }

    function polishBaiduCard(card) {
        if (!card || card.nodeType !== 1) return;
        const nodes = [...card.querySelectorAll('div, section, span, footer')];
        const headings = [...card.querySelectorAll('h3, .t, .c-title')];
        const sig = `${nodes.length}|${headings.length}`;
        if (polishedBaiduCards.get(card) === sig) return;
        polishedBaiduCards.set(card, sig);

        // Read phase: gather all measurements before mutating styles.
        const fadeMasks = [], expandBgs = [], transparents = [];
        for (const el of nodes) {
            if (el.querySelector('canvas, svg') && el.getBoundingClientRect().height >= 120) continue;
            const cs = getComputedStyle(el);
            if (hasNativeGradientMask(cs.backgroundImage)) {
                fadeMasks.push(el);
                continue;
            }
            if (isNativeMaskRgb(cs.backgroundColor)) {
                const hasBorder = parseFloat(cs.borderTopWidth) > 0 || parseFloat(cs.borderLeftWidth) > 0;
                const r = el.getBoundingClientRect();
                if (hasBorder && r.width >= 120 && r.height >= 120 && Math.abs(r.width - r.height) < 50) continue;
                if ((el.textContent || '').includes('展开')) expandBgs.push(el);
                else transparents.push(el);
            }
        }

        const headingResets = [], siblingOverlaps = [], parentOverlaps = [];
        for (const h of headings) {
            const cs = getComputedStyle(h);
            const hr = h.getBoundingClientRect();
            if (hr.height === 0) continue;
            const needsReset = cs.position === 'absolute' ||
                (cs.position === 'relative' && Math.abs(parseFloat(cs.top) || 0) > 2) ||
                parseFloat(cs.marginBottom) < 0 ||
                (cs.height !== 'auto' && h.scrollHeight > h.clientHeight + 2);
            if (needsReset) headingResets.push(h);
            const next = h.nextElementSibling;
            if (next) {
                const nr = next.getBoundingClientRect();
                if (nr.height > 0 && hr.bottom > nr.top + 1) siblingOverlaps.push([h, next]);
            }
            const parent = h.parentElement;
            const pNext = parent && parent !== card ? parent.nextElementSibling : null;
            if (pNext) {
                const pr = parent.getBoundingClientRect();
                const pnr = pNext.getBoundingClientRect();
                if (pr.height > 0 && pnr.height > 0 && pr.bottom > pnr.top + 1) parentOverlaps.push([parent, pNext]);
            }
        }

        // Write phase: apply reversible classes & minimal layout overlap fixes.
        fadeMasks.forEach(el => el.classList.add('nova-bd-fade-mask'));
        expandBgs.forEach(el => el.classList.add('nova-bd-expand-bg'));
        transparents.forEach(el => el.classList.add('nova-bd-transparent'));
        headingResets.forEach(h => {
            h.style.setProperty('position', 'static', 'important');
            h.style.setProperty('top', 'auto', 'important');
            h.style.setProperty('bottom', 'auto', 'important');
            h.style.setProperty('height', 'auto', 'important');
            h.style.setProperty('max-height', 'none', 'important');
            h.style.setProperty('margin-top', '0', 'important');
            h.style.setProperty('margin-bottom', '8px', 'important');
            h.style.setProperty('transform', 'none', 'important');
        });
        siblingOverlaps.forEach(([h, next]) => {
            h.style.setProperty('display', 'block', 'important');
            h.style.setProperty('position', 'static', 'important');
            h.style.setProperty('height', 'auto', 'important');
            h.style.setProperty('margin', '0 0 8px 0', 'important');
            next.style.setProperty('position', 'static', 'important');
            next.style.setProperty('top', 'auto', 'important');
            next.style.setProperty('margin-top', '6px', 'important');
            next.style.setProperty('clear', 'both', 'important');
        });
        parentOverlaps.forEach(([parent, pNext]) => {
            parent.style.setProperty('position', 'static', 'important');
            parent.style.setProperty('height', 'auto', 'important');
            parent.style.setProperty('margin-bottom', '8px', 'important');
            pNext.style.setProperty('position', 'static', 'important');
            pNext.style.setProperty('top', 'auto', 'important');
            pNext.style.setProperty('margin-top', '6px', 'important');
        });
    }

    function classifyGoogleStandaloneAi() {
        document.querySelectorAll('#eKIzJc, .YzCcne').forEach(node => {
            if (node.closest('.nova-g-card')) return;
            const host = node.closest('#eKIzJc') || node;
            if (!host.classList.contains('nova-g-ai-standalone')) {
                host.classList.add('nova-g-ai-standalone');
            }
        });
        polishGoogleAiOverview();
    }

    function classifyGoogleResults() {
        const grids = [...document.querySelectorAll('#center_col [id="rso"], #main [id="rso"], #search [id="rso"]')];
        if (!grids.length) { classifyGoogleStandaloneAi(); return; }
        const primary = grids[0];
        primary.classList.add('nova-g-grid');
        let index = primary.querySelectorAll('.nova-g-card').length;
        grids.forEach((grid, gridIndex) => {
            // Traverse only recognized structural wrappers. Actual result blocks
            // and AI modules remain intact, even when AC marks their inner nodes.
            const pending = [...grid.children].reverse();
            while (pending.length) {
                const child = pending.pop();
                if (child.tagName !== 'DIV') {
                    if (child.tagName === 'SPAN' && !child.textContent.trim()) child.classList.add('nova-g-empty');
                    continue;
                }
                if (child.id?.startsWith('nova-') || child.classList.contains('nova-page-divider') || child.classList.contains('nova-empty-card') || child.classList.contains('nova-skeleton-row')) {
                    continue;
                }
                const resultBoundary = child.matches('.MjjYud, .ULSxyf, .A6K0A, .vt6azd, .nova-g-card');
                const structural = !resultBoundary && (child.hasAttribute('two-father') ||
                    child.querySelector(':scope > .MjjYud, :scope > .ULSxyf, :scope > [two-father]'));
                if (structural) {
                    child.classList.add('nova-g-unwrap');
                    pending.push(...[...child.children].reverse());
                    if (gridIndex > 0) child.classList.add('nova-g-empty');
                    continue;
                }
                classifyGoogleItem(child, index === 0);
                if (child.classList.contains('nova-g-card')) {
                    index++;
                    if (gridIndex > 0) primary.appendChild(child);
                }
            }
            if (gridIndex > 0) grid.classList.add('nova-g-empty');
        });
        classifyGoogleStandaloneAi();
    }


    function polishBaiduPage() {
        const head = document.getElementById('head');
        if (head) {
            const h = head.getBoundingClientRect().height;
            if (h >= 44 && h <= 140) {
                document.documentElement.style.setProperty('--nova-bd-head-h', `${Math.ceil(h)}px`);
            }

            const visibleInput = Array.from(head.querySelectorAll('#kw, textarea, input[type="text"]')).find(el => {
                const r = el.getBoundingClientRect();
                return r.width >= 120 && r.height >= 20;
            });
            if (visibleInput) {
                let box = visibleInput.closest('.s_ipt_wr, [class*="search-input"], [class*="input-wrap"], #form');
                let p = visibleInput.parentElement;
                for (let d = 0; p && p !== head && d < 5; d++, p = p.parentElement) {
                    const r = p.getBoundingClientRect();
                    if (r.width >= 320 && r.width <= 900 && r.height >= 36 && r.height <= 68 &&
                        p.querySelector('#su, #chat-submit-button, button, input[type="submit"]')) {
                        box = p;
                        break;
                    }
                }
                if (box) box.classList.add('nova-bd-searchbox');
            }

            head.querySelectorAll('#su, #chat-submit-button, .s_btn, button, input[type="submit"], span, div').forEach(el => {
                if (el.children.length > 1) return;
                const txt = (el.value || el.textContent || '').trim();
                const isBtn = el.id === 'su' || el.id === 'chat-submit-button' || el.classList.contains('s_btn') || txt === '百度一下';
                if (!isBtn) return;
                const r = el.getBoundingClientRect();
                if (r.width >= 60 && r.width <= 180 && r.height >= 26 && r.height <= 56) {
                    el.classList.add('nova-bd-submit');
                }
            });
        }

        // 逐卡清理纯白遮罩与重叠排版
        document.querySelectorAll('#content_left > .nova-bd-card').forEach(polishBaiduCard);

        // Search engine compatibility correction.
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        document.querySelectorAll('body > div, #wrapper_wrapper > div, [class*="float"], [class*="side"], [class*="tool"], [class*="helper"], [class*="back"]').forEach(el => {
            if (el.id === 'nova-fab' || el.id === 'nova-panel' || el.closest('#head, #content_left, #nova-panel')) return;
            const cs = getComputedStyle(el);
            if (cs.position !== 'fixed' || cs.display === 'none') return;
            const r = el.getBoundingClientRect();
            if (r.width > 0 && r.width < 110 && r.height > 20 && r.height < 360 &&
                r.right >= vw - 90 && r.bottom >= vh - 96) {
                el.style.setProperty('bottom', '96px', 'important');
            }
        });
    }

    function classifyAllResults() {
        if (SITE_KEY === 'google') {
            classifyGoogleResults();
            return;
        }
        const root = document.querySelector(adapter.resultsSelector);
        if (!root) return;
        Array.from(root.children).forEach((el, i) => {
            if (SITE_KEY === 'bing') classifyBingCard(el, i);
            else if (SITE_KEY === 'baidu') { classifyBaiduCard(el, i); if (!el.classList.contains('nova-bd-card')) el.querySelectorAll(':scope > .c-container, :scope > .result, :scope > .result-op').forEach((sub, j) => classifyBaiduCard(sub, i + j + 1)); }
        });
        if (SITE_KEY === 'baidu' && !isNativeMobilePage()) polishBaiduPage();
    }

    function hydrateLazyImagesOnFlush(container) {
        container.querySelectorAll('div.rms_iac[data-src]').forEach(el => {
            const src = el.getAttribute('data-src');
            if (!src || !/^(https?:|data:image\/)/i.test(new URL(src, location.href).href)) return;
            const img = document.createElement('img');
            img.src = src;
            img.loading = 'lazy';
            const w = el.getAttribute('data-width'), h = el.getAttribute('data-height');
            img.className = el.getAttribute('data-class') || 'rms_img';
            img.alt = el.getAttribute('data-alt') || '';
            if (w) img.width = parseInt(w, 10);
            if (h) img.height = parseInt(h, 10);
            el.replaceWith(img);
        });
        container.querySelectorAll('img[data-src]').forEach(img => {
            const ds = img.getAttribute('data-src');
            if (ds && /^(https?:|data:image\/)/i.test(new URL(ds, location.href).href) && (!img.getAttribute('src') || img.getAttribute('src').startsWith('data:'))) {
                img.setAttribute('src', ds);
                img.loading = 'lazy';
            }
        });
    }

    class ResilientPreloader {
        constructor() {
            this.cfg = adapter.preloader;
            this.sessionId = 0;
            this.activeQueryKey = '';
            this.loadedUrls = new Set();
            this.seenItemKeys = new Set();
            this.nextUrl = null;
            this.currentOffset = 0;
            this.fallbackStreak = 0;
            this.bufferedPage = null;
            this.abortController = null;
            this.isFetching = false;
            this.failCount = 0;
            this.lastFetchAt = 0;
            this.lastFlushAt = 0;
            this.appendedPages = 0;
            this.maxAutoPages = 24;
            this.rafPending = false;
            this.scrollBound = false;
            this.cooldownTimer = null;
        }

        silenceAcBaiduPager() {
            if (!this.cfg.enabled || !document.body) return;
            if (!document.getElementById('sp-fw-a_enable')) {
                const guard = document.createElement('input');
                guard.type = 'checkbox';
                guard.id = 'sp-fw-a_enable';
                guard.checked = true;
                guard.dataset.novaOwnedPagerGuard = 'true';
                guard.hidden = true;
                guard.setAttribute('aria-hidden', 'true');
                document.body.appendChild(guard);
            }
        }

        ensureStatusBar() {
            const rawRoot = document.querySelector(adapter.resultsSelector);
            const root = SITE_KEY === 'google' ? (rawRoot?.id === 'rso' ? rawRoot : rawRoot?.querySelector('#rso') || rawRoot) : rawRoot;
            if (!root) return null;
            let bar = document.getElementById('nova-pager-bar');
            if (!bar) {
                bar = document.createElement(SITE_KEY === 'bing' ? 'li' : 'div');
                bar.setAttribute('aria-live', 'polite');
                bar.id = 'nova-pager-bar';
                bar.className = 'nova-fullspan';
                bar.innerHTML = `<div class="nova-pager-card"><div class="nova-pager-card-head" hidden><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l7 4v5c0 5-3.2 8.4-7 9.8C8.2 20.4 5 17 5 12V7l7-4z"/><path d="M12 8v4m0 4h.01"/></svg><span>已暂停自动翻页以保护账号安全</span></div><button type="button" id="nova-pager-btn"></button></div>`;
                bar.querySelector('#nova-pager-btn').addEventListener('click', () => this.manualTriggerLoad());
                root.appendChild(bar);
            }
            return bar;
        }

        syncSkeletons(active) {
            const existing = document.getElementById('nova-pager-skeletons');
            if (!active) {
                if (existing) { existing.remove(); if (typeof scheduleMasonrySync === 'function') scheduleMasonrySync(); }
                return;
            }
            if (existing) return;
            const bar = this.ensureStatusBar();
            if (!bar?.parentNode) return;
            const wrap = document.createElement(SITE_KEY === 'bing' ? 'li' : 'div');
            wrap.id = 'nova-pager-skeletons';
            wrap.className = 'nova-skeleton-row nova-fullspan';
            wrap.setAttribute('aria-hidden', 'true');
            wrap.innerHTML = Array.from({ length: 2 }, () =>
                '<div class="nova-skeleton-card"><div class="nova-sk-line nova-sk-meta"></div><div class="nova-sk-line nova-sk-title"></div><div class="nova-sk-line nova-sk-body"></div><div class="nova-sk-line nova-sk-body is-short"></div></div>'
            ).join('');
            bar.parentNode.insertBefore(wrap, bar);
            if (typeof scheduleMasonrySync === 'function') scheduleMasonrySync();
        }

        setStatus(mode, text = '') {
            const bar = this.ensureStatusBar();
            if (!bar) return;
            this.syncSkeletons(mode === 'loading');
            const btn = bar.querySelector('#nova-pager-btn');
            const head = bar.querySelector('.nova-pager-card-head');
            bar.classList.toggle('is-blocked-card', mode === 'blocked');
            if (head) head.hidden = mode !== 'blocked';
            if (mode === 'hidden') { bar.classList.remove('show'); if (typeof scheduleMasonrySync === 'function') scheduleMasonrySync(); return; }
            bar.classList.add('show');
            btn.textContent = text;
            btn.disabled = (mode === 'loading');
            btn.dataset.state = mode;
            if (typeof scheduleMasonrySync === 'function') scheduleMasonrySync();
        }

        parseOffset(urlStr) {
            try {
                const v = parseInt(new URL(urlStr, location.origin).searchParams.get(this.cfg.offsetParam) || '', 10);
                return Number.isFinite(v) ? v : null;
            } catch { return null; }
        }

        buildFallbackNextUrl(baseUrlStr) {
            try {
                const u = new URL(baseUrlStr || location.href, location.origin);
                const cur = this.parseOffset(u.href);
                const nextOff = cur !== null ? cur + this.cfg.offsetStep : (this.currentOffset + this.cfg.offsetStep);
                u.searchParams.set(this.cfg.offsetParam, String(nextOff));
                if (this.loadedUrls.has(u.href)) return null;
                return u.href;
            } catch { return null; }
        }

        resolveNextUrl(doc, fetchedUrl) {
            const curQ = adapter.getQuery(location.href);
            const link = this.cfg.findNextLink(doc);
            if (link) {
                try {
                    const u = new URL(link.getAttribute('href'), location.origin);
                    const nextQ = adapter.getQuery(u.href);
                    if (u.origin === location.origin && (!curQ || !nextQ || curQ === nextQ) && !this.loadedUrls.has(u.href)) {
                        this.fallbackStreak = 0;
                        const off = this.parseOffset(u.href);
                        if (off !== null) this.currentOffset = off;
                        return u.href;
                    }
                } catch {}
            }
            if (this.fallbackStreak < 3) {
                this.fallbackStreak++;
                const fb = this.buildFallbackNextUrl(fetchedUrl);
                if (fb) {
                    const off = this.parseOffset(fb);
                    if (off !== null) this.currentOffset = off;
                    return fb;
                }
            }
            return null;
        }

        seedInitialItems() {
            this.seenItemKeys.clear();
            const rawRoot = document.querySelector(adapter.resultsSelector);
            const root = SITE_KEY === 'google' ? (rawRoot?.id === 'rso' ? rawRoot : rawRoot?.querySelector('#rso') || rawRoot) : rawRoot;
            if (!root) return;
            Array.from(root.children).forEach(el => {
                const k = this.cfg.getItemDedupKey(el);
                if (k) this.seenItemKeys.add(k);
            });
        }

        reset() {
            this.sessionId++;
            this.activeQueryKey = adapter.getSearchKey();
            clearTimeout(this.cooldownTimer);
            if (this.abortController) {
                try { this.abortController.abort(); } catch {}
                this.abortController = null;
            }
            this.loadedUrls = new Set([location.href]);
            this.seenItemKeys.clear();
            this.nextUrl = null;
            const initialOff = this.parseOffset(location.href);
            this.currentOffset = initialOff !== null ? initialOff : this.cfg.initialOffsetBase;
            this.fallbackStreak = 0;
            this.bufferedPage = null;
            this.isFetching = false;
            this.failCount = 0;
            this.appendedPages = 0;
            document.getElementById('nova-pager-skeletons')?.remove();
            const oldBar = document.getElementById('nova-pager-bar');
            if (oldBar) oldBar.classList.remove('show', 'is-blocked-card');
        }

        async prefetchNext(forceFlushAfter = false) {
            if (!this.cfg.enabled || this.isFetching || this.bufferedPage || !this.nextUrl) return;
            if (!forceFlushAfter && this.appendedPages >= this.maxAutoPages) {
                this.setStatus('ready', '已加载较多结果 · 点击继续加载下一页');
                return;
            }

            const elapsed = Date.now() - this.lastFetchAt;
            if (!forceFlushAfter && elapsed < 850) {
                clearTimeout(this.cooldownTimer);
                this.cooldownTimer = setTimeout(() => this.prefetchNext(false), 850 - elapsed);
                return;
            }

            const mySession = this.sessionId;
            const myKey = this.activeQueryKey;
            const targetUrl = this.nextUrl;
            this.isFetching = true;
            this.lastFetchAt = Date.now();
            this.abortController = new AbortController();

            const nearBottom = (document.documentElement.scrollHeight - ((window.scrollY || 0) + window.innerHeight)) <= 480;
            if (forceFlushAfter || nearBottom) this.setStatus('loading', '正在加载下一页...');

            try {
                const resp = await fetch(targetUrl, { credentials: 'same-origin', signal: this.abortController.signal });
                if (mySession !== this.sessionId || myKey !== adapter.getSearchKey()) return;
                const finalUrl = resp.url || targetUrl;
                if (/wappass\.baidu\.com|\/sorry\//i.test(finalUrl)) {
                    this.failCount = 99;
                    this.setStatus('blocked', '触发站点安全验证 · 点击新标签打开下一页');
                    return;
                }
                if (new URL(finalUrl).origin !== location.origin) throw new Error('Unexpected redirect');
                if (!resp.ok) throw new Error('HTTP ' + resp.status);

                const html = await resp.text();
                if (mySession !== this.sessionId || myKey !== adapter.getSearchKey()) return;

                const doc = new DOMParser().parseFromString(html, 'text/html');
                if (doc.querySelector('#vcode, form[action*="sorry"], .pass-vcode-wrap') || /百度安全验证|unusual traffic/i.test(doc.title || '')) {
                    this.failCount = 99;
                    this.setStatus('blocked', '触发站点安全验证 · 点击新标签打开下一页');
                    return;
                }
                const rawItems = this.cfg.extractItems(doc);

                const items = [];
                for (const node of rawItems) {
                    const dedupKey = this.cfg.getItemDedupKey(node);
                    if (dedupKey && this.seenItemKeys.has(dedupKey)) continue;
                    if (dedupKey) this.seenItemKeys.add(dedupKey);
                    const imported = document.importNode(node, true);
                    imported.querySelectorAll('script, iframe, object, embed').forEach(s => s.remove());
                    [imported, ...imported.querySelectorAll('*')].forEach(el => {
                        for (const attr of Array.from(el.attributes)) {
                            if (/^on/i.test(attr.name) || attr.name === 'srcdoc' ||
                                (/^(href|src|action|formaction|xlink:href)$/i.test(attr.name) && /^\s*(?:javascript|vbscript):/i.test(attr.value))) el.removeAttribute(attr.name);
                        }
                    });
                    items.push(imported);
                }

                if (items.length === 0) throw new Error('Empty items');

                this.failCount = 0;
                this.loadedUrls.add(targetUrl);
                this.nextUrl = this.resolveNextUrl(doc, targetUrl);
                this.bufferedPage = { items, queryKey: myKey };

                if (forceFlushAfter) {
                    this.flushBufferedPage();
                } else {
                    const remaining = document.documentElement.scrollHeight - ((window.scrollY || 0) + window.innerHeight);
                    if (remaining <= 320) this.flushBufferedPage();
                    else this.setStatus('ready', '显示下一页');
                }
            } catch (err) {
                if (err?.name === 'AbortError' || mySession !== this.sessionId) return;
                this.failCount++;
                if (this.failCount <= 2) this.setStatus('retry', '加载失败 · 点击重试');
                else this.setStatus('retry', '已暂停自动加载 · 点击重试');
            } finally {
                if (mySession === this.sessionId) {
                    this.isFetching = false;
                    this.abortController = null;
                }
            }
        }

        flushBufferedPage() {
            if (!this.bufferedPage) return false;
            if (this.bufferedPage.queryKey !== adapter.getSearchKey()) {
                this.reset();
                return false;
            }
            const rawRoot = document.querySelector(adapter.resultsSelector);
            const root = SITE_KEY === 'google' ? (rawRoot?.id === 'rso' ? rawRoot : rawRoot?.querySelector('#rso') || rawRoot) : rawRoot;
            if (!root) return false;

            const { items } = this.bufferedPage;
            this.bufferedPage = null;
            this.appendedPages++;
            this.lastFlushAt = Date.now();
            this.setStatus('hidden');

            const anchor = this.cfg.getInsertAnchor(root);
            const frag = document.createDocumentFragment();
            const divider = document.createElement(SITE_KEY === 'bing' ? 'li' : 'div');
            divider.className = 'nova-page-divider nova-fullspan';
            divider.innerHTML = `<span class="nova-divider-capsule"><span>第 ${this.appendedPages + 1} 页</span><button type="button" aria-label="回到顶部">回到顶部 ↑</button></span>`;
            divider.querySelector('button').addEventListener('click', () => window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }));
            frag.appendChild(divider);
            items.forEach(item => {
                hydrateLazyImagesOnFlush(item);
                if (SITE_KEY === 'bing') classifyBingCard(item, 99);
                else if (SITE_KEY === 'baidu') { classifyBaiduCard(item, 99); }
                else if (SITE_KEY === 'google') { classifyGoogleItem(item, false); }
                frag.appendChild(item);
            });

            if (anchor && anchor.parentNode === root) root.insertBefore(frag, anchor);
            else root.appendChild(frag);
            if (SITE_KEY === 'baidu' && !isNativeMobilePage()) items.forEach(polishBaiduCard);
            cleanResultLinks(root);
            applyResultFilters();
            if (typeof syncSnippetClamps === 'function') syncSnippetClamps();
            if (typeof scheduleMasonrySync === 'function') scheduleMasonrySync();

            const bar = document.getElementById('nova-pager-bar');
            if (bar && bar.parentNode === root) root.appendChild(bar);
            if (!this.nextUrl) this.setStatus('done', '已展示全部可加载结果');
            return true;
        }

        manualTriggerLoad() {
            if (this.isFetching) return;
            const statusBtn = document.getElementById('nova-pager-btn');
            if (statusBtn?.dataset.state === 'blocked' && this.nextUrl) {
                window.open(this.nextUrl, '_blank', 'noopener');
                return;
            }
            this.failCount = 0;
            this.maxAutoPages = Math.max(this.maxAutoPages, this.appendedPages + 6);
            if (this.bufferedPage) { this.flushBufferedPage(); return; }
            if (!this.nextUrl) this.nextUrl = this.buildFallbackNextUrl(Array.from(this.loadedUrls).pop());
            if (this.nextUrl) this.prefetchNext(true);
            else this.setStatus('done', '没有更多搜索结果了');
        }

        onUserScroll() {
            if (!this.cfg.enabled) return;
            if (this.activeQueryKey && this.activeQueryKey !== adapter.getSearchKey()) {
                this.reset();
                return;
            }
            const docEl = document.documentElement;
            const remaining = docEl.scrollHeight - ((window.scrollY || docEl.scrollTop || 0) + window.innerHeight);

            const flushThreshold = Math.max(800, window.innerHeight * 1.15);
            if (remaining <= flushThreshold) {
                if (this.bufferedPage && Date.now() - this.lastFlushAt >= 450) this.flushBufferedPage();
                else if (this.isFetching && remaining <= 300) this.setStatus('loading', '正在加载下一页...');
            }

            const prefetchThreshold = Math.max(1500, window.innerHeight * 2.2);
            if (remaining <= prefetchThreshold && !this.bufferedPage && !this.isFetching && this.nextUrl && this.failCount < 2) {
                this.prefetchNext(false);
            }
        }

        armForCurrentPage() {
            if (!this.cfg.enabled) return;
            this.reset();
            if (!document.querySelector(adapter.resultsSelector)) return;
            this.silenceAcBaiduPager();
            this.seedInitialItems();
            this.nextUrl = this.resolveNextUrl(document, location.href);

            if (this.nextUrl && SITE_KEY === 'bing') scheduleIdle(() => this.prefetchNext(false), 1400);

            if (!this.scrollBound) {
                this.scrollBound = true;
                window.addEventListener('scroll', () => {
                    if (this.rafPending) return;
                    this.rafPending = true;
                    requestAnimationFrame(() => {
                        this.rafPending = false;
                        this.onUserScroll();
                    });
                }, { passive: true });
            }
        }
    }

    const themeCSS = `
    html.nova-serp {
        color-scheme: light;
        --nova-accent: #764edd;
        --nova-accent-rgb: 118, 78, 221;
        --nova-on-accent: #ffffff;
        --nova-accent-soft: #eaddff;
        --nova-on-accent-soft: #3e2976;
        --nova-visited: #5939a8;
        --nova-visited-rgb: 89, 57, 168;
        --nova-canvas: #f1eff6;
        --nova-card: #ffffff;
        --nova-hero: #fdfcff;
        --nova-inset: #e9e6f1;
        --nova-hover: #e6e3ef;
        --nova-active: #dcd8e8;
        --nova-text: #252428;
        --nova-muted: #65636b;
        --nova-border: #d5d2e0;
        --nova-border-hover: #9894a6;
        --nova-header: #f1eff6;
        --nova-header-glass: rgba(241, 239, 246, 0.84);
        --nova-search: #ffffff;
        --nova-search-focus: #ffffff;
        --nova-search-max-w: 720px;
        --nova-bing-head-placeholder: 140px;
        --nova-radius-card: 16px;
        --nova-img-cols: 5;
        --nova-bd-head-h: 76px;
        --nova-column-count: 2;
        --nova-icon-filter: none;
        --nova-radius-panel: 24px;
        --nova-radius-control: 12px;
        --nova-radius-pill: 9999px;
        --nova-duration-fast: 120ms;
        --nova-duration-normal: 160ms;
        --nova-easing: cubic-bezier(0.2, 0.8, 0.2, 1);
        --nova-shadow-card: 0 0 0 1px var(--nova-border);
        --nova-shadow-hover: 0 0 0 1px var(--nova-border-hover), 0 2px 6px #00000008;
        --nova-shadow-floating: 0 2px 8px #00000014;
        --nova-shadow-menu: 0 8px 28px #00000026, 0 2px 6px #00000014;
        --nova-font: system-ui, -apple-system, "Segoe UI", "PingFang SC", "Microsoft YaHei UI", sans-serif;
    }
    html.nova-serp[data-nova-accent="blue"] {
        --nova-accent: #455fe7; --nova-accent-rgb: 69, 95, 231;
        --nova-accent-soft: #ecf3f8; --nova-on-accent-soft: #23327b;
    }
    html.nova-serp[data-nova-mode="dark"] {
        color-scheme: dark;
        --nova-accent: #b89cff; --nova-accent-rgb: 184, 156, 255;
        --nova-on-accent: #252428;
        --nova-accent-soft: #3e2976; --nova-on-accent-soft: #eaddff;
        --nova-visited: #d4c1ff; --nova-visited-rgb: 212, 193, 255;
        --nova-canvas: #171519; --nova-card: #252428; --nova-hero: #27262c;
        --nova-inset: #1d1b20; --nova-hover: #312f36; --nova-active: #3d3b43;
        --nova-text: #fcfbff; --nova-muted: #b5b3ba;
        --nova-border: #4a4850; --nova-border-hover: #817f88;
        --nova-header: #171519; --nova-header-glass: rgba(23, 21, 25, 0.84);
        --nova-search: #2a2930; --nova-search-focus: #323039;
    }
    html.nova-serp[data-nova-mode="dark"][data-nova-accent="blue"] {
        --nova-accent: #7bb2ff; --nova-accent-rgb: 123, 178, 255;
        --nova-accent-soft: #23327b; --nova-on-accent-soft: #c5eafe;
    }
    @media (prefers-color-scheme: dark) {
        html.nova-serp[data-nova-mode="auto"] {
            color-scheme: dark;
            --nova-accent: #b89cff; --nova-accent-rgb: 184, 156, 255;
            --nova-on-accent: #252428;
            --nova-accent-soft: #3e2976; --nova-on-accent-soft: #eaddff;
            --nova-visited: #d4c1ff; --nova-visited-rgb: 212, 193, 255;
            --nova-canvas: #171519; --nova-card: #252428; --nova-hero: #252428;
            --nova-inset: #1d1b1f; --nova-hover: #312f33; --nova-active: #3f3e42;
            --nova-text: #fcfbff; --nova-muted: #b7b6ba;
            --nova-border: #515054; --nova-border-hover: #817f84;
            --nova-header: #171519; --nova-search: #312f33; --nova-search-focus: #3f3e42;
        }
        html.nova-serp[data-nova-mode="auto"][data-nova-accent="blue"] {
            --nova-accent: #7bb2ff; --nova-accent-rgb: 123, 178, 255;
            --nova-accent-soft: #23327b; --nova-on-accent-soft: #c5eafe;
        }
    }
    html.nova-serp, html.nova-serp body {
        background-color: var(--nova-canvas) !important;
        color: var(--nova-text) !important;
        font-family: var(--nova-font) !important;
        min-width: 0 !important;
        scrollbar-width: thin;
        scrollbar-color: rgba(var(--nova-accent-rgb), 0.34) transparent;
    }
    html.nova-serp * {
        scrollbar-width: thin;
        scrollbar-color: rgba(var(--nova-accent-rgb), 0.30) transparent;
    }
    html.nova-serp ::-webkit-scrollbar { width: 8px; height: 8px; }
    html.nova-serp ::-webkit-scrollbar-track { background: transparent; }
    html.nova-serp ::-webkit-scrollbar-thumb {
        background-color: rgba(var(--nova-accent-rgb), 0.30);
        border-radius: 9999px;
        border: 2px solid transparent;
        background-clip: content-box;
    }
    html.nova-serp ::-webkit-scrollbar-thumb:hover { background-color: rgba(var(--nova-accent-rgb), 0.52); }
    html.nova-serp ::selection {
        background-color: rgba(var(--nova-accent-rgb), 0.24) !important;
        color: var(--nova-text) !important;
    }
    html.nova-prepaint { background-color: #f1eff6 !important; color-scheme: light; }
    html.nova-prepaint[data-nova-mode="dark"] { background-color: #171519 !important; color-scheme: dark; }
    @media (prefers-color-scheme: dark) {
        html.nova-prepaint[data-nova-mode="auto"] { background-color: #171519 !important; color-scheme: dark; }
    }
    @keyframes novaMenuIn { from { opacity: 0; } to { opacity: 1; } }
    #nova-fab, #nova-panel, #nova-pager-bar { box-sizing: border-box; font: 13px/1.5 var(--nova-font); }
    #nova-fab {
        position: fixed; right: max(18px, env(safe-area-inset-right)); bottom: max(18px, env(safe-area-inset-bottom));
        display: grid; place-items: center; width: 38px; height: 38px; padding: 0;
        border: 1px solid transparent; border-radius: var(--nova-radius-pill);
        background: color-mix(in srgb, var(--nova-card) 78%, transparent); color: var(--nova-muted);
        backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px);
        box-shadow: 0 2px 10px rgba(0, 0, 0, 0.10); cursor: pointer; z-index: 2147483000;
        opacity: 0.56;
        transition: opacity 180ms var(--nova-easing), transform 200ms var(--nova-easing), background-color 140ms, color 140ms, box-shadow 180ms;
    }
    #nova-fab:hover, #nova-fab:focus-visible { opacity: 1; color: var(--nova-text); transform: translateY(0); }
    #nova-fab[aria-expanded="true"] { opacity: 1; background: var(--nova-accent-soft); color: var(--nova-on-accent-soft); transform: translateY(0); }
    html.nova-fab-hidden #nova-fab:not(:hover):not(:focus-visible):not([aria-expanded="true"]) {
        opacity: 0 !important;
        transform: translateY(calc(100% + 24px)) !important;
        pointer-events: none !important;
    }
    #nova-panel {
        position: fixed; right: max(20px, env(safe-area-inset-right)); bottom: 72px;
        width: min(320px, calc(100vw - 24px)); max-height: calc(100dvh - 90px); overflow: auto;
        padding: 20px; border: 1px solid var(--nova-border); border-radius: var(--nova-radius-panel);
        background: var(--nova-card); color: var(--nova-text); box-shadow: var(--nova-shadow-menu);
        z-index: 2147483000; animation: novaMenuIn 120ms var(--nova-easing);
    }
    #nova-panel[hidden], #nova-fab[hidden] { display: none !important; }
    #nova-panel * { box-sizing: border-box; }
    #nova-panel header { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 18px; }
    #nova-panel h2 { font: 600 16px/1.4 var(--nova-font); color: var(--nova-text); margin: 0; }
    #nova-panel small { display: block; margin-top: 2px; font-size: 12px; color: var(--nova-muted); }
    #nova-panel .nova-field { display: grid; gap: 7px; margin: 14px 0; font-weight: 500; }
    #nova-panel select {
        width: 100%; height: 36px; padding: 0 10px; border: 1px solid var(--nova-border);
        border-radius: var(--nova-radius-control); background: var(--nova-inset); color: var(--nova-text); font: inherit;
    }
    #nova-panel .nova-toggle { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 10px 0; }
    #nova-panel input[type="checkbox"] { appearance: auto; width: 18px; height: 18px; margin: 0; accent-color: var(--nova-accent); }
    #nova-panel button, #nova-pager-btn {
        font: 500 13px/1.4 var(--nova-font); background: var(--nova-inset); color: var(--nova-text);
        border: 1px solid var(--nova-border); border-radius: var(--nova-radius-pill);
        min-height: 34px; padding: 6px 14px; cursor: pointer;
    }
    #nova-panel button:hover, #nova-pager-btn:hover:not(:disabled) { background: var(--nova-hover); }
    #nova-panel #nova-close { display: grid; place-items: center; min-width: 30px; min-height: 30px; padding: 2px; }
    #nova-panel footer { padding-top: 14px; margin-top: 8px; border-top: 1px solid var(--nova-border); }
    #nova-panel .nova-note { font-size: 12px; color: var(--nova-muted); margin: 12px 0 0; }
    #nova-fab:focus-visible, #nova-panel :is(button, select, input, textarea):focus-visible, #nova-pager-btn:focus-visible,
    html.nova-serp :is(a, button, select, summary, [role="button"], [tabindex]:not([tabindex="-1"])):focus-visible {
        outline: 2px solid var(--nova-accent) !important; outline-offset: 2px !important;
    }
    html.nova-serp :is(.b_searchbox, #kw, #head textarea, #searchform input[name="q"], #searchform textarea[name="q"]):focus-visible {
        outline: none !important;
    }
    #nova-pager-bar { display: none; justify-content: center; width: 100%; padding: 16px 0; grid-column: 1 / -1 !important; background: transparent !important; border: none !important; box-shadow: none !important; }
    #nova-pager-bar.show { display: flex; }
    #nova-pager-btn:disabled { opacity: 0.65; cursor: wait; }

    /* Unified 3-Engine Segmented Capsule Pagination & Continuous Page Divider (#2). */
    .nova-page-divider {
        grid-column: 1 / -1 !important; width: 100% !important;
        display: flex !important; align-items: center !important; justify-content: center !important; gap: 14px !important;
        padding: 12px 0 !important; margin: 6px 0 !important; list-style: none !important;
        background: transparent !important; background-color: transparent !important;
        border: none !important; box-shadow: none !important;
        color: var(--nova-muted) !important; font: 500 12.5px/1.4 var(--nova-font) !important;
    }
    .nova-page-divider .nova-divider-capsule {
        display: inline-flex; align-items: center; gap: 6px; padding: 3px 4px 3px 13px;
        background: var(--nova-card); border: 1px solid var(--nova-card-line);
        border-radius: var(--nova-radius-pill); box-shadow: var(--nova-shadow-card);
    }
    .nova-page-divider::before, .nova-page-divider::after {
        content: ""; flex: 1 1 auto; height: 1px; background: var(--nova-card-line);
    }
    .nova-page-divider button {
        font: 500 12px/1 var(--nova-font); color: var(--nova-muted); background: transparent;
        border: 1px solid transparent; border-radius: var(--nova-radius-pill);
        padding: 0 11px; height: 26px; min-height: 26px; cursor: pointer; white-space: nowrap;
        transition: background-color 140ms, color 140ms;
    }
    .nova-page-divider button:hover { background: var(--nova-hover); color: var(--nova-text); }

    /* Override AC-baidu white card styles on Bing/Baidu pagination, divider, and status bar rows. */
    html.nova-site-bing.nova-serp body #b_results > li.nova-page-divider,
    html.nova-site-bing.nova-serp body #b_results > li#nova-pager-bar,
    html.nova-site-bing.nova-serp body #b_results > li.b_pag,
    html.nova-site-baidu.nova-serp body #content_left > .nova-page-divider,
    html.nova-site-baidu.nova-serp body #content_left > #nova-pager-bar,
    html.nova-site-baidu.nova-serp body #content_left > #page,
    html.nova-site-baidu.nova-serp body #container #page,
    html.nova-site-baidu.nova-serp body #wrapper #page {
        grid-column: 1 / -1 !important;
        background: transparent !important; background-color: transparent !important;
        border: none !important; box-shadow: none !important; padding: 0 !important;
        display: flex !important; justify-content: center !important; align-items: center !important;
        width: 100% !important; min-width: 0 !important; height: auto !important; line-height: normal !important;
        margin: 22px auto 12px !important;
    }
    /* Segmented outer capsule wrapper across Bing, Baidu, and Google (including table-less Google nav). */
    html.nova-site-bing.nova-serp body #b_results > li.b_pag nav,
    html.nova-site-bing.nova-serp body #b_results > li.b_pag:not(:has(nav)),
    html.nova-site-baidu.nova-serp body #page .page-inner,
    html.nova-site-baidu.nova-serp body #page:not(:has(.page-inner)),
    html.nova-site-google.nova-serp body #botstuff div[role="navigation"] table,
    html.nova-site-google.nova-serp body #botstuff [role="navigation"]:not(:has(table)) {
        display: flex !important; flex-wrap: wrap !important; align-items: center !important; justify-content: center !important;
        gap: 4px !important; width: fit-content !important; max-width: 100% !important; min-width: 0 !important;
        padding: 4px 6px !important; margin: 0 auto !important;
        background: var(--nova-card) !important; background-color: var(--nova-card) !important;
        border: 1px solid var(--nova-card-line) !important;
        border-radius: var(--nova-radius-pill) !important;
        box-shadow: var(--nova-shadow-card) !important;
        box-sizing: border-box !important;
    }
    html.nova-site-bing.nova-serp body #b_results > li.b_pag:not(:has(nav)),
    html.nova-site-baidu.nova-serp body #page:not(:has(.page-inner)),
    html.nova-site-google.nova-serp body #botstuff [role="navigation"]:not(:has(table)) {
        margin: 22px auto 12px !important;
    }
    html.nova-site-bing.nova-serp body #b_results > li.b_pag :is(ul, .sb_pagF),
    html.nova-site-bing.nova-serp body #b_results > li.b_pag ul > li,
    html.nova-site-google.nova-serp body #botstuff div[role="navigation"] :is(tbody, tr) {
        display: inline-flex !important; flex-wrap: wrap !important; align-items: center !important; justify-content: center !important;
        gap: 4px !important; background: transparent !important; border: none !important; box-shadow: none !important;
        margin: 0 !important; padding: 0 !important;
    }
    html.nova-site-google.nova-serp body #botstuff [role="navigation"]:has(table) {
        display: flex !important; justify-content: center !important; align-items: center !important;
        width: 100% !important; margin: 22px auto 12px !important; padding: 0 !important;
    }
    html.nova-site-google.nova-serp body #botstuff div[role="navigation"] td {
        display: inline-flex !important; align-items: center !important; justify-content: center !important;
        padding: 0 !important; margin: 0 !important;
    }
    /* Hide decorative Google "Gooooogle" & Baidu pagination sprite icons inside the clean segmented capsule. */
    html.nova-site-google.nova-serp body #botstuff div[role="navigation"] :is(.SJajHc, .NVbCr, td.d6cvqb span:not(:only-child):empty),
    html.nova-site-baidu.nova-serp body #page .fk {
        display: none !important;
    }
    html.nova-site-baidu.nova-serp body #page :is(.pc, strong .pc, a .pc, a:hover .pc) {
        display: inline !important; width: auto !important; height: auto !important; line-height: inherit !important;
        margin: 0 !important; padding: 0 !important; border: none !important;
        background: transparent !important; color: inherit !important; filter: none !important;
    }
    /* Unified pill segment buttons for Prev / Page Numbers / Next across all 3 engines. */
    html.nova-site-bing.nova-serp body #b_results > li.b_pag :is(a, .sb_pagS),
    html.nova-site-baidu.nova-serp body #page :is(a, a.n, strong),
    html.nova-site-google.nova-serp body #botstuff [role="navigation"] :is(a, #pnprev, #pnnext, td.YyVfkd) {
        display: inline-flex !important; align-items: center !important; justify-content: center !important;
        min-width: 32px !important; height: 30px !important; padding: 0 12px !important; margin: 0 !important;
        border-radius: var(--nova-radius-pill) !important;
        background: transparent !important; background-color: transparent !important;
        color: var(--nova-muted) !important;
        border: 1px solid transparent !important; box-shadow: none !important;
        font: 500 13px/1 var(--nova-font) !important; text-decoration: none !important; white-space: nowrap !important;
        transition: background-color 140ms, color 140ms, border-color 140ms !important;
    }
    html.nova-site-bing.nova-serp body #b_results > li.b_pag a:hover,
    html.nova-site-baidu.nova-serp body #page a:hover,
    html.nova-site-google.nova-serp body #botstuff [role="navigation"] a:hover {
        background-color: var(--nova-hover) !important;
        color: var(--nova-text) !important;
        filter: none !important;
    }
    html.nova-site-bing.nova-serp body #b_results > li.b_pag .sb_pagS,
    html.nova-site-baidu.nova-serp body #page strong,
    html.nova-site-google.nova-serp body #botstuff [role="navigation"] td.YyVfkd {
        background-color: var(--nova-accent-soft) !important;
        color: var(--nova-on-accent-soft) !important;
        border-color: rgba(var(--nova-accent-rgb), 0.38) !important;
        font-weight: 600 !important;
    }
    /* Bing #b_tween result count & stacked source favicons: prevent top clipping and harsh white rings. */
    html.nova-site-bing.nova-serp body #b_tween {
        padding: 8px 0 12px !important; margin: 0 !important; overflow: visible !important;
        background: transparent !important; color: var(--nova-muted) !important;
    }
    html.nova-site-bing.nova-serp body #b_tween :is(span, div, a):has(img) {
        background-color: var(--nova-card) !important; border-color: var(--nova-canvas) !important;
        box-shadow: none !important;
    }
    /* Bing Videos / Images carousel filter pills & scroll chevron buttons in dark mode. */
    html.nova-site-bing.nova-serp body #b_results :is(.b_vidAns, .b_imgans, .acfImgAns, .b_ans) :is(.rel_ent, .rel_ent_w a, .b_slidebar a, .b_hList a, [class*="pill"] a, [class*="chip"] a) {
        background-color: var(--nova-hover) !important; background-image: none !important;
        color: var(--nova-text) !important; border: 1px solid var(--nova-card-line) !important;
        box-shadow: none !important;
    }
    html.nova-site-bing.nova-serp body #b_results :is(.b_vidAns, .b_imgans, .acfImgAns, .b_ans) :is(.rel_ent, .rel_ent_w a, .b_slidebar a, .b_hList a) :is(span, div, p) {
        color: var(--nova-text) !important; background: transparent !important;
    }
    html.nova-site-bing.nova-serp body #b_results :is(.b_vidAns, .b_imgans, .acfImgAns, .b_ans) :is(.b_slideexp .btn, .b_overlay .btn, .slide_next, .slide_prev, [class*="chevron"], [class*="Chevron"]) {
        background-color: var(--nova-card) !important; color: var(--nova-text) !important;
        border: 1px solid var(--nova-border) !important; box-shadow: var(--nova-shadow-floating) !important;
    }
    html.nova-site-bing.nova-serp body #b_results :is(.b_vidAns, .b_imgans, .acfImgAns, .b_ans) :is(.b_slideexp .btn, .b_overlay .btn, .slide_next, .slide_prev, [class*="chevron"], [class*="Chevron"]) :is(svg, path, span) {
        color: var(--nova-text) !important; fill: currentColor !important; stroke: currentColor !important;
    }
    /* Bing "People also search for" pill inner text readability (override native #111/#444 spans). */
    html.nova-site-bing.nova-serp body #b_results :is(#brsv3, #b_mrs_DynamicMRS, .b_inline_ajax_rs, .b_rs, .b_mrs, [class*="pasf"]) li a,
    html.nova-site-bing.nova-serp body #b_results :is(#brsv3, #b_mrs_DynamicMRS, .b_inline_ajax_rs, .b_rs, .b_mrs, [class*="pasf"]) li a :not(strong):not(b) {
        color: var(--nova-text) !important;
    }
    html.nova-site-bing.nova-serp body #b_results :is(#brsv3, #b_mrs_DynamicMRS, .b_inline_ajax_rs, .b_rs, .b_mrs, [class*="pasf"]) li a :is(strong, b) {
        color: var(--nova-accent) !important; background: transparent !important;
    }
    /* Reversible semantic classes for AI overview & Baidu card surface cleanup (no stale pixel locks). */
    html.nova-serp .nova-ai-fade-mask { background-image: linear-gradient(to bottom, transparent, var(--nova-hero)) !important; background-color: transparent !important; }
    html.nova-serp .nova-ai-inset-card { background-color: var(--nova-inset) !important; border-color: var(--nova-border) !important; border-radius: 20px !important; }
    html.nova-serp .nova-ai-transparent { background-color: transparent !important; }
    html.nova-serp .nova-ai-expand-bar { background-color: var(--nova-hero) !important; padding-bottom: 6px !important; }
    html.nova-serp .nova-ai-split-grid {
        display: grid !important; grid-template-columns: minmax(0, 1fr) minmax(240px, 340px) !important;
        gap: 20px !important; width: 100% !important; max-width: 100% !important; box-sizing: border-box !important;
    }
    html.nova-serp .nova-ai-split-grid > * {
        grid-column: auto !important; width: 100% !important; max-width: 100% !important;
        min-width: 0 !important; margin-inline: 0 !important; box-sizing: border-box !important;
    }
    @media (max-width: 820px) {
        html.nova-serp .nova-ai-split-grid { grid-template-columns: minmax(0, 1fr) !important; }
    }
    html.nova-serp .nova-bd-fade-mask { background-image: linear-gradient(to bottom, transparent, var(--nova-card)) !important; background-color: transparent !important; }
    html.nova-serp .nova-hero-card .nova-bd-fade-mask { background-image: linear-gradient(to bottom, transparent, var(--nova-hero)) !important; }
    html.nova-serp .nova-bd-transparent { background-color: transparent !important; }
    html.nova-serp .nova-bd-expand-bg { background-color: var(--nova-card) !important; }
    html.nova-serp .nova-hero-card .nova-bd-expand-bg { background-color: var(--nova-hero) !important; }
    html.nova-serp body #myuser .myuserconfig { border-radius: var(--nova-radius-pill) !important; background: var(--nova-hover) !important; color: var(--nova-text) !important; }
    `;

    // Responsive corrections also apply without any companion layout script.
    const responsiveCSS = `
    html:is(.nova-site-bing, .nova-site-bing-mobile).nova-serp { --nova-icon-filter: none; }
    html:is(.nova-site-bing, .nova-site-bing-mobile).nova-serp[data-nova-mode="dark"] { --nova-icon-filter: invert(1) brightness(1.5); }
    @media (prefers-color-scheme: dark) {
        html:is(.nova-site-bing, .nova-site-bing-mobile).nova-serp[data-nova-mode="auto"] { --nova-icon-filter: invert(1) brightness(1.5); }
    }
    html:is(.nova-site-bing, .nova-site-bing-mobile).nova-serp #sb_form :is(#vs_mic_icon, #sbi_b, #sb_form_go, #sb_search svg, label[for="sb_form_go"] svg, .search.icon svg, button.search_arrow_icon, button.search_arrow_icon svg, .b_searchboxSubmit svg) { filter: var(--nova-icon-filter) !important; }
    html.nova-site-bing.nova-serp #sb_form #sb_search { color: var(--nova-text) !important; }
    html.nova-site-bing.nova-serp #b_results > li.nova-hero-card :is(.b_caption, .b_caption > div, .b_rich, .b_rich > div) { width: 100% !important; max-width: 100% !important; }
    html.nova-site-bing.nova-serp #b_results .nova-baike-grid {
        display: grid !important; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)) !important;
        gap: 14px !important; width: 100% !important; max-width: 100% !important; box-sizing: border-box !important;
    }
    html.nova-site-bing.nova-serp #b_results .nova-baike-grid > * { width: 100% !important; max-width: 100% !important; min-width: 0 !important; margin: 0 !important; box-sizing: border-box !important; }
    html.nova-site-bing.nova-serp body #b_context .b_rs :is(.b_icn, .b_icon, svg) { filter: var(--nova-icon-filter) !important; }
    html.nova-site-baidu.nova-serp:not(.nova-ac) #container {
        width: min(1180px, 100%); margin-inline: auto !important; padding: 16px 24px 64px; box-sizing: border-box;
    }
    html.nova-site-baidu.nova-serp:not(.nova-ac) #content_left { width: min(760px, 100%) !important; margin: 0 !important; float: none !important; }
    html.nova-site-baidu.nova-serp #content_left > .nova-bd-card { margin-bottom: 16px; }
    html.nova-site-baidu.nova-serp :is(#head #u, #content_right) { color: var(--nova-text) !important; }
    html.nova-site-baidu.nova-serp #head #u a { color: var(--nova-text) !important; }
    html.nova-site-baidu.nova-serp #content_right :is(a, h3) { color: var(--nova-accent) !important; }
    html.nova-site-baidu.nova-serp #content_right :is(p, li, span) { color: var(--nova-muted) !important; }
    html.nova-site-google.nova-serp:not(.nova-ac) #rcnt { width: min(1280px, 100%) !important; margin: auto !important; padding: 16px 24px 64px !important; box-sizing: border-box; }
    html.nova-site-google.nova-serp:not(.nova-ac) #center_col { width: min(760px, 100%) !important; margin: 0 !important; }
    html.nova-serp.nova-compact body :is(#b_results > li.b_algo, #b_results > li.b_ans, #content_left > .nova-bd-card, .nova-g-card, .nova-g-ai-standalone) { padding: 16px 20px !important; }
    @media (max-width: 1100px) {
        html.nova-site-bing.nova-serp body #b_header { grid-template-columns: minmax(0, 1fr) auto !important; padding: 14px 20px !important; }
        html.nova-site-bing.nova-serp body #b_header #sb_form { grid-column: 1 !important; }
        html.nova-site-bing.nova-serp body #b_header #id_h { grid-column: 2 !important; }
        html.nova-site-bing.nova-serp body #b_header :is(#est_switch, .b_scopebar) { grid-column: 1 / -1 !important; }
        html.nova-site-bing.nova-serp body.b_pinhead #b_header #sb_form { grid-column: 1 !important; }
        html.nova-site-bing.nova-serp body.b_pinhead #b_header #id_h { grid-column: 2 !important; }
    }
    @media (max-width: 820px) {
        html.nova-site-baidu.nova-serp #head .s_form_wrapper { width: calc(100% - 32px) !important; min-width: 0 !important; margin: 0 16px !important; }
        html.nova-site-baidu.nova-serp #head #u { position: static !important; transform: none !important; justify-content: flex-end; padding: 6px 16px !important; }
        html.nova-site-bing.nova-serp.nova-ac-two #b_results { grid-template-columns: 1fr !important; }
        html.nova-site-bing.nova-serp body #b_header { gap: 10px !important; padding-inline: 12px !important; }
        html.nova-site-bing.nova-serp body #b_header .b_logoArea { display: none !important; }
        html.nova-site-bing.nova-serp #b_content > aside { flex-basis: 100% !important; min-width: 0 !important; }
        html.nova-site-google.nova-serp #searchform .NDnoQ { display: flex !important; flex-wrap: wrap !important; width: 100% !important; gap: 8px !important; }
        html.nova-site-google.nova-serp #searchform .NDnoQ .tsf { flex: 1 1 260px !important; width: auto !important; min-width: 0 !important; max-width: 100% !important; }
        html.nova-site-google.nova-serp #searchform .NDnoQ .logo { position: static !important; transform: none !important; }
        html.nova-site-google.nova-serp #searchform .NDnoQ .Efnghe { position: static !important; transform: none !important; flex: 0 0 auto !important; margin-left: auto !important; }
    }
    @media (max-width: 600px) {
        html.nova-site-google.nova-serp #searchform .NDnoQ .tsf { flex-basis: 100% !important; order: 2; }
        html.nova-site-google.nova-serp #searchform .NDnoQ .Efnghe { order: 1; }
        html.nova-serp body :is(#b_results > li.b_algo, #b_results > li.b_ans, #content_left > .nova-bd-card, .nova-g-card, .nova-g-ai-standalone) { padding: 18px !important; }
        html.nova-site-bing.nova-serp body #b_header #id_h { grid-row: 1 !important; grid-column: 1 !important; }
        html.nova-site-bing.nova-serp body #b_header { grid-template-columns: minmax(0, 1fr) !important; }
    }
    @media (prefers-reduced-motion: reduce) {
        html.nova-serp :is(#b_header, #head, #searchform, #b_results, #content_left, #center_col, #nova-fab, #nova-panel),
        html.nova-serp :is(#b_header, #head, #searchform, #b_results, #content_left, #center_col, #nova-panel) * { animation: none !important; transition: none !important; }
    }
    @media (forced-colors: active) {
        html.nova-serp:is([data-nova-mode]) {
            --nova-canvas: Canvas; --nova-card: Canvas; --nova-hero: Canvas; --nova-inset: Canvas;
            --nova-text: CanvasText; --nova-muted: CanvasText; --nova-accent: LinkText; --nova-visited: VisitedText;
            --nova-accent-soft: Highlight; --nova-on-accent-soft: HighlightText;
            --nova-on-accent: Canvas; --nova-border: ButtonText; --nova-border-hover: Highlight;
            --nova-hover: ButtonFace; --nova-header: Canvas; --nova-search: Field; --nova-search-focus: Field;
            --nova-icon-filter: none;
        }
        html.nova-serp body :is(#b_results > li.b_algo, #content_left > .nova-bd-card, .nova-g-card, #nova-panel, #nova-fab, #nova-pager-btn) { border: 1px solid ButtonText !important; }
    }
    `;
    const bingCSS = `


    html.nova-site-bing.nova-serp #est_switch_keepH,

    html.nova-site-bing.nova-serp #b_results .sp-separator,
    html.nova-site-bing.nova-serp #ac-pager-loader,
    html.nova-site-bing.nova-serp #b_results > li.b_msg.b_canvas { display: none !important; }

    html.nova-site-bing.nova-serp body #b_header {
        display: grid !important;
        grid-template-columns: minmax(210px, 1fr) minmax(500px, 760px) minmax(210px, 1fr) !important;
        column-gap: 16px !important; row-gap: 12px !important; align-items: center !important;
        width: 100% !important; max-width: none !important; min-width: 0 !important;
        margin: 0 !important; padding: 18px 28px 12px 28px !important; box-sizing: border-box !important;
        background-color: var(--nova-canvas) !important; border-bottom: none !important;
        position: relative !important; z-index: 30 !important;
    }

    html.nova-site-bing.nova-serp body #est_switch {
        grid-row: 1 !important; grid-column: 2 !important; justify-self: center !important;
        position: static !important; bottom: auto !important; left: auto !important;
        margin: 0 !important; padding: 0 !important; height: auto !important; width: fit-content !important;
        display: inline-flex !important; align-items: center !important; gap: 3px !important;
        background: transparent !important; border: none !important; z-index: 2 !important;
    }

    #est_cn::before, #est_cn::after, #est_en::before, #est_en::after { display: none !important; content: none !important; }
    #est_cn, #est_en { position: relative !important; overflow: hidden !important; margin: 0 !important; padding: 6px 18px !important; font-size: 13px !important; line-height: 18px !important; font-weight: 600 !important; cursor: pointer !important; transition: transform var(--nova-duration-fast) var(--nova-easing), background-color 180ms ease, color 180ms ease, border-radius 220ms ease !important; }
    #est_cn { border-radius: var(--nova-radius-pill) !important; }
    #est_en { border-radius: var(--nova-radius-pill) !important; }
    #est_switch .est_selected { background-color: var(--nova-accent) !important; color: var(--nova-on-accent) !important; border-radius: var(--nova-radius-pill) !important; padding: 6px 22px !important; }
    #est_switch .est_unselected { background-color: var(--nova-search) !important; color: var(--nova-muted) !important; }
    #est_switch .est_unselected:hover { background-color: var(--nova-hover) !important; color: var(--nova-text) !important; }
    #est_cn:active, #est_en:active { transform: none; }

    html.nova-site-bing.nova-serp body #b_header #sb_form { grid-row: 2 !important; grid-column: 2 !important; justify-self: center !important; display: flex !important; align-items: center !important; gap: 14px !important; width: 100% !important; max-width: 760px !important; margin: 0 !important; padding: 0 !important; position: relative !important; z-index: 40 !important; }
    html.nova-site-bing.nova-serp body #b_header .b_logoArea { margin: 0 !important; width: 38px !important; height: 38px !important; flex: 0 0 38px !important; border-radius: var(--nova-radius-control) !important; background-color: var(--nova-search) !important; box-shadow: var(--nova-shadow-card) !important; display: inline-flex !important; align-items: center !important; justify-content: center !important; transition: transform var(--nova-duration-fast) var(--nova-easing), border-radius 220ms ease, background-color 180ms ease !important; }
    html.nova-site-bing.nova-serp body #b_header .b_logoArea:hover {  transform: none; background-color: var(--nova-hover) !important; }

    html.nova-site-bing.nova-serp body #b_header .b_searchboxForm,
    html.nova-site-bing.nova-serp body.as_on #b_header .b_searchboxForm,
    html.nova-site-bing.nova-serp body.b_pinhead #b_header .b_searchboxForm { flex: 1 1 auto !important; min-width: 0 !important; height: 54px !important; display: flex !important; align-items: center !important; padding: 0 10px 0 8px !important; background-color: var(--nova-search) !important; border: 1.5px solid transparent !important; border-radius: var(--nova-radius-panel) !important; box-shadow: var(--nova-shadow-card) !important; position: relative !important; box-sizing: border-box !important; transition: transform var(--nova-duration-fast) var(--nova-easing), background-color 180ms ease, border-color 180ms ease, box-shadow 220ms ease !important; }
    html.nova-site-bing.nova-serp body #b_header .b_searchboxForm:hover { background-color: var(--nova-search-focus) !important; box-shadow: var(--nova-shadow-hover) !important; }
    html.nova-site-bing.nova-serp body #b_header.b_focus .b_searchboxForm,
    html.nova-site-bing.nova-serp body #b_header .b_searchboxForm:focus-within { background-color: var(--nova-search-focus) !important; border-color: var(--nova-visited) !important; box-shadow: var(--nova-shadow-floating) !important; transform: none; }
    html.nova-site-bing.nova-serp body #b_header .b_searchbox { flex: 1 1 auto !important; width: auto !important; height: 100% !important; min-width: 0 !important; margin: 0 !important; padding: 0 8px 0 6px !important; background: transparent !important; color: var(--nova-text) !important; font-family: var(--nova-font) !important; font-size: 16px !important; }
    html.nova-site-bing.nova-serp body #b_header #sb_search { flex: 0 0 auto !important; margin: 0 2px !important; }

    html.nova-site-bing.nova-serp body #b_header #sw_as { position: absolute !important; top: calc(100% + 10px) !important; left: 0 !important; right: 0 !important; width: 100% !important; background: transparent !important; border: none !important; box-shadow: none !important; z-index: 9999 !important; }
    html.nova-site-bing.nova-serp body.as_on #b_header #sw_as .sa_as { position: relative !important; width: 100% !important; left: 0 !important; top: 0 !important; background-color: var(--nova-card) !important; color: var(--nova-text) !important; border: 1px solid var(--nova-border) !important; border-radius: var(--nova-radius-card) !important; box-shadow: var(--nova-shadow-menu) !important; overflow: hidden !important; box-sizing: border-box !important; transform-origin: top center !important; animation: novaMenuIn var(--nova-duration-fast) var(--nova-easing) both !important; }
    html.nova-site-bing.nova-serp body #b_header #sb_form .b_searchboxForm #sw_as .sa_drw,
    html.nova-site-bing.nova-serp body #b_header #sb_form .b_searchboxForm #sw_as #sa_ul,
    html.nova-site-bing.nova-serp body #b_header #sb_form .b_searchboxForm #sw_as #sa_zis_parent,
    html.nova-site-bing.nova-serp body #b_header #sb_form .b_searchboxForm #sw_as .sa_as > div,
    html.nova-site-bing.nova-serp body #b_header #sb_form .b_searchboxForm #sw_as .sa_as > ul { background: transparent !important; border: none !important; box-shadow: none !important; border-radius: var(--nova-radius-control) !important; }
    html.nova-site-bing.nova-serp body #b_header #sb_form .b_searchboxForm #sw_as #sa_ul { padding: 8px 0 !important; }
    html.nova-site-bing.nova-serp body #b_header #sb_form .b_searchboxForm #sw_as #sa_ul li.sa_sg,
    html.nova-site-bing.nova-serp body #b_header #sb_form .b_searchboxForm #sw_as #sa_ul li[role="option"] { margin: 2px 10px !important; padding: 3px 14px !important; border-radius: var(--nova-radius-control) !important; color: var(--nova-text) !important; overflow: hidden !important; transition: transform var(--nova-duration-fast) var(--nova-easing), background-color 140ms ease !important; }
    html.nova-site-bing.nova-serp body #b_header #sb_form .b_searchboxForm #sw_as #sa_ul li.sa_sg.sa_hv,
    html.nova-site-bing.nova-serp body #b_header #sb_form .b_searchboxForm #sw_as #sa_ul li.sa_sg:hover { background-color: var(--nova-hover) !important; color: var(--nova-text) !important;  transform: translateX(3px) !important; }
    html.nova-site-bing.nova-serp body #b_header #sb_form .b_searchboxForm #sw_as #sa_ul li.sa_sg > * { background: transparent !important; }
    html.nova-site-bing.nova-serp body #b_header #sw_as #sa_ul div.sa_tm { margin-left: 0 !important; color: inherit !important; }
    html.nova-site-bing.nova-serp body #b_header #sw_as strong { color: var(--nova-visited) !important; font-weight: 700 !important; font-size: inherit !important; }
    html.nova-site-bing.nova-serp body #b_header #sw_as #sa_zis_parent { border-left: 1px solid var(--nova-border) !important; padding: 12px 16px !important; box-sizing: border-box !important; }
    html.nova-site-bing.nova-serp body #b_header #sw_as #sa_zis_parent li,
    html.nova-site-bing.nova-serp body #b_header #sw_as #sa_zis_parent a { background-color: var(--nova-hover) !important; color: var(--nova-text) !important; border: none !important; border-radius: var(--nova-radius-pill) !important; box-shadow: none !important; }
    html.nova-site-bing.nova-serp body #b_header #sw_as #sa_zis_parent li:hover,
    html.nova-site-bing.nova-serp body #b_header #sw_as #sa_zis_parent .sa_hv { background-color: var(--nova-hover) !important; color: var(--nova-text) !important;  }
    html.nova-site-bing.nova-serp body #b_header #sw_as .sa_ft,
    html.nova-site-bing.nova-serp body #b_header #sw_as [class*="footer"],
    html.nova-site-bing.nova-serp body #b_header #sw_as [class*="Footer"] { background-color: var(--nova-inset) !important; border-top: 1px solid var(--nova-border) !important; box-shadow: none !important; padding: 10px 20px !important; margin: 0 !important; }
    html.nova-site-bing.nova-serp body #b_header #sw_as [class*="fb"],
    html.nova-site-bing.nova-serp body #b_header #sw_as [class*="fdbk"],
    html.nova-site-bing.nova-serp body #b_header #sw_as [class*="feedback"],
    html.nova-site-bing.nova-serp body #b_header #sw_as .sa_ft *,
    html.nova-site-bing.nova-serp body #b_header #sw_as [class*="footer"] *,
    html.nova-site-bing.nova-serp body #b_header #sw_as [class*="Footer"] * { background: transparent !important; box-shadow: none !important; border: none !important; }
    html.nova-site-bing.nova-serp body #b_header #sw_as a { color: var(--nova-accent) !important; font-weight: 600 !important; }

    html.nova-site-bing.nova-serp body #b_header #id_h { grid-row: 2 !important; grid-column: 3 !important; justify-self: end !important; float: none !important; position: static !important; right: auto !important; margin: 0 !important; display: flex !important; align-items: center !important; justify-content: flex-end !important; gap: 8px !important; line-height: normal !important; white-space: nowrap !important; }
    html.nova-site-bing.nova-serp body #b_header .b_scopebar { grid-row: 3 !important; grid-column: 2 !important; justify-self: center !important; margin: 0 !important; padding: 0 !important; }
    html.nova-site-bing.nova-serp body #b_header .b_scopebar ul { display: flex !important; flex-wrap: wrap !important; align-items: center !important; justify-content: center !important; gap: 6px !important; height: auto !important; overflow: visible !important; }
    html.nova-site-bing.nova-serp body #b_header .b_scopebar li { margin: 0 !important; padding: 0 !important; border: none !important; }
    html.nova-site-bing.nova-serp body #b_header .b_scopebar li::after { display: none !important; }
    html.nova-site-bing.nova-serp body #b_header .b_scopebar li a { position: relative !important; overflow: hidden !important; display: inline-flex !important; align-items: center !important; height: 36px !important; padding: 0 18px !important; border-radius: var(--nova-radius-pill) !important; color: var(--nova-muted) !important; font-size: 13.5px !important; font-weight: 600 !important; line-height: 1 !important; transition: transform var(--nova-duration-fast) var(--nova-easing), background-color 180ms ease, color 180ms ease, border-radius 220ms ease !important; }
    html.nova-site-bing.nova-serp body #b_header .b_scopebar li a:hover { background-color: var(--nova-hover) !important; color: var(--nova-text) !important;  transform: none; }
    html.nova-site-bing.nova-serp body #b_header .b_scopebar li.b_active a { background-color: var(--nova-hover) !important; color: var(--nova-text) !important; font-weight: 700 !important; }

    html.nova-site-bing.nova-serp body.b_pinhead #b_header { position: fixed !important; top: 0 !important; left: 0 !important; width: 100% !important; height: 70px !important; padding: 8px 28px !important; row-gap: 0 !important; background-color: var(--nova-header) !important; backdrop-filter: none !important; box-shadow: var(--nova-shadow-floating) !important; z-index: 60 !important; }
    html.nova-site-bing.nova-serp body.b_pinhead #b_header #est_switch,
    html.nova-site-bing.nova-serp body.b_pinhead #b_header .b_scopebar { display: none !important; }
    html.nova-site-bing.nova-serp body.b_pinhead #b_header #sb_form { grid-row: 1 !important; grid-column: 2 !important; }
    html.nova-site-bing.nova-serp body.b_pinhead #b_header #id_h { grid-row: 1 !important; grid-column: 3 !important; visibility: visible !important; }

    html.nova-site-bing.nova-serp.nova-ac body:not(.showRight) #b_content { display: block !important; width: 100% !important; max-width: 1380px !important; margin: 0 auto !important; padding: 14px clamp(18px, 3vw, 40px) 64px !important; background: transparent !important; box-sizing: border-box !important; }
    html.nova-site-bing.nova-serp.nova-ac body:not(.showRight) #b_pole,
    html.nova-site-bing.nova-serp.nova-ac body:not(.showRight) #b_pole .b_poleContent,
    html.nova-site-bing.nova-serp.nova-ac body:not(.showRight) #b_content > main { display: block !important; width: 100% !important; max-width: 100% !important; margin: 0 auto !important; padding: 0 !important; box-sizing: border-box !important; }
    html.nova-site-bing.nova-serp.nova-ac body:not(.showRight) #b_pole { margin-bottom: 18px !important; }
    html.nova-site-bing.nova-serp.nova-ac-two body:not(.showRight) #b_results { display: grid !important; grid-template-columns: repeat(2, minmax(0, 1fr)) !important; grid-auto-flow: dense !important; gap: 16px !important; width: 100% !important; max-width: 100% !important; margin: 0 !important; padding: 0 !important; box-sizing: border-box !important; }
    html.nova-site-bing.nova-serp.nova-ac-multi body:not(.showRight) #b_results { display: grid !important; grid-auto-flow: dense !important; gap: 16px !important; width: 100% !important; margin: 0 !important; padding: 0 !important; }
    html.nova-site-bing.nova-serp.nova-ac-two #b_results > li,
    html.nova-site-bing.nova-serp.nova-ac-multi #b_results > li { margin: 0 !important; width: 100% !important; max-width: 100% !important; min-width: 0 !important; float: none !important; }
    html.nova-site-bing.nova-serp #b_results > li.nova-fullspan { grid-column: 1 / -1 !important; width: 100% !important; max-width: 100% !important; }

    html.nova-site-bing.nova-serp:not(.nova-ac) #b_content { display: flex !important; flex-wrap: wrap !important; justify-content: center !important; align-items: flex-start !important; gap: 28px !important; padding: 16px clamp(18px, 5vw, 96px) 64px !important; max-width: 1520px !important; width: 100% !important; margin: 0 auto !important; box-sizing: border-box !important; }
    html.nova-site-bing.nova-serp:not(.nova-ac) #b_content > main { display: block !important; flex: 1 1 640px !important; max-width: 760px !important; min-width: 0 !important; }
    html.nova-site-bing.nova-serp:not(.nova-ac) #b_content > aside { display: block !important; flex: 0 1 340px !important; min-width: 260px !important; }
    html.nova-site-bing.nova-serp:not(.nova-ac) #b_results,
    html.nova-site-bing.nova-serp:not(.nova-ac) #b_context { display: block !important; width: 100% !important; margin: 0 !important; padding: 0 !important; }
    html.nova-site-bing.nova-serp:not(.nova-ac) #b_results > li { margin: 0 0 16px 0 !important; }

    html.nova-site-bing.nova-serp body #b_results li.b_algo,
    html.nova-site-bing.nova-serp body #b_results > li.b_ans:not(:empty),
    html.nova-site-bing.nova-serp body #b_results li.b_ad,
    html.nova-site-bing.nova-serp body #b_context > li.b_ans,
    html.nova-site-bing.nova-serp body #b_context > li.b_ad { background-color: var(--nova-card) !important; border: none !important; border-radius: var(--nova-radius-card) !important; padding: 22px 26px !important; box-shadow: var(--nova-shadow-card) !important; position: relative !important; min-width: 0 !important; height: auto !important; max-height: none !important; overflow-x: clip !important; overflow-y: visible !important; box-sizing: border-box !important; transition: transform var(--nova-duration-fast) var(--nova-easing), box-shadow 220ms ease, border-radius 200ms ease !important; }
    html.nova-site-bing.nova-serp body #b_results > li.nova-hero-card,
    html.nova-site-bing.nova-serp body #b_results > li.b_top { background-color: var(--nova-hero) !important; padding: 26px 30px !important; }
    html.nova-site-bing.nova-serp body #b_results li.b_algo:hover,
    html.nova-site-bing.nova-serp body #b_results > li.b_ans:hover,
    html.nova-site-bing.nova-serp body #b_context > li.b_ans:hover { transform: none; box-shadow: var(--nova-shadow-hover) !important; }
    html.nova-site-bing.nova-serp body #b_results li.b_algo:active { transform: none;  }

    html.nova-site-bing.nova-serp #b_results li.b_algo .b_caption,
    html.nova-site-bing.nova-serp #b_results li.b_algo .b_sideBleed { margin-left: 0 !important; margin-right: 0 !important; padding-left: 0 !important; padding-right: 0 !important; width: 100% !important; max-width: 100% !important; min-width: 0 !important; box-sizing: border-box !important; }
    html.nova-site-bing.nova-serp #b_results li.b_algo .b_caption > *,
    html.nova-site-bing.nova-serp #b_results li.b_algo .b_rich,
    html.nova-site-bing.nova-serp #b_results li.b_algo .b_rich > *,
    html.nova-site-bing.nova-serp #b_results li.b_algo .b_wpt_container,
    html.nova-site-bing.nova-serp #b_results li.b_algo .b_entityTP,
    html.nova-site-bing.nova-serp #b_results li.b_ans > div { max-width: 100% !important; min-width: 0 !important; box-sizing: border-box !important; }
    html.nova-site-bing.nova-serp #b_results li.b_algo .b_vlist2col { display: grid !important; grid-template-columns: repeat(2, minmax(0, 1fr)) !important; gap: 12px 16px !important; width: 100% !important; max-width: 100% !important; }
    html.nova-site-bing.nova-serp #b_results li.b_algo .b_vlist2col > ul,
    html.nova-site-bing.nova-serp #b_results li.b_algo .b_vlist2col > div { float: none !important; width: 100% !important; max-width: 100% !important; min-width: 0 !important; margin: 0 !important; }
    html.nova-site-bing.nova-serp #b_results .nova-baike-2x2 { display: grid !important; grid-template-columns: repeat(2, minmax(0, 1fr)) !important; gap: 16px !important; width: 100% !important; }
    html.nova-site-bing.nova-serp #b_results .nova-baike-2x2 > * { width: 100% !important; max-width: none !important; margin: 0 !important; box-sizing: border-box !important; }
    html.nova-site-bing.nova-serp #b_results .nova-baike-2x2 img { width: 100% !important; max-height: 260px !important; object-fit: cover !important; border-radius: var(--nova-radius-control) !important; }
    html.nova-site-bing.nova-serp body #b_results .b_rich [class*="card"],
    html.nova-site-bing.nova-serp body #b_results .b_rich [class*="Card"],
    html.nova-site-bing.nova-serp body #b_results .b_caption [class*="card"],
    html.nova-site-bing.nova-serp body #b_results .b_caption [class*="Card"] { background-color: var(--nova-inset) !important; border-radius: var(--nova-radius-control) !important; height: auto !important; max-height: none !important; max-width: 100% !important; min-width: 0 !important; box-sizing: border-box !important; }
    html.nova-site-bing.nova-serp body #b_results .b_overlay .btn,
    html.nova-site-bing.nova-serp body #b_results .b_slideexp .btn,
    html.nova-site-bing.nova-serp body #b_results .tab-menu button,
    html.nova-site-bing.nova-serp body #b_results [class*="Chevron"],
    html.nova-site-bing.nova-serp body #b_results [class*="chevron"] { background-color: var(--nova-inset) !important; border: none !important; border-radius: var(--nova-radius-pill) !important; box-shadow: none !important; }

    html.nova-site-bing.nova-serp body #b_results .b_tpcn a::before,
    html.nova-site-bing.nova-serp body #b_results .b_tpcn a::after,
    html.nova-site-bing.nova-serp body #b_results li.b_algo h2 a::after { display: none !important; content: none !important; }
    html.nova-site-bing.nova-serp body #b_results .b_algo .b_tpcn { width: 100% !important; min-width: 0 !important; margin: 0 0 6px 0 !important; }
    html.nova-site-bing.nova-serp body #b_results .b_algo .b_tpcn > .tilk { display: flex !important; align-items: center !important; width: 100% !important; min-width: 0 !important; padding-bottom: 0 !important; }
    html.nova-site-bing.nova-serp body #b_results .b_algo .b_tpcn .tpic { flex: 0 0 auto !important; height: auto !important; margin-right: 10px !important; }
    html.nova-site-bing.nova-serp body #b_results .b_algo .b_tpcn .tpic .wr_fav { background-color: var(--nova-inset) !important; border: none !important; border-radius: var(--nova-radius-pill) !important; }
    html.nova-site-bing.nova-serp body #b_results .b_algo .b_tpcn .tptxt { flex: 1 1 auto !important; min-width: 0 !important; overflow: hidden !important; }
    html.nova-site-bing.nova-serp body #b_results .b_tpcn .tptt { color: var(--nova-text) !important; font-weight: 600 !important; font-size: 13px !important; height: auto !important; line-height: 1.35 !important; white-space: nowrap !important; overflow: hidden !important; text-overflow: ellipsis !important; }
    html.nova-site-bing.nova-serp body #b_results .b_algo .b_tpcn .tpmeta,
    html.nova-site-bing.nova-serp body #b_results .b_algo .b_tpcn .b_attribution { display: flex !important; align-items: center !important; gap: 8px !important; width: 100% !important; min-width: 0 !important; height: auto !important; min-height: 20px !important; overflow: hidden !important; }
    html.nova-site-bing.nova-serp body #b_results .b_tpcn .b_attribution cite { display: block !important; flex: 1 1 auto !important; min-width: 0 !important; overflow: hidden !important; text-overflow: ellipsis !important; white-space: nowrap !important; color: var(--nova-muted) !important; font-size: 12px !important; }
    html.nova-site-bing.nova-serp body .b_tranthis { flex: 0 0 auto !important; display: inline-flex !important; align-items: center !important; white-space: nowrap !important; color: var(--nova-text) !important; background-color: var(--nova-hover) !important; padding: 2px 10px !important; margin: 0 !important; border-radius: var(--nova-radius-pill) !important; font-size: 12px !important; font-weight: 650 !important; text-decoration: none !important; }

    html.nova-site-bing.nova-serp body #b_results a,
    html.nova-site-bing.nova-serp body #b_context a { color: var(--nova-accent) !important; }
    html.nova-site-bing.nova-serp body #b_results a:visited { color: var(--nova-visited) !important; }
    html.nova-site-bing.nova-serp body #b_results .b_caption p a,
    html.nova-site-bing.nova-serp body #b_results .b_rich p a,
    html.nova-site-bing.nova-serp body #b_results .b_snippet a,
    html.nova-site-bing.nova-serp body #b_results .rwrl a,
    html.nova-site-bing.nova-serp body #b_results .b_paractl a,
    html.nova-site-bing.nova-serp body #b_results .b_lineclamp2 a,
    html.nova-site-bing.nova-serp body #b_results .b_lineclamp3 a { color: var(--nova-muted) !important; }
    html.nova-site-bing.nova-serp body #b_results .b_caption p a:hover,
    html.nova-site-bing.nova-serp body #b_results .b_rich p a:hover { color: var(--nova-accent) !important; }

    html.nova-site-bing.nova-serp body #b_results li.b_algo h2,
    html.nova-site-bing.nova-serp body #b_results li.b_ad h2 { margin: 6px 0 10px 0 !important; padding: 0 !important; font-family: var(--nova-font) !important; font-size: 19px !important; line-height: 1.45 !important; font-weight: 600 !important; }
    html.nova-site-bing.nova-serp body #b_results > li.nova-hero-card h2,
    html.nova-site-bing.nova-serp body #b_results > li.b_top h2 { font-size: 22px !important; }
    html.nova-site-bing.nova-serp body #b_results li.b_algo h2 a { font-family: inherit !important; font-size: inherit !important; line-height: inherit !important; font-weight: 600 !important; color: var(--nova-accent) !important; text-decoration: none !important; border-bottom: none !important; }
    html.nova-site-bing.nova-serp body #b_results li.b_algo h2 a:hover { text-decoration: underline !important; text-underline-offset: 4px !important; text-decoration-thickness: 2px !important; }
    html.nova-site-bing.nova-serp body #b_results strong,
    html.nova-site-bing.nova-serp body #b_context strong { font-family: inherit !important; font-size: inherit !important; line-height: inherit !important; color: var(--nova-text) !important; background-color: var(--nova-hover) !important; font-weight: 700 !important; padding: 0.02em 0.22em !important; border-radius: var(--nova-radius-control) !important; box-decoration-break: clone !important; -webkit-box-decoration-break: clone !important; }
    html.nova-site-bing.nova-serp body #b_results .b_caption strong,
    html.nova-site-bing.nova-serp body #b_results p strong { color: var(--nova-text) !important; background-color: var(--nova-hover) !important; font-weight: 650 !important; padding: 0.01em 0.16em !important; border-radius: var(--nova-radius-control) !important; }
    html.nova-site-bing.nova-serp body #b_results .b_algo .b_caption p { color: var(--nova-muted) !important; font-size: 14px !important; line-height: 1.62 !important; word-break: break-word !important; }

    html.nova-site-bing.nova-serp body #b_results .acfImgAns,
    html.nova-site-bing.nova-serp body #b_results .b_imgans,
    html.nova-site-bing.nova-serp body #b_results .mc_vtvc { background-color: var(--nova-card) !important; border-radius: var(--nova-radius-control) !important; border: none !important; width: 100% !important; max-width: 100% !important; }
    html.nova-site-bing.nova-serp body #b_results .nova-img-ans .iacfm,
    html.nova-site-bing.nova-serp body #b_results .nova-img-ans .iacf_crsl,
    html.nova-site-bing.nova-serp body #b_results .nova-img-ans .iacf_plan { width: 100% !important; max-width: 100% !important; padding-left: 0 !important; padding-right: 0 !important; }
    html.nova-site-bing.nova-serp body #b_results .nova-img-grid { display: grid !important; grid-template-columns: repeat(var(--nova-img-cols, 5), minmax(0, 1fr)) !important; gap: 14px !important; width: 100% !important; }
    html.nova-site-bing.nova-serp body #b_results .nova-img-grid > * { width: 100% !important; max-width: 100% !important; min-width: 0 !important; margin: 0 !important; }
    html.nova-site-bing.nova-serp body #b_results .nova-img-grid .iacfimgc,
    html.nova-site-bing.nova-serp body #b_results .nova-img-grid .cico { width: 100% !important; border-radius: var(--nova-radius-control) !important; overflow: hidden !important; }
    html.nova-site-bing.nova-serp body #b_results .nova-img-grid img { width: 100% !important; height: 152px !important; object-fit: cover !important; border-radius: var(--nova-radius-control) !important; display: block !important; }
    html.nova-site-bing.nova-serp body #b_results .iaheader a,
    html.nova-site-bing.nova-serp body #b_results .iacf_head,
    html.nova-site-bing.nova-serp body #b_results .nova-img-ans h2,
    html.nova-site-bing.nova-serp body #b_results .b_vidAns h2 a { color: var(--nova-accent) !important; font-family: var(--nova-font) !important; font-weight: 700 !important; }
    html.nova-site-bing.nova-serp body #b_results #iasabtlnk,
    html.nova-site-bing.nova-serp body #b_results .nova-img-ans .b_moreLink { display: flex !important; justify-content: center !important; width: 100% !important; margin: 14px 0 0 0 !important; background: transparent !important; }
    html.nova-site-bing.nova-serp body #b_results .iasabt,
    html.nova-site-bing.nova-serp body #b_results .vasabt,
    html.nova-site-bing.nova-serp body #b_results .acfImgAns a[href*="/images/search"]:not(.iacf_head):not(.iacf_imglnk):not(.rel_ent),
    html.nova-site-bing.nova-serp body #b_results [class*="seemore"],
    html.nova-site-bing.nova-serp body #b_results [class*="SeeMore"] { position: relative !important; overflow: hidden !important; display: inline-flex !important; align-items: center !important; justify-content: center !important; width: auto !important; min-width: 220px !important; height: 42px !important; padding: 0 28px !important; background: var(--nova-hover) !important; color: var(--nova-text) !important; border: none !important; border-radius: var(--nova-radius-pill) !important; font-weight: 650 !important; transition: transform var(--nova-duration-fast) var(--nova-easing), background-color 180ms ease, border-radius 220ms ease !important; }
    html.nova-site-bing.nova-serp body #b_results .iasabt:hover,
    html.nova-site-bing.nova-serp body #b_results [class*="seemore"]:hover,
    html.nova-site-bing.nova-serp body #b_results [class*="SeeMore"]:hover { background: var(--nova-visited) !important; color: var(--nova-on-accent) !important;  transform: none; }
    html.nova-site-bing.nova-serp body #b_results .iasabt *,
    html.nova-site-bing.nova-serp body #b_results [class*="seemore"] * { color: inherit !important; background: transparent !important; }

    html.nova-site-bing.nova-serp #b_results .b_ans #brsv3,
    html.nova-site-bing.nova-serp #b_results .b_ans #b_mrs_DynamicMRS,
    html.nova-site-bing.nova-serp #b_results .b_ans .b_mrs,
    html.nova-site-bing.nova-serp #b_results .b_ans .b_rs { width: 100% !important; max-width: 100% !important; padding: 4px 0 !important; gap: 14px !important; }
    html.nova-site-bing.nova-serp #b_results #brsv3 .b_vList,
    html.nova-site-bing.nova-serp #b_results #b_mrs_DynamicMRS .b_vList,
    html.nova-site-bing.nova-serp #b_results .b_inline_ajax_rs ul { display: grid !important; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)) !important; gap: 10px !important; width: 100% !important; }
    html.nova-site-bing.nova-serp #b_results #brsv3 .b_vList li,
    html.nova-site-bing.nova-serp #b_results #b_mrs_DynamicMRS .b_vList li,
    html.nova-site-bing.nova-serp #b_results .b_inline_ajax_rs li { width: 100% !important; max-width: 100% !important; min-width: 0 !important; margin: 0 !important; padding: 0 !important; }
    html.nova-site-bing.nova-serp body #b_results #brsv3 .b_vList li a,
    html.nova-site-bing.nova-serp body #b_results #b_mrs_DynamicMRS .b_vList li a,
    html.nova-site-bing.nova-serp body #b_results .b_inline_ajax_rs li a { position: relative !important; overflow: hidden !important; background-color: var(--nova-hover) !important; color: var(--nova-text) !important; border: none !important; border-radius: var(--nova-radius-pill) !important; min-height: 46px !important; height: auto !important; padding: 8px 16px !important; font-size: 13.5px !important; line-height: 1.38 !important; font-weight: 500 !important; box-sizing: border-box !important; transition: transform var(--nova-duration-fast) var(--nova-easing), background-color 180ms ease, border-radius 220ms ease !important; }
    html.nova-site-bing.nova-serp body #b_results #brsv3 .b_vList li a:hover,
    html.nova-site-bing.nova-serp body #b_results #b_mrs_DynamicMRS .b_vList li a:hover,
    html.nova-site-bing.nova-serp body #b_results .b_inline_ajax_rs li a:hover { background-color: var(--nova-hover) !important; color: var(--nova-text) !important;  transform: none; text-decoration: none !important; }
    html.nova-site-bing.nova-serp body #b_results #brsv3 .b_vList a strong,
    html.nova-site-bing.nova-serp body #b_results #b_mrs_DynamicMRS .b_vList a strong,
    html.nova-site-bing.nova-serp body #b_results .b_inline_ajax_rs strong { background: transparent !important; color: var(--nova-visited) !important; padding: 0 !important; }
    html.nova-site-bing.nova-serp body #b_footer { background-color: var(--nova-canvas) !important; border-top: none !important; }
    html.nova-site-bing.nova-serp body #b_footer a { color: var(--nova-muted) !important; }
    `;

    // ---------- 百度专属样式 ----------
    const baiduCSS = `
    html.nova-site-baidu.nova-serp {
        --cos-color-bg-page: var(--nova-canvas) !important;
        --cos-color-bg-primary: var(--nova-card) !important;
        --cos-color-bg-secondary: var(--nova-inset) !important;
        --cos-color-bg-dent: var(--nova-hover) !important;
        --cos-color-text: var(--nova-text) !important;
        --cos-color-text-minor: var(--nova-muted) !important;
        --cos-color-text-link: var(--nova-accent) !important;
        --cos-color-text-primary: var(--nova-text) !important;
        --cos-color-border-minor: var(--nova-border) !important;
    }

    html.nova-site-baidu.nova-serp .sp-separator,
    html.nova-site-baidu.nova-serp #ac-pager-loader,
    html.nova-site-baidu.nova-serp #foot { display: none !important; }

    html.nova-site-baidu.nova-serp #wrapper,
    html.nova-site-baidu.nova-serp #wrapper_wrapper,
    html.nova-site-baidu.nova-serp #container { background: transparent !important; background-color: transparent !important; }

    
    html.nova-site-baidu.nova-serp #head {
        background-color: var(--nova-header) !important;
        backdrop-filter: none !important;
        border-bottom: none !important;
        box-shadow: var(--nova-shadow-card) !important;
    }

    html.nova-site-baidu.nova-serp #head .head_wrapper,
    html.nova-site-baidu.nova-serp #head .s_form {
        width: 100% !important;
        max-width: none !important;
        padding-left: 0 !important;
        padding-right: 0 !important;
        margin: 0 auto !important;
        float: none !important;
        background: transparent !important;
    }

    html.nova-site-baidu.nova-serp #head .s_form_wrapper {
        display: flex !important;
        align-items: center !important;
        justify-content: center !important;
        gap: 14px !important;
        width: min(680px, calc(100vw - 560px)) !important;
        min-width: 440px !important;
        margin: 0 auto !important;
        padding: 0 !important;
        float: none !important;
    }

    html.nova-site-baidu.nova-serp #head #result_logo {
        position: static !important;
        float: none !important;
        margin: 0 !important;
        padding: 0 !important;
        flex: 0 0 auto !important;
        display: inline-flex !important;
        align-items: center !important;
        height: 44px !important;
    }
    html.nova-site-baidu.nova-serp #head #result_logo img {
        margin: 0 !important;
    }

    html.nova-site-baidu.nova-serp #head #u {
        position: absolute !important;
        right: 22px !important;
        top: 50% !important;
        transform: translateY(-50%) !important;
        display: flex !important;
        align-items: center !important;
        gap: 10px !important;
        margin: 0 !important;
        padding: 0 !important;
        height: auto !important;
        z-index: 30 !important;
    }

    html.nova-site-baidu.nova-serp #head .nova-bd-searchbox,
    html.nova-site-baidu.nova-serp #head .s_ipt_wr:not(.nova-bd-searchbox *) {
        background-color: var(--nova-search) !important;
        background-image: none !important;
        border: 1.5px solid var(--nova-border) !important;
        border-radius: var(--nova-radius-panel) !important;
        box-shadow: var(--nova-shadow-card) !important;
        transition: transform var(--nova-duration-fast) var(--nova-easing), background-color 180ms ease, border-color 180ms ease, box-shadow 220ms ease !important;
    }

    html.nova-site-baidu.nova-serp #head .nova-bd-searchbox:focus-within,
    html.nova-site-baidu.nova-serp #head .s_ipt_wr:focus-within {
        background-color: var(--nova-search-focus) !important;
        border-color: var(--nova-visited) !important;
        box-shadow: var(--nova-shadow-floating) !important;
        transform: none;
    }

    html.nova-site-baidu.nova-serp #head .nova-bd-searchbox .s_ipt_wr,
    html.nova-site-baidu.nova-serp #head .nova-bd-searchbox .s_btn_wr {
        background: transparent !important;
        border: none !important;
        box-shadow: none !important;
    }

    html.nova-site-baidu.nova-serp #head #kw,
    html.nova-site-baidu.nova-serp #head textarea,
    html.nova-site-baidu.nova-serp #head input[type="text"] {
        background: transparent !important;
        color: var(--nova-text) !important;
        font-family: var(--nova-font) !important;
    }

    html.nova-site-baidu.nova-serp body #head .nova-bd-submit,
    html.nova-site-baidu.nova-serp body #head #su,
    html.nova-site-baidu.nova-serp body #head #chat-submit-button {
        border-radius: var(--nova-radius-pill) !important;
        background: var(--nova-accent) !important;
        background-color: var(--nova-accent) !important;
        background-image: none !important;
        color: var(--nova-on-accent) !important;
        border: none !important;
        font-weight: 600 !important;
        box-shadow: none !important;
        transition: transform var(--nova-duration-fast) var(--nova-easing), border-radius 200ms ease !important;
    }

    html.nova-site-baidu.nova-serp body #head .nova-bd-submit:hover,
    html.nova-site-baidu.nova-serp body #head #su:hover {
        
        transform: none;
    }

    html.nova-site-baidu.nova-serp .bdsug {
        background-color: var(--nova-card) !important;
        border: 1px solid var(--nova-border) !important;
        border-radius: var(--nova-radius-control) !important;
        box-shadow: var(--nova-shadow-menu) !important;
        overflow: hidden !important;
    }
    html.nova-site-baidu.nova-serp .bdsug li { color: var(--nova-text) !important; background: transparent !important; }
    html.nova-site-baidu.nova-serp .bdsug li.bdsug-s,
    html.nova-site-baidu.nova-serp .bdsug li:hover { background-color: var(--nova-hover) !important; color: var(--nova-text) !important; }

    
    html.nova-site-baidu.nova-serp #s_tab {
        background-color: var(--nova-canvas) !important;
        padding: calc(var(--nova-bd-head-h, 70px) + 8px) 20px 8px !important;
        margin: 0 !important;
        height: auto !important;
        border: none !important;
        display: flex !important;
        flex-wrap: wrap !important;
        align-items: center !important;
        justify-content: center !important;
        gap: 6px !important;
    }
    html.nova-site-baidu.nova-serp #s_tab .s_tab_inner {
        display: inline-flex !important;
        flex-wrap: wrap !important;
        align-items: center !important;
        justify-content: center !important;
        gap: 6px !important;
        padding: 0 !important;
        margin: 0 !important;
        width: auto !important;
    }
    html.nova-site-baidu.nova-serp #s_tab a,
    html.nova-site-baidu.nova-serp #s_tab b,
    html.nova-site-baidu.nova-serp #s_tab .s_tab_more,
    html.nova-site-baidu.nova-serp #s_tab .search_tool {
        position: relative !important;
        overflow: hidden !important;
        display: inline-flex !important;
        align-items: center !important;
        height: 36px !important;
        padding: 0 15px !important;
        margin: 0 !important;
        border: none !important;
        border-radius: var(--nova-radius-pill) !important;
        font-size: 13.5px !important;
        font-weight: 600 !important;
        color: var(--nova-muted) !important;
        text-decoration: none !important;
        transition: transform var(--nova-duration-fast) var(--nova-easing), background-color 180ms ease, border-radius 220ms ease !important;
    }
    html.nova-site-baidu.nova-serp #s_tab a:hover { background-color: var(--nova-hover) !important;  transform: none; }
    html.nova-site-baidu.nova-serp #s_tab b,
    html.nova-site-baidu.nova-serp #s_tab .cur-tab {
        background-color: var(--nova-hover) !important;
        color: var(--nova-text) !important;
        font-weight: 700 !important;
        border-bottom: none !important;
    }
    html.nova-site-baidu.nova-serp #s_tab b::after,
    html.nova-site-baidu.nova-serp #s_tab a::after { display: none !important; }

    
    html.nova-site-baidu.nova-serp.nova-ac body:not(.showRight) #container {
        width: 100% !important;
        max-width: 1380px !important;
        margin: 0 auto !important;
        padding: 10px clamp(18px, 3vw, 40px) 64px !important;
        box-sizing: border-box !important;
    }
    html.nova-site-baidu.nova-serp.nova-ac-two body:not(.showRight) #content_left {
        display: grid !important;
        grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
        grid-auto-flow: dense !important;
        gap: 16px !important;
        width: 100% !important;
        max-width: 100% !important;
        margin: 0 !important;
        padding: 0 !important;
        float: none !important;
    }
    html.nova-site-baidu.nova-serp.nova-ac-two #content_left > .nova-bd-card,
    html.nova-site-baidu.nova-serp.nova-ac-two #content_left > #rs,
    html.nova-site-baidu.nova-serp.nova-ac-two #content_left > #rs_new {
        width: 100% !important;
        max-width: 100% !important;
        min-width: 0 !important;
        margin: 0 !important;
        float: none !important;
    }
    html.nova-site-baidu.nova-serp #content_left > .nova-fullspan,
    html.nova-site-baidu.nova-serp #content_left > #rs,
    html.nova-site-baidu.nova-serp #content_left > #rs_new {
        grid-column: 1 / -1 !important;
        width: 100% !important;
    }

    html.nova-site-baidu.nova-serp #content_left .nova-bd-card,
    html.nova-site-baidu.nova-serp #rs,
    html.nova-site-baidu.nova-serp #rs_new {
        background-color: var(--nova-card) !important;
        border: none !important;
        border-radius: var(--nova-radius-card) !important;
        padding: 22px 26px !important;
        box-shadow: var(--nova-shadow-card) !important;
        box-sizing: border-box !important;
        overflow-x: clip !important;
        transition: transform var(--nova-duration-fast) var(--nova-easing), box-shadow 220ms ease, border-radius 200ms ease !important;
    }
    html.nova-site-baidu.nova-serp #content_left .nova-bd-card.nova-hero-card { background-color: var(--nova-hero) !important; padding: 26px 30px !important; }
    html.nova-site-baidu.nova-serp #content_left .nova-bd-card:hover { transform: none; box-shadow: var(--nova-shadow-hover) !important; }
    html.nova-site-baidu.nova-serp #content_left .nova-bd-card:active { transform: none;  }

    
    html.nova-site-baidu.nova-serp #content_left .nova-bd-card .c-container,
    html.nova-site-baidu.nova-serp #content_left .nova-bd-card .c-border,
    html.nova-site-baidu.nova-serp #content_left .nova-bd-card .cos-card,
    html.nova-site-baidu.nova-serp #content_left .nova-bd-card .c-group-wrapper,
    html.nova-site-baidu.nova-serp #content_left .nova-bd-card [class*="card-wrapper"] {
        background: transparent !important;
        background-color: transparent !important;
        border: none !important;
        box-shadow: none !important;
        padding: 0 !important;
        margin-top: 0 !important;
        margin-left: 0 !important;
        margin-right: 0 !important;
        width: 100% !important;
        max-width: 100% !important;
    }

    
    html.nova-site-baidu.nova-serp #content_left .nova-bd-card a {
        color: var(--nova-accent) !important;
    }
    html.nova-site-baidu.nova-serp #content_left .nova-bd-card a:visited {
        color: var(--nova-visited) !important;
    }

    
    html.nova-site-baidu.nova-serp #content_left .nova-bd-card h3,
    html.nova-site-baidu.nova-serp #content_left .nova-bd-card h3.t,
    html.nova-site-baidu.nova-serp #content_left .nova-bd-card h3.c-title {
        position: static !important;
        top: auto !important;
        bottom: auto !important;
        float: none !important;
        height: auto !important;
        max-height: none !important;
        margin: 0 0 8px 0 !important;
        padding: 0 !important;
        color: var(--nova-accent) !important;
        font-family: var(--nova-font) !important;
        font-size: 19px !important;
        line-height: 1.45 !important;
        font-weight: 600 !important;
    }

    
    html.nova-site-baidu.nova-serp #content_left .nova-bd-card h3 a,
    html.nova-site-baidu.nova-serp #content_left .nova-bd-card h3 a *,
    html.nova-site-baidu.nova-serp #content_left .nova-bd-card .c-title a,
    html.nova-site-baidu.nova-serp #content_left .nova-bd-card .c-title a *,
    html.nova-site-baidu.nova-serp #content_left .nova-bd-card .t a,
    html.nova-site-baidu.nova-serp #content_left .nova-bd-card .t a * {
        color: var(--nova-accent) !important;
        text-decoration: none !important;
        border-bottom: none !important;
    }
    html.nova-site-baidu.nova-serp #content_left .nova-bd-card h3 a::after,
    html.nova-site-baidu.nova-serp #content_left .nova-bd-card .c-title a::after {
        display: none !important;
        content: none !important;
    }
    html.nova-site-baidu.nova-serp #content_left .nova-bd-card h3 a:visited,
    html.nova-site-baidu.nova-serp #content_left .nova-bd-card h3 a:visited * {
        color: var(--nova-visited) !important;
    }
    html.nova-site-baidu.nova-serp #content_left .nova-bd-card h3 a:hover,
    html.nova-site-baidu.nova-serp #content_left .nova-bd-card .c-title a:hover {
        text-decoration: underline !important;
        text-underline-offset: 4px !important;
    }

    
    html.nova-site-baidu.nova-serp #content_left .nova-bd-card h3 em,
    html.nova-site-baidu.nova-serp #content_left .nova-bd-card h3 a em,
    html.nova-site-baidu.nova-serp #content_left .nova-bd-card .c-title em,
    html.nova-site-baidu.nova-serp #content_left .nova-bd-card .c-title a em {
        font-style: normal !important;
        font-size: inherit !important;
        line-height: inherit !important;
        color: var(--nova-text) !important;
        background-color: var(--nova-hover) !important;
        font-weight: 700 !important;
        padding: 0.02em 0.22em !important;
        border-radius: var(--nova-radius-control) !important;
        text-decoration: none !important;
    }

    html.nova-site-baidu.nova-serp #content_left em {
        font-style: normal !important;
        font-size: inherit !important;
        color: var(--nova-text) !important;
        background-color: var(--nova-hover) !important;
        font-weight: 650 !important;
        padding: 0.01em 0.16em !important;
        border-radius: var(--nova-radius-control) !important;
    }

    html.nova-site-baidu.nova-serp #content_left .c-abstract,
    html.nova-site-baidu.nova-serp #content_left p {
        color: var(--nova-muted) !important;
        line-height: 1.62 !important;
    }

    
    html.nova-site-baidu.nova-serp #rs a,
    html.nova-site-baidu.nova-serp #rs_new a,
    html.nova-site-baidu.nova-serp [class*="rs-link"] {
        display: inline-flex !important;
        align-items: center !important;
        padding: 8px 16px !important;
        border-radius: var(--nova-radius-pill) !important;
        background-color: var(--nova-hover) !important;
        color: var(--nova-text) !important;
        text-decoration: none !important;
        transition: transform var(--nova-duration-fast) var(--nova-easing), background-color 180ms ease, border-radius 200ms ease !important;
    }
    html.nova-site-baidu.nova-serp #rs a:hover,
    html.nova-site-baidu.nova-serp #rs_new a:hover,
    html.nova-site-baidu.nova-serp [class*="rs-link"]:hover {
        background-color: var(--nova-hover) !important;
        color: var(--nova-text) !important;
        
        transform: none;
    }

    @media (max-width: 1180px) {
        html.nova-site-baidu.nova-serp #head .s_form_wrapper {
            justify-content: flex-start !important;
            margin: 0 0 0 20px !important;
            width: calc(100vw - 360px) !important;
            min-width: 300px !important;
        }
    }
    @media (max-width: 820px) {
        html.nova-site-baidu.nova-serp.nova-ac-two body:not(.showRight) #content_left { grid-template-columns: 1fr !important; }
    }
    `;

    // ---------- Google 专属样式（v9.2：彻底修齐 AI 概览卡片+纯白带 & 居中顶栏/导航） ----------
    const googleCSS = `
    html.nova-site-google.nova-serp #main,
    html.nova-site-google.nova-serp #cnt,
    html.nova-site-google.nova-serp #rcnt,
    html.nova-site-google.nova-serp #appbar,
    html.nova-site-google.nova-serp #top_nav,
    html.nova-site-google.nova-serp #hdtb,
    html.nova-site-google.nova-serp #fbar,
    html.nova-site-google.nova-serp footer {
        background: transparent !important;
        background-color: transparent !important;
        border: none !important;
        box-shadow: none !important;
    }

    html.nova-site-google.nova-serp .wZQcA,
    html.nova-site-google.nova-serp .zLSRge,
    html.nova-site-google.nova-serp .BO2cCe { display: none !important; border: none !important; }

    
    html.nova-site-google.nova-serp #searchform.CvDJxb {
        display: block !important;
        width: 100% !important;
        max-width: none !important;
        padding: 12px 28px 8px !important;
        box-sizing: border-box !important;
        background-color: var(--nova-canvas) !important;
        z-index: 200 !important;
    }

    html.nova-site-google.nova-serp .CTOaxb #searchform.CvDJxb,
    html.nova-site-google.nova-serp #searchform.minidiv,
    html.nova-site-google.nova-serp .sfbg {
        background-color: var(--nova-header) !important;
        backdrop-filter: none !important;
        box-shadow: var(--nova-shadow-floating) !important;
        z-index: 200 !important;
    }

html.nova-site-google.nova-serp form[role="search"] .RNNXgb,
    html.nova-site-google.nova-serp .A8SBwf .RNNXgb {
        background-color: var(--nova-search) !important;
        border: 1.5px solid transparent !important;
        border-radius: var(--nova-radius-panel) !important;
        box-shadow: var(--nova-shadow-card) !important;
        min-height: 50px !important;
        margin: 0 !important;
        transition: transform var(--nova-duration-fast) var(--nova-easing), background-color 180ms ease, border-color 180ms ease, box-shadow 220ms ease !important;
    }
    html.nova-site-google.nova-serp #searchform.minidiv .RNNXgb { min-height: 44px !important; border-radius: var(--nova-radius-panel) !important; }
    html.nova-site-google.nova-serp form[role="search"] .RNNXgb:hover { background-color: var(--nova-search-focus) !important; box-shadow: var(--nova-shadow-hover) !important; }
    html.nova-site-google.nova-serp form[role="search"] .RNNXgb:focus-within { background-color: var(--nova-search-focus) !important; border-color: var(--nova-visited) !important; box-shadow: var(--nova-shadow-floating) !important; transform: none; }
    html.nova-site-google.nova-serp textarea[name="q"],
    html.nova-site-google.nova-serp input[name="q"] { color: var(--nova-text) !important; font-family: var(--nova-font) !important; }

    
    html.nova-site-google.nova-serp .UUbT9 {
        background-color: var(--nova-card) !important; border: 1px solid var(--nova-border) !important;
        border-radius: var(--nova-radius-panel) !important; box-shadow: var(--nova-shadow-menu) !important;
        margin-top: 8px !important; overflow: hidden !important;
        animation: novaMenuIn var(--nova-duration-fast) var(--nova-easing) both !important;
    }
    html.nova-site-google.nova-serp .aajZCb { background: transparent !important; border: none !important; box-shadow: none !important; }
    html.nova-site-google.nova-serp .sbct { border-radius: var(--nova-radius-control) !important; margin: 2px 10px !important; color: var(--nova-text) !important; }
    html.nova-site-google.nova-serp .sbct.sbhl,
    html.nova-site-google.nova-serp .sbct:hover { background-color: var(--nova-hover) !important; color: var(--nova-text) !important; }

    
    html.nova-site-google.nova-serp .Fgyi2e.rZj61,
    html.nova-site-google.nova-serp [data-st-cnt="fb"] {
        margin: 6px 0 6px !important;
        position: relative !important;
        z-index: 20 !important;
    }

    html.nova-site-google.nova-serp [data-st-cnt="fb"] .YNk70c {
        display: flex !important;
        justify-content: center !important;
        width: 100% !important;
    }

    html.nova-site-google.nova-serp [data-st-cnt="fb"] .GG4mbd {
        max-width: none !important;
        width: auto !important;
        margin: 0 auto !important;
        padding: 4px 16px !important;
    }

    html.nova-site-google.nova-serp [data-st-cnt="fb"] .rQTE8b {
        justify-content: center !important;
        width: auto !important;
        gap: 6px !important;
    }

    html.nova-site-google.nova-serp [data-st-cnt="fb"] .beZ0tf { gap: 6px !important; align-items: center !important; margin: 0 !important; }
    html.nova-site-google.nova-serp [data-st-cnt="fb"] .mXwfNd {
        position: relative !important; overflow: hidden !important; min-height: 36px !important; height: 36px !important;
        padding: 0 16px !important; align-items: center !important; border-radius: var(--nova-radius-pill) !important;
        transition: transform var(--nova-duration-fast) var(--nova-easing), background-color 180ms ease, border-radius 220ms ease !important;
    }
    html.nova-site-google.nova-serp [data-st-cnt="fb"] .mXwfNd:hover { background-color: var(--nova-hover) !important;  transform: none; }
    html.nova-site-google.nova-serp [data-st-cnt="fb"] .mXwfNd[selected],
    html.nova-site-google.nova-serp [data-st-cnt="fb"] .mXwfNd[aria-current="page"] { background-color: var(--nova-hover) !important; }
    html.nova-site-google.nova-serp [data-st-cnt="fb"] .R1QWuf,
    html.nova-site-google.nova-serp [data-st-cnt="fb"] .mVH5Fc { border-bottom: none !important; padding-bottom: 0 !important; color: var(--nova-muted) !important; font-weight: 600 !important; }
    html.nova-site-google.nova-serp [data-st-cnt="fb"] .mXwfNd[selected] .R1QWuf,
    html.nova-site-google.nova-serp [data-st-cnt="fb"] .mXwfNd[aria-current="page"] .R1QWuf { color: var(--nova-text) !important; font-weight: 700 !important; }

    
    html.nova-site-google.nova-serp .nova-g-unwrap { display: contents !important; }
    html.nova-site-google.nova-serp .nova-g-empty { display: none !important; }

    html.nova-site-google.nova-serp.nova-ac body:not(.showRight) .CuvrIe {
        display: block !important;
        width: 100% !important;
        max-width: 1380px !important;
        margin: 0 auto !important;
        padding: 8px clamp(18px, 3vw, 40px) 0 !important;
        box-sizing: border-box !important;
    }

    html.nova-site-google.nova-serp.nova-ac body:not(.showRight) .CuvrIe .SLPe5b,
    html.nova-site-google.nova-serp.nova-ac body:not(.showRight) #atvcap {
        display: block !important;
        width: 100% !important;
        max-width: 100% !important;
        margin: 0 !important;
        padding: 0 !important;
    }

    html.nova-site-google.nova-serp.nova-ac body:not(.showRight) #rcnt {
        display: block !important;
        width: 100% !important;
        max-width: 1380px !important;
        margin: 0 auto !important;
        padding: 12px clamp(18px, 3vw, 40px) 48px !important;
        box-sizing: border-box !important;
    }

    html.nova-site-google.nova-serp.nova-ac body:not(.showRight) #rcnt #center_col,
    html.nova-site-google.nova-serp.nova-ac body:not(.showRight) #rcnt #center_col.ufC5Cb {
        display: block !important; width: 100% !important; max-width: 100% !important;
        margin: 0 auto !important; padding: 0 !important; box-sizing: border-box !important;
    }

    html.nova-site-google.nova-serp.nova-ac-two body:not(.showRight) #center_col .nova-g-grid {
        display: grid !important; grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
        grid-auto-flow: dense !important; align-items: stretch !important;
        gap: 16px !important; width: 100% !important; max-width: 100% !important;
        margin: 0 0 16px 0 !important; padding: 0 !important; box-sizing: border-box !important;
    }

    html.nova-site-google.nova-serp .nova-g-grid .nova-g-card { width: 100% !important; max-width: 100% !important; min-width: 0 !important; margin: 0 !important; }
    html.nova-site-google.nova-serp:not(.nova-ac-two) .nova-g-grid .nova-g-card { margin: 0 0 16px 0 !important; }
    html.nova-site-google.nova-serp .nova-g-grid .nova-fullspan { grid-column: 1 / -1 !important; width: 100% !important; }

    
    html.nova-site-google.nova-serp .nova-g-card,
    html.nova-site-google.nova-serp #botstuff #bres .oIk2Cb,
    html.nova-site-google.nova-serp #rhs .kp-wholepage {
        background-color: var(--nova-card) !important;
        border: none !important;
        border-radius: var(--nova-radius-card) !important;
        padding: 22px 26px !important;
        box-shadow: var(--nova-shadow-card) !important;
        box-sizing: border-box !important;
        overflow-x: clip !important;
        transition: transform var(--nova-duration-fast) var(--nova-easing), box-shadow 220ms ease, border-radius 200ms ease !important;
    }

    html.nova-site-google.nova-serp .nova-g-card.nova-g-ai,
    html.nova-site-google.nova-serp #main .nova-g-ai-standalone {
        background-color: var(--nova-hero) !important;
        border: none !important;
        border-radius: var(--nova-radius-card) !important;
        padding: 26px 30px !important;
        margin: 0 0 18px 0 !important;
        width: 100% !important;
        max-width: 100% !important;
        box-shadow: var(--nova-shadow-card) !important;
        box-sizing: border-box !important;
        overflow: hidden !important;
        position: relative !important;
    }

    
    
    html.nova-site-google.nova-serp .YzCcne {
        --xhUGwc: var(--nova-hero) !important;
        --V9ysqf: var(--nova-hero) !important;
        --m3c1: var(--nova-accent) !important;
        --m3c2: transparent !important;
        --m3c3: var(--nova-hero) !important;
        --m3c5: var(--nova-inset) !important;
        --m3c6: var(--nova-hover) !important;
        --m3c7: var(--nova-hover) !important;
        --m3c9: var(--nova-text) !important;
        --m3c10: var(--nova-muted) !important;
        --m3c11: var(--nova-text) !important;
        --m3c12: var(--nova-accent) !important;
        --m3c13: transparent !important;
        --m3c15: var(--nova-accent) !important;
        --m3c16: var(--nova-muted) !important;
        --m3c17: transparent !important;
        --m3c19: var(--nova-hover) !important;
        --m3c20: var(--nova-hover) !important;
        --m3c21: transparent !important;
        --m3c22: var(--nova-hover) !important;
        --m3c23: var(--nova-visited) !important;
        --Yi4Nb: transparent !important;
        margin: 0 !important;
        padding: 0 !important;
        background: transparent !important;
    }

    html.nova-site-google.nova-serp .YzCcne {
        margin: 0 !important;
        padding: 0 !important;
        background: transparent !important;
    }

    html.nova-site-google.nova-serp .YzCcne .NN8h5c { left: 0 !important; width: 100% !important; background: transparent !important; }
    html.nova-site-google.nova-serp .YzCcne .X6JNf,
    html.nova-site-google.nova-serp .YzCcne .X6JNf.VtNldd,
    html.nova-site-google.nova-serp .YzCcne .hdzaWe,
    html.nova-site-google.nova-serp .YzCcne .s7d4ef { background: transparent !important; background-color: transparent !important; max-width: 100% !important; }
    html.nova-site-google.nova-serp .YzCcne .KMCbD,
    html.nova-site-google.nova-serp .YzCcne .omFXYd { border-bottom: none !important; }
    html.nova-site-google.nova-serp .YzCcne .lKiHcd::after { background: linear-gradient(to bottom, transparent, var(--nova-hero)) !important; }

    
    html.nova-site-google.nova-serp .YzCcne [role="button"][aria-expanded],
    html.nova-site-google.nova-serp .YzCcne .btku5b .niO4u {
        background-color: var(--nova-hover) !important;
        color: var(--nova-text) !important;
        border: none !important;
        box-shadow: none !important;
        border-radius: var(--nova-radius-pill) !important;
    }
    html.nova-site-google.nova-serp .YzCcne [role="button"][aria-expanded] *,
    html.nova-site-google.nova-serp .YzCcne .btku5b .niO4u * {
        border: none !important;
    }

    html.nova-site-google.nova-serp .nova-g-card:hover { transform: none; box-shadow: var(--nova-shadow-hover) !important; }
    html.nova-site-google.nova-serp .nova-g-card:active { transform: none;  }

    html.nova-site-google.nova-serp .nova-g-card .vt6azd,
    html.nova-site-google.nova-serp .nova-g-card .tF2Cxc,
    html.nova-site-google.nova-serp .nova-g-card .asEBEc,
    html.nova-site-google.nova-serp .nova-g-card .vtSz8d,
    html.nova-site-google.nova-serp .nova-g-card .A6K0A {
        background: transparent !important; box-shadow: none !important; border: none !important;
        margin: 0 !important; padding: 0 !important; width: 100% !important; max-width: 100% !important;
    }

    html.nova-site-google.nova-serp #center_col h3 { color: var(--nova-accent) !important; font-family: var(--nova-font) !important; font-size: 19px !important; line-height: 1.42 !important; font-weight: 600 !important; }
    html.nova-site-google.nova-serp #center_col a:visited h3 { color: var(--nova-visited) !important; }
    html.nova-site-google.nova-serp #center_col em { font-style: normal !important; font-size: inherit !important; color: var(--nova-text) !important; background-color: var(--nova-hover) !important; font-weight: 700 !important; padding: 0.01em 0.2em !important; border-radius: var(--nova-radius-control) !important; }

   
    html.nova-site-google.nova-serp #botstuff #bres .EIaa9b {
        display: grid !important;
        grid-template-columns: repeat(auto-fit, minmax(235px, 1fr)) !important;
        gap: 10px !important;
        width: 100% !important;
    }
    html.nova-site-google.nova-serp #botstuff #bres .AJLUJb {
        display: contents !important;
    }
    html.nova-site-google.nova-serp #botstuff #bres .b2Rnsc {
        background-color: var(--nova-hover) !important;
        border-radius: var(--nova-radius-pill) !important;
        border: none !important;
        margin: 0 !important;
        padding: 0 16px !important;
        min-height: 46px !important;
        height: auto !important;
        justify-content: flex-start !important;
        transition: transform var(--nova-duration-fast) var(--nova-easing), background-color 180ms ease, border-radius 220ms ease !important;
    }
    html.nova-site-google.nova-serp #botstuff #bres .b2Rnsc:hover {
        background-color: var(--nova-hover) !important;
        
        transform: none;
        text-decoration: none !important;
    }
    html.nova-site-google.nova-serp #botstuff #bres .b2Rnsc a,
    html.nova-site-google.nova-serp #botstuff #bres .b2Rnsc a:hover {
        text-decoration: none !important;
        width: 100% !important;
    }
    html.nova-site-google.nova-serp #botstuff #bres .b2Rnsc .B2VR9 {
        width: 100% !important;
        justify-content: space-between !important;
        gap: 10px !important;
        padding: 10px 0 !important;
    }
    html.nova-site-google.nova-serp #botstuff #bres .b2Rnsc .oatEtb {
        padding-right: 0 !important;
        justify-content: flex-start !important;
    }
    html.nova-site-google.nova-serp #botstuff #bres .dg6jd {
        color: var(--nova-text) !important;
        text-align: left !important;
        font-size: 14px !important;
        font-weight: 500 !important;
    }
    html.nova-site-google.nova-serp #botstuff #bres .b2Rnsc:hover .dg6jd,
    html.nova-site-google.nova-serp #botstuff #bres .b2Rnsc:hover .yiwlZe {
        color: var(--nova-text) !important;
    }

   
    html.nova-site-google.nova-serp #center_col .sp-separator,
    html.nova-site-google.nova-serp #center_col .sp-separator.AC,
    html.nova-site-google.nova-serp #ac-pager-loader {
        display: none !important;
    }

    
    html.nova-site-google.nova-serp #center_col .yuRUbf a > br {
        display: none !important;
    }
    html.nova-site-google.nova-serp #center_col .yuRUbf .ESMNde {
        display: block !important;
    }
    html.nova-site-google.nova-serp #center_col .yuRUbf .DKV0Md {
        padding-top: 6px !important;
        margin-top: 0 !important;
        margin-bottom: 2px !important;
    }
    
    html.nova-site-google.nova-serp #botstuff div[role="navigation"] table {
        border-collapse: separate !important;
        border-spacing: 3px 0 !important;
        background-color: var(--nova-card) !important;
        border-radius: var(--nova-radius-pill) !important;
        padding: 12px 30px 14px !important;
        box-shadow: var(--nova-shadow-floating) !important;
        width: auto !important;
        margin: 24px auto !important;
    }
    html.nova-site-google.nova-serp #botstuff div[role="navigation"] td {
        vertical-align: middle !important;
        padding: 0 2px !important;
    }
    html.nova-site-google.nova-serp #botstuff div[role="navigation"] a {
        color: var(--nova-accent) !important;
        font-weight: 600 !important;
    }
    html.nova-site-google.nova-serp #botstuff div[role="navigation"] #pnprev,
    html.nova-site-google.nova-serp #botstuff div[role="navigation"] #pnnext {
        padding: 0 8px !important;
    }

html.nova-site-google.nova-serp #searchform .NDnoQ {
        display: flex !important;
        align-items: center !important;
        justify-content: center !important;
        position: relative !important;
        width: 100% !important;
        max-width: none !important;
        margin: 0 !important;
        padding: 0 !important;
    }

    html.nova-site-google.nova-serp #searchform .tsf {
        flex: 0 1 740px !important;
        width: min(740px, calc(100vw - 440px)) !important;
        max-width: 740px !important;
        min-width: 420px !important;
        margin: 0 auto !important;
    }

    html.nova-site-google.nova-serp #searchform .A8SBwf {
        position: relative !important;
        width: 100% !important;
        max-width: 100% !important;
        margin: 0 !important;
        padding: 0 !important;
        transform: none !important;
    }

    @media (min-width: 980px) {
        html.nova-site-google.nova-serp #searchform .logo {
            position: absolute !important;
            left: -118px !important;
            top: 50% !important;
            transform: translateY(-50%) !important;
            padding: 0 !important;
            margin: 0 !important;
            visibility: visible !important;
        }
    }

    
    html.nova-site-google.nova-serp #searchform .Efnghe {
        position: absolute !important;
        right: 0 !important;
        top: 50% !important;
        transform: translateY(-50%) !important;
        display: flex !important;
        align-items: center !important;
        justify-content: flex-end !important;
        gap: 6px !important;
        padding: 0 !important;
        margin: 0 !important;
        width: auto !important;
        height: auto !important;
    }

    html.nova-site-google.nova-serp #searchform .Efnghe .apFnFf {
        margin: 0 !important;
        height: 40px !important;
        display: inline-flex !important;
        align-items: center !important;
        justify-content: center !important;
    }

    html.nova-site-google.nova-serp #searchform .uZkjhb {
        width: auto !important;
        display: flex !important;
        align-items: center !important;
    }

    html.nova-site-google.nova-serp #searchform #gb {
        position: static !important;
        top: auto !important;
        height: auto !important;
        width: auto !important;
        padding: 0 !important;
        margin: 0 !important;
        display: flex !important;
        align-items: center !important;
        gap: 6px !important;
    }

    html.nova-site-google.nova-serp #searchform #myuser,
    html.nova-site-google.nova-serp #searchform #gb .gb_z,
    html.nova-site-google.nova-serp #searchform #gb .gb_D,
    html.nova-site-google.nova-serp #searchform #gb #gbwa {
        height: 40px !important;
        padding: 0 !important;
        margin: 0 !important;
        display: inline-flex !important;
        align-items: center !important;
        justify-content: center !important;
    }

    @media (max-width: 979.98px) {
        html.nova-site-google.nova-serp #searchform .NDnoQ { justify-content: space-between !important; gap: 12px !important; }
        html.nova-site-google.nova-serp #searchform .tsf { flex: 1 1 auto !important; width: auto !important; min-width: 0 !important; margin: 0 !important; }
        html.nova-site-google.nova-serp #searchform .Efnghe { position: static !important; transform: none !important; flex: 0 0 auto !important; }
    }

    @media (max-width: 820px) {
        html.nova-site-google.nova-serp.nova-ac-two body:not(.showRight) #center_col .nova-g-grid { grid-template-columns: 1fr !important; }
    }
    `;


const bingTokenCSS = `
html:is(.nova-site-bing, .nova-site-bing-mobile).nova-serp, html:is(.nova-site-bing, .nova-site-bing-mobile).nova-serp body {
            --hws: var(--nova-accent) !important; --hps: var(--nova-accent) !important; --xlf: var(--nova-accent) !important; --kkh: var(--nova-accent) !important;
            --mny: var(--nova-accent) !important; --prm: var(--nova-accent) !important; --tdh: var(--nova-accent) !important; --lvx: var(--nova-accent) !important;
            --xfj: var(--nova-accent) !important; --tvc: var(--nova-accent) !important; --txv: var(--nova-accent) !important; --lyr: var(--nova-accent) !important;
            --kbh: var(--nova-accent) !important; --hmd: var(--nova-accent) !important; --bmc: var(--nova-accent) !important; --rys: var(--nova-accent) !important;
            --jhy: var(--nova-accent) !important; --bqd: var(--nova-accent) !important; --sdd: var(--nova-accent) !important; --llt: var(--nova-accent) !important;
            --pvr: var(--nova-accent) !important; --hkl: var(--nova-accent) !important; --scr: var(--nova-accent) !important; --gqh: var(--nova-accent) !important;
            --hlm: var(--nova-accent) !important; --tsv: var(--nova-accent) !important; --dny: var(--nova-accent) !important; --ybd: var(--nova-accent) !important;
            --qmh: var(--nova-accent) !important; --bcb: var(--nova-accent) !important; --mfd: var(--nova-accent) !important; --hjw: var(--nova-accent) !important;
            --lgj: var(--nova-accent) !important; --pqv: var(--nova-accent) !important; --rdv: var(--nova-accent) !important; --rwv: var(--nova-accent) !important;
            --dhy: var(--nova-accent) !important;
            --sjd: var(--nova-text) !important; --tjd: var(--nova-text) !important; --cjk: var(--nova-text) !important;
            --qhp: var(--nova-muted) !important; --qyc: var(--nova-muted) !important; --rnw: var(--nova-muted) !important;
            --rcg: var(--nova-card) !important; --lpw: var(--nova-card) !important; --ksd: var(--nova-card) !important;
            --xqh: var(--nova-inset) !important; --pmy: var(--nova-inset) !important; --tfl: var(--nova-inset) !important;
            --qxj: var(--nova-inset) !important; --qsj: var(--nova-inset) !important; --ycd: var(--nova-inset) !important;
            --rjy: var(--nova-inset) !important; --tqw: var(--nova-inset) !important; --gbh: var(--nova-inset) !important;
            --jvf: var(--nova-inset) !important; --cardsbk: var(--nova-inset) !important; --cardsbk2: var(--nova-inset) !important;
            --ctm: var(--nova-inset) !important; --dbj: var(--nova-hover) !important; --dpy: var(--nova-card) !important; --vdl: var(--nova-inset) !important;
            --flh: var(--nova-hover) !important; --jgm: var(--nova-hover) !important; --mbk: var(--nova-inset) !important;
            --hvx: var(--nova-hover) !important; --rsg: var(--nova-hover) !important; --rwg: var(--nova-hover) !important; --jhw: var(--nova-hover) !important;
            --pyy: var(--nova-hover) !important; --vys: var(--nova-hover) !important; --yxp: var(--nova-hover) !important; --nbn: var(--nova-hover) !important;
            --whw: var(--nova-inset) !important; --qvy: var(--nova-inset) !important; --zfy: var(--nova-hover) !important; --rcz: var(--nova-card) !important;
            --mgq: var(--nova-hover) !important; --tps: var(--nova-hover) !important; --qgj: var(--nova-hover) !important;
            --vyh: var(--nova-hover) !important; --kky: var(--nova-hover) !important; --fks: var(--nova-hover) !important;
            --trn: var(--nova-hover) !important; --vnq: var(--nova-hover) !important; --xyj: var(--nova-hover) !important;
            --wnd: var(--nova-hover) !important; --cqv: var(--nova-hover) !important; --dwm: var(--nova-hover) !important;
            --rjw: var(--nova-hover) !important; --vnk: var(--nova-hover) !important; --bwq: var(--nova-hover) !important;
            --hbw: var(--nova-card) !important; --gnb: var(--nova-inset) !important; --lyb: var(--nova-hover) !important; --ycy: var(--nova-hover) !important;
            --ytg: var(--nova-hover) !important; --clr: var(--nova-hover) !important; --xdn: var(--nova-card) !important;
            --bqf: var(--nova-hover) !important; --mjq: var(--nova-hover) !important; --ryw: var(--nova-inset) !important;
            --tkn: var(--nova-hover) !important; --vtb: var(--nova-hover) !important; --wrq: var(--nova-hover) !important; --bfl: var(--nova-hover) !important;
            --mcm: var(--nova-inset) !important; --whq: var(--nova-hover) !important; --vth: var(--nova-card) !important; --ltq: var(--nova-hover) !important;
            --rbg: var(--nova-hover) !important; --hpx: var(--nova-inset) !important; --sqf: var(--nova-hover) !important;
            --qdm: var(--nova-hover) !important; --xnx: var(--nova-hover) !important; --wvb: var(--nova-hover) !important; --qky: var(--nova-hover) !important;
            --tcx: var(--nova-hover) !important; --xlq: var(--nova-hover) !important; --bjj: var(--nova-hover) !important; --fjw: var(--nova-hover) !important;
            --hvc: var(--nova-hover) !important; --dbr: var(--nova-hover) !important;
            --lhm: var(--nova-hover) !important; --cnc: var(--nova-hover) !important;
            --nmc: var(--nova-border) !important; --wgc: var(--nova-border) !important; --csv: var(--nova-border) !important;
        
            --rwk: transparent !important; --rtc: var(--nova-text) !important;
}
`;
const googleTokenCSS = `
html.nova-site-google.nova-serp, html.nova-site-google.nova-serp :is(body, #main, #rcnt, #center_col, #rhs, #botstuff) {
            --xhUGwc: var(--nova-card) !important;
            --cIehld: var(--nova-canvas) !important;
            --EpFNW: var(--nova-card) !important;
            --ZXiaGf: var(--nova-card) !important;
            --EoKObe: var(--nova-card) !important;
            --COEmY: var(--nova-text) !important;
            --YLNNHc: var(--nova-text) !important;
            --Xqboce: var(--nova-text) !important;
            --bbQxAb: var(--nova-muted) !important;
            --IXoxUe: var(--nova-muted) !important;
            --amnPwe: var(--nova-muted) !important;
            --JKqx2: var(--nova-accent) !important;
            --TMYS9: var(--nova-accent) !important;
            --TyVYld: var(--nova-accent) !important;
            --rrJJUc: var(--nova-accent) !important;
            --Nsm0ce: var(--nova-accent) !important;
            --XKMDxc: var(--nova-hover) !important;
            --aYn2S: var(--nova-hover) !important;
            --MV2sG: var(--nova-hover) !important;
            --Lm570b: var(--nova-hover) !important;
            --DEeStf: var(--nova-inset) !important;
            --TSWZIb: var(--nova-hover) !important;
            --BRLwE: var(--nova-hover) !important;
            --jwFC2e: var(--nova-hover) !important;
            --KIZPne: var(--nova-hover) !important;
            --xPpiM: var(--nova-text) !important;
            --mXZkqc: var(--nova-border) !important;
            --gS5jXb: var(--nova-border) !important;
            --Aqn7xd: var(--nova-border) !important;
            --ONhrGd: var(--nova-border) !important;
        }
`;

    // Clean, cohesive native Nova palette: unified neutral chrome/toolbar/canvas
    // at rest, with a refined Nova gradient border glow on result card hover.
    const novaChromeCSS = `
    html.nova-serp {
        --nova-canvas: #f1eff6;
        --nova-card: #ffffff;
        --nova-hero: #fdfcff;
        --nova-inset: #e9e6f1;
        --nova-hover: #e6e3ef;
        --nova-active: #dcd8e8;
        --nova-header: #f1eff6;
        --nova-header-glass: rgba(241, 239, 246, 0.84);
        --nova-toolbar: #f1eff6;
        --nova-search: #ffffff;
        --nova-search-focus: #ffffff;
        --nova-title: #2e224b;
        --nova-title-visited: #725f99;
        --nova-card-line: #e4e1ee;
        --nova-chrome-right: var(--nova-header);
        --nova-chrome-gradient: var(--nova-header);
        --nova-rim-gradient: linear-gradient(115deg, #8c62ed 0%, #cc5db8 52%, #e4844b 100%);
        --nova-glow-border: linear-gradient(115deg, rgba(140, 98, 237, 0.92) 0%, rgba(204, 93, 184, 0.88) 52%, rgba(228, 132, 75, 0.92) 100%);
        --nova-shadow-card: 0 1px 3px rgba(28, 20, 52, 0.045);
        --nova-shadow-hover: -5px -2px 18px -4px rgba(140, 98, 237, 0.24), 0 0 16px -2px rgba(204, 93, 184, 0.20), 5px 3px 18px -4px rgba(228, 132, 75, 0.22), 0 6px 18px rgba(40, 30, 68, 0.07);
    }
    html.nova-serp[data-nova-accent="blue"] {
        --nova-title: #1e2f63;
        --nova-title-visited: #596b9e;
        --nova-rim-gradient: linear-gradient(115deg, #4b7cf5 0%, #8f6be8 52%, #d9779c 100%);
        --nova-glow-border: linear-gradient(115deg, rgba(75, 124, 245, 0.92) 0%, rgba(143, 107, 232, 0.88) 52%, rgba(217, 119, 156, 0.92) 100%);
    }
    html.nova-serp[data-nova-mode="dark"] {
        --nova-canvas: #171519;
        --nova-card: #252428;
        --nova-hero: #27262c;
        --nova-inset: #1d1b20;
        --nova-hover: #312f36;
        --nova-active: #3d3b43;
        --nova-header: #171519;
        --nova-header-glass: rgba(23, 21, 25, 0.84);
        --nova-toolbar: #171519;
        --nova-search: #28272e;
        --nova-search-focus: #302e37;
        --nova-title: #e6dcf9;
        --nova-title-visited: #a596c4;
        --nova-card-line: #ffffff14;
        --nova-rim-gradient: linear-gradient(115deg, #9b72f8 0%, #d96ec6 52%, #f0945d 100%);
        --nova-glow-border: linear-gradient(115deg, rgba(155, 114, 248, 0.95) 0%, rgba(217, 110, 198, 0.90) 52%, rgba(240, 148, 93, 0.95) 100%);
        --nova-shadow-card: 0 1px 2px rgba(0, 0, 0, 0.24);
        --nova-shadow-hover: -7px -2px 22px -4px rgba(155, 114, 248, 0.36), 0 0 20px -2px rgba(217, 110, 198, 0.30), 7px 4px 22px -4px rgba(240, 148, 93, 0.32), 0 8px 24px rgba(0, 0, 0, 0.32);
    }
    html.nova-serp[data-nova-mode="dark"][data-nova-accent="blue"] {
        --nova-title: #d6e6ff;
        --nova-title-visited: #97aecf;
        --nova-rim-gradient: linear-gradient(115deg, #6ba4ff 0%, #a580f7 52%, #e68aa8 100%);
        --nova-glow-border: linear-gradient(115deg, rgba(107, 164, 255, 0.95) 0%, rgba(165, 128, 247, 0.90) 52%, rgba(230, 138, 168, 0.95) 100%);
        --nova-shadow-hover: -7px -2px 22px -4px rgba(107, 164, 255, 0.34), 0 0 20px -2px rgba(165, 128, 247, 0.28), 7px 4px 22px -4px rgba(230, 138, 168, 0.30), 0 8px 24px rgba(0, 0, 0, 0.32);
    }
    @media (prefers-color-scheme: dark) {
        html.nova-serp[data-nova-mode="auto"] {
            --nova-canvas: #171519;
            --nova-card: #252428;
            --nova-hero: #27262c;
            --nova-inset: #1d1b20;
            --nova-hover: #312f36;
            --nova-active: #3d3b43;
            --nova-header: #171519;
            --nova-header-glass: rgba(23, 21, 25, 0.84);
            --nova-toolbar: #171519;
            --nova-search: #28272e;
            --nova-search-focus: #302e37;
            --nova-title: #e6dcf9;
            --nova-title-visited: #a596c4;
            --nova-card-line: #ffffff14;
            --nova-rim-gradient: linear-gradient(115deg, #9b72f8 0%, #d96ec6 52%, #f0945d 100%);
            --nova-glow-border: linear-gradient(115deg, rgba(155, 114, 248, 0.95) 0%, rgba(217, 110, 198, 0.90) 52%, rgba(240, 148, 93, 0.95) 100%);
            --nova-shadow-card: 0 1px 2px rgba(0, 0, 0, 0.24);
            --nova-shadow-hover: -7px -2px 22px -4px rgba(155, 114, 248, 0.36), 0 0 20px -2px rgba(217, 110, 198, 0.30), 7px 4px 22px -4px rgba(240, 148, 93, 0.32), 0 8px 24px rgba(0, 0, 0, 0.32);
        }
        html.nova-serp[data-nova-mode="auto"][data-nova-accent="blue"] {
            --nova-title: #d6e6ff;
            --nova-title-visited: #97aecf;
            --nova-rim-gradient: linear-gradient(115deg, #6ba4ff 0%, #a580f7 52%, #e68aa8 100%);
            --nova-glow-border: linear-gradient(115deg, rgba(107, 164, 255, 0.95) 0%, rgba(165, 128, 247, 0.90) 52%, rgba(230, 138, 168, 0.95) 100%);
            --nova-shadow-hover: -7px -2px 22px -4px rgba(107, 164, 255, 0.34), 0 0 20px -2px rgba(165, 128, 247, 0.28), 7px 4px 22px -4px rgba(230, 138, 168, 0.30), 0 8px 24px rgba(0, 0, 0, 0.32);
        }
    }

    /* Unified neutral chrome region — no 3-band seam between header, tabs and canvas. */
    html.nova-site-bing.nova-serp body #b_header,
    html.nova-site-baidu.nova-serp body #head,
    html.nova-site-google.nova-serp body #searchform {
        background: var(--nova-header) !important;
        border-bottom: 1px solid transparent !important;
        box-shadow: none !important;
    }
    html.nova-site-baidu.nova-serp body #s_tab,
    html.nova-site-google.nova-serp body :is(#appbar, #hdtb, [data-st-cnt="fb"]) {
        background: var(--nova-toolbar) !important;
        border-bottom: 1px solid var(--nova-card-line) !important;
        box-shadow: none !important;
    }
    html.nova-site-bing.nova-serp body #b_header {
        border-bottom: 1px solid var(--nova-card-line) !important;
    }
    html.nova-site-baidu.nova-serp body #s_tab {
        padding-bottom: 10px !important;
    }

    /* Sticky frosted-glass compact single-row header on downward scroll (#13). */
    html.nova-site-google.nova-serp:not(.nova-mobile) body #searchform,
    html.nova-site-google.nova-serp:not(.nova-mobile) body #searchform.CvDJxb {
        position: sticky !important;
        top: 0 !important;
        z-index: 200 !important;
    }
    html.nova-site-bing.nova-serp:not(.nova-mobile).nova-scrolled body {
        padding-top: var(--nova-bing-head-placeholder, 140px) !important;
    }
    html.nova-site-bing.nova-serp:not(.nova-mobile).nova-scrolled body #b_header,
    html.nova-site-bing.nova-serp body.b_pinhead #b_header {
        position: fixed !important;
        top: 0 !important; left: 0 !important; right: 0 !important;
        width: 100% !important; height: auto !important; min-height: 60px !important;
        padding: 8px 28px !important; row-gap: 0 !important;
        background: var(--nova-header-glass) !important;
        backdrop-filter: blur(16px) saturate(1.25) !important;
        -webkit-backdrop-filter: blur(16px) saturate(1.25) !important;
        border-bottom: 1px solid var(--nova-card-line) !important;
        box-shadow: 0 4px 18px rgba(0, 0, 0, 0.06) !important;
        z-index: 120 !important;
    }
    html.nova-site-bing.nova-serp:not(.nova-mobile).nova-scrolled body #b_header :is(#est_switch, .b_scopebar) {
        display: none !important;
    }
    html.nova-site-bing.nova-serp:not(.nova-mobile).nova-scrolled body #b_header #sb_form {
        grid-row: 1 !important; grid-column: 2 !important;
    }
    html.nova-site-bing.nova-serp:not(.nova-mobile).nova-scrolled body #b_header #id_h {
        grid-row: 1 !important; grid-column: 3 !important;
    }
    html.nova-site-bing.nova-serp:not(.nova-mobile).nova-scrolled body #b_header .b_searchboxForm,
    html.nova-site-bing.nova-serp body.b_pinhead #b_header .b_searchboxForm {
        height: 44px !important;
    }
    html.nova-site-baidu.nova-serp:not(.nova-mobile).nova-scrolled body #head,
    html.nova-site-google.nova-serp:not(.nova-mobile).nova-scrolled body #searchform,
    html.nova-site-google.nova-serp body #searchform.minidiv {
        background: var(--nova-header-glass) !important;
        backdrop-filter: blur(16px) saturate(1.25) !important;
        -webkit-backdrop-filter: blur(16px) saturate(1.25) !important;
        border-bottom: 1px solid var(--nova-card-line) !important;
        box-shadow: 0 4px 18px rgba(0, 0, 0, 0.06) !important;
    }
    html.nova-site-baidu.nova-serp:not(.nova-mobile).nova-scrolled body #head {
        min-height: 60px !important;
        padding-block: 8px !important;
    }
    html.nova-site-google.nova-serp:not(.nova-mobile).nova-scrolled body #searchform {
        padding-block: 8px !important;
    }
    html.nova-site-google.nova-serp:not(.nova-mobile).nova-scrolled body #searchform .RNNXgb {
        min-height: 44px !important;
    }

    /* Unified 720px max search bar width across Bing, Baidu, and Google (#5). */
    html.nova-site-bing.nova-serp:not(.nova-mobile) body #b_header {
        grid-template-columns: minmax(120px, 1fr) minmax(420px, var(--nova-search-max-w, 720px)) minmax(120px, 1fr) !important;
    }
    html.nova-site-bing.nova-serp:not(.nova-mobile) body #b_header #sb_form {
        max-width: var(--nova-search-max-w, 720px) !important;
    }
    html.nova-site-google.nova-serp:not(.nova-mobile) body #searchform .tsf {
        flex: 0 1 var(--nova-search-max-w, 720px) !important;
        width: min(var(--nova-search-max-w, 720px), calc(100vw - 380px)) !important;
        max-width: var(--nova-search-max-w, 720px) !important;
    }

    /* Restrained capsule search bar at rest; Nova accent halo on focus. */
    html.nova-site-bing.nova-serp body #b_header #sb_form .b_searchboxForm,
    html.nova-site-bing.nova-serp body.as_on #b_header #sb_form .b_searchboxForm,
    html.nova-site-bing.nova-serp body.b_pinhead #b_header #sb_form .b_searchboxForm,
    html.nova-site-baidu.nova-serp body #head .nova-bd-searchbox,
    html.nova-site-baidu.nova-serp body #head .s_ipt_wr:not(.nova-bd-searchbox *),
    html.nova-site-google.nova-serp body #searchform .RNNXgb {
        background: var(--nova-search) !important;
        border: 1px solid var(--nova-card-line) !important;
        border-radius: var(--nova-radius-pill) !important;
        box-shadow: var(--nova-shadow-card) !important;
        outline: none !important;
    }
    html.nova-site-bing.nova-serp body #b_header #sb_form .b_searchboxForm:hover,
    html.nova-site-baidu.nova-serp body #head .nova-bd-searchbox:hover,
    html.nova-site-google.nova-serp body #searchform .RNNXgb:hover {
        border-color: var(--nova-border-hover) !important;
    }
    html.nova-site-bing.nova-serp body #b_header #sb_form .b_searchboxForm:focus-within,
    html.nova-site-baidu.nova-serp body #head .nova-bd-searchbox:focus-within,
    html.nova-site-google.nova-serp body #searchform .RNNXgb:focus-within {
        background: linear-gradient(var(--nova-search-focus), var(--nova-search-focus)) padding-box,
                    var(--nova-rim-gradient) border-box !important;
        border-color: transparent !important;
        box-shadow: 0 0 0 3px rgba(var(--nova-accent-rgb), 0.18) !important;
    }

    /* Unified light & dark controls (#12): soft accent pill for Bing domestic/intl switch & search button. */
    html.nova-site-bing.nova-serp body #b_header #est_switch {
        background: var(--nova-card) !important;
        border: 1px solid var(--nova-card-line) !important;
        border-radius: var(--nova-radius-pill) !important;
        padding: 3px !important;
        gap: 2px !important;
        box-shadow: var(--nova-shadow-card) !important;
    }
    html.nova-site-bing.nova-serp body #est_switch .est_selected {
        background-color: var(--nova-accent-soft) !important;
        color: var(--nova-on-accent-soft) !important;
        border: 1px solid rgba(var(--nova-accent-rgb), 0.38) !important;
        border-radius: var(--nova-radius-pill) !important;
        padding: 4px 16px !important;
        font-weight: 600 !important;
    }
    html.nova-site-bing.nova-serp body #est_switch .est_unselected {
        background-color: transparent !important;
        color: var(--nova-muted) !important;
        border: 1px solid transparent !important;
        padding: 4px 16px !important;
    }
    html.nova-site-bing.nova-serp body #est_switch .est_unselected:hover {
        background-color: var(--nova-hover) !important;
        color: var(--nova-text) !important;
    }
    html.nova-site-bing.nova-serp body #b_header #sb_form :is(button#sb_search, input#sb_form_go, button.b_searchboxSubmit) {
        appearance: none !important; -webkit-appearance: none !important;
        display: inline-flex !important; align-items: center !important; justify-content: center !important;
        height: 36px !important; min-width: 36px !important; padding: 0 14px !important; margin: 0 2px !important;
        border-radius: var(--nova-radius-pill) !important;
        background-color: var(--nova-accent-soft) !important;
        color: var(--nova-on-accent-soft) !important;
        border: 1px solid rgba(var(--nova-accent-rgb), 0.32) !important;
        font: 600 13px/1 var(--nova-font) !important;
        box-shadow: none !important; cursor: pointer !important;
        filter: none !important;
    }
    html.nova-site-bing.nova-serp body #b_header #sb_form :is(button#sb_search, button.b_searchboxSubmit):has(svg) {
        padding: 0 10px !important;
    }
    html.nova-site-bing.nova-serp body #b_header #sb_form :is(button#sb_search, input#sb_form_go, button.b_searchboxSubmit):hover {
        background-color: rgba(var(--nova-accent-rgb), 0.24) !important;
    }

    /* Active scope tab: subtle tinted pill with crisp accent edge. */
    html.nova-site-bing.nova-serp body #b_header .b_scopebar li.b_active a,
    html.nova-site-baidu.nova-serp body #s_tab :is(b, .cur-tab),
    html.nova-site-google.nova-serp body .rQTE8b :is([selected], [aria-current="page"]) {
        background: var(--nova-accent-soft) !important;
        border: 1px solid rgba(var(--nova-accent-rgb), 0.4) !important;
        border-radius: var(--nova-radius-pill) !important;
        color: var(--nova-on-accent-soft) !important;
        box-sizing: border-box !important;
        font-weight: 600 !important;
        box-shadow: none !important;
    }
    html.nova-site-google.nova-serp body .rQTE8b :is([selected], [aria-current="page"]) .R1QWuf {
        color: var(--nova-on-accent-soft) !important;
    }

    /* Result cards: calm neutral border at rest; Nova gradient border glow on hover (#15). */
    html.nova-site-bing.nova-serp body #b_results > li.b_algo,
    html.nova-site-bing.nova-serp body #b_results > li.b_ans:not(:empty),
    html.nova-site-baidu.nova-serp body #content_left .nova-bd-card,
    html.nova-site-google.nova-serp body .nova-g-card,
    html.nova-site-google.nova-serp body #main .nova-g-ai-standalone {
        background-color: var(--nova-card) !important;
        border: 1px solid var(--nova-card-line) !important;
        box-shadow: var(--nova-shadow-card) !important;
        transition: border-color 180ms var(--nova-easing), box-shadow 200ms var(--nova-easing), background 200ms var(--nova-easing) !important;
    }
    html.nova-site-bing.nova-serp body #b_results > li.nova-hero-card,
    html.nova-site-bing.nova-serp body #b_results > li.b_top,
    html.nova-site-baidu.nova-serp body #content_left .nova-bd-card.nova-hero-card,
    html.nova-site-google.nova-serp body .nova-g-card.nova-g-ai,
    html.nova-site-google.nova-serp body #main .nova-g-ai-standalone {
        background-color: var(--nova-hero) !important;
    }
    html.nova-site-bing.nova-serp body #b_results > li.b_algo:hover,
    html.nova-site-bing.nova-serp body #b_results > li.b_ans:not(:empty):hover,
    html.nova-site-baidu.nova-serp body #content_left .nova-bd-card:hover,
    html.nova-site-google.nova-serp body .nova-g-card:hover {
        background: linear-gradient(var(--nova-card), var(--nova-card)) padding-box,
                    var(--nova-glow-border) border-box !important;
        border-color: transparent !important;
        box-shadow: var(--nova-shadow-hover) !important;
    }
    html.nova-site-bing.nova-serp body #b_results > li.nova-hero-card:hover,
    html.nova-site-bing.nova-serp body #b_results > li.b_top:hover,
    html.nova-site-baidu.nova-serp body #content_left .nova-bd-card.nova-hero-card:hover,
    html.nova-site-google.nova-serp body .nova-g-card.nova-g-ai:hover,
    html.nova-site-google.nova-serp body #main .nova-g-ai-standalone:hover {
        background: linear-gradient(var(--nova-hero), var(--nova-hero)) padding-box,
                    var(--nova-glow-border) border-box !important;
        border-color: transparent !important;
        box-shadow: var(--nova-shadow-hover) !important;
    }

    /* Typography (#14) & Visited Link Dot Marker (#15). */
    html.nova-site-bing.nova-serp body #b_results li.b_algo h2,
    html.nova-site-bing.nova-serp body #b_results li.b_algo h2 a,
    html.nova-site-baidu.nova-serp body #content_left .nova-bd-card :is(h3, .c-title, .t),
    html.nova-site-baidu.nova-serp body #content_left .nova-bd-card :is(h3, .c-title, .t) :is(a, a *, em, strong),
    html.nova-site-google.nova-serp body #rso .nova-g-card h3 {
        color: var(--nova-title) !important;
        font-weight: 600 !important;
    }
    /* Privacy-safe visited dot indicator: opaque card color when unvisited, visited tint when visited. */
    html.nova-site-bing.nova-serp body #b_results li.b_algo h2 a::after,
    html.nova-site-baidu.nova-serp body #content_left .nova-bd-card h3 a::after,
    html.nova-site-google.nova-serp body #rso .nova-g-card a h3::after {
        display: inline-block !important;
        content: "•" !important;
        margin-left: 5px !important;
        font-size: 0.72em !important;
        line-height: 1 !important;
        vertical-align: middle !important;
        font-weight: 700 !important;
        text-decoration: none !important;
        color: var(--nova-card) !important;
        pointer-events: none !important;
    }
    html.nova-site-bing.nova-serp body #b_results > li:is(.nova-hero-card, .b_top) h2 a::after,
    html.nova-site-baidu.nova-serp body #content_left .nova-bd-card.nova-hero-card h3 a::after {
        color: var(--nova-hero) !important;
    }
    html.nova-site-bing.nova-serp body #b_results li.b_algo h2 a:visited,
    html.nova-site-baidu.nova-serp body #content_left .nova-bd-card h3 a:visited,
    html.nova-site-baidu.nova-serp body #content_left .nova-bd-card h3 a:visited *,
    html.nova-site-google.nova-serp body #rso .nova-g-card a:visited h3 {
        color: var(--nova-title-visited) !important;
    }
    html.nova-site-bing.nova-serp body #b_results li.b_algo h2 a:visited::after,
    html.nova-site-baidu.nova-serp body #content_left .nova-bd-card h3 a:visited::after,
    html.nova-site-google.nova-serp body #rso .nova-g-card a:visited h3::after {
        color: var(--nova-title-visited) !important;
    }

    /* Body line-height ~1.65 & tabular numerals for dates and result counts (#14). */
    html.nova-site-bing.nova-serp body #b_results .b_algo .b_caption p,
    html.nova-site-baidu.nova-serp body #content_left .nova-bd-card :is(.c-abstract, p, [class*="content-text"]),
    html.nova-site-google.nova-serp body #rso .nova-g-card :is(.VwiC3b, [data-sncf], p) {
        line-height: 1.65 !important;
        color: var(--nova-muted) !important;
    }
    html.nova-serp body :is(#b_tween, .sb_count, #result-stats, .nums, .nums_text, .head_nums_cont_outer, .news_dt, .b_factrow, .c-color-gray2, .LEwnzc, .MUxGbd, #nova-quickbar, .nova-pag-capsule, .b_pag, #page, #botstuff [role="navigation"]) {
        font-variant-numeric: tabular-nums !important;
    }
    /* Result count row left-margin aligned flush with cards (#14). */
    html.nova-site-bing.nova-serp body #b_tween {
        padding: 4px 2px 12px !important;
        margin: 0 !important;
    }
    html.nova-site-google.nova-serp body #appbar {
        width: min(1440px, 100%) !important;
        max-width: 1440px !important;
        margin: 0 auto !important;
        padding: 4px 24px 0 !important;
        box-sizing: border-box !important;
        border-bottom: none !important;
    }
    html.nova-site-google.nova-serp.nova-single body #appbar {
        width: min(760px, 100%) !important;
    }
    html.nova-site-google.nova-serp body #result-stats {
        margin: 0 !important;
        padding: 4px 2px !important;
        color: var(--nova-muted) !important;
    }
    html.nova-site-baidu.nova-serp body :is(.head_nums_cont_outer, .hint_common_restop, #header_top_bar),
    html.nova-site-baidu.nova-serp body #wrapper :is(.head_nums_cont_outer, .head_nums_cont_outer .nums, .head_nums_cont_outer .search_tool_conter) {
        position: static !important;
        left: auto !important;
        width: min(1440px, 100%) !important;
        max-width: 1440px !important;
        margin: 0 auto !important;
        padding: 4px 24px 0 !important;
        box-sizing: border-box !important;
        color: var(--nova-muted) !important;
    }

    /* Unified muted source rows & URLs — prevent AC cyan/green/blue leaks & Google cold-start black text (#3). */
    html.nova-site-google.nova-serp body .nova-g-card :is(cite, cite *, .VuuXrf, .byrV5b, .qLRx3b, .tjvcx, .ylgVCe, .notranslate cite, .yuRUbf span:not(:has(h3)), .f13, .f13 a),
    html.nova-site-bing.nova-serp body #b_results .b_algo .b_tpcn :is(.tptt, .tpmeta, .b_attribution, cite, cite *, span),
    html.nova-site-baidu.nova-serp body #content_left .nova-bd-card :is(.c-showurl, .c-showurl *, .cosc-source, .cosc-source-text, [class*="source-text"], .f13, .f13 a:not(.m), h3 ~ span) {
        color: var(--nova-muted) !important;
    }
    /* Secondary links inside cards use muted text (accent on hover) so only titles claim primary accent (#3). */
    html.nova-site-google.nova-serp body .MjjYud :is(div[two-child], .A6K0A) a:not(:has(h3)),
    html.nova-site-baidu.nova-serp body #wrapper #content_left .nova-bd-card :is(.f13 a, .subLink_factory a, .c-tabs-content a, .c-span18 a:not(:has(em))) {
        color: var(--nova-muted) !important;
    }
    html.nova-site-google.nova-serp body .MjjYud :is(div[two-child], .A6K0A) a:not(:has(h3)):hover,
    html.nova-site-baidu.nova-serp body #wrapper #content_left .nova-bd-card :is(.f13 a, .subLink_factory a, .c-tabs-content a):hover {
        color: var(--nova-accent) !important;
    }

    /* Keyword highlight (#8): rounded highlighter in snippets, bold-only (no box) in titles & URL breadcrumbs. */
    html.nova-site-bing.nova-serp body #b_results strong,
    html.nova-site-baidu.nova-serp body #content_left em,
    html.nova-site-google.nova-serp body #center_col em,
    html.nova-site-google.nova-serp body div[two-father] em {
        font-style: normal !important;
        background-color: rgba(var(--nova-accent-rgb), 0.15) !important;
        color: var(--nova-text) !important;
        border-radius: 3.5px !important;
        padding: 1px 4px !important;
        font-weight: 600 !important;
        box-decoration-break: clone !important;
        -webkit-box-decoration-break: clone !important;
    }
    html.nova-site-bing.nova-serp body #b_results strong + strong,
    html.nova-site-baidu.nova-serp body #content_left em + em,
    html.nova-site-google.nova-serp body #center_col em + em {
        margin-left: -3px !important;
        border-top-left-radius: 0 !important;
        border-bottom-left-radius: 0 !important;
    }
    html.nova-site-bing.nova-serp body #b_results :is(h2, .b_tpcn, .b_attribution, cite) :is(strong, b, em),
    html.nova-site-baidu.nova-serp body #content_left :is(h3, .c-title, .t, .c-showurl, .cosc-source, .cosc-source-text, .f13, cite) :is(em, strong, b),
    html.nova-site-google.nova-serp body #center_col :is(h3, cite, .byrV5b, .qLRx3b, .tjvcx, .VuuXrf, .ylgVCe) :is(em, strong, b) {
        background: transparent !important;
        background-color: transparent !important;
        padding: 0 !important;
        margin: 0 !important;
        border-radius: 0 !important;
        color: inherit !important;
        font-weight: 600 !important;
    }

    /* Bing AI Overview / Answer body text (#9): readable primary text, accent only on bold keywords & Read More links. */
    html.nova-site-bing.nova-serp body #b_results > li.b_ans :is(p, div, span, li):not(a):not(strong):not(b) {
        color: var(--nova-text) !important;
    }
    html.nova-site-bing.nova-serp body #b_results > li.b_ans :is(.b_attribution, cite, .b_tpcn, .b_tpcn *) {
        color: var(--nova-muted) !important;
    }
    html.nova-site-bing.nova-serp body #b_results > li.b_ans :is(strong, b) {
        color: var(--nova-accent) !important;
        background: transparent !important;
        padding: 0 !important;
        font-weight: 600 !important;
    }
    html.nova-site-bing.nova-serp body #b_results > li.b_ans a {
        color: var(--nova-accent) !important;
    }

    /* Keep native filter menus & dropdowns readable under manual light/dark overrides. */
    html.nova-site-google.nova-serp body :is(#hdtbMenus, g-menu, g-popup > div[jsname]),
    html.nova-site-bing.nova-serp body :is(#hbsettings, #id_d, .hb_section) {
        background-color: var(--nova-card) !important;
        color: var(--nova-text) !important;
        border-color: var(--nova-border) !important;
    }
    /* High-priority overrides (after bingCSS) for Bing inline/bottom "People also search for" and video/image pills. */
    html.nova-site-bing.nova-serp body #b_results :is(#brsv3, #b_mrs_DynamicMRS, .b_inline_ajax_rs, .b_rs, .b_mrs, [class*="pasf"], [class*="PASF"], [class*="InlineRS"], [class*="inline_rs"], [class*="rel_search"]) :is(a, a *, .b_suggestionText, .b_suggestionText *),
    html.nova-site-bing.nova-serp body #b_results li.b_algo :is(.b_suggestionText, .b_suggestionText *, [class*="sugg"] a, [class*="sugg"] a *, [class*="rs"] a, [class*="rs"] a *) {
        color: var(--nova-text) !important;
    }
    html.nova-site-bing.nova-serp body #b_results :is(#brsv3, #b_mrs_DynamicMRS, .b_inline_ajax_rs, .b_rs, .b_mrs, [class*="pasf"], [class*="PASF"], [class*="InlineRS"], [class*="inline_rs"], [class*="rel_search"]) a :is(strong, b),
    html.nova-site-bing.nova-serp body #b_results li.b_algo :is(.b_suggestionText, [class*="sugg"], [class*="rs"]) a :is(strong, b) {
        color: var(--nova-accent) !important;
        background: transparent !important;
    }
    html.nova-site-bing.nova-serp body #b_results :is(.b_vidAns, .b_imgans, .acfImgAns, .b_ans) :is(.rel_ent, .rel_ent_w a, .b_slidebar a, .b_hList a, [class*="pill"] a, [class*="chip"] a) {
        background-color: var(--nova-hover) !important; background-image: none !important;
        color: var(--nova-text) !important; border: 1px solid var(--nova-card-line) !important;
        box-shadow: none !important;
    }
    html.nova-site-bing.nova-serp body #b_results :is(.b_vidAns, .b_imgans, .acfImgAns, .b_ans) :is(.rel_ent, .rel_ent_w a, .b_slidebar a, .b_hList a) :is(span, div, p) {
        color: var(--nova-text) !important; background: transparent !important;
    }
    /* Bing .b_vtl_deeplinks (.tptt var(--rwk) white bar) & #b_tween result-count box cleanup on cold light-HTML load. */
    html.nova-site-bing.nova-serp body #b_results :is(.b_tpcn, .b_tpcn .tilk, .b_tpcn .tptxt, .b_tpcn .tptt, .b_tpcn .tpmeta, .b_tpcn .b_attribution, .b_vtl_deeplinks .b_tpcn .tptt),
    html.nova-site-bing.nova-serp body :is(#b_tween, #b_tween_searchResults, #b_tween .sb_count, #b_tween .b_rc_gb_main, #b_tween .b_rc_gb_sub, #b_tween > span, #b_tween > div:not(.b_dropdown)) {
        background: transparent !important;
        background-color: transparent !important;
        box-shadow: none !important;
    }
    /* Google AI Overview cold-start resilience: override light-HTML server variables & ALL inner div/span text! */
    html.nova-site-google.nova-serp :is(body, #eKIzJc, .YzCcne, .nova-g-ai, .nova-g-ai-standalone, .M8OgIe, .LT6XE, .WaaZC, .Fzsovc, .Y3BBE, .f5cPye, [data-subtree], [style*="--m3c"]) {
        --xhUGwc: var(--nova-hero) !important;
        --V9ysqf: var(--nova-hero) !important;
        --m3c1: var(--nova-accent) !important;
        --m3c2: transparent !important;
        --m3c3: var(--nova-hero) !important;
        --m3c5: var(--nova-inset) !important;
        --m3c6: var(--nova-hover) !important;
        --m3c7: var(--nova-hover) !important;
        --m3c9: var(--nova-text) !important;
        --m3c10: var(--nova-muted) !important;
        --m3c11: var(--nova-text) !important;
        --m3c12: var(--nova-accent) !important;
        --m3c13: transparent !important;
        --m3c14: var(--nova-text) !important;
        --m3c15: var(--nova-accent) !important;
        --m3c16: var(--nova-muted) !important;
        --m3c17: transparent !important;
        --m3c19: var(--nova-hover) !important;
        --m3c20: var(--nova-hover) !important;
        --m3c21: transparent !important;
        --m3c22: rgba(var(--nova-accent-rgb), 0.16) !important;
        --m3c23: var(--nova-visited) !important;
        --Yi4Nb: transparent !important;
    }
    html.nova-site-google.nova-serp body :is(#eKIzJc, .YzCcne, .nova-g-ai, .nova-g-ai-standalone) :is(div, span, p, li, ul, ol, td, th, h1, h2, h3, h4, b, strong, .WaaZC, .rPeykc, .Y3BBE, .T286Pc, .f5cPye, [data-huuid]) {
        color: var(--nova-text) !important;
    }
    html.nova-site-google.nova-serp body :is(#eKIzJc, .YzCcne, .nova-g-ai, .nova-g-ai-standalone) :is(h1, h2, h3, h4) {
        font-weight: 600 !important;
    }
    html.nova-site-google.nova-serp body :is(#eKIzJc, .YzCcne, .nova-g-ai, .nova-g-ai-standalone) :is(p, li, .Y3BBE, .f5cPye) {
        line-height: 1.65 !important;
    }
    html.nova-site-google.nova-serp body :is(#eKIzJc, .YzCcne, .nova-g-ai, .nova-g-ai-standalone) :is(cite, .VuuXrf) {
        color: var(--nova-muted) !important;
    }
    html.nova-site-google.nova-serp body :is(#eKIzJc, .YzCcne, .nova-g-ai, .nova-g-ai-standalone) :is(mark, .mark, .P8ujBc, .uceeHb) {
        color: var(--nova-text) !important;
        background-color: rgba(var(--nova-accent-rgb), 0.16) !important;
        border-radius: 4px !important;
    }
    html.nova-site-google.nova-serp body :is(#eKIzJc, .YzCcne, .nova-g-ai, .nova-g-ai-standalone) :is(code, pre, kbd) {
        color: var(--nova-text) !important;
        background-color: var(--nova-hover) !important;
        border-radius: 6px !important;
    }
    html.nova-site-google.nova-serp body :is(#eKIzJc, .YzCcne, .nova-g-ai, .nova-g-ai-standalone) :is(button, [role="button"], .niO4u, .hor8Kd, .BMFIwc, .ofHStc, .cHaqb) {
        background-color: var(--nova-hover) !important;
        color: var(--nova-text) !important;
        border-color: var(--nova-card-line) !important;
    }
    html.nova-site-google.nova-serp body :is(#eKIzJc, .YzCcne, .nova-g-ai, .nova-g-ai-standalone) :is(button, [role="button"], .niO4u, .hor8Kd, .BMFIwc, .ofHStc, .cHaqb) * {
        color: var(--nova-text) !important;
    }
    html.nova-site-google.nova-serp body :is(#eKIzJc, .YzCcne, .nova-g-ai, .nova-g-ai-standalone) :is(.nova-ai-inset-card, aside, ul > li:has(a[href])) a {
        color: var(--nova-text) !important;
    }
    html.nova-serp #nova-panel {
        background: var(--nova-card);
        border: 1px solid var(--nova-card-line);
    }
    html.nova-serp #nova-fab {
        background: color-mix(in srgb, var(--nova-card) 80%, transparent);
        border: 1px solid transparent;
        color: var(--nova-muted);
    }
    html.nova-serp #nova-fab:hover,
    html.nova-serp #nova-fab:focus-visible {
        background: linear-gradient(var(--nova-card), var(--nova-card)) padding-box,
                    var(--nova-glow-border) border-box;
        border-color: transparent;
        color: var(--nova-text);
        box-shadow: var(--nova-shadow-hover);
    }
    html.nova-serp #nova-fab[aria-expanded="true"] {
        background: var(--nova-accent-soft);
        color: var(--nova-on-accent-soft);
        border-color: rgba(var(--nova-accent-rgb), 0.45);
    }
    @media (forced-colors: active) {
        html.nova-serp {
            --nova-chrome-gradient: none; --nova-rim-gradient: none; --nova-glow-border: none;
            --nova-toolbar: Canvas; --nova-title: LinkText; --nova-title-visited: VisitedText;
            --nova-card-line: ButtonText;
        }
        html.nova-site-bing.nova-serp body #b_header #sb_form .b_searchboxForm,
        html.nova-site-baidu.nova-serp body #head .nova-bd-searchbox,
        html.nova-site-google.nova-serp body #searchform .RNNXgb {
            background: Field !important; border: 1px solid ButtonText !important;
        }
        html.nova-site-bing.nova-serp body #b_header .b_scopebar li.b_active a,
        html.nova-site-baidu.nova-serp body #s_tab :is(b, .cur-tab),
        html.nova-site-google.nova-serp body .rQTE8b :is([selected], [aria-current="page"]) {
            background: Highlight !important; color: HighlightText !important;
            border: 1px solid Highlight !important;
        }
    }
    `;

    // AC 27.28 exposes an explicit body mode. Its style data-name is only set
    // when the style node is created; later updates replace innerHTML, so the
    // current CSS markers are a safer fallback than a stale data-name alone.
    function readCompanionLayout() {
        const styles = [...document.querySelectorAll('style.AC-CSSAutoInsertBase')];
        const body = document.body;
        const rawMode = body?.getAttribute('ac-style-mode');
        const mode = rawMode !== null && rawMode !== undefined && /^[0-5]$/.test(rawMode) ? Number(rawMode) : null;
        const present = styles.length > 0 || mode !== null || !!document.getElementById('myuser') || !!body?.hasAttribute(SITE_KEY);
        const css = styles.map(s => s.textContent).join('\n');
        const names = css.trim() ? css : styles.map(s => s.dataset.name || '').join(' ');
        let columns = null;
        // AC's body mode and data-name can both be stale after a settings change.
        // The currently generated CSS sections describe the layout actually loaded.
        if (/AC-multiPageStyle/.test(names)) {
            const section = names.slice(names.indexOf('AC-multiPageStyle')).split(/\/\*+\s*AC-/)[0];
            const generated = section.match(/grid-template-columns\s*:\s*repeat\(\s*([34])\s*,/i);
            columns = generated ? Number(generated[1]) : mode >= 4 ? mode - 1 : 3;
        } else if (/AC-twoPageStyle/.test(names)) columns = 2;
        else if (/AC-(?:one(?:Page|Center)Style|expandPageStyle)/.test(names)) columns = 1;
        else if (mode !== null) columns = mode >= 3 ? mode - 1 : mode > 0 ? 1 : null;
        return { present, mode, columns };
    }

    function syncLayoutState(companion = readCompanionLayout()) {
        const requested = state.layout === 'single' ? 1 : state.layout === 'double' ? 2 : (companion.columns || 2);
        const columns = innerWidth < 900 || isPhoneViewport() ? 1 : requested > 2 && innerWidth < 1320 ? 2 : requested;
        const root = document.documentElement;
        root.classList.toggle('nova-mobile', isPhoneViewport());
        root.dataset.novaColumns = String(columns);
        root.dataset.novaLayoutSource = state.layout === 'auto' && companion.columns ? 'ac' : 'nova';
        if (root.style.getPropertyValue('--nova-column-count') !== String(columns)) root.style.setProperty('--nova-column-count', String(columns));
        root.classList.toggle('nova-wide', columns > 1);
        root.classList.toggle('nova-single', columns === 1);
        const note = document.getElementById('nova-layout-note');
        const message = `${columns === 1 ? '单列' : columns + '列'} · ${columns !== requested ? '手机／窄屏自动收为单列' : root.dataset.novaLayoutSource === 'ac' ? '跟随 AC 设置' : 'Nova 布局'}`;
        if (note && note.textContent !== message) note.textContent = message;
        if (SITE_KEY === 'google') syncGoogleLayoutOwnership();
        scheduleMasonrySync();
    }

    const googleLayoutOriginals = new Map();
    let googleLayoutObserver = null;
    function restoreGoogleLayoutElement(element) {
        const properties = googleLayoutOriginals.get(element);
        if (!properties) return;
        properties.forEach((original, key) => {
            if (original.value) element.style.setProperty(key, original.value, original.priority);
            else element.style.removeProperty(key);
        });
        googleLayoutOriginals.delete(element);
    }
    function enforceGoogleLayout() {
        if (!document.documentElement.classList.contains('nova-serp')) return;
        const single = document.documentElement.dataset.novaColumns === '1';
        googleLayoutOriginals.forEach((properties, element) => {
            const desired = element.id === 'rso' ? {'grid-template-columns': 'repeat(var(--nova-column-count), minmax(0, 1fr))'}
                : element.id === 'center_col' ? {width: single ? 'min(760px, 100%)' : '100%', 'max-width': 'none', 'min-width': '0px', 'margin-inline': 'auto'}
                : {width: 'min(1440px, 100%)', 'max-width': '1440px', 'margin-inline': 'auto'};
            Object.entries(desired).forEach(([key, value]) => {
                if (!properties.has(key)) properties.set(key, {value: element.style.getPropertyValue(key), priority: element.style.getPropertyPriority(key)});
                if (element.style.getPropertyValue(key) !== value || element.style.getPropertyPriority(key) !== 'important') element.style.setProperty(key, value, 'important');
            });
        });
    }
    function syncGoogleLayoutOwnership() {
        googleLayoutObserver?.disconnect();
        const nodes = document.documentElement.classList.contains('nova-serp')
            ? [...document.querySelectorAll('#rcnt, #center_col, #center_col [id="rso"], #main [id="rso"], #search [id="rso"]')] : [];
        for (const element of googleLayoutOriginals.keys()) if (!nodes.includes(element)) restoreGoogleLayoutElement(element);
        nodes.forEach(element => { if (!googleLayoutOriginals.has(element)) googleLayoutOriginals.set(element, new Map()); });
        enforceGoogleLayout();
        if (nodes.length) {
            if (!googleLayoutObserver) googleLayoutObserver = new MutationObserver(enforceGoogleLayout);
            nodes.forEach(element => googleLayoutObserver.observe(element, {attributes: true, attributeFilter: ['style']}));
        }
    }

    function syncKnowledgePanel() {
        const root = document.documentElement;
        if (!root.classList.contains('nova-serp') || SITE_KEY === 'baidu') {
            root.classList.remove('nova-has-kp');
            document.getElementById('nova-kp-toggle-wrap')?.remove();
            return;
        }
        const aside = SITE_KEY === 'google'
            ? (document.querySelector('#rhs .kp-wholepage')?.closest('#rhs') || null)
            : (document.querySelector('#b_context .b_entityTP')?.closest('#b_content > aside, #b_context') || null);
        const hasKp = Boolean(aside);
        root.classList.toggle('nova-has-kp', hasKp);
        document.querySelectorAll('.nova-kp-aside').forEach(el => { if (el !== aside) el.classList.remove('nova-kp-aside', 'nova-kp-open'); });
        if (!hasKp) {
            document.getElementById('nova-kp-toggle-wrap')?.remove();
            return;
        }
        aside.classList.add('nova-kp-aside');
        const host = SITE_KEY === 'google' ? document.querySelector('#rcnt') : document.querySelector('#b_content');
        if (!host) return;
        let wrap = document.getElementById('nova-kp-toggle-wrap');
        if (!wrap) {
            wrap = document.createElement('div');
            wrap.id = 'nova-kp-toggle-wrap';
            wrap.innerHTML = '<button type="button" id="nova-kp-toggle" aria-expanded="false">展开知识卡片</button>';
            wrap.querySelector('#nova-kp-toggle').addEventListener('click', () => {
                const open = aside.classList.toggle('nova-kp-open');
                const btn = wrap.querySelector('#nova-kp-toggle');
                btn.setAttribute('aria-expanded', String(open));
                btn.textContent = open ? '收起知识卡片' : '展开知识卡片';
            });
            host.prepend(wrap);
        }
    }

    let masonryRaf = null;
    let masonryResizeObserver = null;
    const observedMasonryItems = new WeakSet();

    function collectMasonryItems(node, out = []) {
        if (!node?.children) return out;
        for (const child of node.children) {
            if (child.nodeType !== 1) continue;
            const cs = getComputedStyle(child);
            if (cs.display === 'none') continue;
            if (cs.display === 'contents') collectMasonryItems(child, out);
            else out.push(child);
        }
        return out;
    }

    function syncMasonryGrid() {
        masonryRaf = null;
        const root = document.documentElement;
        const grids = [...document.querySelectorAll('.nova-results-grid')];
        const multiCol = root.classList.contains('nova-serp') && root.classList.contains('nova-wide') && Number(root.dataset.novaColumns || 1) >= 2;
        if (!multiCol) {
            grids.forEach(grid => {
                grid.classList.remove('nova-masonry-active');
                grid.querySelectorAll('[data-nova-span]').forEach(el => {
                    el.style.removeProperty('grid-row-end');
                    delete el.dataset.novaSpan;
                });
            });
            return;
        }
        const gap = root.classList.contains('nova-compact') ? 14 : 18;
        for (const grid of grids) {
            grid.classList.add('nova-masonry-active');
            const items = collectMasonryItems(grid);
            const measurements = items.map(el => ({ el, h: el.getBoundingClientRect().height }));
            for (const { el, h } of measurements) {
                if (h <= 0) continue;
                const span = Math.max(1, Math.ceil(h + gap));
                const val = `span ${span}`;
                if (el.dataset.novaSpan !== String(span)) {
                    el.dataset.novaSpan = String(span);
                    el.style.setProperty('grid-row-end', val, 'important');
                }
                if (typeof ResizeObserver === 'function' && !observedMasonryItems.has(el)) {
                    observedMasonryItems.add(el);
                    if (!masonryResizeObserver) masonryResizeObserver = new ResizeObserver(scheduleMasonrySync);
                    masonryResizeObserver.observe(el);
                }
            }
        }
    }

    function scheduleMasonrySync() {
        if (masonryRaf === null) masonryRaf = requestAnimationFrame(syncMasonryGrid);
    }

    function syncSnippetClamps() {
        if (!document.documentElement.classList.contains('nova-serp')) return;
        const container = document.querySelector(adapter.resultsSelector);
        if (!container) return;
        const cards = SITE_KEY === 'bing'
            ? [...container.querySelectorAll(':scope > li.b_algo:not(.nova-hero-card):not(.b_top)')]
            : SITE_KEY === 'baidu'
            ? [...container.querySelectorAll('.nova-bd-card:not(.nova-hero-card)')]
            : [...container.querySelectorAll('.nova-g-card:not(.nova-g-ai):not(.nova-fullspan)')];

        const targets = [];
        for (const card of cards) {
            if (card.querySelector('table, .nova-baike-grid, .nova-img-grid')) continue;
            const snippet = SITE_KEY === 'bing'
                ? card.querySelector('.b_caption p, p.b_lineclamp2, p.b_lineclamp3, p.b_lineclamp4')
                : SITE_KEY === 'baidu'
                ? card.querySelector('.c-abstract, [class*="content-text"]:not(:has(div, table))')
                : card.querySelector('.VwiC3b, [data-sncf="1"], .tF2Cxc > p');
            if (!snippet) continue;
            snippet.classList.add('nova-snippet-clamp');
            targets.push({ card, snippet });
        }

        // Batched read phase to check overflow after 3-line clamp applies.
        const overflowing = targets.filter(({ snippet }) =>
            snippet.classList.contains('is-expanded') || (snippet.clientHeight > 0 && snippet.scrollHeight > snippet.clientHeight + 4)
        );

        for (const { card, snippet } of overflowing) {
            if (!snippet.dataset.novaHoverBound) {
                snippet.dataset.novaHoverBound = '1';
                let hoverTimer = null;
                card.addEventListener('mouseenter', () => {
                    if (matchMedia('(pointer: coarse)').matches || snippet.classList.contains('is-expanded')) return;
                    clearTimeout(hoverTimer);
                    hoverTimer = setTimeout(() => {
                        snippet.classList.add('is-hover-expanded');
                        scheduleMasonrySync();
                    }, 320);
                });
                card.addEventListener('mouseleave', () => {
                    clearTimeout(hoverTimer);
                    if (snippet.classList.contains('is-hover-expanded')) {
                        snippet.classList.remove('is-hover-expanded');
                        scheduleMasonrySync();
                    }
                });
            }
            if (!card.querySelector('.nova-snippet-toggle')) {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'nova-snippet-toggle';
                btn.setAttribute('aria-expanded', 'false');
                btn.textContent = '展开';
                btn.addEventListener('click', ev => {
                    ev.preventDefault();
                    ev.stopPropagation();
                    const open = snippet.classList.toggle('is-expanded');
                    snippet.classList.remove('is-hover-expanded');
                    btn.setAttribute('aria-expanded', String(open));
                    btn.textContent = open ? '收起' : '展开';
                    scheduleMasonrySync();
                });
                snippet.insertAdjacentElement('afterend', btn);
            }
        }
    }

    function suppressGoogleLeftRail() {
        if (SITE_KEY !== 'google') return;
        const active = document.documentElement.classList.contains('nova-serp') && !isPhoneViewport();
        if (!active) {
            document.querySelectorAll('.nova-g-left-rail-hidden').forEach(el => el.classList.remove('nova-g-left-rail-hidden'));
            document.querySelectorAll('.nova-g-left-rail-offset-reset').forEach(el => el.classList.remove('nova-g-left-rail-offset-reset'));
            return;
        }
        const skipSelector = '#main, #cnt, #rcnt, #center_col, #rso, #rhs, #searchform, #hdtb, #appbar, #botstuff, #gb, script, style, link, meta';
        const candidates = document.querySelectorAll('body > *, body > div > *, [data-below-delight], [data-aim-sidebar], .O1wTmf, aside, nav');
        for (const el of candidates) {
            if (el.classList.contains('nova-g-left-rail-hidden')) continue;
            if (el.id?.startsWith('nova-') || el.closest('#nova-panel, #nova-fab, #nova-quickbar')) continue;
            if (el.matches(skipSelector) || el.closest('#rcnt, #center_col, #rso, #rhs, #searchform, #hdtb, #appbar, #botstuff, #gb')) continue;
            if (el.querySelector('#main, #cnt, #rcnt, #searchform')) continue;
            const knownRail = el.matches('.O1wTmf, [data-below-delight], [data-aim-sidebar]') || Boolean(el.querySelector('[jsaction*="aimOpenThreadsView"]'));
            let geometricRail = false;
            if (!knownRail) {
                const cs = getComputedStyle(el);
                if (cs.display !== 'none' && (cs.position === 'fixed' || cs.position === 'sticky')) {
                    const rect = el.getBoundingClientRect();
                    geometricRail = rect.left <= 4 && rect.top <= 4 && rect.width >= 32 && rect.width <= 96 && rect.height >= Math.max(360, window.innerHeight * 0.65);
                }
            }
            if (knownRail || geometricRail) el.classList.add('nova-g-left-rail-hidden');
        }
        const offsetTargets = [document.body, ...document.querySelectorAll('body > div, .plsC5e, #main, #cnt')].filter(Boolean);
        for (const el of offsetTargets) {
            if (el.classList.contains('nova-g-left-rail-hidden') || el.classList.contains('nova-g-left-rail-offset-reset')) continue;
            const isTarget = el === document.body || el.classList.contains('plsC5e') || Boolean(el.querySelector('#main, #cnt, #rcnt, #searchform'));
            if (!isTarget) continue;
            const cs = getComputedStyle(el);
            const ml = parseFloat(cs.marginLeft) || 0;
            const mr = parseFloat(cs.marginRight) || 0;
            const pl = parseFloat(cs.paddingLeft) || 0;
            if ((ml >= 32 && ml <= 104 && Math.abs(ml - mr) > 8) || (pl >= 32 && pl <= 104)) {
                el.classList.add('nova-g-left-rail-offset-reset');
            }
        }
    }

    function syncLayoutSurfaces() {
        suppressGoogleLeftRail();
        const container = document.querySelector(adapter.resultsSelector);
        if (!container) return;
        if (SITE_KEY === 'google') {
            const grids = container.id === 'rso' ? [container] : [...container.querySelectorAll('[id="rso"]')];
            grids.forEach(grid => grid.classList.add('nova-results-grid'));
            container.querySelectorAll('[two-father]').forEach(wrapper => {
                if (wrapper.id !== 'rso' && !wrapper.classList.contains('nova-g-card') && wrapper.querySelector('.nova-g-card')) wrapper.classList.add('nova-layout-unwrap');
            });
        } else {
            container.classList.add('nova-results-grid');
            if (SITE_KEY === 'baidu') container.querySelectorAll(':scope > #double').forEach(wrapper => {
                wrapper.classList.add('nova-layout-unwrap');
                [...wrapper.children].forEach((card, i) => { classifyBaiduCard(card, i + 10); polishBaiduCard(card); });
            });
        }
        syncKnowledgePanel();
        syncSnippetClamps();
        syncMasonryGrid();
    }

    const layoutCSS = `
    html.nova-site-bing.nova-serp.nova-wide body #b_content,
    html.nova-site-baidu.nova-serp body #wrapper #container,
    html.nova-site-baidu.nova-serp body #wrapper_wrapper #container,
    html.nova-site-baidu.nova-serp body #container,
    html.nova-site-google.nova-serp body #main #rcnt,
    html.nova-site-google.nova-serp body #rcnt {
        display: block !important; width: min(1440px, 100%) !important;
        max-width: 1440px !important; min-width: 0 !important;
        margin: 0 auto !important; padding: 22px 24px 64px !important;
        float: none !important; transform: none !important; box-sizing: border-box !important;
    }
    html.nova-site-bing.nova-serp.nova-wide body #b_content > main,
    html.nova-site-baidu.nova-serp body #wrapper #content_left,
    html.nova-site-baidu.nova-serp body #wrapper_wrapper #content_left,
    html.nova-site-google.nova-serp body #main #rcnt #center_col,
    html.nova-site-google.nova-serp body #rcnt #center_col {
        width: 100% !important; max-width: none !important; min-width: 0 !important;
        float: none !important; margin: 0 !important; transform: none !important;
        left: auto !important; right: auto !important; box-sizing: border-box !important;
    }
    html.nova-site-baidu.nova-serp.nova-single body #container #content_left,
    html.nova-site-google.nova-serp.nova-single body #rcnt #center_col {
        width: min(760px, 100%) !important; margin-inline: auto !important;
    }
    html.nova-site-bing.nova-serp.nova-wide body #b_content > aside:not(.nova-kp-open),
    html.nova-site-bing.nova-serp.nova-wide body #b_context:not(.nova-kp-open),
    html.nova-site-baidu.nova-serp.nova-wide body #content_right,
    html.nova-site-google.nova-serp.nova-wide body #rhs:not(.nova-kp-open) { display: none !important; }
    #nova-kp-toggle-wrap { display: none; margin: 0 0 14px; grid-column: 1 / -1 !important; flex: 0 0 100% !important; }
    html.nova-serp.nova-has-kp:is(.nova-wide, .nova-mobile) #nova-kp-toggle-wrap { display: flex; justify-content: flex-end; }
    #nova-kp-toggle {
        font: 500 13px/1.4 var(--nova-font); color: var(--nova-text); background: var(--nova-card);
        border: 1px solid var(--nova-border); border-radius: var(--nova-radius-pill);
        min-height: 36px; padding: 6px 16px; cursor: pointer; box-shadow: var(--nova-shadow-card);
    }
    #nova-kp-toggle:hover { background: var(--nova-hover); }
    html.nova-serp.nova-has-kp .nova-kp-aside.nova-kp-open {
        display: block !important; width: 100% !important; max-width: 100% !important;
        margin: 0 0 20px !important; box-sizing: border-box !important;
    }
    @media (min-width: 1520px) {
        html.nova-serp.nova-has-kp.nova-wide #nova-kp-toggle-wrap { display: none !important; }
        html.nova-site-bing.nova-serp.nova-has-kp.nova-wide body #b_content,
        html.nova-site-google.nova-serp.nova-has-kp.nova-wide body #rcnt {
            display: grid !important; grid-template-columns: minmax(0, 1fr) 340px !important;
            gap: 24px !important; align-items: start !important; max-width: 1620px !important;
        }
        html.nova-site-bing.nova-serp.nova-has-kp.nova-wide body #b_content > aside.nova-kp-aside,
        html.nova-site-bing.nova-serp.nova-has-kp.nova-wide body #b_context.nova-kp-aside,
        html.nova-site-google.nova-serp.nova-has-kp.nova-wide body #rhs.nova-kp-aside {
            display: block !important; width: 100% !important; min-width: 0 !important; margin: 0 !important;
        }
    }

    html.nova-site-bing.nova-serp body #b_content #b_results.nova-results-grid,
    html.nova-site-baidu.nova-serp body #container #content_left.nova-results-grid,
    html.nova-site-google.nova-serp body #center_col #rso.nova-results-grid {
        display: grid !important; grid-template-columns: repeat(var(--nova-column-count), minmax(0, 1fr)) !important;
        grid-template-areas: none !important; grid-auto-flow: row !important; grid-auto-rows: auto !important;
        gap: 20px !important; align-items: start !important; justify-items: stretch !important;
        columns: auto !important; column-fill: balance !important;
        width: 100% !important; max-width: none !important; min-width: 0 !important;
        padding: 0 !important; margin: 0 !important; float: none !important;
        height: auto !important; transform: none !important; box-sizing: border-box !important;
    }
    html.nova-site-bing.nova-serp body #b_content #b_results.nova-results-grid.nova-masonry-active,
    html.nova-site-baidu.nova-serp body #container #content_left.nova-results-grid.nova-masonry-active,
    html.nova-site-google.nova-serp body #center_col #rso.nova-results-grid.nova-masonry-active {
        grid-auto-rows: 1px !important;
        row-gap: 0px !important;
        column-gap: 20px !important;
        grid-auto-flow: row !important;
    }
    html.nova-site-bing.nova-serp body #b_results.nova-results-grid:not(.nova-masonry-active) > li,
    html.nova-site-baidu.nova-serp body #content_left.nova-results-grid:not(.nova-masonry-active) .nova-bd-card,
    html.nova-site-google.nova-serp body #rso.nova-results-grid:not(.nova-masonry-active) .nova-g-card {
        grid-row: auto !important;
    }
    html.nova-site-bing.nova-serp body #b_results.nova-results-grid > li:not(.b_pag),
    html.nova-site-baidu.nova-serp body #content_left.nova-results-grid .nova-bd-card,
    html.nova-site-google.nova-serp body #rso.nova-results-grid .nova-g-card {
        grid-column: auto !important;
        align-self: start !important; width: 100% !important; min-width: 0 !important;
        max-width: 100% !important; min-height: 0 !important; height: auto !important;
        margin: 0 !important; float: none !important; box-sizing: border-box !important;
        overflow-wrap: anywhere;
    }

    /* 3-line default snippet clamp + expand button (#1). */
    html.nova-serp .nova-snippet-clamp:not(.is-expanded):not(.is-hover-expanded) {
        display: -webkit-box !important;
        -webkit-box-orient: vertical !important;
        -webkit-line-clamp: 3 !important;
        line-clamp: 3 !important;
        overflow: hidden !important;
        max-height: calc(1.65em * 3 + 2px) !important;
    }
    html.nova-serp .nova-snippet-clamp.is-expanded,
    html.nova-serp .nova-snippet-clamp.is-hover-expanded {
        display: block !important;
        -webkit-line-clamp: unset !important;
        line-clamp: unset !important;
        max-height: none !important;
        overflow: visible !important;
    }
    .nova-snippet-toggle {
        appearance: none; border: none; background: transparent;
        color: var(--nova-accent); font: 600 12px/1.4 var(--nova-font);
        padding: 2px 6px; margin: 4px 0 0 -6px; border-radius: var(--nova-radius-pill);
        cursor: pointer; display: inline-flex; align-items: center; gap: 3px;
    }
    .nova-snippet-toggle:hover {
        background: var(--nova-hover);
    }

    /* Result card thumbnails (#10): fixed 88x88, 12px radius, vertically centered on right with inner padding gap. */
    html.nova-site-bing.nova-serp body #b_results > li.b_algo:not(.nova-hero-card) :is(.b_caption, .b_imgcap_altitle):has(> :is(.cico, .b_imgcap_img, .mc_vtvc_th)) {
        display: flex !important;
        align-items: center !important;
        justify-content: space-between !important;
        gap: 16px !important;
    }
    html.nova-site-bing.nova-serp body #b_results > li.b_algo:not(.nova-hero-card) :is(.b_caption, .b_imgcap_altitle) > :is(.cico, .b_imgcap_img, .mc_vtvc_th) {
        order: 2 !important;
        flex: 0 0 88px !important;
        width: 88px !important;
        height: 88px !important;
        margin: 0 !important;
        padding: 0 !important;
        float: none !important;
        position: static !important;
        border-radius: 12px !important;
        overflow: hidden !important;
        background: var(--nova-inset) !important;
    }
    html.nova-site-bing.nova-serp body #b_results > li.b_algo:not(.nova-hero-card) :is(.b_caption, .b_imgcap_altitle) > :is(.cico, .b_imgcap_img, .mc_vtvc_th) img {
        width: 88px !important;
        height: 88px !important;
        max-width: none !important;
        object-fit: cover !important;
        border-radius: 12px !important;
        display: block !important;
    }
    html.nova-site-bing.nova-serp body #b_results > li.b_algo:not(.nova-hero-card) :is(.b_caption, .b_imgcap_altitle) > :not(.cico):not(.b_imgcap_img):not(.mc_vtvc_th) {
        flex: 1 1 auto !important;
        min-width: 0 !important;
    }
    html.nova-site-bing.nova-serp body #b_results > li.b_algo:not(.nova-hero-card) > .cico {
        float: right !important;
        width: 88px !important;
        height: 88px !important;
        margin: 4px 0 8px 16px !important;
        right: auto !important;
        position: relative !important;
        border-radius: 12px !important;
        overflow: hidden !important;
    }
    html.nova-site-bing.nova-serp body #b_results > li.b_algo:not(.nova-hero-card) > .cico img {
        width: 88px !important;
        height: 88px !important;
        object-fit: cover !important;
        border-radius: 12px !important;
    }
    html.nova-site-google.nova-serp body #rso .nova-g-card:not(.nova-g-ai) :is(.Z26q7c, .uhHOwf):has(img) {
        border-radius: 12px !important;
        overflow: hidden !important;
    }
    html.nova-site-google.nova-serp body #rso .nova-g-card:not(.nova-g-ai) :is(.Z26q7c, .uhHOwf) img {
        border-radius: 12px !important;
        object-fit: cover !important;
    }
    html.nova-site-bing.nova-serp body #b_content #b_results.nova-results-grid > li:not(#b_msg):not(#mfa_root):not(.b_pag) {
        width: 100% !important; max-width: 100% !important; min-width: 0 !important;
        height: auto !important; min-height: 0 !important; align-self: start !important;
        margin: 0 !important;
    }
    html.nova-site-google.nova-serp body #rso.nova-results-grid [two-child] {
        height: auto !important; min-height: 0 !important; grid-column: auto !important;
        background-color: transparent !important; box-shadow: none !important;
    }
    html.nova-site-google.nova-serp body #rso.nova-results-grid .nova-g-card[two-child] {
        background-color: var(--nova-card) !important; box-shadow: var(--nova-shadow-card) !important;
    }
    html.nova-site-bing.nova-serp body #b_content #b_results.nova-results-grid > li.nova-fullspan:not(#b_msg):not(#mfa_root),
    html.nova-site-bing.nova-serp body #b_results.nova-results-grid > :is(.nova-fullspan, .b_pag, #nova-pager-bar),
    html.nova-site-baidu.nova-serp body #content_left.nova-results-grid :is(.nova-fullspan, #rs, #rs_new, #page, #nova-pager-bar),
    html.nova-site-google.nova-serp body #rso.nova-results-grid .nova-g-card.nova-fullspan {
        grid-column: 1 / -1 !important;
    }
    html.nova-serp body .nova-results-grid .nova-layout-unwrap,
    html.nova-site-google.nova-serp body #rso.nova-results-grid > .nova-g-unwrap { display: contents !important; }
    html.nova-site-baidu.nova-serp body #page {
        width: auto !important; min-width: 0 !important; max-width: 100% !important;
        margin: 20px auto !important; text-align: center !important;
    }
    @media (max-width: 600px) {
        html.nova-site-bing.nova-serp.nova-wide body #b_content,
        html.nova-site-baidu.nova-serp body #wrapper #container,
        html.nova-site-baidu.nova-serp body #wrapper_wrapper #container,
        html.nova-site-baidu.nova-serp body #container,
        html.nova-site-google.nova-serp body #main #rcnt,
        html.nova-site-google.nova-serp body #rcnt { padding-inline: 14px !important; }
    }
    /* Suppress Google's desktop AI Mode left sidebar & reset left-rail page offsets (1.5.1). */
    html.nova-site-google.nova-serp:not(.nova-mobile) .O1wTmf,
    html.nova-site-google.nova-serp:not(.nova-mobile) body > [data-below-delight],
    html.nova-site-google.nova-serp:not(.nova-mobile) [data-aim-sidebar],
    html.nova-site-google.nova-serp:not(.nova-mobile) body > div > div:has(> div[jsaction*="aimOpenThreadsView"]),
    html.nova-site-google.nova-serp:not(.nova-mobile) body > div:has(> [jsaction*="aimOpenThreadsView"]),
    html.nova-site-google.nova-serp:not(.nova-mobile) .nova-g-left-rail-hidden {
        display: none !important;
        transition: none !important;
    }
    html.nova-site-google.nova-serp:not(.nova-mobile) body,
    html.nova-site-google.nova-serp:not(.nova-mobile) body .plsC5e,
    html.nova-site-google.nova-serp:not(.nova-mobile) body > div:has(> div > div[jsaction*="aimOpenThreadsView"]),
    html.nova-site-google.nova-serp:not(.nova-mobile) .nova-g-left-rail-offset-reset {
        margin-left: 0 !important;
        padding-left: 0 !important;
        transition: none !important;
    }
    html.nova-site-google.nova-serp:not(.nova-mobile) body div[style*="z-index"]:has(> #searchform) {
        left: 0 !important;
        margin-left: 0 !important;
    }
    html.nova-site-google.nova-serp:not(.nova-mobile) body :is(#rcnt .M8OgIe, #rcnt #taw, #rcnt #topstuff) {
        margin-left: 0 !important;
    }
    @media (min-width: 980px) {
        html.nova-site-google.nova-serp:not(.nova-mobile) body:has([data-below-delight], .O1wTmf, .nova-g-left-rail-hidden) #searchform .logo:has(a, img, svg) {
            display: inline-flex !important;
            align-items: center !important;
        }
    }
    `;

    let observedBaiduHeader = null, baiduHeaderResizeObserver = null;
    function syncBaiduHeaderMetrics() {
        const head = observedBaiduHeader;
        if (!head?.isConnected) return;
        const root = document.documentElement, height = Math.ceil(head.getBoundingClientRect().height);
        const value = height + 'px';
        if (height >= 40 && height < 1000 && root.style.getPropertyValue('--nova-bd-head-h') !== value) root.style.setProperty('--nova-bd-head-h', value);
        const visibleHeight = window.visualViewport?.height || innerHeight;
        root.classList.toggle('nova-bd-header-inflow', isPhoneViewport() && (visibleHeight < 500 || height > visibleHeight * .35));
    }
    function observeBaiduHeader(head) {
        if (observedBaiduHeader !== head) {
            baiduHeaderResizeObserver?.disconnect();
            observedBaiduHeader = head;
            if (head && typeof ResizeObserver === 'function') {
                baiduHeaderResizeObserver = new ResizeObserver(syncBaiduHeaderMetrics);
                baiduHeaderResizeObserver.observe(head);
            }
        }
        syncBaiduHeaderMetrics();
    }
    // Keep the engine's actual nodes and handlers; repair layout boxes and text-only logo fallback.
    function repairBaiduHeader() {
        if (SITE_KEY !== 'baidu') return;
        const head = document.getElementById('head');
        observeBaiduHeader(head);
        if (!head) return;
        const inputArea = head.querySelector('.chat-input-anchor') || head.querySelector('#form');
        if (inputArea) {
            head.querySelectorAll('.nova-bd-searchbox').forEach(box => {
                if (box !== inputArea) box.classList.remove('nova-bd-searchbox');
            });
            inputArea.classList.add('nova-bd-searchbox');
        }
        const logo = head.querySelector('#result_logo, .result_logo');
        if (logo) {
            const imgs = [...logo.querySelectorAll('img')];
            const hasNativeGraphic = imgs.length > 0 || Boolean(logo.querySelector('svg:not(.nova-bd-logo-svg)'));
            if (hasNativeGraphic) {
                logo.classList.add('nova-bd-logo-graphic');
                logo.classList.remove('nova-bd-logo-vector');
                logo.querySelector('.nova-bd-logo-svg')?.remove();
                // Keep only one visible native logo image if Baidu ships light+dark duplicates.
                if (imgs.length > 1) {
                    imgs.forEach((img, idx) => img.classList.toggle('nova-bd-logo-dup', idx > 0));
                }
            } else if (!logo.querySelector('.nova-bd-logo-svg')) {
                logo.classList.add('nova-bd-logo-vector');
                logo.classList.remove('nova-bd-logo-graphic');
                const label = (logo.textContent || '百度').trim() || '百度';
                logo.textContent = '';
                logo.insertAdjacentHTML('afterbegin',
                    `<svg class="nova-bd-logo-svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.2 4.2"/><circle cx="9.2" cy="9.5" r="1" fill="currentColor" stroke="none"/><circle cx="12.8" cy="9.5" r="1" fill="currentColor" stroke="none"/><path d="M9.2 13c.5.7 1.1 1 1.8 1s1.3-.3 1.8-1"/></svg><span class="nova-bd-logo-text">${label.replace(/[<>&"]/g, '')}</span>`
                );
            }
        }
        syncBaiduHeaderMetrics();
    }

    const baiduRepairCSS = `
    html.nova-site-baidu.nova-serp body,
    html.nova-site-baidu.nova-serp body :is(#wrapper, #wrapper_wrapper, .pc-fresh-wrapper, .wrapper_new) {
        margin-inline: 0 !important;
        padding-inline: 0 !important;
        left: 0 !important;
        right: 0 !important;
        min-width: 0 !important;
        max-width: 100% !important;
        width: 100% !important;
        transform: none !important;
        box-sizing: border-box !important;
    }
    html.nova-site-baidu.nova-serp body #head,
    html.nova-site-baidu.nova-serp body #wrapper #head,
    html.nova-site-baidu.nova-serp body .wrapper_new #head,
    html.nova-site-baidu.nova-serp body #head.fix-head,
    html.nova-site-baidu.nova-serp body #head.head-min-width-1200 {
        position: fixed !important; inset: 0 0 auto 0 !important;
        left: 0 !important; right: 0 !important; top: 0 !important;
        transform: none !important; min-width: 0 !important; width: 100% !important;
        height: auto !important; min-height: 72px !important; max-height: none !important;
        display: flex !important; align-items: center !important; justify-content: center !important;
        flex-wrap: wrap !important; gap: 12px 18px !important;
        padding: 12px 28px !important; margin: 0 !important; box-sizing: border-box !important;
        z-index: 1000 !important; animation: none !important;
    }
    html.nova-site-baidu.nova-serp body #head :is(.head_wrapper, .s_form, .s_form_wrapper),
    html.nova-site-baidu.nova-serp body #head .s_form_wrapper > div:has(#result_logo, .result_logo) {
        display: contents !important; transform: none !important; animation: none !important;
    }
    @media (min-width: 701px) {
        html.nova-site-baidu.nova-serp body #head,
        html.nova-site-baidu.nova-serp body #wrapper #head,
        html.nova-site-baidu.nova-serp body .wrapper_new #head,
        html.nova-site-baidu.nova-serp body #head.head-min-width-1200 {
            display: grid !important;
            grid-template-columns: minmax(96px, 1fr) minmax(320px, var(--nova-search-max-w, 720px)) minmax(96px, 1fr) !important;
            align-items: center !important;
            justify-content: stretch !important;
            column-gap: 18px !important; row-gap: 0 !important;
            flex-wrap: nowrap !important;
        }
        html.nova-site-baidu.nova-serp body #head :is(#result_logo, .result_logo) {
            grid-column: 1 !important; grid-row: 1 !important;
            justify-self: start !important;
        }
        html.nova-site-baidu.nova-serp body #head .head_wrapper .chat-input-anchor,
        html.nova-site-baidu.nova-serp body #head .chat-input-anchor,
        html.nova-site-baidu.nova-serp body #head #form:not(.chat-input-anchor *) {
            grid-column: 2 !important; grid-row: 1 !important;
            width: 100% !important; max-width: var(--nova-search-max-w, 720px) !important;
            min-width: 0 !important; justify-self: center !important;
        }
        html.nova-site-baidu.nova-serp body #head #u,
        html.nova-site-baidu.nova-serp body #head .head_wrapper #u {
            grid-column: 3 !important; grid-row: 1 !important;
            justify-self: end !important; flex-wrap: nowrap !important; white-space: nowrap !important;
        }
    }
    @media (min-width: 701px) and (max-width: 1080px) {
        html.nova-site-baidu.nova-serp body #head,
        html.nova-site-baidu.nova-serp body #wrapper #head,
        html.nova-site-baidu.nova-serp body #head.head-min-width-1200 {
            grid-template-columns: auto minmax(260px, 1fr) auto !important;
        }
    }
    html.nova-site-baidu.nova-serp body #head :is(#result_logo, .result_logo) {
        position: static !important; inset: auto !important; left: auto !important; top: auto !important;
        transform: none !important; order: 1 !important;
        flex: 0 0 auto !important; width: auto !important; min-width: 78px !important; max-width: 124px !important;
        height: 40px !important; margin: 0 !important; padding: 0 4px !important;
        display: inline-flex !important; align-items: center !important; gap: 7px !important;
        color: var(--nova-text) !important; text-decoration: none !important; overflow: visible !important;
    }
    html.nova-site-baidu.nova-serp body #head :is(#result_logo, .result_logo) img {
        max-width: 104px !important; max-height: 32px !important; width: auto !important; height: auto !important;
        object-fit: contain !important; display: block !important; margin: 0 !important;
    }
    html.nova-site-baidu.nova-serp body #head :is(#result_logo, .result_logo) img.nova-bd-logo-dup {
        display: none !important;
    }
    html.nova-site-baidu.nova-serp body #head :is(#result_logo, .result_logo).nova-bd-logo-vector {
        color: var(--nova-text) !important;
        font: 600 17px/1 var(--nova-font) !important;
        letter-spacing: 0.02em !important;
    }
    html.nova-site-baidu.nova-serp body #head :is(#result_logo, .result_logo) .nova-bd-logo-svg {
        color: var(--nova-accent) !important;
        flex-shrink: 0 !important;
    }
    html.nova-site-baidu.nova-serp body #head .head_wrapper .chat-input-anchor,
    html.nova-site-baidu.nova-serp body #head .chat-input-anchor,
    html.nova-site-baidu.nova-serp body #head #form:not(.chat-input-anchor *) {
        position: relative !important; inset: auto !important; left: auto !important; top: auto !important;
        transform: none !important; order: 2 !important;
        flex: 1 1 420px !important; width: 100% !important;
        min-width: 0 !important; max-width: var(--nova-search-max-w, 720px) !important; height: auto !important;
        margin: 0 !important; box-sizing: border-box !important;
    }
    html.nova-site-baidu.nova-serp body #head #form.nova-bd-searchbox,
    html.nova-site-baidu.nova-serp body #head .chat-input-anchor #form {
        display: flex !important; align-items: center !important; flex-wrap: nowrap !important;
        gap: 8px !important; width: 100% !important; max-width: none !important;
        min-height: 48px !important; padding: 4px 6px 4px 18px !important; box-sizing: border-box !important;
    }
    html.nova-site-baidu.nova-serp body #head .chat-input-anchor #form,
    html.nova-site-baidu.nova-serp body #head .nova-bd-searchbox :is(form, div, span):not(.nova-bd-submit):not(#su):not(#chat-submit-button):not(.s_btn):not([class*="submit"]) {
        background: transparent !important; background-color: transparent !important;
        background-image: none !important; border: none !important; box-shadow: none !important;
    }
    html.nova-site-baidu.nova-serp body #head .nova-bd-searchbox .s_ipt_wr {
        flex: 1 1 auto !important; width: auto !important; min-width: 0 !important;
        display: flex !important; align-items: center !important; height: auto !important;
        margin: 0 !important; padding: 0 !important;
    }
    html.nova-site-baidu.nova-serp body #head .nova-bd-searchbox .s_btn_wr {
        flex: 0 0 auto !important; width: auto !important; height: auto !important;
        margin: 0 !important; padding: 0 !important; display: inline-flex !important; align-items: center !important;
    }
    html.nova-site-baidu.nova-serp body #head .nova-bd-searchbox :is(#kw, input[type="text"], textarea) {
        flex: 1 1 auto !important; width: 100% !important;
        background: transparent !important; background-color: transparent !important; border: none !important; outline: none !important;
        box-shadow: none !important; color: var(--nova-text) !important; caret-color: var(--nova-accent) !important;
        font-family: var(--nova-font) !important; font-size: 16px !important;
        line-height: 24px !important; min-width: 0 !important; margin: 0 !important; padding: 6px 0 !important; box-sizing: border-box !important;
    }
    html.nova-site-baidu.nova-serp body #head .nova-bd-searchbox textarea {
        resize: none !important; min-height: 38px !important; max-height: 144px !important;
        padding: 7px 0 !important;
    }
    html.nova-site-baidu.nova-serp body #head .nova-bd-submit,
    html.nova-site-baidu.nova-serp body #head #su,
    html.nova-site-baidu.nova-serp body #head #chat-submit-button {
        flex: 0 0 auto !important;
        display: inline-flex !important; align-items: center !important; justify-content: center !important;
        width: auto !important; min-width: 88px !important; height: 36px !important;
        padding: 0 18px !important; margin: 0 !important;
        border-radius: var(--nova-radius-pill) !important;
        background: var(--nova-accent-soft) !important;
        background-color: var(--nova-accent-soft) !important;
        background-image: none !important;
        color: var(--nova-on-accent-soft) !important;
        border: 1px solid rgba(var(--nova-accent-rgb), 0.35) !important;
        font: 600 13.5px/1 var(--nova-font) !important;
        white-space: nowrap !important; text-indent: 0 !important; overflow: visible !important;
        box-sizing: border-box !important; cursor: pointer !important;
    }
    html.nova-site-baidu.nova-serp body #head :is(.nova-bd-submit, #su, #chat-submit-button):hover {
        background-color: rgba(var(--nova-accent-rgb), 0.24) !important;
    }
    html.nova-site-baidu.nova-serp body #head #chat-input-main {
        position: relative !important; inset: auto !important; transform: none !important;
        width: 100% !important; min-width: 0 !important; max-width: 100% !important;
        background: transparent !important; box-shadow: none !important; border: none !important;
    }
    html.nova-site-baidu.nova-serp body #head #u,
    html.nova-site-baidu.nova-serp body #head .head_wrapper #u {
        position: static !important; inset: auto !important; transform: none !important;
        order: 3 !important; flex: 0 1 auto !important; max-width: 100% !important;
        margin: 0 !important; padding: 0 !important; height: auto !important; gap: 8px !important;
        display: flex !important; flex-wrap: wrap !important; align-items: center !important; justify-content: flex-end !important;
    }
    html.nova-site-baidu.nova-serp body #head #u > :is(a, span, div) {
        border-color: var(--nova-card-line) !important;
    }
    html.nova-site-baidu.nova-serp body #head #u :is(#s-top-loginbtn, .s-top-login-btn, a[name="tj_login"], a[href*="passport.baidu.com"]) {
        background: var(--nova-accent-soft) !important; background-color: var(--nova-accent-soft) !important;
        color: var(--nova-on-accent-soft) !important; border: 1px solid rgba(var(--nova-accent-rgb), 0.35) !important;
        border-radius: var(--nova-radius-pill) !important; padding: 6px 16px !important; font-weight: 600 !important;
    }
    html.nova-site-baidu.nova-serp body #s_tab {
        position: static !important; inset: auto !important; transform: none !important;
        width: 100% !important; min-width: 0 !important; max-width: 100% !important;
        height: auto !important; margin: 0 !important;
        padding: calc(var(--nova-bd-head-h, 76px) + 12px) 16px 12px !important;
        box-sizing: border-box !important; clear: both !important;
        display: flex !important; flex-direction: row !important;
        flex-wrap: wrap !important; align-items: center !important; justify-content: center !important;
    }
    html.nova-site-baidu.nova-serp body :is(#wrapper, #wrapper_wrapper) {
        min-width: 0 !important; max-width: 100% !important; transform: none !important;
    }
    /* Override scoped Baidu COS palette tokens directly on result containers so modern AI+/Baike cards never stay white in dark mode. */
    html.nova-site-baidu.nova-serp body #content_left,
    html.nova-site-baidu.nova-serp body #content_left :is(.c-container, .result, .result-op, .nova-bd-card, [class*="cos-"]) {
        --cos-color-bg-page: var(--nova-canvas) !important;
        --cos-color-bg-primary: var(--nova-card) !important;
        --cos-color-bg-card: var(--nova-card) !important;
        --cos-color-bg-secondary: var(--nova-inset) !important;
        --cos-color-bg-dent: var(--nova-hover) !important;
        --cos-color-text: var(--nova-text) !important;
        --cos-color-text-primary: var(--nova-text) !important;
        --cos-color-text-minor: var(--nova-muted) !important;
        --cos-color-text-link: var(--nova-accent) !important;
        --cos-color-border-minor: var(--nova-card-line) !important;
    }
    html.nova-site-baidu.nova-serp body #container #content_left .nova-bd-card,
    html.nova-site-baidu.nova-serp body #container #content_left > #double > :is(.c-container, .result, .result-op),
    html.nova-site-baidu.nova-serp body #container #content_left > .c-container,
    html.nova-site-baidu.nova-serp body #container #content_left > .result,
    html.nova-site-baidu.nova-serp body #container #content_left > .result-op {
        background-color: var(--nova-card) !important;
        color: var(--nova-text) !important; height: auto !important; min-height: 0 !important;
        max-height: none !important; align-self: start !important; position: relative !important;
        top: auto !important; bottom: auto !important; transform: none !important;
    }
    html.nova-site-baidu.nova-serp body #container #content_left .nova-bd-card :is(.cos-card, .c-border, .c-group-wrapper, [class*="card-wrap"], [class*="card-container"], [class*="bg-white"], [class*="content-wrap"], [class*="ai-card"]) {
        background-color: transparent !important; background-image: none !important; box-shadow: none !important;
    }
    html.nova-site-baidu.nova-serp body :is([class*="side-bar"], [class*="c-floating"], .c-tool-bar) {
        background-color: var(--nova-card) !important; color: var(--nova-text) !important; border-color: var(--nova-card-line) !important;
    }
    /* AC's h3[class*=title] has a hard-coded #f8f8f8 strip. Reset that
       heading surface explicitly; swapping root palette variables cannot fix it. */
    html.nova-site-baidu.nova-serp body #container #content_left .nova-bd-card :is(h3, .t, .c-title),
    html.nova-site-baidu.nova-serp body #container #content_left .nova-bd-card :is(h3, .t, .c-title) a,
    html.nova-site-baidu.nova-serp body #container #content_left .nova-bd-card :is(h3, .t, .c-title) :is(span, em, strong),
    html.nova-site-baidu.nova-serp body #container #content_left .nova-bd-card h3 ~ span {
        background: transparent !important; background-image: none !important;
        box-shadow: none !important; border-top: none !important;
        margin-left: 0 !important; margin-right: 0 !important;
        padding-left: 0 !important; padding-right: 0 !important;
    }
    html.nova-site-baidu.nova-serp body #container #content_left .nova-bd-card :is(p, div, span, section, article, li, cite, small, td, th):not(.c-tag, .cos-tag, .c-text) {
        color: inherit !important;
    }
    html.nova-site-baidu.nova-serp body #container #content_left .nova-bd-card :is(.c-abstract, .c-color-gray, .c-color-gray2, .cos-color-text-minor) {
        color: var(--nova-muted) !important;
    }
    html.nova-site-baidu.nova-serp body #container #content_left .nova-bd-card a { color: var(--nova-accent) !important; }
    html.nova-site-baidu.nova-serp body #container #content_left .nova-bd-card h3 a { color: var(--nova-title) !important; }
    html.nova-site-baidu.nova-serp body #container #content_left .nova-bd-card :is(.c-row, .c-group-wrapper, [class*="content-wrapper"]) {
        min-width: 0 !important; max-width: 100% !important;
    }
    html.nova-site-baidu.nova-serp body #container #content_left .nova-bd-card img { max-width: 100% !important; }
    html.nova-site-baidu.nova-serp body #container :is(#rs, #rs_new, #searchTag, [tpl="app/search-tag"]) {
        color: var(--nova-text) !important; background-color: var(--nova-card) !important;
        border-color: var(--nova-card-line) !important; max-width: 100% !important;
    }
    html.nova-site-baidu.nova-serp body #container :is(#rs, #rs_new, #searchTag, [tpl="app/search-tag"]) :is(a, td, .c-gap-right, .c-gap-bottom) {
        color: var(--nova-text) !important; background-color: var(--nova-hover) !important;
        border-radius: 12px !important;
    }
    @media (max-width: 700px) {
        html.nova-site-baidu.nova-serp body #head { padding: 10px 14px !important; gap: 8px 12px !important; }
        html.nova-site-baidu.nova-serp body #head #result_logo { flex-basis: 68px !important; width: 68px !important; }
        html.nova-site-baidu.nova-serp body #head #result_logo img { max-width: 68px !important; }
        html.nova-site-baidu.nova-serp body #head .chat-input-anchor,
        html.nova-site-baidu.nova-serp body #head #form { flex-basis: calc(100% - 90px) !important; }
        html.nova-site-baidu.nova-serp body #head #u { flex-basis: 100% !important; }
    }
    `;

    function isNativeMobilePage() { return SITE_KEY === 'baidu' && location.hostname === 'm.baidu.com'; }

    function isNativeBingPage() {
        if (SITE_KEY !== 'bing') return false;
        // At document-start the viewport meta and header may not exist yet.
        // Constrain touch-loading guard to phone/compact widths so Windows
        // touchscreen laptops do not flash mobile styling before #b_header parses.
        const parsingTouchPage = document.readyState === 'loading' && !document.getElementById('b_header') && matchMedia('(pointer: coarse)').matches && innerWidth <= 820;
        return parsingTouchPage || (isPhoneViewport() && !!document.querySelector('#b_header #tallhead, #b_header #mob_phead, #mob_phead'));
    }

    // Responsive layout is viewport/input driven, never a forced desktop user-agent.
    function isPhoneViewport() {
        return isNativeMobilePage() || innerWidth <= 700 || (matchMedia('(pointer: coarse)').matches && innerWidth <= 1100 && innerHeight <= 600);
    }

    let mobileViewportFrame = null;
    function syncMobileViewport() {
        mobileViewportFrame = null;
        const root = document.documentElement;
        const viewport = window.visualViewport;
        const height = Math.max(1, Math.round(viewport?.height || innerHeight));
        const bottom = Math.max(0, Math.round(innerHeight - height - (viewport?.offsetTop || 0)));
        const set = (key, value) => { if (root.style.getPropertyValue(key) !== value) root.style.setProperty(key, value); };
        set('--nova-visual-height', height + 'px');
        set('--nova-viewport-bottom', bottom + 'px');
        const focused = document.activeElement;
        const editing = focused?.matches('textarea, input:not([type="button"]):not([type="submit"]):not([type="checkbox"]), [contenteditable="true"]');
        if (SITE_KEY === 'baidu' && !isNativeMobilePage()) syncBaiduHeaderMetrics();
        root.classList.toggle('nova-search-keyboard', isPhoneViewport() && bottom > 100 && !!editing && !focused.closest('#nova-panel'));
    }
    function queueMobileViewport() {
        if (mobileViewportFrame === null) mobileViewportFrame = requestAnimationFrame(syncMobileViewport);
    }
    function startMobileViewport() {
        syncMobileViewport();
        window.visualViewport?.addEventListener('resize', queueMobileViewport, {passive: true});
        window.visualViewport?.addEventListener('scroll', queueMobileViewport, {passive: true});
        window.addEventListener('resize', queueMobileViewport, {passive: true});
        document.addEventListener('focusin', queueMobileViewport);
        document.addEventListener('focusout', queueMobileViewport);
    }

    function syncNativeMobileSurfaces() {
        const root = document.querySelector(adapter.resultsSelector);
        if (!root) return;
        if (isNativeMobilePage()) root.classList.add('nova-native-results');
        if (SITE_KEY === 'google' && root.id === 'rso' && !document.getElementById('center_col')) root.classList.add('nova-mobile-google-grid');
        if (isNativeMobilePage() || root.classList.contains('nova-mobile-google-grid')) {
            const search = document.querySelector('form input[name="word"], form input[name="wd"], form input[name="q"], form textarea[name="q"]');
            search?.closest('form')?.classList.add('nova-native-search');
        }
    }

    const mobileCSS = `
    html.nova-serp { --nova-visual-height: 100dvh; --nova-viewport-bottom: 0px; }
    /* A finger can activate the whole label, rather than its small checkbox. */
    @media (pointer: coarse) {
        #nova-fab { width: 48px; height: 48px; }
        #nova-panel select { min-height: 48px; font-size: 16px; }
        #nova-panel button, #nova-panel #nova-close, #nova-pager-btn { min-height: 44px; min-width: 44px; }
        #nova-panel .nova-toggle { min-height: 48px; }
        #nova-panel input[type="checkbox"] { width: 24px; height: 24px; }
    }
    html.nova-mobile.nova-serp body { min-width: 0 !important; }
    html.nova-mobile.nova-serp #nova-fab {
        width: 48px; height: 48px;
        right: calc(12px + env(safe-area-inset-right, 0px));
        bottom: calc(16px + env(safe-area-inset-bottom, 0px) + var(--nova-viewport-bottom));
        touch-action: manipulation;
    }
    html.nova-mobile.nova-serp.nova-search-keyboard #nova-fab { visibility: hidden; }
    html.nova-mobile.nova-serp #nova-panel {
        right: calc(12px + env(safe-area-inset-right, 0px));
        bottom: calc(12px + env(safe-area-inset-bottom, 0px) + var(--nova-viewport-bottom));
        width: calc(100% - 24px - env(safe-area-inset-left, 0px) - env(safe-area-inset-right, 0px));
        max-width: 460px;
        max-height: min(calc(100dvh - 24px - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px)),
            calc(var(--nova-visual-height) - 24px - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px)));
        padding: 16px; overflow: auto; overscroll-behavior: contain; font-size: 15px;
        scroll-padding-block: 80px 16px;
    }
    html.nova-mobile.nova-serp #nova-panel header {
        position: sticky; top: 0; z-index: 1; margin-bottom: 12px; padding-bottom: 10px;
        background: var(--nova-card); border-bottom: 1px solid var(--nova-border);
    }
    html.nova-mobile.nova-serp #nova-panel :is(select, button) { font-size: 16px; min-height: 44px; }
    html.nova-mobile.nova-serp #nova-panel select { height: 48px; }
    html.nova-mobile.nova-serp #nova-panel #nova-close { width: 44px; height: 44px; flex-shrink: 0; }
    html.nova-mobile.nova-serp #nova-panel .nova-toggle { min-height: 48px; }
    html.nova-mobile.nova-serp #nova-panel input[type="checkbox"] { width: 24px; height: 24px; }
    html.nova-mobile.nova-serp #nova-panel footer button { width: 100%; }
    html.nova-mobile.nova-serp :is(#nova-fab, #nova-close, #nova-reset, #nova-pager-btn) { touch-action: manipulation; }

    html.nova-mobile.nova-serp body :is(#b_results > li.b_algo, #b_results > li.b_ans, #content_left .nova-bd-card, .nova-g-card, .nova-g-ai-standalone) {
        padding: 16px !important; line-height: 1.65 !important; overflow-wrap: anywhere;
    }
    html.nova-mobile.nova-serp body :is(#b_results > li.b_algo h2 a, #content_left .nova-bd-card h3 a, .nova-g-card h3) {
        font-size: 18px !important; line-height: 1.5 !important;
    }
    html.nova-mobile.nova-serp body :is(#b_results .b_caption p, #content_left .c-abstract, .nova-g-card p) { font-size: 15px !important; }
    html.nova-mobile.nova-serp body :is(#b_context:not(.nova-kp-open), #content_right, #rhs:not(.nova-kp-open)) { display: none !important; }
    html.nova-mobile.nova-serp body :is(#b_results, #content_left, #rso) img { max-width: 100% !important; height: auto; }
    html.nova-mobile.nova-serp:not(.nova-native-mobile) body :is(#b_results .b_pag, #page, #botstuff [role="navigation"]) a {
        display: inline-flex; align-items: center; justify-content: center; min-width: 44px; min-height: 44px; padding: 6px 10px;
        box-sizing: border-box; touch-action: manipulation;
    }
    html.nova-mobile.nova-serp body :is(#sb_form input, #searchform input[name="q"], #searchform textarea[name="q"]) {
        font-size: 16px !important;
    }
    html.nova-mobile.nova-site-bing.nova-serp body #b_content,
    html.nova-mobile.nova-site-bing.nova-serp body#bpage #b_content { background: var(--nova-canvas) !important; }
    html.nova-mobile.nova-site-bing.nova-serp body#bpage #nova-fab { bottom: calc(80px + env(safe-area-inset-bottom, 0px) + var(--nova-viewport-bottom)); }
    html.nova-mobile.nova-site-bing.nova-serp body#bpage #b_tween { background: var(--nova-canvas) !important; color: var(--nova-muted) !important; }
    html.nova-mobile.nova-site-bing.nova-serp body #mHamburger { min-width: 44px !important; min-height: 44px !important; }
    html.nova-mobile.nova-site-bing.nova-serp body .b_scopebar { height: auto !important; min-height: 44px !important; }
    html.nova-mobile.nova-site-bing.nova-serp body#bpage .b_scopebar li.b_active:not(:has(a)) { display: inline-flex !important; align-items: center !important; min-height: 44px !important; padding: 0 14px !important; color: var(--nova-text) !important; border: 1px solid transparent !important; border-radius: var(--nova-radius-pill) !important; background: linear-gradient(var(--nova-search), var(--nova-search)) padding-box, var(--nova-rim-gradient) border-box !important; }
    html.nova-mobile.nova-site-bing.nova-serp body #b_header {
        grid-template-columns: minmax(0, 1fr) auto !important;
        gap: 8px !important; padding: 10px 12px !important;
    }
    html.nova-mobile.nova-site-bing.nova-serp body #b_header #est_switch {
        grid-row: 1 !important; grid-column: 1 !important; justify-self: start !important;
        min-width: 0 !important; max-width: 100% !important; margin: 0 !important;
    }
    html.nova-mobile.nova-site-bing.nova-serp body #b_header #id_h {
        grid-row: 1 !important; grid-column: 2 !important; position: static !important;
        inset: auto !important; margin: 0 !important; min-width: 0 !important; max-width: 100% !important;
    }
    html.nova-mobile.nova-site-bing.nova-serp body #sb_form #sb_search { min-width: 44px !important; min-height: 44px !important; }
    html.nova-mobile.nova-site-bing.nova-serp body #b_header #sb_form {
        grid-row: 2 !important; grid-column: 1 / -1 !important;
        width: 100% !important; max-width: 100% !important; min-width: 0 !important; margin: 0 !important;
    }
    html.nova-mobile.nova-site-bing.nova-serp body #b_header .b_scopebar {
        grid-row: 3 !important; grid-column: 1 / -1 !important;
        width: 100% !important; min-width: 0 !important; margin: 0 !important; padding: 0 !important;
    }
    html.nova-mobile.nova-site-bing.nova-serp body #b_header :is(#est_switch a, #id_h > a, .b_scopebar a) {
        min-height: 44px !important; display: inline-flex !important; align-items: center !important;
        box-sizing: border-box !important;
    }
    html.nova-mobile.nova-site-bing.nova-serp body #b_header .b_scopebar ul,
    html.nova-mobile.nova-site-google.nova-serp body .rQTE8b {
        display: flex !important; align-items: center !important; flex-wrap: nowrap !important; justify-content: flex-start !important;
        max-width: 100% !important; min-width: 0 !important; overflow-x: auto !important;
        gap: 4px !important; scrollbar-width: thin; overscroll-behavior-x: contain;
    }
    html.nova-mobile.nova-site-bing.nova-serp body #b_header .b_scopebar ul { margin: 0 !important; padding: 0 !important; }
    html.nova-mobile.nova-site-bing.nova-serp body.b_pinhead #b_header { height: auto !important; min-height: 60px !important; padding: 8px 12px !important; }
    html.nova-mobile.nova-site-bing.nova-serp body.b_pinhead #b_header #sb_form { grid-row: 1 !important; grid-column: 1 !important; }
    html.nova-mobile.nova-site-bing.nova-serp body.b_pinhead #b_header #id_h { grid-row: 1 !important; grid-column: 2 !important; }
    html.nova-mobile.nova-site-google.nova-serp body .rQTE8b > * { flex-shrink: 0 !important; }
    html.nova-mobile.nova-site-google.nova-serp body .rQTE8b a { display: inline-flex !important; align-items: center !important; flex-shrink: 0 !important; min-height: 44px !important; padding-inline: 14px !important; box-sizing: border-box !important; }
    html.nova-mobile.nova-site-google.nova-serp body #searchform :is(.RNNXgb, .A8SBwf) { min-width: 0 !important; max-width: 100% !important; }
    html.nova-mobile.nova-site-google.nova-serp body #searchform .RNNXgb { min-height: 48px !important; }

    /* Phone header: brand/menu share one row; the full-width search field gets
       its own row. Keep native elements, click handlers and search submission. */
    html.nova-mobile.nova-site-baidu.nova-serp body #head {
        display: grid !important; grid-template-columns: minmax(0, 1fr) auto !important;
        gap: 8px 12px !important; padding: 8px 12px !important; min-height: 0 !important;
    }
    html.nova-mobile.nova-site-baidu.nova-serp body #head #result_logo {
        grid-column: 1 !important; grid-row: 1 !important; justify-self: start !important;
        width: 68px !important; height: 32px !important; margin: 0 !important;
    }
    html.nova-mobile.nova-site-baidu.nova-serp body #head #u {
        grid-column: 2 !important; grid-row: 1 !important; min-height: 44px !important;
        max-width: 100% !important; align-items: center !important; gap: 4px !important;
    }
    html.nova-mobile.nova-site-baidu.nova-serp body #head #u a { min-height: 44px !important; display: inline-flex !important; align-items: center !important; padding-inline: 8px !important; }
    html.nova-mobile.nova-site-baidu.nova-serp body #head .chat-input-anchor,
    html.nova-mobile.nova-site-baidu.nova-serp body #head #form {
        grid-column: 1 / -1 !important; grid-row: 2 !important;
        width: 100% !important; min-width: 0 !important; max-width: 100% !important; margin: 0 !important;
    }
    html.nova-mobile.nova-site-baidu.nova-serp body #head :is(.nova-bd-submit, #su, #chat-submit-button) { min-height: 44px !important; min-width: 64px !important; }
    html.nova-mobile.nova-site-baidu.nova-serp body #s_tab {
        flex-wrap: nowrap !important; justify-content: flex-start !important;
        overflow-x: auto !important; gap: 4px !important; scrollbar-width: thin;
        overscroll-behavior-x: contain;
    }
    html.nova-mobile.nova-site-baidu.nova-serp body #s_tab .s_tab_inner { display: flex !important; flex-wrap: nowrap !important; justify-content: flex-start !important; width: max-content !important; max-width: none !important; }
    html.nova-mobile.nova-site-baidu.nova-serp.nova-bd-header-inflow body #head { position: relative !important; inset: auto !important; }
    html.nova-mobile.nova-site-baidu.nova-serp.nova-bd-header-inflow body #s_tab { padding-top: 8px !important; }
    html.nova-mobile.nova-site-baidu.nova-serp body #s_tab :is(a, b, .cur-tab) { flex-shrink: 0 !important; min-height: 44px !important; height: auto !important; padding-block: 8px !important; box-sizing: border-box !important; }
    /* Native mobile surfaces keep their real IDs and loading/navigation.
       In particular, m.baidu.com #page is a whole page, not desktop pagination. */
    html.nova-native-mobile.nova-serp body :is(#page, #page-bd) {
        width: 100% !important; max-width: 100% !important; min-width: 0 !important;
        background-color: var(--nova-canvas) !important; color: var(--nova-text) !important;
    }
    html.nova-native-mobile.nova-serp body #page #page-bd #results.nova-native-results,
    html.nova-site-google.nova-serp body #rso.nova-mobile-google-grid {
        display: grid !important; grid-template-columns: repeat(var(--nova-column-count), minmax(0, 1fr)) !important;
        align-items: start !important; gap: 14px !important; min-width: 0 !important;
        width: calc(100% - 24px) !important; max-width: 760px !important;
        margin: 16px auto 72px !important; padding: 0 !important; box-sizing: border-box !important;
    }
    html.nova-native-mobile.nova-serp body .nova-native-results .nova-bd-card,
    html.nova-site-google.nova-serp body .nova-mobile-google-grid .nova-g-card {
        min-width: 0 !important; max-width: 100% !important; width: 100% !important;
        height: auto !important; min-height: 0 !important; align-self: start !important;
        margin: 0 !important; padding: 16px !important; box-sizing: border-box !important;
        border-radius: var(--nova-radius-card) !important; color: var(--nova-text) !important;
        background: var(--nova-card) !important; box-shadow: var(--nova-shadow-card) !important;
        overflow-wrap: anywhere;
    }
    html.nova-native-mobile.nova-serp body .nova-native-results .nova-bd-card > article {
        background: transparent !important; color: inherit !important; max-width: 100% !important; min-width: 0 !important;
    }
    html.nova-native-mobile.nova-serp body .nova-bd-card :is(p, span, div, section, article) { color: inherit !important; }
    html.nova-native-mobile.nova-serp body .nova-bd-card :is(h3, .c-title, h3 span) { background: transparent !important; }
    html.nova-native-mobile.nova-serp body .nova-bd-card :is(h3, .c-title) { font-size: 18px !important; line-height: 1.5 !important; }
    html.nova-native-mobile.nova-serp body .nova-bd-card :is(h3 a, .c-title a),
    html.nova-site-google.nova-serp body .nova-mobile-google-grid .nova-g-card h3 { color: var(--nova-title) !important; }
    html.nova-native-mobile.nova-serp body .nova-bd-card p { font-size: 15px !important; line-height: 1.65 !important; }
    html.nova-native-mobile.nova-serp body .nova-bd-card img { max-width: 100% !important; height: auto; }
    html.nova-native-mobile.nova-serp body :is(#header, #page-hd) { background: var(--nova-chrome-gradient) !important; color: var(--nova-text) !important; }
    html.nova-serp body form.nova-native-search {
        max-width: 100% !important; min-width: 0 !important; box-sizing: border-box !important;
        background: linear-gradient(var(--nova-search), var(--nova-search)) padding-box, var(--nova-rim-gradient) border-box !important;
        border: 1px solid transparent !important; border-radius: var(--nova-radius-pill) !important;
    }
    html.nova-serp body form.nova-native-search :is(button[type="submit"], button:not([type]), input[type="submit"]) {
        min-width: 44px !important; min-height: 44px !important; border: 0 !important; padding-inline: 16px !important;
        border-radius: var(--nova-radius-pill) !important; background: var(--nova-accent) !important; color: var(--nova-on-accent) !important; font-size: 16px !important;
    }
    html.nova-serp body form.nova-native-search:focus-within { outline: 3px solid var(--nova-accent) !important; outline-offset: 2px; }
    html.nova-serp body form.nova-native-search :is(input[name="word"], input[name="wd"], input[name="q"], textarea[name="q"]) {
        font-size: 16px !important; min-height: 44px !important; min-width: 0 !important;
        max-width: 100% !important; color: var(--nova-text) !important; background: transparent !important; border: 0 !important; padding: 8px 12px !important;
    }
    @media (forced-colors: active) {
        html.nova-serp body form.nova-native-search { background: Field !important; border-color: ButtonText !important; }
    }
    `;

    // Native Bing uses #tallhead/#ScopeRow and its own sticky/focus machinery.
    // Keep the native header's display, positioning, sizes and event targets.
    // Desktop selectors are gated out by syncPageModeClasses(), rather than
    // trying to reverse an unknown set of mobile offsets with more !important.
    const bingMobileCSS = `
    html.nova-serp.nova-site-bing-mobile { --nova-icon-filter: brightness(0); }
    html.nova-serp.nova-site-bing-mobile[data-nova-mode="dark"] { --nova-icon-filter: brightness(0) invert(1); }
    @media (prefers-color-scheme: dark) {
        html.nova-serp.nova-site-bing-mobile[data-nova-mode="auto"] { --nova-icon-filter: brightness(0) invert(1); }
    }
    html.nova-serp.nova-site-bing-mobile :is(#b_header, #tallhead, #mob_phead, #ScopeRow, .tab_nav, .b_scopebar) {
        background: var(--nova-chrome-gradient) !important;
        color: var(--nova-text) !important;
    }
    html.nova-serp.nova-site-bing-mobile #b_header .b_searchboxForm {
        background: linear-gradient(var(--nova-search), var(--nova-search)) padding-box, var(--nova-rim-gradient) border-box !important;
        border-color: transparent !important;
        border-radius: var(--nova-radius-pill) !important;
        box-shadow: none !important;
    }
    html.nova-serp.nova-site-bing-mobile #b_header .b_searchboxForm:focus-within {
        background: linear-gradient(var(--nova-search-focus), var(--nova-search-focus)) padding-box, var(--nova-rim-gradient) border-box !important;
        box-shadow: 0 0 0 2px var(--nova-border-hover) !important;
    }
    html.nova-serp.nova-site-bing-mobile #b_header :is(input[name="q"], textarea[name="q"]) {
        background: transparent !important; color: var(--nova-text) !important; font-size: 16px !important;
    }
    html.nova-serp.nova-site-bing-mobile #b_header :is(a, button, .mic_cont, #sbiarea, #sb_search) { color: var(--nova-muted) !important; }
    html.nova-serp.nova-site-bing-mobile #sb_search svg path { fill: var(--nova-muted) !important; }
    html.nova-serp.nova-site-bing-mobile :is(#b_icon_spyglass, #mHamburger > svg) { filter: var(--nova-icon-filter) !important; }
    html.nova-serp.nova-site-bing-mobile #b_icon_spyglass { background-color: transparent !important; }
    html.nova-serp.nova-site-bing-mobile #sb_form_go { background-color: transparent !important; appearance: none !important; -webkit-appearance: none !important; }
    html.nova-serp.nova-site-bing-mobile .b_scopebar ul::after { background: linear-gradient(to right, transparent, var(--nova-chrome-right)) !important; }
    html.nova-serp.nova-site-bing-mobile .b_scopebar :is(li, a) { color: var(--nova-muted) !important; }
    html.nova-serp.nova-site-bing-mobile .b_scopebar .b_active { color: var(--nova-text) !important; border-color: var(--nova-accent) !important; }
    html.nova-serp.nova-site-bing-mobile #b_content {
        width: 100% !important; min-width: 0 !important; max-width: 100% !important;
        margin: 0 !important; padding: 12px 12px 72px !important; box-sizing: border-box !important;
        background: var(--nova-canvas) !important; color: var(--nova-text) !important;
    }
    html.nova-serp.nova-site-bing-mobile #b_content > main { min-width: 0 !important; width: 100% !important; }
    html.nova-serp.nova-site-bing-mobile #b_results {
        display: grid !important; grid-template-columns: minmax(0, 1fr) !important;
        gap: 14px !important; margin: 0 !important; padding: 0 !important;
        min-width: 0 !important; width: 100% !important; box-sizing: border-box !important;
        background: transparent !important;
    }
    html.nova-serp.nova-site-bing-mobile #b_results > :is(.b_algo, .b_ans) {
        margin: 0 !important; min-width: 0 !important; max-width: 100% !important;
        padding: 16px !important; box-sizing: border-box !important;
        background: var(--nova-card) !important; color: var(--nova-text) !important;
        border-radius: var(--nova-radius-card) !important; box-shadow: var(--nova-shadow-card) !important;
    }
    html.nova-serp.nova-site-bing-mobile #b_results a { color: var(--nova-accent) !important; }
    html.nova-serp.nova-site-bing-mobile #b_results a:visited { color: var(--nova-visited) !important; }
    html.nova-serp.nova-site-bing-mobile #b_results a :is(span, div, h3, strong, b, em) { color: inherit !important; }
    html.nova-serp.nova-site-bing-mobile #b_results .tptt { color: var(--nova-text) !important; }
    html.nova-serp.nova-site-bing-mobile #b_results :is(p, .b_caption, .b_snippet, .b_attribution, .b_tpcn, cite) { color: var(--nova-muted) !important; }
    html.nova-serp.nova-site-bing-mobile #b_results h2 { font-size: 18px !important; line-height: 1.4 !important; }
    html.nova-serp.nova-site-bing-mobile #b_results p { font-size: 15px !important; line-height: 1.6 !important; }
    html.nova-serp.nova-site-bing-mobile :is(#b_tween, #b_tween_searchResults) { background: transparent !important; color: var(--nova-muted) !important; }
    html.nova-serp.nova-site-bing-mobile #b_context { display: none !important; }
    html.nova-serp.nova-site-bing-mobile body#bpage #nova-fab { bottom: calc(80px + env(safe-area-inset-bottom, 0px)) !important; }
    @media (forced-colors: active) {
        html.nova-serp.nova-site-bing-mobile:is([data-nova-mode]) { --nova-icon-filter: none; }
        html.nova-serp.nova-site-bing-mobile :is(#b_header, #tallhead, #mob_phead, #ScopeRow, .tab_nav, .b_scopebar) { background: Canvas !important; }
        html.nova-serp.nova-site-bing-mobile #b_header .b_searchboxForm { background: Field !important; border-color: ButtonText !important; }
    }
    `;

    // Search engine UX enhancements (1.5.0):
    // 1. Direct Clean URLs (Bing /ck/a Base64URL decode, Google /url & rwt strip, Baidu mu upgrade)
    // 2. Single-Row Quick Bar: Left Engine Switcher + Right Time Dropdown Capsule + Quick Settings Button (#nova-quickbar)
    // 3. Unified Card Top-Right "⋯" Menu (Translate / Copy Link / Block Domain) + Ad Cleanup & Empty State Card
    // 4. Distinct Keyboard j/k Focus Bar, Scroll-Edge Fade Masks & Scroll-Direction Chrome/FAB Controller

    const TIME_LABELS = { all: '时间不限', d: '24小时', w: '一周内', m: '一月内', y: '一年内' };

    function decodeBingTrackingUrl(href) {
        if (!href || !href.includes('/ck/a')) return null;
        try {
            const u = new URL(href, location.origin).searchParams.get('u') || '';
            if (!u.startsWith('a1')) return null;
            const b64 = u.slice(2).replace(/-/g, '+').replace(/_/g, '/');
            const padded = b64 + '==='.slice((b64.length + 3) % 4);
            const bin = atob(padded);
            const bytes = Uint8Array.from(bin, c => c.charCodeAt(0));
            const decoded = new TextDecoder('utf-8').decode(bytes);
            return /^https?:\/\//i.test(decoded) ? decoded : null;
        } catch {
            return null;
        }
    }

    function decodeGoogleRedirectUrl(href) {
        if (!href) return null;
        try {
            const u = new URL(href, location.origin);
            if (u.pathname !== '/url') return null;
            const target = u.searchParams.get('q') || u.searchParams.get('url') || '';
            return /^https?:\/\//i.test(target) ? target : null;
        } catch {
            return null;
        }
    }

    function guardGoogleAnchor(a) {
        if (a.dataset.novaDirectGuarded === '1') return;
        a.dataset.novaDirectGuarded = '1';
        a.removeAttribute('ping');
        a.removeAttribute('data-jsarwt');
        if (a.hasAttribute('onmousedown') && /rwt\s*\(/.test(a.getAttribute('onmousedown') || '')) {
            a.removeAttribute('onmousedown');
        }
    }

    function cleanResultLinks(scope = document) {
        if (!state.directLinks || !document.documentElement.classList.contains('nova-serp')) return;
        const root = scope.querySelector?.(adapter.resultsSelector) || scope;
        if (!root?.querySelectorAll) return;

        if (SITE_KEY === 'bing') {
            root.querySelectorAll('a[href*="/ck/a"]').forEach(a => {
                const clean = decodeBingTrackingUrl(a.getAttribute('href'));
                if (clean) {
                    a.setAttribute('href', clean);
                    a.setAttribute('rel', 'noopener noreferrer');
                }
            });
        } else if (SITE_KEY === 'google') {
            root.querySelectorAll('a[href]').forEach(a => {
                const clean = decodeGoogleRedirectUrl(a.getAttribute('href'));
                if (clean) {
                    a.setAttribute('href', clean);
                    a.setAttribute('rel', 'noopener noreferrer');
                }
                if (/^https?:\/\//i.test(a.href) && !a.href.includes(location.hostname)) {
                    guardGoogleAnchor(a);
                }
            });
        } else if (SITE_KEY === 'baidu') {
            root.querySelectorAll('.nova-bd-card[mu], .c-container[mu]').forEach(card => {
                const mu = (card.getAttribute('mu') || '').trim();
                if (!/^https?:\/\//i.test(mu) || /baidu\.com\/(?:s\?|link\?)/i.test(mu)) return;
                const titleLink = card.querySelector('h3 a[href*="baidu.com/link"], .c-title a[href*="baidu.com/link"], a[href*="baidu.com/link"]');
                if (titleLink) {
                    titleLink.setAttribute('href', mu);
                    titleLink.setAttribute('rel', 'noopener noreferrer');
                }
            });
        }
    }

    function getCardPrimaryAnchor(card) {
        if (SITE_KEY === 'bing') return card.querySelector('h2 a[href]');
        if (SITE_KEY === 'baidu') return card.querySelector('h3 a[href], .c-title a[href]');
        return card.querySelector('a[href]:has(h3)') || card.querySelector('h3')?.closest('a[href]') || card.querySelector('.yuRUbf a[href]');
    }

    function getCardPrimaryUrl(card) {
        const a = getCardPrimaryAnchor(card);
        const mu = SITE_KEY === 'baidu' ? (card.getAttribute?.('mu') || '').trim() : '';
        if (/^https?:\/\//i.test(mu) && !/baidu\.com\/(?:s\?|link\?)/i.test(mu)) return mu;
        const href = a?.href || a?.getAttribute('href') || '';
        return /^https?:\/\//i.test(href) ? href : '';
    }

    function getCardTranslateUrl(card, primaryUrl) {
        const nativeTranslate = card.querySelector('a.b_tranthis[href], a[href*="translate.google."], a[href*="microsofttranslator.com"], a[href*="bing.com/translator"]');
        if (nativeTranslate?.href) return nativeTranslate.href;
        if (!primaryUrl) return '';
        return `https://translate.google.com/translate?sl=auto&tl=zh-CN&u=${encodeURIComponent(primaryUrl)}`;
    }

    function extractCardDomain(card) {
        const a = getCardPrimaryAnchor(card);
        const candidates = [
            card.getAttribute?.('mu'),
            a?.getAttribute('href')
        ];
        for (const raw of candidates) {
            if (!raw || !/^https?:\/\//i.test(raw)) continue;
            try {
                const h = new URL(raw).hostname.toLowerCase().replace(/^www\./, '');
                if (h && !/^(?:www\.)?(?:bing|baidu|google)\./.test(h)) return h;
            } catch {}
        }
        const citeText = (card.querySelector('cite, .c-showurl, .cosc-source-text, .VuuXrf')?.textContent || '').trim();
        const m = citeText.match(/([a-z0-9-]+(?:\.[a-z0-9-]+)+)/i);
        return m ? m[1].toLowerCase().replace(/^www\./, '') : '';
    }

    function isDomainBlocked(domain) {
        if (!domain || !state.blockedDomains.length) return false;
        return state.blockedDomains.some(rule => domain === rule || domain.endsWith('.' + rule));
    }

    function getOrganicCards() {
        const root = document.querySelector(adapter.resultsSelector);
        if (!root) return [];
        if (SITE_KEY === 'bing') return [...root.querySelectorAll(':scope > li.b_algo, :scope > li.b_ans:not(:empty)')];
        if (SITE_KEY === 'baidu') return [...root.querySelectorAll('.nova-bd-card')];
        return [...root.querySelectorAll('.nova-g-card')];
    }

    let lastBlockedCount = 0;
    let openActionCard = null;

    function closeAllPopovers(exceptMenu = null) {
        document.querySelectorAll('.nova-card-menu:not([hidden])').forEach(menu => {
            if (menu === exceptMenu) return;
            menu.hidden = true;
            const card = menu.closest('.nova-menu-open');
            card?.classList.remove('nova-menu-open');
            menu.parentElement?.querySelector('.nova-card-menu-btn')?.setAttribute('aria-expanded', 'false');
        });
        if (!exceptMenu) openActionCard = null;
        const timeMenu = document.querySelector('#nova-quickbar .nova-time-menu:not([hidden])');
        if (timeMenu && timeMenu !== exceptMenu) {
            timeMenu.hidden = true;
            document.querySelector('#nova-quickbar .nova-time-trigger')?.setAttribute('aria-expanded', 'false');
        }
        const engineMenu = document.querySelector('#nova-quickbar .nova-engine-menu:not([hidden])');
        if (engineMenu && engineMenu !== exceptMenu) {
            engineMenu.hidden = true;
            document.querySelector('#nova-quickbar .nova-more-engines-trigger')?.setAttribute('aria-expanded', 'false');
        }
    }

    function ensureCardActionMenu(card, domain) {
        let wrap = card.querySelector(':scope > .nova-card-actions');
        if (!wrap) {
            wrap = document.createElement('div');
            wrap.className = 'nova-card-actions';
            wrap.innerHTML = `
                <button type="button" class="nova-card-menu-btn" aria-label="卡片更多操作" aria-haspopup="menu" aria-expanded="false" title="更多操作">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>
                </button>
                <div class="nova-card-menu" role="menu" hidden>
                    <button type="button" role="menuitem" class="nova-card-translate-btn">翻译此页</button>
                    <button type="button" role="menuitem" class="nova-card-copy-btn">复制链接</button>
                    <button type="button" role="menuitem" class="nova-card-block-btn"></button>
                </div>`;
            const trigger = wrap.querySelector('.nova-card-menu-btn');
            const menu = wrap.querySelector('.nova-card-menu');
            const transBtn = wrap.querySelector('.nova-card-translate-btn');
            const copyBtn = wrap.querySelector('.nova-card-copy-btn');
            const blockBtn = wrap.querySelector('.nova-card-block-btn');

            trigger.addEventListener('click', ev => {
                ev.preventDefault();
                ev.stopPropagation();
                const willOpen = menu.hidden;
                closeAllPopovers(willOpen ? menu : null);
                menu.hidden = !willOpen;
                trigger.setAttribute('aria-expanded', String(willOpen));
                card.classList.toggle('nova-menu-open', willOpen);
                openActionCard = willOpen ? card : null;
            });

            transBtn.addEventListener('click', ev => {
                ev.preventDefault();
                ev.stopPropagation();
                const url = getCardTranslateUrl(card, getCardPrimaryUrl(card));
                closeAllPopovers();
                if (url) window.open(url, '_blank', 'noopener');
            });

            copyBtn.addEventListener('click', async ev => {
                ev.preventDefault();
                ev.stopPropagation();
                const url = getCardPrimaryUrl(card);
                if (!url) return;
                try {
                    await navigator.clipboard.writeText(url);
                    copyBtn.textContent = '已复制 ✓';
                    setTimeout(() => { copyBtn.textContent = '复制链接'; closeAllPopovers(); }, 650);
                } catch {
                    closeAllPopovers();
                }
            });

            blockBtn.addEventListener('click', ev => {
                ev.preventDefault();
                ev.stopPropagation();
                const d = card.dataset.novaDomain;
                closeAllPopovers();
                if (d && !state.blockedDomains.includes(d)) {
                    state.blockedDomains = normalizeDomainList([...state.blockedDomains, d]);
                    savePreferences();
                    applyResultFilters();
                    updateControls();
                    if (typeof scheduleMasonrySync === 'function') scheduleMasonrySync();
                }
            });

            card.appendChild(wrap);
        }
        const blockBtn = wrap.querySelector('.nova-card-block-btn');
        if (blockBtn) {
            blockBtn.textContent = `屏蔽 ${domain}`;
            blockBtn.title = `屏蔽 ${domain} 的搜索结果`;
            blockBtn.setAttribute('aria-label', `屏蔽域名 ${domain}`);
        }
    }

    function syncEmptyResultsState(cards, blockedCount) {
        const rawRoot = document.querySelector(adapter.resultsSelector);
        const root = SITE_KEY === 'google' ? (rawRoot?.id === 'rso' ? rawRoot : rawRoot?.querySelector('#rso') || rawRoot) : rawRoot;
        const existing = document.getElementById('nova-empty-state');
        if (!root || !document.documentElement.classList.contains('nova-serp') || isNativeMobilePage()) {
            existing?.remove();
            return;
        }
        const visibleCount = cards.filter(c => !c.classList.contains('nova-domain-blocked')).length;
        const hasNativeEmpty = Boolean(document.querySelector('#b_results > li.b_no, #content_left .content_none, #topstuff .card-section'));
        const hasStandaloneAi = Boolean(document.querySelector('.nova-g-ai-standalone, #eKIzJc'));
        if (visibleCount > 0 || hasNativeEmpty || hasStandaloneAi) {
            existing?.remove();
            return;
        }
        // Only show custom empty card when all organic cards were filtered out or container is genuinely empty post-load.
        if (cards.length === 0 && document.readyState === 'loading') return;
        let box = existing;
        if (!box) {
            box = document.createElement(SITE_KEY === 'bing' ? 'li' : 'div');
            box.id = 'nova-empty-state';
            box.className = 'nova-empty-card nova-fullspan';
            root.prepend(box);
        }
        const allBlocked = cards.length > 0 && blockedCount >= cards.length;
        box.innerHTML = allBlocked
            ? `<div class="nova-empty-title">本页 ${blockedCount} 条结果均已被域名规则屏蔽</div><p class="nova-empty-desc">可在外观与增强面板中调整屏蔽域名列表，或直接翻到下一页。</p><button type="button" class="nova-empty-action">管理屏蔽域名</button>`
            : `<div class="nova-empty-title">未找到匹配的搜索结果</div><p class="nova-empty-desc">试试缩短关键词、放宽时间筛选，或用顶部快筛栏切换到其他搜索引擎。</p>`;
        box.querySelector('.nova-empty-action')?.addEventListener('click', () => {
            if (typeof setPanelOpen === 'function') setPanelOpen(true);
        });
    }

    function applyResultFilters() {
        if (!document.documentElement.classList.contains('nova-serp')) return;
        const cards = getOrganicCards();
        let blocked = 0;
        for (const card of cards) {
            if (card.classList.contains('nova-g-ai') || card.classList.contains('b_ans')) continue;
            const domain = extractCardDomain(card);
            if (!domain) continue;
            card.dataset.novaDomain = domain;
            const hide = isDomainBlocked(domain);
            card.classList.toggle('nova-domain-blocked', hide);
            if (hide) blocked++;
            ensureCardActionMenu(card, domain);
        }
        lastBlockedCount = blocked;
        syncEmptyResultsState(cards, blocked);
        const note = document.getElementById('nova-block-note');
        if (note) {
            note.textContent = state.blockedDomains.length
                ? `已配置 ${state.blockedDomains.length} 个屏蔽域名 · 本页隐藏 ${blocked} 条`
                : '点结果卡片右上角 ⋯ 菜单可翻译、复制链接或一键屏蔽域名。';
        }
    }

    function getLiveSearchQuery() {
        const input = SITE_KEY === 'bing'
            ? document.querySelector('#sb_form_q, #b_header input[name="q"], #b_header .b_searchbox')
            : SITE_KEY === 'baidu'
            ? document.querySelector('#kw, #head textarea, #page-hd input[name="word"]')
            : document.querySelector('#searchform textarea[name="q"], #searchform input[name="q"], input[name="q"]');
        const live = (input?.value || '').trim();
        if (live) return live;
        try {
            const sp = new URLSearchParams(location.search);
            return (sp.get('q') || sp.get('wd') || sp.get('word') || '').trim();
        } catch {
            return '';
        }
    }

    function buildEngineSwitchUrl(target, rawQuery) {
        const cleanQ = rawQuery.replace(/\s*\bsite:\S+/gi, '').trim() || rawQuery;
        const q = encodeURIComponent(rawQuery);
        const cq = encodeURIComponent(cleanQ);
        const siteSearchHost = SITE_KEY === 'baidu' ? 'https://www.bing.com/search?q=' : `${location.origin}/search?q=`;
        switch (target) {
            case 'bing': return `https://www.bing.com/search?q=${q}`;
            case 'baidu': return `https://www.baidu.com/s?wd=${q}`;
            case 'google': return `https://www.google.com/search?q=${q}`;
            case 'duckduckgo': return `https://duckduckgo.com/?q=${q}`;
            case 'perplexity': return `https://www.perplexity.ai/search?q=${q}`;
            case 'metaso': return `https://metaso.cn/?q=${q}`;
            case 'yandex': return `https://yandex.com/search/?text=${q}`;
            case 'github': return `https://github.com/search?q=${cq}&type=repositories`;
            case 'stackoverflow': return `https://stackoverflow.com/search?q=${cq}`;
            case 'mdn': return `https://developer.mozilla.org/zh-CN/search?q=${cq}`;
            case 'crates': return `https://crates.io/search?q=${cq}`;
            case 'pypi': return `https://pypi.org/search/?q=${cq}`;
            case 'npm': return `https://www.npmjs.com/search?q=${cq}`;
            case 'scholar': return `https://scholar.google.com/scholar?q=${cq}`;
            case 'arxiv': return `https://arxiv.org/search/?query=${cq}&searchtype=all`;
            case 'semanticscholar': return `https://www.semanticscholar.org/search?q=${cq}`;
            case 'openalex': return `https://openalex.org/works?search=${cq}`;
            case 'zhihu': return `${siteSearchHost}${encodeURIComponent(cleanQ + ' site:zhihu.com')}`;
            case 'bilibili': return `https://search.bilibili.com/all?keyword=${cq}`;
            case 'reddit': return `https://www.google.com/search?q=${encodeURIComponent(cleanQ + ' site:reddit.com')}`;
            case 'wikipedia': return `https://zh.wikipedia.org/w/index.php?search=${cq}`;
            case 'v2ex': return `${siteSearchHost}${encodeURIComponent(cleanQ + ' site:v2ex.com')}`;
            case 'linuxdo': return `https://linux.do/search?q=${cq}`;
            case 'xiaohongshu': return `https://www.xiaohongshu.com/search_result?keyword=${cq}`;
            case 'douban': return `https://www.douban.com/search?q=${cq}`;
            default: return location.href;
        }
    }

    function detectCurrentTimeRange() {
        const sp = new URLSearchParams(location.search);
        if (SITE_KEY === 'google') {
            const m = (sp.get('tbs') || '').match(/qdr:([dwmy])/i);
            return m ? m[1].toLowerCase() : 'all';
        }
        if (SITE_KEY === 'bing') {
            const f = sp.get('filters') || '';
            if (f.includes('"ez1"')) return 'd';
            if (f.includes('"ez2"')) return 'w';
            if (f.includes('"ez3"')) return 'm';
            if (f.includes('"ez5_')) return 'y';
            return 'all';
        }
        if (SITE_KEY === 'baidu') {
            const gpc = sp.get('gpc') || '';
            const m = gpc.match(/stf=(\d+),(\d+)/);
            if (!m) return 'all';
            const days = (Number(m[2]) - Number(m[1])) / 86400;
            if (days <= 2) return 'd';
            if (days <= 9) return 'w';
            if (days <= 35) return 'm';
            return 'y';
        }
        return 'all';
    }

    function buildTimeFilterUrl(range) {
        const u = new URL(location.href);
        const sp = u.searchParams;
        sp.delete('first'); sp.delete('pn'); sp.delete('start');
        if (SITE_KEY === 'google') {
            if (range === 'all') sp.delete('tbs');
            else sp.set('tbs', `qdr:${range}`);
        } else if (SITE_KEY === 'bing') {
            if (range === 'all') sp.delete('filters');
            else if (range === 'd') sp.set('filters', 'ex1:"ez1"');
            else if (range === 'w') sp.set('filters', 'ex1:"ez2"');
            else if (range === 'm') sp.set('filters', 'ex1:"ez3"');
            else if (range === 'y') {
                const today = Math.floor(Date.now() / 86400000);
                sp.set('filters', `ex1:"ez5_${today - 365}_${today}"`);
            }
        } else if (SITE_KEY === 'baidu') {
            if (range === 'all') sp.delete('gpc');
            else {
                const now = Math.floor(Date.now() / 1000);
                const secs = range === 'd' ? 86400 : range === 'w' ? 604800 : range === 'm' ? 2592000 : 31536000;
                sp.set('gpc', `stf=${now - secs},${now}|stftype=1`);
            }
        }
        return u.href;
    }

    const scrollMaskBound = new WeakSet();

    function updateSingleScrollMask(el) {
        if (!el || !el.isConnected) return;
        const maxScroll = el.scrollWidth - el.clientWidth;
        if (maxScroll <= 4) {
            el.removeAttribute('data-scroll-mask');
            return;
        }
        const left = el.scrollLeft > 4;
        const right = el.scrollLeft < maxScroll - 4;
        const stateVal = left && right ? 'both' : left ? 'left' : right ? 'right' : '';
        if (stateVal) el.setAttribute('data-scroll-mask', stateVal);
        else el.removeAttribute('data-scroll-mask');
    }

    function syncScrollFadeMasks() {
        if (!document.documentElement.classList.contains('nova-serp')) return;
        const candidates = document.querySelectorAll(
            '#nova-quickbar .nova-qb-engines, #b_header .b_scopebar ul, html.nova-mobile #s_tab, html.nova-mobile .rQTE8b, [data-st-cnt="fb"] .rQTE8b'
        );
        candidates.forEach(el => {
            el.classList.add('nova-scroll-row');
            if (!scrollMaskBound.has(el)) {
                scrollMaskBound.add(el);
                el.addEventListener('scroll', () => updateSingleScrollMask(el), { passive: true });
            }
            updateSingleScrollMask(el);
        });
    }

    function syncQuickBar() {
        const existing = document.getElementById('nova-quickbar');
        const serp = document.documentElement.classList.contains('nova-serp');
        if (!serp || !state.quickBar || isNativeMobilePage()) {
            existing?.remove();
            return;
        }
        const host = SITE_KEY === 'bing'
            ? document.querySelector('#b_content')
            : SITE_KEY === 'baidu'
            ? document.querySelector('#container')
            : document.querySelector('#rcnt');
        if (!host) return;

        let bar = existing;
        if (!bar) {
            bar = document.createElement('nav');
            bar.id = 'nova-quickbar';
            bar.setAttribute('aria-label', '快捷引擎切换与时间筛选');
            bar.innerHTML = `
                <div class="nova-qb-left">
                    <div class="nova-qb-group nova-qb-engines nova-scroll-row" role="group" aria-label="切换常用搜索引擎">
                        <span class="nova-qb-icon" aria-hidden="true">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>
                        </span>
                        <button type="button" data-engine="google" title="切换到 Google 搜索 (Alt+3)">Google</button>
                        <button type="button" data-engine="bing" title="切换到 Bing 搜索 (Alt+1)">Bing</button>
                        <button type="button" data-engine="baidu" title="切换到百度搜索 (Alt+2)">百度</button>
                        <span class="nova-qb-sep" aria-hidden="true"></span>
                        <button type="button" data-engine="github" title="在 GitHub 搜索此词">GitHub</button>
                        <button type="button" data-engine="zhihu" title="限定知乎搜索 (site:zhihu.com)">知乎</button>
                        <button type="button" data-engine="bilibili" title="在哔哩哔哩搜索此词">B站</button>
                    </div>
                    <span class="nova-qb-sep nova-qb-more-sep" aria-hidden="true"></span>
                    <div class="nova-engine-dropdown">
                        <button type="button" class="nova-more-engines-trigger" aria-haspopup="menu" aria-expanded="false" title="展开更多搜索引擎（Ctrl/Shift+点击新标签打开）">
                            <span>更多</span>
                            <svg class="nova-time-caret" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>
                        </button>
                    </div>
                    <div class="nova-engine-menu" role="menu" aria-label="更多搜索引擎" hidden>
                        <div class="nova-engine-section">
                            <div class="nova-engine-cat">通用与 AI</div>
                            <div class="nova-engine-grid">
                                <button type="button" role="menuitem" data-engine="duckduckgo">DuckDuckGo</button>
                                <button type="button" role="menuitem" data-engine="perplexity">Perplexity AI</button>
                                <button type="button" role="menuitem" data-engine="metaso">秘塔 AI</button>
                                <button type="button" role="menuitem" data-engine="yandex">Yandex</button>
                            </div>
                        </div>
                        <div class="nova-engine-section">
                            <div class="nova-engine-cat">开发与文档</div>
                            <div class="nova-engine-grid">
                                <button type="button" role="menuitem" data-engine="stackoverflow">Stack Overflow</button>
                                <button type="button" role="menuitem" data-engine="mdn">MDN 文档</button>
                                <button type="button" role="menuitem" data-engine="crates">Crates.io</button>
                                <button type="button" role="menuitem" data-engine="pypi">PyPI</button>
                                <button type="button" role="menuitem" data-engine="npm">npm</button>
                            </div>
                        </div>
                        <div class="nova-engine-section">
                            <div class="nova-engine-cat">学术与文献</div>
                            <div class="nova-engine-grid">
                                <button type="button" role="menuitem" data-engine="scholar">Google 学术</button>
                                <button type="button" role="menuitem" data-engine="arxiv">arXiv</button>
                                <button type="button" role="menuitem" data-engine="semanticscholar">Semantic Scholar</button>
                                <button type="button" role="menuitem" data-engine="openalex">OpenAlex</button>
                            </div>
                        </div>
                        <div class="nova-engine-section">
                            <div class="nova-engine-cat">社区与百科</div>
                            <div class="nova-engine-grid">
                                <button type="button" role="menuitem" data-engine="reddit">Reddit</button>
                                <button type="button" role="menuitem" data-engine="wikipedia">维基百科</button>
                                <button type="button" role="menuitem" data-engine="v2ex">V2EX</button>
                                <button type="button" role="menuitem" data-engine="linuxdo">Linux.do</button>
                                <button type="button" role="menuitem" data-engine="xiaohongshu">小红书</button>
                                <button type="button" role="menuitem" data-engine="douban">豆瓣</button>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="nova-qb-right">
                    <div class="nova-time-dropdown">
                        <button type="button" class="nova-time-trigger" aria-haspopup="menu" aria-expanded="false" title="按时间范围筛选">
                            <svg width="13.5" height="13.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 1.8"/></svg>
                            <span class="nova-time-label">时间不限</span>
                            <svg class="nova-time-caret" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>
                        </button>
                        <div class="nova-time-menu" role="menu" hidden>
                            <button type="button" role="menuitemradio" data-time="all">时间不限</button>
                            <button type="button" role="menuitemradio" data-time="d">24小时</button>
                            <button type="button" role="menuitemradio" data-time="w">一周内</button>
                            <button type="button" role="menuitemradio" data-time="m">一月内</button>
                            <button type="button" role="menuitemradio" data-time="y">一年内</button>
                        </div>
                    </div>
                    <button type="button" id="nova-qb-settings" class="nova-qb-icon-btn" aria-label="打开搜索页外观设置" title="搜索页外观与增强 (Alt+Shift+N)">
                        <svg width="14.5" height="14.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 7h7m4 0h5M4 17h3m4 0h9"/><circle cx="13" cy="7" r="2"/><circle cx="9" cy="17" r="2"/></svg>
                    </button>
                </div>`;
            bar.addEventListener('click', ev => {
                const btn = ev.target.closest('button');
                if (!btn) return;
                if (btn.classList.contains('nova-more-engines-trigger')) {
                    ev.stopPropagation();
                    const menu = bar.querySelector('.nova-engine-menu');
                    const willOpen = menu.hidden;
                    closeAllPopovers(willOpen ? menu : null);
                    menu.hidden = !willOpen;
                    btn.setAttribute('aria-expanded', String(willOpen));
                    return;
                }
                if (btn.classList.contains('nova-time-trigger')) {
                    ev.stopPropagation();
                    const menu = bar.querySelector('.nova-time-menu');
                    const willOpen = menu.hidden;
                    closeAllPopovers(willOpen ? menu : null);
                    menu.hidden = !willOpen;
                    btn.setAttribute('aria-expanded', String(willOpen));
                    return;
                }
                if (btn.id === 'nova-qb-settings') {
                    ev.stopPropagation();
                    closeAllPopovers();
                    const panel = document.getElementById('nova-panel');
                    if (panel && typeof setPanelOpen === 'function') setPanelOpen(panel.hidden);
                    return;
                }
                if (btn.dataset.engine) {
                    const target = btn.dataset.engine;
                    closeAllPopovers();
                    if (target === SITE_KEY) return;
                    const url = buildEngineSwitchUrl(target, getLiveSearchQuery());
                    if (ev.ctrlKey || ev.metaKey || ev.shiftKey) window.open(url, '_blank', 'noopener');
                    else location.href = url;
                } else if (btn.dataset.time) {
                    closeAllPopovers();
                    location.href = buildTimeFilterUrl(btn.dataset.time);
                }
            });
            host.prepend(bar);
        } else if (bar.parentElement !== host) {
            host.prepend(bar);
        }

        const activeTime = detectCurrentTimeRange();
        bar.querySelectorAll('button[data-engine]').forEach(b => {
            const current = b.dataset.engine === SITE_KEY;
            b.classList.toggle('is-active', current);
            b.setAttribute('aria-pressed', String(current));
        });
        bar.querySelectorAll('button[data-time]').forEach(b => {
            const current = b.dataset.time === activeTime;
            b.classList.toggle('is-active', current);
            b.setAttribute('aria-checked', String(current));
        });
        const trigger = bar.querySelector('.nova-time-trigger');
        const label = bar.querySelector('.nova-time-label');
        if (label) label.textContent = TIME_LABELS[activeTime] || TIME_LABELS.all;
        if (trigger) trigger.classList.toggle('is-filtered', activeTime !== 'all');
        syncScrollFadeMasks();
    }

    let scrollChromeBound = false;
    let lastScrollY = 0;
    let scrollTrend = 0;
    let lastUserScrollAt = 0;
    let scrollChromeRaf = null;

    function syncScrollChrome() {
        scrollChromeRaf = null;
        const root = document.documentElement;
        if (!root.classList.contains('nova-serp')) {
            root.classList.remove('nova-scrolled', 'nova-fab-hidden');
            scrollTrend = 0;
            return;
        }
        const y = Math.max(0, window.scrollY || root.scrollTop || 0);
        // Sticky header hysteresis: activate > 68px, release < 24px.
        if (!root.classList.contains('nova-scrolled') && y > 68) {
            if (SITE_KEY === 'bing' && !root.classList.contains('nova-mobile')) {
                const bh = document.getElementById('b_header');
                if (bh) root.style.setProperty('--nova-bing-head-placeholder', Math.ceil(bh.getBoundingClientRect().height) + 'px');
            }
            root.classList.add('nova-scrolled');
        } else if (root.classList.contains('nova-scrolled') && y < 24) {
            root.classList.remove('nova-scrolled');
        }

        // Accumulate directional scroll distance so smooth 60/120Hz wheel/trackpad scrolling triggers cleanly.
        const userDriven = Date.now() - lastUserScrollAt < 1400;
        const delta = y - lastScrollY;
        if (delta > 0) scrollTrend = Math.max(0, scrollTrend) + delta;
        else if (delta < 0) scrollTrend = Math.min(0, scrollTrend) + delta;

        if (y <= 40 || scrollTrend < -16) {
            root.classList.remove('nova-fab-hidden');
        } else if (userDriven && scrollTrend > 32 && y > 80) {
            root.classList.add('nova-fab-hidden');
        }
        lastScrollY = y;
    }

    function bindScrollChrome() {
        if (scrollChromeBound) return;
        scrollChromeBound = true;
        lastScrollY = Math.max(0, window.scrollY || 0);
        const markInput = () => { lastUserScrollAt = Date.now(); };
        window.addEventListener('wheel', markInput, { passive: true });
        window.addEventListener('touchmove', markInput, { passive: true });
        window.addEventListener('keydown', ev => {
            if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', ' ', 'j', 'k'].includes(ev.key)) markInput();
        }, { passive: true });
        window.addEventListener('scroll', () => {
            if (scrollChromeRaf === null) scrollChromeRaf = requestAnimationFrame(syncScrollChrome);
        }, { passive: true });
        document.addEventListener('pointerdown', ev => {
            if (!ev.target.closest?.('.nova-card-actions, .nova-time-dropdown, .nova-engine-dropdown, .nova-engine-menu')) closeAllPopovers();
        });
        document.addEventListener('keydown', ev => {
            if (ev.key === 'Escape') closeAllPopovers();
        });
    }

    let kbFocusedCard = null;

    function setKbFocusCard(card) {
        if (kbFocusedCard && kbFocusedCard !== card) kbFocusedCard.classList.remove('nova-kb-focus');
        kbFocusedCard = card || null;
        if (kbFocusedCard) {
            kbFocusedCard.classList.add('nova-kb-focus');
            kbFocusedCard.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
        }
    }

    function focusSearchInput() {
        const input = SITE_KEY === 'bing'
            ? document.querySelector('#sb_form_q, #b_header input[name="q"], #b_header .b_searchbox')
            : SITE_KEY === 'baidu'
            ? document.querySelector('#kw, #head textarea, #page-hd input[name="word"]')
            : document.querySelector('#searchform textarea[name="q"], #searchform input[name="q"], input[name="q"]');
        if (!input) return false;
        window.scrollTo({ top: 0, behavior: 'auto' });
        input.focus();
        try {
            const len = input.value?.length || 0;
            input.setSelectionRange?.(len, len);
        } catch {}
        return true;
    }

    function handleSerpHotkeys(event) {
        if (!document.documentElement.classList.contains('nova-serp')) return;
        const panel = document.getElementById('nova-panel');
        if (panel && !panel.hidden) return;

        // Alt+1 / Alt+2 / Alt+3 quick engine jump works even from search box!
        if (event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
            const map = { Digit1: 'bing', Digit2: 'baidu', Digit3: 'google' };
            const target = map[event.code];
            if (target && target !== SITE_KEY) {
                event.preventDefault();
                location.href = buildEngineSwitchUrl(target, getLiveSearchQuery());
                return;
            }
        }

        if (!state.vimNav || event.ctrlKey || event.altKey || event.metaKey) return;
        const editing = event.target?.closest?.('input, textarea, select, [contenteditable="true"]');
        if (editing) return;

        if (event.key === '/') {
            if (focusSearchInput()) event.preventDefault();
            return;
        }

        const visibleCards = getOrganicCards().filter(c => !c.classList.contains('nova-domain-blocked') && c.offsetParent !== null);
        if (!visibleCards.length) return;

        if (event.key === 'j' || event.key === 'k') {
            event.preventDefault();
            const curIdx = kbFocusedCard ? visibleCards.indexOf(kbFocusedCard) : -1;
            const nextIdx = event.key === 'j'
                ? (curIdx < visibleCards.length - 1 ? curIdx + 1 : 0)
                : (curIdx > 0 ? curIdx - 1 : visibleCards.length - 1);
            setKbFocusCard(visibleCards[nextIdx]);
            return;
        }

        if ((event.key === 'Enter' || event.key === 'o' || event.key === 'O') && kbFocusedCard && document.body.contains(kbFocusedCard)) {
            if (event.target?.closest?.('a, button')) return;
            const link = getCardPrimaryAnchor(kbFocusedCard);
            if (link?.href) {
                event.preventDefault();
                if (event.shiftKey || event.key === 'O') window.open(link.href, '_blank', 'noopener');
                else link.click();
            }
            return;
        }

        if (event.key === 'n' && !event.shiftKey) {
            const pagerBtn = document.getElementById('nova-pager-btn');
            if (pagerBtn && pagerBtn.offsetParent !== null && !pagerBtn.disabled) {
                event.preventDefault();
                pagerBtn.click();
                return;
            }
            const nextLink = adapter.preloader?.findNextLink?.(document) || document.querySelector('a#pnnext[href], a.sb_pagN[href]');
            if (nextLink?.href) {
                event.preventDefault();
                location.href = nextLink.href;
            }
        }
    }

    const enhancementsCSS = `
    /* Ad & sponsored block cleanup when cleanAds is enabled. */
    html.nova-serp.nova-clean-ads :is(
        #b_results > li.b_ad,
        #b_pole .b_ad,
        #b_context > li.b_ad,
        #tads, #bottomads, #tadsb, [data-text-ad],
        #content_left > div[cmatchid],
        #content_left .ec_tuiguang_pplink
    ),
    html.nova-serp .nova-domain-blocked {
        display: none !important;
    }

    /* Hide cluttering inline "Translate this page" pills in URL rows (moved into unified ⋯ card menu #7). */
    html.nova-site-bing.nova-serp body #b_results .b_algo .b_tranthis,
    html.nova-site-google.nova-serp body #rso .nova-g-card .yuRUbf a[href*="translate.google."] {
        display: none !important;
    }

    /* Horizontal scroll edge fade masks (#11). */
    .nova-scroll-row[data-scroll-mask="right"] {
        -webkit-mask-image: linear-gradient(to right, #000 calc(100% - 28px), transparent 100%);
        mask-image: linear-gradient(to right, #000 calc(100% - 28px), transparent 100%);
    }
    .nova-scroll-row[data-scroll-mask="left"] {
        -webkit-mask-image: linear-gradient(to right, transparent 0, #000 28px);
        mask-image: linear-gradient(to right, transparent 0, #000 28px);
    }
    .nova-scroll-row[data-scroll-mask="both"] {
        -webkit-mask-image: linear-gradient(to right, transparent 0, #000 24px, #000 calc(100% - 24px), transparent 100%);
        mask-image: linear-gradient(to right, transparent 0, #000 24px, #000 calc(100% - 24px), transparent 100%);
    }

    /* Single-Row Quick Engine Switcher & Time Dropdown Capsule (#nova-quickbar #6). */
    #nova-quickbar {
        grid-column: 1 / -1 !important; flex: 0 0 100% !important;
        display: flex; align-items: center; justify-content: flex-start; flex-wrap: nowrap;
        gap: 8px; width: 100%; max-width: 100%; min-width: 0; margin: 0 0 14px; padding: 0;
        box-sizing: border-box; font: 500 12.5px/1.4 var(--nova-font); position: relative; z-index: 25;
    }
    #nova-quickbar .nova-qb-left {
        position: relative; display: inline-flex; align-items: center; flex: 0 1 auto;
        min-width: 0; max-width: 100%; padding: 3px 5px;
        background: var(--nova-card); border: 1px solid var(--nova-card-line);
        border-radius: var(--nova-radius-pill); box-shadow: var(--nova-shadow-card);
    }
    #nova-quickbar .nova-qb-group {
        display: inline-flex; align-items: center; gap: 3px; flex-wrap: nowrap;
        min-width: 0; max-width: 100%; overflow-x: auto; scrollbar-width: none; padding: 0;
        background: transparent; border: none; border-radius: var(--nova-radius-pill); box-shadow: none;
    }
    #nova-quickbar .nova-qb-engines {
        flex: 1 1 auto;
    }
    #nova-quickbar .nova-qb-group::-webkit-scrollbar { display: none; }
    #nova-quickbar .nova-qb-icon {
        display: inline-flex; align-items: center; justify-content: center;
        color: var(--nova-muted); padding: 0 4px 0 7px; flex-shrink: 0;
    }
    #nova-quickbar .nova-qb-sep {
        width: 1px; height: 14px; background: var(--nova-card-line); margin: 0 2px; flex-shrink: 0;
    }
    #nova-quickbar .nova-qb-more-sep {
        margin: 0 3px;
    }
    #nova-quickbar .nova-qb-engines button,
    #nova-quickbar .nova-more-engines-trigger {
        appearance: none; border: 1px solid transparent; background: transparent;
        color: var(--nova-muted); font: 500 12.5px/1 var(--nova-font);
        height: 28px; padding: 0 11px; border-radius: var(--nova-radius-pill);
        cursor: pointer; white-space: nowrap; flex-shrink: 0;
        transition: background-color 140ms, color 140ms, border-color 140ms;
    }
    #nova-quickbar .nova-more-engines-trigger {
        display: inline-flex; align-items: center; gap: 4px; padding: 0 10px;
    }
    #nova-quickbar .nova-qb-engines button:hover,
    #nova-quickbar .nova-more-engines-trigger:hover {
        background: var(--nova-hover); color: var(--nova-text);
    }
    #nova-quickbar .nova-qb-engines button.is-active,
    #nova-quickbar .nova-more-engines-trigger[aria-expanded="true"] {
        background: var(--nova-accent-soft); color: var(--nova-on-accent-soft);
        border-color: rgba(var(--nova-accent-rgb), 0.38); font-weight: 600;
    }
    .nova-engine-dropdown {
        display: inline-flex; align-items: center; flex: 0 0 auto;
    }
    .nova-engine-menu {
        position: absolute; top: calc(100% + 6px); left: 0; z-index: 65;
        width: min(420px, calc(100vw - 28px)); max-height: min(460px, calc(100dvh - 140px));
        overflow-y: auto; padding: 12px; display: grid; gap: 10px;
        background: var(--nova-card); color: var(--nova-text);
        border: 1px solid var(--nova-card-line); border-radius: 16px;
        box-shadow: var(--nova-shadow-menu); box-sizing: border-box;
        animation: novaMenuIn 120ms var(--nova-easing);
    }
    .nova-engine-menu[hidden] {
        display: none !important;
    }
    .nova-engine-section {
        display: grid; gap: 5px;
    }
    .nova-engine-section + .nova-engine-section {
        padding-top: 8px; border-top: 1px solid var(--nova-card-line);
    }
    .nova-engine-cat {
        font: 600 11.5px/1.2 var(--nova-font); color: var(--nova-muted);
        padding: 0 4px; letter-spacing: 0.02em; user-select: none;
    }
    .nova-engine-grid {
        display: grid; grid-template-columns: repeat(auto-fill, minmax(116px, 1fr)); gap: 4px;
    }
    .nova-engine-menu button {
        appearance: none; width: 100%; text-align: left; border: 1px solid transparent;
        background: transparent; color: var(--nova-text);
        font: 500 12.5px/1.3 var(--nova-font); padding: 7px 10px;
        border-radius: 9px; cursor: pointer; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
        transition: background-color 120ms, color 120ms;
    }
    .nova-engine-menu button:hover {
        background: var(--nova-hover); color: var(--nova-accent);
    }
    #nova-quickbar .nova-qb-right {
        display: inline-flex; align-items: center; gap: 6px; flex: 0 0 auto;
    }
    html.nova-mobile #nova-quickbar {
        justify-content: space-between;
    }
    html.nova-mobile #nova-quickbar .nova-qb-left {
        flex: 1 1 auto;
    }
    .nova-time-dropdown {
        position: relative; display: inline-flex; align-items: center;
    }
    .nova-time-trigger, #nova-quickbar .nova-qb-icon-btn {
        appearance: none; display: inline-flex; align-items: center; justify-content: center; gap: 5px;
        height: 34px; padding: 0 12px; border-radius: var(--nova-radius-pill);
        background: var(--nova-card); color: var(--nova-muted);
        border: 1px solid var(--nova-card-line); box-shadow: var(--nova-shadow-card);
        font: 500 12.5px/1 var(--nova-font); cursor: pointer; white-space: nowrap;
        transition: background-color 140ms, color 140ms, border-color 140ms;
    }
    #nova-quickbar .nova-qb-icon-btn {
        width: 34px; padding: 0;
    }
    .nova-time-trigger:hover, #nova-quickbar .nova-qb-icon-btn:hover {
        background: var(--nova-hover); color: var(--nova-text);
    }
    .nova-time-trigger.is-filtered, .nova-time-trigger[aria-expanded="true"] {
        background: var(--nova-accent-soft); color: var(--nova-on-accent-soft);
        border-color: rgba(var(--nova-accent-rgb), 0.38); font-weight: 600;
    }
    .nova-time-menu, .nova-card-menu {
        position: absolute; top: calc(100% + 6px); right: 0; z-index: 60;
        min-width: 132px; padding: 5px; display: grid; gap: 2px;
        background: var(--nova-card); color: var(--nova-text);
        border: 1px solid var(--nova-card-line); border-radius: 14px;
        box-shadow: var(--nova-shadow-menu); animation: novaMenuIn 120ms var(--nova-easing);
    }
    .nova-time-menu[hidden], .nova-card-menu[hidden] {
        display: none !important;
    }
    .nova-time-menu button, .nova-card-menu button {
        appearance: none; width: 100%; text-align: left; border: 1px solid transparent;
        background: transparent; color: var(--nova-text);
        font: 500 12.5px/1.3 var(--nova-font); padding: 7px 11px;
        border-radius: 9px; cursor: pointer; white-space: nowrap;
        transition: background-color 120ms, color 120ms;
    }
    .nova-time-menu button:hover, .nova-card-menu button:hover {
        background: var(--nova-hover);
    }
    .nova-time-menu button.is-active {
        background: var(--nova-accent-soft); color: var(--nova-on-accent-soft);
        border-color: rgba(var(--nova-accent-rgb), 0.34); font-weight: 600;
    }
    @media (pointer: coarse) {
        #nova-quickbar .nova-qb-engines button,
        #nova-quickbar .nova-more-engines-trigger { min-height: 32px; padding: 0 10px; font-size: 13px; }
        .nova-time-trigger, #nova-quickbar .nova-qb-icon-btn { min-height: 38px; }
        #nova-quickbar .nova-qb-icon-btn { width: 38px; }
        .nova-time-menu button, .nova-card-menu button, .nova-engine-menu button { min-height: 38px; font-size: 13.5px; }
    }

    /* Unified top-right "⋯" action menu on result cards (#7). */
    html.nova-serp :is(#b_results > li.b_algo, #content_left .nova-bd-card, .nova-g-card) {
        position: relative !important;
    }
    html.nova-serp :is(#b_results > li.b_algo.nova-menu-open, #content_left .nova-bd-card.nova-menu-open, .nova-g-card.nova-menu-open) {
        z-index: 35 !important;
        overflow: visible !important;
    }
    .nova-card-actions {
        position: absolute; top: 10px; right: 10px; z-index: 12;
    }
    .nova-card-menu-btn {
        width: 28px; height: 28px; padding: 0; border: 1px solid transparent;
        border-radius: var(--nova-radius-pill); background: transparent;
        color: var(--nova-muted); display: grid; place-items: center; cursor: pointer;
        opacity: 0; pointer-events: none;
        transition: opacity 140ms, background-color 140ms, color 140ms, border-color 140ms;
    }
    html.nova-serp :is(#b_results > li.b_algo:hover, #content_left .nova-bd-card:hover, .nova-g-card:hover, .nova-kb-focus, .nova-menu-open) > .nova-card-actions > .nova-card-menu-btn,
    .nova-card-actions:focus-within > .nova-card-menu-btn {
        opacity: 0.78; pointer-events: auto;
    }
    @media (pointer: coarse) {
        .nova-card-menu-btn { opacity: 0.55; pointer-events: auto; width: 32px; height: 32px; }
    }
    .nova-card-menu-btn:hover, .nova-card-menu-btn:focus-visible, .nova-card-menu-btn[aria-expanded="true"] {
        opacity: 1 !important; pointer-events: auto;
        background: var(--nova-hover); color: var(--nova-text); border-color: var(--nova-card-line);
    }
    .nova-card-menu {
        min-width: 152px;
    }
    .nova-card-menu .nova-card-block-btn {
        color: var(--nova-muted);
        border-top: 1px solid var(--nova-card-line);
        border-top-left-radius: 4px; border-top-right-radius: 4px;
        margin-top: 2px; padding-top: 8px;
    }
    .nova-card-menu .nova-card-block-btn:hover {
        color: var(--nova-text);
    }

    /* Distinct Keyboard j/k Active Focus (#15): solid 4px left accent bar + crisp accent frame! */
    html.nova-serp body :is(#b_results > li.nova-kb-focus, #content_left .nova-bd-card.nova-kb-focus, .nova-g-card.nova-kb-focus) {
        background: var(--nova-card) !important;
        border: 1px solid var(--nova-accent) !important;
        box-shadow: inset 4px 0 0 0 var(--nova-accent), 0 0 0 1px rgba(var(--nova-accent-rgb), 0.32), 0 6px 18px rgba(0, 0, 0, 0.14) !important;
    }

    /* Continuous Loading Skeleton Cards & Empty / Circuit-Breaker Cards (#17). */
    @keyframes novaShimmer {
        0% { opacity: 0.45; }
        50% { opacity: 0.88; }
        100% { opacity: 0.45; }
    }
    .nova-skeleton-row {
        grid-column: 1 / -1 !important; width: 100% !important;
        display: grid !important; grid-template-columns: repeat(var(--nova-column-count, 2), minmax(0, 1fr)) !important;
        gap: 20px !important; margin: 6px 0 !important; padding: 0 !important; list-style: none !important;
        background: transparent !important; border: none !important; box-shadow: none !important;
    }
    html.nova-single .nova-skeleton-row .nova-skeleton-card:nth-child(2) {
        display: none !important;
    }
    .nova-skeleton-card {
        padding: 22px 26px; border-radius: var(--nova-radius-card);
        background: var(--nova-card); border: 1px solid var(--nova-card-line);
        box-shadow: var(--nova-shadow-card); display: grid; gap: 10px;
    }
    .nova-sk-line {
        height: 12px; border-radius: 6px; background: var(--nova-hover);
        animation: novaShimmer 1.35s ease-in-out infinite;
    }
    .nova-sk-meta { width: 34%; height: 10px; }
    .nova-sk-title { width: 74%; height: 18px; margin: 2px 0 4px; }
    .nova-sk-body { width: 96%; }
    .nova-sk-body.is-short { width: 62%; }
    @media (prefers-reduced-motion: reduce) {
        .nova-sk-line { animation: none !important; }
    }

    #nova-pager-bar .nova-pager-card {
        display: inline-flex; flex-direction: column; align-items: center; gap: 10px;
    }
    #nova-pager-bar.is-blocked-card .nova-pager-card {
        max-width: 440px; width: 100%; padding: 18px 22px;
        background: var(--nova-card); border: 1px solid var(--nova-card-line);
        border-radius: var(--nova-radius-card); box-shadow: var(--nova-shadow-card);
        text-align: center;
    }
    .nova-pager-card-head {
        display: inline-flex; align-items: center; gap: 8px;
        color: var(--nova-text); font: 600 13.5px/1.4 var(--nova-font);
    }
    .nova-pager-card-head[hidden] { display: none !important; }
    .nova-pager-card-head svg { color: var(--nova-accent); flex-shrink: 0; }
    #nova-pager-bar.is-blocked-card #nova-pager-btn {
        background: var(--nova-accent-soft); color: var(--nova-on-accent-soft);
        border-color: rgba(var(--nova-accent-rgb), 0.38); font-weight: 600;
    }

    .nova-empty-card,
    html.nova-site-bing.nova-serp body #b_results > li.b_no,
    html.nova-site-baidu.nova-serp body #content_left .content_none {
        grid-column: 1 / -1 !important;
        max-width: 480px !important; width: 100% !important;
        margin: 28px auto !important; padding: 26px 28px !important;
        background: var(--nova-card) !important; color: var(--nova-text) !important;
        border: 1px solid var(--nova-card-line) !important;
        border-radius: var(--nova-radius-card) !important;
        box-shadow: var(--nova-shadow-card) !important;
        text-align: center !important; list-style: none !important; box-sizing: border-box !important;
    }
    .nova-empty-title {
        font: 600 16px/1.45 var(--nova-font); color: var(--nova-text); margin-bottom: 6px;
    }
    .nova-empty-desc {
        font: 400 13.5px/1.6 var(--nova-font); color: var(--nova-muted); margin: 0 0 14px;
    }
    .nova-empty-desc:last-child { margin-bottom: 0; }
    .nova-empty-action {
        appearance: none; height: 34px; padding: 0 16px; border-radius: var(--nova-radius-pill);
        background: var(--nova-accent-soft); color: var(--nova-on-accent-soft);
        border: 1px solid rgba(var(--nova-accent-rgb), 0.38); font: 600 13px/1 var(--nova-font); cursor: pointer;
    }

    /* High-specificity unified compact pagination capsule overrides (after layoutCSS). */
    html.nova-site-bing.nova-serp body #b_content #b_results > li.b_pag {
        justify-self: center !important;
        width: fit-content !important;
        max-width: 100% !important;
    }
    html.nova-site-bing.nova-serp body #b_content #b_results > li.b_pag:not(:has(nav)),
    html.nova-site-baidu.nova-serp body :is(#container, #wrapper, #content_left) #page:not(:has(.page-inner)),
    html.nova-site-baidu.nova-serp body #page:not(:has(.page-inner)) {
        justify-self: center !important;
        display: flex !important; align-items: center !important; justify-content: center !important; gap: 4px !important;
        width: fit-content !important; max-width: 100% !important; min-width: 0 !important;
        padding: 4px 6px !important; margin: 22px auto 12px !important;
        background: var(--nova-card) !important; background-color: var(--nova-card) !important;
        border: 1px solid var(--nova-card-line) !important;
        border-radius: var(--nova-radius-pill) !important;
        box-shadow: var(--nova-shadow-card) !important;
    }

    #nova-panel textarea {
        width: 100%; min-height: 64px; max-height: 140px; resize: vertical;
        padding: 8px 10px; border: 1px solid var(--nova-border);
        border-radius: var(--nova-radius-control); background: var(--nova-inset);
        color: var(--nova-text); font: 12.5px/1.45 ui-monospace, SFMono-Regular, Consolas, monospace;
    }
    #nova-panel details {
        margin-top: 10px; padding-top: 10px; border-top: 1px solid var(--nova-card-line);
    }
    #nova-panel summary {
        cursor: pointer; font-weight: 600; color: var(--nova-text); padding: 4px 0; user-select: none;
    }
    `;
    const siteSpecificCSS = SITE_KEY === 'bing' ? bingCSS : SITE_KEY === 'baidu' ? baiduCSS : googleCSS;
    const siteTokenCSS = SITE_KEY === 'bing' ? bingTokenCSS : SITE_KEY === 'google' ? googleTokenCSS : '';
    const extraSiteCSS = SITE_KEY === 'baidu' ? baiduRepairCSS : SITE_KEY === 'bing' ? bingMobileCSS : '';
    mountStyle('search-nova-styles', [themeCSS, siteTokenCSS, siteSpecificCSS, novaChromeCSS, responsiveCSS, layoutCSS, mobileCSS, extraSiteCSS, enhancementsCSS].filter(Boolean).join('\n'));
    renderTheme();
    syncPageModeClasses();

    const preloader = new ResilientPreloader();
    const originalPagerEnabled = adapter.preloader.enabled;

    function syncPagerPreference() {
        adapter.preloader.enabled = originalPagerEnabled && state.autoPager && adapter.isSerp() && !isNativeMobilePage();
        preloader.reset();
        if (adapter.preloader.enabled) preloader.armForCurrentPage();
        else document.querySelector('[data-nova-owned-pager-guard]')?.remove();
    }

    function setPanelOpen(open, restoreFocus = false) {
        const panel = document.getElementById('nova-panel');
        const fab = document.getElementById('nova-fab');
        if (!panel || !fab) return;
        panel.hidden = !open;
        fab.setAttribute('aria-expanded', String(open));
        if (open) panel.querySelector('select')?.focus({preventScroll: true});
        else if (restoreFocus) fab.focus({preventScroll: true});
    }

    function updateControls() {
        const panel = document.getElementById('nova-panel');
        if (!panel) return;
        panel.querySelector('#nova-mode').value = state.mode;
        panel.querySelector('#nova-accent').value = state.accent;
        panel.querySelector('#nova-layout').value = state.layout;
        panel.querySelector('#nova-compact').checked = state.compact;
        const canPage = originalPagerEnabled && !isNativeMobilePage();
        panel.querySelector('#nova-autopager').checked = state.autoPager && canPage;
        panel.querySelector('#nova-autopager').disabled = !canPage;
        panel.querySelector('#nova-quickbar-toggle').checked = state.quickBar;
        panel.querySelector('#nova-directlinks').checked = state.directLinks;
        panel.querySelector('#nova-vimnav').checked = state.vimNav;
        panel.querySelector('#nova-cleanads').checked = state.cleanAds;
        const domainBox = panel.querySelector('#nova-blocked-domains');
        if (domainBox && document.activeElement !== domainBox) {
            domainBox.value = state.blockedDomains.join('\n');
        }
        panel.querySelector('#nova-pager-note').textContent = isNativeMobilePage()
            ? '手机版保留网站自己的加载／分页，不额外预取下一页。'
            : '保留原生分页；滚动到底部平滑续接下一页，触发验证时自动熔断。';
        const blockNote = panel.querySelector('#nova-block-note');
        if (blockNote) {
            blockNote.textContent = state.blockedDomains.length
                ? `已配置 ${state.blockedDomains.length} 个屏蔽域名 · 本页隐藏 ${lastBlockedCount} 条`
                : '点卡片右上角 ⋯ 菜单或在上方每行填一个域名（如 csdn.net）。';
        }
        syncLayoutState();
    }

    function buildControlUI() {
        if (!document.body || document.getElementById('nova-fab')) return;
        const fab = document.createElement('button');
        fab.id = 'nova-fab'; fab.type = 'button';
        fab.title = '搜索页外观与增强 · Alt+Shift+N';
        fab.setAttribute('aria-label', '搜索页外观设置');
        fab.setAttribute('aria-expanded', 'false');
        fab.setAttribute('aria-controls', 'nova-panel');
        fab.setAttribute('aria-haspopup', 'dialog');
        fab.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M4 7h7m4 0h5M4 17h3m4 0h9"/><circle cx="13" cy="7" r="2"/><circle cx="9" cy="17" r="2"/></svg>';
        const panel = document.createElement('section');
        panel.id = 'nova-panel'; panel.hidden = true;
        panel.setAttribute('role', 'dialog');
        panel.setAttribute('aria-modal', 'true');
        panel.setAttribute('aria-labelledby', 'nova-title');
        panel.innerHTML = `
            <header><div><h2 id="nova-title">搜索页外观与增强</h2><small>Nova · ${adapter.label} · 1.5.1</small></div><button type="button" id="nova-close" aria-label="关闭设置">×</button></header>
            <label class="nova-field" for="nova-mode">外观<select id="nova-mode"><option value="auto">跟随系统</option><option value="light">浅色</option><option value="dark">深色</option></select></label>
            <label class="nova-field" for="nova-accent">强调色<select id="nova-accent"><option value="violet">Nova 紫</option><option value="blue">Firefox 蓝</option></select></label>
            <label class="nova-field" for="nova-layout">结果布局<select id="nova-layout"><option value="auto">跟随 AC／默认双列</option><option value="single">单列</option><option value="double">双列</option></select></label>
            <p class="nova-note" id="nova-layout-note"></p>
            <label class="nova-toggle" for="nova-compact"><span>紧凑间距</span><input id="nova-compact" type="checkbox"></label>
            <label class="nova-toggle" for="nova-autopager"><span>连续加载下一页</span><input id="nova-autopager" type="checkbox"></label>
            <p class="nova-note" id="nova-pager-note"></p>
            <label class="nova-toggle" for="nova-quickbar-toggle"><span>快捷引擎切换与时间栏</span><input id="nova-quickbar-toggle" type="checkbox"></label>
            <label class="nova-toggle" for="nova-directlinks"><span>链接直连去重定向</span><input id="nova-directlinks" type="checkbox"></label>
            <label class="nova-toggle" for="nova-vimnav"><span>快捷键导航 (j/k / Enter)</span><input id="nova-vimnav" type="checkbox"></label>
            <label class="nova-toggle" for="nova-cleanads"><span>净化赞助广告卡片</span><input id="nova-cleanads" type="checkbox"></label>
            <label class="nova-field" for="nova-blocked-domains">屏蔽站点域名（每行一个）<textarea id="nova-blocked-domains" rows="3" placeholder="example.com&#10;spam-site.org"></textarea></label>
            <p class="nova-note" id="nova-block-note"></p>
            <footer><button type="button" id="nova-reset">恢复默认</button></footer>`;
        document.body.append(fab, panel);
        fab.addEventListener('click', () => setPanelOpen(panel.hidden));
        panel.querySelector('#nova-close').addEventListener('click', () => setPanelOpen(false, true));
        panel.addEventListener('change', event => {
            const input = event.target;
            if (input.id === 'nova-mode') state.mode = input.value;
            if (input.id === 'nova-accent') state.accent = input.value;
            if (input.id === 'nova-layout') state.layout = input.value;
            if (input.id === 'nova-compact') state.compact = input.checked;
            if (input.id === 'nova-autopager') { state.autoPager = input.checked; syncPagerPreference(); }
            if (input.id === 'nova-quickbar-toggle') { state.quickBar = input.checked; syncQuickBar(); }
            if (input.id === 'nova-directlinks') { state.directLinks = input.checked; if (state.directLinks) cleanResultLinks(); }
            if (input.id === 'nova-vimnav') { state.vimNav = input.checked; if (!state.vimNav) setKbFocusCard(null); }
            if (input.id === 'nova-cleanads') state.cleanAds = input.checked;
            if (input.id === 'nova-blocked-domains') {
                state.blockedDomains = normalizeDomainList(input.value.split(/[\r\n,;]+/));
                applyResultFilters();
            }
            savePreferences(); renderTheme();
        });
        panel.querySelector('#nova-reset').addEventListener('click', () => {
            Object.assign(state, { ...DEFAULTS, blockedDomains: [] });
            savePreferences(); syncPagerPreference(); syncQuickBar(); applyResultFilters(); renderTheme();
        });
        document.addEventListener('pointerdown', event => {
            const qbBtn = document.getElementById('nova-qb-settings');
            if (!panel.hidden && !panel.contains(event.target) && !fab.contains(event.target) && !qbBtn?.contains(event.target)) setPanelOpen(false);
        });
        document.addEventListener('keydown', event => {
            if (event.key === 'Tab' && !panel.hidden) {
                const focusables = [...panel.querySelectorAll('button:not(:disabled), select:not(:disabled), input:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])')];
                if (focusables.length) {
                    const first = focusables[0], last = focusables[focusables.length - 1];
                    if (event.shiftKey && (document.activeElement === first || !panel.contains(document.activeElement))) {
                        last.focus(); event.preventDefault();
                    } else if (!event.shiftKey && (document.activeElement === last || !panel.contains(document.activeElement))) {
                        first.focus(); event.preventDefault();
                    }
                }
            } else if (event.key === 'Escape' && !panel.hidden) {
                const hadFocus = panel.contains(document.activeElement);
                setPanelOpen(false, hadFocus); event.preventDefault();
            } else if (event.altKey && event.shiftKey && !event.ctrlKey && !event.metaKey && event.code === 'KeyN'
                && !event.target.closest?.('input, textarea, select, [contenteditable="true"]')) {
                setPanelOpen(panel.hidden, !panel.hidden); event.preventDefault();
            }
        });
        updateControls();
    }

    // DOM-driven routing works in Firefox userscript sandboxes without patching
    // the page's history object. No permanent 250ms querySelector polling loop.
    let refreshTimer = null;
    let observedQuery = '';
    let resultsRoot = null;
    let resultObserver = null;
    let pageObserver = null;
    const watchedAcStyles = new WeakSet();
    let acStyleContentObserver = null;

    function watchAcStyleNode(node) {
        if (!node || node.nodeType !== 1 || !node.matches?.('style.AC-CSSAutoInsertBase') || watchedAcStyles.has(node)) return;
        watchedAcStyles.add(node);
        if (!acStyleContentObserver) acStyleContentObserver = new MutationObserver(queueRefresh);
        acStyleContentObserver.observe(node, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ['data-name'] });
    }

    function queueRefresh() {
        if (refreshTimer !== null) return;
        refreshTimer = setTimeout(() => { refreshTimer = null; refreshPage(); }, 80);
    }

    function refreshPage() {
        syncPageModeClasses();
        const isSerp = adapter.isSerp();
        const nextRoot = isSerp ? document.querySelector(adapter.resultsSelector) : null;
        const nextQuery = adapter.getSearchKey();
        if (nextQuery !== observedQuery || nextRoot !== resultsRoot) {
            observedQuery = nextQuery;
            resultsRoot = nextRoot;
            setKbFocusCard(null);
            resultObserver?.disconnect();
            if (nextRoot) {
                resultObserver = new MutationObserver(queueRefresh);
                resultObserver.observe(nextRoot, { childList: true, subtree: true });
            }
            syncPagerPreference();
        }
        if (isSerp) {
            buildControlUI();
            // Disconnect while classifying & decorating cards so our own DOM additions do not self-trigger.
            resultObserver?.disconnect();
            suppressGoogleLeftRail();
            classifyAllResults();
            syncLayoutSurfaces();
            syncNativeMobileSurfaces();
            cleanResultLinks();
            applyResultFilters();
            syncQuickBar();
            syncScrollFadeMasks();
            if (!isNativeMobilePage()) repairBaiduHeader();
            scheduleMasonrySync();
            if (resultsRoot) resultObserver?.observe(resultsRoot, { childList: true, subtree: true });
        } else {
            suppressGoogleLeftRail();
            syncKnowledgePanel();
            syncQuickBar();
        }
        const fab = document.getElementById('nova-fab');
        if (fab) fab.hidden = !isSerp;
        if (!isSerp) setPanelOpen(false);
    }

    function start() {
        startMobileViewport();
        bindScrollChrome();
        refreshPage();
        document.addEventListener('keydown', handleSerpHotkeys);
        document.querySelectorAll('style.AC-CSSAutoInsertBase').forEach(watchAcStyleNode);
        if (typeof GM_addValueChangeListener === 'function') {
            try {
                GM_addValueChangeListener(GLOBAL_STORAGE_KEY, (_name, _oldVal, newVal, remote) => {
                    if (!remote || !newVal) return;
                    applyPrefsObject(readRawPrefs());
                    syncPagerPreference();
                    syncQuickBar();
                    applyResultFilters();
                    renderTheme();
                });
            } catch {}
        }
        // Filter irrelevant subtree changes; searches and asynchronous results
        // still need discovery when the result container is initially absent.
        pageObserver = new MutationObserver(mutations => {
            const queryChanged = adapter.getSearchKey() !== observedQuery;
            const expectedRoot = adapter.isSerp() ? document.querySelector(adapter.resultsSelector) : null;
            const rootChanged = resultsRoot !== expectedRoot;
            let touchedAc = false;
            for (const m of mutations) {
                for (const n of m.addedNodes) {
                    if (n.nodeType === 1 && n.classList?.contains('AC-CSSAutoInsertBase')) {
                        watchAcStyleNode(n);
                        touchedAc = true;
                    }
                }
            }
            const touchedBaiduHead = SITE_KEY === 'baidu' && !isNativeMobilePage() && mutations.some(m => [...m.addedNodes, ...m.removedNodes].some(n => n.nodeType === 1 && (n.id === 'head' || n.querySelector?.('#head'))));
            const touchedBingHead = SITE_KEY === 'bing' && mutations.some(m => [...m.addedNodes, ...m.removedNodes].some(n => n.nodeType === 1 && (n.matches?.('#b_header, #tallhead, #mob_phead') || n.querySelector?.('#b_header, #tallhead, #mob_phead'))));
            if (queryChanged || rootChanged || touchedAc || touchedBaiduHead || touchedBingHead) queueRefresh();
            if (SITE_KEY === 'google' && mutations.some(m =>
                m.target.closest?.('#atvcap, #taw, #topstuff, #eKIzJc, .YzCcne, .CuvrIe, .M8OgIe, #botstuff') ||
                [...m.addedNodes].some(n => n.nodeType === 1 && (n.matches?.('#eKIzJc, .YzCcne, .CuvrIe, .M8OgIe, .O1wTmf, [data-below-delight], [data-aim-sidebar], [jsaction*="aimOpenThreadsView"]') || n.querySelector?.('#eKIzJc, .YzCcne, .O1wTmf, [data-below-delight], [data-aim-sidebar], [jsaction*="aimOpenThreadsView"]')))
            )) queueRefresh();
        });
        pageObserver.observe(document.body, { childList: true, subtree: true });
        // Shallow root/head observer for AC style insertions + body attribute watcher.
        const isAcStyle = node => node?.nodeType === 1 && node.matches?.('style.AC-CSSAutoInsertBase');
        const acContainerObserver = new MutationObserver(mutations => {
            let changed = false;
            for (const m of mutations) {
                for (const n of m.addedNodes) { if (isAcStyle(n)) { watchAcStyleNode(n); changed = true; } }
                for (const n of m.removedNodes) { if (isAcStyle(n)) changed = true; }
            }
            if (changed) queueRefresh();
        });
        acContainerObserver.observe(document.documentElement, { childList: true });
        if (document.head) acContainerObserver.observe(document.head, { childList: true });
        const bodyAttrObserver = new MutationObserver(queueRefresh);
        bodyAttrObserver.observe(document.body, { attributes: true, attributeFilter: ['ac-style-mode', 'class'] });
        window.addEventListener('popstate', queueRefresh);
        window.addEventListener('hashchange', queueRefresh);
        window.navigation?.addEventListener('navigatesuccess', queueRefresh);
        window.addEventListener('pageshow', queueRefresh);
        window.addEventListener('resize', queueRefresh, { passive: true });
        window.addEventListener('load', queueRefresh, { once: true });
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
    else start();
})();
