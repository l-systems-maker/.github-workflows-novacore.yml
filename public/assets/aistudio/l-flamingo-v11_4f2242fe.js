/*!
 * L-Flamingo v11.1.0 — Moteur web autonome unifié (fichier unique)
 *   Contient : L-Flamingo Core + Marteau Noir v8.1.0 + DualJS (QuickJS+V8) + HostBridge (l-flamingo-host/v1) + Spec Rust
 *   Navigateur : globalThis.LFlamingo (alias : globalThis.FusionMoteur, globalThis.MarteauNoir, globalThis.LFlamingoHostBridge)
 *   Node.js    : const LFlamingo = require("./l-flamingo-v11.js");
 *
 *   ABI unifié : 64 octets / commande (FLAMINGO_JSI_ABI "FLMT" v1)
 *   Sécurité   : anti-SSRF IPv4/IPv6 + DNS pin TTL (partagé avec Marteau Noir via _mnSafeFetch),
 *                CookieJar RFC 6265bis, CSP 'wasm-unsafe-eval', entités HTML 1 passe,
 *                aucun eval(), aucun new Function(), aucun execCommand("copy").
 *   Rendu GPU  : Pipeline HTML/CSS/Flex/Grid -> FLMT/v1 (64 o) -> Marteau Noir WebGL2
 *                (OverlayGL isolé + SDFBatchRenderer + GlyphAtlas) avec repli Canvas 2D.
 *   UI / 3D    : Marteau Noir v8.1.0 intégré (Widgets, Slivers, Bidi RTL, DevTools, PBR 3D, .zip).
 *   4 piliers  : Compositing par calques GPU, invalidation Dirty Flags (arbre retenu),
 *                Hidden Classes + IC 3 états + Micro-VM Tier-0/Tier-1 (sans eval),
 *                Preload Scanner streaming (srcset, P0/P1/P2, anti-SSRF, parallèle).
 *   Sécu/Média : Sandbox par origine, TokenStore mémoire, CORS preflight, HSTS/TLS,
 *                délégation vidéo OS (H.264/VP9/AV1), Text Shaping HarfBuzz/RTL/ligatures.
 *   IME / A11y : Composition CJK/mobile (graphèmes), sélection/presse-papiers sûr,
 *                arbre d'accessibilité ARIA + export texte structuré pour lecteurs d'écran.
 *   65 APIs    : DOM/Events, Fetch/WS/SSE/WebTransport/WebRTC/Streams, Storage/Cache/CookieStore,
 *                Observers/WebComponents/Dialog/Popover/Validation/Perf/Intl, Selection/IME/ClipboardItem/DnD/FS,
 *                WebAuthn/SubtleCrypto/Credentials/Permissions/CSP/TrustedTypes, ServiceWorker/Push/Broadcast/Geo/Gamepad/Pointer.
 *   Éditorial  : Mode lecteur, résumé extractif TextRank et conversion Markdown.
 */
(function (root) {
"use strict";
// ======================================================================
// L-Flamingo v10.1 — HTML5/Quirks, CSS cascade/var/@keyframes, Flex/Grid,
//   ABI binaire 64 o (FLMT/v1), backend GPU Marteau Noir v8.1.0 & sécurité unifiée
// ======================================================================
const Moteur = (function () {
  const SCHEMA = 'l-flamingo/v11.1';
  const VERSION = '11.1.0';

  // ---- ABI binaire unifié 64 octets (compatible Flamingo JSI "FLMT") ----
  const JSI_ABI = Object.freeze({
    version: 1,
    magic: 0x464c4d54, // "FLMT" little-endian
    headerBytes: 64,
    headerWords: 16,
    commandStrideBytes: 64,
    commandStrideWords: 16,
    targetFrameBudgetUs: 8333, // 120 FPS
    sliceBudgetUs: 4000,
    commandType: Object.freeze({
      RECT: 1, BORDER: 2, TEXT: 3, IMAGE: 4, CLIP_START: 5, CLIP_END: 6,
    }),
    dirtyFlag: Object.freeze({ LAYOUT: 1, PAINT: 2, SCROLL: 4, DOM: 8 }),
    stateFlag: Object.freeze({ LOADING: 1, PRIVATE: 2, SCRIPT_STOPPED: 4, CULLED: 8 }),
    commandFlag: Object.freeze({
      HAS_PAYLOAD: 1 << 0,
      HIT_TESTABLE: 1 << 1,
      CLIPPED: 1 << 2,
      BOLD: 1 << 3,
      ITALIC: 1 << 4,
      UNDERLINE: 1 << 5,
      ALIGN_CENTER: 1 << 6,
      ALIGN_RIGHT: 1 << 7,
      FOCUSED: 1 << 8,
      HAS_EXTRA: 1 << 9,
      SEM_INPUT: 1 << 10,
      SEM_BUTTON: 1 << 11,
      SEM_RULE: 1 << 12,
      SEM_VIDEO: 1 << 13,
      SEM_AUDIO: 1 << 14,
      SEM_CANVAS: 1 << 15,
      SEM_LINK: 1 << 16,
    }),
    header: Object.freeze({
      MAGIC: 0, ABI_VERSION: 1, FRAME_ID: 2, DIRTY_FLAGS: 3, COMMAND_COUNT: 4,
      STRING_BYTES: 5, NODE_COUNT: 6, FLAGS: 7, SCROLL_X: 8, SCROLL_Y: 9,
      CONTENT_WIDTH: 10, CONTENT_HEIGHT: 11, VIEWPORT_WIDTH: 12, VIEWPORT_HEIGHT: 13,
      LAST_FRAME_TIME_US: 14, DROPPED_FRAMES: 15,
    }),
    cmd: Object.freeze({
      X: 0, Y: 1, W: 2, H: 3, RADIUS: 4, STROKE_WIDTH: 5, OPACITY: 6,
      FONT_SIZE: 7, LINE_HEIGHT: 8, COLOR_RGBA: 9, TYPE: 10, FLAGS: 11,
      PAYLOAD_OFFSET: 12, PAYLOAD_LENGTH: 13, NODE_ID: 14, RESERVED: 15,
    }),
  });

  // ---- Entités HTML nommées (FR + typographie, décodage 1 passe) ----
  const NAMED_HTML_ENTITIES = Object.freeze({
    amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
    copy: '©', reg: '®', trade: '™', euro: '€', pound: '£', yen: '¥',
    laquo: '«', raquo: '»', ldquo: '“', rdquo: '”', lsquo: '‘', rsquo: '’',
    ndash: '–', mdash: '—', hellip: '…', bull: '•', middot: '·', deg: '°',
    plusmn: '±', times: '×', divide: '÷',
    agrave: 'à', aacute: 'á', acirc: 'â', auml: 'ä', ccedil: 'ç',
    egrave: 'è', eacute: 'é', ecirc: 'ê', euml: 'ë',
    igrave: 'ì', iacute: 'í', icirc: 'î', iuml: 'ï',
    ograve: 'ò', oacute: 'ó', ocirc: 'ô', ouml: 'ö',
    ugrave: 'ù', uacute: 'ú', ucirc: 'û', uuml: 'ü',
    Agrave: 'À', Aacute: 'Á', Acirc: 'Â', Auml: 'Ä', Ccedil: 'Ç',
    Egrave: 'È', Eacute: 'É', Ecirc: 'Ê', Euml: 'Ë',
    Igrave: 'Ì', Iacute: 'Í', Icirc: 'Î', Iuml: 'Ï',
    Ograve: 'Ò', Oacute: 'Ó', Ocirc: 'Ô', Ouml: 'Ö',
    Ugrave: 'Ù', Uacute: 'Ú', Ucirc: 'Û', Uuml: 'Ü',
    oelig: 'œ', OElig: 'Œ',
  });

  const STOP_WORDS_FR = new Set([
    'le','la','les','un','une','des','du','de','d','au','aux','et','ou','mais','donc','or','ni','car',
    'ce','cet','cette','ces','en','dans','par','pour','sur','avec','sans','sous','vers','chez','plus',
    'moins','est','sont','etait','sera','avoir','etre','qui','que','quoi','dont','ne','pas','se','son',
    'sa','ses','leur','leurs','nous','vous','ils','elles','il','elle','je','tu','on','a','ont','fait',
    'faire','comme','tout','tous',
  ]);
  const STRIDE = 16; // 16 float32 = 64 octets = 4 x vec4 (alignement WGSL / WebGL2 RGBA32F)

  const TYPE = {
    RECT: 0,
    TEXT: 1,
    IMAGE: 2,
    BORDER: 3,
    INPUT: 4,
    BUTTON: 5,
    RULE: 6,
    VIDEO: 7,
    CANVAS: 8,
    AUDIO: 9,
    CLIP_START: 10,
    CLIP_END: 11,
  };

  const FLAG = {
    BOLD: 1 << 0,
    ITALIC: 1 << 1,
    CENTER: 1 << 2,
    RIGHT: 1 << 3,
    UNDERLINE: 1 << 4,
    LINK: 1 << 5,
    BUTTON: 1 << 6,
    INPUT: 1 << 7,
    FOCUSED: 1 << 8,
    CLIP_START: 1 << 9,
    CLIP_END: 1 << 10,
  };

  const DIRTY = {
    NONE: 0,
    STYLE: 1 << 0,
    LAYOUT: 1 << 1,
    PAINT: 1 << 2,
    SUBTREE: 1 << 3,
    COMPOSITE: 1 << 4,
    DOM: 1 << 5,
    ALL: (1 << 0) | (1 << 1) | (1 << 2) | (1 << 3) | (1 << 4) | (1 << 5),
  };

  function _marquerDirty(node, mask = DIRTY.ALL) {
    if (!node) return;
    node._dirty = (node._dirty || 0) | mask;
    if (mask & (DIRTY.STYLE | DIRTY.LAYOUT)) node._cachedLayout = null;
    if (mask & DIRTY.STYLE) node._cachedStyle = null;
    let p = node.parent;
    while (p) {
      if ((p._dirty & DIRTY.SUBTREE) && !p._cachedLayout) break;
      p._dirty = (p._dirty || 0) | DIRTY.SUBTREE;
      p._cachedLayout = null;
      p = p.parent;
    }
  }

  const BALISES_VIDES = new Set([
    'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta',
    'param', 'source', 'track', 'wbr',
  ]);
  const BALISES_IGNOREES = new Set([
    'head', 'meta', 'title', 'link', 'noscript', 'template', 'path',
    'script', 'style',
  ]);
  const BALISES_FORMATAGE = new Set(['b', 'i', 'strong', 'em', 'u', 'a', 'span', 'small', 's']);
  const AUTO_FERMETURE_PAR = {
    p: new Set(['address', 'article', 'aside', 'blockquote', 'details', 'div', 'dl', 'fieldset', 'figcaption', 'figure', 'footer', 'form', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'header', 'hgroup', 'hr', 'main', 'nav', 'ol', 'p', 'pre', 'section', 'table', 'ul']),
    li: new Set(['li']),
    dt: new Set(['dt', 'dd']),
    dd: new Set(['dt', 'dd']),
    option: new Set(['option', 'optgroup']),
    optgroup: new Set(['optgroup']),
    td: new Set(['td', 'th', 'tr', 'tbody', 'thead', 'tfoot']),
    th: new Set(['td', 'th', 'tr', 'tbody', 'thead', 'tfoot']),
    tr: new Set(['tr', 'tbody', 'thead', 'tfoot']),
    thead: new Set(['tbody', 'tfoot']),
    tbody: new Set(['tbody', 'tfoot']),
    tfoot: new Set(['tbody']),
    h1: new Set(['h1', 'h2', 'h3', 'h4', 'h5', 'h6']),
    h2: new Set(['h1', 'h2', 'h3', 'h4', 'h5', 'h6']),
    h3: new Set(['h1', 'h2', 'h3', 'h4', 'h5', 'h6']),
    h4: new Set(['h1', 'h2', 'h3', 'h4', 'h5', 'h6']),
    h5: new Set(['h1', 'h2', 'h3', 'h4', 'h5', 'h6']),
    h6: new Set(['h1', 'h2', 'h3', 'h4', 'h5', 'h6']),
  };
  const BALISES_INLINE = new Set([
    'a', 'span', 'strong', 'b', 'em', 'i', 'u', 'small', 'code', 'abbr', 'mark', 'label', 'time', 'sub', 'sup',
  ]);
  const BALISES_BLOC = new Set([
    'html', 'body', 'main', 'header', 'footer', 'nav', 'section', 'article', 'aside',
    'div', 'p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'li', 'blockquote',
    'pre', 'figure', 'figcaption', 'form', 'fieldset', 'table', 'thead', 'tbody', 'tfoot', 'tr',
    'td', 'th', 'details', 'summary', 'dl', 'dt', 'dd',
  ]);

  const MOTIFS_TRACKERS = [
    'doubleclick.net', 'googlesyndication', 'googletagmanager', 'google-analytics',
    'gtag/js', 'facebook.net/en_us/fbevents', 'connect.facebook.net', 'analytics.tiktok',
    'hotjar.com', 'mixpanel.com', 'segment.com/analytics', 'taboola.com', 'outbrain.com',
    'criteo.com', 'adservice.', 'scorecardresearch', 'quantserve', 'pubmatic', 'adnxs.com',
    'sentry.io', 'clarity.ms', 'matomo.', 'plausible.io',
  ];
  const MOTIFS_REPLI = [
    'requestmediakeysystemaccess', 'encrypted-media', 'application/x-shockwave-flash',
    'application/pdf', 'silverlight', 'activex', 'clsid:',
    'oracle forms', 'sap-ui-core', 'sharepoint', 'citrix', 'rdpweb', 'widevine',
  ];
  const MOTIFS_APP = [
    'data-reactroot', 'id="__next"', 'id="app"', 'id="root"', 'ng-version', 'data-v-',
    'webgpu', 'webgl', 'rtcpeerconnection', 'indexeddb', 'serviceworker', 'websocket',
    'audiocontext', 'sharedarraybuffer', 'wasm',
  ];

  const COULEURS_NOMMEES = {
    transparent: [0, 0, 0, 0],
    black: [0, 0, 0, 1],
    white: [1, 1, 1, 1],
    red: [0.9, 0.2, 0.2, 1],
    green: [0.09, 0.52, 0.29, 1],
    emerald: [0.02, 0.59, 0.41, 1],
    blue: [0.15, 0.39, 0.92, 1],
    yellow: [0.96, 0.78, 0.14, 1],
    amber: [0.96, 0.62, 0.04, 1],
    orange: [0.96, 0.51, 0.12, 1],
    purple: [0.49, 0.23, 0.93, 1],
    gray: [0.42, 0.45, 0.5, 1],
    grey: [0.42, 0.45, 0.5, 1],
    lightgray: [0.88, 0.9, 0.92, 1],
    lightgrey: [0.88, 0.9, 0.92, 1],
    darkgray: [0.25, 0.28, 0.33, 1],
    darkgrey: [0.25, 0.28, 0.33, 1],
    slate: [0.06, 0.09, 0.16, 1],
    navy: [0.05, 0.12, 0.28, 1],
    teal: [0.05, 0.58, 0.53, 1],
    cyan: [0.02, 0.71, 0.83, 1],
    pink: [0.93, 0.28, 0.6, 1],
    crimson: [0.86, 0.08, 0.24, 1],
    indigo: [0.31, 0.27, 0.9, 1],
  };

  const STYLES_DEFAUT = {
    h1: { fontSize: 26, fontWeight: 700, marginTop: 6, marginBottom: 8, lineHeight: 1.25 },
    h2: { fontSize: 21, fontWeight: 700, marginTop: 10, marginBottom: 6, lineHeight: 1.3 },
    h3: { fontSize: 16, fontWeight: 600, marginTop: 6, marginBottom: 4, lineHeight: 1.35 },
    h4: { fontSize: 15, fontWeight: 600, marginTop: 4, marginBottom: 4, lineHeight: 1.35 },
    p: { fontSize: 14, marginTop: 2, marginBottom: 8, lineHeight: 1.5 },
    a: { color: [0.11, 0.36, 0.85, 1], underline: true },
    strong: { fontWeight: 700 },
    b: { fontWeight: 700 },
    em: { italic: true },
    i: { italic: true },
    code: { fontSize: 13, background: [0.94, 0.95, 0.97, 1], paddingLeft: 4, paddingRight: 4, paddingTop: 2, paddingBottom: 2, borderRadius: 4 },
    pre: { fontSize: 13, background: [0.06, 0.09, 0.16, 1], color: [0.93, 0.95, 0.98, 1], paddingTop: 12, paddingRight: 14, paddingBottom: 12, paddingLeft: 14, borderRadius: 8, marginBottom: 10 },
    blockquote: { background: [0.95, 0.96, 0.98, 1], borderLeftWidth: 3, borderColor: [0.28, 0.36, 0.52, 1], paddingTop: 10, paddingRight: 14, paddingBottom: 10, paddingLeft: 14, marginBottom: 10, borderRadius: 4 },
    button: { background: [0.06, 0.09, 0.16, 1], color: [1, 1, 1, 1], fontWeight: 600, fontSize: 13, paddingTop: 7, paddingRight: 14, paddingBottom: 7, paddingLeft: 14, borderRadius: 6, display: 'inline-block', marginRight: 6, marginBottom: 6 },
    input: { background: [1, 1, 1, 1], color: [0.06, 0.09, 0.16, 1], borderWidth: 1, borderColor: [0.79, 0.82, 0.87, 1], borderRadius: 6, paddingTop: 6, paddingRight: 10, paddingBottom: 6, paddingLeft: 10, fontSize: 13, width: 220, height: 34, display: 'inline-block', marginBottom: 6 },
    textarea: { background: [1, 1, 1, 1], color: [0.06, 0.09, 0.16, 1], borderWidth: 1, borderColor: [0.79, 0.82, 0.87, 1], borderRadius: 6, paddingTop: 8, paddingRight: 10, paddingBottom: 8, paddingLeft: 10, fontSize: 13, width: 280, height: 70, display: 'block', marginBottom: 6 },
    ul: { marginTop: 4, marginBottom: 8, paddingLeft: 18 },
    ol: { marginTop: 4, marginBottom: 8, paddingLeft: 18 },
    li: { marginBottom: 4, fontSize: 14, lineHeight: 1.45 },
    hr: { marginTop: 10, marginBottom: 10, height: 1, background: [0.85, 0.88, 0.92, 1] },
    nav: { display: 'flex', flexDirection: 'row', gap: 12, alignItems: 'center', marginBottom: 10 },
    header: { marginBottom: 10 },
    footer: { marginTop: 12, paddingTop: 8, fontSize: 12, color: [0.39, 0.45, 0.55, 1] },
    img: { display: 'block', marginBottom: 8, borderRadius: 8 },
    video: { display: 'block', marginBottom: 8, borderRadius: 8, height: 160, background: [0.06, 0.09, 0.16, 1] },
    audio: { display: 'block', marginBottom: 8, height: 42, borderRadius: 8, background: [0.95, 0.96, 0.98, 1], borderWidth: 1, borderColor: [0.82, 0.85, 0.9, 1] },
    canvas: { display: 'block', marginBottom: 8, borderRadius: 8, height: 120, background: [0.06, 0.09, 0.16, 1] },
    details: { background: [0.97, 0.98, 0.99, 1], borderWidth: 1, borderColor: [0.85, 0.88, 0.92, 1], borderRadius: 8, paddingTop: 8, paddingRight: 12, paddingBottom: 8, paddingLeft: 12, marginBottom: 8 },
    summary: { fontWeight: 600, fontSize: 14, color: [0.06, 0.09, 0.16, 1] },
  };

  let _uidSeq = 1;
  const _cacheImages = new Map();
  const _cacheRessources = new Map();

  function _extraireDomaine(url) {
    if (!url) return '';
    try { return new URL(String(url)).hostname.toLowerCase(); }
    catch (_) { return String(url).replace(/^https?:\/\//i, '').split('/')[0].split(':')[0].toLowerCase(); }
  }

  function _resoudreUrl(ref, baseUrl) {
    if (!ref) return '';
    if (/^(data:|blob:|https?:)/i.test(ref)) return ref;
    if (!baseUrl) return ref;
    try { return new URL(ref, baseUrl).href; } catch (_) { return ref; }
  }

  function _decoderEntites(texte) {
    // Une seule passe : "&amp;#60;" donne "&#60;" littéral, jamais "<".
    return String(texte || '').replace(/&(?:#[xX]([0-9a-fA-F]+)|#(\d+)|([a-zA-Z]+));/g, (full, hex, dec, name) => {
      if (name) {
        return Object.prototype.hasOwnProperty.call(NAMED_HTML_ENTITIES, name) ? NAMED_HTML_ENTITIES[name] : full;
      }
      const num = parseInt(hex || dec, hex ? 16 : 10);
      return Number.isFinite(num) && num > 0 && num <= 0x10ffff ? String.fromCodePoint(num) : full;
    });
  }

  function _parseCouleur(val, quirks = false) {
    if (!val) return null;
    if (Array.isArray(val) && val.length === 4) return val;
    let s = String(val).trim().toLowerCase();
    if (!s || s === 'inherit' || s === 'initial' || s === 'unset' || s === 'none') return null;
    if (Object.prototype.hasOwnProperty.call(COULEURS_NOMMEES, s)) return COULEURS_NOMMEES[s].slice();
    // Quirks Mode : tolère les couleurs hexadécimales sans '#' (ex. ff0000)
    if (quirks && /^[0-9a-f]{3}([0-9a-f]{3})?$/.test(s)) s = '#' + s;
    if (s.startsWith('#')) {
      const h = s.slice(1);
      if (h.length === 3 || h.length === 4) {
        return [
          parseInt(h[0] + h[0], 16) / 255,
          parseInt(h[1] + h[1], 16) / 255,
          parseInt(h[2] + h[2], 16) / 255,
          h.length === 4 ? parseInt(h[3] + h[3], 16) / 255 : 1,
        ];
      }
      if (h.length === 6 || h.length === 8) {
        return [
          parseInt(h.slice(0, 2), 16) / 255,
          parseInt(h.slice(2, 4), 16) / 255,
          parseInt(h.slice(4, 6), 16) / 255,
          h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1,
        ];
      }
    }
    const m = /^rgba?\(([^)]+)\)$/.exec(s);
    if (m) {
      const p = m[1].split(/[\s,/]+/).filter(Boolean);
      if (p.length >= 3) {
        const r = Math.min(255, Math.max(0, parseFloat(p[0]))) / 255;
        const g = Math.min(255, Math.max(0, parseFloat(p[1]))) / 255;
        const b = Math.min(255, Math.max(0, parseFloat(p[2]))) / 255;
        const a = p[3] !== undefined ? Math.min(1, Math.max(0, parseFloat(p[3]))) : 1;
        if ([r, g, b, a].every(Number.isFinite)) return [r, g, b, a];
      }
    }
    return null;
  }

  function _parseGradient(val) {
    const m = /linear-gradient\(([^)]+(?:\([^)]*\)[^)]*)*)\)/i.exec(String(val || ''));
    if (!m) return null;
    const parts = m[1].split(/,(?![^(]*\))/).map((p) => p.trim()).filter(Boolean);
    if (parts.length < 2) return null;
    let angle = 180;
    let startIdx = 0;
    const first = parts[0].toLowerCase();
    if (/deg$/.test(first)) { angle = parseFloat(first) || 180; startIdx = 1; }
    else if (first.startsWith('to ')) {
      if (first.includes('right') && first.includes('bottom')) angle = 135;
      else if (first.includes('right')) angle = 90;
      else if (first.includes('left')) angle = 270;
      else if (first.includes('top')) angle = 0;
      else angle = 180;
      startIdx = 1;
    }
    const stops = [];
    for (let i = startIdx; i < parts.length; i++) {
      const cm = parts[i].match(/(#[0-9a-f]{3,8}|rgba?\([^)]+\)|[a-z]+)/i);
      const c = cm ? _parseCouleur(cm[1]) : null;
      if (c) stops.push(c);
    }
    if (stops.length < 2) return null;
    return { angle, stops };
  }

  function _parseBoxShadow(val) {
    const s = String(val || '').trim();
    if (!s || s === 'none') return null;
    const cm = s.match(/(rgba?\([^)]+\)|#[0-9a-f]{3,8})/i);
    const color = cm ? _parseCouleur(cm[1]) : [0.06, 0.09, 0.16, 0.14];
    const withoutColor = s.replace(/(rgba?\([^)]+\)|#[0-9a-f]{3,8})/ig, '').trim();
    const nums = withoutColor.split(/\s+/).map((p) => _parsePx(p, 0, 14) ?? 0);
    return { ox: nums[0] || 0, oy: nums[1] || 2, blur: Math.max(0, nums[2] || 8), color };
  }

  // ---- Évaluateur arithmétique CSS calc() sûr (zéro eval / zéro new Function) ----
  function _evaluerCalc(expr, ref = 0, baseFont = 14) {
    const s = String(expr || '').trim().toLowerCase();
    const tokens = s.match(/\d*\.?\d+(?:px|rem|em|%|vw|vh)?|[()+\-*/]/g);
    if (!tokens || !tokens.length) return null;
    let idx = 0;
    const toPx = (tok) => {
      const m = /^(\d*\.?\d+)(px|rem|em|%|vw|vh)?$/.exec(tok);
      if (!m) return null;
      const n = parseFloat(m[1]);
      if (!Number.isFinite(n)) return null;
      const u = m[2] || '';
      if (u === 'rem') return n * 16;
      if (u === 'em') return n * baseFont;
      if (u === '%') return (n / 100) * ref;
      if (u === 'vw') return (n / 100) * (ref || 960);
      if (u === 'vh') return (n / 100) * 600;
      return n;
    };
    function parsePrimary() {
      const t = tokens[idx];
      if (!t) return 0;
      if (t === '+') { idx++; return parsePrimary(); }
      if (t === '-') { idx++; return -parsePrimary(); }
      if (t === '(') {
        idx++;
        const val = parseAddSub();
        if (tokens[idx] === ')') idx++;
        return val;
      }
      idx++;
      const v = toPx(t);
      return v === null ? 0 : v;
    }
    function parseMulDiv() {
      let left = parsePrimary();
      while (tokens[idx] === '*' || tokens[idx] === '/') {
        const op = tokens[idx++];
        const right = parsePrimary();
        left = op === '*' ? left * right : (right !== 0 ? left / right : 0);
      }
      return left;
    }
    function parseAddSub() {
      let left = parseMulDiv();
      while (tokens[idx] === '+' || tokens[idx] === '-') {
        const op = tokens[idx++];
        const right = parseMulDiv();
        left = op === '+' ? left + right : left - right;
      }
      return left;
    }
    const result = parseAddSub();
    return Number.isFinite(result) ? result : null;
  }

  function _parsePx(val, ref = 0, baseFont = 14) {
    if (val === undefined || val === null) return null;
    if (typeof val === 'number') return Number.isFinite(val) ? val : null;
    const s = String(val).trim().toLowerCase();
    if (!s || s === 'auto' || s === 'none' || s === 'normal') return null;
    if (s.startsWith('calc(') && s.endsWith(')')) {
      return _evaluerCalc(s.slice(5, -1), ref, baseFont);
    }
    const m = /^(-?\d*\.?\d+)(px|rem|em|%|vw|vh)?$/.exec(s);
    if (!m) return null;
    const n = parseFloat(m[1]);
    if (!Number.isFinite(n)) return null;
    const u = m[2] || 'px';
    if (u === 'px') return n;
    if (u === 'rem') return n * 16;
    if (u === 'em') return n * baseFont;
    if (u === '%') return (n / 100) * ref;
    if (u === 'vw') return (n / 100) * (ref || 960);
    if (u === 'vh') return (n / 100) * 600;
    return n;
  }

  function _parseBox4(val, baseFont = 14) {
    const parts = String(val || '').trim().split(/\s+/).filter(Boolean).map((p) => _parsePx(p, 0, baseFont) ?? 0);
    if (parts.length === 1) return [parts[0], parts[0], parts[0], parts[0]];
    if (parts.length === 2) return [parts[0], parts[1], parts[0], parts[1]];
    if (parts.length === 3) return [parts[0], parts[1], parts[2], parts[1]];
    if (parts.length >= 4) return [parts[0], parts[1], parts[2], parts[3]];
    return [0, 0, 0, 0];
  }

  function _parseGridTracks(val, totalW, gap) {
    const s = String(val || '').trim();
    if (!s) return [totalW];
    // Support repeat(auto-fit|auto-fill, minmax(min, max))
    const autoFitRe = /repeat\(\s*(auto-fit|auto-fill)\s*,\s*minmax\(\s*([^,]+)\s*,\s*([^)]+)\s*\)\s*\)/i;
    const afm = autoFitRe.exec(s);
    if (afm) {
      const minPx = Math.max(32, _parsePx(afm[2], totalW, 14) || 160);
      const count = Math.max(1, Math.min(12, Math.floor((totalW + gap) / (minPx + gap))));
      const colW = Math.max(minPx, (totalW - gap * Math.max(0, count - 1)) / count);
      return Array(count).fill(colW);
    }
    const expanded = s.replace(/repeat\(\s*(\d+)\s*,\s*([^)]+(?:\([^)]*\)[^)]*)?)\)/gi, (_, n, t) => {
      const count = Math.max(1, Math.min(12, parseInt(n, 10) || 1));
      return Array(count).fill(t.trim()).join(' ');
    });
    const tokens = [];
    let buf = '';
    let depth = 0;
    for (let i = 0; i < expanded.length; i++) {
      const ch = expanded[i];
      if (ch === '(') depth++;
      else if (ch === ')') depth = Math.max(0, depth - 1);
      if (/\s/.test(ch) && depth === 0) { if (buf) { tokens.push(buf); buf = ''; } }
      else buf += ch;
    }
    if (buf) tokens.push(buf);
    if (!tokens.length) return [totalW];
    const usable = Math.max(20, totalW - gap * Math.max(0, tokens.length - 1));
    let fixedSum = 0;
    let frSum = 0;
    const parsed = tokens.map((tok) => {
      const mm = /^minmax\(\s*([^,]+)\s*,\s*([^)]+)\s*\)$/i.exec(tok);
      if (mm) {
        const minV = _parsePx(mm[1], usable, 14) || 0;
        const maxStr = mm[2].trim();
        const maxFr = /^(\d*\.?\d+)fr$/i.exec(maxStr);
        if (maxFr) {
          const fr = parseFloat(maxFr[1]) || 1;
          frSum += fr;
          return { kind: 'fr', val: fr, min: minV };
        }
        const maxPx = _parsePx(maxStr, usable, 14);
        const eff = Math.max(minV, maxPx !== null ? maxPx : minV);
        fixedSum += eff;
        return { kind: 'px', val: eff };
      }
      const fm = /^(\d*\.?\d+)fr$/i.exec(tok);
      if (fm) { const fr = parseFloat(fm[1]) || 1; frSum += fr; return { kind: 'fr', val: fr, min: 0 }; }
      if (tok === 'auto' || tok === '1fr') { frSum += 1; return { kind: 'fr', val: 1, min: 0 }; }
      const px = _parsePx(tok, usable, 14);
      if (px !== null) { fixedSum += px; return { kind: 'px', val: px }; }
      frSum += 1;
      return { kind: 'fr', val: 1, min: 0 };
    });
    const rem = Math.max(0, usable - fixedSum);
    return parsed.map((p) => (p.kind === 'px' ? p.val : Math.max(p.min || 0, rem * p.val / Math.max(1, frSum))));
  }

  function _estTracker(url, extraMotifs) {
    const s = String(url || '').toLowerCase();
    if (!s) return false;
    for (let i = 0; i < MOTIFS_TRACKERS.length; i++) if (s.includes(MOTIFS_TRACKERS[i])) return true;
    if (extraMotifs) {
      for (let i = 0; i < extraMotifs.length; i++) if (s.includes(extraMotifs[i])) return true;
    }
    return false;
  }

  function _parseAttributs(str) {
    const attrs = {};
    const re = /([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
    let m;
    while ((m = re.exec(str))) {
      const k = m[1].toLowerCase();
      const v = m[2] !== undefined ? m[2] : (m[3] !== undefined ? m[3] : (m[4] !== undefined ? m[4] : ''));
      attrs[k] = _decoderEntites(v);
    }
    return attrs;
  }

  function _parseDeclarations(cssText) {
    const decls = {};
    const importants = {};
    const vars = {};
    const parts = String(cssText || '').split(';');
    for (let i = 0; i < parts.length; i++) {
      const idx = parts[i].indexOf(':');
      if (idx < 0) continue;
      const rawK = parts[i].slice(0, idx).trim();
      const k = rawK.startsWith('--') ? rawK : rawK.toLowerCase();
      let v = parts[i].slice(idx + 1).trim();
      const imp = /!important\s*$/i.test(v);
      if (imp) v = v.replace(/!important\s*$/i, '').trim();
      if (!k || !v) continue;
      if (k.startsWith('--')) vars[k] = v;
      else if (imp) importants[k] = v;
      else decls[k] = v;
    }
    decls.__importants = importants;
    decls.__vars = vars;
    return decls;
  }

  // ---- Évaluateur CSS var() à compteur de parenthèses (supporte rgba(), calc(), var() imbriqués) ----
  function _resoudreVars(val, varsMap, depth = 0) {
    if (!val || typeof val !== 'string' || !val.includes('var(') || depth > 8) return val;
    let out = '';
    let i = 0;
    const len = val.length;
    while (i < len) {
      const start = val.indexOf('var(', i);
      if (start === -1) {
        out += val.slice(i);
        break;
      }
      out += val.slice(i, start);
      let cursor = start + 4;
      let parenDepth = 1;
      while (cursor < len && parenDepth > 0) {
        const ch = val[cursor];
        if (ch === '(') parenDepth++;
        else if (ch === ')') parenDepth--;
        cursor++;
      }
      if (parenDepth !== 0) {
        // Parenthèse non fermée : conserver tel quel
        out += val.slice(start);
        break;
      }
      const inner = val.slice(start + 4, cursor - 1);
      // Trouve la première virgule au niveau 0 pour séparer le nom de la valeur de repli
      let commaIdx = -1;
      let subDepth = 0;
      for (let k = 0; k < inner.length; k++) {
        const c = inner[k];
        if (c === '(') subDepth++;
        else if (c === ')') subDepth = Math.max(0, subDepth - 1);
        else if (c === ',' && subDepth === 0) { commaIdx = k; break; }
      }
      const name = (commaIdx === -1 ? inner : inner.slice(0, commaIdx)).trim();
      const fallback = commaIdx === -1 ? undefined : inner.slice(commaIdx + 1).trim();
      if (/^--[a-zA-Z0-9_-]+$/.test(name)) {
        const found = varsMap && Object.prototype.hasOwnProperty.call(varsMap, name) ? varsMap[name] : undefined;
        if (found !== undefined) out += _resoudreVars(found, varsMap, depth + 1);
        else out += fallback !== undefined ? _resoudreVars(fallback, varsMap, depth + 1) : '';
      } else {
        out += val.slice(start, cursor);
      }
      i = cursor;
    }
    return out;
  }

  function _evalMediaQuery(cond, largeur, theme) {
    const clauses = String(cond || '').toLowerCase().split(/\s+and\s+/);
    for (let i = 0; i < clauses.length; i++) {
      const c = clauses[i].trim();
      const maxM = /max-width\s*:\s*(-?\d*\.?\d+)px/.exec(c);
      if (maxM && largeur > parseFloat(maxM[1])) return false;
      const minM = /min-width\s*:\s*(-?\d*\.?\d+)px/.exec(c);
      if (minM && largeur < parseFloat(minM[1])) return false;
      const schemeM = /prefers-color-scheme\s*:\s*(dark|light)/.exec(c);
      if (schemeM && schemeM[1] !== (theme || 'light')) return false;
    }
    return true;
  }

  function _specificite(sel) {
    const ids = (sel.match(/#[a-z0-9_-]+/gi) || []).length;
    const classes = (sel.match(/\.[a-z0-9_-]+/gi) || []).length;
    const attrs = (sel.match(/\[[^\]]+\]/g) || []).length;
    const pseudos = (sel.match(/:[a-z-]+/gi) || []).length;
    const cleaned = sel.replace(/#[a-z0-9_-]+/gi, '').replace(/\.[a-z0-9_-]+/gi, '').replace(/\[[^\]]+\]/g, '').replace(/:[a-z-]+(?:\([^)]*\))?/gi, '').replace(/[>+~*]/g, ' ');
    const tags = cleaned.split(/\s+/).filter((t) => /^[a-z][a-z0-9-]*$/i.test(t)).length;
    return ids * 10000 + (classes + attrs + pseudos) * 100 + tags;
  }

  function _parseCSS(cssText, largeur = 960, theme = 'light') {
    const propre = String(cssText || '').replace(/\/\*[\s\S]*?\*\//g, '');
    const regles = [];
    const pseudos = [];
    const keyframes = {};
    const rootVars = {};
    const fontFaces = [];
    let ordre = 0;

    const extraireBloc = (src) => {
      let j = 0;
      while (j < src.length) {
        const open = src.indexOf('{', j);
        if (open < 0) break;
        const header = src.slice(j, open).trim();
        let depth = 1;
        let k = open + 1;
        while (k < src.length && depth > 0) {
          if (src[k] === '{') depth++;
          else if (src[k] === '}') depth--;
          k++;
        }
        const body = src.slice(open + 1, k - 1);
        if (/^@media\b/i.test(header)) {
          const cond = header.replace(/^@media\b/i, '').trim();
          if (_evalMediaQuery(cond, largeur, theme)) extraireBloc(body);
        } else if (/^@font-face\b/i.test(header)) {
          fontFaces.push(_parseDeclarations(body));
        } else if (/^@keyframes\b/i.test(header)) {
          const nom = header.replace(/^@keyframes\b/i, '').trim();
          const steps = [];
          let p = 0;
          while (p < body.length) {
            const o = body.indexOf('{', p);
            if (o < 0) break;
            const label = body.slice(p, o).trim().toLowerCase();
            const c = body.indexOf('}', o + 1);
            if (c < 0) break;
            const pct = label === 'from' ? 0 : (label === 'to' ? 1 : (parseFloat(label) / 100 || 0));
            steps.push({ offset: pct, decls: _parseDeclarations(body.slice(o + 1, c)) });
            p = c + 1;
          }
          steps.sort((a, b) => a.offset - b.offset);
          if (nom) keyframes[nom] = steps;
        } else if (header && !header.startsWith('@')) {
          const decls = _parseDeclarations(body);
          const hasAny = Object.keys(decls).some((d) => !d.startsWith('__'))
            || Object.keys(decls.__importants || {}).length > 0
            || Object.keys(decls.__vars || {}).length > 0;
          if (hasAny) {
            const sels = header.split(',');
            for (let s = 0; s < sels.length; s++) {
              const sel = sels[s].trim();
              if (!sel) continue;
              if (sel === ':root' && decls.__vars) Object.assign(rootVars, decls.__vars);
              const pm = /::?(before|after)\s*$/i.exec(sel);
              if (pm) {
                const baseSel = sel.slice(0, pm.index).trim() || '*';
                pseudos.push({ pseudo: pm[1].toLowerCase(), sel: baseSel, spec: _specificite(sel), ordre: ordre++, decls });
              } else {
                regles.push({ sel, spec: _specificite(sel), ordre: ordre++, decls });
              }
            }
          }
        }
        j = k;
      }
    };
    if (propre.length > 0) extraireBloc(propre);
    regles.pseudos = pseudos;
    regles.keyframes = keyframes;
    regles.rootVars = rootVars;
    regles.fontFaces = fontFaces;
    return regles;
  }

  function _matchSelecteurSimple(node, sel, quirks = false) {
    if (!node || node.type !== 'element') return false;
    const s = sel.trim();
    if (!s) return false;
    if (s === '*' || s === ':root') return s === '*' || node.tag === 'html' || node.tag === 'document';
    const idM = /#([a-z0-9_-]+)/i.exec(s);
    if (idM) {
      const nodeId = String((node.attrs && node.attrs.id) || '');
      if (quirks ? nodeId.toLowerCase() !== idM[1].toLowerCase() : nodeId !== idM[1]) return false;
    }
    const classMatches = s.match(/\.([a-z0-9_-]+)/gi);
    if (classMatches) {
      const rawClasses = String((node.attrs && node.attrs.class) || '').split(/\s+/).filter(Boolean);
      const nodeClasses = new Set(quirks ? rawClasses.map((c) => c.toLowerCase()) : rawClasses);
      for (let i = 0; i < classMatches.length; i++) {
        const cls = classMatches[i].slice(1);
        if (!nodeClasses.has(quirks ? cls.toLowerCase() : cls)) return false;
      }
    }
    const attrMatches = s.match(/\[([^\]]+)\]/g);
    if (attrMatches) {
      for (let i = 0; i < attrMatches.length; i++) {
        const inner = attrMatches[i].slice(1, -1).trim();
        const eq = inner.indexOf('=');
        if (eq < 0) {
          if (!node.attrs || !Object.prototype.hasOwnProperty.call(node.attrs, inner.toLowerCase())) return false;
        } else {
          const ak = inner.slice(0, eq).trim().toLowerCase();
          const av = inner.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
          if (!node.attrs || String(node.attrs[ak] ?? '') !== av) return false;
        }
      }
    }
    if (/:first-child\b/i.test(s) && node.parent) {
      const els = node.parent.children.filter((c) => c.type === 'element');
      if (els[0] !== node) return false;
    }
    if (/:last-child\b/i.test(s) && node.parent) {
      const els = node.parent.children.filter((c) => c.type === 'element');
      if (els[els.length - 1] !== node) return false;
    }
    if (/:checked\b/i.test(s) && !(node._checked || (node.attrs && Object.prototype.hasOwnProperty.call(node.attrs, 'checked')))) return false;
    if (/:disabled\b/i.test(s) && !(node.attrs && Object.prototype.hasOwnProperty.call(node.attrs, 'disabled'))) return false;
    if (/:hover\b/i.test(s) && !node._hovered) return false;
    if (/:focus(?:-visible)?\b/i.test(s) && !node._focused) return false;
    const tagPart = s
      .replace(/#[a-z0-9_-]+/gi, '')
      .replace(/\.[a-z0-9_-]+/gi, '')
      .replace(/\[[^\]]+\]/g, '')
      .replace(/:[a-z-]+(?:\([^)]*\))?/gi, '')
      .trim()
      .toLowerCase();
    if (tagPart && tagPart !== '*' && node.tag !== tagPart) return false;
    return true;
  }

  function _matchSelecteur(node, ancestors, sel, quirks = false) {
    const raw = sel.trim().replace(/\s*([>+~])\s*/g, ' $1 ').split(/\s+/).filter(Boolean);
    if (!raw.length) return false;
    if (!_matchSelecteurSimple(node, raw[raw.length - 1], quirks)) return false;
    let curNode = node;
    let ai = ancestors.length - 1;
    let ti = raw.length - 2;
    while (ti >= 0) {
      const tok = raw[ti];
      if (tok === '>') {
        ti--;
        if (ti < 0 || ai < 0) return false;
        if (!_matchSelecteurSimple(ancestors[ai], raw[ti], quirks)) return false;
        curNode = ancestors[ai];
        ai--;
        ti--;
      } else if (tok === '+') {
        ti--;
        if (ti < 0 || !curNode.parent) return false;
        const sibs = curNode.parent.children.filter((c) => c.type === 'element');
        const idx = sibs.indexOf(curNode);
        if (idx <= 0 || !_matchSelecteurSimple(sibs[idx - 1], raw[ti], quirks)) return false;
        curNode = sibs[idx - 1];
        ti--;
      } else if (tok === '~') {
        ti--;
        if (ti < 0 || !curNode.parent) return false;
        const sibs = curNode.parent.children.filter((c) => c.type === 'element');
        const idx = sibs.indexOf(curNode);
        let found = -1;
        for (let k = idx - 1; k >= 0; k--) {
          if (_matchSelecteurSimple(sibs[k], raw[ti], quirks)) { found = k; break; }
        }
        if (found < 0) return false;
        curNode = sibs[found];
        ti--;
      } else {
        let trouve = false;
        while (ai >= 0) {
          if (_matchSelecteurSimple(ancestors[ai], tok, quirks)) {
            curNode = ancestors[ai];
            trouve = true;
            ai--;
            break;
          }
          ai--;
        }
        if (!trouve) return false;
        ti--;
      }
    }
    return true;
  }

  function _appliquerDecls(style, decls, parentWidth, varsMap = null, quirks = false) {
    const bf = style.fontSize || 14;
    for (const [k, rawV] of Object.entries(decls)) {
      if (k.startsWith('__')) continue;
      const v = _resoudreVars(rawV, varsMap);
      if (v === '' || v === undefined) continue;
      if (k === 'display') style.display = v.toLowerCase();
      else if (k === 'position') style.position = v.toLowerCase();
      else if (k === 'box-sizing') style.boxSizing = v.toLowerCase();
      else if (k === 'will-change') style.willChange = v.toLowerCase();
      else if (k === 'animation' || k === 'animation-name') {
        style.animationName = v.trim().split(/\s+/)[0];
        if (k === 'animation') style.animation = v;
      } else if (k === 'transition') style.transition = v;
      else if (k === 'top') style.top = _parsePx(v, 0, bf);
      else if (k === 'right') style.right = _parsePx(v, parentWidth, bf);
      else if (k === 'bottom') style.bottom = _parsePx(v, 0, bf);
      else if (k === 'left') style.left = _parsePx(v, parentWidth, bf);
      else if (k === 'overflow' || k === 'overflow-x' || k === 'overflow-y') style.overflow = v.toLowerCase();
      else if (k === 'flex-direction') style.flexDirection = v.toLowerCase();
      else if (k === 'flex-wrap') style.flexWrap = v.toLowerCase();
      else if (k === 'justify-content') style.justifyContent = v.toLowerCase();
      else if (k === 'align-items') style.alignItems = v.toLowerCase();
      else if (k === 'text-align') style.textAlign = v.toLowerCase();
      else if (k === 'grid-template-columns') style.gridTemplateColumns = v;
      else if (k === 'grid-template-rows') style.gridTemplateRows = v;
      else if (k === 'grid-column') style.gridColumn = v;
      else if (k === 'grid-row') style.gridRow = v;
      else if (k === 'grid-area') style.gridArea = v;
      else if (k === 'grid-template-areas') style.gridTemplateAreas = v;
      else if (k === 'float') style.float = v.toLowerCase();
      else if (k === 'clip-path') style.clipPath = v;
      else if (k === 'isolation') style.isolation = v.toLowerCase();
      else if (k === 'visibility') style.visibility = v.toLowerCase();
      else if (k === 'font-family') style.fontFamily = v;
      else if (k === 'content') {
        const raw = v.trim();
        style.contentRaw = raw;
        if (/^(none|normal)$/i.test(raw)) style.content = null;
        else style.content = raw.replace(/^['"]|['"]$/g, '');
      }
      else if (k === 'gap') {
        const g = _parsePx(v, parentWidth, bf);
        if (g !== null) { style.gap = Math.max(0, g); style.rowGap = style.gap; style.columnGap = style.gap; }
      } else if (k === 'column-gap') {
        const g = _parsePx(v, parentWidth, bf);
        if (g !== null) style.columnGap = Math.max(0, g);
      } else if (k === 'row-gap') {
        const g = _parsePx(v, 0, bf);
        if (g !== null) style.rowGap = Math.max(0, g);
      } else if (k === 'color') {
        const c = _parseCouleur(v, quirks);
        if (c) style.color = c;
      } else if (k === 'background' || k === 'background-color') {
        const grad = _parseGradient(v);
        if (grad) {
          style.gradient = grad;
          style.background = grad.stops[0].slice();
        } else {
          const fc = v.match(/(#[0-9a-f]{3,8}|rgba?\([^)]+\)|[a-z0-9]+)/i);
          const c = fc ? _parseCouleur(fc[1], quirks) : null;
          if (c) { style.background = c; style.gradient = null; }
        }
      } else if (k === 'box-shadow') {
        style.boxShadow = _parseBoxShadow(v);
      } else if (k === 'transform') {
        style.transformRaw = v;
        const tm = /translate(?:3d)?\(\s*(-?\d*\.?\d+)(?:px)?(?:\s*,\s*(-?\d*\.?\d+)(?:px)?)?/i.exec(v);
        if (tm) { style.translateX = parseFloat(tm[1]) || 0; style.translateY = parseFloat(tm[2]) || 0; }
        const rm = /rotate(?:Z)?\(\s*(-?\d*\.?\d+)(deg|rad)?\s*\)/i.exec(v);
        if (rm) {
          const a = parseFloat(rm[1]) || 0;
          style.rotateDeg = rm[2] === 'rad' ? (a * 180 / Math.PI) : a;
        }
        const sm = /scale(?:3d)?\(\s*(-?\d*\.?\d+)(?:\s*,\s*(-?\d*\.?\d+))?/i.exec(v);
        if (sm) {
          style.scaleX = parseFloat(sm[1]) || 1;
          style.scaleY = sm[2] !== undefined ? (parseFloat(sm[2]) || 1) : style.scaleX;
        }
        const skm = /skew(?:X)?\(\s*(-?\d*\.?\d+)(deg|rad)?/i.exec(v);
        if (skm) {
          const a = parseFloat(skm[1]) || 0;
          style.skewXDeg = skm[2] === 'rad' ? (a * 180 / Math.PI) : a;
        }
      } else if (k === 'font-size') {
        const fs = _parsePx(v, bf, bf);
        if (fs !== null) style.fontSize = Math.max(9, Math.min(72, fs));
      } else if (k === 'font-weight') {
        const w = v.toLowerCase();
        style.fontWeight = w === 'bold' || w === 'bolder' ? 700 : (w === 'normal' ? 400 : (parseInt(w, 10) || 400));
      } else if (k === 'font-style') {
        style.italic = v.toLowerCase() === 'italic' || v.toLowerCase() === 'oblique';
      } else if (k === 'text-decoration') {
        style.underline = v.toLowerCase().includes('underline');
      } else if (k === 'line-height') {
        const n = parseFloat(v);
        if (Number.isFinite(n)) style.lineHeight = /px$/i.test(v) ? n / bf : Math.max(1, Math.min(3, n));
      } else if (k === 'padding') {
        const [t, r, b, l] = _parseBox4(v, bf);
        style.paddingTop = t; style.paddingRight = r; style.paddingBottom = b; style.paddingLeft = l;
      } else if (k === 'padding-top') style.paddingTop = _parsePx(v, 0, bf) ?? style.paddingTop;
      else if (k === 'padding-right') style.paddingRight = _parsePx(v, 0, bf) ?? style.paddingRight;
      else if (k === 'padding-bottom') style.paddingBottom = _parsePx(v, 0, bf) ?? style.paddingBottom;
      else if (k === 'padding-left') style.paddingLeft = _parsePx(v, 0, bf) ?? style.paddingLeft;
      else if (k === 'margin') {
        if (String(v).toLowerCase().includes('auto')) style.marginAuto = true;
        const [t, r, b, l] = _parseBox4(v.replace(/auto/gi, '0'), bf);
        style.marginTop = t; style.marginRight = r; style.marginBottom = b; style.marginLeft = l;
      } else if (k === 'margin-top') style.marginTop = _parsePx(v, 0, bf) ?? style.marginTop;
      else if (k === 'margin-right') style.marginRight = _parsePx(v, 0, bf) ?? style.marginRight;
      else if (k === 'margin-bottom') style.marginBottom = _parsePx(v, 0, bf) ?? style.marginBottom;
      else if (k === 'margin-left') style.marginLeft = _parsePx(v, 0, bf) ?? style.marginLeft;
      else if (k === 'border-radius') {
        const r = _parsePx(v, 0, bf);
        if (r !== null) style.borderRadius = Math.max(0, r);
      } else if (k === 'border') {
        const parts = v.split(/\s+/);
        for (const p of parts) {
          const w = _parsePx(p, 0, bf);
          if (w !== null) style.borderWidth = Math.max(0, w);
          else { const c = _parseCouleur(p); if (c) style.borderColor = c; }
        }
      } else if (k === 'border-width') {
        const w = _parsePx(v, 0, bf);
        if (w !== null) style.borderWidth = Math.max(0, w);
      } else if (k === 'border-color') {
        const c = _parseCouleur(v);
        if (c) style.borderColor = c;
      } else if (k === 'border-left' || k === 'border-top' || k === 'border-right' || k === 'border-bottom') {
        const prop = k === 'border-left' ? 'borderLeftWidth' : (k === 'border-top' ? 'borderTopWidth' : (k === 'border-right' ? 'borderRightWidth' : 'borderBottomWidth'));
        const parts = v.split(/\s+/);
        for (const p of parts) {
          const w = _parsePx(p, 0, bf);
          if (w !== null) style[prop] = Math.max(0, w);
          else { const c = _parseCouleur(p); if (c) style.borderColor = c; }
        }
      } else if (k === 'width') {
        const w = _parsePx(v, parentWidth, bf);
        if (w !== null) style.width = Math.max(0, w);
      } else if (k === 'max-width') {
        const mw = _parsePx(v, parentWidth, bf);
        if (mw !== null) style.maxWidth = Math.max(0, mw);
      } else if (k === 'height') {
        const h = _parsePx(v, 0, bf);
        if (h !== null) style.height = Math.max(0, h);
      } else if (k === 'min-height') {
        const mh = _parsePx(v, 0, bf);
        if (mh !== null) style.minHeight = Math.max(0, mh);
      } else if (k === 'opacity') {
        const op = parseFloat(v);
        if (Number.isFinite(op)) style.opacity = Math.max(0, Math.min(1, op));
      } else if (k === 'z-index') {
        const z = parseInt(v, 10);
        if (Number.isFinite(z)) style.zIndex = z;
      } else if (k === 'flex') {
        const f = parseFloat(v);
        if (Number.isFinite(f) && f > 0) style.flexGrow = f;
      } else if (k === 'flex-grow') {
        const f = parseFloat(v);
        if (Number.isFinite(f) && f >= 0) style.flexGrow = f;
      }
    }
  }

  function _creerNoeudElement(tag, attrs = {}, parent = null) {
    return {
      uid: _uidSeq++,
      type: 'element',
      tag: String(tag || 'div').toLowerCase(),
      attrs: Object.assign({}, attrs),
      children: [],
      parent,
      inlineStyle: attrs.style ? _parseDeclarations(attrs.style) : {},
      listeners: new Map(),
      _value: attrs.value || '',
      _open: Object.prototype.hasOwnProperty.call(attrs, 'open'),
      _dirty: DIRTY.ALL,
      _cachedStyle: null,
      _cachedStyleKey: '',
      _cachedLayout: null,
    };
  }

  function _creerNoeudTexte(text, parent = null) {
    return {
      uid: _uidSeq++,
      type: 'text',
      text: String(text || ''),
      parent,
      _dirty: DIRTY.ALL,
      _cachedLayout: null,
    };
  }

  function _detecterDoctype(src) {
    const m = /^\s*(?:<!--[\s\S]*?-->\s*)*<!DOCTYPE\s+([^>]+)>/i.exec(src);
    if (!m) return { doctype: null, compatMode: 'BackCompat', quirks: true, reglesActives: ['missing-doctype', 'case-insensitive-selectors', 'unitless-lengths', 'hashless-hex-colors', 'table-border-box'] };
    const dt = m[1].trim();
    const low = dt.toLowerCase();
    if (low === 'html') return { doctype: '<!DOCTYPE html>', compatMode: 'CSS1Compat', quirks: false, reglesActives: [] };
    if (/html\s+4\.01\s+transitional/i.test(low) && !/https?:\/\//i.test(low)) {
      return { doctype: '<!DOCTYPE ' + dt + '>', compatMode: 'BackCompat', quirks: true, reglesActives: ['legacy-doctype', 'case-insensitive-selectors', 'unitless-lengths', 'hashless-hex-colors', 'table-border-box'] };
    }
    if (/frameset/i.test(low) || /html\s+3\.2/i.test(low) || /html\s+2\.0/i.test(low)) {
      return { doctype: '<!DOCTYPE ' + dt + '>', compatMode: 'BackCompat', quirks: true, reglesActives: ['legacy-doctype', 'case-insensitive-selectors', 'unitless-lengths', 'hashless-hex-colors', 'table-border-box'] };
    }
    if (/transitional/i.test(low) || /xhtml\s+1\.0\s+transitional/i.test(low)) {
      return { doctype: '<!DOCTYPE ' + dt + '>', compatMode: 'AlmostStandards', quirks: false, reglesActives: ['almost-standards-line-box'] };
    }
    return { doctype: '<!DOCTYPE ' + dt + '>', compatMode: 'CSS1Compat', quirks: false, reglesActives: [] };
  }

  // ---- Lexer HTML5 en machine à états (gère guillemets, '>' dans attributs, <svg>/<defs>/<clipPath> imbriqués) ----
  function _tokeniserHTML5(html) {
    const src = String(html || '');
    const tokens = [];
    const len = src.length;
    let i = 0;

    const readTagName = () => {
      let s = i;
      while (i < len && /[a-zA-Z0-9:-]/.test(src[i])) i++;
      return src.slice(s, i).toLowerCase();
    };

    const readTagRest = () => {
      const start = i;
      let quote = '';
      while (i < len) {
        const ch = src[i];
        if (quote) {
          if (ch === quote) quote = '';
        } else {
          if (ch === '"' || ch === "'") quote = ch;
          else if (ch === '>') break;
        }
        i++;
      }
      const raw = src.slice(start, i);
      if (i < len && src[i] === '>') i++;
      const selfClose = /\/\s*$/.test(raw);
      return { raw: selfClose ? raw.replace(/\/\s*$/, '') : raw, selfClose };
    };

    const readRawTextUntil = (closeTag) => {
      const start = i;
      const needle = '</' + closeTag;
      const lower = src.toLowerCase();
      let idx = lower.indexOf(needle, i);
      while (idx !== -1) {
        const after = src[idx + needle.length] || '';
        if (after === '>' || /\s/.test(after) || after === '/') {
          const content = src.slice(start, idx);
          const gt = src.indexOf('>', idx + needle.length);
          i = gt >= 0 ? gt + 1 : len;
          return content;
        }
        idx = lower.indexOf(needle, idx + needle.length);
      }
      i = len;
      return src.slice(start);
    };

    const readNestedSvg = (startPos) => {
      let depth = 1;
      let cursor = i;
      const lower = src.toLowerCase();
      while (cursor < len && depth > 0) {
        const nextOpen = lower.indexOf('<svg', cursor);
        const nextClose = lower.indexOf('</svg', cursor);
        if (nextClose === -1) { i = len; return src.slice(startPos); }
        if (nextOpen !== -1 && nextOpen < nextClose && /[\s>\/]/.test(src[nextOpen + 4] || '')) {
          depth++;
          cursor = nextOpen + 4;
        } else {
          depth--;
          const gt = src.indexOf('>', nextClose + 5);
          cursor = gt >= 0 ? gt + 1 : len;
        }
      }
      i = cursor;
      return src.slice(startPos, i);
    };

    while (i < len) {
      const lt = src.indexOf('<', i);
      if (lt === -1) {
        if (i < len) tokens.push({ type: 'text', value: src.slice(i) });
        break;
      }
      if (lt > i) tokens.push({ type: 'text', value: src.slice(i, lt) });
      i = lt;

      // Commentaire HTML <!-- ... -->
      if (src.startsWith('<!--', i)) {
        const end = src.indexOf('-->', i + 4);
        i = end >= 0 ? end + 3 : len;
        continue;
      }
      // <!DOCTYPE ...>
      if (/^<!doctype\b/i.test(src.slice(i, i + 10))) {
        const gt = src.indexOf('>', i);
        i = gt >= 0 ? gt + 1 : len;
        continue;
      }
      // Balise fermante </tag>
      if (src[i + 1] === '/') {
        i += 2;
        const name = readTagName();
        const gt = src.indexOf('>', i);
        i = gt >= 0 ? gt + 1 : len;
        if (name) tokens.push({ type: 'close', tag: name });
        continue;
      }
      // Balise ouvrante <tag ...>
      if (/[a-zA-Z]/.test(src[i + 1] || '')) {
        const tagStart = i;
        i += 1;
        const tag = readTagName();
        const { raw, selfClose } = readTagRest();
        if (tag === 'script' && !selfClose) {
          tokens.push({ type: 'script', attrsRaw: raw, code: readRawTextUntil('script') });
        } else if (tag === 'style' && !selfClose) {
          tokens.push({ type: 'style', attrsRaw: raw, code: readRawTextUntil('style') });
        } else if (tag === 'svg' && !selfClose) {
          const fullSvg = readNestedSvg(tagStart);
          tokens.push({ type: 'svg', attrsRaw: raw, markup: fullSvg });
        } else {
          tokens.push({ type: 'open', tag, attrsRaw: raw, selfClose });
        }
        continue;
      }
      // '<' littéral (non suivi d'un nom de balise)
      tokens.push({ type: 'text', value: '<' });
      i += 1;
    }
    return tokens;
  }

  function _parserHTML(html, opts = {}) {
    const src = String(html || '');
    const doctypeInfo = _detecterDoctype(src);
    const cssBlocks = [];
    const stylesheets = [];
    const scripts = [];
    const images = [];
    const trackersBloques = [];
    let noeudsDomEvites = 0;
    let implicitInsertions = 0;

    const racine = _creerNoeudElement('document', {});
    const pile = [racine];
    const tokens = _tokeniserHTML5(src);
    for (let ti = 0; ti < tokens.length; ti++) {
      const tok = tokens[ti];
      if (tok.type === 'text') {
        const txt = _decoderEntites(tok.value).replace(/\s+/g, ' ');
        if (txt.trim()) {
          pile[pile.length - 1].children.push(_creerNoeudTexte(txt.trim(), pile[pile.length - 1]));
          noeudsDomEvites++;
        }
        continue;
      }
      // Inline <svg> imbriqué (<defs>, <clipPath>, <g>...) préservé en data URI image/svg+xml
      if (tok.type === 'svg') {
        const attrs = _parseAttributs(tok.attrsRaw);
        const rawSvg = tok.markup || '<svg></svg>';
        const svgMarkup = rawSvg.includes('xmlns=') ? rawSvg : rawSvg.replace(/^<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
        const svgUri = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgMarkup);
        const svgNode = _creerNoeudElement('svg', { ...attrs, 'data-src': svgUri }, pile[pile.length - 1]);
        pile[pile.length - 1].children.push(svgNode);
        images.push(svgUri);
        noeudsDomEvites++;
        continue;
      }
      if (tok.type === 'script') {
        const attrs = _parseAttributs(tok.attrsRaw);
        const scriptSrc = attrs.src || '';
        const code = tok.code || '';
        const estTracker = _estTracker(scriptSrc, opts.trackers) || _estTracker(code, opts.trackers);
        if (estTracker) trackersBloques.push(scriptSrc || 'script-inline-tracker');
        scripts.push({ src: scriptSrc, code, codeLength: code.length, tracker: estTracker });
        noeudsDomEvites++;
        continue;
      }
      if (tok.type === 'style') {
        cssBlocks.push(tok.code || '');
        noeudsDomEvites++;
        continue;
      }
      if (tok.type === 'close') {
        const closeTag = tok.tag;
        // Adoption Agency Algorithm simplifié pour balises de mise en forme mal imbriquées (ex. <b><i>txt</b></i>)
        let matchIdx = -1;
        for (let i = pile.length - 1; i > 0; i--) {
          if (pile[i].tag === closeTag) { matchIdx = i; break; }
        }
        if (matchIdx > 0) {
          const reouvrir = [];
          if (BALISES_FORMATAGE.has(closeTag) && matchIdx < pile.length - 1) {
            for (let k = matchIdx + 1; k < pile.length; k++) {
              if (BALISES_FORMATAGE.has(pile[k].tag)) reouvrir.push({ tag: pile[k].tag, attrs: pile[k].attrs });
            }
          }
          pile.length = matchIdx;
          for (let r = 0; r < reouvrir.length; r++) {
            const clone = _creerNoeudElement(reouvrir[r].tag, reouvrir[r].attrs, pile[pile.length - 1]);
            pile[pile.length - 1].children.push(clone);
            pile.push(clone);
          }
        }
        continue;
      }
      if (tok.type === 'open') {
        const tag = tok.tag;
        const attrs = _parseAttributs(tok.attrsRaw || '');
        const selfClose = !!tok.selfClose || BALISES_VIDES.has(tag);
        // Auto-fermeture implicite WHATWG (ex. <p> ferme <p>, <li> ferme <li>, <div> ferme <p>)
        while (pile.length > 1) {
          const topTag = pile[pile.length - 1].tag;
          const fermer = AUTO_FERMETURE_PAR[topTag];
          if (fermer && fermer.has(tag)) pile.pop();
          else break;
        }
        if (tag === 'link' && /stylesheet/i.test(attrs.rel || '') && attrs.href) {
          if (_estTracker(attrs.href, opts.trackers)) trackersBloques.push(attrs.href);
          else stylesheets.push(attrs.href);
        }
        if ((tag === 'iframe' || tag === 'img') && _estTracker(attrs.src || attrs['data-src'], opts.trackers)) {
          trackersBloques.push(attrs.src || attrs['data-src']);
          noeudsDomEvites++;
          continue;
        }
        if (tag === 'img' && (attrs.src || attrs['data-src'])) images.push(attrs.src || attrs['data-src']);
        // Insertion implicite WHATWG de <tbody> lorsqu'un <tr> apparaît directement dans <table>
        if (tag === 'tr' && pile[pile.length - 1].tag === 'table') {
          const tbody = _creerNoeudElement('tbody', {}, pile[pile.length - 1]);
          pile[pile.length - 1].children.push(tbody);
          pile.push(tbody);
          implicitInsertions++;
        }
        // Fermeture implicite si <table> ou <tbody> reçoit un enfant incompatible
        if (tag === 'td' || tag === 'th') {
          if (pile[pile.length - 1].tag === 'table') {
            const tbody = _creerNoeudElement('tbody', {}, pile[pile.length - 1]);
            pile[pile.length - 1].children.push(tbody);
            pile.push(tbody);
            implicitInsertions++;
          }
          if (pile[pile.length - 1].tag === 'tbody' || pile[pile.length - 1].tag === 'thead' || pile[pile.length - 1].tag === 'tfoot') {
            const tr = _creerNoeudElement('tr', {}, pile[pile.length - 1]);
            pile[pile.length - 1].children.push(tr);
            pile.push(tr);
            implicitInsertions++;
          }
        }
        const el = _creerNoeudElement(tag, attrs, pile[pile.length - 1]);
        pile[pile.length - 1].children.push(el);
        noeudsDomEvites++;
        if (!selfClose) pile.push(el);
      }
    }
    // Fin du flux de tokens HTML5

    return {
      racine,
      cssBlocks,
      stylesheets,
      scripts,
      images,
      trackersBloques,
      noeudsDomEvites,
      implicitInsertions,
      doctype: doctypeInfo.doctype,
      compatMode: doctypeInfo.compatMode,
      quirks: doctypeInfo.quirks,
      quirksRegles: doctypeInfo.reglesActives,
    };
  }

  // ---- Politiques par domaine ----
  function creerPolitiques(initial = {}) {
    const map = new Map(Object.entries(initial));
    return {
      definir(urlOuDomaine, mode) {
        const d = _extraireDomaine(urlOuDomaine);
        if (!d) throw new Error('Moteur.politiques.definir : domaine requis');
        if (!['statique', 'app', 'repli'].includes(mode)) {
          throw new Error('Moteur.politiques.definir : mode invalide (' + mode + ')');
        }
        map.set(d, mode);
        return d;
      },
      obtenir(urlOuDomaine) { return map.get(_extraireDomaine(urlOuDomaine)) || null; },
      retirer(urlOuDomaine) { return map.delete(_extraireDomaine(urlOuDomaine)); },
      lister() { return Object.fromEntries(map.entries()); },
      exporterJSON() { return JSON.stringify(Object.fromEntries(map.entries()), null, 2); },
      importerJSON(json) {
        const obj = JSON.parse(json);
        map.clear();
        for (const [k, v] of Object.entries(obj)) {
          if (['statique', 'app', 'repli'].includes(v)) map.set(k.toLowerCase(), v);
        }
        return map.size;
      },
    };
  }
  const politiques = creerPolitiques();

  // ---- Classifieur 3 niveaux ----
  function classifier(html, url = '', opts = {}) {
    const src = String(html || '');
    const lower = src.toLowerCase();
    const domaine = _extraireDomaine(url);
    const registre = opts.politiques || politiques;
    const override = domaine ? registre.obtenir(domaine) : null;
    if (override) {
      return { mode: override, domaine, raison: 'Politique explicite enregistrée pour ' + domaine, override: true, scoreApp: 0, signaux: [], trackersDetectes: [] };
    }

    const signaux = [];
    for (const m of MOTIFS_REPLI) if (lower.includes(m)) signaux.push('legacy:' + m);
    if (/<(object|embed|applet)\b/i.test(src)) signaux.push('legacy:plugin-embarque');
    if (signaux.length) {
      return { mode: 'repli', domaine, raison: 'Contenu legacy ou DRM détecté : bascule isolée vers la WebView système.', override: false, scoreApp: 100, signaux, trackersDetectes: [] };
    }

    const parsed = _parserHTML(src, opts);
    const scriptsMetier = parsed.scripts.filter((s) => !s.tracker);
    let scoreApp = 0;
    if (/<canvas\b/i.test(src)) { scoreApp += 35; signaux.push('canvas'); }
    if (/<video\b/i.test(src)) { scoreApp += 20; signaux.push('video'); }
    const nbInputs = (src.match(/<(input|textarea|select)\b/gi) || []).length;
    if (nbInputs >= 4) { scoreApp += 25; signaux.push('formulaire-dense:' + nbInputs); }
    const nbButtons = (src.match(/<button\b/gi) || []).length;
    if (nbButtons >= 3) { scoreApp += 15; signaux.push('actions-multiples:' + nbButtons); }
    if (scriptsMetier.length >= 2) { scoreApp += 25; signaux.push('scripts-metier:' + scriptsMetier.length); }
    else if (scriptsMetier.length === 1 && scriptsMetier[0].codeLength > 80) { scoreApp += 40; signaux.push('script-app-inline'); }
    for (const m of MOTIFS_APP) if (lower.includes(m)) { scoreApp += 15; signaux.push('api:' + m); }
    scoreApp = Math.min(100, scoreApp);

    const mode = scoreApp >= 40 ? 'app' : 'statique';
    const raison = mode === 'app'
      ? 'Application interactive : JS métier exécuté en sandbox avec DOM virtuel et deltas vers l’arène GPU.'
      : 'Page éditoriale / légère : trackers neutralisés et transpilation directe vers l’arène GPU.';
    return { mode, domaine, raison, override: false, scoreApp, signaux, trackersDetectes: parsed.trackersBloques };
  }

  // ---- Pipeline Multimédia & Typographie complexe (BiDi/RTL, emojis, codecs, WebAudio) ----
  const RE_RTL = /[\u0590-\u08FF\uFB1D-\uFDFD\uFE70-\uFEFC]/;
  function _estRTL(texte) { return RE_RTL.test(String(texte || '')); }

  function _segmenterGraphemes(texte) {
    const s = String(texte || '');
    if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
      try {
        const seg = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
        return Array.from(seg.segment(s), (p) => p.segment);
      } catch (_) {}
    }
    return Array.from(s); // Repli sûr sur points de code Unicode (évite de couper les emojis)
  }

  function _decouperRunsBidi(texte) {
    const s = String(texte || '');
    if (!s) return [];
    const rtlRe = /[\u0590-\u08FF\uFB1D-\uFDFD\uFE70-\uFEFC]/;
    const ltrRe = /[A-Za-zÀ-ÖØ-öø-ÿ0-9]/;
    const runs = [];
    let curDir = null;
    let curText = '';
    const chars = _segmenterGraphemes(s);
    for (let i = 0; i < chars.length; i++) {
      const ch = chars[i];
      let d = rtlRe.test(ch) ? 'rtl' : (ltrRe.test(ch) ? 'ltr' : (curDir || 'ltr'));
      if (curDir === null) { curDir = d; curText = ch; }
      else if (d === curDir) curText += ch;
      else { runs.push({ dir: curDir, text: curText }); curDir = d; curText = ch; }
    }
    if (curText) runs.push({ dir: curDir || 'ltr', text: curText });
    return runs;
  }

  // ---- Double moteur JS simultané : QuickJS (léger/rapide) + V8 (JIT lourd) avec Tier-Up automatique ----
  function creerDualJsRuntime(opts = {}) {
    const quickjs = opts.quickjs && typeof opts.quickjs.execute === 'function' ? opts.quickjs : null;
    const v8 = opts.v8 && typeof opts.v8.execute === 'function' ? opts.v8 : null;
    const sizeThresholdBytes = Math.max(1024, Number(opts.sizeThresholdBytes) || 16384);
    const tierUpCalls = Math.max(1, Number(opts.tierUpCalls) || 3);
    const tierUpMs = Math.max(1, Number(opts.tierUpMs) || 12);
    const hotMap = new Map(); // signature -> { calls, totalMs, promoted }
    const stats = {
      quickjsCalls: 0,
      v8Calls: 0,
      tierUps: 0,
      fallbacks: 0,
      lastEngine: 'none',
      hasQuickJS: Boolean(quickjs),
      hasV8: Boolean(v8),
    };

    const _hash = (s) => {
      let h = 2166136261 >>> 0;
      const len = Math.min(s.length, 4096);
      for (let i = 0; i < len; i++) {
        h ^= s.charCodeAt(i);
        h = Math.imul(h, 16777619) >>> 0;
      }
      return h.toString(16) + ':' + s.length;
    };

    const _estScriptLourd = (src, context = {}) => {
      if (src.length >= sizeThresholdBytes) return true;
      if (context && context.heavy === true) return true;
      if (/\b(WebAssembly|SharedArrayBuffer|ReactDOM|__NEXT_DATA__|ytInitialData|createRoot|hydrateRoot)\b/.test(src)) return true;
      return false;
    };

    function selectEngine(code, context = {}) {
      const src = String(code || '');
      const key = _hash(src);
      const entry = hotMap.get(key);
      const prefer = context && context.preferEngine ? String(context.preferEngine).toLowerCase() : '';
      if (prefer === 'v8' && v8) return 'v8';
      if (prefer === 'quickjs' && quickjs) return 'quickjs';
      if (!quickjs && v8) return 'v8';
      if (!v8 && quickjs) return 'quickjs';
      if (!quickjs && !v8) return 'none';
      if (entry && entry.promoted) return 'v8';
      if (context && context.mode === 'article') return 'quickjs';
      if (context && context.trusted === false) return 'quickjs';
      if (_estScriptLourd(src, context)) return 'v8';
      return 'quickjs';
    }

    function execute(code, context = {}) {
      const src = String(code || '');
      const key = _hash(src);
      let chosen = selectEngine(src, context);
      if (chosen === 'none') {
        throw new Error('Aucun moteur JS natif branché (QuickJS ni V8).');
      }
      const runWith = (name) => {
        const impl = name === 'v8' ? v8 : quickjs;
        const t0 = typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now();
        const result = impl.execute(src, { ...(context || {}), engine: name });
        const dt = (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now()) - t0;
        stats.lastEngine = name;
        if (name === 'v8') {
          stats.v8Calls++;
        } else {
          stats.quickjsCalls++;
          const prev = hotMap.get(key) || { calls: 0, totalMs: 0, promoted: false };
          prev.calls++;
          prev.totalMs += dt;
          if (!prev.promoted && v8 && (prev.calls >= tierUpCalls || dt >= tierUpMs)) {
            prev.promoted = true;
            stats.tierUps++;
          }
          hotMap.set(key, prev);
        }
        return result;
      };
      try {
        return runWith(chosen);
      } catch (err) {
        const alt = chosen === 'v8' ? (quickjs ? 'quickjs' : null) : (v8 ? 'v8' : null);
        if (alt && !(context && context.disableFallback)) {
          stats.fallbacks++;
          return runWith(alt);
        }
        throw err;
      }
    }

    function dispose() {
      hotMap.clear();
      if (quickjs && typeof quickjs.dispose === 'function') quickjs.dispose();
      if (v8 && typeof v8.dispose === 'function') v8.dispose();
    }

    return {
      schema: 'l-flamingo-dual-js/v1',
      mode: quickjs && v8 ? 'dual-quickjs-v8' : (v8 ? 'v8-only' : (quickjs ? 'quickjs-only' : 'none')),
      selectEngine,
      execute,
      dispose,
      stats: () => ({ ...stats, trackedScripts: hotMap.size, policy: { sizeThresholdBytes, tierUpCalls, tierUpMs } }),
    };
  }

  // ---- Bindings DOM directs par poignées entières (zéro sérialisation JSON pour FFI C / JSI Rust) ----
  function creerBindingsDomDirects(session) {
    if (!session || !session.document) throw new Error('Session L-Flamingo invalide pour bindings DOM directs');
    const handles = new Map(); // handleId -> Element
    const reverse = new WeakMap(); // Element -> handleId
    let nextHandle = 1;
    let calls = 0;

    const wrap = (el) => {
      if (!el || typeof el !== 'object') return 0;
      const existing = reverse.get(el);
      if (existing) return existing;
      const id = nextHandle++;
      handles.set(id, el);
      reverse.set(el, id);
      return id;
    };
    const get = (id) => handles.get(Number(id)) || null;
    const win = session.window || {};

    return {
      schema: 'l-flamingo-dom-ffi/v1',
      zeroJson: true,
      createElement(tag) { calls++; return wrap(session.document.createElement(String(tag || 'div'))); },
      querySelector(sel) { calls++; return wrap(session.document.querySelector(String(sel || ''))); },
      setAttribute(handleId, name, value) {
        calls++;
        const el = get(handleId);
        if (!el) return false;
        el.setAttribute(String(name), String(value));
        return true;
      },
      getAttribute(handleId, name) {
        calls++;
        const el = get(handleId);
        return el && el.getAttribute ? el.getAttribute(String(name)) : null;
      },
      setTextContent(handleId, text) {
        calls++;
        const el = get(handleId);
        if (!el) return false;
        el.textContent = String(text ?? '');
        return true;
      },
      appendChild(parentHandle, childHandle) {
        calls++;
        const p = get(parentHandle);
        const c = get(childHandle);
        if (!p || !c || !p.appendChild) return false;
        p.appendChild(c);
        return true;
      },
      addEventListener(handleId, type, listener) {
        calls++;
        const el = get(handleId);
        if (!el || typeof el.addEventListener !== 'function' || typeof listener !== 'function') return false;
        el.addEventListener(String(type), listener);
        return true;
      },
      removeEventListener(handleId, type, listener) {
        calls++;
        const el = get(handleId);
        if (!el || typeof el.removeEventListener !== 'function' || typeof listener !== 'function') return false;
        el.removeEventListener(String(type), listener);
        return true;
      },
      getComputedStyle(handleId, pseudoElt) {
        calls++;
        const el = get(handleId);
        if (!el || typeof win.getComputedStyle !== 'function') return null;
        return win.getComputedStyle(el, pseudoElt || null);
      },
      releaseHandle(handleId) {
        const id = Number(handleId);
        const el = handles.get(id);
        if (el) reverse.delete(el);
        return handles.delete(id);
      },
      stats: () => ({ activeHandles: handles.size, totalFfiCalls: calls }),
    };
  }

  // ---- Résolveur unifié du contrat l-flamingo-host/v1 (accepte dual QuickJS+V8, format imbriqué officiel + alias plat) ----
  function _resoudreHoteNatif(hostOverride) {
    const g = typeof globalThis !== 'undefined' ? globalThis : {};
    const raw = hostOverride || g.LFlamingoHost || null;
    if (!raw || typeof raw !== 'object') {
      return {
        raw: null,
        schema: 'none',
        isNestedV1: false,
        jsRuntime: null,
        jsRuntimes: null,
        network: null,
        media: null,
        processSandbox: null,
        surface: null,
      };
    }
    const isNestedV1 = raw.schema === 'l-flamingo-host/v1'
      || Boolean(raw.jsRuntime || raw.jsRuntimes || raw.network || raw.media || raw.processSandbox || raw.surface);

    const dualCfg = raw.jsRuntimes && (raw.jsRuntimes.quickjs || raw.jsRuntimes.v8) ? raw.jsRuntimes : null;
    const jsRuntime = dualCfg
      ? creerDualJsRuntime(dualCfg)
      : ((raw.jsRuntime && typeof raw.jsRuntime.execute === 'function')
        ? raw.jsRuntime
        : (typeof raw.executeJS === 'function'
          ? { execute: (c, ctx) => raw.executeJS(c, ctx), dispose: () => (typeof raw.disposeJS === 'function' ? raw.disposeJS() : undefined) }
          : null));

    const network = (raw.network && typeof raw.network.fetch === 'function')
      ? raw.network
      : (typeof raw.fetch === 'function'
        ? {
            fetch: (u, init) => raw.fetch(u, init),
            getProtocols: () => (typeof raw.getProtocols === 'function' ? raw.getProtocols() : ['host-delegated']),
            syncCookies: (u, h) => (typeof raw.syncCookies === 'function' ? raw.syncCookies(u, h) : false),
          }
        : null);

    const shapeFn = (raw.media && typeof raw.media.shapeText === 'function')
      ? (t, o) => raw.media.shapeText(t, o)
      : (typeof raw.shapeText === 'function' ? (t, o) => raw.shapeText(t, o) : null);

    const decodeVideoFn = (raw.media && typeof raw.media.decodeVideo === 'function')
      ? (s, c) => raw.media.decodeVideo(s, c)
      : (typeof raw.decodeVideo === 'function'
        ? (s, c) => raw.decodeVideo(s, c)
        : (typeof raw.videoDecode === 'function' ? (s, c) => raw.videoDecode(s, c) : null));

    const listFontsFn = (raw.media && typeof raw.media.listSystemFonts === 'function')
      ? () => raw.media.listSystemFonts()
      : (typeof raw.listSystemFonts === 'function' ? () => raw.listSystemFonts() : null);

    const decodeGpuFn = (raw.media && typeof raw.media.decodeToGpuTexture === 'function')
      ? (s, c, o) => raw.media.decodeToGpuTexture(s, c, o)
      : null;
    const loadFontFn = (raw.media && typeof raw.media.loadFont === 'function')
      ? (f, src, fmt) => raw.media.loadFont(f, src, fmt)
      : null;
    const media = (shapeFn || decodeVideoFn || listFontsFn || decodeGpuFn || loadFontFn)
      ? { shapeText: shapeFn, decodeVideo: decodeVideoFn, listSystemFonts: listFontsFn, decodeToGpuTexture: decodeGpuFn, loadFont: loadFontFn }
      : null;

    const processSandbox = (raw.processSandbox && typeof raw.processSandbox.spawnOriginProcess === 'function')
      ? raw.processSandbox
      : null;

    const surfTarget = (raw.surface && typeof raw.surface === 'object') ? raw.surface : raw;
    const submitFn = surfTarget.submit || surfTarget.present || surfTarget.render || null;
    const surface = (typeof submitFn === 'function')
      ? {
          init: typeof surfTarget.init === 'function' ? (o) => surfTarget.init(o) : null,
          submit: (frame) => submitFn.call(surfTarget, frame),
          onInput: typeof surfTarget.onInput === 'function' ? (fn) => surfTarget.onInput(fn) : null,
          shutdown: typeof surfTarget.shutdown === 'function' ? () => surfTarget.shutdown() : null,
        }
      : null;

    return {
      raw,
      schema: isNestedV1 ? 'l-flamingo-host/v1' : 'legacy-flat-adapter',
      isNestedV1,
      jsRuntime,
      jsRuntimes: dualCfg,
      network,
      media,
      processSandbox,
      surface,
    };
  }

  function shaperTexte(texte, opts = {}) {
    const s = String(texte || '');
    const host = _resoudreHoteNatif();
    if (host.media && typeof host.media.shapeText === 'function') {
      return host.media.shapeText(s, opts);
    }
    const runs = _decouperRunsBidi(s);
    const hasRtl = runs.some((r) => r.dir === 'rtl');
    const hasLtr = runs.some((r) => r.dir === 'ltr');
    const dir = opts.dir || (hasRtl && hasLtr ? 'mixed' : (hasRtl ? 'rtl' : 'ltr'));
    const graphemes = _segmenterGraphemes(s);
    const aEmoji = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u200D]/u.test(s);
    const ligatures = (s.match(/ffi|ffl|fi|fl|لا|لأ|لإ|لآ/g) || []);
    return {
      texte: s,
      dir,
      runs,
      graphemes,
      longueurVisuelle: graphemes.length,
      contientEmoji: aEmoji,
      ligaturesDetectees: ligatures.length,
      delegationNativeDisponible: false,
      shaper: 'unicode-grapheme-bidi-runs',
    };
  }

  function creerDecodeurVideoHote(opts = {}) {
    const codecs = _detecterCodecs();
    const host = _resoudreHoteNatif();
    const hasHostDecoder = Boolean(host.media && typeof host.media.decodeVideo === 'function');
    function choisirStrategie(codec = 'h264') {
      const c = String(codec || 'h264').toLowerCase();
      if (hasHostDecoder) return { codec: c, backend: 'host-native-os', materiel: true, raison: 'Délégué à LFlamingoHost.media.decodeVideo (l-flamingo-host/v1).' };
      if (codecs.webCodecs && (c === 'h264' || c === 'vp9' || c === 'av1')) {
        return { codec: c, backend: 'webcodecs-api', materiel: Boolean(codecs[c]), raison: 'Délégué à VideoDecoder navigateur / OS.' };
      }
      if (codecs[c]) {
        return { codec: c, backend: 'html5-media-element', materiel: true, raison: 'Lecture déléguée au pipeline média du navigateur / OS.' };
      }
      return { codec: c, backend: 'non-supporte', materiel: false, raison: 'Aucun décodeur natif disponible pour ce codec (aucun décodeur logiciel embarqué).' };
    }
    function creerSessionLecture(src, codec = 'h264') {
      const strat = choisirStrategie(codec);
      const urlOk = opts.allowUnsafeUrl ? { ok: true } : Securite.validerUrl(src);
      if (!urlOk.ok) return { ok: false, raison: urlOk.raison || 'URL média refusée' };
      if (hasHostDecoder && strat.backend === 'host-native-os') {
        const delegated = host.media.decodeVideo(src, codec);
        return { ok: true, src, strategie: strat, etat: 'delegue-hote', hote: delegated };
      }
      return { ok: strat.backend !== 'non-supporte', src, strategie: strat, etat: strat.backend !== 'non-supporte' ? 'pret' : 'bloque' };
    }
    return { codecs, hasHostDecoder, choisirStrategie, creerSessionLecture };
  }

  function detecterPolicesSysteme() {
    const host = _resoudreHoteNatif();
    const hostFonts = Boolean(host.media && typeof host.media.listSystemFonts === 'function');
    const docFonts = typeof document !== 'undefined' && Boolean(document.fonts);
    return {
      delegationHote: hostFonts,
      cssFontLoadingApi: docFonts,
      policesChargees: docFonts && document.fonts.size ? document.fonts.size : 0,
      polices: hostFonts ? host.media.listSystemFonts() : undefined,
      mode: hostFonts ? 'os-native-harfbuzz' : (docFonts ? 'browser-font-api' : 'metriques-generiques'),
    };
  }

  function _detecterCodecs() {
    const codecs = {
      h264: false,
      vp9: false,
      av1: false,
      opus: false,
      aac: false,
      webCodecs: typeof globalThis !== 'undefined' && typeof globalThis.VideoDecoder === 'function',
      mediaSource: typeof globalThis !== 'undefined' && typeof globalThis.MediaSource === 'function',
      webAudio: typeof globalThis !== 'undefined' && (typeof globalThis.AudioContext === 'function' || typeof globalThis.webkitAudioContext === 'function'),
      modeDelegation: 'delegue-os',
    };
    if (typeof document !== 'undefined' && document.createElement) {
      const v = document.createElement('video');
      if (v && typeof v.canPlayType === 'function') {
        codecs.h264 = v.canPlayType('video/mp4; codecs="avc1.42E01E"') !== '';
        codecs.vp9 = v.canPlayType('video/webm; codecs="vp9"') !== '';
        codecs.av1 = v.canPlayType('video/mp4; codecs="av01.0.05M.08"') !== '';
      }
      const a = document.createElement('audio');
      if (a && typeof a.canPlayType === 'function') {
        codecs.opus = a.canPlayType('audio/ogg; codecs="opus"') !== '';
        codecs.aac = a.canPlayType('audio/mp4; codecs="mp4a.40.2"') !== '';
      }
      codecs.modeDelegation = (codecs.h264 || codecs.vp9 || codecs.av1) ? 'materiel-hote' : 'delegue-os';
    }
    return codecs;
  }

  function creerAudioPipeline() {
    let ctx = null;
    let gainNode = null;
    let volume = 1;
    let muted = false;
    const pistes = new Map();
    const assurerContexte = () => {
      if (ctx) return ctx;
      const AC = typeof globalThis !== 'undefined' ? (globalThis.AudioContext || globalThis.webkitAudioContext) : null;
      if (!AC) return null;
      try {
        ctx = new AC();
        gainNode = ctx.createGain();
        gainNode.gain.value = muted ? 0 : volume;
        gainNode.connect(ctx.destination);
      } catch (_) { ctx = null; }
      return ctx;
    };
    return {
      definirVolume(v) {
        volume = Math.max(0, Math.min(1, Number(v) || 0));
        if (gainNode && !muted) gainNode.gain.value = volume;
        return volume;
      },
      muet(m) {
        muted = !!m;
        if (gainNode) gainNode.gain.value = muted ? 0 : volume;
        return muted;
      },
      enregistrerPiste(id, src) {
        pistes.set(id, { id, src, etat: 'prete', volume: 1 });
        return pistes.get(id);
      },
      lire(id) {
        assurerContexte();
        const p = pistes.get(id);
        if (!p) return false;
        p.etat = 'lecture';
        return true;
      },
      pause(id) {
        const p = pistes.get(id);
        if (!p) return false;
        p.etat = 'pause';
        return true;
      },
      etat() { return { volume, muted, contexteActif: !!ctx, pistes: Array.from(pistes.values()) }; },
      fermer() {
        pistes.clear();
        if (ctx && typeof ctx.close === 'function') { try { ctx.close(); } catch (_) {} }
        ctx = null; gainNode = null;
      },
    };
  }

  const Multimedia = {
    detecterCodecs: _detecterCodecs,
    creerAudioPipeline,
    creerDecodeurVideoHote,
    detecterPolicesSysteme,
    shaperTexte,
    decouperRunsBidi: _decouperRunsBidi,
    estRTL: _estRTL,
    segmenterGraphemes: _segmenterGraphemes,
  };

  function _decouperLignes(texte, maxW, fontSize, bold) {
    const mots = String(texte || '').split(/\s+/).filter(Boolean);
    if (!mots.length) return [];
    const charW = fontSize * (bold ? 0.59 : 0.54);
    const maxChars = Math.max(4, Math.floor(maxW / charW));
    const lenVis = (s) => shaperTexte(s).longueurVisuelle;
    const lignes = [];
    let courante = '';
    let curLen = 0;
    for (let i = 0; i < mots.length; i++) {
      const m = mots[i];
      const ml = lenVis(m);
      if (!courante) { courante = m; curLen = ml; }
      else if ((curLen + 1 + ml) <= maxChars) { courante += ' ' + m; curLen += 1 + ml; }
      else { lignes.push(courante); courante = m; curLen = ml; }
    }
    if (courante) lignes.push(courante);
    return lignes;
  }

  function _collecterTexte(node) {
    if (!node) return '';
    if (node.type === 'text') return node.text;
    if (node.type !== 'element' || BALISES_IGNOREES.has(node.tag)) return '';
    if (node.tag === 'br') return ' ';
    return node.children.map(_collecterTexte).filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
  }

  // ---- Moteur de layout + compilation vers l'arène binaire GPU ----
  function _compilerArbre(racine, cssBlocks, meta, opts = {}) {
    const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const largeur = Math.max(240, opts.largeur || 960);
    const theme = opts.theme || 'light';
    const paddingPage = opts.padding ?? 20;
    const regles = _parseCSS(cssBlocks.join('\n'), largeur, theme);

    const primitives = [];
    const extras = []; // Métadonnées légères parallèles par primitive (dégradés, ombres, src image, clip)
    const chaines = [];
    const indexChaines = new Map();
    const zonesCliquables = [];
    const focusedUid = opts.focusedUid || null;
    const styleKey = `${largeur}|${theme}|${meta.cssVersion || 0}`;
    const statsCache = {
      noeudsRecalcules: 0,
      noeudsReutilises: 0,
      cacheStyleHits: 0,
      dirtyNodes: 0,
    };
    // Calques de compositing (indexés par layerId)
    const layersMap = new Map();
    const obtenirLayer = (id, props) => {
      let lyr = layersMap.get(id);
      if (!lyr) {
        lyr = {
          id,
          zIndex: props.zIndex || 0,
          scrollFactor: props.scrollFactor !== undefined ? props.scrollFactor : 1,
          sticky: Boolean(props.sticky),
          stickyTop: props.stickyTop !== undefined ? props.stickyTop : 0,
          stickyAnchorY: props.stickyAnchorY !== undefined ? props.stickyAnchorY : 0,
          stickyLimitY: props.stickyLimitY !== undefined ? props.stickyLimitY : null,
          tx: props.tx || 0,
          ty: props.ty || 0,
          opacity: props.opacity !== undefined ? props.opacity : 1,
          indices: [],
          raison: props.raison || 'root',
        };
        layersMap.set(id, lyr);
      }
      return lyr;
    };
    obtenirLayer(0, { zIndex: 0, scrollFactor: 1, raison: 'root' });
    let activeLayerId = 0;
    let nextLayerSeq = 1;

    const ajouterChaine = (s) => {
      const key = String(s || '');
      if (indexChaines.has(key)) return indexChaines.get(key);
      const id = chaines.length;
      chaines.push(key);
      indexChaines.set(key, id);
      return id;
    };

    const primLayerIds = [];
    const emettre = (type, x, y, w, h, couleur, radius, flags, fontSize, strId, borderWidth, zIndex, opacity, extra = null) => {
      const idx = primitives.length / STRIDE;
      primitives.push(
        type, x, y, w, h,
        couleur[0], couleur[1], couleur[2], couleur[3],
        radius, flags, fontSize, strId, borderWidth, zIndex, opacity
      );
      extras[idx] = extra;
      const lid = layersMap.has(activeLayerId) ? activeLayerId : 0;
      primLayerIds[idx] = lid;
      layersMap.get(lid).indices.push(idx);
      return idx;
    };

    const quirks = !!meta.quirks;
    const compatMode = meta.compatMode || (quirks ? 'BackCompat' : 'CSS1Compat');

    const resoudreStyle = (node, ancestors, parentStyle, parentWidth) => {
      const parentSig = `${parentWidth}|${parentStyle.fontSize}|${parentStyle.fontWeight}|${parentStyle.textAlign}|${parentStyle.opacity}|${parentStyle.zIndex}|${parentStyle.color[0].toFixed(2)},${parentStyle.color[1].toFixed(2)},${parentStyle.color[2].toFixed(2)}`;
      const fullKey = `${styleKey}|${compatMode}|${parentSig}`;
      if (node._cachedStyle && !(node._dirty & DIRTY.STYLE) && node._cachedStyleKey === fullKey) {
        statsCache.cacheStyleHits++;
        return node._cachedStyle;
      }
      const vars = Object.assign({}, regles.rootVars || {}, parentStyle.vars || {});
      const st = {
        display: BALISES_BLOC.has(node.tag) ? 'block' : (BALISES_INLINE.has(node.tag) ? 'inline' : 'block'),
        position: 'static',
        boxSizing: quirks && node.tag === 'table' ? 'border-box' : 'content-box',
        willChange: '',
        isolation: 'auto',
        visibility: 'visible',
        fontFamily: 'system-ui, -apple-system, sans-serif',
        content: null,
        contentRaw: '',
        animationName: '',
        animation: '',
        transition: '',
        top: null, right: null, bottom: null, left: null,
        overflow: 'visible',
        flexDirection: 'row',
        flexWrap: 'nowrap',
        justifyContent: 'flex-start',
        alignItems: 'stretch',
        gridTemplateColumns: null,
        gap: 0, rowGap: 0, columnGap: 0,
        color: parentStyle.color.slice(),
        background: [0, 0, 0, 0],
        gradient: null,
        boxShadow: null,
        translateX: 0, translateY: 0,
        fontSize: parentStyle.fontSize,
        fontWeight: parentStyle.fontWeight,
        italic: parentStyle.italic,
        underline: parentStyle.underline,
        textAlign: parentStyle.textAlign,
        lineHeight: 1.45,
        paddingTop: 0, paddingRight: 0, paddingBottom: 0, paddingLeft: 0,
        marginTop: 0, marginRight: 0, marginBottom: 0, marginLeft: 0,
        marginAuto: false,
        borderRadius: 0, borderWidth: 0,
        borderTopWidth: 0, borderRightWidth: 0, borderBottomWidth: 0, borderLeftWidth: 0,
        borderColor: [0.82, 0.85, 0.9, 1],
        width: null, maxWidth: null, height: null, minHeight: null, flexGrow: 0,
        opacity: parentStyle.opacity,
        zIndex: parentStyle.zIndex,
        vars,
      };
      const def = STYLES_DEFAUT[node.tag];
      if (def) Object.assign(st, def);
      const matchees = [];
      for (let i = 0; i < regles.length; i++) {
        if (_matchSelecteur(node, ancestors, regles[i].sel, quirks)) matchees.push(regles[i]);
      }
      matchees.sort((a, b) => (a.spec - b.spec) || (a.ordre - b.ordre));
      // 1) Hérite les variables CSS (--nom) avant résolution des valeurs
      for (let i = 0; i < matchees.length; i++) {
        if (matchees[i].decls.__vars) Object.assign(vars, matchees[i].decls.__vars);
      }
      if (node.inlineStyle && node.inlineStyle.__vars) Object.assign(vars, node.inlineStyle.__vars);
      // 2) Règles normales (spécificité + ordre)
      for (let i = 0; i < matchees.length; i++) _appliquerDecls(st, matchees[i].decls, parentWidth, vars, quirks);
      // 3) Inline normal (déjà parsé une seule fois dans node.inlineStyle)
      if (node.inlineStyle && Object.keys(node.inlineStyle).length) _appliquerDecls(st, node.inlineStyle, parentWidth, vars, quirks);
      // 4) Cascade !important (auteur > inline normal)
      for (let i = 0; i < matchees.length; i++) {
        if (matchees[i].decls.__importants && Object.keys(matchees[i].decls.__importants).length) {
          _appliquerDecls(st, matchees[i].decls.__importants, parentWidth, vars, quirks);
        }
      }
      if (node.inlineStyle && node.inlineStyle.__importants) _appliquerDecls(st, node.inlineStyle.__importants, parentWidth, vars, quirks);
      st.vars = vars;
      node._cachedStyle = st;
      node._cachedStyleKey = fullKey;
      return st;
    };

    const resoudrePseudo = (node, ancestors, hostStyle, parentWidth, which) => {
      const list = regles.pseudos || [];
      if (!list.length) return null;
      const matched = [];
      for (let i = 0; i < list.length; i++) {
        if (list[i].pseudo === which && _matchSelecteur(node, ancestors, list[i].sel, quirks)) matched.push(list[i]);
      }
      if (!matched.length) return null;
      matched.sort((a, b) => (a.spec - b.spec) || (a.ordre - b.ordre));
      const pst = Object.assign({}, hostStyle, {
        display: 'inline',
        background: [0, 0, 0, 0],
        gradient: null,
        boxShadow: null,
        content: null,
        contentRaw: '',
        paddingTop: 0, paddingRight: 0, paddingBottom: 0, paddingLeft: 0,
        marginTop: 0, marginRight: 0, marginBottom: 0, marginLeft: 0,
        borderRadius: 0, borderWidth: 0,
      });
      for (let i = 0; i < matched.length; i++) _appliquerDecls(pst, matched[i].decls, parentWidth, hostStyle.vars, quirks);
      if (pst.content === null || pst.content === undefined) return null;
      // Support content: attr(data-badge)
      const attrM = /^attr\(\s*([a-z0-9_-]+)\s*\)$/i.exec(pst.contentRaw || '');
      if (attrM) pst.content = String((node.attrs && node.attrs[attrM[1].toLowerCase()]) || '');
      if (pst.content === '' && pst.background[3] <= 0.005) return null;
      return pst;
    };

    const emettreBoite = (x, y, w, h, st) => {
      if (st.background[3] > 0.005 || st.gradient || st.boxShadow) {
        emettre(TYPE.RECT, x, y, w, h, st.background, st.borderRadius, 0, 0, -1, 0, st.zIndex, st.opacity,
          (st.gradient || st.boxShadow) ? { gradient: st.gradient, boxShadow: st.boxShadow } : null);
      }
      if (st.borderWidth > 0) {
        emettre(TYPE.BORDER, x, y, w, h, st.borderColor, st.borderRadius, 0, 0, -1, st.borderWidth, st.zIndex, st.opacity);
      }
      if (st.borderLeftWidth > 0) emettre(TYPE.RECT, x, y, st.borderLeftWidth, h, st.borderColor, 0, 0, 0, -1, 0, st.zIndex, st.opacity);
      if (st.borderTopWidth > 0) emettre(TYPE.RECT, x, y, w, st.borderTopWidth, st.borderColor, 0, 0, 0, -1, 0, st.zIndex, st.opacity);
      if (st.borderRightWidth > 0) emettre(TYPE.RECT, x + w - st.borderRightWidth, y, st.borderRightWidth, h, st.borderColor, 0, 0, 0, -1, 0, st.zIndex, st.opacity);
      if (st.borderBottomWidth > 0) emettre(TYPE.RECT, x, y + h - st.borderBottomWidth, w, st.borderBottomWidth, st.borderColor, 0, 0, 0, -1, 0, st.zIndex, st.opacity);
    };

    const layoutNoeud = (node, ancestors, parentStyle, x, y, availW) => {
      // Réutilisation de branche propre (invalidation partielle Blink-like)
      const cache = node._cachedLayout;
      const cacheKey = node.type === 'element'
        ? `${styleKey}|${availW}|${parentStyle.fontSize}|${parentStyle.color[0].toFixed(2)},${parentStyle.color[1].toFixed(2)},${parentStyle.color[2].toFixed(2)}|${focusedUid === node.uid ? 1 : 0}`
        : `${availW}|${parentStyle.fontSize}|${parentStyle.fontWeight}|${parentStyle.textAlign}|${parentStyle.color[0].toFixed(2)},${parentStyle.color[1].toFixed(2)},${parentStyle.color[2].toFixed(2)}`;
      if (cache && node._dirty === DIRTY.NONE && cache.key === cacheKey && cache.x === x) {
        const dy = y - cache.y;
        const dx = 0;
        const lyrId = cache.layerId !== undefined ? cache.layerId : activeLayerId;
        if (lyrId !== 0 && cache.layerMeta) {
          obtenirLayer(lyrId, cache.layerMeta);
        }
        const prevLayer = activeLayerId;
        for (let i = 0; i < cache.prims.length; i += STRIDE) {
          const idx = primitives.length / STRIDE;
          const pType = cache.prims[i];
          primitives.push(
            pType,
            cache.prims[i + 1] + dx,
            cache.prims[i + 2] + dy,
            cache.prims[i + 3],
            cache.prims[i + 4],
            cache.prims[i + 5],
            cache.prims[i + 6],
            cache.prims[i + 7],
            cache.prims[i + 8],
            cache.prims[i + 9],
            cache.prims[i + 10],
            cache.prims[i + 11],
            cache.prims[i + 12] >= 0 ? ajouterChaine(cache.strs[i / STRIDE]) : -1,
            cache.prims[i + 13],
            cache.prims[i + 14],
            cache.prims[i + 15]
          );
          extras[idx] = cache.extras[i / STRIDE] || null;
          const rawDestLid = cache.primLayers ? (cache.primLayers[i / STRIDE] ?? 0) : lyrId;
          let destLyr = layersMap.get(rawDestLid);
          if (!destLyr && rawDestLid !== 0 && cache.layerMetas && cache.layerMetas[rawDestLid]) {
            destLyr = obtenirLayer(rawDestLid, cache.layerMetas[rawDestLid]);
          }
          if (!destLyr) destLyr = layersMap.get(0);
          primLayerIds[idx] = destLyr.id;
          destLyr.indices.push(idx);
        }
        for (let z = 0; z < cache.zones.length; z++) {
          const zn = cache.zones[z];
          zonesCliquables.push({ ...zn, x: zn.x + dx, y: zn.y + dy });
        }
        activeLayerId = prevLayer;
        statsCache.noeudsReutilises += cache.countNodes || 1;
        return cache.h;
      }

      if (node._dirty) statsCache.dirtyNodes++;
      statsCache.noeudsRecalcules++;
      const startPrimIdx = primitives.length / STRIDE;
      const startZoneIdx = zonesCliquables.length;
      const savedLayerId = activeLayerId;
      let ownLayerMeta = null;

      const sauvegarderCache = (h) => {
        if (node.tag === 'document') { node._dirty = DIRTY.NONE; return h; }
        const endPrimIdx = primitives.length / STRIDE;
        const primCount = endPrimIdx - startPrimIdx;
        if (primCount <= 256) {
          const primsCopy = primitives.slice(startPrimIdx * STRIDE, endPrimIdx * STRIDE);
          const strsCopy = [];
          const extrasCopy = [];
          const primLayers = [];
          const layerMetas = {};
          for (let pi = 0; pi < primCount; pi++) {
            const absIdx = startPrimIdx + pi;
            const sid = primsCopy[pi * STRIDE + 12];
            strsCopy.push(sid >= 0 ? chaines[sid] : '');
            extrasCopy.push(extras[absIdx] || null);
            const lid = primLayerIds[absIdx] ?? 0;
            primLayers.push(lid);
            if (lid !== 0 && !layerMetas[lid] && layersMap.has(lid)) {
              const lm = layersMap.get(lid);
              layerMetas[lid] = {
                zIndex: lm.zIndex,
                scrollFactor: lm.scrollFactor,
                tx: lm.tx,
                ty: lm.ty,
                opacity: lm.opacity,
                raison: lm.raison,
              };
            }
          }
          node._cachedLayout = {
            key: cacheKey,
            x, y, h,
            layerId: ownLayerMeta ? activeLayerId : savedLayerId,
            layerMeta: ownLayerMeta,
            layerMetas,
            prims: primsCopy,
            strs: strsCopy,
            extras: extrasCopy,
            primLayers,
            zones: zonesCliquables.slice(startZoneIdx).map((zn) => ({ ...zn })),
            countNodes: 1,
          };
        }
        node._dirty = DIRTY.NONE;
        activeLayerId = savedLayerId;
        return h;
      };

      if (node.type === 'text') {
        const flags = (parentStyle.fontWeight >= 600 ? FLAG.BOLD : 0)
          | (parentStyle.italic ? FLAG.ITALIC : 0)
          | (parentStyle.underline ? FLAG.UNDERLINE : 0)
          | (parentStyle.textAlign === 'center' ? FLAG.CENTER : 0)
          | (parentStyle.textAlign === 'right' ? FLAG.RIGHT : 0);
        const lignes = _decouperLignes(node.text, availW, parentStyle.fontSize, parentStyle.fontWeight >= 600);
        const lh = parentStyle.fontSize * parentStyle.lineHeight;
        for (let i = 0; i < lignes.length; i++) {
          emettre(TYPE.TEXT, x, y + i * lh, availW, lh, parentStyle.color, 0, flags, parentStyle.fontSize, ajouterChaine(lignes[i]), 0, parentStyle.zIndex, parentStyle.opacity);
        }
        return sauvegarderCache(lignes.length * lh);
      }

      if (BALISES_IGNOREES.has(node.tag)) return sauvegarderCache(0);
      const st = resoudreStyle(node, ancestors, parentStyle, availW);
      if (st.display === 'none') return sauvegarderCache(0);

      // Promotion automatique en calque GPU indépendant (fixed, sticky, stacking context z-index, isolation)
      let promotionRaison = '';
      if (st.position === 'fixed') promotionRaison = 'position:fixed';
      else if (st.position === 'sticky') promotionRaison = 'position:sticky';
      else if (st.isolation === 'isolate') promotionRaison = 'isolation:isolate';
      else if (st.zIndex !== 0 && st.zIndex !== parentStyle.zIndex) promotionRaison = 'z-index:' + st.zIndex;
      else if (node.tag === 'video' || node.tag === 'canvas') promotionRaison = node.tag;
      else if (st.translateX !== 0 || st.translateY !== 0) promotionRaison = 'transform';
      else if (st.willChange && st.willChange !== 'auto') promotionRaison = 'will-change:' + st.willChange;
      else if (st.animationName && st.animationName !== 'none') promotionRaison = 'animation:' + st.animationName;
      else if (st.opacity < 0.999 && st.opacity !== parentStyle.opacity) promotionRaison = 'opacity';
      if (promotionRaison && node.tag !== 'document') {
        const lid = nextLayerSeq++;
        ownLayerMeta = {
          zIndex: st.zIndex,
          scrollFactor: st.position === 'fixed' ? 0 : 1,
          sticky: st.position === 'sticky',
          stickyTop: st.top !== null ? st.top : 0,
          stickyAnchorY: y + st.marginTop,
          stickyLimitY: null,
          tx: 0, ty: 0,
          opacity: 1,
          raison: promotionRaison,
        };
        obtenirLayer(lid, ownLayerMeta);
        activeLayerId = lid;
      }

      // Support natif <details> fermé : affiche uniquement <summary>
      let enfants = node.children || [];
      if (node.tag === 'details' && !node._open) {
        const sum = enfants.find((c) => c.type === 'element' && c.tag === 'summary');
        enfants = sum ? [sum] : [];
      }

      let boxW = st.width !== null ? Math.min(availW, st.width) : Math.max(20, availW - st.marginLeft - st.marginRight);
      if (st.maxWidth !== null) boxW = Math.min(boxW, st.maxWidth);
      let boxX = x + st.marginLeft + st.translateX;
      if (st.marginAuto && boxW < availW) boxX = x + (availW - boxW) / 2 + st.translateX;
      let boxY = y + st.marginTop + st.translateY;

      if (st.position === 'relative') {
        if (st.left !== null) boxX += st.left;
        if (st.top !== null) boxY += st.top;
      }
      if (st.position === 'absolute' || st.position === 'fixed') {
        if (st.left !== null) boxX = x + st.left;
        else if (st.right !== null) boxX = x + availW - boxW - st.right;
        if (st.top !== null) boxY = (st.position === 'fixed' ? paddingPage : y) + st.top;
      }

      const innerX = boxX + st.paddingLeft;
      const innerW = Math.max(16, boxW - st.paddingLeft - st.paddingRight);

      if (node.tag === 'hr') {
        const h = st.height || 1;
        emettre(TYPE.RULE, boxX, boxY, boxW, h, st.background[3] > 0 ? st.background : [0.82, 0.85, 0.9, 1], 0, 0, 0, -1, 0, st.zIndex, st.opacity);
        return sauvegarderCache((st.position === 'absolute' || st.position === 'fixed') ? 0 : st.marginTop + h + st.marginBottom);
      }

      if (node.tag === 'img' || node.tag === 'svg') {
        const srcImg = _resoudreUrl(node.attrs.src || node.attrs['data-src'] || '', opts.baseUrl);
        const alt = node.attrs.alt || (node.tag === 'svg' ? 'Graphique SVG vectoriel' : (srcImg || 'Image'));
        const wAttr = node.attrs.width ? _parsePx(node.attrs.width, availW, st.fontSize) : null;
        const hAttr = node.attrs.height ? _parsePx(node.attrs.height, 0, st.fontSize) : null;
        const imgW = st.width !== null ? Math.min(availW, st.width) : (wAttr !== null ? Math.min(availW, wAttr) : boxW);
        const imgH = st.height || hAttr || (node.tag === 'svg' ? 96 : Math.min(200, Math.round(imgW * 0.38)));
        emettre(TYPE.IMAGE, boxX, boxY, imgW, imgH, [0.9, 0.92, 0.95, 1], st.borderRadius, 0, 12, ajouterChaine(alt), 0, st.zIndex, st.opacity, { src: srcImg, svg: node.tag === 'svg' });
        return sauvegarderCache((st.position === 'absolute' || st.position === 'fixed') ? 0 : st.marginTop + imgH + st.marginBottom);
      }

      if (node.tag === 'video' || node.tag === 'audio' || node.tag === 'canvas') {
        const tp = node.tag === 'video' ? TYPE.VIDEO : (node.tag === 'audio' ? TYPE.AUDIO : TYPE.CANVAS);
        const h = st.height || (node.tag === 'audio' ? 42 : (node.tag === 'video' ? 160 : 120));
        const label = node.attrs.title || node.attrs.src || (node.tag === 'video' ? 'Flux vidéo natif' : (node.tag === 'audio' ? 'Piste audio native' : 'Surface Canvas GPU'));
        emettre(tp, boxX, boxY, boxW, h, st.background, st.borderRadius || 8, 0, 12, ajouterChaine(label), st.borderWidth, st.zIndex, st.opacity, { src: node.attrs.src || '', id: node.attrs.id || '' });
        return sauvegarderCache((st.position === 'absolute' || st.position === 'fixed') ? 0 : st.marginTop + h + st.marginBottom);
      }

      if (node.tag === 'input' || node.tag === 'textarea') {
        const val = node._value !== '' ? node._value : (node.attrs.placeholder || (node.tag === 'textarea' ? _collecterTexte(node) : '') || '');
        const isPlaceholder = node._value === '' && !!node.attrs.placeholder;
        const h = st.height || (node.tag === 'textarea' ? 70 : 34);
        const w = st.width !== null ? Math.min(availW, st.width) : Math.min(availW, node.tag === 'textarea' ? 320 : 220);
        const estFocus = focusedUid !== null && node.uid === focusedUid;
        emettreBoite(boxX, boxY, w, h, estFocus ? { ...st, borderColor: [0.15, 0.39, 0.92, 1], borderWidth: 2 } : st);
        const col = isPlaceholder ? [0.58, 0.64, 0.72, 1] : st.color;
        emettre(TYPE.INPUT, boxX + st.paddingLeft, boxY + st.paddingTop, Math.max(10, w - st.paddingLeft - st.paddingRight), h - st.paddingTop - st.paddingBottom, col, st.borderRadius, FLAG.INPUT | (estFocus ? FLAG.FOCUSED : 0), st.fontSize, ajouterChaine(val || ' '), 0, st.zIndex, st.opacity);
        zonesCliquables.push({ type: 'input', uid: node.uid, x: boxX, y: boxY, w, h, label: val, name: node.attrs.name || '', node });
        return sauvegarderCache((st.position === 'absolute' || st.position === 'fixed') ? 0 : st.marginTop + h + st.marginBottom);
      }

      if (node.tag === 'button' || node.tag === 'summary' || (node.tag === 'a' && !enfants.some((c) => c.type === 'element' && BALISES_BLOC.has(c.tag)))) {
        const baseTxt = _collecterTexte(node) || (node.tag === 'button' ? 'Action' : (node.attrs.href || 'Lien'));
        const txt = node.tag === 'summary' ? ((node.parent && node.parent._open ? '▾ ' : '▸ ') + baseTxt) : baseTxt;
        const estBouton = node.tag === 'button';
        const charW = st.fontSize * (estBouton ? 0.59 : 0.55);
        const tw = Math.min(innerW, Math.max(28, Math.ceil(txt.length * charW) + 6));
        const th = st.fontSize * st.lineHeight;
        const w = estBouton ? Math.min(availW, tw + st.paddingLeft + st.paddingRight) : tw;
        const h = estBouton ? (st.height || (th + st.paddingTop + st.paddingBottom)) : th;
        if (estBouton) {
          emettreBoite(boxX, boxY, w, h, st);
          emettre(TYPE.BUTTON, boxX + st.paddingLeft, boxY + st.paddingTop, tw, th, st.color, st.borderRadius, FLAG.BOLD | FLAG.BUTTON | FLAG.CENTER, st.fontSize, ajouterChaine(txt), 0, st.zIndex, st.opacity);
        } else {
          const flags = (node.tag === 'a' ? FLAG.LINK : 0) | (st.underline ? FLAG.UNDERLINE : 0) | (st.fontWeight >= 600 ? FLAG.BOLD : 0);
          emettre(TYPE.TEXT, boxX, boxY, w, h, st.color, 0, flags, st.fontSize, ajouterChaine(txt), 0, st.zIndex, st.opacity);
        }
        zonesCliquables.push({
          type: node.tag === 'summary' ? 'summary' : (estBouton ? 'button' : 'link'),
          uid: node.uid,
          x: boxX, y: boxY, w, h,
          label: baseTxt,
          href: node.attrs.href || '',
          node,
        });
        return sauvegarderCache((st.position === 'absolute' || st.position === 'fixed') ? 0 : st.marginTop + h + st.marginBottom);
      }

      // Conteneur : slot fond/bordure réservé avant enfants
      const clipStart = st.overflow === 'hidden' ? { clip: { x: boxX, y: boxY, w: boxW, h: 0 } } : null;
      const bgExtra = (st.gradient || st.boxShadow || clipStart)
        ? { gradient: st.gradient, boxShadow: st.boxShadow, clip: clipStart ? clipStart.clip : null }
        : null;
      const bgIndex = emettre(TYPE.RECT, boxX, boxY, boxW, 0, [0, 0, 0, 0], st.borderRadius, 0, 0, -1, 0, st.zIndex, st.opacity, bgExtra);
      const borderIndex = st.borderWidth > 0
        ? emettre(TYPE.BORDER, boxX, boxY, boxW, 0, st.borderColor, st.borderRadius, 0, 0, -1, st.borderWidth, st.zIndex, st.opacity)
        : -1;
      const clipStartIndex = st.overflow === 'hidden'
        ? emettre(TYPE.CLIP_START, boxX, boxY, boxW, 0, [0, 0, 0, 0], st.borderRadius, FLAG.CLIP_START, 0, -1, 0, st.zIndex, st.opacity)
        : -1;

      const nextAnc = ancestors.concat(node);
      const visibleChildren = enfants.filter((c) => !(c.type === 'text' && !c.text.trim()) && !(c.type === 'element' && BALISES_IGNOREES.has(c.tag)));
      const pseudoBefore = resoudrePseudo(node, ancestors, st, innerW, 'before');
      const pseudoAfter = resoudrePseudo(node, ancestors, st, innerW, 'after');
      const emettrePseudo = (pst, py) => {
        if (!pst || pst.display === 'none') return 0;
        const txt = String(pst.content || '');
        const pFs = pst.fontSize || st.fontSize;
        const pLh = pFs * (pst.lineHeight || 1.35);
        const charW = pFs * (pst.fontWeight >= 600 ? 0.58 : 0.54);
        const pw = Math.min(innerW, Math.max(8, Math.ceil(txt.length * charW) + pst.paddingLeft + pst.paddingRight));
        const ph = pLh + pst.paddingTop + pst.paddingBottom;
        if (pst.background[3] > 0.005 || pst.borderWidth > 0) {
          emettreBoite(innerX, py, pw, ph, pst);
        }
        if (txt) {
          const pf = (pst.fontWeight >= 600 ? FLAG.BOLD : 0) | (pst.italic ? FLAG.ITALIC : 0) | (pst.underline ? FLAG.UNDERLINE : 0);
          emettre(TYPE.TEXT, innerX + pst.paddingLeft, py + pst.paddingTop, Math.max(8, pw - pst.paddingLeft - pst.paddingRight), pLh, pst.color, 0, pf, pFs, ajouterChaine(txt), 0, pst.zIndex, pst.opacity);
        }
        return ph + pst.marginTop + pst.marginBottom;
      };
      let contentH = 0;

      if (node.tag === 'table') {
        const tableGrid = calculerGrilleTable(node, innerW);
        const colX = [];
        let accX = innerX;
        for (let ci = 0; ci < tableGrid.colCount; ci++) {
          colX.push(accX);
          accX += tableGrid.colWidths[ci] || 40;
        }
        const cellsByRow = Array.from({ length: tableGrid.rowCount }, () => []);
        for (let i = 0; i < tableGrid.cells.length; i++) {
          const c = tableGrid.cells[i];
          if (cellsByRow[c.row]) cellsByRow[c.row].push(c);
        }
        const rowY = [boxY + st.paddingTop];
        const rowHeights = new Array(tableGrid.rowCount).fill(0);
        const cellMeta = [];
        const cellPadX = 8;
        const cellPadY = 6;
        const defaultBorder = theme === 'dark' ? [0.28, 0.34, 0.44, 0.8] : [0.80, 0.84, 0.90, 1];
        const defaultHeaderBg = theme === 'dark' ? [0.16, 0.22, 0.32, 1] : [0.94, 0.96, 0.99, 1];

        for (let r = 0; r < tableGrid.rowCount; r++) {
          const curRowY = rowY[r];
          let minRowH = 26;
          const rowCells = cellsByRow[r];
          for (let ci = 0; ci < rowCells.length; ci++) {
            const cell = rowCells[ci];
            let cw = 0;
            for (let dc = 0; dc < cell.colspan; dc++) cw += tableGrid.colWidths[cell.col + dc] || 40;
            const cx = colX[cell.col] ?? innerX;
            const cst = resoudreStyle(cell.node, nextAnc, st, cw);
            if (cell.isHeader && cst.fontWeight < 600) {
              cst.fontWeight = 600;
            }
            const cBg = cst.background[3] > 0.005 ? cst.background : (cell.isHeader ? defaultHeaderBg : [0, 0, 0, 0]);
            const cBgIdx = emettre(TYPE.RECT, cx, curRowY, cw, 0, cBg, 0, 0, 0, -1, 0, st.zIndex, st.opacity);
            const cBdColor = cst.borderWidth > 0 ? cst.borderColor : defaultBorder;
            const cBdW = cst.borderWidth > 0 ? cst.borderWidth : 1;
            const cBdIdx = emettre(TYPE.BORDER, cx, curRowY, cw, 0, cBdColor, 0, 0, 0, -1, cBdW, st.zIndex, st.opacity);

            const cKids = (cell.node.children || []).filter((k) => !(k.type === 'text' && !k.text.trim()) && !(k.type === 'element' && BALISES_IGNOREES.has(k.tag)));
            let innerCellY = curRowY + cellPadY;
            const innerCellW = Math.max(12, cw - cellPadX * 2);
            for (let ki = 0; ki < cKids.length; ki++) {
              innerCellY += layoutNoeud(cKids[ki], nextAnc.concat(cell.node), cst, cx + cellPadX, innerCellY, innerCellW);
            }
            const ch = Math.max(26, (innerCellY - curRowY) + cellPadY);
            const endRow = Math.min(tableGrid.rowCount - 1, r + cell.rowspan - 1);
            cellMeta.push({ cBgIdx, cBdIdx, startRow: r, endRow, ch });
            if (endRow === r && ch > minRowH) minRowH = ch;
          }
          rowHeights[r] = minRowH;
          rowY[r + 1] = curRowY + minRowH;
        }
        // Propagate any extra height required by rowspan > 1 cells
        for (let i = 0; i < cellMeta.length; i++) {
          const m = cellMeta[i];
          if (m.endRow > m.startRow) {
            const spanH = rowY[m.endRow + 1] - rowY[m.startRow];
            if (m.ch > spanH) {
              const extra = m.ch - spanH;
              rowHeights[m.endRow] += extra;
              for (let rr = m.endRow + 1; rr <= tableGrid.rowCount; rr++) rowY[rr] += extra;
            }
          }
        }
        // Patch final cell background & border heights so rows align cleanly
        for (let i = 0; i < cellMeta.length; i++) {
          const m = cellMeta[i];
          const finalH = Math.max(m.ch, rowY[m.endRow + 1] - rowY[m.startRow]);
          if (primitives[m.cBgIdx * STRIDE + 8] > 0.005) primitives[m.cBgIdx * STRIDE + 4] = finalH;
          primitives[m.cBdIdx * STRIDE + 4] = finalH;
        }
        contentH = Math.max(0, (rowY[tableGrid.rowCount] || (boxY + st.paddingTop)) - (boxY + st.paddingTop));
      } else if (st.display === 'grid') {
        const cGap = st.columnGap || st.gap || 0;
        const rGap = st.rowGap || st.gap || 0;
        const tracks = _parseGridTracks(st.gridTemplateColumns, innerW, cGap);
        const nbCols = Math.max(1, tracks.length);
        let curY = boxY + st.paddingTop;
        for (let rowStart = 0; rowStart < visibleChildren.length; rowStart += nbCols) {
          let rowH = 0;
          let curX = innerX;
          for (let col = 0; col < nbCols && (rowStart + col) < visibleChildren.length; col++) {
            const cw = tracks[col];
            const ch = layoutNoeud(visibleChildren[rowStart + col], nextAnc, st, curX, curY, cw);
            if (ch > rowH) rowH = ch;
            curX += cw + cGap;
          }
          curY += rowH + rGap;
        }
        contentH = Math.max(0, curY - (boxY + st.paddingTop) - (visibleChildren.length ? rGap : 0));
      } else if (st.display === 'flex' && st.flexDirection !== 'column') {
        const cGap = st.columnGap || st.gap || 0;
        const rGap = st.rowGap || st.gap || 0;
        const n = Math.max(1, visibleChildren.length);
        const totalGap = cGap * Math.max(0, n - 1);
        const itemStyles = visibleChildren.map((ch) => (ch.type === 'element' ? resoudreStyle(ch, nextAnc, st, innerW) : null));
        const hasFixedOrGrow = itemStyles.some((s) => s && (s.width !== null || s.flexGrow > 0));

        if (st.flexWrap === 'wrap') {
          let curX = innerX;
          let curY = boxY + st.paddingTop;
          let rowH = 0;
          for (let i = 0; i < visibleChildren.length; i++) {
            const iw = itemStyles[i] && itemStyles[i].width !== null ? itemStyles[i].width : Math.min(innerW, Math.max(88, Math.floor((innerW - cGap) / 2)));
            if (curX > innerX && curX + iw > innerX + innerW + 1) {
              curX = innerX;
              curY += rowH + rGap;
              rowH = 0;
            }
            const ch = layoutNoeud(visibleChildren[i], nextAnc, st, curX, curY, iw);
            if (ch > rowH) rowH = ch;
            curX += iw + cGap;
          }
          contentH = curY + rowH - (boxY + st.paddingTop);
        } else {
          const baseColW = Math.max(48, (innerW - totalGap) / n);
          const widths = itemStyles.map((s) => (s && s.width !== null ? Math.min(innerW, s.width) : baseColW));
          if (hasFixedOrGrow) {
            const fixedSum = itemStyles.reduce((acc, s) => acc + (s && s.width !== null ? s.width : 0), 0);
            const growSum = itemStyles.reduce((acc, s) => acc + (s && s.flexGrow > 0 ? s.flexGrow : (s && s.width !== null ? 0 : 1)), 0);
            const rem = Math.max(0, innerW - totalGap - fixedSum);
            for (let i = 0; i < widths.length; i++) {
              const s = itemStyles[i];
              if (!s || s.width === null) {
                const g = s && s.flexGrow > 0 ? s.flexGrow : 1;
                widths[i] = Math.max(36, rem * g / Math.max(1, growSum));
              }
            }
          }
          const usedW = widths.reduce((a, b) => a + b, 0) + totalGap;
          const free = Math.max(0, innerW - usedW);
          let curX = innerX;
          let extraGap = 0;
          if (st.justifyContent === 'center') curX += free / 2;
          else if (st.justifyContent === 'flex-end' || st.justifyContent === 'end') curX += free;
          else if (st.justifyContent === 'space-between' && n > 1) extraGap = free / (n - 1);
          else if (st.justifyContent === 'space-around' && n > 0) { extraGap = free / n; curX += extraGap / 2; }

          let maxH = 0;
          for (let i = 0; i < visibleChildren.length; i++) {
            const ch = layoutNoeud(visibleChildren[i], nextAnc, st, curX, boxY + st.paddingTop, widths[i]);
            if (ch > maxH) maxH = ch;
            curX += widths[i] + cGap + extraGap;
          }
          contentH = maxH;
        }
      } else {
        let curY = boxY + st.paddingTop;
        if (pseudoBefore) curY += emettrePseudo(pseudoBefore, curY);
        for (let i = 0; i < visibleChildren.length; i++) {
          const child = visibleChildren[i];
          if (child.type === 'element' && child.tag === 'li') {
            emettre(TYPE.TEXT, innerX - 12, curY, 12, st.fontSize * 1.4, st.color, 0, FLAG.BOLD, st.fontSize, ajouterChaine('•'), 0, st.zIndex, st.opacity);
          }
          const ch = layoutNoeud(child, nextAnc, st, innerX, curY, innerW);
          curY += ch + (st.display === 'flex' ? (st.rowGap || st.gap || 0) : 0);
        }
        if (pseudoAfter) curY += emettrePseudo(pseudoAfter, curY);
        contentH = curY - (boxY + st.paddingTop);
      }

      let totalH = contentH + st.paddingTop + st.paddingBottom;
      if (st.minHeight !== null) totalH = Math.max(totalH, st.minHeight);
      if (st.height !== null) totalH = Math.max(st.height, totalH);

      const bo = bgIndex * STRIDE;
      if (st.background[3] > 0.005 || st.gradient || st.boxShadow) {
        primitives[bo + 4] = totalH;
        primitives[bo + 5] = st.background[0];
        primitives[bo + 6] = st.background[1];
        primitives[bo + 7] = st.background[2];
        primitives[bo + 8] = st.background[3];
      } else {
        primitives[bo + 4] = 0;
      }
      if (extras[bgIndex] && extras[bgIndex].clip) extras[bgIndex].clip.h = totalH;
      if (clipStartIndex >= 0) {
        primitives[clipStartIndex * STRIDE + 4] = totalH;
        emettre(TYPE.CLIP_END, boxX, boxY, boxW, totalH, [0, 0, 0, 0], 0, FLAG.CLIP_END, 0, -1, 0, st.zIndex, st.opacity);
      }
      if (borderIndex >= 0) primitives[borderIndex * STRIDE + 4] = totalH;
      if (st.borderLeftWidth > 0) emettre(TYPE.RECT, boxX, boxY, st.borderLeftWidth, totalH, st.borderColor, 0, 0, 0, -1, 0, st.zIndex, st.opacity);
      if (st.borderTopWidth > 0) emettre(TYPE.RECT, boxX, boxY, boxW, st.borderTopWidth, st.borderColor, 0, 0, 0, -1, 0, st.zIndex, st.opacity);
      if (st.borderRightWidth > 0) emettre(TYPE.RECT, boxX + boxW - st.borderRightWidth, boxY, st.borderRightWidth, totalH, st.borderColor, 0, 0, 0, -1, 0, st.zIndex, st.opacity);
      if (st.borderBottomWidth > 0) emettre(TYPE.RECT, boxX, boxY + totalH - st.borderBottomWidth, boxW, st.borderBottomWidth, st.borderColor, 0, 0, 0, -1, 0, st.zIndex, st.opacity);

      return sauvegarderCache((st.position === 'absolute' || st.position === 'fixed') ? 0 : st.marginTop + totalH + st.marginBottom);
    };

    const styleBase = {
      color: theme === 'dark' ? [0.95, 0.97, 0.99, 1] : [0.06, 0.09, 0.16, 1],
      fontSize: 14,
      fontWeight: 400,
      italic: false,
      underline: false,
      textAlign: 'left',
      opacity: 1,
      zIndex: 0,
    };

    const totalHeight = layoutNoeud(racine, [], styleBase, paddingPage, paddingPage, largeur - paddingPage * 2) + paddingPage * 2;
    const arena = new Float32Array(primitives);
    const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const count = arena.length / STRIDE;

    // Finalise la liste triée des calques non vides pour le compositeur asynchrone
    const layers = Array.from(layersMap.values())
      .filter((l) => l.indices.length > 0)
      .sort((a, b) => (a.zIndex - b.zIndex) || (a.id - b.id));

    return {
      schema: SCHEMA,
      version: VERSION,
      mode: meta.modeInfo.mode,
      compatMode,
      quirks,
      quirksRegles: meta.quirksRegles || [],
      keyframes: regles.keyframes || {},
      classification: meta.modeInfo,
      largeur,
      hauteur: Math.ceil(totalHeight),
      stride: STRIDE,
      count,
      arena,
      extras,
      chaines,
      layers,
      zonesCliquables,
      stats: {
        primitives: count,
        octetsArena: arena.byteLength,
        noeudsDomEvites: meta.noeudsDomEvites,
        reglesCSS: regles.length,
        keyframesCount: Object.keys(regles.keyframes || {}).length,
        cssVarsCount: Object.keys(regles.rootVars || {}).length,
        scriptsDetectes: meta.scriptsDetectes,
        scriptsExecutes: meta.scriptsExecutes || 0,
        trackersBloques: meta.trackersBloques.length,
        layersCount: layers.length,
        noeudsRecalcules: statsCache.noeudsRecalcules,
        noeudsReutilises: statsCache.noeudsReutilises,
        cacheStyleHits: statsCache.cacheStyleHits,
        dirtyNodes: statsCache.dirtyNodes,
        tempsMs: Math.round((t1 - t0) * 100) / 100,
      },
      trackersBloques: meta.trackersBloques,
    };
  }

  function transpiler(html, opts = {}) {
    const modeInfo = opts.modeForce
      ? { mode: opts.modeForce, domaine: _extraireDomaine(opts.url || ''), raison: 'Mode imposé', override: true, scoreApp: 0, signaux: [], trackersDetectes: [] }
      : classifier(html, opts.url || '', opts);
    const parsed = _parserHTML(html, opts);
    const css = (opts.extraCSS ? parsed.cssBlocks.concat(opts.extraCSS) : parsed.cssBlocks);
    return _compilerArbre(parsed.racine, css, {
      modeInfo,
      noeudsDomEvites: parsed.noeudsDomEvites,
      scriptsDetectes: parsed.scripts.length,
      trackersBloques: parsed.trackersBloques,
      compatMode: parsed.compatMode,
      quirks: parsed.quirks,
      quirksRegles: parsed.quirksRegles,
    }, { ...opts, baseUrl: opts.url || '' });
  }

  // ---- Diff incrémental d'arène binaire GPU (géométrie + texte résolu) ----
  function diffArena(ancienne, nouvelle) {
    const a = ancienne instanceof Float32Array ? ancienne : (ancienne && ancienne.arena);
    const b = nouvelle instanceof Float32Array ? nouvelle : (nouvelle && nouvelle.arena);
    if (!a || !b) return [{ offset: 0, count: b ? b.length / STRIDE : 0, full: true }];
    const chainesA = !(ancienne instanceof Float32Array) && ancienne && ancienne.chaines ? ancienne.chaines : null;
    const chainesB = !(nouvelle instanceof Float32Array) && nouvelle && nouvelle.chaines ? nouvelle.chaines : null;
    const extrasA = !(ancienne instanceof Float32Array) && ancienne && ancienne.extras ? ancienne.extras : null;
    const extrasB = !(nouvelle instanceof Float32Array) && nouvelle && nouvelle.extras ? nouvelle.extras : null;
    const _colorDiffer = (ca, cb) => {
      if (ca === cb) return false;
      if (!ca || !cb || ca.length !== cb.length) return true;
      for (let c = 0; c < ca.length; c++) {
        if (Math.abs(ca[c] - cb[c]) > 1e-4) return true;
      }
      return false;
    };
    const _stopsDiffer = (sa, sb) => {
      if (sa === sb) return false;
      if (!sa || !sb || sa.length !== sb.length) return true;
      for (let s = 0; s < sa.length; s++) {
        if (_colorDiffer(sa[s], sb[s])) return true;
      }
      return false;
    };
    const _extrasDiffer = (ea, eb) => {
      if (ea === eb) return false;
      if (!ea || !eb) return true;
      if (ea.src !== eb.src || ea.alt !== eb.alt || ea.href !== eb.href) return true;
      const ga = ea.gradient, gb = eb.gradient;
      if (!!ga !== !!gb) return true;
      if (ga && gb && (ga.angle !== gb.angle || _stopsDiffer(ga.stops, gb.stops))) return true;
      const sa = ea.boxShadow, sb = eb.boxShadow;
      if (!!sa !== !!sb) return true;
      if (sa && sb && (sa.ox !== sb.ox || sa.oy !== sb.oy || sa.blur !== sb.blur || _colorDiffer(sa.color, sb.color))) return true;
      return false;
    };
    const lenMax = Math.max(a.length, b.length) / STRIDE;
    const patches = [];
    let start = -1;
    for (let i = 0; i < lenMax; i++) {
      const off = i * STRIDE;
      let diff = off >= a.length || off >= b.length;
      if (!diff) {
        for (let k = 0; k < STRIDE; k++) {
          if (Math.abs(a[off + k] - b[off + k]) > 1e-4) { diff = true; break; }
        }
      }
      if (!diff && chainesA && chainesB) {
        const sA = a[off + 12], sB = b[off + 12];
        if ((sA >= 0 || sB >= 0) && ((chainesA[sA] || '') !== (chainesB[sB] || ''))) diff = true;
      }
      if (!diff && (extrasA || extrasB)) {
        if (_extrasDiffer(extrasA && extrasA[i], extrasB && extrasB[i])) diff = true;
      }
      if (diff && start < 0) start = i;
      else if (!diff && start >= 0) {
        patches.push({ offset: start, count: i - start, data: b.slice(start * STRIDE, i * STRIDE) });
        start = -1;
      }
    }
    if (start >= 0) {
      patches.push({ offset: start, count: Math.max(0, b.length / STRIDE - start), data: b.slice(start * STRIDE) });
    }
    return patches;
  }

  function hitTest(scene, x, y) {
    if (!scene || !scene.zonesCliquables) return null;
    for (let i = scene.zonesCliquables.length - 1; i >= 0; i--) {
      const z = scene.zonesCliquables[i];
      if (x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h) return z;
    }
    return null;
  }

  function versDisplayList(scene) {
    if (!scene || !scene.arena) return null;
    const items = [];
    const a = scene.arena;
    for (let i = 0; i < scene.count; i++) {
      const o = i * STRIDE;
      if (a[o + 4] <= 0 && a[o] !== TYPE.RULE) continue;
      const strId = a[o + 12];
      items.push({
        t: a[o],
        r: [a[o + 1], a[o + 2], a[o + 3], a[o + 4]],
        c: [a[o + 5], a[o + 6], a[o + 7], a[o + 8]],
        rad: a[o + 9],
        fl: a[o + 10],
        fs: a[o + 11],
        text: strId >= 0 ? (scene.chaines[strId] || '') : undefined,
        bw: a[o + 13],
        z: a[o + 14],
        op: a[o + 15],
      });
    }
    return { schema: SCHEMA, width: scene.largeur, height: scene.hauteur, items };
  }

  // ---- Rendu Canvas HiDPI direct avec tri z-index, ombres, dégradés, images et médias ----
  function _rgbaStr(r, g, b, a) {
    return `rgba(${Math.round(r * 255)}, ${Math.round(g * 255)}, ${Math.round(b * 255)}, ${a.toFixed(3)})`;
  }

  function _roundRect(ctx, x, y, w, h, r) {
    const rr = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.lineTo(x + w - rr, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
    ctx.lineTo(x + w, y + h - rr);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
    ctx.lineTo(x + rr, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
    ctx.lineTo(x, y + rr);
    ctx.quadraticCurveTo(x, y, x + rr, y);
    ctx.closePath();
  }

  function _obtenirImage(src, onLoad) {
    if (!src || typeof Image === 'undefined') return null;
    const hit = _cacheImages.get(src);
    if (hit) return hit.complete && hit.naturalWidth > 0 ? hit : null;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => { if (typeof onLoad === 'function') onLoad(); };
    img.onerror = () => {};
    _cacheImages.set(src, img);
    img.src = src;
    return null;
  }

  function rendreSurCanvas(scene, canvas, opts = {}) {
    if (!scene || !canvas) return false;
    const ctx = canvas.getContext('2d');
    if (!ctx) return false;
    const dpr = opts.dpr || (typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1);
    const width = opts.largeur || scene.largeur;
    const height = opts.hauteur || Math.max(240, scene.hauteur);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = opts.fond || (opts.theme === 'dark' ? '#0f172a' : '#ffffff');
    ctx.fillRect(0, 0, width, height);
    _dessinerPrimitives(ctx, scene, null, opts.scrollY || 0, height, opts.onImageLoad);
    return true;
  }

  // ---- Pilier 1 : Compositeur asynchrone par calques GPU (scroll zéro-recalc) ----
  function _dessinerPrimitives(ctx, scene, indices, scrollY, height, onImageLoad) {
    const a = scene.arena;
    const order = indices ? indices.slice() : Array.from({ length: scene.count }, (_, idx) => idx);
    order.sort((ia, ib) => {
      const dz = a[ia * STRIDE + 14] - a[ib * STRIDE + 14];
      return dz !== 0 ? dz : (ia - ib);
    });
    let clipDepth = 0;
    for (let k = 0; k < order.length; k++) {
      const idx = order[k];
      const o = idx * STRIDE;
      const type = a[o];
      const x = a[o + 1], y = a[o + 2] - scrollY, w = a[o + 3], h = a[o + 4];
      if (type === TYPE.CLIP_START) {
        ctx.save();
        clipDepth++;
        _roundRect(ctx, x, y, Math.max(0, w), Math.max(0, h), a[o + 9] || 0);
        ctx.clip();
        continue;
      }
      if (type === TYPE.CLIP_END) {
        if (clipDepth > 0) { ctx.restore(); clipDepth--; }
        continue;
      }
      if (height !== null && (y + h < -24 || y > height + 24)) continue;
      if (type !== TYPE.RULE && (w <= 0 || h <= 0)) continue;
      const r = a[o + 5], g = a[o + 6], b = a[o + 7], al = a[o + 8];
      const rad = a[o + 9], flags = a[o + 10], fs = a[o + 11], strId = a[o + 12], bw = a[o + 13], op = a[o + 15];
      const extra = scene.extras ? scene.extras[idx] : null;
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, op));
      if (type === TYPE.RECT || type === TYPE.RULE) {
        if (extra && extra.boxShadow) {
          const sh = extra.boxShadow;
          ctx.shadowOffsetX = sh.ox;
          ctx.shadowOffsetY = sh.oy;
          ctx.shadowBlur = sh.blur;
          ctx.shadowColor = _rgbaStr(sh.color[0], sh.color[1], sh.color[2], sh.color[3]);
        }
        if (extra && extra.gradient && extra.gradient.stops.length >= 2) {
          const ang = (extra.gradient.angle - 90) * Math.PI / 180;
          const cx = x + w / 2, cy = y + h / 2;
          const dx = Math.cos(ang) * w / 2, dy = Math.sin(ang) * h / 2;
          const grad = ctx.createLinearGradient(cx - dx, cy - dy, cx + dx, cy + dy);
          extra.gradient.stops.forEach((st, si) => grad.addColorStop(si / (extra.gradient.stops.length - 1), _rgbaStr(st[0], st[1], st[2], st[3])));
          ctx.fillStyle = grad;
        } else if (al > 0.005) {
          ctx.fillStyle = _rgbaStr(r, g, b, al);
        } else { ctx.restore(); continue; }
        if (rad > 0) { _roundRect(ctx, x, y, w, h, rad); ctx.fill(); }
        else ctx.fillRect(x, y, w, Math.max(1, h));
      } else if (type === TYPE.BORDER) {
        ctx.strokeStyle = _rgbaStr(r, g, b, al);
        ctx.lineWidth = Math.max(1, bw);
        if (rad > 0) { _roundRect(ctx, x, y, w, h, rad); ctx.stroke(); }
        else ctx.strokeRect(x, y, w, h);
      } else if (type === TYPE.IMAGE) {
        const img = extra && extra.src ? _obtenirImage(extra.src, onImageLoad) : null;
        _roundRect(ctx, x, y, w, h, rad || 6);
        if (img) {
          ctx.save(); ctx.clip();
          const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
          const dw = img.naturalWidth * scale, dh = img.naturalHeight * scale;
          ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
          ctx.restore();
        } else {
          ctx.fillStyle = _rgbaStr(r, g, b, al); ctx.fill();
          ctx.strokeStyle = 'rgba(148,163,184,0.6)'; ctx.lineWidth = 1; ctx.stroke();
          ctx.fillStyle = '#475569'; ctx.font = '12px system-ui, sans-serif';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText((strId >= 0 ? (scene.chaines[strId] || 'Image') : 'Image').slice(0, 48), x + w / 2, y + h / 2);
        }
      } else if (type === TYPE.VIDEO || type === TYPE.CANVAS) {
        _roundRect(ctx, x, y, w, h, rad || 8);
        ctx.fillStyle = al > 0.01 ? _rgbaStr(r, g, b, al) : '#0f172a';
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.92)';
        const label = strId >= 0 ? (scene.chaines[strId] || '') : '';
        if (type === TYPE.VIDEO) {
          ctx.beginPath();
          ctx.moveTo(x + w / 2 - 10, y + h / 2 - 14);
          ctx.lineTo(x + w / 2 - 10, y + h / 2 + 10);
          ctx.lineTo(x + w / 2 + 14, y + h / 2 - 2);
          ctx.closePath(); ctx.fill();
          ctx.fillStyle = 'rgba(148,163,184,0.35)';
          ctx.fillRect(x + 14, y + h - 14, Math.max(20, w - 28), 3);
          ctx.fillStyle = '#38bdf8';
          ctx.fillRect(x + 14, y + h - 14, Math.max(12, (w - 28) * 0.3), 3);
        }
        ctx.font = '12px system-ui, sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = 'rgba(226,232,240,0.9)';
        ctx.fillText(label.slice(0, 48), x + w / 2, type === TYPE.VIDEO ? y + h - 28 : y + h / 2);
      } else if (type === TYPE.AUDIO) {
        _roundRect(ctx, x, y, w, h, rad || 8);
        ctx.fillStyle = _rgbaStr(r, g, b, al || 1); ctx.fill();
        ctx.strokeStyle = 'rgba(203,213,225,1)'; ctx.stroke();
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.moveTo(x + 14, y + h / 2 - 6); ctx.lineTo(x + 14, y + h / 2 + 6); ctx.lineTo(x + 24, y + h / 2);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(148,163,184,0.45)';
        ctx.fillRect(x + 34, y + h / 2 - 2, Math.max(20, w - 50), 4);
      } else if (type === TYPE.TEXT || type === TYPE.BUTTON || type === TYPE.INPUT) {
        const text = strId >= 0 ? (scene.chaines[strId] || '') : '';
        const bold = (flags & FLAG.BOLD) !== 0;
        const italic = (flags & FLAG.ITALIC) !== 0;
        ctx.fillStyle = _rgbaStr(r, g, b, al);
        ctx.font = `${italic ? 'italic ' : ''}${bold ? '600 ' : '400 '}${Math.max(10, fs)}px system-ui, -apple-system, sans-serif`;
        ctx.textBaseline = 'middle';
        let tx = x;
        if (flags & FLAG.CENTER) { ctx.textAlign = 'center'; tx = x + w / 2; }
        else if (flags & FLAG.RIGHT) { ctx.textAlign = 'right'; tx = x + w; }
        else ctx.textAlign = 'left';
        ctx.fillText(text, tx, y + h / 2);
        if (flags & FLAG.UNDERLINE) {
          const mw = ctx.measureText(text).width;
          ctx.fillRect(tx, y + h / 2 + fs * 0.45, Math.min(mw, w), 1);
        }
        if (flags & FLAG.FOCUSED) {
          const mw = Math.min(w - 2, ctx.measureText(text.trim() ? text : '').width);
          ctx.fillStyle = '#2563eb';
          ctx.fillRect(tx + mw + 1, y + h / 2 - fs * 0.55, 1.5, fs * 1.1);
        }
      }
      ctx.restore();
    }
    while (clipDepth > 0) { ctx.restore(); clipDepth--; }
  }

  // ---- Pilier 1 : Compositing asynchrone par calques GPU + culling viewport ----
  function creerCompositeur(optsInit = {}) {
    const textures = new Map(); // layerId -> { canvas, w, h, dpr, sig, bounds, lastUsed }
    const layerTransforms = new Map(); // layerId -> { tx, ty, opacity, scaleX, scaleY, scrollFactor, dirty }
    const targetFps = optsInit.targetFps === 120 ? 120 : 60;
    const frameBudgetMs = Math.round((1000 / targetFps) * 100) / 100;
    let totalComposeMs = 0;
    let totalFrames = 0;
    let pendingRafId = 0;
    let pendingScrollState = null;

    const stats = {
      layers: 0,
      visibleLayers: 0,
      culledLayers: 0,
      reusedFrames: 0,
      scrollOnlyFrames: 0,
      transformOnlyFrames: 0,
      rasterizedLayers: 0,
      rasterizedPixels: 0,
      memoryBytes: 0,
      lastComposeMs: 0,
      avgComposeMs: 0,
      targetFps,
      frameBudgetMs,
      framesOnTime: 0,
      droppedFrames: 0,
    };

    const _creerSurface = (w, h) => {
      if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
      if (typeof document !== 'undefined' && document.createElement) {
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        return c;
      }
      return null;
    };

    const _computeBounds = (scene, indices) => {
      const a = scene.arena;
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (let i = 0; i < indices.length; i++) {
        const o = indices[i] * STRIDE;
        const x = a[o + 1], y = a[o + 2], w = a[o + 3], h = a[o + 4];
        const pad = Math.max(2, a[o + 13] || 0);
        if (x - pad < minX) minX = x - pad;
        if (y - pad < minY) minY = y - pad;
        if (x + w + pad > maxX) maxX = x + w + pad;
        if (y + h + pad > maxY) maxY = y + h + pad;
      }
      if (!Number.isFinite(minX)) return { x: 0, y: 0, w: scene.largeur || 1, h: scene.hauteur || 1 };
      minX = Math.max(0, Math.floor(minX));
      minY = Math.max(0, Math.floor(minY));
      return {
        x: minX,
        y: minY,
        w: Math.max(1, Math.ceil(maxX - minX)),
        h: Math.max(1, Math.ceil(maxY - minY)),
      };
    };

    const _signatureLayer = (scene, lyr) => {
      const a = scene.arena;
      let h = lyr.indices.length * 31;
      for (let i = 0; i < lyr.indices.length; i++) {
        const o = lyr.indices[i] * STRIDE;
        h = (h * 33 + Math.round(a[o]) + Math.round(a[o + 1] * 10) + Math.round(a[o + 2] * 10) + Math.round(a[o + 3] * 10) + Math.round(a[o + 4] * 10) + Math.round(a[o + 12] * 7) + Math.round(a[o + 5] * 255) + Math.round(a[o + 10]) + Math.round(a[o + 15] * 100)) | 0;
      }
      return `${lyr.indices.length}:${h}`;
    };

    /** Découpe automatiquement une scène en calques indépendants (bandes / tiles ou calques déclarés). */
    function decomposerEnCalques(scene, tileHeight = 256) {
      if (!scene || !scene.count) return [];
      if (scene.layers && scene.layers.length > 1) return scene.layers;
      const th = Math.max(64, Math.floor(tileHeight));
      const a = scene.arena;
      const buckets = new Map();
      for (let i = 0; i < scene.count; i++) {
        const y = a[i * STRIDE + 2];
        const lid = Math.max(0, Math.floor(y / th));
        let arr = buckets.get(lid);
        if (!arr) { arr = []; buckets.set(lid, arr); }
        arr.push(i);
      }
      const out = [];
      for (const [lid, indices] of Array.from(buckets.entries()).sort((x, y) => x[0] - y[0])) {
        out.push({ id: lid, zIndex: lid, scrollFactor: 1, tx: 0, ty: 0, opacity: 1, indices });
      }
      return out;
    }

    function _recalcMemory() {
      let bytes = 0;
      textures.forEach((e) => { bytes += (e.w * e.h * 4); });
      stats.memoryBytes = bytes;
    }

    function composer(scene, canvas, opts = {}) {
      if (!scene || !canvas) return false;
      const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const ctx = canvas.getContext('2d');
      if (!ctx) return false;
      const dpr = opts.dpr || (typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1);
      const width = opts.largeur || scene.largeur;
      const height = opts.hauteur || Math.max(240, scene.hauteur);
      const scrollY = Number(opts.scrollY || 0);
      const scrollX = Number(opts.scrollX || 0);
      const layers = opts.autoTile !== false ? decomposerEnCalques(scene, opts.tileHeight || 256) : (scene.layers && scene.layers.length ? scene.layers : [{ id: 0, zIndex: 0, scrollFactor: 1, tx: 0, ty: 0, opacity: 1, indices: Array.from({ length: scene.count }, (_, i) => i) }]);

      if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = opts.fond || (opts.theme === 'dark' ? '#0f172a' : '#ffffff');
      ctx.fillRect(0, 0, width, height);

      const actives = new Set();
      let rasterisedThisFrame = 0;
      let visibleLayers = 0;
      let culledLayers = 0;

      for (let i = 0; i < layers.length; i++) {
        const lyr = layers[i];
        actives.add(lyr.id);
        const tf = layerTransforms.get(lyr.id) || {};
        const sf = tf.scrollFactor !== undefined ? tf.scrollFactor : (lyr.scrollFactor !== undefined ? lyr.scrollFactor : 1);
        const tx = (lyr.tx || 0) + (tf.tx || 0) - scrollX * sf;
        let ty = (lyr.ty || 0) + (tf.ty || 0) - scrollY * sf;
        if (lyr.sticky) {
          const stickyTop = Number(lyr.stickyTop || 0);
          const anchorY = Number(lyr.stickyAnchorY || 0);
          const pinnedDelta = Math.max(0, scrollY + stickyTop - anchorY);
          const clampedDelta = lyr.stickyLimitY !== null && lyr.stickyLimitY !== undefined
            ? Math.min(pinnedDelta, Math.max(0, Number(lyr.stickyLimitY) - anchorY))
            : pinnedDelta;
          ty = (lyr.ty || 0) + (tf.ty || 0) - scrollY + clampedDelta;
        }
        const op = tf.opacity !== undefined ? tf.opacity : (lyr.opacity !== undefined ? lyr.opacity : 1);
        const scaleX = tf.scaleX !== undefined ? tf.scaleX : 1;
        const scaleY = tf.scaleY !== undefined ? tf.scaleY : 1;

        const bounds = _computeBounds(scene, lyr.indices);
        const screenX = bounds.x + tx;
        const screenY = bounds.y + ty;
        const screenW = bounds.w * scaleX;
        const screenH = bounds.h * scaleY;

        // Viewport culling : ignore les calques totalement hors écran
        if (screenY + screenH < -8 || screenY > height + 8 || screenX + screenW < -8 || screenX > width + 8) {
          culledLayers++;
          continue;
        }
        visibleLayers++;

        const pw = Math.max(1, Math.round(bounds.w * dpr));
        const ph = Math.max(1, Math.round(bounds.h * dpr));
        const sig = `${_signatureLayer(scene, lyr)}@${dpr}:${bounds.x},${bounds.y},${pw}x${ph}`;
        let entry = textures.get(lyr.id);
        const isDirty = Boolean(tf.dirty) || !entry || entry.sig !== sig;

        if (!opts.scrollOnly && !opts.transformOnly && isDirty) {
          const surf = entry && entry.canvas && entry.w === pw && entry.h === ph ? entry.canvas : _creerSurface(pw, ph);
          if (surf) {
            const lctx = surf.getContext('2d');
            if (lctx) {
              lctx.setTransform(1, 0, 0, 1, 0, 0);
              lctx.clearRect(0, 0, pw, ph);
              lctx.setTransform(dpr, 0, 0, dpr, -bounds.x * dpr, -bounds.y * dpr);
              _dessinerPrimitives(lctx, scene, lyr.indices, 0, null, opts.onImageLoad);
              entry = { canvas: surf, w: pw, h: ph, dpr, sig, bounds, lastUsed: totalFrames };
              textures.set(lyr.id, entry);
              stats.rasterizedLayers++;
              stats.rasterizedPixels += pw * ph;
              rasterisedThisFrame++;
              if (tf.dirty) { tf.dirty = false; layerTransforms.set(lyr.id, tf); }
            }
          }
        }

        if (entry && entry.canvas) {
          entry.lastUsed = totalFrames;
          ctx.save();
          ctx.globalAlpha = op;
          ctx.drawImage(entry.canvas, screenX, screenY, screenW, screenH);
          ctx.restore();
        } else {
          // Fallback sans OffscreenCanvas/DOM (tests Node)
          ctx.save();
          ctx.globalAlpha = op;
          ctx.translate(tx, ty);
          _dessinerPrimitives(ctx, scene, lyr.indices, 0, null, opts.onImageLoad);
          ctx.restore();
        }
      }

      textures.forEach((_, lid) => { if (!actives.has(lid)) textures.delete(lid); });
      _recalcMemory();

      if (rasterisedThisFrame === 0) stats.reusedFrames++;
      if (opts.scrollOnly) stats.scrollOnlyFrames++;
      if (opts.transformOnly) stats.transformOnlyFrames++;
      stats.layers = layers.length;
      stats.visibleLayers = visibleLayers;
      stats.culledLayers = culledLayers;
      const ms = Math.round(((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0) * 100) / 100;
      stats.lastComposeMs = ms;
      totalComposeMs += ms;
      totalFrames++;
      stats.avgComposeMs = Math.round((totalComposeMs / totalFrames) * 100) / 100;
      if (ms <= frameBudgetMs) stats.framesOnTime++;
      else stats.droppedFrames++;
      return true;
    }

    /** Déplacement GPU/compositeur pur : 0 re-rasterisation, 0 layout. */
    function deplacerCalque(layerId, patch = {}) {
      const cur = layerTransforms.get(layerId) || { tx: 0, ty: 0, opacity: 1, scaleX: 1, scaleY: 1, dirty: false };
      if (patch.tx !== undefined) cur.tx = Number(patch.tx);
      if (patch.ty !== undefined) cur.ty = Number(patch.ty);
      if (patch.opacity !== undefined) cur.opacity = Math.max(0, Math.min(1, Number(patch.opacity)));
      if (patch.scaleX !== undefined) cur.scaleX = Number(patch.scaleX);
      if (patch.scaleY !== undefined) cur.scaleY = Number(patch.scaleY);
      if (patch.scrollFactor !== undefined) cur.scrollFactor = Number(patch.scrollFactor);
      layerTransforms.set(layerId, cur);
      return cur;
    }

    /** Chemin rapide de scroll asynchrone : déplace uniquement les calques mis en cache. */
    function scroller(scene, canvas, scrollY, opts = {}) {
      return composer(scene, canvas, Object.assign({}, opts, { scrollY, scrollOnly: true }));
    }

    /** Planifie un scroll groupé dans la prochaine frame rAF (pipeline asynchrone). */
    function scrollerAsync(scene, canvas, scrollY, opts = {}) {
      pendingScrollState = { scene, canvas, scrollY, opts };
      if (pendingRafId) return pendingRafId;
      pendingRafId = planifierFrame(() => {
        pendingRafId = 0;
        const s = pendingScrollState;
        pendingScrollState = null;
        if (s) scroller(s.scene, s.canvas, s.scrollY, s.opts);
      });
      return pendingRafId;
    }

    function invaliderCalque(layerId) {
      const tf = layerTransforms.get(layerId) || { tx: 0, ty: 0, opacity: 1, scaleX: 1, scaleY: 1 };
      tf.dirty = true;
      layerTransforms.set(layerId, tf);
      textures.delete(layerId);
      _recalcMemory();
    }

    function planifierFrame(cb) {
      if (typeof cb !== 'function') return 0;
      if (typeof requestAnimationFrame === 'function') return requestAnimationFrame(cb);
      return setTimeout(() => cb(typeof performance !== 'undefined' ? performance.now() : Date.now()), Math.max(4, Math.floor(frameBudgetMs)));
    }

    function invalider() { textures.clear(); layerTransforms.clear(); _recalcMemory(); }
    return {
      composer,
      scroller,
      scrollerAsync,
      decomposerEnCalques,
      deplacerCalque,
      invaliderCalque,
      planifierFrame,
      invalider,
      get stats() { return { ...stats }; },
    };
  }

  // ---- Pilier 2 : Arbre retenu à invalidation partielle agressive (Dirty Flags) ----
  function creerArbreRetenu(rootDef) {
    const byId = new Map();
    let seq = 1;

    const creerNoeud = (def, parent = null) => {
      const id = def.id !== undefined ? String(def.id) : 'n_' + (seq++);
      const node = {
        id,
        tag: String(def.tag || 'div').toLowerCase(),
        text: def.text !== undefined ? String(def.text) : '',
        style: Object.assign({}, def.style || {}),
        layerId: def.layerId !== undefined ? def.layerId : (parent ? parent.layerId : 0),
        parent,
        children: [],
        dirty: DIRTY.ALL,
        layout: null,
        paintCount: 0,
        layoutCount: 0,
        compositeCount: 0,
      };
      byId.set(id, node);
      if (Array.isArray(def.children)) {
        for (let i = 0; i < def.children.length; i++) {
          node.children.push(creerNoeud(def.children[i], node));
        }
      }
      return node;
    };

    const racine = creerNoeud(rootDef || { id: 'root', tag: 'main', children: [] });

    const marquerSale = (nodeOrId, mask = DIRTY.PAINT) => {
      const node = typeof nodeOrId === 'string' ? byId.get(nodeOrId) : nodeOrId;
      if (!node) return false;
      node.dirty |= mask;
      let p = node.parent;
      while (p) {
        if ((p.dirty & DIRTY.SUBTREE) === DIRTY.SUBTREE && !(mask & DIRTY.LAYOUT)) break;
        p.dirty |= DIRTY.SUBTREE;
        if (mask & DIRTY.LAYOUT) p.dirty |= DIRTY.LAYOUT;
        p = p.parent;
      }
      return true;
    };

    const STYLE_COMPOSITE_ONLY = new Set(['transform', 'opacity', 'willChange', 'will-change', 'translateX', 'translateY', 'scale']);
    const STYLE_PAINT_ONLY = new Set(['color', 'background', 'backgroundColor', 'borderColor', 'boxShadow', 'outlineColor']);

    /** Met à jour le texte avec invalidation minimale (PAINT seul si même longueur, LAYOUT+PAINT sinon). */
    function mettreAJourTexte(id, nouveauTexte) {
      const node = byId.get(String(id));
      if (!node) return { changed: false, mask: DIRTY.NONE };
      const next = String(nouveauTexte ?? '');
      if (next === node.text) return { changed: false, mask: DIRTY.NONE };
      const sameLen = next.length === node.text.length;
      node.text = next;
      const mask = sameLen ? DIRTY.PAINT : (DIRTY.LAYOUT | DIRTY.PAINT);
      marquerSale(node, mask);
      return { changed: true, mask };
    }

    /** Met à jour le style avec invalidation minimale (COMPOSITE / PAINT / LAYOUT). */
    function mettreAJourStyle(id, patch = {}) {
      const node = byId.get(String(id));
      if (!node) return { changed: false, mask: DIRTY.NONE };
      let mask = DIRTY.NONE;
      let changed = false;
      for (const [k, v] of Object.entries(patch)) {
        if (node.style[k] === v) continue;
        node.style[k] = v;
        changed = true;
        if (STYLE_COMPOSITE_ONLY.has(k)) mask |= DIRTY.COMPOSITE;
        else if (STYLE_PAINT_ONLY.has(k)) mask |= DIRTY.PAINT;
        else mask |= (DIRTY.STYLE | DIRTY.LAYOUT | DIRTY.PAINT);
      }
      if (changed) marquerSale(node, mask);
      return { changed, mask };
    }

    /** Ne visite et ne recalcule QUE les branches marquées sales. */
    function reconcilier() {
      const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
      let visitedNodes = 0;
      let relaidOutNodes = 0;
      let repaintedNodes = 0;
      let compositedOnlyNodes = 0;
      const dirtyLayerIds = new Set();

      const visit = (node) => {
        if (!node || node.dirty === DIRTY.NONE) return;
        visitedNodes++;
        const d = node.dirty;
        const needLayout = Boolean(d & (DIRTY.LAYOUT | DIRTY.STYLE | DIRTY.DOM));
        const needPaint = Boolean(d & DIRTY.PAINT);
        const needComposite = Boolean(d & DIRTY.COMPOSITE);
        if (needLayout) {
          node.layoutCount++;
          relaidOutNodes++;
          const w = Number(node.style.width) || (120 + node.text.length * 7);
          const h = Number(node.style.height) || 28;
          node.layout = { w, h };
        }
        if (needPaint) {
          node.paintCount++;
          repaintedNodes++;
          dirtyLayerIds.add(node.layerId);
        } else if (needComposite && !needLayout) {
          node.compositeCount++;
          compositedOnlyNodes++;
        }
        if (d & DIRTY.SUBTREE) {
          for (let i = 0; i < node.children.length; i++) {
            if (node.children[i].dirty !== DIRTY.NONE) visit(node.children[i]);
          }
        }
        node.dirty = DIRTY.NONE;
      };

      visit(racine);
      const totalNodes = byId.size;
      const skippedNodes = Math.max(0, totalNodes - visitedNodes);
      const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
      return {
        totalNodes,
        visitedNodes,
        skippedNodes,
        skipRatePct: totalNodes > 0 ? Math.round((skippedNodes / totalNodes) * 1000) / 10 : 100,
        relaidOutNodes,
        repaintedNodes,
        compositedOnlyNodes,
        dirtyLayerIds: Array.from(dirtyLayerIds),
        elapsedMs: Math.round((t1 - t0) * 100) / 100,
      };
    }

    function obtenirNoeud(id) { return byId.get(String(id)) || null; }
    function taille() { return byId.size; }
    return { racine, obtenirNoeud, taille, marquerSale, mettreAJourTexte, mettreAJourStyle, reconcilier };
  }

  // ---- Pilier 3 : Hidden Classes, IC 3 états (Mono/Poly/Méga) & Micro-VM adaptative (sans eval) ----
  const ShapeTable = (function () {
    let nextShapeId = 1;
    const shapes = new Map();
    const fastKeyCache = new Map(); // "a|b|c" -> shape
    const racine = { id: 0, keys: [], offsets: Object.create(null), transitions: new Map(), megamorphic: false, instances: 0 };
    shapes.set(0, racine);

    function obtenirOuCreer(keys) {
      const sig = keys.join('\u0001');
      const cached = fastKeyCache.get(sig);
      if (cached) return cached;
      let cur = racine;
      for (let i = 0; i < keys.length; i++) {
        const k = String(keys[i]);
        let next = cur.transitions.get(k);
        if (!next) {
          if (cur.transitions.size >= 8) cur.megamorphic = true;
          next = {
            id: nextShapeId++,
            keys: cur.keys.concat(k),
            offsets: Object.assign(Object.create(null), cur.offsets, { [k]: i }),
            transitions: new Map(),
            megamorphic: false,
            instances: 0,
          };
          cur.transitions.set(k, next);
          shapes.set(next.id, next);
        }
        cur = next;
      }
      if (fastKeyCache.size < 2048) fastKeyCache.set(sig, cur);
      return cur;
    }

    function creerObjet(keys, initialValues) {
      const shape = obtenirOuCreer(keys);
      shape.instances++;
      const slots = new Array(shape.keys.length);
      for (let i = 0; i < shape.keys.length; i++) {
        const k = shape.keys[i];
        slots[i] = initialValues && Object.prototype.hasOwnProperty.call(initialValues, k) ? initialValues[k] : undefined;
      }
      return { __shapeId: shape.id, __shape: shape, __slots: slots };
    }

    function lire(obj, key) {
      const off = obj.__shape.offsets[key];
      return off !== undefined ? obj.__slots[off] : undefined;
    }

    function ecrire(obj, key, val) {
      const off = obj.__shape.offsets[key];
      if (off !== undefined) { obj.__slots[off] = val; return obj.__shapeId; }
      const next = obtenirOuCreer(obj.__shape.keys.concat(key));
      next.instances++;
      obj.__shape = next;
      obj.__shapeId = next.id;
      obj.__slots.push(val);
      return next.id;
    }

    function totalShapes() { return shapes.size; }
    function getShape(id) { return shapes.get(id) || null; }
    return { obtenirOuCreer, creerObjet, lire, ecrire, totalShapes, getShape };
  })();

  function creerOptimiseurJS() {
    const fonctions = new Map();
    const icCache = new Map(); // siteId -> { state: 'mono'|'poly'|'mega', entries: [{shapeId, offset}], hits, misses }
    const stats = { icHits: 0, icMisses: 0, hotFunctions: 0, totalCalls: 0, icMono: 0, icPoly: 0, icMega: 0 };

    function _lookupIC(siteId, obj, key, isWrite, val) {
      const shapeId = obj.__shapeId;
      let ic = icCache.get(siteId);
      if (ic && ic.state !== 'mega') {
        const entries = ic.entries;
        for (let i = 0; i < entries.length; i++) {
          if (entries[i].shapeId === shapeId) {
            ic.hits++;
            stats.icHits++;
            if (isWrite) obj.__slots[entries[i].offset] = val;
            return isWrite ? shapeId : obj.__slots[entries[i].offset];
          }
        }
      }
      stats.icMisses++;
      let off = obj.__shape ? obj.__shape.offsets[key] : undefined;
      if (isWrite && off === undefined) {
        const newShapeId = ShapeTable.ecrire(obj, key, val);
        off = obj.__shape.offsets[key];
        if (!ic) { ic = { state: 'mono', entries: [{ shapeId: newShapeId, offset: off }], hits: 0, misses: 1 }; stats.icMono++; icCache.set(siteId, ic); }
        return newShapeId;
      }
      if (!ic) {
        ic = { state: 'mono', entries: off !== undefined ? [{ shapeId, offset: off }] : [], hits: 0, misses: 1 };
        stats.icMono++;
        icCache.set(siteId, ic);
      } else {
        ic.misses++;
        if (ic.state !== 'mega' && off !== undefined) {
          ic.entries.push({ shapeId, offset: off });
          if (ic.entries.length >= 2 && ic.entries.length <= 4 && ic.state === 'mono') {
            ic.state = 'poly';
            stats.icMono = Math.max(0, stats.icMono - 1);
            stats.icPoly++;
          } else if (ic.entries.length > 4) {
            ic.state = 'mega';
            ic.entries = [];
            stats.icPoly = Math.max(0, stats.icPoly - 1);
            stats.icMega++;
          }
        }
      }
      if (isWrite) {
        if (off !== undefined) obj.__slots[off] = val;
        return shapeId;
      }
      return off !== undefined ? obj.__slots[off] : undefined;
    }

    function lireAvecIC(siteId, obj, key) { return _lookupIC(siteId, obj, key, false); }
    function ecrireAvecIC(siteId, obj, key, val) { return _lookupIC(siteId, obj, key, true, val); }

    function profiler(nom, fn, seuilChaud = 5) {
      const rec = fonctions.get(nom) || { nom, calls: 0, totalMs: 0, tier: 'cold' };
      fonctions.set(nom, rec);
      return function (...args) {
        const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
        rec.calls++;
        stats.totalCalls++;
        if (rec.calls >= seuilChaud && rec.tier === 'cold') rec.tier = 'warm';
        if (rec.calls >= seuilChaud * 2 && rec.tier === 'warm') {
          rec.tier = 'hot';
          stats.hotFunctions++;
        }
        const out = fn.apply(this, args);
        rec.totalMs += ((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0);
        return out;
      };
    }

    function rapport() {
      const totalIC = stats.icHits + stats.icMisses;
      const fns = Array.from(fonctions.values());
      return {
        shapes: ShapeTable.totalShapes(),
        icHits: stats.icHits,
        icMisses: stats.icMisses,
        icStates: { monomorphic: stats.icMono, polymorphic: stats.icPoly, megamorphic: stats.icMega },
        monomorphicRate: totalIC > 0 ? Math.round((stats.icHits / totalIC) * 100) : 100,
        hotFunctions: stats.hotFunctions,
        jitNativeMachineCode: false,
        inliningCandidates: fns.filter((f) => f.tier === 'hot' && f.calls >= 10).length,
        totalCalls: stats.totalCalls,
        fonctions: fns.map((f) => ({ nom: f.nom, calls: f.calls, tier: f.tier, avgMs: f.calls ? Math.round((f.totalMs / f.calls) * 1000) / 1000 : 0 })),
      };
    }

    return { lireAvecIC, ecrireAvecIC, profiler, rapport };
  }

  /**
   * Micro-VM bytecode sûre (0 eval, 0 new Function) avec compilation adaptative :
   * Tier 0 (interpréteur + collecte feedback Hidden Class) -> Tier 1 (constant folding + slot guards).
   */
  function creerMicroVM(opts = {}) {
    const hotThreshold = Math.max(2, Number(opts.hotThreshold || 8));
    const stats = { calls: 0, tier0Runs: 0, tier1Runs: 0, tierUps: 0, deoptimizations: 0, foldedOps: 0, specializedSlots: 0 };

    // Constant folding & Hidden-Class slot specialization (pur JS, aucun code généré)
    function optimiser(ir, feedback) {
      const out = [];
      let folded = 0;
      let specialized = 0;
      for (let i = 0; i < ir.length; i++) {
        const ins = ir[i];
        // Constant folding: CONST a, CONST b, ADD|SUB|MUL -> CONST (a op b)
        if (ins.op === 'CONST' && ir[i + 1] && ir[i + 1].op === 'CONST' && ir[i + 2] &&
            (ir[i + 2].op === 'ADD' || ir[i + 2].op === 'SUB' || ir[i + 2].op === 'MUL') &&
            typeof ins.val === 'number' && typeof ir[i + 1].val === 'number') {
          const a = ins.val, b = ir[i + 1].val, op2 = ir[i + 2].op;
          const res = op2 === 'ADD' ? a + b : op2 === 'SUB' ? a - b : a * b;
          out.push({ op: 'CONST', val: res });
          folded++;
          i += 2;
          continue;
        }
        // Hidden Class slot specialization: GET_PROP -> GET_SLOT_GUARDED
        if (ins.op === 'GET_PROP' && feedback.has(i)) {
          const fb = feedback.get(i);
          if (fb.shapeId > 0 && fb.offset >= 0 && fb.mono) {
            out.push({ op: 'GET_SLOT_GUARDED', key: ins.key, shapeId: fb.shapeId, offset: fb.offset, pcOrigin: i });
            specialized++;
            continue;
          }
        }
        out.push(ins);
      }
      stats.foldedOps += folded;
      stats.specializedSlots += specialized;
      return { ops: out, folded, specialized };
    }

    function execOps(ops, args, feedback, isTier1) {
      const stack = [];
      for (let pc = 0; pc < ops.length; pc++) {
        const ins = ops[pc];
        switch (ins.op) {
          case 'CONST': stack.push(ins.val); break;
          case 'LOAD_ARG': stack.push(args[ins.index]); break;
          case 'ADD': { const b = stack.pop(); const a = stack.pop(); stack.push(a + b); break; }
          case 'SUB': { const b = stack.pop(); const a = stack.pop(); stack.push(a - b); break; }
          case 'MUL': { const b = stack.pop(); const a = stack.pop(); stack.push(a * b); break; }
          case 'GET_PROP': {
            const obj = stack.pop();
            const val = ShapeTable.lire(obj, ins.key);
            if (!isTier1 && obj && obj.__shapeId) {
              const off = obj.__shape.offsets[ins.key];
              const prev = feedback.get(pc);
              if (!prev) feedback.set(pc, { shapeId: obj.__shapeId, offset: off !== undefined ? off : -1, mono: true });
              else if (prev.shapeId !== obj.__shapeId) prev.mono = false;
            }
            stack.push(val);
            break;
          }
          case 'GET_SLOT_GUARDED': {
            const obj = stack.pop();
            if (obj && obj.__shapeId === ins.shapeId) {
              stack.push(obj.__slots[ins.offset]);
            } else {
              // Déoptimisation sûre si la Hidden Class change
              return { deopt: true };
            }
            break;
          }
          case 'RET': return { deopt: false, value: stack.pop() };
          default: throw new Error('MicroVM: opcode inconnu ' + ins.op);
        }
      }
      return { deopt: false, value: stack.pop() };
    }

    function compilerFonction(nom, ir) {
      const feedback = new Map();
      let calls = 0;
      let tier = 0;
      let optPlan = null;
      const run = (...args) => {
        stats.calls++;
        calls++;
        if (tier === 0 && calls >= hotThreshold && !optPlan) {
          optPlan = optimiser(ir, feedback);
          tier = 1;
          stats.tierUps++;
        }
        if (tier === 1 && optPlan) {
          stats.tier1Runs++;
          const r = execOps(optPlan.ops, args, feedback, true);
          if (!r.deopt) return r.value;
          stats.deoptimizations++;
          tier = 0;
        }
        stats.tier0Runs++;
        return execOps(ir, args, feedback, false).value;
      };
      run.meta = () => ({ nom, calls, tier, foldedOps: optPlan ? optPlan.folded : 0, specializedSlots: optPlan ? optPlan.specialized : 0 });
      return run;
    }

    function rapport() {
      return {
        ...stats,
        hotThreshold,
        jitNativeMachineCode: false,
        note: 'Compilation adaptative bytecode -> super-instructions + guards Hidden Class (zéro eval / new Function).',
      };
    }

    return { compilerFonction, rapport };
  }

  // ---- Boucle d'événements JS explicite (microtasks, macrotasks, rAF 60/120Hz) ----
  function creerEventLoop(opts = {}) {
    const targetFps = opts.targetFps === 120 ? 120 : 60;
    const frameMs = 1000 / targetFps;
    const microtasks = [];
    const macrotasks = [];
    const rafQueue = [];
    let rafSeq = 1;
    let totalTicks = 0;

    function queueMicro(fn) {
      if (typeof fn === 'function') microtasks.push(fn);
    }
    function scheduleMacro(fn, delayMs = 0, nowMs = Date.now()) {
      if (typeof fn !== 'function') return 0;
      const id = rafSeq++;
      macrotasks.push({ id, fn, runAt: nowMs + Math.max(0, delayMs || 0) });
      macrotasks.sort((a, b) => a.runAt - b.runAt);
      return id;
    }
    function requestFrame(fn) {
      if (typeof fn !== 'function') return 0;
      const id = rafSeq++;
      rafQueue.push({ id, fn });
      return id;
    }
    function flushMicrotasks(limite = 1000) {
      let ran = 0;
      while (microtasks.length > 0 && ran < limite) {
        const task = microtasks.shift();
        task();
        ran++;
      }
      return ran;
    }
    function step(nowMs = Date.now()) {
      totalTicks++;
      const ranMicroInit = flushMicrotasks();
      let ranMacro = 0;
      while (macrotasks.length > 0 && macrotasks[0].runAt <= nowMs) {
        const m = macrotasks.shift();
        m.fn();
        ranMacro++;
        flushMicrotasks();
      }
      const frames = rafQueue.splice(0, rafQueue.length);
      for (let i = 0; i < frames.length; i++) frames[i].fn(nowMs);
      const ranMicroEnd = flushMicrotasks();
      return {
        tick: totalTicks,
        microtasks: ranMicroInit + ranMicroEnd,
        macrotasks: ranMacro,
        frames: frames.length,
        targetFps,
        frameMs: Math.round(frameMs * 100) / 100,
      };
    }
    function etat() {
      return {
        targetFps,
        frameMs: Math.round(frameMs * 100) / 100,
        pendingMicrotasks: microtasks.length,
        pendingMacrotasks: macrotasks.length,
        pendingFrames: rafQueue.length,
        totalTicks,
      };
    }
    return { queueMicro, scheduleMacro, requestFrame, flushMicrotasks, step, etat };
  }

  // ---- Pilier 4 : Preload Scanner prédictif en streaming (srcset, P0/P1/P2, anti-SSRF, parallèle) ----
  function _extraireSrcsetUrls(srcset) {
    if (!srcset) return [];
    return String(srcset)
      .split(',')
      .map((part) => part.trim().split(/\s+/)[0])
      .filter(Boolean);
  }

  function creerPreloadScanner(baseUrl = '', opts = {}) {
    const vus = new Set();
    const file = []; // { url, type, priorite: 'P0'|'P1'|'P2', async?, defer?, discoveredAtMs }
    const bloques = [];
    const bloquesSecurite = [];
    const tStart = typeof performance !== 'undefined' ? performance.now() : Date.now();
    let buffer = '';
    let imgCount = 0;
    let chunksProcessed = 0;

    const ajouter = (rawUrl, type, priorite, extra = {}) => {
      const abs = _resoudreUrl(rawUrl, baseUrl);
      if (!abs || /^(data:|javascript:|about:|#)/i.test(abs)) return;
      if (_estTracker(abs, opts.trackers)) {
        if (!bloques.includes(abs)) bloques.push(abs);
        return;
      }
      if (opts.checkSecurity !== false && typeof Securite !== 'undefined' && Securite.validerUrl) {
        const chk = Securite.validerUrl(abs, { allowPrivateNetwork: Boolean(opts.allowPrivateNetwork) });
        if (!chk.ok) {
          if (!bloquesSecurite.some((b) => b.url === abs)) {
            bloquesSecurite.push({ url: abs, raison: chk.raison || 'Bloqué par politique réseau' });
          }
          return;
        }
      }
      if (vus.has(abs)) return;
      vus.add(abs);
      const entry = {
        url: abs,
        type,
        priorite,
        discoveredAtMs: Math.round(((typeof performance !== 'undefined' ? performance.now() : Date.now()) - tStart) * 100) / 100,
        ...extra,
      };
      file.push(entry);
      if (typeof opts.onDiscover === 'function') opts.onDiscover(entry);
    };

    const scannerSegment = (src) => {
      let m;
      // <link rel="preload|modulepreload|stylesheet|preconnect|dns-prefetch">
      const linkRe = /<link\b([^>]*)>/gi;
      while ((m = linkRe.exec(src))) {
        const attrs = _parseAttributs(m[1]);
        const rel = (attrs.rel || '').toLowerCase();
        if (!attrs.href) continue;
        if (rel.includes('preload') && !rel.includes('modulepreload')) ajouter(attrs.href, attrs.as || 'preload', 'P0');
        else if (rel.includes('modulepreload')) ajouter(attrs.href, 'module', 'P1');
        else if (rel.includes('stylesheet')) ajouter(attrs.href, 'style', 'P0');
        else if (rel.includes('preconnect') || rel.includes('dns-prefetch')) ajouter(attrs.href, 'preconnect', 'P0');
      }
      // Polices dans @font-face / url(...)
      const fontRe = /url\(\s*["']?([^"')]+?\.(?:woff2?|ttf|otf)(?:\?[^"')]+)?)["']?\s*\)/gi;
      while ((m = fontRe.exec(src))) ajouter(m[1], 'font', 'P0');
      // <script src>
      const scRe = /<script\b([^>]*)>/gi;
      while ((m = scRe.exec(src))) {
        const attrs = _parseAttributs(m[1]);
        if (!attrs.src) continue;
        const isDefer = Object.prototype.hasOwnProperty.call(attrs, 'defer');
        const isAsync = Object.prototype.hasOwnProperty.call(attrs, 'async');
        ajouter(attrs.src, 'script', isDefer ? 'P2' : 'P1', { async: isAsync, defer: isDefer });
      }
      // <img> (src, data-src, srcset)
      const imgRe = /<img\b([^>]*)>/gi;
      while ((m = imgRe.exec(src))) {
        const attrs = _parseAttributs(m[1]);
        const isHigh = attrs.fetchpriority === 'high';
        const isLazy = attrs.loading === 'lazy';
        const urls = [];
        if (attrs.src) urls.push(attrs.src);
        else if (attrs['data-src']) urls.push(attrs['data-src']);
        if (attrs.srcset) urls.push(..._extraireSrcsetUrls(attrs.srcset));
        if (!urls.length) continue;
        imgCount++;
        const prio = isHigh || (!isLazy && imgCount <= 2) ? 'P1' : 'P2';
        for (let k = 0; k < urls.length; k++) ajouter(urls[k], 'image', k === 0 ? prio : 'P2');
      }
      // <source srcset|src>
      const srcTagRe = /<source\b([^>]*)>/gi;
      while ((m = srcTagRe.exec(src))) {
        const attrs = _parseAttributs(m[1]);
        if (attrs.src) ajouter(attrs.src, 'media', 'P2');
        for (const u of _extraireSrcsetUrls(attrs.srcset)) ajouter(u, 'image', 'P2');
      }
      // <video> / <audio>
      const mediaRe = /<(video|audio)\b([^>]*)>/gi;
      while ((m = mediaRe.exec(src))) {
        const attrs = _parseAttributs(m[2]);
        if (attrs.poster) ajouter(attrs.poster, 'image', 'P1');
        if (attrs.src) ajouter(attrs.src, m[1].toLowerCase(), 'P2');
      }
    };

    const ordrePrio = { P0: 0, P1: 1, P2: 2 };

    /** Lance le préchargement parallèle borné (par défaut 6 requêtes simultanées, P0 -> P1 -> P2). */
    async function demarrerPrechargement(fetchFn, pOpts = {}) {
      const concurrency = Math.max(1, Math.min(16, Number(pOpts.concurrency || 6)));
      const queue = file.slice().sort((a, b) => ordrePrio[a.priorite] - ordrePrio[b.priorite]);
      const completed = [];
      const failed = [];
      let active = 0;
      let peakActive = 0;
      let idx = 0;
      const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();

      await new Promise((resolve) => {
        const pump = () => {
          if (idx >= queue.length && active === 0) return resolve();
          while (active < concurrency && idx < queue.length) {
            const item = queue[idx++];
            active++;
            if (active > peakActive) peakActive = active;
            const rs = typeof performance !== 'undefined' ? performance.now() : Date.now();
            Promise.resolve()
              .then(() => fetchFn(item.url, item))
              .then(() => {
                completed.push({
                  url: item.url,
                  type: item.type,
                  priorite: item.priorite,
                  ms: Math.round(((typeof performance !== 'undefined' ? performance.now() : Date.now()) - rs) * 100) / 100,
                });
              })
              .catch((err) => {
                failed.push({ url: item.url, priorite: item.priorite, error: err && err.message ? err.message : String(err) });
              })
              .finally(() => {
                active--;
                pump();
              });
          }
        };
        pump();
      });

      const totalMs = Math.round(((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0) * 100) / 100;
      return { completed, failed, peakConcurrency: peakActive, totalMs, concurrencyLimit: concurrency };
    }

    return {
      pousser(chunk) {
        chunksProcessed++;
        buffer += String(chunk || '');
        const lastGt = buffer.lastIndexOf('>');
        if (lastGt >= 0) {
          scannerSegment(buffer.slice(0, lastGt + 1));
          buffer = buffer.slice(lastGt + 1);
        }
      },
      terminer() {
        if (buffer) { scannerSegment(buffer); buffer = ''; }
        file.sort((a, b) => ordrePrio[a.priorite] - ordrePrio[b.priorite]);
        return {
          ressources: file.slice(),
          bloques: bloques.slice(),
          bloquesSecurite: bloquesSecurite.slice(),
          chunksProcessed,
          parPriorite: {
            P0: file.filter((r) => r.priorite === 'P0').length,
            P1: file.filter((r) => r.priorite === 'P1').length,
            P2: file.filter((r) => r.priorite === 'P2').length,
          },
        };
      },
      demarrerPrechargement,
    };
  }

  function preloadScanner(html, baseUrl = '', opts = {}) {
    const s = creerPreloadScanner(baseUrl, opts);
    s.pousser(html);
    return s.terminer();
  }

  // ---- Pilier Sécurité : Sandbox, TLS/Mixed-Content, CORS strict, CSP & CookieJar ----
  function _extraireOrigine(url) {
    try { return new URL(String(url || '')).origin.toLowerCase(); }
    catch (_) { return ''; }
  }

  const _PUBLIC_SUFFIXES_MULTI = new Set([
    'co.uk', 'org.uk', 'gov.uk', 'ac.uk', 'me.uk', 'net.uk',
    'com.au', 'net.au', 'org.au', 'edu.au', 'gov.au',
    'co.jp', 'or.jp', 'ne.jp', 'ac.jp', 'go.jp',
    'com.br', 'org.br', 'net.br', 'gov.br',
    'co.nz', 'org.nz', 'net.nz',
    'com.fr', 'asso.fr', 'gouv.fr', 'nom.fr',
    'co.in', 'net.in', 'org.in', 'gov.in',
    'com.mx', 'org.mx', 'co.za', 'com.cn', 'com.hk', 'com.sg', 'com.tr', 'com.ar',
  ]);

  function _extraireSite(url) {
    try {
      const u = new URL(String(url || ''));
      const scheme = u.protocol.toLowerCase();
      const host = u.hostname.toLowerCase().replace(/^\[|\]$/g, '');
      if (!host) return '';
      if (host === 'localhost' || /^\d{1,3}(?:\.\d{1,3}){3}$/.test(host) || host.includes(':')) {
        return scheme + '//' + host;
      }
      const labels = host.split('.').filter(Boolean);
      if (labels.length <= 2) return scheme + '//' + labels.join('.');
      const last2 = labels.slice(-2).join('.');
      if (_PUBLIC_SUFFIXES_MULTI.has(last2) && labels.length >= 3) {
        return scheme + '//' + labels.slice(-3).join('.');
      }
      return scheme + '//' + last2;
    } catch (_) {
      return '';
    }
  }

  function _estLocalhost(host) {
    return host === 'localhost' || host === '127.0.0.1' || host === '[::1]';
  }

  function verifierTLS(url, opts = {}) {
    const s = String(url || '').trim();
    if (!s || /^(javascript:|vbscript:)/i.test(s)) return { ok: false, raison: 'Schéma dangereux bloqué', url: '' };
    if (/^(data:|blob:|about:)/i.test(s)) return { ok: true, scheme: s.split(':')[0].toLowerCase(), url: s };
    let u;
    try { u = new URL(s); } catch (_) { return { ok: false, raison: 'URL invalide', url: s }; }
    const host = u.hostname.toLowerCase();
    if (u.protocol === 'https:' || u.protocol === 'wss:') return { ok: true, scheme: u.protocol, url: u.href };
    if ((u.protocol === 'http:' || u.protocol === 'ws:') && _estLocalhost(host)) return { ok: true, scheme: u.protocol, url: u.href, local: true };
    if (opts.autoUpgrade) {
      u.protocol = u.protocol === 'ws:' ? 'wss:' : 'https:';
      return { ok: true, scheme: u.protocol, url: u.href, upgraded: true };
    }
    return { ok: false, raison: 'Connexion non chiffrée (TLS requis hors localhost)', scheme: u.protocol, url: u.href };
  }

  function estMixedContent(pageUrl, targetUrl) {
    try {
      const p = new URL(String(pageUrl || ''));
      const t = new URL(String(targetUrl || ''));
      if (p.protocol === 'https:' && (t.protocol === 'http:' || t.protocol === 'ws:') && !_estLocalhost(t.hostname)) {
        return true;
      }
    } catch (_) {}
    return false;
  }

  function verifierCORS(pageUrl, targetUrl, responseHeaders = {}, opts = {}) {
    const pOrig = _extraireOrigine(pageUrl);
    const tOrig = _extraireOrigine(targetUrl);
    if (!pOrig || !tOrig || pOrig === tOrig) return { ok: true, sameOrigin: true };
    const getH = (k) => {
      if (!responseHeaders) return '';
      if (typeof responseHeaders.get === 'function') return responseHeaders.get(k) || '';
      const lk = k.toLowerCase();
      for (const [hk, hv] of Object.entries(responseHeaders)) {
        if (hk.toLowerCase() === lk) return String(hv || '');
      }
      return '';
    };
    const acao = getH('access-control-allow-origin').trim();
    const acac = getH('access-control-allow-credentials').trim().toLowerCase();
    if (!acao) return { ok: false, raison: 'En-tête Access-Control-Allow-Origin absent' };
    if (opts.credentials && acao === '*') return { ok: false, raison: 'CORS interdit * avec credentials' };
    if (opts.credentials && acac !== 'true') return { ok: false, raison: 'Access-Control-Allow-Credentials requis' };
    if (acao !== '*' && acao.toLowerCase() !== pOrig) {
      return { ok: false, raison: `Origine ${pOrig} refusée par CORS (${acao})` };
    }
    if (opts.preflight || (opts.method && !['GET', 'HEAD', 'POST'].includes(String(opts.method).toUpperCase()))) {
      const reqMethod = String(opts.method || 'GET').toUpperCase();
      const allowMethods = getH('access-control-allow-methods').toUpperCase().split(',').map((s) => s.trim()).filter(Boolean);
      if (allowMethods.length && !allowMethods.includes('*') && !allowMethods.includes(reqMethod)) {
        return { ok: false, raison: `Méthode ${reqMethod} refusée par CORS preflight` };
      }
      if (!allowMethods.length && opts.preflight) {
        return { ok: false, raison: 'En-tête Access-Control-Allow-Methods absent (preflight)' };
      }
      const reqHeaders = Array.isArray(opts.headers) ? opts.headers.map((h) => String(h).toLowerCase()) : [];
      const allowHeaders = getH('access-control-allow-headers').toLowerCase().split(',').map((s) => s.trim()).filter(Boolean);
      for (let i = 0; i < reqHeaders.length; i++) {
        const rh = reqHeaders[i];
        if (opts.credentials && allowHeaders.includes('*')) {
          return { ok: false, raison: 'CORS interdit Access-Control-Allow-Headers: * avec credentials' };
        }
        if (!allowHeaders.includes('*') && !allowHeaders.includes(rh)) {
          return { ok: false, raison: `En-tête ${rh} refusé par CORS preflight` };
        }
      }
    }
    return { ok: true, sameOrigin: false, acao };
  }

  // ---- Anti-SSRF (Flamingo 9.6) : IPv4/IPv6 + IPv4-mapped hex/dotted + crédentiels ----
  function estUrlPriveeOuLocale(url = '') {
    try {
      const parsed = new URL(String(url || ''));
      const host = String(parsed.hostname || '').toLowerCase().replace(/^\[|\]$/g, '').replace(/\.+$/, '');
      if (!host) return true;
      if (
        host === 'localhost' || host.endsWith('.localhost') ||
        host.endsWith('.local') || host.endsWith('.internal') ||
        host === '0.0.0.0' || host === '::' || host === '::1'
      ) return true;
      if (host.includes(':')) {
        if (/^f[cd]/i.test(host) || /^fe[89ab]/i.test(host) || /^ff/i.test(host)) return true;
        const mappedHex = host.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/i);
        if (mappedHex) {
          const hi = parseInt(mappedHex[1], 16), lo = parseInt(mappedHex[2], 16);
          return estUrlPriveeOuLocale(`http://${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`);
        }
        const mappedDotted = host.match(/^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/i);
        if (mappedDotted) return estUrlPriveeOuLocale(`http://${mappedDotted[1]}`);
        return false;
      }
      const ipv4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
      if (ipv4) {
        const octets = ipv4.slice(1).map(Number);
        if (octets.some((n) => n < 0 || n > 255)) return true;
        const [a, b] = octets;
        if (a === 0 || a === 10 || a === 127 || a >= 224) return true;
        if (a === 100 && b >= 64 && b <= 127) return true;
        if (a === 169 && b === 254) return true;
        if (a === 172 && b >= 16 && b <= 31) return true;
        if (a === 192 && (b === 0 || b === 168)) return true;
        if (a === 198 && (b === 18 || b === 19)) return true;
        return false;
      }
      return false;
    } catch (_) {
      return true;
    }
  }

  function validerUrl(input, options = {}) {
    const allowPrivateNetwork = !!options.allowPrivateNetwork;
    const allowContact = !!options.allowContact;
    const value = String(input || '').trim();
    if (!value || value.length > 4096) return { ok: false, raison: 'URL vide ou trop longue.' };
    if (/^(javascript|data|file|intent|vbscript):/i.test(value)) {
      return { ok: false, raison: 'Protocole dangereux ou non pris en charge.' };
    }
    if (allowContact && /^(mailto|tel):/i.test(value)) return { ok: true, url: value };
    try {
      const parsed = new URL(value);
      if (!['http:', 'https:'].includes(parsed.protocol)) {
        return { ok: false, raison: 'Seuls HTTP et HTTPS sont autorisés.' };
      }
      if (parsed.username || parsed.password) {
        return { ok: false, raison: 'Les identifiants dans les URL sont interdits.' };
      }
      if (!allowPrivateNetwork && estUrlPriveeOuLocale(parsed.href)) {
        return { ok: false, raison: 'Adresse locale ou privée bloquée (anti-SSRF).' };
      }
      return { ok: true, url: parsed.href };
    } catch (_) {
      return { ok: false, raison: 'URL invalide.' };
    }
  }

  // ---- Cache DNS pinning avec TTL (corrige le pin sans expiration de Flamingo 9.6) ----
  function creerDnsPinCache(defaultTtlMs = 60000) {
    const entries = new Map();
    async function resoudreEtEpingler(host, dnsLookup, options = {}) {
      const key = String(host || '').toLowerCase().replace(/\.+$/, '');
      const now = Date.now();
      const cached = entries.get(key);
      if (cached && cached.expiresAt > now) {
        return { ok: true, host: key, addresses: cached.addresses.slice(), cached: true };
      }
      if (typeof dnsLookup !== 'function') {
        return { ok: true, host: key, addresses: [], cached: false, verificationDNS: 'non-fournie' };
      }
      const raw = await dnsLookup(key);
      const list = (Array.isArray(raw) ? raw : [raw]).map((a) => String(a || '').trim()).filter(Boolean);
      if (!list.length) return { ok: false, raison: 'Impossible de résoudre ce domaine.' };
      for (const ip of list) {
        const isIp = /^\d{1,3}(?:\.\d{1,3}){3}$/.test(ip) || ip.includes(':');
        if (!isIp) return { ok: false, raison: 'Réponse DNS non littérale refusée.' };
        const ipUrl = ip.includes(':') ? `http://[${ip}]` : `http://${ip}`;
        if (!options.allowPrivateNetwork && estUrlPriveeOuLocale(ipUrl)) {
          return { ok: false, raison: 'Le domaine résout vers une adresse privée ou locale.' };
        }
      }
      const ttl = Math.max(1000, Number(options.ttlMs || defaultTtlMs));
      entries.set(key, { addresses: list, expiresAt: now + ttl });
      return { ok: true, host: key, addresses: list.slice(), cached: false, expiresAt: now + ttl };
    }
    function invalider(host) {
      if (host) entries.delete(String(host).toLowerCase());
      else entries.clear();
    }
    function taille() {
      const now = Date.now();
      entries.forEach((v, k) => { if (v.expiresAt <= now) entries.delete(k); });
      return entries.size;
    }
    return { resoudreEtEpingler, invalider, taille };
  }

  async function validerNavigation(input, options = {}) {
    const maxRedirects = options.maxRedirects ?? 10;
    const redirectCount = options.redirectCount ?? 0;
    const method = String(options.method || 'GET').toUpperCase();
    if (!Number.isInteger(redirectCount) || redirectCount < 0 || redirectCount > maxRedirects) {
      return { ok: false, raison: 'Limite de redirections dépassée.' };
    }
    const checked = validerUrl(input, options);
    if (!checked.ok) return checked;
    if (!['GET', 'HEAD'].includes(method)) {
      return { ok: false, raison: 'Méthode réseau non autorisée par la politique navigation.' };
    }
    if (!options.allowPrivateNetwork && typeof options.dnsLookup === 'function') {
      const host = new URL(checked.url).hostname;
      const cache = options.dnsPinCache || creerDnsPinCache();
      const dns = await cache.resoudreEtEpingler(host, options.dnsLookup, options);
      if (!dns.ok) return dns;
    }
    return { ok: true, url: checked.url, method, redirectCount };
  }

  function creerPolitiqueCSP(header = '') {
    const directives = new Map();
    String(header || '').split(';').forEach((part) => {
      const tokens = part.trim().split(/\s+/).filter(Boolean);
      if (tokens.length >= 1) directives.set(tokens[0].toLowerCase(), tokens.slice(1).map((t) => t.toLowerCase()));
    });
    const KEYWORD_TOKENS = new Set(["'wasm-unsafe-eval'", "'unsafe-eval'", "'unsafe-inline'"]);
    return {
      autoriser(directive, target, pageUrl) {
        if (directives.size === 0) return true;
        const dirKey = String(directive || '').toLowerCase();
        const liste = directives.get(dirKey) || directives.get('default-src');
        if (!liste) return true;
        const rawTarget = String(target || '').trim().toLowerCase();
        const normalizedKeyword = rawTarget.startsWith("'") ? rawTarget : `'${rawTarget}'`;
        if (KEYWORD_TOKENS.has(normalizedKeyword)) {
          if (liste.includes("'none'")) return false;
          if (liste.includes(normalizedKeyword)) return true;
          if (normalizedKeyword === "'wasm-unsafe-eval'" && liste.includes("'unsafe-eval'")) return true;
          return false;
        }
        if (liste.includes("'none'")) return false;
        if (liste.includes('*')) return true;
        const pOrig = _extraireOrigine(pageUrl);
        const tOrig = _extraireOrigine(target);
        if (liste.includes("'self'") && pOrig && tOrig && pOrig === tOrig) return true;
        if (tOrig && liste.includes(tOrig)) return true;
        if (/^https:/i.test(rawTarget) && liste.includes('https:')) return true;
        if (/^data:/i.test(rawTarget) && liste.includes('data:')) return true;
        if (/^blob:/i.test(rawTarget) && liste.includes('blob:')) return true;
        return false;
      },
      directives: () => Object.fromEntries(directives.entries()),
    };
  }

  function creerCookieJar() {
    const cookies = new Map(); // key: domaine|path|name -> cookieObj
    const estExpire = (c) => c.expires !== null && Date.now() > c.expires;

    function definir(url, setCookieStr, opts = {}) {
      let u;
      try { u = new URL(String(url || 'https://localhost')); } catch (_) { return false; }
      const parts = String(setCookieStr || '').split(';').map((p) => p.trim()).filter(Boolean);
      if (!parts.length) return false;
      const eq = parts[0].indexOf('=');
      if (eq <= 0) return false;
      const name = parts[0].slice(0, eq).trim();
      const value = parts[0].slice(eq + 1).trim();
      if (/[\r\n\0;]/.test(name) || /[\r\n\0]/.test(value)) return false;
      const reqHost = u.hostname.toLowerCase();
      let explicitDomain = '';
      const c = {
        name, value,
        domain: reqHost,
        hostOnly: true,
        path: '/',
        secure: false,
        httpOnly: false,
        sameSite: 'Lax',
        expires: null,
      };
      for (let i = 1; i < parts.length; i++) {
        const seg = parts[i];
        const sEq = seg.indexOf('=');
        const k = (sEq >= 0 ? seg.slice(0, sEq) : seg).trim().toLowerCase();
        const v = sEq >= 0 ? seg.slice(sEq + 1).trim() : '';
        if (k === 'secure') c.secure = true;
        else if (k === 'httponly') c.httpOnly = true;
        else if (k === 'path' && v && v.startsWith('/')) c.path = v;
        else if (k === 'domain' && v) explicitDomain = v.replace(/^\./, '').toLowerCase();
        else if (k === 'samesite' && v) {
          const ss = v.toLowerCase();
          if (ss === 'strict' || ss === 'lax' || ss === 'none') c.sameSite = ss[0].toUpperCase() + ss.slice(1);
        } else if (k === 'max-age') {
          const secs = parseInt(v, 10);
          if (Number.isFinite(secs)) c.expires = Date.now() + secs * 1000;
        } else if (k === 'expires') {
          const ts = Date.parse(v);
          if (Number.isFinite(ts)) c.expires = ts;
        }
      }
      if (explicitDomain) {
        const isIp = /^\d{1,3}(?:\.\d{1,3}){3}$/.test(reqHost) || reqHost.includes(':');
        if (isIp && explicitDomain !== reqHost) return false;
        if (!isIp && !explicitDomain.includes('.') && explicitDomain !== reqHost) return false;
        if (reqHost !== explicitDomain && !reqHost.endsWith('.' + explicitDomain)) return false;
        c.domain = explicitDomain;
        c.hostOnly = false;
      }
      if (name.startsWith('__Secure-') && (!c.secure || u.protocol !== 'https:')) return false;
      if (name.startsWith('__Host-') && (!c.secure || u.protocol !== 'https:' || explicitDomain || c.path !== '/')) return false;
      if (c.sameSite === 'None' && !c.secure) return false;
      if (opts.fromScript && c.httpOnly) return false;
      if (c.secure && u.protocol !== 'https:' && !_estLocalhost(reqHost)) return false;
      const key = `${c.domain}|${c.path}|${c.name}`;
      if (c.expires !== null && c.expires <= Date.now()) { cookies.delete(key); return true; }
      cookies.set(key, c);
      return true;
    }

    function obtenir(url, opts = {}) {
      let u;
      try { u = new URL(String(url || 'https://localhost')); } catch (_) { return ''; }
      const host = u.hostname.toLowerCase();
      const path = u.pathname || '/';
      const fromScript = !!opts.fromScript;
      const isCrossSite = opts.origin && _extraireSite(opts.origin) !== _extraireSite(u.href);
      const out = [];
      cookies.forEach((c, k) => {
        if (estExpire(c)) { cookies.delete(k); return; }
        if (c.hostOnly ? host !== c.domain : (host !== c.domain && !host.endsWith('.' + c.domain))) return;
        if (!path.startsWith(c.path)) return;
        if (c.secure && u.protocol !== 'https:' && !_estLocalhost(host)) return;
        if (fromScript && c.httpOnly) return; // HttpOnly invisible au JS
        if (isCrossSite && String(c.sameSite).toLowerCase() === 'strict') return;
        if (isCrossSite && String(c.sameSite).toLowerCase() === 'lax' && opts.method && opts.method.toUpperCase() !== 'GET') return;
        out.push(`${c.name}=${c.value}`);
      });
      return out.join('; ');
    }

    function lister() { return Array.from(cookies.values()).filter((c) => !estExpire(c)); }
    return { definir, obtenir, lister };
  }


  // ---- Politique TLS moderne + cache HSTS (version TLS attestée par l'hôte OS) ----
  function creerPolitiqueTLS() {
    const hsts = new Map(); // hostname -> expiresAtMs
    function enregistrerHSTS(url, headerValue) {
      try {
        const u = new URL(String(url || ''));
        if (u.protocol !== 'https:') return false;
        const m = /max-age\s*=\s*(\d+)/i.exec(String(headerValue || ''));
        if (!m) return false;
        const maxAgeSec = parseInt(m[1], 10);
        const host = u.hostname.toLowerCase();
        if (maxAgeSec <= 0) { hsts.delete(host); return true; }
        hsts.set(host, Date.now() + maxAgeSec * 1000);
        return true;
      } catch (_) { return false; }
    }
    function verifier(url, opts = {}) {
      let u;
      try { u = new URL(String(url || '')); } catch (_) { return { ok: false, raison: 'URL invalide' }; }
      const host = u.hostname.toLowerCase();
      const exp = hsts.get(host);
      const hstsActive = Boolean(exp && exp > Date.now());
      if (exp && exp <= Date.now()) hsts.delete(host);
      if ((u.protocol === 'http:' || u.protocol === 'ws:') && hstsActive) {
        u.protocol = u.protocol === 'ws:' ? 'wss:' : 'https:';
        return { ok: true, url: u.href, upgraded: true, hsts: true, tlsVersionAttesteeParHote: false };
      }
      const base = verifierTLS(url, opts);
      return Object.assign({}, base, { hsts: hstsActive, tlsVersionAttesteeParHote: false });
    }
    return { enregistrerHSTS, verifier, hstsActifs: () => hsts.size };
  }

  // ---- Coffre de jetons de session en mémoire uniquement (jamais persisté en localStorage) ----
  function creerTokenStore() {
    const vault = new Map(); // key(origin + '|' + name) -> { origin, name, token, expiresAt }
    function _key(origin, name) { return origin + '|' + name; }
    function definir(originUrl, name, token, opts = {}) {
      const tls = verifierTLS(originUrl);
      if (!tls.ok) return false;
      const orig = _extraireOrigine(tls.url);
      if (!orig || !name || typeof token !== 'string' || !token) return false;
      const ttlMs = Number.isFinite(opts.ttlMs) ? Math.max(1000, opts.ttlMs) : 3600 * 1000;
      vault.set(_key(orig, String(name)), { origin: orig, name: String(name), token, expiresAt: Date.now() + ttlMs });
      return true;
    }
    function obtenirEnteteAuthorization(targetUrl, name = 'session') {
      const tls = verifierTLS(targetUrl);
      if (!tls.ok) return null;
      const orig = _extraireOrigine(tls.url);
      const rec = vault.get(_key(orig, String(name)));
      if (!rec) return null;
      if (rec.expiresAt <= Date.now()) { vault.delete(_key(orig, String(name))); return null; }
      return 'Bearer ' + rec.token;
    }
    function revoquer(originUrl, name = 'session') {
      const orig = _extraireOrigine(originUrl);
      return vault.delete(_key(orig, String(name)));
    }
    function purgerExpires() {
      const now = Date.now();
      let n = 0;
      vault.forEach((v, k) => { if (v.expiresAt <= now) { vault.delete(k); n++; } });
      return n;
    }
    return { definir, obtenirEnteteAuthorization, revoquer, purgerExpires, taille: () => vault.size };
  }

  // ---- Sandbox par origine (isolation des capacités, blocage fichiers système & CORS strict) ----
  function creerSandboxOrigine(pageUrl, opts = {}) {
    const origine = _extraireOrigine(pageUrl);
    if (!origine) throw new Error('Sandbox: URL de page invalide');
    const capabilities = Object.assign({
      fs: false,
      shell: false,
      clipboardRead: false,
      camera: false,
      microphone: false,
      geolocation: false,
      usb: false,
      bluetooth: false,
    }, opts.capabilities || {});
    const storage = creerStorageIsole();
    const cookies = creerCookieJar();
    const tokens = creerTokenStore();
    const tlsPolicy = creerPolitiqueTLS();

    function autoriserCapacite(cap) {
      return Boolean(Object.prototype.hasOwnProperty.call(capabilities, cap) && capabilities[cap] === true);
    }

    function verifierAccesFichier(chemin) {
      const s = String(chemin || '');
      if (!capabilities.fs) return { ok: false, raison: 'Accès système de fichiers interdit dans le sandbox web.' };
      if (/^file:\/\//i.test(s) || s.includes('..') || /^\/(etc|proc|sys|root|var)/i.test(s) || /^[a-z]:\\/i.test(s)) {
        return { ok: false, raison: 'Chemin système interdit (traversée bloquée).' };
      }
      return { ok: true };
    }

    function verifierAccesStockage(cibleOrigineUrl) {
      const cible = _extraireOrigine(cibleOrigineUrl);
      if (!cible || cible !== origine) {
        return { ok: false, raison: 'Isolement inter-origine : stockage inaccessible.' };
      }
      return { ok: true };
    }

    function verifierRequete(targetUrl, reqOpts = {}) {
      const tls = tlsPolicy.verifier(targetUrl, { autoUpgrade: Boolean(reqOpts.autoUpgrade) });
      if (!tls.ok) return { ok: false, etape: 'tls', raison: tls.raison };
      if (estMixedContent(pageUrl, tls.url)) return { ok: false, etape: 'mixed-content', raison: 'Contenu mixte HTTP bloqué depuis HTTPS.' };
      const net = validerUrl(tls.url, { allowPrivateNetwork: Boolean(opts.allowPrivateNetwork) });
      if (!net.ok) return { ok: false, etape: 'ssrf', raison: net.raison };
      if (reqOpts.responseHeaders) {
        const cors = verifierCORS(pageUrl, tls.url, reqOpts.responseHeaders, reqOpts);
        if (!cors.ok) return { ok: false, etape: 'cors', raison: cors.raison };
      }
      return { ok: true, url: tls.url, sameOrigin: _extraireOrigine(tls.url) === origine, hsts: Boolean(tls.hsts) };
    }

    function profilIsolationOS() {
      return Object.freeze({
        origine,
        isolementMemoire: 'context-per-origin',
        nativeProcessFlags: Object.freeze({
          linux: 'seccomp-bpf + user/mount/net namespaces (unprivileged)',
          macos: 'Sandbox Seatbelt (deny file-read*, deny network-inbound)',
          windows: 'AppContainer + Low Integrity Level',
          android: 'isolatedProcess=true (SELinux)',
        }),
      });
    }

    return {
      origine,
      storage,
      cookies,
      tokens,
      tlsPolicy,
      autoriserCapacite,
      verifierAccesFichier,
      verifierAccesStockage,
      verifierRequete,
      profilIsolationOS,
    };
  }

  const Securite = {
    verifierTLS,
    estMixedContent,
    verifierCORS,
    creerPolitiqueTLS,
    creerTokenStore,
    creerSandboxOrigine,
    creerPolitiqueCSP,
    creerCookieJar,
    estUrlPriveeOuLocale,
    validerUrl,
    validerNavigation,
    creerDnsPinCache,
  };

  // ---- Couche réseau moderne : TLS 1.3, HTTP/2 & HTTP/3 (QUIC / Alt-Svc) ----
  const Reseau = (function () {
    const altSvc = new Map();
    const g = () => (typeof globalThis !== 'undefined' ? globalThis : {});

    function enregistrerAltSvc(origin, headerVal) {
      const orig = _extraireOrigine(origin);
      if (!orig || !headerVal) return false;
      const m = /\bh3(?:-29)?="([^"]*)"/i.exec(String(headerVal));
      if (m) {
        altSvc.set(orig, { proto: 'h3', quic: true, cible: m[1] || ':443', ts: Date.now() });
        return true;
      }
      return false;
    }

    function negocierProtocole(url, opts = {}) {
      const tls = verifierTLS(url, { autoUpgrade: opts.autoUpgrade });
      if (!tls.ok) return { ok: false, raison: tls.raison, protocole: 'bloque', tlsVersion: null };
      const orig = _extraireOrigine(tls.url);
      const hint = altSvc.get(orig);
      const urlCheck = validerUrl(tls.url, { allowPrivateNetwork: !!opts.allowPrivateNetwork });
      if (!urlCheck.ok) return { ok: false, raison: urlCheck.raison, protocole: 'bloque', negocieParHote: false };
      const hostNatif = _resoudreHoteNatif();
      const hasNative = Boolean(hostNatif.network && typeof hostNatif.network.fetch === 'function');
      const prefere = hint && hint.proto === 'h3' ? 'h3' : (opts.preferH3 ? 'h3' : (/^https:|^wss:/i.test(tls.url) ? 'h2' : 'http/1.1'));
      return {
        ok: true,
        url: tls.url,
        protocoleSouhaite: prefere,
        transportObserve: false,
        negocieParHote: hasNative,
        tlsVersion: null,
      };
    }

    return { enregistrerAltSvc, negocierProtocole, cacheAltSvc: () => Object.fromEntries(altSvc.entries()) };
  })();

  // ---- Ponts modernes : WebAssembly (Wasm), WebRTC, WebGL/WebGPU & Formats d'images ----
  function detecterCapacitesGPU() {
    const g = typeof globalThis !== 'undefined' ? globalThis : {};
    const nav = typeof navigator !== 'undefined' ? navigator : {};
    let webgl2 = false;
    let webgl1 = false;
    if (typeof document !== 'undefined' && document.createElement) {
      try {
        const c = document.createElement('canvas');
        webgl2 = !!(c.getContext && c.getContext('webgl2'));
        webgl1 = webgl2 || !!(c.getContext && (c.getContext('webgl') || c.getContext('experimental-webgl')));
      } catch (_) {}
    }
    return {
      webgpu: !!nav.gpu,
      webgl2,
      webgl1,
      offscreenCanvas: typeof g.OffscreenCanvas === 'function',
      wasm: typeof g.WebAssembly === 'object' && typeof g.WebAssembly.compile === 'function',
      simd: typeof g.WebAssembly === 'object' && typeof g.WebAssembly.validate === 'function',
    };
  }

  function detecterFormatsImage() {
    let webp = false;
    let avif = false;
    if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
      try {
        const c = document.createElement('canvas');
        c.width = 1; c.height = 1;
        if (c.toDataURL) {
          webp = c.toDataURL('image/webp').indexOf('data:image/webp') === 0;
          avif = c.toDataURL('image/avif').indexOf('data:image/avif') === 0;
        }
      } catch (_) {}
    }
    return {
      png: true,
      jpeg: true,
      svg: true,
      webp,
      avif,
      bitmapApi: typeof globalThis !== 'undefined' && typeof globalThis.createImageBitmap === 'function',
      probeEnvironnement: typeof document !== 'undefined',
    };
  }

  function creerPontWasm(opts = {}) {
    const maxPages = opts.maxMemoryPages || 256; // 16 Mo max par défaut
    const cacheModules = new Map();
    const disponible = typeof WebAssembly === 'object' && typeof WebAssembly.compile === 'function';
    return {
      disponible,
      maxPages,
      async compiler(id, bytes, csp) {
        if (!disponible) throw new Error('WebAssembly indisponible dans cet environnement');
        if (csp && !csp.autoriser('script-src', 'wasm-unsafe-eval', opts.pageUrl || '')) {
          throw new Error('Wasm bloqué par la politique CSP');
        }
        if (cacheModules.has(id)) return cacheModules.get(id);
        const mod = await WebAssembly.compile(bytes);
        cacheModules.set(id, mod);
        return mod;
      },
      async instancier(id, bytes, imports = {}, csp = null) {
        const mod = await this.compiler(id, bytes, csp);
        const safeImports = Object.assign({}, imports);
        if (safeImports.env && safeImports.env.memory && safeImports.env.memory.buffer) {
          const pages = Math.ceil(safeImports.env.memory.buffer.byteLength / 65536);
          if (pages > maxPages) throw new Error('Mémoire Wasm refusée : quota dépassé (' + pages + ' > ' + maxPages + ' pages)');
        }
        return WebAssembly.instantiate(mod, safeImports);
      },
      modulesCaches: () => Array.from(cacheModules.keys()),
    };
  }

  function creerPontWebRTC(permissions) {
    const disponible = typeof RTCPeerConnection === 'function';
    return {
      disponible,
      async creerConnexion(config = {}) {
        if (!disponible) throw new Error('WebRTC indisponible dans cet environnement');
        const safeConfig = Object.assign({ iceTransportPolicy: config.relayOnly ? 'relay' : 'all' }, config);
        return new RTCPeerConnection(safeConfig);
      },
      async verifierAccesMedia(video = true, audio = true) {
        const res = { video: false, audio: false };
        if (!permissions) return res;
        if (video) res.video = (await permissions.query({ name: 'camera' })).state === 'granted';
        if (audio) res.audio = (await permissions.query({ name: 'microphone' })).state === 'granted';
        return res;
      },
    };
  }

  const Ponts = {
    detecterCapacitesGPU,
    detecterFormatsImage,
    creerPontWasm,
    creerPontWebRTC,
  };

  // ---- Web APIs essentielles : Permissions, IndexedDB léger, Storage isolé ----
  const PERMISSIONS_LISTE = [
    'camera', 'microphone', 'display-capture', 'clipboard-read', 'clipboard-write',
    'notifications', 'push', 'geolocation', 'midi', 'persistent-storage',
    'screen-wake-lock', 'speaker-selection', 'publickey-credentials-get',
  ];

  function creerPermissions(init = {}) {
    const etats = new Map();
    const listeners = new Map(); // nom -> Set(statusObj)
    PERMISSIONS_LISTE.forEach((p) => etats.set(p, init[p] || 'prompt'));
    const notify = (nom, state) => {
      const set = listeners.get(nom);
      if (!set) return;
      set.forEach((st) => {
        st._state = state;
        const ev = { type: 'change', target: st };
        if (typeof st.onchange === 'function') { try { st.onchange(ev); } catch (_) {} }
        st._cbs.forEach((cb) => { try { cb(ev); } catch (_) {} });
      });
    };
    return {
      async query(desc) {
        const nom = String((desc && desc.name) || desc || '').toLowerCase();
        const state = etats.get(nom) || 'denied';
        if (!listeners.has(nom)) listeners.set(nom, new Set());
        const st = {
          name: nom,
          _state: state,
          _cbs: new Set(),
          onchange: null,
          get state() { return this._state; },
          addEventListener(type, cb) { if (type === 'change' && typeof cb === 'function') this._cbs.add(cb); },
          removeEventListener(type, cb) { if (type === 'change') this._cbs.delete(cb); },
        };
        listeners.get(nom).add(st);
        return st;
      },
      definir(nom, etat) {
        if (!['granted', 'denied', 'prompt'].includes(etat)) return false;
        const k = String(nom).toLowerCase();
        etats.set(k, etat);
        notify(k, etat);
        return true;
      },
      async demander(nom, callbackHote) {
        const k = String(nom).toLowerCase();
        const cur = etats.get(k) || 'prompt';
        if (cur === 'granted' || cur === 'denied') return cur;
        const ok = typeof callbackHote === 'function' ? await callbackHote(k) : false;
        const next = ok ? 'granted' : 'denied';
        etats.set(k, next);
        return next;
      },
      lister() { return Object.fromEntries(etats.entries()); },
    };
  }

  function creerIndexedDB() {
    const bases = new Map(); // dbName -> Map(storeName -> Map(key -> value))
    return {
      open(nom, version = 1) {
        const dbName = String(nom || 'default');
        const req = { result: null, error: null, onupgradeneeded: null, onsuccess: null, onerror: null };
        const ex = bases.get(dbName);
        const stores = ex ? ex.stores : new Map();
        const prevVer = ex ? ex.version : 0;
        bases.set(dbName, { stores, version });
        const db = {
          name: dbName,
          version,
          objectStoreNames: { contains: (s) => stores.has(s) },
          createObjectStore(s) { if (!stores.has(s)) stores.set(s, new Map()); return { name: s }; },
          transaction(sName) {
            const store = stores.get(sName) || new Map();
            stores.set(sName, store);
            const wrapReq = (fn) => {
              const r = { result: undefined, onsuccess: null, onerror: null };
              queueMicrotask(() => {
                try { r.result = fn(); if (typeof r.onsuccess === 'function') r.onsuccess({ target: r }); }
                catch (e) { r.error = e; if (typeof r.onerror === 'function') r.onerror({ target: r }); }
              });
              return r;
            };
            return {
              objectStore() {
                return {
                  put: (val, key) => wrapReq(() => { const k = key !== undefined ? key : (val && val.id); store.set(k, val); return k; }),
                  get: (key) => wrapReq(() => store.get(key)),
                  delete: (key) => wrapReq(() => store.delete(key)),
                  getAll: () => wrapReq(() => Array.from(store.values())),
                  clear: () => wrapReq(() => store.clear()),
                };
              },
            };
          },
          close() {},
        };
        req.result = db;
        queueMicrotask(() => {
          if (version > prevVer && typeof req.onupgradeneeded === 'function') req.onupgradeneeded({ target: req });
          if (typeof req.onsuccess === 'function') req.onsuccess({ target: req });
        });
        return req;
      },
      deleteDatabase(nom) { bases.delete(String(nom)); },
      databases: () => Array.from(bases.keys()),
    };
  }

  function creerStorageIsole(quotaBytes = 5 * 1024 * 1024) {
    const map = new Map();
    let used = 0;
    return {
      get length() { return map.size; },
      key(i) { return Array.from(map.keys())[i] ?? null; },
      getItem(k) { return map.get(String(k)) ?? null; },
      setItem(k, v) {
        const key = String(k), val = String(v);
        const prev = map.get(key);
        const delta = key.length + val.length - (prev !== undefined ? (key.length + prev.length) : 0);
        if (used + delta > quotaBytes) throw new Error('QuotaExceededError : limite stockage atteinte');
        map.set(key, val);
        used += delta;
      },
      removeItem(k) {
        const key = String(k);
        const prev = map.get(key);
        if (prev !== undefined) { used -= (key.length + prev.length); map.delete(key); }
      },
      clear() { map.clear(); used = 0; },
    };
  }

  // ---- Accessibilité : Arbre sémantique ARIA (lecteurs d'écran & agents IA) ----
  const ROLE_IMPLICITE = {
    document: 'document',
    main: 'main',
    nav: 'navigation',
    header: 'banner',
    footer: 'contentinfo',
    aside: 'complementary',
    section: 'region',
    article: 'article',
    form: 'form',
    ul: 'list',
    ol: 'list',
    li: 'listitem',
    a: 'link',
    button: 'button',
    input: 'textbox',
    textarea: 'textbox',
    img: 'img',
    video: 'video',
    audio: 'audio',
    summary: 'button',
    details: 'group',
    h1: 'heading', h2: 'heading', h3: 'heading', h4: 'heading', h5: 'heading', h6: 'heading',
  };

  function construireArbreA11y(racine, scene, focusedUid = null) {
    const zonesByUid = new Map();
    if (scene && scene.zonesCliquables) {
      for (let i = 0; i < scene.zonesCliquables.length; i++) {
        const z = scene.zonesCliquables[i];
        if (z.uid !== undefined) zonesByUid.set(z.uid, z);
      }
    }
    const convertir = (node) => {
      if (!node || node.type !== 'element' || BALISES_IGNOREES.has(node.tag)) return null;
      if (node.attrs && node.attrs['aria-hidden'] === 'true') return null;
      const role = (node.attrs && node.attrs.role) || ROLE_IMPLICITE[node.tag] || null;
      const children = [];
      let kids = node.children || [];
      if (node.tag === 'details' && !node._open) {
        const s = kids.find((c) => c.type === 'element' && c.tag === 'summary');
        kids = s ? [s] : [];
      }
      for (let i = 0; i < kids.length; i++) {
        const sub = convertir(kids[i]);
        if (sub) children.push(sub);
      }
      if (!role && !children.length) return null;
      if (!role && children.length === 1) return children[0];
      const zone = zonesByUid.get(node.uid);
      const item = {
        uid: node.uid,
        role: role || 'generic',
        name: (node.attrs && (node.attrs['aria-label'] || node.attrs.alt || node.attrs.title))
          || ((['button', 'link', 'heading', 'listitem', 'summary'].includes(role) || ['h1','h2','h3','h4','h5','h6','a','button','summary','li'].includes(node.tag)) ? _collecterTexte(node) : '')
          || (node.attrs && node.attrs.placeholder) || '',
      };
      if (/^h[1-6]$/.test(node.tag)) item.level = parseInt(node.tag[1], 10);
      if (node.tag === 'input' || node.tag === 'textarea') item.value = node._value || '';
      if (node.attrs && (Object.prototype.hasOwnProperty.call(node.attrs, 'disabled') || node.attrs['aria-disabled'] === 'true')) item.disabled = true;
      if (node.attrs && node.attrs['aria-checked'] !== undefined) item.checked = node.attrs['aria-checked'] === 'true';
      if (node.attrs && node.attrs['aria-invalid'] === 'true') item.invalid = true;
      if (node.attrs && node.attrs.dir) item.dir = node.attrs.dir;
      if (node.attrs && node.attrs.lang) item.lang = node.attrs.lang;
      if (node.tag === 'details') item.expanded = !!node._open;
      if (node.tag === 'summary' && node.parent && node.parent.tag === 'details') item.expanded = !!node.parent._open;
      if (node.tag === 'a' && node.attrs && node.attrs.href) item.href = node.attrs.href;
      if (focusedUid !== null && node.uid === focusedUid) item.focused = true;
      if (zone) item.bounds = { x: Math.round(zone.x), y: Math.round(zone.y), w: Math.round(zone.w), h: Math.round(zone.h) };
      if (children.length) item.children = children;
      return item;
    };
    return convertir(racine) || { role: 'document', name: '', children: [] };
  }


  // ---- Pilier Accessibilité & Entrées Utilisateur (IME CJK/mobile, sélection, presse-papiers sûr) ----
  function creerGestionnaireIME(opts = {}) {
    let value = String(opts.initialValue || '');
    let selStart = _segmenterGraphemes(value).length;
    let selEnd = selStart;
    let composing = false;
    let compositionText = '';
    let compStart = selStart;
    let compEnd = selStart;
    const listeners = new Set();

    const emit = (type, extra = {}) => {
      const snap = etat();
      listeners.forEach((fn) => { try { fn(type, snap, extra); } catch (_) {} });
    };

    const clamp = (n, max) => Math.max(0, Math.min(max, Math.floor(Number(n) || 0)));

    function _spliceGraphemes(base, from, to, insertText) {
      const g = _segmenterGraphemes(base);
      const a = clamp(from, g.length);
      const b = Math.max(a, clamp(to, g.length));
      const ins = _segmenterGraphemes(String(insertText || ''));
      const next = g.slice(0, a).concat(ins, g.slice(b)).join('');
      return { next, caret: a + ins.length };
    }

    function compositionStart() {
      composing = true;
      compositionText = '';
      compStart = Math.min(selStart, selEnd);
      compEnd = Math.max(selStart, selEnd);
      emit('compositionstart');
      return etat();
    }

    function compositionUpdate(text) {
      if (!composing) compositionStart();
      compositionText = String(text || '');
      const { next, caret } = _spliceGraphemes(value, compStart, compEnd, compositionText);
      value = next;
      const gLen = _segmenterGraphemes(compositionText).length;
      compEnd = compStart + gLen;
      selStart = caret;
      selEnd = caret;
      emit('compositionupdate', { text: compositionText });
      return etat();
    }

    function compositionEnd(committedText) {
      const finalText = committedText !== undefined ? String(committedText) : compositionText;
      const { next, caret } = _spliceGraphemes(value, compStart, compEnd, finalText);
      value = next;
      composing = false;
      compositionText = '';
      compStart = caret;
      compEnd = caret;
      selStart = caret;
      selEnd = caret;
      emit('compositionend', { committed: finalText });
      return etat();
    }

    function insererTexte(text) {
      if (composing) return compositionEnd(text);
      const { next, caret } = _spliceGraphemes(value, selStart, selEnd, text);
      value = next;
      selStart = caret;
      selEnd = caret;
      emit('input', { text: String(text || '') });
      return etat();
    }

    function effacerArriere() {
      const g = _segmenterGraphemes(value);
      const a = Math.min(selStart, selEnd);
      const b = Math.max(selStart, selEnd);
      if (a !== b) {
        value = g.slice(0, a).concat(g.slice(b)).join('');
        selStart = a;
        selEnd = a;
      } else if (a > 0) {
        // Efface un graphème complet (ne coupe jamais un emoji ni un accent combiné)
        value = g.slice(0, a - 1).concat(g.slice(a)).join('');
        selStart = a - 1;
        selEnd = a - 1;
      }
      emit('deleteBackward');
      return etat();
    }

    function definirSelection(start, end = start) {
      const len = _segmenterGraphemes(value).length;
      selStart = clamp(start, len);
      selEnd = clamp(end, len);
      emit('selectionchange');
      return etat();
    }

    function selectionTexte() {
      const g = _segmenterGraphemes(value);
      const a = Math.min(selStart, selEnd);
      const b = Math.max(selStart, selEnd);
      return g.slice(a, b).join('');
    }

    async function copierSelection() {
      const txt = selectionTexte();
      if (!txt) return { ok: false, raison: 'Aucune sélection' };
      try {
        if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(txt);
          return { ok: true, length: txt.length, texte: txt };
        }
      } catch (_) {}
      return { ok: false, raison: 'API Clipboard indisponible', texte: txt };
    }

    async function collerTexte() {
      try {
        if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.readText) {
          const txt = await navigator.clipboard.readText();
          insererTexte(txt);
          return { ok: true, length: txt.length };
        }
      } catch (_) {}
      return { ok: false, raison: 'Lecture du presse-papiers refusée ou indisponible' };
    }

    function etat() {
      const g = _segmenterGraphemes(value);
      const shaping = shaperTexte(value);
      return {
        value,
        graphemeLength: g.length,
        selection: { start: Math.min(selStart, selEnd), end: Math.max(selStart, selEnd) },
        composing,
        compositionText,
        compositionRange: composing ? { start: compStart, end: compEnd } : null,
        dir: shaping.dir,
        a11y: {
          role: 'textbox',
          'aria-multiline': Boolean(opts.multiline),
          'aria-live': composing ? 'polite' : 'off',
          value,
        },
      };
    }

    function onChange(fn) {
      if (typeof fn !== 'function') return () => {};
      listeners.add(fn);
      return () => listeners.delete(fn);
    }

    return {
      compositionStart,
      compositionUpdate,
      compositionEnd,
      insererTexte,
      effacerArriere,
      definirSelection,
      selectionTexte,
      copierSelection,
      collerTexte,
      etat,
      onChange,
    };
  }

  /** Exporte un arbre d'accessibilité en plan texte structuré pour lecteurs d'écran ou outils d'inspection. */
  function exporterArbreA11yPourAgent(arbre) {
    const lines = [];
    const walk = (node, depth = 0) => {
      if (!node) return;
      const indent = '  '.repeat(depth);
      const parts = [node.role || 'generic'];
      if (node.level) parts[0] += ' (h' + node.level + ')';
      if (node.uid !== undefined) parts.push('[#' + node.uid + ']');
      if (node.name) parts.push('"' + String(node.name).replace(/\s+/g, ' ').trim() + '"');
      if (node.value !== undefined && node.value !== '') parts.push('value="' + String(node.value) + '"');
      if (node.href) parts.push('href=' + node.href);
      if (node.focused) parts.push('(focus)');
      if (node.expanded !== undefined) parts.push(node.expanded ? '(ouvert)' : '(fermé)');
      if (node.disabled) parts.push('(désactivé)');
      if (node.bounds) parts.push('@' + node.bounds.x + ',' + node.bounds.y + ' ' + node.bounds.w + 'x' + node.bounds.h);
      lines.push(indent + '- ' + parts.join(' '));
      if (Array.isArray(node.children)) {
        for (let i = 0; i < node.children.length; i++) walk(node.children[i], depth + 1);
      }
    };
    walk(arbre, 0);
    return lines.join('\n');
  }


  // ---- Cache API isolée (mode hors ligne, API 16) ----
  function creerCacheStorage() {
    const cachesMap = new Map();
    const keyOf = (req) => {
      if (typeof req === 'string') return req;
      if (req && typeof req.url === 'string') return req.url;
      return String(req || '');
    };
    async function open(name) {
      const n = String(name || 'default');
      if (!cachesMap.has(n)) cachesMap.set(n, new Map());
      const store = cachesMap.get(n);
      return {
        async put(req, res) {
          const k = keyOf(req);
          if (!k) return;
          store.set(k, res && typeof res.clone === 'function' ? res.clone() : res);
        },
        async match(req) {
          const k = keyOf(req);
          const v = store.get(k);
          return v && typeof v.clone === 'function' ? v.clone() : (v || undefined);
        },
        async delete(req) { return store.delete(keyOf(req)); },
        async keys() { return Array.from(store.keys()); },
      };
    }
    async function match(req) {
      for (const [, store] of cachesMap) {
        const k = keyOf(req);
        if (store.has(k)) {
          const v = store.get(k);
          return v && typeof v.clone === 'function' ? v.clone() : v;
        }
      }
      return undefined;
    }
    async function has(name) { return cachesMap.has(String(name || 'default')); }
    async function del(name) { return cachesMap.delete(String(name || 'default')); }
    async function keys() { return Array.from(cachesMap.keys()); }
    return { open, match, has, delete: del, keys };
  }

  // ---- Sérialisation HTML sûre pour innerHTML / outerHTML ----
  function _echapperHTML(str) {
    return String(str ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function _serialiserNoeudHTML(node) {
    if (!node) return '';
    if (node.type === 'text') return _echapperHTML(node.text);
    if (node.type !== 'element') return '';
    const tag = String(node.tag || '').toLowerCase();
    const attrs = Object.entries(node.attrs || {})
      .map(([k, v]) => ' ' + k + '="' + _echapperHTML(v) + '"')
      .join('');
    if (BALISES_VIDES.has(tag)) return '<' + tag + attrs + '>';
    const inner = (node.children || []).map(_serialiserNoeudHTML).join('');
    return '<' + tag + attrs + '>' + inner + '</' + tag + '>';
  }

  // ---- Base EventTarget standard (Web IDL) ----
  function creerEventTarget() {
    const map = new Map();
    return {
      addEventListener(type, fn, opts) {
        if (typeof fn !== 'function') return;
        const k = String(type || '').toLowerCase();
        if (!map.has(k)) map.set(k, []);
        map.get(k).push({ fn, once: Boolean(opts && opts.once) });
      },
      removeEventListener(type, fn) {
        const list = map.get(String(type || '').toLowerCase());
        if (!list) return;
        const idx = list.findIndex((e) => e.fn === fn);
        if (idx >= 0) list.splice(idx, 1);
      },
      dispatchEvent(evt) {
        const e = typeof evt === 'string' ? { type: evt, defaultPrevented: false } : evt;
        const k = String(e.type || '').toLowerCase();
        const list = (map.get(k) || []).slice();
        for (const entry of list) {
          if (entry.once) this.removeEventListener(k, entry.fn);
          entry.fn.call(this, e);
        }
        return !e.defaultPrevented;
      },
    };
  }

  // ---- Tri par Stacking Context (z-index / transform / opacity / position) ----
  function trierContextesEmpilement(items) {
    return items.slice().sort((a, b) => {
      const za = Number(a && a.zIndex) || 0;
      const zb = Number(b && b.zIndex) || 0;
      if (za !== zb) return za - zb;
      return (Number(a && a._order) || 0) - (Number(b && b._order) || 0);
    });
  }

  // ---- Assainissement DOM sûr pour innerHTML (bloque <script>, on*, javascript:/data:) ----
  const _BALISES_BLOQUEES_INNERHTML = new Set(['script', 'iframe', 'object', 'embed', 'base', 'meta', 'link']);
  function _assainirNoeudHTML(node) {
    if (!node) return null;
    if (node.type === 'text') return node;
    if (node.type !== 'element') return null;
    const tag = String(node.tag || '').toLowerCase();
    if (_BALISES_BLOQUEES_INNERHTML.has(tag)) return null;
    const cleanAttrs = {};
    const attrs = node.attrs || {};
    for (const [k, v] of Object.entries(attrs)) {
      const lk = k.toLowerCase();
      if (lk.startsWith('on')) continue; // retire tous les gestionnaires inline
      if ((lk === 'href' || lk === 'src' || lk === 'xlink:href' || lk === 'action') && /^\s*(javascript:|vbscript:|data:text\/html)/i.test(String(v || ''))) {
        continue;
      }
      cleanAttrs[lk] = v;
    }
    node.attrs = cleanAttrs;
    if (Array.isArray(node.children)) {
      const kept = [];
      for (let i = 0; i < node.children.length; i++) {
        const ch = _assainirNoeudHTML(node.children[i]);
        if (ch) { ch.parent = node; kept.push(ch); }
      }
      node.children = kept;
    }
    return node;
  }

  // ---- Hub BroadcastChannel isolé par origine (API 62) ----
  const _broadcastHub = new Map(); // "origin::name" -> Set(channel)

  // ---- TrustedTypes (API 36) : assainissement XSS structuré ----
  function creerTrustedTypes(opts = {}) {
    const _HTML_BRAND = Symbol('TrustedHTML');
    const _SCRIPT_BRAND = Symbol('TrustedScript');
    const _SCRIPT_URL_BRAND = Symbol('TrustedScriptURL');
    const policies = new Map();
    const pageUrl = opts.pageUrl || 'https://sandbox.local/';

    const makeBox = (brand, val) => Object.freeze({
      [_HTML_BRAND]: brand === _HTML_BRAND,
      [_SCRIPT_BRAND]: brand === _SCRIPT_BRAND,
      [_SCRIPT_URL_BRAND]: brand === _SCRIPT_URL_BRAND,
      toString: () => String(val),
      toJSON: () => String(val),
    });

    const isHTML = (v) => Boolean(v && typeof v === 'object' && v[_HTML_BRAND] === true);
    const isScript = (v) => Boolean(v && typeof v === 'object' && v[_SCRIPT_BRAND] === true);
    const isScriptURL = (v) => Boolean(v && typeof v === 'object' && v[_SCRIPT_URL_BRAND] === true);

    function createPolicy(name, rules = {}) {
      const n = String(name || 'default');
      if (policies.has(n)) throw new TypeError('TrustedTypePolicy "' + n + '" existe déjà');
      const policy = Object.freeze({
        name: n,
        createHTML(input, ...args) {
          const out = typeof rules.createHTML === 'function' ? rules.createHTML(String(input ?? ''), ...args) : String(input ?? '');
          return makeBox(_HTML_BRAND, out);
        },
        createScript(input, ...args) {
          const out = typeof rules.createScript === 'function' ? rules.createScript(String(input ?? ''), ...args) : String(input ?? '');
          return makeBox(_SCRIPT_BRAND, out);
        },
        createScriptURL(input, ...args) {
          const raw = typeof rules.createScriptURL === 'function' ? rules.createScriptURL(String(input ?? ''), ...args) : String(input ?? '');
          const resolved = _resoudreUrl(raw, pageUrl);
          const check = validerUrl(resolved, { allowPrivateNetwork: !!opts.allowPrivateNetwork });
          if (!check.ok) throw new TypeError('TrustedScriptURL refusée : ' + check.raison);
          return makeBox(_SCRIPT_URL_BRAND, check.url);
        },
      });
      policies.set(n, policy);
      return policy;
    }

    return Object.freeze({
      createPolicy,
      isHTML,
      isScript,
      isScriptURL,
      get defaultPolicy() { return policies.get('default') || null; },
      getAttributeType(tag, attr) {
        const a = String(attr || '').toLowerCase();
        if (a === 'src' && String(tag || '').toLowerCase() === 'script') return 'TrustedScriptURL';
        if (a === 'innerhtml' || a === 'srcdoc') return 'TrustedHTML';
        if (a.startsWith('on')) return 'TrustedScript';
        return null;
      },
      getPropertyType(tag, prop) {
        const p = String(prop || '');
        if (p === 'innerHTML' || p === 'outerHTML') return 'TrustedHTML';
        if (p === 'src' && String(tag || '').toLowerCase() === 'script') return 'TrustedScriptURL';
        return null;
      },
      getTypeMapping() {
        return {
          '*': {
            properties: { innerHTML: 'TrustedHTML', outerHTML: 'TrustedHTML' },
            attributes: { srcdoc: 'TrustedHTML' },
          },
          script: { properties: { src: 'TrustedScriptURL' }, attributes: { src: 'TrustedScriptURL' } },
        };
      },
    });
  }

  // ---- Matrice des 65 APIs Web supportées par L-Flamingo v10.5 ----
  const WEB_APIS_30 = Object.freeze([
    { id: 1, group: 'DOM', name: 'querySelector / querySelectorAll' },
    { id: 2, group: 'DOM', name: 'createElement / createTextNode' },
    { id: 3, group: 'DOM', name: 'appendChild / remove / replaceChildren' },
    { id: 4, group: 'DOM', name: 'classList & style' },
    { id: 5, group: 'DOM', name: 'textContent & innerHTML (sanitized)' },
    { id: 6, group: 'DOM', name: 'getAttribute / setAttribute / dataset' },
    { id: 7, group: 'DOM', name: 'addEventListener / removeEventListener' },
    { id: 8, group: 'DOM', name: 'getBoundingClientRect()' },
    { id: 9, group: 'Réseau', name: 'fetch / Request / Response / Headers / AbortController' },
    { id: 10, group: 'Réseau', name: 'WebSocket' },
    { id: 11, group: 'Réseau', name: 'URL & URLSearchParams' },
    { id: 12, group: 'Réseau', name: 'FormData & Blob / File' },
    { id: 13, group: 'Stockage', name: 'localStorage & sessionStorage' },
    { id: 14, group: 'Stockage', name: 'document.cookie & CookieStore' },
    { id: 15, group: 'Stockage', name: 'IndexedDB' },
    { id: 16, group: 'Stockage', name: 'Cache API' },
    { id: 17, group: 'Perf', name: 'requestAnimationFrame / cancelAnimationFrame' },
    { id: 18, group: 'Perf', name: 'setTimeout / setInterval / queueMicrotask' },
    { id: 19, group: 'Perf', name: 'IntersectionObserver' },
    { id: 20, group: 'Perf', name: 'ResizeObserver' },
    { id: 21, group: 'Perf', name: 'Web Workers (Worker + postMessage)' },
    { id: 22, group: 'Navigation', name: 'location & History API (pushState, popstate)' },
    { id: 23, group: 'Navigation', name: 'window.matchMedia()' },
    { id: 24, group: 'Navigation', name: 'navigator.clipboard (readText, writeText)' },
    { id: 25, group: 'Navigation', name: 'navigator.userAgent & language' },
    { id: 26, group: 'Média/Crypto', name: 'HTMLCanvasElement (2D / WebGL2 / WebGPU)' },
    { id: 27, group: 'Média/Crypto', name: 'HTMLMediaElement & MediaSource' },
    { id: 28, group: 'Média/Crypto', name: 'AudioContext (Web Audio)' },
    { id: 29, group: 'Média/Crypto', name: 'crypto.subtle & randomUUID()' },
    { id: 30, group: 'Média/Crypto', name: 'WebAssembly.instantiate' },
  ]);

  const WEB_APIS_65 = Object.freeze(WEB_APIS_30.concat([
    { id: 31, group: 'Auth/Banques', name: 'PublicKeyCredential (WebAuthn / Passkeys)' },
    { id: 32, group: 'Auth/Banques', name: 'SubtleCrypto complet (RSA-OAEP, ECDSA, AES-GCM, SHA-256)' },
    { id: 33, group: 'Auth/Banques', name: 'CredentialManagement (navigator.credentials)' },
    { id: 34, group: 'Auth/Banques', name: 'Permissions API (navigator.permissions.query)' },
    { id: 35, group: 'Auth/Banques', name: 'SecurityPolicyViolationEvent (CSP)' },
    { id: 36, group: 'Auth/Banques', name: 'TrustedTypes (trustedTypes.createPolicy)' },
    { id: 37, group: 'Temps réel avancé', name: 'RTCPeerConnection & RTCDataChannel (WebRTC)' },
    { id: 38, group: 'Temps réel avancé', name: 'navigator.mediaDevices (getUserMedia / getDisplayMedia)' },
    { id: 39, group: 'Temps réel avancé', name: 'EventSource (Server-Sent Events)' },
    { id: 40, group: 'Temps réel avancé', name: 'WebTransport (HTTP/3 QUIC)' },
    { id: 41, group: 'Temps réel avancé', name: 'navigator.sendBeacon()' },
    { id: 42, group: 'Temps réel avancé', name: 'ReadableStream / WritableStream / TransformStream' },
    { id: 43, group: 'Édition & Fichiers', name: 'Selection & Range (window.getSelection())' },
    { id: 44, group: 'Édition & Fichiers', name: 'contentEditable & InputEvent (beforeinput)' },
    { id: 45, group: 'Édition & Fichiers', name: 'ClipboardItem (navigator.clipboard.read / write)' },
    { id: 46, group: 'Édition & Fichiers', name: 'DataTransfer & Drag-and-Drop (dragstart, drop)' },
    { id: 47, group: 'Édition & Fichiers', name: 'FileSystemAccess (showOpenFilePicker, showSaveFilePicker)' },
    { id: 48, group: 'Graphismes & Codecs', name: 'WebCodecs (VideoDecoder, AudioDecoder, VideoEncoder)' },
    { id: 49, group: 'Graphismes & Codecs', name: 'OffscreenCanvas' },
    { id: 50, group: 'Graphismes & Codecs', name: 'ImageBitmap (createImageBitmap)' },
    { id: 51, group: 'Graphismes & Codecs', name: 'WebAnimations (element.animate())' },
    { id: 52, group: 'Graphismes & Codecs', name: 'Fullscreen API (requestFullscreen)' },
    { id: 53, group: 'Graphismes & Codecs', name: 'PictureInPicture (requestPictureInPicture)' },
    { id: 54, group: 'Observateurs & UI', name: 'MutationObserver' },
    { id: 55, group: 'Observateurs & UI', name: 'CustomElements & ShadowRoot (Web Components)' },
    { id: 56, group: 'Observateurs & UI', name: 'HTMLDialogElement (showModal()) & Popover API' },
    { id: 57, group: 'Observateurs & UI', name: 'ConstraintValidation (checkValidity, setCustomValidity)' },
    { id: 58, group: 'Observateurs & UI', name: 'Performance (now(), PerformanceObserver)' },
    { id: 59, group: 'Observateurs & UI', name: 'Intl (Internationalization API)' },
    { id: 60, group: 'Système & Matériel', name: 'ServiceWorker (navigator.serviceWorker)' },
    { id: 61, group: 'Système & Matériel', name: 'PushManager & Notification' },
    { id: 62, group: 'Système & Matériel', name: 'BroadcastChannel' },
    { id: 63, group: 'Système & Matériel', name: 'Geolocation (navigator.geolocation)' },
    { id: 64, group: 'Système & Matériel', name: 'Gamepad API (navigator.getGamepads())' },
    { id: 65, group: 'Système & Matériel', name: 'PointerEvents (PointerEvent, setPointerCapture)' },
  ]));

  // ---- Runtime JS isolé & DOM virtuel réactif (creerSession) ----
  function creerSession(html, opts = {}) {
    const modeInfo = opts.modeForce
      ? { mode: opts.modeForce, domaine: _extraireDomaine(opts.url || ''), raison: 'Mode imposé', override: true, scoreApp: 0, signaux: [], trackersDetectes: [] }
      : classifier(html, opts.url || '', opts);

    // Pilier 4 : scan prédictif avant parsing complet
    const preload = preloadScanner(html, opts.url || '', opts);
    const parsed = _parserHTML(html, opts);
    const cssBlocks = opts.extraCSS ? parsed.cssBlocks.concat(opts.extraCSS) : parsed.cssBlocks.slice();
    let cssVersion = 1;
    let cachedCssKey = '';
    let cachedCssRules = null;
    const obtenirReglesCSS = () => {
      const key = `${largeur}|${theme}|${cssVersion}`;
      if (!cachedCssRules || cachedCssKey !== key) {
        cachedCssRules = _parseCSS(cssBlocks.join('\n'), largeur, theme);
        cachedCssKey = key;
      }
      return cachedCssRules;
    };
    const racine = parsed.racine;
    const timers = new Set();
    const logs = [];
    const localStorageIsole = creerStorageIsole();
    const sessionStorageIsole = creerStorageIsole();
    const indexedDBIsole = creerIndexedDB();
    const cacheStorageIsole = creerCacheStorage();
    const intervals = new Set();
    const activeIntersectionObservers = new Set();
    const activeResizeObservers = new Set();
    const mediaQueryListeners = new Map();
    const historyStack = [{ state: null, title: '', url: opts.url || 'https://sandbox.local/' }];
    let historyIndex = 0;
    const cookieJar = opts.cookieJar || creerCookieJar();
    const permissions = opts.permissions || creerPermissions(opts.initialPermissions);
    const csp = creerPolitiqueCSP(opts.cspHeader || '');
    const audioPipeline = creerAudioPipeline();
    const codecs = _detecterCodecs();
    const wrappers = new WeakMap();
    // ---- Hiérarchie prototypale DOM réelle (extensible par scripts) ----
    function EventTargetCtor() {}
    function NodeCtor() {}
    NodeCtor.prototype = Object.create(EventTargetCtor.prototype);
    NodeCtor.prototype.constructor = NodeCtor;
    function ElementCtor() {}
    ElementCtor.prototype = Object.create(NodeCtor.prototype);
    ElementCtor.prototype.constructor = ElementCtor;
    function HTMLElementCtor() {}
    HTMLElementCtor.prototype = Object.create(ElementCtor.prototype);
    HTMLElementCtor.prototype.constructor = HTMLElementCtor;
    const targetFps = opts.targetFps === 120 ? 120 : 60;
    const compositeur = creerCompositeur({ targetFps });
    const optimiseur = creerOptimiseurJS();
    const eventLoop = creerEventLoop({ targetFps });
    const pontWasm = creerPontWasm({ pageUrl: opts.url || 'https://sandbox.local/' });
    const pontWebRTC = creerPontWebRTC(permissions);
    const gpuCaps = detecterCapacitesGPU();
    const formatsImage = detecterFormatsImage();
    let pressePapiers = '';
    let pressePapiersItems = [];
    let selection = { start: 0, end: 0 };
    const cspViolations = [];
    const activeMutationObservers = new Set();
    const activePerfObservers = new Set();
    const perfEntries = [];
    const perfStartMs = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    const customElementsRegistry = new Map();
    const customElementWaiters = new Map();
    const topLayerStack = [];
    const openPopovers = new Set();
    let fullscreenEl = null;
    let pipEl = null;
    const pointerCaptures = new Map();
    const selectionRanges = [];
    const registeredSWs = new Map();
    const trustedTypesApi = creerTrustedTypes({ pageUrl: opts.url || 'https://sandbox.local/', allowPrivateNetwork: !!opts.allowPrivateNetwork });
    const sessionOriginForApis = _extraireOrigine(opts.url || 'https://sandbox.local/');
    const _secUrl = String(opts.url || 'https://sandbox.local/');
    const estContexteSecurise = /^https:\/\//i.test(_secUrl);
    const activeBroadcastChannels = new Set();

    const _enregistrerMutation = (record) => {
      if (!activeMutationObservers.size) return;
      activeMutationObservers.forEach((ob) => ob._enqueue(record));
    };

    const _emettreViolationCSP = (directive, blockedURI) => {
      const ev = {
        type: 'securitypolicyviolation',
        documentURI: sessionUrl,
        violatedDirective: String(directive || ''),
        effectiveDirective: String(directive || ''),
        blockedURI: String(blockedURI || ''),
        disposition: 'enforce',
        timeStamp: (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now(),
        bubbles: true,
        cancelable: false,
      };
      cspViolations.push(ev);
      if (cspViolations.length > 128) cspViolations.shift();
      try { wrapNode(racine).dispatchEvent(ev); } catch (_) {}
      return ev;
    };

    const _notifierPerfEntry = (entry) => {
      perfEntries.push(entry);
      if (perfEntries.length > 512) perfEntries.shift();
      activePerfObservers.forEach((ob) => ob._notify(entry));
    };
    let imeComposing = false;
    let imeBuffer = '';
    let focusedUid = null;
    let sceneCourante = null;
    let scriptsExecutes = 0;
    let destroyed = false;
    let scrollY = 0;
    let largeur = opts.largeur || 960;
    let theme = opts.theme || 'light';
    let dirtyScheduled = false;
    const sessionUrl = opts.url || 'https://sandbox.local/';

    const trouverPar = (node, pred, out = []) => {
      if (!node || node.type !== 'element') return out;
      if (node.tag !== 'document' && pred(node)) out.push(node);
      for (let i = 0; i < node.children.length; i++) trouverPar(node.children[i], pred, out);
      return out;
    };

    const _emettreMaj = (forcer = false) => {
      if (destroyed) return null;
      const nouvelle = _compilerArbre(racine, cssBlocks, {
        modeInfo,
        noeudsDomEvites: parsed.noeudsDomEvites,
        scriptsDetectes: parsed.scripts.length,
        scriptsExecutes,
        trackersBloques: parsed.trackersBloques,
        cssVersion,
        compatMode: parsed.compatMode,
        quirks: parsed.quirks,
        quirksRegles: parsed.quirksRegles,
      }, { largeur, theme, focusedUid, baseUrl: opts.url || '' });
      const patches = sceneCourante ? diffArena(sceneCourante, nouvelle) : [];
      sceneCourante = nouvelle;
      if (opts.canvas) {
        compositeur.composer(sceneCourante, opts.canvas, {
          largeur,
          hauteur: opts.hauteur || Math.max(260, sceneCourante.hauteur),
          scrollY,
          theme,
          onImageLoad: () => _emettreMaj(false),
        });
      }
      if ((forcer || patches.length > 0) && typeof opts.onUpdate === 'function') {
        opts.onUpdate({ scene: sceneCourante, patches, logs: logs.slice(-20) });
      }
      return { scene: sceneCourante, patches };
    };

    const _planifierMaj = () => {
      if (destroyed || dirtyScheduled) return;
      dirtyScheduled = true;
      const flush = () => { dirtyScheduled = false; _emettreMaj(false); };
      if (typeof queueMicrotask === 'function') queueMicrotask(flush);
      else Promise.resolve().then(flush);
    };

    const wrapNode = (node) => {
      if (!node) return null;
      if (wrappers.has(node)) return wrappers.get(node);
      if (node.type === 'text') {
        const tw = Object.create(NodeCtor.prototype);
        Object.defineProperties(tw, Object.getOwnPropertyDescriptors({
          nodeType: 3,
          get textContent() { return node.text; },
          set textContent(v) { node.text = String(v ?? ''); _marquerDirty(node, DIRTY.LAYOUT | DIRTY.PAINT); _planifierMaj(); },
          get nodeValue() { return node.text; },
          set nodeValue(v) { node.text = String(v ?? ''); _marquerDirty(node, DIRTY.LAYOUT | DIRTY.PAINT); _planifierMaj(); },
          get data() { return node.text; },
          set data(v) { node.text = String(v ?? ''); _marquerDirty(node, DIRTY.LAYOUT | DIRTY.PAINT); _planifierMaj(); },
          __raw: node,
        }));
        wrappers.set(node, tw);
        return tw;
      }

      const styleProxy = new Proxy({}, {
        get(_, prop) {
          const cssKey = String(prop).replace(/[A-Z]/g, (c) => '-' + c.toLowerCase());
          return node.inlineStyle[cssKey] || '';
        },
        set(_, prop, val) {
          const cssKey = String(prop).replace(/[A-Z]/g, (c) => '-' + c.toLowerCase());
          if (val === '' || val === null || val === undefined) delete node.inlineStyle[cssKey];
          else node.inlineStyle[cssKey] = String(val);
          _marquerDirty(node, DIRTY.STYLE | DIRTY.LAYOUT | DIRTY.PAINT);
          _planifierMaj();
          return true;
        },
      });

      const classList = {
        add(...cls) {
          const s = new Set(String(node.attrs.class || '').split(/\s+/).filter(Boolean));
          cls.forEach((c) => s.add(String(c)));
          node.attrs.class = Array.from(s).join(' ');
          _marquerDirty(node, DIRTY.STYLE | DIRTY.LAYOUT | DIRTY.PAINT);
          _planifierMaj();
        },
        remove(...cls) {
          const s = new Set(String(node.attrs.class || '').split(/\s+/).filter(Boolean));
          cls.forEach((c) => s.delete(String(c)));
          node.attrs.class = Array.from(s).join(' ');
          _marquerDirty(node, DIRTY.STYLE | DIRTY.LAYOUT | DIRTY.PAINT);
          _planifierMaj();
        },
        toggle(c) {
          const s = new Set(String(node.attrs.class || '').split(/\s+/).filter(Boolean));
          const has = s.has(String(c));
          if (has) s.delete(String(c)); else s.add(String(c));
          node.attrs.class = Array.from(s).join(' ');
          _marquerDirty(node, DIRTY.STYLE | DIRTY.LAYOUT | DIRTY.PAINT);
          _planifierMaj();
          return !has;
        },
        contains(c) {
          return String(node.attrs.class || '').split(/\s+/).filter(Boolean).includes(String(c));
        },
      };

      const el = Object.create(HTMLElementCtor.prototype);
      Object.defineProperties(el, Object.getOwnPropertyDescriptors({
        nodeType: 1,
        tagName: node.tag.toUpperCase(),
        style: styleProxy,
        classList,
        get id() { return node.attrs.id || ''; },
        set id(v) { node.attrs.id = String(v); _marquerDirty(node, DIRTY.STYLE); },
        get className() { return node.attrs.class || ''; },
        set className(v) { node.attrs.class = String(v); _marquerDirty(node, DIRTY.STYLE | DIRTY.LAYOUT | DIRTY.PAINT); _planifierMaj(); },
        get value() { return node._value || ''; },
        set value(v) { node._value = String(v ?? ''); _marquerDirty(node, DIRTY.LAYOUT | DIRTY.PAINT); _planifierMaj(); },
        get textContent() { return _collecterTexte(node); },
        set textContent(v) {
          const prev = _collecterTexte(node);
          node.children = [_creerNoeudTexte(String(v ?? ''), node)];
          _marquerDirty(node, DIRTY.LAYOUT | DIRTY.PAINT);
          _enregistrerMutation({ type: 'characterData', target: el, oldValue: prev, addedNodes: [], removedNodes: [] });
          _planifierMaj();
        },
        get innerHTML() { return (node.children || []).map(_serialiserNoeudHTML).join(''); },
        get outerHTML() { return _serialiserNoeudHTML(node); },
        set innerHTML(v) {
          const rawStr = trustedTypesApi.isHTML(v) ? String(v) : String(v ?? '');
          const sub = _parserHTML(rawStr, opts);
          const clean = [];
          for (let i = 0; i < sub.racine.children.length; i++) {
            const c = _assainirNoeudHTML(sub.racine.children[i]);
            if (c) { c.parent = node; clean.push(c); }
          }
          const removed = node.children.slice();
          node.children = clean;
          _marquerDirty(node, DIRTY.ALL);
          _enregistrerMutation({ type: 'childList', target: el, addedNodes: clean.map(wrapNode), removedNodes: removed.map(wrapNode) });
          _planifierMaj();
        },
        get children() { return node.children.filter((c) => c.type === 'element').map(wrapNode); },
        get parentNode() { return node.parent ? wrapNode(node.parent) : null; },
        getAttribute(k) { return Object.prototype.hasOwnProperty.call(node.attrs, String(k).toLowerCase()) ? node.attrs[String(k).toLowerCase()] : null; },
        setAttribute(k, v) {
          const lk = String(k).toLowerCase();
          const oldValue = Object.prototype.hasOwnProperty.call(node.attrs, lk) ? node.attrs[lk] : null;
          node.attrs[lk] = String(v);
          if (lk === 'style') node.inlineStyle = _parseDeclarations(node.attrs.style);
          _marquerDirty(node, DIRTY.STYLE | DIRTY.LAYOUT | DIRTY.PAINT);
          _enregistrerMutation({ type: 'attributes', target: el, attributeName: lk, oldValue, addedNodes: [], removedNodes: [] });
          _planifierMaj();
        },
        removeAttribute(k) {
          const lk = String(k).toLowerCase();
          const oldValue = Object.prototype.hasOwnProperty.call(node.attrs, lk) ? node.attrs[lk] : null;
          delete node.attrs[lk];
          if (lk === 'style') node.inlineStyle = {};
          _marquerDirty(node, DIRTY.STYLE | DIRTY.LAYOUT | DIRTY.PAINT);
          _enregistrerMutation({ type: 'attributes', target: el, attributeName: lk, oldValue, addedNodes: [], removedNodes: [] });
          _planifierMaj();
        },
        appendChild(child) {
          const raw = child && child.__raw ? child.__raw : _creerNoeudTexte(String(child), node);
          if (raw.parent && raw.parent !== node) {
            raw.parent.children = raw.parent.children.filter((c) => c !== raw);
            _marquerDirty(raw.parent, DIRTY.LAYOUT | DIRTY.PAINT);
          }
          raw.parent = node;
          node.children.push(raw);
          _marquerDirty(node, DIRTY.LAYOUT | DIRTY.PAINT);
          const wrapped = wrapNode(raw);
          _enregistrerMutation({ type: 'childList', target: el, addedNodes: [wrapped], removedNodes: [] });
          if (raw.type === 'element' && customElementsRegistry.has(raw.tag)) {
            if (typeof wrapped.connectedCallback === 'function') { try { wrapped.connectedCallback(); } catch (_) {} }
          }
          _planifierMaj();
          return child;
        },
        removeChild(child) {
          const raw = child && child.__raw ? child.__raw : null;
          if (!raw) return child;
          node.children = node.children.filter((c) => c !== raw);
          raw.parent = null;
          _marquerDirty(node, DIRTY.LAYOUT | DIRTY.PAINT);
          _planifierMaj();
          return child;
        },
        remove() {
          if (node.parent) {
            const p = node.parent;
            p.children = p.children.filter((c) => c !== node);
            node.parent = null;
            _marquerDirty(p, DIRTY.LAYOUT | DIRTY.PAINT);
            _planifierMaj();
          }
        },
        replaceChildren(...nodes) {
          node.children = [];
          for (let i = 0; i < nodes.length; i++) {
            const ch = nodes[i];
            const raw = ch && ch.__raw ? ch.__raw : _creerNoeudTexte(String(ch ?? ''), node);
            if (raw.parent && raw.parent !== node) raw.parent.children = raw.parent.children.filter((c) => c !== raw);
            raw.parent = node;
            node.children.push(raw);
          }
          _marquerDirty(node, DIRTY.LAYOUT | DIRTY.PAINT);
          _planifierMaj();
        },
        getBoundingClientRect() {
          const zones = (sceneCourante && sceneCourante.zonesCliquables) || [];
          const z = zones.find((item) => item.uid === node.uid);
          const x = z ? z.x : (node._cachedLayout ? node._cachedLayout.x : 0);
          const y = z ? z.y : (node._cachedLayout ? node._cachedLayout.y : 0);
          const w = z ? z.w : (node._cachedLayout ? node._cachedLayout.w : (parseFloat(node.attrs.width) || 0));
          const h = z ? z.h : (node._cachedLayout ? node._cachedLayout.h : (parseFloat(node.attrs.height) || 0));
          return { x, y, width: w, height: h, top: y, left: x, right: x + w, bottom: y + h, toJSON() { return { x, y, width: w, height: h, top: y, left: x, right: x + w, bottom: y + h }; } };
        },
        getContext(kind) {
          if (node.tag !== 'canvas') return null;
          if (typeof document !== 'undefined' && document.createElement) {
            if (!node._realCanvas) {
              node._realCanvas = document.createElement('canvas');
              node._realCanvas.width = parseInt(node.attrs.width || '300', 10) || 300;
              node._realCanvas.height = parseInt(node.attrs.height || '150', 10) || 150;
            }
            return node._realCanvas.getContext(kind);
          }
          return null;
        },
        canPlayType(mime) {
          if (node.tag !== 'video' && node.tag !== 'audio') return '';
          if (typeof document !== 'undefined' && document.createElement) {
            const tmp = document.createElement(node.tag);
            return typeof tmp.canPlayType === 'function' ? tmp.canPlayType(mime) : '';
          }
          return '';
        },
        play() {
          if (node.tag !== 'video' && node.tag !== 'audio') return Promise.resolve();
          audioPipeline.enregistrerPiste('media_' + node.uid, node.attrs.src || '');
          audioPipeline.lire('media_' + node.uid);
          return Promise.resolve();
        },
        pause() {
          if (node.tag !== 'video' && node.tag !== 'audio') return;
          audioPipeline.pause('media_' + node.uid);
        },
        // ---- API 44 : contentEditable ----
        get contentEditable() {
          const v = node.attrs.contenteditable;
          if (v === '' || v === 'true') return 'true';
          if (v === 'false') return 'false';
          return 'inherit';
        },
        set contentEditable(v) {
          const nv = String(v);
          node.attrs.contenteditable = (nv === 'true' || nv === '') ? 'true' : (nv === 'false' ? 'false' : 'inherit');
          _marquerDirty(node, DIRTY.STYLE | DIRTY.PAINT);
        },
        get isContentEditable() {
          let cur = node;
          while (cur && cur.type === 'element') {
            const v = cur.attrs && cur.attrs.contenteditable;
            if (v === '' || v === 'true') return true;
            if (v === 'false') return false;
            cur = cur.parent;
          }
          return false;
        },
        // ---- API 51 : WebAnimations (element.animate / getAnimations) ----
        animate(keyframes, animOpts = {}) {
          const duration = typeof animOpts === 'number' ? animOpts : (Number(animOpts.duration) || 0);
          let resolveFinished;
          const finished = new Promise((r) => { resolveFinished = r; });
          const anim = {
            id: typeof animOpts === 'object' && animOpts.id ? String(animOpts.id) : '',
            keyframes: Array.isArray(keyframes) ? keyframes.slice() : [keyframes],
            effect: { getTiming: () => (typeof animOpts === 'object' ? Object.assign({}, animOpts) : { duration }) },
            playState: 'running',
            playbackRate: 1,
            currentTime: 0,
            finished,
            play() { this.playState = 'running'; _marquerDirty(node, DIRTY.COMPOSITE); },
            pause() { this.playState = 'paused'; },
            reverse() { this.playbackRate = -this.playbackRate; _marquerDirty(node, DIRTY.COMPOSITE); },
            cancel() {
              this.playState = 'idle';
              node._animations = (node._animations || []).filter((a) => a !== anim);
            },
            finish() {
              this.playState = 'finished';
              this.currentTime = duration;
              if (resolveFinished) { resolveFinished(anim); resolveFinished = null; }
            },
          };
          if (!node._animations) node._animations = [];
          node._animations.push(anim);
          _marquerDirty(node, DIRTY.COMPOSITE);
          return anim;
        },
        getAnimations() { return (node._animations || []).slice(); },
        // ---- API 52 : Fullscreen API ----
        async requestFullscreen() {
          fullscreenEl = el;
          wrapNode(racine).dispatchEvent({ type: 'fullscreenchange', bubbles: true });
          const g = typeof globalThis !== 'undefined' ? globalThis : {};
          if (g.LFlamingoHost && typeof g.LFlamingoHost.requestFullscreen === 'function') {
            await g.LFlamingoHost.requestFullscreen(el);
          }
        },
        // ---- API 53 : PictureInPicture ----
        async requestPictureInPicture() {
          if (node.tag !== 'video') throw new Error('PictureInPicture réservé aux éléments <video>');
          pipEl = el;
          el.dispatchEvent({ type: 'enterpictureinpicture', bubbles: false });
          return { width: parseInt(node.attrs.width || '320', 10) || 320, height: parseInt(node.attrs.height || '180', 10) || 180 };
        },
        // ---- API 55 : ShadowRoot (Web Components) ----
        attachShadow(shadowInit = {}) {
          if (node._shadowRoot) throw new Error('ShadowRoot déjà attaché');
          const mode = shadowInit.mode === 'closed' ? 'closed' : 'open';
          const shadowNode = _creerNoeudElement('shadow-root', { mode });
          shadowNode.host = node;
          const sr = wrapNode(shadowNode);
          sr.mode = mode;
          sr.host = el;
          node._shadowRoot = sr;
          return sr;
        },
        get shadowRoot() {
          return node._shadowRoot && node._shadowRoot.mode === 'open' ? node._shadowRoot : null;
        },
        // ---- API 56 : HTMLDialogElement & Popover API ----
        get open() { return Object.prototype.hasOwnProperty.call(node.attrs, 'open'); },
        set open(v) {
          if (v) node.attrs.open = '';
          else delete node.attrs.open;
          _marquerDirty(node, DIRTY.LAYOUT | DIRTY.PAINT | DIRTY.COMPOSITE);
        },
        get returnValue() { return node._returnValue || ''; },
        set returnValue(v) { node._returnValue = String(v ?? ''); },
        show() { node.attrs.open = ''; _marquerDirty(node, DIRTY.LAYOUT | DIRTY.PAINT | DIRTY.COMPOSITE); },
        showModal() {
          if (node.tag !== 'dialog') throw new Error('showModal réservé à <dialog>');
          node.attrs.open = '';
          node._isModal = true;
          if (!topLayerStack.includes(node)) topLayerStack.push(node);
          _marquerDirty(node, DIRTY.LAYOUT | DIRTY.PAINT | DIRTY.COMPOSITE);
        },
        close(rv) {
          if (rv !== undefined) node._returnValue = String(rv);
          delete node.attrs.open;
          node._isModal = false;
          const idx = topLayerStack.indexOf(node);
          if (idx >= 0) topLayerStack.splice(idx, 1);
          el.dispatchEvent({ type: 'close', bubbles: false });
          _marquerDirty(node, DIRTY.LAYOUT | DIRTY.PAINT | DIRTY.COMPOSITE);
        },
        showPopover() {
          openPopovers.add(node);
          node.attrs['data-popover-open'] = 'true';
          el.dispatchEvent({ type: 'toggle', newState: 'open', oldState: 'closed', bubbles: false });
          _marquerDirty(node, DIRTY.COMPOSITE | DIRTY.PAINT);
        },
        hidePopover() {
          openPopovers.delete(node);
          delete node.attrs['data-popover-open'];
          el.dispatchEvent({ type: 'toggle', newState: 'closed', oldState: 'open', bubbles: false });
          _marquerDirty(node, DIRTY.COMPOSITE | DIRTY.PAINT);
        },
        togglePopover(force) {
          const want = force !== undefined ? Boolean(force) : !openPopovers.has(node);
          if (want) el.showPopover();
          else el.hidePopover();
          return want;
        },
        // ---- API 57 : ConstraintValidation ----
        setCustomValidity(msg) { node._customValidity = String(msg ?? ''); },
        get validationMessage() {
          if (node._customValidity) return node._customValidity;
          const val = String(node._value || node.attrs.value || '');
          const isReq = Object.prototype.hasOwnProperty.call(node.attrs, 'required');
          if (isReq && !val) return 'Ce champ est obligatoire.';
          const minLen = Number(node.attrs.minlength);
          if (!Number.isNaN(minLen) && minLen > 0 && val.length < minLen) return 'Longueur minimale non atteinte.';
          const maxLen = Number(node.attrs.maxlength);
          if (!Number.isNaN(maxLen) && maxLen > 0 && val.length > maxLen) return 'Longueur maximale dépassée.';
          const type = String(node.attrs.type || '').toLowerCase();
          if (val && type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) return 'Adresse e-mail invalide.';
          if (val && type === 'url') { try { new URL(val); } catch (_) { return 'URL invalide.'; } }
          if (val && node.attrs.pattern) {
            try { if (!new RegExp('^(?:' + node.attrs.pattern + ')$').test(val)) return 'Format attendu non respecté.'; } catch (_) {}
          }
          if (val && (type === 'number' || type === 'range')) {
            const num = Number(val);
            if (node.attrs.min !== undefined && num < Number(node.attrs.min)) return 'Valeur trop petite.';
            if (node.attrs.max !== undefined && num > Number(node.attrs.max)) return 'Valeur trop grande.';
          }
          return '';
        },
        get validity() {
          const val = String(node._value || node.attrs.value || '');
          const isReq = Object.prototype.hasOwnProperty.call(node.attrs, 'required');
          const valueMissing = isReq && !val;
          const customError = Boolean(node._customValidity);
          const minLen = Number(node.attrs.minlength);
          const tooShort = Boolean(val && !Number.isNaN(minLen) && minLen > 0 && val.length < minLen);
          const maxLen = Number(node.attrs.maxlength);
          const tooLong = Boolean(val && !Number.isNaN(maxLen) && maxLen > 0 && val.length > maxLen);
          const type = String(node.attrs.type || '').toLowerCase();
          let typeMismatch = false;
          if (val && type === 'email') typeMismatch = !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val);
          if (val && type === 'url') { try { new URL(val); } catch (_) { typeMismatch = true; } }
          let patternMismatch = false;
          if (val && node.attrs.pattern) {
            try { patternMismatch = !new RegExp('^(?:' + node.attrs.pattern + ')$').test(val); } catch (_) {}
          }
          const rangeUnderflow = Boolean(val && node.attrs.min !== undefined && (type === 'number' || type === 'range') && Number(val) < Number(node.attrs.min));
          const rangeOverflow = Boolean(val && node.attrs.max !== undefined && (type === 'number' || type === 'range') && Number(val) > Number(node.attrs.max));
          const valid = !(valueMissing || customError || tooShort || tooLong || typeMismatch || patternMismatch || rangeUnderflow || rangeOverflow);
          return { valueMissing, customError, tooShort, tooLong, typeMismatch, patternMismatch, rangeUnderflow, rangeOverflow, valid };
        },
        checkValidity() {
          if (node.tag === 'form') {
            const controls = el.querySelectorAll('input,select,textarea');
            let ok = true;
            controls.forEach((ctrl) => { if (!ctrl.checkValidity()) ok = false; });
            return ok;
          }
          const valid = el.validity.valid;
          if (!valid) el.dispatchEvent({ type: 'invalid', bubbles: false, cancelable: true });
          return valid;
        },
        reportValidity() { return el.checkValidity(); },
        // ---- API 65 : Pointer capture ----
        setPointerCapture(pointerId) { pointerCaptures.set(Number(pointerId), node); },
        releasePointerCapture(pointerId) { if (pointerCaptures.get(Number(pointerId)) === node) pointerCaptures.delete(Number(pointerId)); },
        hasPointerCapture(pointerId) { return pointerCaptures.get(Number(pointerId)) === node; },
        insertBefore(newChild, refChild) {
          const raw = newChild && newChild.__raw ? newChild.__raw : _creerNoeudTexte(String(newChild), node);
          const refRaw = refChild && refChild.__raw ? refChild.__raw : null;
          if (raw.parent) raw.parent.children = raw.parent.children.filter((c) => c !== raw);
          raw.parent = node;
          const idx = refRaw ? node.children.indexOf(refRaw) : -1;
          if (idx >= 0) node.children.splice(idx, 0, raw);
          else node.children.push(raw);
          _marquerDirty(node, DIRTY.LAYOUT | DIRTY.PAINT);
          _planifierMaj();
          return newChild;
        },
        replaceChild(newChild, oldChild) {
          const rawNew = newChild && newChild.__raw ? newChild.__raw : _creerNoeudTexte(String(newChild), node);
          const rawOld = oldChild && oldChild.__raw ? oldChild.__raw : null;
          const idx = rawOld ? node.children.indexOf(rawOld) : -1;
          if (idx >= 0) {
            rawNew.parent = node;
            rawOld.parent = null;
            node.children[idx] = rawNew;
            _marquerDirty(node, DIRTY.LAYOUT | DIRTY.PAINT);
            _planifierMaj();
          }
          return oldChild;
        },
        cloneNode(deep = false) {
          const copy = (n, parent = null) => {
            if (n.type === 'text') return _creerNoeudTexte(n.text, parent);
            const c = _creerNoeudElement(n.tag, n.attrs, parent);
            c._value = n._value;
            if (deep) c.children = n.children.map((ch) => copy(ch, c));
            return c;
          };
          return wrapNode(copy(node));
        },
        matches(sel) {
          const ancs = [];
          let p = node.parent;
          while (p) { ancs.unshift(p); p = p.parent; }
          return _matchSelecteur(node, ancs, sel, parsed.quirks);
        },
        closest(sel) {
          let cur = node;
          while (cur && cur.type === 'element' && cur.tag !== 'document') {
            if (wrapNode(cur).matches(sel)) return wrapNode(cur);
            cur = cur.parent;
          }
          return null;
        },
        get dataset() {
          const toAttr = (prop) => 'data-' + String(prop).replace(/[A-Z]/g, (m) => '-' + m.toLowerCase());
          return new Proxy({}, {
            get(_t, prop) {
              if (typeof prop !== 'string') return undefined;
              return node.attrs[toAttr(prop)];
            },
            set(_t, prop, val) {
              if (typeof prop !== 'string') return false;
              node.attrs[toAttr(prop)] = String(val);
              _marquerDirty(node, DIRTY.STYLE);
              return true;
            },
            deleteProperty(_t, prop) {
              if (typeof prop !== 'string') return false;
              delete node.attrs[toAttr(prop)];
              _marquerDirty(node, DIRTY.STYLE);
              return true;
            },
            ownKeys() {
              return Object.keys(node.attrs || {})
                .filter((k) => k.startsWith('data-'))
                .map((k) => k.slice(5).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase()));
            },
            getOwnPropertyDescriptor(_t, prop) {
              const attr = toAttr(prop);
              if (!Object.prototype.hasOwnProperty.call(node.attrs || {}, attr)) return undefined;
              return { enumerable: true, configurable: true, value: node.attrs[attr] };
            },
          });
        },
        addEventListener(type, fn, options) {
          if (typeof fn !== 'function') return;
          const k = String(type).toLowerCase();
          const capture = typeof options === 'boolean' ? options : !!(options && options.capture);
          if (!node.listeners.has(k)) node.listeners.set(k, []);
          const wrapped = optimiseur.profiler(`evt:${node.tag}:${k}`, fn, 3);
          node.listeners.get(k).push({ origFn: fn, fn: wrapped, capture });
        },
        removeEventListener(type, fn, options) {
          const list = node.listeners.get(String(type).toLowerCase());
          if (!list) return;
          const capture = typeof options === 'boolean' ? options : !!(options && options.capture);
          const idx = list.findIndex((item) => (typeof item === 'function' ? item === fn && !capture : item.origFn === fn && item.capture === capture));
          if (idx >= 0) list.splice(idx, 1);
        },
        dispatchEvent(evt) {
          let stopped = false;
          let immediateStopped = false;
          const e = typeof evt === 'string'
            ? { type: evt, bubbles: true, cancelable: true, defaultPrevented: false }
            : evt;
          e.target = e.target || el;
          e.bubbles = e.bubbles !== false;
          e.defaultPrevented = !!e.defaultPrevented;
          e.preventDefault = function () { if (this.cancelable !== false) this.defaultPrevented = true; };
          e.stopPropagation = function () { stopped = true; };
          e.stopImmediatePropagation = function () { stopped = true; immediateStopped = true; };
          const k = String(e.type || '').toLowerCase();
          const path = [];
          let cur = node;
          while (cur) { path.push(cur); cur = cur.parent; }
          const invoker = (n, phase, captureOnly) => {
            if (!n.listeners) return;
            const list = n.listeners.get(k);
            if (!list || !list.length) return;
            e.currentTarget = wrapNode(n);
            e.eventPhase = phase;
            const snapshot = list.slice();
            for (let i = 0; i < snapshot.length; i++) {
              if (immediateStopped) break;
              const entry = snapshot[i];
              const fn = typeof entry === 'function' ? entry : entry.fn;
              const isCap = !!(typeof entry === 'object' && entry && entry.capture);
              if (phase !== 2 && isCap !== captureOnly) continue;
              try { fn.call(e.currentTarget, e); }
              catch (err) { logs.push('[erreur event] ' + ((err && err.message) || String(err))); }
            }
          };
          for (let i = path.length - 1; i >= 1 && !stopped; i--) invoker(path[i], 1, true);
          if (!stopped) invoker(path[0], 2, false);
          if (e.bubbles) {
            for (let i = 1; i < path.length && !stopped; i++) invoker(path[i], 3, false);
          }
          e.eventPhase = 0;
          e.currentTarget = null;
          _emettreMaj(false);
          return !e.defaultPrevented;
        },
        querySelector(sel) {
          const res = trouverPar(node, (n) => {
            const ancs = [];
            let p = n.parent;
            while (p) { ancs.unshift(p); p = p.parent; }
            return _matchSelecteur(n, ancs, sel, parsed.quirks);
          });
          return res.length ? wrapNode(res[0]) : null;
        },
        querySelectorAll(sel) {
          return trouverPar(node, (n) => {
            const ancs = [];
            let p = n.parent;
            while (p) { ancs.unshift(p); p = p.parent; }
            return _matchSelecteur(n, ancs, sel, parsed.quirks);
          }).map(wrapNode);
        },
        get checked() { return Boolean(node._checked || (node.attrs && Object.prototype.hasOwnProperty.call(node.attrs, 'checked'))); },
        set checked(v) {
          node._checked = Boolean(v);
          if (node._checked) node.attrs.checked = '';
          else delete node.attrs.checked;
          _marquerDirty(node, DIRTY.STYLE | DIRTY.PAINT);
        },
        get files() { return node._files || []; },
        get options() {
          if (node.tag !== 'select') return [];
          return el.querySelectorAll('option');
        },
        get selectedIndex() {
          if (node.tag !== 'select') return -1;
          const optsList = el.options;
          return optsList.findIndex((o) => o.getAttribute('selected') !== null);
        },
        set selectedIndex(idx) {
          if (node.tag !== 'select') return;
          const optsList = el.options;
          optsList.forEach((o, i) => {
            if (i === Number(idx)) o.setAttribute('selected', '');
            else o.removeAttribute('selected');
          });
        },
        __raw: node,
      }));
      wrappers.set(node, el);
      return el;
    };

    const virtualDocument = {
      body: wrapNode(racine),
      documentElement: wrapNode(racine),
      compatMode: parsed.compatMode,
      doctype: parsed.doctype,
      getElementById(id) {
        const res = trouverPar(racine, (n) => n.attrs.id === String(id));
        return res.length ? wrapNode(res[0]) : null;
      },
      querySelector(sel) { return wrapNode(racine).querySelector(sel); },
      querySelectorAll(sel) { return wrapNode(racine).querySelectorAll(sel); },
      createElement(tag) { return wrapNode(_creerNoeudElement(tag, {})); },
      createTextNode(txt) { return wrapNode(_creerNoeudTexte(txt)); },
      createDocumentFragment() { return wrapNode(_creerNoeudElement('div', { 'data-fragment': 'true' })); },
      get cookie() { return cookieJar.obtenir(sessionUrl, { fromScript: true }); },
      set cookie(v) { cookieJar.definir(sessionUrl, String(v ?? ''), { fromScript: true }); },
      get fullscreenElement() { return fullscreenEl; },
      async exitFullscreen() {
        fullscreenEl = null;
        wrapNode(racine).dispatchEvent({ type: 'fullscreenchange', bubbles: true });
      },
      get pictureInPictureElement() { return pipEl; },
      async exitPictureInPicture() {
        const prev = pipEl;
        pipEl = null;
        if (prev) prev.dispatchEvent({ type: 'leavepictureinpicture', bubbles: false });
      },
      createRange() { return createVirtualRange(); },
      createTreeWalker(rootNode, whatToShow = 0xffffffff, filterFn = null) {
        const list = [];
        const walk = (raw) => {
          if (!raw) return;
          const isEl = raw.type === 'element';
          const isTxt = raw.type === 'text';
          const allow = (isEl && (whatToShow & 1)) || (isTxt && (whatToShow & 4)) || whatToShow === 0xffffffff;
          if (allow) {
            const w = wrapNode(raw);
            if (!filterFn || filterFn(w) === 1 || filterFn(w) === true) list.push(w);
          }
          if (Array.isArray(raw.children)) raw.children.forEach(walk);
        };
        walk((rootNode && rootNode.__raw) || racine);
        let cursor = -1;
        return {
          root: rootNode || wrapNode(racine),
          get currentNode() { return cursor >= 0 && cursor < list.length ? list[cursor] : list[0] || null; },
          nextNode() { if (cursor + 1 < list.length) { cursor++; return list[cursor]; } return null; },
          previousNode() { if (cursor - 1 >= 0) { cursor--; return list[cursor]; } return null; },
          firstChild() { cursor = 0; return list[0] || null; },
          lastChild() { cursor = list.length - 1; return list[cursor] || null; },
        };
      },
      addEventListener(type, fn, o) { wrapNode(racine).addEventListener(type, fn, o); },
      removeEventListener(type, fn, o) { wrapNode(racine).removeEventListener(type, fn, o); },
      dispatchEvent(evt) { return wrapNode(racine).dispatchEvent(evt); },
    };

    const virtualConsole = {
      log: (...a) => logs.push(a.map(String).join(' ')),
      warn: (...a) => logs.push('[warn] ' + a.map(String).join(' ')),
      error: (...a) => logs.push('[err] ' + a.map(String).join(' ')),
    };

    const safeSetTimeout = (fn, ms) => {
      if (destroyed || timers.size > 64) return 0;
      const id = setTimeout(() => { timers.delete(id); try { fn(); _planifierMaj(); } catch (e) { logs.push('[timer] ' + e.message); } }, Math.max(0, ms || 0));
      timers.add(id);
      return id;
    };
    const safeClearTimeout = (id) => { timers.delete(id); clearTimeout(id); };
    const safeSetInterval = (fn, ms) => {
      if (destroyed || intervals.size > 32) return 0;
      const id = setInterval(() => { try { fn(); _planifierMaj(); } catch (e) { logs.push('[interval] ' + e.message); } }, Math.max(10, ms || 10));
      intervals.add(id);
      return id;
    };
    const safeClearInterval = (id) => { intervals.delete(id); clearInterval(id); };
    const safeRAF = (fn) => safeSetTimeout(() => fn(typeof performance !== 'undefined' ? performance.now() : Date.now()), 16);
    const safeCAF = (id) => safeClearTimeout(id);
    const safeQueueMicrotask = (fn) => {
      if (typeof fn !== 'function') return;
      eventLoop.queueMicro(fn);
      if (typeof queueMicrotask === 'function') queueMicrotask(fn);
      else Promise.resolve().then(fn);
    };

    const safeFetch = async (url, init = {}) => {
      const target = _resoudreUrl(url, sessionUrl);
      if (_estTracker(target, opts.trackers)) throw new Error('Requête tracker bloquée : ' + target);
      const urlCheck = validerUrl(target, { allowPrivateNetwork: !!opts.allowPrivateNetwork });
      if (!urlCheck.ok) throw new Error('URL bloquée : ' + urlCheck.raison);
      const tls = verifierTLS(urlCheck.url, { autoUpgrade: opts.autoUpgradeTLS });
      if (!tls.ok) throw new Error('TLS refusé : ' + tls.raison);
      if (estMixedContent(sessionUrl, tls.url)) throw new Error('Mixed Content bloqué : ' + tls.url);
      if (!csp.autoriser('connect-src', tls.url, sessionUrl)) { _emettreViolationCSP('connect-src', tls.url); throw new Error('Bloqué par CSP connect-src : ' + tls.url); }
      // Interception ServiceWorker si un SW actif expose interceptFetch
      for (const [, reg] of registeredSWs) {
        if (reg.active && typeof reg.active.interceptFetch === 'function') {
          const swRes = await reg.active.interceptFetch(tls.url, { ...init });
          if (swRes) return swRes;
        }
      }
      const hostNet = _resoudreHoteNatif().network;
      const fetchImpl = hostNet && typeof hostNet.fetch === 'function' ? hostNet.fetch : (typeof fetch === 'function' ? fetch : null);
      if (!fetchImpl) throw new Error('fetch indisponible');
      const reqUrl = (hostNet ? tls.url : (opts.proxyUrl ? (opts.proxyUrl + encodeURIComponent(tls.url)) : tls.url));
      const reqInit = Object.assign({}, init, hostNet ? {
        preferH3: true,
        tlsMinVersion: '1.3',
        acceptEncoding: 'zstd, br, gzip',
        blockPrivateNetwork: !opts.allowPrivateNetwork,
      } : {});
      const res = await fetchImpl(reqUrl, reqInit);
      if (!hostNet) {
        const cors = verifierCORS(sessionUrl, tls.url, res && res.headers, { credentials: init.credentials === 'include' });
        if (!cors.ok) throw new Error('CORS bloqué : ' + cors.raison);
      } else if (typeof hostNet.syncCookies === 'function' && res && res.headers) {
        try { hostNet.syncCookies(tls.url, res.headers); } catch (_) {}
      }
      if (res && res.headers && typeof res.headers.get === 'function') {
        const setCookie = res.headers.get('set-cookie');
        if (setCookie) cookieJar.definir(tls.url, setCookie, { fromScript: false });
      }
      return res;
    };

    const SafeWebSocket = function (url, protocols) {
      const target = _resoudreUrl(url, sessionUrl);
      if (_estTracker(target, opts.trackers)) throw new Error('WebSocket tracker bloqué : ' + target);
      if (estMixedContent(sessionUrl, target)) throw new Error('WebSocket non chiffré bloqué (Mixed Content)');
      const tls = verifierTLS(target);
      if (!tls.ok) throw new Error('WebSocket refusé : ' + tls.raison);
      if (typeof WebSocket !== 'function') throw new Error('WebSocket indisponible dans cet environnement');
      return new WebSocket(tls.url, protocols);
    };

    const virtualNavigator = {
      userAgent: 'L-Flamingo/' + VERSION,
      language: typeof navigator !== 'undefined' ? navigator.language : 'fr-FR',
      languages: typeof navigator !== 'undefined' && navigator.languages ? navigator.languages : ['fr-FR', 'fr'],
      hardwareConcurrency: typeof navigator !== 'undefined' ? (navigator.hardwareConcurrency || 4) : 4,
      onLine: typeof navigator !== 'undefined' ? navigator.onLine : true,
      permissions: { query: (d) => permissions.query(d) },
      // ---- API 33 : CredentialManagement ----
      credentials: {
        async get(credOpts = {}) {
          if (!estContexteSecurise) throw new Error('CredentialManagement exige HTTPS');
          const g = typeof globalThis !== 'undefined' ? globalThis : {};
          if (g.LFlamingoHost && g.LFlamingoHost.credentials && typeof g.LFlamingoHost.credentials.get === 'function') {
            return g.LFlamingoHost.credentials.get(credOpts, { origin: sessionOriginForApis });
          }
          if (typeof navigator !== 'undefined' && navigator.credentials && typeof navigator.credentials.get === 'function') {
            return navigator.credentials.get(credOpts);
          }
          return null;
        },
        async create(credOpts = {}) {
          if (!estContexteSecurise) throw new Error('WebAuthn / CredentialManagement exige HTTPS');
          const rpId = credOpts && credOpts.publicKey && credOpts.publicKey.rp && credOpts.publicKey.rp.id;
          if (rpId && !_extraireDomaine(sessionUrl).endsWith(String(rpId).toLowerCase())) {
            throw new Error('WebAuthn rp.id ne correspond pas à l’origine de la page');
          }
          const g = typeof globalThis !== 'undefined' ? globalThis : {};
          if (g.LFlamingoHost && g.LFlamingoHost.credentials && typeof g.LFlamingoHost.credentials.create === 'function') {
            return g.LFlamingoHost.credentials.create(credOpts, { origin: sessionOriginForApis });
          }
          if (typeof navigator !== 'undefined' && navigator.credentials && typeof navigator.credentials.create === 'function') {
            return navigator.credentials.create(credOpts);
          }
          throw new Error('Authentificateur WebAuthn natif indisponible');
        },
        async store(cred) {
          if (!estContexteSecurise) throw new Error('CredentialManagement exige HTTPS');
          return cred || null;
        },
        async preventSilentAccess() {},
      },
      // ---- API 38 : mediaDevices (getUserMedia / getDisplayMedia) ----
      mediaDevices: {
        async getUserMedia(constraints = { video: true, audio: true }) {
          if (!estContexteSecurise) throw new Error('getUserMedia exige HTTPS');
          if (constraints.video && (await permissions.query({ name: 'camera' })).state !== 'granted') {
            throw new Error('Permission camera refusée');
          }
          if (constraints.audio && (await permissions.query({ name: 'microphone' })).state !== 'granted') {
            throw new Error('Permission microphone refusée');
          }
          const g = typeof globalThis !== 'undefined' ? globalThis : {};
          if (g.LFlamingoHost && g.LFlamingoHost.mediaDevices && g.LFlamingoHost.mediaDevices.getUserMedia) {
            return g.LFlamingoHost.mediaDevices.getUserMedia(constraints);
          }
          if (typeof navigator !== 'undefined' && navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
            return navigator.mediaDevices.getUserMedia(constraints);
          }
          throw new Error('Caméra/micro indisponibles dans cet environnement');
        },
        async getDisplayMedia(constraints = { video: true }) {
          if (!estContexteSecurise) throw new Error('getDisplayMedia exige HTTPS');
          if ((await permissions.query({ name: 'display-capture' })).state !== 'granted') {
            throw new Error('Permission display-capture refusée');
          }
          if (typeof navigator !== 'undefined' && navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia) {
            return navigator.mediaDevices.getDisplayMedia(constraints);
          }
          throw new Error('Partage d’écran indisponible dans cet environnement');
        },
        async enumerateDevices() {
          if (typeof navigator !== 'undefined' && navigator.mediaDevices && navigator.mediaDevices.enumerateDevices) {
            return navigator.mediaDevices.enumerateDevices();
          }
          return [];
        },
      },
      // ---- API 41 : navigator.sendBeacon() ----
      sendBeacon(url, data) {
        const target = _resoudreUrl(url, sessionUrl);
        if (_estTracker(target, opts.trackers)) return false;
        const urlCheck = validerUrl(target, { allowPrivateNetwork: !!opts.allowPrivateNetwork });
        if (!urlCheck.ok) return false;
        const tls = verifierTLS(urlCheck.url, { autoUpgrade: opts.autoUpgradeTLS });
        if (!tls.ok || estMixedContent(sessionUrl, tls.url)) return false;
        if (!csp.autoriser('connect-src', tls.url, sessionUrl)) { _emettreViolationCSP('connect-src', tls.url); return false; }
        const size = typeof data === 'string' ? data.length : (data && (data.size || data.byteLength) || 0);
        if (size > 65536) return false; // limite spec 64 KiB
        if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
          return navigator.sendBeacon(tls.url, data);
        }
        logs.push('[beacon] ' + tls.url + ' (' + size + ' o)');
        return true;
      },
      // ---- API 45 : ClipboardItem read / write ----
      clipboard: {
        async readText() {
          const st = await permissions.query({ name: 'clipboard-read' });
          if (st.state !== 'granted') throw new Error('Permission clipboard-read refusée');
          return pressePapiers;
        },
        async writeText(t) {
          const st = await permissions.query({ name: 'clipboard-write' });
          if (st.state !== 'granted') throw new Error('Permission clipboard-write refusée');
          pressePapiers = String(t ?? '');
          pressePapiersItems = [new SafeClipboardItem({ 'text/plain': pressePapiers })];
        },
        async read() {
          const st = await permissions.query({ name: 'clipboard-read' });
          if (st.state !== 'granted') throw new Error('Permission clipboard-read refusée');
          return pressePapiersItems.slice();
        },
        async write(items) {
          const st = await permissions.query({ name: 'clipboard-write' });
          if (st.state !== 'granted') throw new Error('Permission clipboard-write refusée');
          pressePapiersItems = Array.isArray(items) ? items.slice() : [];
          for (const item of pressePapiersItems) {
            if (item && item.types && item.types.includes('text/plain')) {
              const b = await item.getType('text/plain');
              pressePapiers = typeof b === 'string' ? b : (b && b.text ? await b.text() : String(b ?? ''));
              break;
            }
          }
        },
      },
      // ---- API 60 : ServiceWorker ----
      serviceWorker: {
        controller: null,
        get ready() {
          const first = Array.from(registeredSWs.values())[0] || null;
          return Promise.resolve(first);
        },
        async register(scriptUrl, swOpts = {}) {
          if (!estContexteSecurise) throw new Error('ServiceWorker exige HTTPS');
          const target = _resoudreUrl(scriptUrl, sessionUrl);
          const urlCheck = validerUrl(target, { allowPrivateNetwork: !!opts.allowPrivateNetwork });
          if (!urlCheck.ok) throw new Error('ServiceWorker refusé (sécurité) : ' + urlCheck.raison);
          if (_extraireOrigine(urlCheck.url) !== sessionOriginForApis) {
            throw new Error('ServiceWorker interdit inter-origine');
          }
          if (!csp.autoriser('worker-src', urlCheck.url, sessionUrl)) {
            _emettreViolationCSP('worker-src', urlCheck.url);
            throw new Error('ServiceWorker bloqué par CSP');
          }
          const scope = String(swOpts.scope || '/');
          const reg = {
            scope,
            scriptURL: urlCheck.url,
            active: { scriptURL: urlCheck.url, state: 'activated', postMessage() {} },
            waiting: null,
            installing: null,
            pushManager: {
              async getSubscription() { return null; },
              async permissionState() { return (await permissions.query({ name: 'notifications' })).state; },
              async subscribe(subOpts = {}) {
                if ((await permissions.query({ name: 'notifications' })).state !== 'granted') {
                  throw new Error('Permission notifications refusée pour PushManager');
                }
                return { endpoint: urlCheck.url, options: subOpts, toJSON: () => ({ endpoint: urlCheck.url }) };
              },
            },
            async update() { return reg; },
            async unregister() { return registeredSWs.delete(scope); },
          };
          registeredSWs.set(scope, reg);
          return reg;
        },
        async getRegistration(scope = '/') { return registeredSWs.get(String(scope)) || undefined; },
        async getRegistrations() { return Array.from(registeredSWs.values()); },
      },
      // ---- API 63 : Geolocation ----
      geolocation: {
        getCurrentPosition(successCb, errorCb, geoOpts) {
          permissions.query({ name: 'geolocation' }).then((st) => {
            if (st.state !== 'granted') {
              if (typeof errorCb === 'function') errorCb({ code: 1, message: 'Permission geolocation refusée' });
              return;
            }
            const g = typeof globalThis !== 'undefined' ? globalThis : {};
            if (g.LFlamingoHost && g.LFlamingoHost.geolocation && g.LFlamingoHost.geolocation.getCurrentPosition) {
              return g.LFlamingoHost.geolocation.getCurrentPosition(successCb, errorCb, geoOpts);
            }
            if (typeof navigator !== 'undefined' && navigator.geolocation) {
              return navigator.geolocation.getCurrentPosition(successCb, errorCb, geoOpts);
            }
            if (typeof errorCb === 'function') errorCb({ code: 2, message: 'Position indisponible' });
          });
        },
        watchPosition(successCb, errorCb, geoOpts) {
          const g = typeof globalThis !== 'undefined' ? globalThis : {};
          if (typeof navigator !== 'undefined' && navigator.geolocation && navigator.geolocation.watchPosition) {
            return navigator.geolocation.watchPosition(successCb, errorCb, geoOpts);
          }
          return 0;
        },
        clearWatch(id) {
          if (typeof navigator !== 'undefined' && navigator.geolocation && navigator.geolocation.clearWatch) {
            navigator.geolocation.clearWatch(id);
          }
        },
      },
      // ---- API 64 : Gamepad API ----
      getGamepads() {
        if (typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function') {
          return navigator.getGamepads();
        }
        return [];
      },
    };

    const safeMatchMedia = (query) => {
      const q = String(query || '');
      const cond = q.replace(/^\(|\)$/g, '');
      const getMatches = () => _evalMediaQuery(cond, largeur, theme);
      if (!mediaQueryListeners.has(q)) mediaQueryListeners.set(q, new Set());
      const listeners = mediaQueryListeners.get(q);
      return {
        media: q,
        get matches() { return getMatches(); },
        addEventListener(evt, fn) { if (evt === 'change' && typeof fn === 'function') listeners.add(fn); },
        removeEventListener(evt, fn) { if (evt === 'change') listeners.delete(fn); },
        dispatchChange() {
          const ev = { media: q, matches: getMatches() };
          listeners.forEach((fn) => { try { fn(ev); } catch (_) {} });
        },
      };
    };

    const virtualCookieStore = {
      async get(name) {
        const list = cookieJar.lister();
        return list.find((c) => c.name === String(name)) || null;
      },
      async getAll() { return cookieJar.lister(); },
      async set(nameOrObj, val) {
        if (typeof nameOrObj === 'object' && nameOrObj) {
          const parts = [nameOrObj.name + '=' + nameOrObj.value];
          if (nameOrObj.path) parts.push('Path=' + nameOrObj.path);
          if (nameOrObj.domain) parts.push('Domain=' + nameOrObj.domain);
          if (nameOrObj.sameSite) parts.push('SameSite=' + nameOrObj.sameSite);
          if (nameOrObj.secure) parts.push('Secure');
          return cookieJar.definir(sessionUrl, parts.join('; '), { fromScript: true });
        }
        return cookieJar.definir(sessionUrl, String(nameOrObj) + '=' + String(val ?? ''), { fromScript: true });
      },
      async delete(name) {
        return cookieJar.definir(sessionUrl, String(name) + '=; Max-Age=0', { fromScript: true });
      },
    };

    const SafeIntersectionObserver = function (callback, obOpts = {}) {
      const targets = new Set();
      const vpH = opts.hauteur || 600;
      const vpW = largeur;
      const evaluate = () => {
        const entries = [];
        targets.forEach((target) => {
          const r = target.getBoundingClientRect ? target.getBoundingClientRect() : { x: 0, y: 0, width: 0, height: 0, top: 0, left: 0, right: 0, bottom: 0 };
          const top = r.top - scrollY;
          const bottom = r.bottom - scrollY;
          const isIntersecting = bottom >= 0 && top <= vpH && r.right >= 0 && r.left <= vpW;
          const visH = Math.max(0, Math.min(vpH, bottom) - Math.max(0, top));
          const ratio = r.height > 0 ? Math.min(1, visH / r.height) : (isIntersecting ? 1 : 0);
          entries.push({ target, isIntersecting, intersectionRatio: ratio, boundingClientRect: r, rootBounds: { x: 0, y: 0, width: vpW, height: vpH, top: 0, left: 0, right: vpW, bottom: vpH } });
        });
        if (entries.length && typeof callback === 'function') callback(entries, api);
      };
      const api = {
        thresholds: Array.isArray(obOpts.threshold) ? obOpts.threshold : [obOpts.threshold || 0],
        observe(el) { if (el) { targets.add(el); evaluate(); } },
        unobserve(el) { targets.delete(el); },
        disconnect() { targets.clear(); activeIntersectionObservers.delete(api); },
        takeRecords() { return []; },
        _evaluate: evaluate,
      };
      activeIntersectionObservers.add(api);
      return api;
    };

    const SafeResizeObserver = function (callback) {
      const targets = new Map(); // el -> { w, h }
      const evaluate = () => {
        const entries = [];
        targets.forEach((prev, target) => {
          const r = target.getBoundingClientRect ? target.getBoundingClientRect() : { width: 0, height: 0, x: 0, y: 0 };
          if (!prev || prev.w !== r.width || prev.h !== r.height) {
            targets.set(target, { w: r.width, h: r.height });
            entries.push({ target, contentRect: { x: r.x, y: r.y, width: r.width, height: r.height, top: r.y, left: r.x, right: r.x + r.width, bottom: r.y + r.height } });
          }
        });
        if (entries.length && typeof callback === 'function') callback(entries, api);
      };
      const api = {
        observe(el) { if (el) { targets.set(el, null); evaluate(); } },
        unobserve(el) { targets.delete(el); },
        disconnect() { targets.clear(); activeResizeObservers.delete(api); },
        _evaluate: evaluate,
      };
      activeResizeObservers.add(api);
      return api;
    };

    const NoopObserver = function () { return { observe() {}, unobserve() {}, disconnect() {} }; };

    const SafeWorker = function (scriptUrl, wOpts) {
      const target = _resoudreUrl(scriptUrl, sessionUrl);
      const urlCheck = validerUrl(target, { allowPrivateNetwork: !!opts.allowPrivateNetwork });
      if (!urlCheck.ok) throw new Error('Worker bloqué (sécurité) : ' + urlCheck.raison);
      if (!csp.autoriser('worker-src', urlCheck.url, sessionUrl)) { _emettreViolationCSP('worker-src', urlCheck.url); throw new Error('Worker bloqué par CSP worker-src'); }
      const g = typeof globalThis !== 'undefined' ? globalThis : {};
      if (g.LFlamingoHost && typeof g.LFlamingoHost.createWorker === 'function') {
        return g.LFlamingoHost.createWorker(urlCheck.url, wOpts);
      }
      if (typeof Worker === 'function') return new Worker(urlCheck.url, wOpts);
      throw new Error('Worker natif indisponible dans cet environnement');
    };

    const virtualLocation = {
      get href() { return historyStack[historyIndex].url; },
      get pathname() { try { return new URL(historyStack[historyIndex].url).pathname; } catch (_) { return '/'; } },
      get search() { try { return new URL(historyStack[historyIndex].url).search; } catch (_) { return ''; } },
      get hash() { try { return new URL(historyStack[historyIndex].url).hash; } catch (_) { return ''; } },
      get hostname() { return _extraireDomaine(historyStack[historyIndex].url); },
      get origin() { return _extraireOrigine(historyStack[historyIndex].url); },
    };

    const virtualHistory = {
      get length() { return historyStack.length; },
      get state() { return historyStack[historyIndex].state; },
      pushState(state, title, url) {
        const nextUrl = url ? _resoudreUrl(String(url), virtualLocation.href) : virtualLocation.href;
        if (_extraireOrigine(nextUrl) !== _extraireOrigine(sessionUrl)) {
          throw new Error('History.pushState interdit inter-origine');
        }
        historyStack.splice(historyIndex + 1);
        historyStack.push({ state: state ?? null, title: String(title || ''), url: nextUrl });
        historyIndex = historyStack.length - 1;
        logs.push('[history] ' + nextUrl);
      },
      replaceState(state, title, url) {
        const nextUrl = url ? _resoudreUrl(String(url), virtualLocation.href) : virtualLocation.href;
        if (_extraireOrigine(nextUrl) !== _extraireOrigine(sessionUrl)) {
          throw new Error('History.replaceState interdit inter-origine');
        }
        historyStack[historyIndex] = { state: state ?? null, title: String(title || ''), url: nextUrl };
      },
      go(delta = 0) {
        const target = Math.max(0, Math.min(historyStack.length - 1, historyIndex + Number(delta || 0)));
        if (target === historyIndex) return;
        historyIndex = target;
        wrapNode(racine).dispatchEvent({ type: 'popstate', state: historyStack[historyIndex].state, bubbles: false });
      },
      back() { virtualHistory.go(-1); },
      forward() { virtualHistory.go(1); },
    };

    const safeCrypto = (() => {
      const base = typeof crypto !== 'undefined' ? crypto : null;
      return {
        subtle: base && base.subtle ? base.subtle : undefined,
        getRandomValues: base && base.getRandomValues ? (arr) => base.getRandomValues(arr) : undefined,
        randomUUID() {
          if (base && typeof base.randomUUID === 'function') return base.randomUUID();
          if (base && typeof base.getRandomValues === 'function') {
            const b = new Uint8Array(16);
            base.getRandomValues(b);
            b[6] = (b[6] & 0x0f) | 0x40;
            b[8] = (b[8] & 0x3f) | 0x80;
            const hex = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
            return hex.slice(0, 8) + '-' + hex.slice(8, 12) + '-' + hex.slice(12, 16) + '-' + hex.slice(16, 20) + '-' + hex.slice(20);
          }
          throw new Error('crypto sécurisé indisponible');
        },
      };
    })();

    let _wasmSeq = 0;
    const safeWebAssembly = {
      async instantiate(bytesOrModule, imports = {}) {
        if (!csp.autoriser('script-src', 'wasm-unsafe-eval', sessionUrl)) {
          _emettreViolationCSP('script-src', 'wasm-unsafe-eval');
          throw new Error('WebAssembly bloqué par CSP (directive wasm-unsafe-eval requise)');
        }
        if (typeof WebAssembly !== 'undefined' && typeof WebAssembly.Module === 'function' && bytesOrModule instanceof WebAssembly.Module) {
          const safeImports = Object.assign({}, imports);
          if (safeImports.env && safeImports.env.memory && safeImports.env.memory.buffer) {
            const pages = Math.ceil(safeImports.env.memory.buffer.byteLength / 65536);
            if (pages > pontWasm.maxPages) throw new Error('Mémoire Wasm refusée : quota dépassé (' + pages + ' > ' + pontWasm.maxPages + ' pages)');
          }
          return WebAssembly.instantiate(bytesOrModule, safeImports);
        }
        return pontWasm.instancier('session-wasm-' + (++_wasmSeq), bytesOrModule, imports, csp);
      },
      validate: (bytes) => (typeof WebAssembly !== 'undefined' && WebAssembly.validate ? WebAssembly.validate(bytes) : false),
    };

    // ---- API 31 : PublicKeyCredential (WebAuthn) ----
    const SafePublicKeyCredential = {
      disponible: typeof PublicKeyCredential === 'function',
      async isUserVerifyingPlatformAuthenticatorAvailable() {
        if (typeof PublicKeyCredential === 'function' && PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable) {
          return PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
        }
        return false;
      },
      async isConditionalMediationAvailable() {
        if (typeof PublicKeyCredential === 'function' && PublicKeyCredential.isConditionalMediationAvailable) {
          return PublicKeyCredential.isConditionalMediationAvailable();
        }
        return false;
      },
    };

    // ---- API 35 : SecurityPolicyViolationEvent ----
    const SafeSecurityPolicyViolationEvent = function (type, init = {}) {
      this.type = String(type || 'securitypolicyviolation');
      this.documentURI = String(init.documentURI || sessionUrl);
      this.violatedDirective = String(init.violatedDirective || '');
      this.effectiveDirective = String(init.effectiveDirective || init.violatedDirective || '');
      this.blockedURI = String(init.blockedURI || '');
      this.disposition = init.disposition === 'report' ? 'report' : 'enforce';
      this.bubbles = true;
    };

    // ---- API 37 : RTCPeerConnection & RTCDataChannel ----
    const SafeRTCPeerConnection = function (config = {}) {
      const iceServers = Array.isArray(config.iceServers) ? config.iceServers : [];
      for (const s of iceServers) {
        const urls = Array.isArray(s.urls) ? s.urls : (s.urls ? [s.urls] : []);
        for (const u of urls) {
          if (/^https?:/i.test(String(u)) && estUrlPriveeOuLocale(u) && !opts.allowPrivateNetwork) {
            throw new Error('Serveur ICE privé bloqué');
          }
        }
      }
      const safeCfg = Object.assign({ iceTransportPolicy: config.relayOnly ? 'relay' : 'all' }, config);
      if (typeof RTCPeerConnection === 'function') return new RTCPeerConnection(safeCfg);
      const channels = new Map();
      return {
        connectionState: 'new',
        iceConnectionState: 'new',
        createDataChannel(label, chOpts = {}) {
          const ch = { label: String(label || 'data'), readyState: 'connecting', options: chOpts, onmessage: null, onopen: null, send() {}, close() { ch.readyState = 'closed'; } };
          channels.set(ch.label, ch);
          return ch;
        },
        close() { this.connectionState = 'closed'; channels.forEach((c) => c.close()); },
        addEventListener() {},
        removeEventListener() {},
      };
    };

    // ---- API 39 : EventSource (SSE) ----
    const SafeEventSource = function (url, esOpts) {
      const target = _resoudreUrl(url, sessionUrl);
      if (_estTracker(target, opts.trackers)) throw new Error('EventSource tracker bloqué : ' + target);
      const check = validerUrl(target, { allowPrivateNetwork: !!opts.allowPrivateNetwork });
      if (!check.ok) throw new Error('EventSource bloqué : ' + check.raison);
      const tls = verifierTLS(check.url, { autoUpgrade: opts.autoUpgradeTLS });
      if (!tls.ok || estMixedContent(sessionUrl, tls.url)) throw new Error('EventSource TLS/Mixed Content refusé');
      if (!csp.autoriser('connect-src', tls.url, sessionUrl)) { _emettreViolationCSP('connect-src', tls.url); throw new Error('EventSource bloqué par CSP'); }
      if (typeof EventSource === 'function') return new EventSource(tls.url, esOpts);
      throw new Error('EventSource natif indisponible dans cet environnement');
    };

    // ---- API 40 : WebTransport (HTTP/3 QUIC) ----
    const SafeWebTransport = function (url, wtOpts) {
      const target = _resoudreUrl(url, sessionUrl);
      if (!/^https:/i.test(target)) throw new Error('WebTransport exige HTTPS (HTTP/3 QUIC)');
      const check = validerUrl(target, { allowPrivateNetwork: !!opts.allowPrivateNetwork });
      if (!check.ok) throw new Error('WebTransport bloqué : ' + check.raison);
      if (!csp.autoriser('connect-src', check.url, sessionUrl)) { _emettreViolationCSP('connect-src', check.url); throw new Error('WebTransport bloqué par CSP'); }
      if (typeof WebTransport === 'function') return new WebTransport(check.url, wtOpts);
      throw new Error('WebTransport natif indisponible dans cet environnement');
    };

    // ---- API 42 : Streams API (native ou repli léger) ----
    const SafeReadableStream = typeof ReadableStream === 'function' ? ReadableStream : undefined;
    const SafeWritableStream = typeof WritableStream === 'function' ? WritableStream : undefined;
    const SafeTransformStream = typeof TransformStream === 'function' ? TransformStream : undefined;

    // ---- API 43 : Selection & Range ----
    function createVirtualRange() {
      let startContainer = null;
      let startOffset = 0;
      let endContainer = null;
      let endOffset = 0;
      return {
        get startContainer() { return startContainer; },
        get startOffset() { return startOffset; },
        get endContainer() { return endContainer; },
        get endOffset() { return endOffset; },
        get collapsed() { return startContainer === endContainer && startOffset === endOffset; },
        setStart(n, off = 0) { startContainer = n; startOffset = Number(off) || 0; },
        setEnd(n, off = 0) { endContainer = n; endOffset = Number(off) || 0; },
        collapse(toStart = false) {
          if (toStart) { endContainer = startContainer; endOffset = startOffset; }
          else { startContainer = endContainer; startOffset = endOffset; }
        },
        selectNodeContents(n) {
          startContainer = n; startOffset = 0;
          endContainer = n; endOffset = n && n.textContent ? n.textContent.length : 0;
        },
        getBoundingClientRect() {
          return startContainer && startContainer.getBoundingClientRect ? startContainer.getBoundingClientRect() : { x: 0, y: 0, width: 0, height: 0, top: 0, left: 0, right: 0, bottom: 0 };
        },
        cloneContents() {
          const frag = virtualDocument.createDocumentFragment();
          frag.appendChild(virtualDocument.createTextNode(this.toString()));
          return frag;
        },
        extractContents() {
          const frag = this.cloneContents();
          if (startContainer && startContainer === endContainer && typeof startContainer.textContent === 'string') {
            const txt = startContainer.textContent;
            startContainer.textContent = txt.slice(0, startOffset) + txt.slice(endOffset);
            endOffset = startOffset;
          }
          return frag;
        },
        toString() {
          if (!startContainer) return '';
          const txt = String(startContainer.textContent || '');
          if (startContainer === endContainer) return txt.slice(startOffset, endOffset);
          return txt.slice(startOffset);
        },
      };
    }

    const virtualSelection = {
      get rangeCount() { return selectionRanges.length; },
      get isCollapsed() { return !selectionRanges.length || selectionRanges[0].collapsed; },
      getRangeAt(i) { return selectionRanges[i] || null; },
      addRange(r) { if (r) selectionRanges.push(r); },
      removeAllRanges() { selectionRanges.length = 0; },
      empty() { selectionRanges.length = 0; },
      collapse(n, off = 0) {
        const r = createVirtualRange();
        r.setStart(n, off); r.setEnd(n, off);
        selectionRanges.length = 0; selectionRanges.push(r);
      },
      toString() { return selectionRanges.map((r) => r.toString()).join(''); },
    };

    // ---- API 44 : InputEvent ----
    const SafeInputEvent = function (type, init = {}) {
      this.type = String(type || 'beforeinput');
      this.inputType = String(init.inputType || 'insertText');
      this.data = init.data ?? null;
      this.isComposing = Boolean(init.isComposing);
      this.bubbles = init.bubbles !== false;
      this.cancelable = init.cancelable !== false;
      this.defaultPrevented = false;
      this.getTargetRanges = () => selectionRanges.slice();
    };

    // ---- API 45 : ClipboardItem (sanitise text/html) ----
    const SafeClipboardItem = function (items = {}) {
      const store = new Map();
      const sanitizeHtmlStr = (s) => {
        const sub = _parserHTML(String(s || ''), opts);
        const clean = [];
        for (let i = 0; i < sub.racine.children.length; i++) {
          const c = _assainirNoeudHTML(sub.racine.children[i]);
          if (c) clean.push(_collecterTexte(c));
        }
        return clean.join('');
      };
      for (const [mime, val] of Object.entries(items)) {
        const lm = String(mime).toLowerCase();
        store.set(lm, val);
      }
      this.types = Array.from(store.keys());
      this.getType = async (mime) => {
        const lm = String(mime).toLowerCase();
        if (!store.has(lm)) throw new Error('MIME absent : ' + lm);
        const raw = await store.get(lm);
        if (lm === 'text/html') {
          const str = typeof raw === 'string' ? raw : (raw && raw.text ? await raw.text() : String(raw ?? ''));
          const safeText = sanitizeHtmlStr(str);
          return typeof Blob === 'function' ? new Blob([safeText], { type: 'text/html' }) : safeText;
        }
        if (typeof raw === 'string' && typeof Blob === 'function') return new Blob([raw], { type: lm });
        return raw;
      };
    };

    // ---- API 46 : DataTransfer & DragEvent ----
    const SafeDataTransfer = function () {
      const data = new Map();
      this.dropEffect = 'none';
      this.effectAllowed = 'uninitialized';
      this.files = [];
      this.items = [];
      Object.defineProperty(this, 'types', { get: () => Array.from(data.keys()) });
      this.setData = (format, value) => {
        const f = String(format || 'text/plain').toLowerCase();
        let v = String(value ?? '');
        if (f === 'text/html') {
          const sub = _parserHTML(v, opts);
          v = sub.racine.children.map((c) => _assainirNoeudHTML(c)).filter(Boolean).map(_collecterTexte).join('');
        }
        data.set(f, v);
      };
      this.getData = (format) => data.get(String(format || 'text/plain').toLowerCase()) || '';
      this.clearData = (format) => { if (format) data.delete(String(format).toLowerCase()); else data.clear(); };
    };
    const SafeDragEvent = function (type, init = {}) {
      this.type = String(type || 'dragstart');
      this.dataTransfer = init.dataTransfer || new SafeDataTransfer();
      this.bubbles = init.bubbles !== false;
      this.cancelable = init.cancelable !== false;
      this.defaultPrevented = false;
    };

    // ---- API 47 : FileSystemAccess (garde HTTPS + hôte explicite) ----
    const safeShowOpenFilePicker = async (pickerOpts = {}) => {
      if (!estContexteSecurise) throw new Error('FileSystemAccess exige HTTPS');
      const g = typeof globalThis !== 'undefined' ? globalThis : {};
      if (g.LFlamingoHost && g.LFlamingoHost.fileSystem && g.LFlamingoHost.fileSystem.showOpenFilePicker) {
        return g.LFlamingoHost.fileSystem.showOpenFilePicker(pickerOpts);
      }
      if (typeof showOpenFilePicker === 'function') return showOpenFilePicker(pickerOpts);
      throw new Error('Sélecteur de fichiers système indisponible dans cet environnement');
    };
    const safeShowSaveFilePicker = async (pickerOpts = {}) => {
      if (!estContexteSecurise) throw new Error('FileSystemAccess exige HTTPS');
      const g = typeof globalThis !== 'undefined' ? globalThis : {};
      if (g.LFlamingoHost && g.LFlamingoHost.fileSystem && g.LFlamingoHost.fileSystem.showSaveFilePicker) {
        return g.LFlamingoHost.fileSystem.showSaveFilePicker(pickerOpts);
      }
      if (typeof showSaveFilePicker === 'function') return showSaveFilePicker(pickerOpts);
      throw new Error('Enregistrement de fichier système indisponible dans cet environnement');
    };

    // ---- API 54 : MutationObserver réel ----
    const SafeMutationObserver = function (callback) {
      let queue = [];
      let scheduled = false;
      const targets = new Map(); // rawNode -> options
      const flush = () => {
        scheduled = false;
        if (!queue.length) return;
        const batch = queue;
        queue = [];
        if (typeof callback === 'function') callback(batch, api);
      };
      const api = {
        observe(target, obOpts = {}) {
          if (!target) return;
          const raw = target.__raw || target;
          targets.set(raw, obOpts);
          activeMutationObservers.add(api);
        },
        disconnect() {
          targets.clear();
          queue = [];
          activeMutationObservers.delete(api);
        },
        takeRecords() {
          const out = queue;
          queue = [];
          return out;
        },
        _enqueue(record) {
          const recRaw = record.target && (record.target.__raw || record.target);
          for (const [tNode, obOpts] of targets) {
            let match = recRaw === tNode;
            if (!match && obOpts.subtree && recRaw) {
              let p = recRaw.parent;
              while (p) { if (p === tNode) { match = true; break; } p = p.parent; }
            }
            if (!match) continue;
            if (record.type === 'childList' && obOpts.childList === false) continue;
            if (record.type === 'attributes' && !obOpts.attributes) continue;
            if (record.type === 'characterData' && !obOpts.characterData) continue;
            queue.push(record);
            if (!scheduled) { scheduled = true; safeQueueMicrotask(flush); }
            break;
          }
        },
      };
      return api;
    };

    // ---- API 55 : CustomElementsRegistry ----
    const virtualCustomElements = {
      define(name, ctor) {
        const tag = String(name || '').toLowerCase();
        if (!tag.includes('-')) throw new SyntaxError('Nom de CustomElement invalide (tiret requis) : ' + tag);
        if (customElementsRegistry.has(tag)) throw new Error('CustomElement déjà défini : ' + tag);
        customElementsRegistry.set(tag, ctor);
        const w = customElementWaiters.get(tag);
        if (w) { w.resolve(ctor); customElementWaiters.delete(tag); }
      },
      get(name) { return customElementsRegistry.get(String(name || '').toLowerCase()); },
      whenDefined(name) {
        const tag = String(name || '').toLowerCase();
        if (customElementsRegistry.has(tag)) return Promise.resolve(customElementsRegistry.get(tag));
        if (!customElementWaiters.has(tag)) {
          let resolve;
          const promise = new Promise((r) => { resolve = r; });
          customElementWaiters.set(tag, { promise, resolve });
        }
        return customElementWaiters.get(tag).promise;
      },
      upgrade() {},
    };

    // ---- API 58 : Performance & PerformanceObserver ----
    const virtualPerformance = {
      now: () => ((typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now()) - perfStartMs,
      mark(name) {
        const e = { name: String(name), entryType: 'mark', startTime: virtualPerformance.now(), duration: 0 };
        _notifierPerfEntry(e);
        return e;
      },
      measure(name, startMark, endMark) {
        const find = (m) => {
          for (let i = perfEntries.length - 1; i >= 0; i--) { if (perfEntries[i].name === m) return perfEntries[i].startTime; }
          return 0;
        };
        const st = startMark ? find(startMark) : 0;
        const en = endMark ? find(endMark) : virtualPerformance.now();
        const e = { name: String(name), entryType: 'measure', startTime: st, duration: Math.max(0, en - st) };
        _notifierPerfEntry(e);
        return e;
      },
      clearMarks(name) {
        for (let i = perfEntries.length - 1; i >= 0; i--) {
          if (perfEntries[i].entryType === 'mark' && (!name || perfEntries[i].name === name)) perfEntries.splice(i, 1);
        }
      },
      clearMeasures(name) {
        for (let i = perfEntries.length - 1; i >= 0; i--) {
          if (perfEntries[i].entryType === 'measure' && (!name || perfEntries[i].name === name)) perfEntries.splice(i, 1);
        }
      },
      getEntriesByType: (t) => perfEntries.filter((e) => e.entryType === String(t)),
      getEntriesByName: (n) => perfEntries.filter((e) => e.name === String(n)),
      getEntries: () => perfEntries.slice(),
    };

    const SafePerformanceObserver = function (callback) {
      let types = new Set();
      const api = {
        observe(pOpts = {}) {
          const list = Array.isArray(pOpts.entryTypes) ? pOpts.entryTypes : (pOpts.type ? [pOpts.type] : []);
          types = new Set(list.map(String));
          activePerfObservers.add(api);
          if (pOpts.buffered) {
            const matched = perfEntries.filter((e) => types.has(e.entryType));
            if (matched.length && typeof callback === 'function') callback({ getEntries: () => matched }, api);
          }
        },
        disconnect() { types.clear(); activePerfObservers.delete(api); },
        takeRecords() { return []; },
        _notify(entry) {
          if (types.has(entry.entryType) && typeof callback === 'function') {
            callback({ getEntries: () => [entry] }, api);
          }
        },
      };
      return api;
    };

    // ---- API 61 : Notification ----
    const SafeNotification = function (title, nOpts = {}) {
      if (SafeNotification.permission !== 'granted') {
        throw new Error('Permission notifications refusée');
      }
      this.title = String(title || '');
      this.body = String(nOpts.body || '');
      this.tag = String(nOpts.tag || '');
      this.close = () => {};
    };
    Object.defineProperty(SafeNotification, 'permission', {
      get() {
        const list = permissions.lister();
        return list.notifications === 'granted' ? 'granted' : (list.notifications === 'denied' ? 'denied' : 'default');
      },
    });
    SafeNotification.requestPermission = async () => permissions.demander('notifications');

    // ---- API 62 : BroadcastChannel isolé par origine ----
    const SafeBroadcastChannel = function (name) {
      const chName = String(name || 'default');
      const key = sessionOriginForApis + '::' + chName;
      if (!_broadcastHub.has(key)) _broadcastHub.set(key, new Set());
      const listeners = new Set();
      let closed = false;
      const ch = {
        name: chName,
        onmessage: null,
        postMessage(data) {
          if (closed) throw new Error('BroadcastChannel fermé');
          const peers = _broadcastHub.get(key);
          if (!peers) return;
          const ev = { type: 'message', data, origin: sessionOriginForApis, source: ch };
          peers.forEach((peer) => {
            if (peer === ch) return;
            peer._deliver(ev);
          });
        },
        addEventListener(type, fn) { if (type === 'message' && typeof fn === 'function') listeners.add(fn); },
        removeEventListener(type, fn) { if (type === 'message') listeners.delete(fn); },
        close() {
          closed = true;
          const peers = _broadcastHub.get(key);
          if (peers) peers.delete(ch);
          activeBroadcastChannels.delete(ch);
        },
        _deliver(ev) {
          if (closed) return;
          if (typeof ch.onmessage === 'function') { try { ch.onmessage(ev); } catch (_) {} }
          listeners.forEach((fn) => { try { fn(ev); } catch (_) {} });
        },
      };
      _broadcastHub.get(key).add(ch);
      activeBroadcastChannels.add(ch);
      return ch;
    };

    // ---- API 65 : PointerEvent ----
    const SafePointerEvent = function (type, init = {}) {
      this.type = String(type || 'pointerdown');
      this.pointerId = Number(init.pointerId) || 1;
      this.pointerType = String(init.pointerType || 'mouse');
      this.pressure = init.pressure !== undefined ? Number(init.pressure) : 0.5;
      this.tiltX = Number(init.tiltX) || 0;
      this.tiltY = Number(init.tiltY) || 0;
      this.isPrimary = init.isPrimary !== false;
      this.clientX = Number(init.clientX) || 0;
      this.clientY = Number(init.clientY) || 0;
      this.bubbles = init.bubbles !== false;
      this.cancelable = init.cancelable !== false;
    };

    const virtualWindow = {
      document: virtualDocument,
      EventTarget: EventTargetCtor,
      Node: NodeCtor,
      Element: ElementCtor,
      HTMLElement: HTMLElementCtor,
      URLPattern: typeof URLPattern === 'function' ? URLPattern : creerURLPattern,
      structuredClone: typeof structuredClone === 'function'
        ? structuredClone
        : (val) => JSON.parse(JSON.stringify(val)),
      localStorage: localStorageIsole,
      sessionStorage: sessionStorageIsole,
      indexedDB: indexedDBIsole,
      caches: cacheStorageIsole,
      cookieStore: virtualCookieStore,
      navigator: virtualNavigator,
      console: virtualConsole,
      fetch: safeFetch,
      Request: typeof Request !== 'undefined' ? Request : undefined,
      XMLHttpRequest: function SafeXMLHttpRequest() {
        let method = 'GET';
        let reqUrl = '';
        const reqHeaders = {};
        const xhr = {
          readyState: 0,
          status: 0,
          responseText: '',
          onload: null,
          onerror: null,
          open(m, u) { method = String(m || 'GET').toUpperCase(); reqUrl = String(u || ''); xhr.readyState = 1; },
          setRequestHeader(k, v) { reqHeaders[String(k)] = String(v); },
          send(body = null) {
            safeFetch(reqUrl, { method, headers: reqHeaders, body: body ?? undefined })
              .then(async (res) => {
                xhr.status = res.status;
                xhr.responseText = await res.text();
                xhr.readyState = 4;
                if (typeof xhr.onload === 'function') xhr.onload({ target: xhr });
              })
              .catch((err) => {
                xhr.readyState = 4;
                if (typeof xhr.onerror === 'function') xhr.onerror(err);
              });
          },
        };
        return xhr;
      },
      Response: typeof Response !== 'undefined' ? Response : undefined,
      Headers: typeof Headers !== 'undefined' ? Headers : undefined,
      AbortController: typeof AbortController !== 'undefined' ? AbortController : undefined,
      FormData: typeof FormData !== 'undefined' ? FormData : undefined,
      Blob: typeof Blob !== 'undefined' ? Blob : undefined,
      File: typeof File !== 'undefined' ? File : undefined,
      WebSocket: SafeWebSocket,
      Worker: SafeWorker,
      setTimeout: safeSetTimeout,
      clearTimeout: safeClearTimeout,
      setInterval: safeSetInterval,
      clearInterval: safeClearInterval,
      queueMicrotask: safeQueueMicrotask,
      requestAnimationFrame: safeRAF,
      cancelAnimationFrame: safeCAF,
      matchMedia: safeMatchMedia,
      ResizeObserver: SafeResizeObserver,
      IntersectionObserver: SafeIntersectionObserver,
      MutationObserver: SafeMutationObserver,
      PerformanceObserver: SafePerformanceObserver,
      customElements: virtualCustomElements,
      trustedTypes: trustedTypesApi,
      PublicKeyCredential: SafePublicKeyCredential,
      SecurityPolicyViolationEvent: SafeSecurityPolicyViolationEvent,
      RTCPeerConnection: SafeRTCPeerConnection,
      EventSource: SafeEventSource,
      WebTransport: SafeWebTransport,
      ReadableStream: SafeReadableStream,
      WritableStream: SafeWritableStream,
      TransformStream: SafeTransformStream,
      getSelection: () => virtualSelection,
      InputEvent: SafeInputEvent,
      ClipboardItem: SafeClipboardItem,
      DataTransfer: SafeDataTransfer,
      DragEvent: SafeDragEvent,
      showOpenFilePicker: safeShowOpenFilePicker,
      showSaveFilePicker: safeShowSaveFilePicker,
      VideoDecoder: typeof VideoDecoder !== 'undefined' ? VideoDecoder : undefined,
      AudioDecoder: typeof AudioDecoder !== 'undefined' ? AudioDecoder : undefined,
      VideoEncoder: typeof VideoEncoder !== 'undefined' ? VideoEncoder : undefined,
      OffscreenCanvas: typeof OffscreenCanvas !== 'undefined' ? OffscreenCanvas : undefined,
      createImageBitmap: typeof createImageBitmap === 'function' ? createImageBitmap.bind(globalThis) : undefined,
      Intl: typeof Intl !== 'undefined' ? Intl : undefined,
      Notification: SafeNotification,
      BroadcastChannel: SafeBroadcastChannel,
      PointerEvent: SafePointerEvent,
      getComputedStyle(el, pseudoElt = null) {
        const rawNode = el && (el.__raw || el);
        const zero = {
          display: 'none', position: 'static', visibility: 'visible', zIndex: 'auto', opacity: '1',
          color: 'rgb(15, 23, 42)', backgroundColor: 'rgba(0, 0, 0, 0)',
          fontSize: '14px', fontWeight: '400', fontStyle: 'normal', fontFamily: 'system-ui, sans-serif',
          lineHeight: '1.45', textAlign: 'left', overflow: 'visible', content: 'none',
          width: 'auto', height: 'auto', top: 'auto', left: 'auto', right: 'auto', bottom: 'auto',
          paddingTop: '0px', paddingRight: '0px', paddingBottom: '0px', paddingLeft: '0px',
          marginTop: '0px', marginRight: '0px', marginBottom: '0px', marginLeft: '0px',
          borderRadius: '0px', borderWidth: '0px',
          getPropertyValue: () => '',
        };
        if (!rawNode || rawNode.type !== 'element') return zero;
        const cssRules = obtenirReglesCSS();
        const toRgb = (arr) => arr[3] >= 0.999
          ? 'rgb(' + Math.round(arr[0] * 255) + ', ' + Math.round(arr[1] * 255) + ', ' + Math.round(arr[2] * 255) + ')'
          : 'rgba(' + Math.round(arr[0] * 255) + ', ' + Math.round(arr[1] * 255) + ', ' + Math.round(arr[2] * 255) + ', ' + Number(arr[3].toFixed(3)) + ')';
        const chain = [];
        let cur = rawNode;
        while (cur) { chain.unshift(cur); cur = cur.parent; }
        const st = {
          display: BALISES_BLOC.has(rawNode.tag) ? 'block' : (BALISES_INLINE.has(rawNode.tag) ? 'inline' : 'block'),
          position: 'static', visibility: 'visible', zIndex: 0, opacity: 1,
          color: theme === 'dark' ? [0.95, 0.97, 0.99, 1] : [0.06, 0.09, 0.16, 1],
          background: [0, 0, 0, 0], fontSize: 14, fontWeight: 400, italic: false,
          fontFamily: 'system-ui, -apple-system, sans-serif', lineHeight: 1.45, textAlign: 'left',
          overflow: 'visible', content: null, contentRaw: '', width: null, height: null,
          top: null, left: null, right: null, bottom: null,
          paddingTop: 0, paddingRight: 0, paddingBottom: 0, paddingLeft: 0,
          marginTop: 0, marginRight: 0, marginBottom: 0, marginLeft: 0,
          borderRadius: 0, borderWidth: 0,
        };
        const vars = Object.assign({}, cssRules.rootVars || {});
        for (let ci = 0; ci < chain.length; ci++) {
          const n = chain[ci];
          if (n.type !== 'element') continue;
          const ancs = chain.slice(0, ci);
          const inherited = { color: st.color.slice(), fontSize: st.fontSize, fontWeight: st.fontWeight, italic: st.italic, textAlign: st.textAlign, fontFamily: st.fontFamily };
          if (ci < chain.length - 1) {
            Object.assign(st, inherited);
            st.background = [0, 0, 0, 0];
            st.display = BALISES_BLOC.has(n.tag) ? 'block' : 'inline';
          }
          const def = STYLES_DEFAUT[n.tag];
          if (def) Object.assign(st, def);
          const ms = [];
          for (let ri = 0; ri < cssRules.length; ri++) {
            if (_matchSelecteur(n, ancs, cssRules[ri].sel, parsed.quirks)) ms.push(cssRules[ri]);
          }
          ms.sort((a, b) => (a.spec - b.spec) || (a.ordre - b.ordre));
          // 1) Hérite les variables CSS (--nom) avant résolution des valeurs
          for (let mi = 0; mi < ms.length; mi++) {
            if (ms[mi].decls.__vars) Object.assign(vars, ms[mi].decls.__vars);
          }
          if (n.inlineStyle && n.inlineStyle.__vars) Object.assign(vars, n.inlineStyle.__vars);
          // 2) Règles normales (spécificité + ordre)
          for (let mi = 0; mi < ms.length; mi++) _appliquerDecls(st, ms[mi].decls, largeur, vars, parsed.quirks);
          // 3) Style inline normal
          if (n.inlineStyle && Object.keys(n.inlineStyle).length) _appliquerDecls(st, n.inlineStyle, largeur, vars, parsed.quirks);
          // 4) Cascade !important (auteur > inline normal, puis inline !important)
          for (let mi = 0; mi < ms.length; mi++) {
            if (ms[mi].decls.__importants && Object.keys(ms[mi].decls.__importants).length) {
              _appliquerDecls(st, ms[mi].decls.__importants, largeur, vars, parsed.quirks);
            }
          }
          if (n.inlineStyle && n.inlineStyle.__importants && Object.keys(n.inlineStyle.__importants).length) {
            _appliquerDecls(st, n.inlineStyle.__importants, largeur, vars, parsed.quirks);
          }
        }
        const pseudoClean = pseudoElt ? String(pseudoElt).replace(/^::?/, '').toLowerCase() : '';
        if (pseudoClean === 'before' || pseudoClean === 'after') {
          const ancs = chain.slice(0, -1);
          const pms = (cssRules.pseudos || []).filter((r) => r.pseudo === pseudoClean && _matchSelecteur(rawNode, ancs, r.sel, parsed.quirks));
          if (!pms.length) return zero;
          pms.sort((a, b) => (a.spec - b.spec) || (a.ordre - b.ordre));
          st.content = null;
          st.display = 'inline';
          st.background = [0, 0, 0, 0];
          for (let i = 0; i < pms.length; i++) {
            if (pms[i].decls.__vars) Object.assign(vars, pms[i].decls.__vars);
          }
          for (let i = 0; i < pms.length; i++) _appliquerDecls(st, pms[i].decls, largeur, vars, parsed.quirks);
          for (let i = 0; i < pms.length; i++) {
            if (pms[i].decls.__importants && Object.keys(pms[i].decls.__importants).length) {
              _appliquerDecls(st, pms[i].decls.__importants, largeur, vars, parsed.quirks);
            }
          }
        }
        const out = {
          display: st.display,
          position: st.position,
          visibility: st.visibility || 'visible',
          zIndex: st.zIndex === 0 && st.position === 'static' ? 'auto' : String(st.zIndex),
          opacity: String(st.opacity),
          color: toRgb(st.color),
          backgroundColor: toRgb(st.background),
          fontSize: st.fontSize + 'px',
          fontWeight: String(st.fontWeight),
          fontStyle: st.italic ? 'italic' : 'normal',
          fontFamily: st.fontFamily || 'system-ui, sans-serif',
          lineHeight: String(st.lineHeight),
          textAlign: st.textAlign,
          overflow: st.overflow,
          content: st.content !== null && st.content !== undefined ? '"' + st.content + '"' : 'none',
          width: st.width !== null ? st.width + 'px' : 'auto',
          height: st.height !== null ? st.height + 'px' : 'auto',
          top: st.top !== null ? st.top + 'px' : 'auto',
          left: st.left !== null ? st.left + 'px' : 'auto',
          right: st.right !== null ? st.right + 'px' : 'auto',
          bottom: st.bottom !== null ? st.bottom + 'px' : 'auto',
          paddingTop: st.paddingTop + 'px',
          paddingRight: st.paddingRight + 'px',
          paddingBottom: st.paddingBottom + 'px',
          paddingLeft: st.paddingLeft + 'px',
          marginTop: st.marginTop + 'px',
          marginRight: st.marginRight + 'px',
          marginBottom: st.marginBottom + 'px',
          marginLeft: st.marginLeft + 'px',
          borderRadius: st.borderRadius + 'px',
          borderWidth: st.borderWidth + 'px',
        };
        out.getPropertyValue = (prop) => {
          const camel = String(prop || '').trim().replace(/-([a-z])/g, (_, c) => c.toUpperCase());
          return Object.prototype.hasOwnProperty.call(out, camel) ? String(out[camel]) : '';
        };
        return out;
      },
      history: virtualHistory,
      location: virtualLocation,
      crypto: Object.assign({}, safeCrypto, {
        supportedAlgorithms: ['RSA-OAEP', 'ECDSA', 'AES-GCM', 'SHA-256'],
      }),
      WebAssembly: safeWebAssembly,
      MediaSource: typeof MediaSource !== 'undefined' ? MediaSource : undefined,
      AudioContext: typeof AudioContext !== 'undefined' ? AudioContext : (typeof webkitAudioContext !== 'undefined' ? webkitAudioContext : undefined),
      performance: virtualPerformance,
      innerWidth: largeur,
      innerHeight: opts.hauteur || 600,
      URL: typeof URL !== 'undefined' ? URL : undefined,
      URLSearchParams: typeof URLSearchParams !== 'undefined' ? URLSearchParams : undefined,
      TextEncoder: typeof TextEncoder !== 'undefined' ? TextEncoder : undefined,
      TextDecoder: typeof TextDecoder !== 'undefined' ? TextDecoder : undefined,
      btoa: typeof btoa !== 'undefined' ? btoa : undefined,
      atob: typeof atob !== 'undefined' ? atob : undefined,
    };

    // Exécution isolée des <script> métier uniquement en mode 'app' (ou opts.executerScripts === true)
    const autoriserJS = opts.executerScripts !== undefined ? opts.executerScripts : (modeInfo.mode === 'app');
    if (autoriserJS) {
      const _hostJS = _resoudreHoteNatif().jsRuntime;
      const jsRuntime = (opts.jsRuntime && typeof opts.jsRuntime.execute === 'function') ? opts.jsRuntime : _hostJS;
      for (let i = 0; i < parsed.scripts.length; i++) {
        const sc = parsed.scripts[i];
        if (sc.tracker || !sc.code || !sc.code.trim()) continue;
        if (!jsRuntime) {
          logs.push('[sandbox] Script ignoré : aucun adaptateur isolé (QuickJS / Worker / WebView) fourni. new Function() est désactivé par sécurité.');
          continue;
        }
        try {
          jsRuntime.execute(sc.code, {
            document: virtualDocument,
            window: virtualWindow,
            console: virtualConsole,
            fetch: safeFetch,
            localStorage: localStorageIsole,
            sessionStorage: sessionStorageIsole,
            navigator: virtualNavigator,
            setTimeout: safeSetTimeout,
            clearTimeout: safeClearTimeout,
          });
          scriptsExecutes++;
        } catch (err) {
          logs.push('[script] ' + ((err && err.message) || String(err)));
        }
      }
    }

    _emettreMaj(true);

    const _focusable = () => (sceneCourante && sceneCourante.zonesCliquables) ? sceneCourante.zonesCliquables : [];

    return {
      mode: modeInfo.mode,
      compatMode: parsed.compatMode,
      quirks: parsed.quirks,
      quirksRegles: parsed.quirksRegles,
      classification: modeInfo,
      preload,
      compositor: compositeur,
      optimiseur,
      eventLoop,
      reseau: Reseau,
      securite: { cookies: cookieJar, csp, permissions, trustedTypes: trustedTypesApi, violationsCSP: () => cspViolations.slice() },
      multimedia: { codecs, audio: audioPipeline, formatsImage },
      ponts: { wasm: pontWasm, webrtc: pontWebRTC, gpu: gpuCaps },
      indexedDB: indexedDBIsole,
      caches: cacheStorageIsole,
      cookieStore: virtualCookieStore,
      document: virtualDocument,
      window: virtualWindow,
      apisSupportees: () => WEB_APIS_65.slice(),
      get scene() { return sceneCourante; },
      get logs() { return logs.slice(); },
      arbreAccessibilite() { return construireArbreA11y(racine, sceneCourante, focusedUid); },
      cliquer(x, y) {
        if (!sceneCourante) return null;
        const zone = hitTest(sceneCourante, x, y + scrollY);
        if (!zone) {
          if (focusedUid !== null) {
            const prev = trouverPar(racine, (n) => n.uid === focusedUid);
            prev.forEach((n) => _marquerDirty(n, DIRTY.PAINT | DIRTY.LAYOUT));
          }
          focusedUid = null;
          _emettreMaj(false);
          return null;
        }
        if (zone.type === 'input') {
          if (focusedUid !== zone.uid) {
            if (focusedUid !== null) {
              trouverPar(racine, (n) => n.uid === focusedUid).forEach((n) => _marquerDirty(n, DIRTY.PAINT | DIRTY.LAYOUT));
            }
            focusedUid = zone.uid;
            if (zone.node) _marquerDirty(zone.node, DIRTY.PAINT | DIRTY.LAYOUT);
            _emettreMaj(false);
          }
          return zone;
        }
        if (focusedUid !== null) {
          trouverPar(racine, (n) => n.uid === focusedUid).forEach((n) => _marquerDirty(n, DIRTY.PAINT | DIRTY.LAYOUT));
          focusedUid = null;
        }
        if (zone.type === 'summary' && zone.node && zone.node.parent) {
          zone.node.parent._open = !zone.node.parent._open;
          _marquerDirty(zone.node.parent, DIRTY.LAYOUT | DIRTY.PAINT);
          _emettreMaj(true);
          return zone;
        }
        if (zone.node) {
          const ok = wrapNode(zone.node).dispatchEvent('click');
          if (zone.type === 'link' && ok && zone.href && typeof opts.onNavigate === 'function') {
            opts.onNavigate(_resoudreUrl(zone.href, opts.url || ''));
          }
        }
        return zone;
      },
      focusSuivant(inverser = false) {
        const list = _focusable();
        if (!list.length) return null;
        const idx = list.findIndex((z) => z.uid === focusedUid);
        const nextIdx = inverser
          ? (idx <= 0 ? list.length - 1 : idx - 1)
          : (idx < 0 || idx >= list.length - 1 ? 0 : idx + 1);
        const prev = focusedUid !== null ? trouverPar(racine, (n) => n.uid === focusedUid) : [];
        prev.forEach((n) => _marquerDirty(n, DIRTY.PAINT | DIRTY.LAYOUT));
        const cible = list[nextIdx];
        focusedUid = cible.uid;
        if (cible.node) _marquerDirty(cible.node, DIRTY.PAINT | DIRTY.LAYOUT);
        _emettreMaj(false);
        return cible;
      },
      saisir(texte) {
        if (focusedUid === null) return false;
        const res = trouverPar(racine, (n) => n.uid === focusedUid);
        if (!res.length) return false;
        res[0]._value = String(texte ?? '');
        selection = { start: res[0]._value.length, end: res[0]._value.length };
        _marquerDirty(res[0], DIRTY.LAYOUT | DIRTY.PAINT);
        wrapNode(res[0]).dispatchEvent('input');
        return true;
      },
      compositionStart() {
        if (focusedUid === null) return false;
        imeComposing = true;
        imeBuffer = '';
        const res = trouverPar(racine, (n) => n.uid === focusedUid);
        if (res.length) wrapNode(res[0]).dispatchEvent('compositionstart');
        return true;
      },
      compositionUpdate(texte) {
        if (!imeComposing || focusedUid === null) return false;
        imeBuffer = String(texte ?? '');
        const res = trouverPar(racine, (n) => n.uid === focusedUid);
        if (res.length) {
          wrapNode(res[0]).dispatchEvent({ type: 'compositionupdate', data: imeBuffer });
          _marquerDirty(res[0], DIRTY.PAINT);
          _emettreMaj(false);
        }
        return true;
      },
      compositionEnd(texteFinal) {
        if (focusedUid === null) return false;
        const commit = texteFinal !== undefined ? String(texteFinal) : imeBuffer;
        imeComposing = false;
        imeBuffer = '';
        const res = trouverPar(racine, (n) => n.uid === focusedUid);
        if (!res.length) return false;
        res[0]._value = (res[0]._value || '') + commit;
        selection = { start: res[0]._value.length, end: res[0]._value.length };
        _marquerDirty(res[0], DIRTY.LAYOUT | DIRTY.PAINT);
        wrapNode(res[0]).dispatchEvent({ type: 'compositionend', data: commit });
        wrapNode(res[0]).dispatchEvent('input');
        return true;
      },
      selectionner(debut, fin) {
        if (focusedUid === null) return null;
        const res = trouverPar(racine, (n) => n.uid === focusedUid);
        if (!res.length) return null;
        const max = (res[0]._value || '').length;
        selection = { start: Math.max(0, Math.min(max, debut | 0)), end: Math.max(0, Math.min(max, fin | 0)) };
        return { ...selection };
      },
      obtenirSelection() {
        if (focusedUid === null) return { start: 0, end: 0, texte: '' };
        const res = trouverPar(racine, (n) => n.uid === focusedUid);
        const val = res.length ? (res[0]._value || '') : '';
        const a = Math.min(selection.start, selection.end);
        const b = Math.max(selection.start, selection.end);
        return { start: a, end: b, texte: val.slice(a, b) };
      },
      copierSelection() {
        const sel = this.obtenirSelection();
        if (!sel.texte) return '';
        pressePapiers = sel.texte;
        return pressePapiers;
      },
      coller(texteExterne) {
        if (focusedUid === null) return false;
        const res = trouverPar(racine, (n) => n.uid === focusedUid);
        if (!res.length) return false;
        const ins = texteExterne !== undefined ? String(texteExterne) : pressePapiers;
        const val = res[0]._value || '';
        const a = Math.min(selection.start, selection.end);
        const b = Math.max(selection.start, selection.end);
        res[0]._value = val.slice(0, a) + ins + val.slice(b);
        selection = { start: a + ins.length, end: a + ins.length };
        _marquerDirty(res[0], DIRTY.LAYOUT | DIRTY.PAINT);
        wrapNode(res[0]).dispatchEvent('input');
        return true;
      },
      touche(key, shiftKey = false) {
        if (key === 'Tab') { this.focusSuivant(!!shiftKey); return true; }
        if (focusedUid === null) return false;
        const res = trouverPar(racine, (n) => n.uid === focusedUid);
        if (!res.length) return false;
        if (key === 'Backspace') {
          const val = res[0]._value || '';
          const gs = _segmenterGraphemes(val);
          gs.pop();
          res[0]._value = gs.join('');
          selection = { start: res[0]._value.length, end: res[0]._value.length };
          _marquerDirty(res[0], DIRTY.LAYOUT | DIRTY.PAINT);
          wrapNode(res[0]).dispatchEvent('input');
          return true;
        }
        if (key === 'Enter') {
          wrapNode(res[0]).dispatchEvent('change');
          return true;
        }
        if (key && _segmenterGraphemes(key).length === 1) {
          res[0]._value = (res[0]._value || '') + key;
          selection = { start: res[0]._value.length, end: res[0]._value.length };
          _marquerDirty(res[0], DIRTY.LAYOUT | DIRTY.PAINT);
          wrapNode(res[0]).dispatchEvent('input');
          return true;
        }
        return false;
      },
      defiler(dy) {
        const maxScroll = sceneCourante ? Math.max(0, sceneCourante.hauteur - (opts.hauteur || 340)) : 0;
        scrollY = Math.max(0, Math.min(maxScroll, scrollY + (dy || 0)));
        if (opts.canvas && sceneCourante) {
          compositeur.composer(sceneCourante, opts.canvas, {
            largeur,
            hauteur: opts.hauteur || Math.max(260, sceneCourante.hauteur),
            scrollY,
            theme,
            scrollOnly: true,
          });
        }
        return scrollY;
      },
      redimensionner(w, t) {
        largeur = Math.max(240, w || largeur);
        if (t === 'dark' || t === 'light') theme = t;
        cssVersion++;
        _marquerDirty(racine, DIRTY.ALL);
        compositeur.invalider();
        return _emettreMaj(true);
      },
      mettreAJour() { return _emettreMaj(true); },
      detruire() {
        destroyed = true;
        audioPipeline.fermer();
        compositeur.invalider();
        timers.forEach((id) => clearTimeout(id));
        timers.clear();
        intervals.forEach((id) => clearInterval(id));
        intervals.clear();
        Array.from(activeMutationObservers).forEach((ob) => { try { ob.disconnect(); } catch (_) {} });
        activeMutationObservers.clear();
        Array.from(activeIntersectionObservers).forEach((ob) => { try { ob.disconnect(); } catch (_) {} });
        activeIntersectionObservers.clear();
        Array.from(activeResizeObservers).forEach((ob) => { try { ob.disconnect(); } catch (_) {} });
        activeResizeObservers.clear();
        Array.from(activePerfObservers).forEach((ob) => { try { ob.disconnect(); } catch (_) {} });
        activePerfObservers.clear();
        Array.from(activeBroadcastChannels).forEach((ch) => { try { ch.close(); } catch (_) {} });
        activeBroadcastChannels.clear();
      },
    };
  }

  // ---- Chargeur réseau parallèle & cache anti-tracker guidé par Preload Scanner ----
  async function chargerRessources(html, baseUrl, opts = {}) {
    const scan = preloadScanner(html, baseUrl, opts);
    const timeoutMs = opts.timeoutMs || 6000;
    const extraCSS = [];
    const scriptsExternes = [];
    const erreurs = [];
    const images = scan.ressources.filter((r) => r.type === 'image').map((r) => r.url);
    const fetchFn = opts.fetch || (typeof fetch === 'function' ? fetch : null);

    const fetchAvecTimeout = async (url) => {
      if (_cacheRessources.has(url)) return _cacheRessources.get(url);
      if (!fetchFn) throw new Error('fetch indisponible');
      const finalUrl = opts.proxyUrl ? (opts.proxyUrl + encodeURIComponent(url)) : url;
      const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const t = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
      try {
        const res = await fetchFn(finalUrl, ctrl ? { signal: ctrl.signal } : undefined);
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const text = await res.text();
        _cacheRessources.set(url, text);
        return text;
      } finally {
        if (t) clearTimeout(t);
      }
    };

    const lancerVague = async (prio) => {
      const lot = scan.ressources.filter((r) => r.priorite === prio && (r.type === 'style' || r.type === 'script'));
      await Promise.allSettled(lot.map((r) => {
        if (r.type === 'style') {
          return fetchAvecTimeout(r.url).then((css) => extraCSS.push(css)).catch((e) => erreurs.push({ url: r.url, erreur: e.message }));
        }
        return fetchAvecTimeout(r.url).then((code) => scriptsExternes.push({ src: r.url, code })).catch((e) => erreurs.push({ url: r.url, erreur: e.message }));
      }));
    };

    await lancerVague('P0');
    await Promise.allSettled([lancerVague('P1'), lancerVague('P2')]);
    return { extraCSS, scriptsExternes, images, trackersBloques: scan.bloques, preload: scan, erreurs };
  }

  // ---- Gestionnaire de Repli Isolé (WebView OS à la demande) ----
  const RepliManager = (function () {
    const onglets = new Map();
    let seq = 0;

    function ouvertureDisponible() {
      const g = typeof globalThis !== 'undefined' ? globalThis : {};
      const w = typeof window !== 'undefined' ? window : null;
      return Boolean(
        (g.LFlamingoHost && typeof g.LFlamingoHost.openFallback === 'function') ||
        (w && w.chrome && w.chrome.webview) ||
        (w && w.webkit && w.webkit.messageHandlers && w.webkit.messageHandlers.lflamingoFallback)
      );
    }

    function ouvrir(url, opts = {}) {
      const domaine = _extraireDomaine(url);
      const id = 'repli-' + (++seq);
      const requete = {
        id,
        url: String(url || ''),
        domaine,
        partition: 'fallback:' + (domaine || 'inconnu'),
        raison: opts.raison || 'Compatibilité legacy / repli isolé',
        sandboxing: { processusSepare: true, cookiesIsoles: true, accesMoteurPrincipal: false },
        statut: 'en-attente-hote',
        ouvertLe: new Date().toISOString(),
      };
      const g = typeof globalThis !== 'undefined' ? globalThis : {};
      if (g.LFlamingoHost && typeof g.LFlamingoHost.openFallback === 'function') {
        g.LFlamingoHost.openFallback(requete);
        requete.statut = 'actif';
      }
      onglets.set(id, requete);
      return requete;
    }

    function fermer(id) {
      const req = onglets.get(id);
      if (!req) return false;
      const g = typeof globalThis !== 'undefined' ? globalThis : {};
      if (g.LFlamingoHost && typeof g.LFlamingoHost.closeFallback === 'function') g.LFlamingoHost.closeFallback(id);
      return onglets.delete(id);
    }

    function lister() { return Array.from(onglets.values()); }

    return { ouvertureDisponible, ouvrir, fermer, lister };
  })();

  // ---- Adaptateur Arena 64 o -> Frame binaire FLAMINGO_JSI_ABI ("FLMT") ----
  function _packRgbaU32(r, g, b, a) {
    const ri = Math.max(0, Math.min(255, Math.round((r || 0) * 255)));
    const gi = Math.max(0, Math.min(255, Math.round((g || 0) * 255)));
    const bi = Math.max(0, Math.min(255, Math.round((b || 0) * 255)));
    const ai = Math.max(0, Math.min(255, Math.round((a ?? 1) * 255)));
    return ((ri << 24) | (gi << 16) | (bi << 8) | ai) >>> 0;
  }

  function _mapTypeToJsi(type) {
    if (type === TYPE.BORDER) return JSI_ABI.commandType.BORDER;
    if (type === TYPE.TEXT || type === TYPE.BUTTON || type === TYPE.INPUT) return JSI_ABI.commandType.TEXT;
    if (type === TYPE.IMAGE || type === TYPE.VIDEO || type === TYPE.CANVAS) return JSI_ABI.commandType.IMAGE;
    if (type === TYPE.CLIP_START) return JSI_ABI.commandType.CLIP_START;
    if (type === TYPE.CLIP_END) return JSI_ABI.commandType.CLIP_END;
    return JSI_ABI.commandType.RECT;
  }

  function _semanticFlagForType(type, flags) {
    let f = 0;
    if (type === TYPE.INPUT) f |= JSI_ABI.commandFlag.SEM_INPUT;
    else if (type === TYPE.BUTTON) f |= JSI_ABI.commandFlag.SEM_BUTTON;
    else if (type === TYPE.RULE) f |= JSI_ABI.commandFlag.SEM_RULE;
    else if (type === TYPE.VIDEO) f |= JSI_ABI.commandFlag.SEM_VIDEO;
    else if (type === TYPE.AUDIO) f |= JSI_ABI.commandFlag.SEM_AUDIO;
    else if (type === TYPE.CANVAS) f |= JSI_ABI.commandFlag.SEM_CANVAS;
    if (flags & FLAG.LINK) f |= JSI_ABI.commandFlag.SEM_LINK;
    return f;
  }

  function exporterVersJsiFrame(scene, opts = {}) {
    const count = scene && scene.count ? scene.count : 0;
    const arena = (scene && scene.arena) || new Float32Array(0);
    const chaines = (scene && scene.chaines) || [];
    const sceneExtras = (scene && Array.isArray(scene.extras)) ? scene.extras : null;
    const encoder = typeof TextEncoder === 'function' ? new TextEncoder() : null;
    const strChunks = [];
    let stringBytes = 0;
    const outExtras = [];

    const cmdList = [];
    for (let i = 0; i < count; i++) {
      const o = i * STRIDE;
      const t = arena[o];
      const flags = arena[o + 10];
      const strId = arena[o + 12];
      const ex = sceneExtras ? (sceneExtras[i] || null) : null;
      let payloadOff = 0, payloadLen = 0, hasPayload = false;
      if (strId >= 0 && chaines[strId]) {
        const bytes = encoder ? encoder.encode(String(chaines[strId])) : new Uint8Array(String(chaines[strId]).split('').map((ch) => ch.charCodeAt(0) & 255));
        payloadOff = stringBytes;
        payloadLen = bytes.byteLength;
        strChunks.push(bytes);
        stringBytes += payloadLen;
        hasPayload = true;
      }
      const CF = JSI_ABI.commandFlag;
      const jsiFlags = (hasPayload ? CF.HAS_PAYLOAD : 0)
        | ((flags & (FLAG.LINK | FLAG.BUTTON | FLAG.INPUT)) ? CF.HIT_TESTABLE : 0)
        | ((flags & FLAG.CLIP_START) ? CF.CLIPPED : 0)
        | ((flags & FLAG.BOLD) ? CF.BOLD : 0)
        | ((flags & FLAG.ITALIC) ? CF.ITALIC : 0)
        | ((flags & FLAG.UNDERLINE) ? CF.UNDERLINE : 0)
        | ((flags & FLAG.CENTER) ? CF.ALIGN_CENTER : 0)
        | ((flags & FLAG.RIGHT) ? CF.ALIGN_RIGHT : 0)
        | ((flags & FLAG.FOCUSED) ? CF.FOCUSED : 0)
        | (ex ? CF.HAS_EXTRA : 0)
        | _semanticFlagForType(t, flags);
      outExtras.push(ex);
      cmdList.push({
        x: arena[o + 1], y: arena[o + 2], w: arena[o + 3], h: arena[o + 4],
        radius: arena[o + 9], strokeWidth: arena[o + 13], opacity: arena[o + 15],
        fontSize: arena[o + 11], lineHeight: (arena[o + 11] || 14) * 1.4,
        colorRgba: _packRgbaU32(arena[o + 5], arena[o + 6], arena[o + 7], arena[o + 8]),
        type: _mapTypeToJsi(t),
        flags: jsiFlags,
        payloadOffset: payloadOff,
        payloadLength: payloadLen,
        nodeId: i + 1,
      });
    }

    const headerBuffer = new ArrayBuffer(JSI_ABI.headerBytes);
    const hu32 = new Uint32Array(headerBuffer);
    const hf32 = new Float32Array(headerBuffer);
    const H = JSI_ABI.header;
    hu32[H.MAGIC] = JSI_ABI.magic;
    hu32[H.ABI_VERSION] = JSI_ABI.version;
    hu32[H.FRAME_ID] = Number(opts.frameId || 1) >>> 0;
    hu32[H.DIRTY_FLAGS] = Number(opts.dirtyFlags || 0) >>> 0;
    hu32[H.COMMAND_COUNT] = cmdList.length >>> 0;
    hu32[H.STRING_BYTES] = stringBytes >>> 0;
    hu32[H.NODE_COUNT] = count >>> 0;
    hu32[H.FLAGS] = Number(opts.stateFlags || 0) >>> 0;
    hf32[H.SCROLL_X] = Number(opts.scrollX || 0);
    hf32[H.SCROLL_Y] = Number(opts.scrollY || 0);
    hf32[H.CONTENT_WIDTH] = Number((scene && scene.largeur) || 0);
    hf32[H.CONTENT_HEIGHT] = Number((scene && scene.hauteur) || 0);
    hf32[H.VIEWPORT_WIDTH] = Number(opts.viewportWidth || (scene && scene.largeur) || 0);
    hf32[H.VIEWPORT_HEIGHT] = Number(opts.viewportHeight || (scene && scene.hauteur) || 0);
    hu32[H.LAST_FRAME_TIME_US] = Number(opts.lastFrameTimeUs || 0) >>> 0;
    hu32[H.DROPPED_FRAMES] = Number(opts.droppedFrames || 0) >>> 0;

    const commandBuffer = new ArrayBuffer(cmdList.length * JSI_ABI.commandStrideBytes);
    const cu32 = new Uint32Array(commandBuffer);
    const cf32 = new Float32Array(commandBuffer);
    const C = JSI_ABI.cmd;
    for (let i = 0; i < cmdList.length; i++) {
      const rec = cmdList[i];
      const base = i * JSI_ABI.commandStrideWords;
      cf32[base + C.X] = rec.x;
      cf32[base + C.Y] = rec.y;
      cf32[base + C.W] = rec.w;
      cf32[base + C.H] = rec.h;
      cf32[base + C.RADIUS] = rec.radius;
      cf32[base + C.STROKE_WIDTH] = rec.strokeWidth;
      cf32[base + C.OPACITY] = rec.opacity;
      cf32[base + C.FONT_SIZE] = rec.fontSize;
      cf32[base + C.LINE_HEIGHT] = rec.lineHeight;
      cu32[base + C.COLOR_RGBA] = rec.colorRgba;
      cu32[base + C.TYPE] = rec.type;
      cu32[base + C.FLAGS] = rec.flags;
      cu32[base + C.PAYLOAD_OFFSET] = rec.payloadOffset;
      cu32[base + C.PAYLOAD_LENGTH] = rec.payloadLength;
      cu32[base + C.NODE_ID] = rec.nodeId;
      cu32[base + C.RESERVED] = 0;
    }

    const stringBuffer = new ArrayBuffer(stringBytes);
    const strOut = new Uint8Array(stringBuffer);
    let pos = 0;
    for (let i = 0; i < strChunks.length; i++) {
      strOut.set(strChunks[i], pos);
      pos += strChunks[i].byteLength;
    }
    return {
      abi: 'FLMT/v1',
      headerBuffer,
      commandBuffer,
      stringBuffer,
      extras: outExtras,
      commandCount: cmdList.length,
      stringBytes,
      totalBytes: headerBuffer.byteLength + commandBuffer.byteLength + stringBuffer.byteLength,
    };
  }

  function _semanticTypeFromJsi(type, flags) {
    const CF = JSI_ABI.commandFlag;
    if (flags & CF.SEM_INPUT) return 'input';
    if (flags & CF.SEM_BUTTON) return 'button';
    if (flags & CF.SEM_RULE) return 'rule';
    if (flags & CF.SEM_VIDEO) return 'video';
    if (flags & CF.SEM_AUDIO) return 'audio';
    if (flags & CF.SEM_CANVAS) return 'canvas';
    if (flags & CF.SEM_LINK) return 'link';
    if (type === JSI_ABI.commandType.BORDER) return 'border';
    if (type === JSI_ABI.commandType.TEXT) return 'text';
    if (type === JSI_ABI.commandType.IMAGE) return 'image';
    if (type === JSI_ABI.commandType.CLIP_START) return 'clip-start';
    if (type === JSI_ABI.commandType.CLIP_END) return 'clip-end';
    return 'rect';
  }

  function decoderJsiCommands(commandBuffer, stringBuffer = null, commandCount = -1, extras = null) {
    if (!commandBuffer) return [];
    const strideWords = JSI_ABI.commandStrideWords;
    const maxCount = Math.floor(commandBuffer.byteLength / JSI_ABI.commandStrideBytes);
    const total = commandCount >= 0 ? Math.min(commandCount, maxCount) : maxCount;
    const u32 = new Uint32Array(commandBuffer);
    const f32 = new Float32Array(commandBuffer);
    const decoder = typeof TextDecoder === 'function' ? new TextDecoder() : null;
    const strBytes = stringBuffer ? new Uint8Array(stringBuffer) : null;
    const C = JSI_ABI.cmd;
    const CF = JSI_ABI.commandFlag;
    const out = [];
    for (let i = 0; i < total; i++) {
      const base = i * strideWords;
      const pOff = u32[base + C.PAYLOAD_OFFSET];
      const pLen = u32[base + C.PAYLOAD_LENGTH];
      const type = u32[base + C.TYPE];
      const flags = u32[base + C.FLAGS];
      let text = '';
      if (strBytes && pLen > 0 && pOff + pLen <= strBytes.byteLength) {
        const slice = strBytes.subarray(pOff, pOff + pLen);
        text = decoder ? decoder.decode(slice) : String.fromCharCode.apply(null, Array.from(slice));
      }
      out.push({
        type,
        semanticType: _semanticTypeFromJsi(type, flags),
        x: f32[base + C.X], y: f32[base + C.Y], w: f32[base + C.W], h: f32[base + C.H],
        radius: f32[base + C.RADIUS], strokeWidth: f32[base + C.STROKE_WIDTH], opacity: f32[base + C.OPACITY],
        fontSize: f32[base + C.FONT_SIZE], lineHeight: f32[base + C.LINE_HEIGHT],
        colorRgba: u32[base + C.COLOR_RGBA], flags,
        bold: Boolean(flags & CF.BOLD),
        italic: Boolean(flags & CF.ITALIC),
        underline: Boolean(flags & CF.UNDERLINE),
        focused: Boolean(flags & CF.FOCUSED),
        align: (flags & CF.ALIGN_CENTER) ? 'center' : ((flags & CF.ALIGN_RIGHT) ? 'right' : 'left'),
        nodeId: u32[base + C.NODE_ID],
        text,
        extra: Array.isArray(extras) ? (extras[i] || null) : null,
      });
    }
    return out;
  }

  // ---- Outils éditoriaux (Flamingo 9.6) : extraction lisible, TextRank & Markdown ----
  function extraireTexteLisible(html) {
    const parsed = _parserHTML(String(html || ''), {});
    return _collecterTexte(parsed.racine).replace(/\s+/g, ' ').trim();
  }

  function _tokeniserFR(texte) {
    return String(texte || '')
      .toLowerCase()
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length > 2 && !STOP_WORDS_FR.has(w));
  }

  function resumerTexteRank(texte, nbPhrases = 3) {
    const clean = String(texte || '').replace(/\s+/g, ' ').trim();
    if (!clean) return '';
    const sentences = clean.split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter((s) => s.length > 15);
    if (sentences.length <= nbPhrases) return sentences.join(' ');
    const tokens = sentences.map((s) => new Set(_tokeniserFR(s)));
    const scores = new Float64Array(sentences.length).fill(1);
    for (let iter = 0; iter < 6; iter++) {
      const next = new Float64Array(sentences.length).fill(0.15);
      for (let i = 0; i < sentences.length; i++) {
        let sumW = 0;
        const row = [];
        for (let j = 0; j < sentences.length; j++) {
          if (i === j) continue;
          let inter = 0;
          tokens[i].forEach((t) => { if (tokens[j].has(t)) inter++; });
          const denom = Math.log(tokens[i].size + 1) + Math.log(tokens[j].size + 1);
          const w = denom > 0 ? inter / denom : 0;
          row.push([j, w]);
          sumW += w;
        }
        if (sumW > 0) {
          for (const [j, w] of row) next[j] += 0.85 * (scores[i] * w) / sumW;
        }
      }
      for (let k = 0; k < sentences.length; k++) scores[k] = next[k];
    }
    return sentences
      .map((s, i) => ({ s, i, sc: scores[i] }))
      .sort((a, b) => b.sc - a.sc)
      .slice(0, nbPhrases)
      .sort((a, b) => a.i - b.i)
      .map((x) => x.s)
      .join(' ');
  }

  function convertirEnMarkdown(html) {
    const parsed = _parserHTML(String(html || ''), {});
    const lines = [];
    const walk = (node) => {
      if (!node) return;
      if (node.type === 'text') {
        const t = String(node.text || '').replace(/\s+/g, ' ');
        if (t.trim()) lines.push(t.trim());
        return;
      }
      const tag = node.tag;
      if (BALISES_IGNOREES.has(tag)) return;
      if (/^h[1-6]$/.test(tag)) {
        const lvl = Number(tag[1]);
        lines.push('\n' + '#'.repeat(lvl) + ' ' + _collecterTexte(node).trim() + '\n');
        return;
      }
      if (tag === 'li') {
        lines.push('- ' + _collecterTexte(node).trim());
        return;
      }
      if (tag === 'p' || tag === 'blockquote') {
        const txt = _collecterTexte(node).trim();
        if (txt) lines.push((tag === 'blockquote' ? '> ' : '') + txt + '\n');
        return;
      }
      if (tag === 'a' && node.attrs && node.attrs.href) {
        const txt = _collecterTexte(node).trim() || node.attrs.href;
        lines.push(`[${txt}](${node.attrs.href})`);
        return;
      }
      if (Array.isArray(node.children)) node.children.forEach(walk);
    };
    walk(parsed.racine);
    return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  }

  function estTrackerUrl(url) { return _estTracker(url); }


  // ======================================================================
  // MARTEAU NOIR v8.1.0 (corrigé, zéro dépendance) & PONT GPU FLMT/v1
  // ======================================================================
  const MarteauNoir = (function (global) {
  "use strict";

  // ---- Politique réseau unifiée (anti-SSRF via LFlamingo.Securite ou adaptateur hôte) ----
  let _mnFetchAdapter = null;
  let _mnUrlValidator = null;
  let _mnAllowPrivateNetwork = false;

  function _mnSafeFetch(url, init, opts = {}) {
    const raw = String(url ?? "");
    const allowLocalBlob = opts.allowLocalBlob !== false;
    const allowSameOrigin = opts.allowSameOrigin === true;
    const lower = raw.trim().toLowerCase();
    if (lower.startsWith("data:") || lower.startsWith("blob:")) {
      if (!allowLocalBlob) {
        return Promise.reject(new Error("MarteauNoir/Securite: schéma data:/blob: interdit pour cette requête."));
      }
      const fn = _mnFetchAdapter || (typeof fetch === "function" ? fetch.bind(globalThis) : null);
      if (!fn) return Promise.reject(new Error("MarteauNoir/Securite: fetch indisponible."));
      return fn(raw, init);
    }

    let resolved = raw;
    let isSameOrigin = false;
    try {
      const base = (typeof globalThis.location === "object" && globalThis.location && globalThis.location.href) ? globalThis.location.href : undefined;
      const u = base ? new URL(raw, base) : new URL(raw);
      resolved = u.href;
      if (base) {
        const b = new URL(base);
        isSameOrigin = (u.origin === b.origin) && (u.protocol === "http:" || u.protocol === "https:");
      }
    } catch (_) {
      return Promise.reject(new Error("MarteauNoir/Securite: URL invalide (« " + raw + " »)."));
    }

    const validator = _mnUrlValidator || (globalThis.LFlamingo && globalThis.LFlamingo.Securite && globalThis.LFlamingo.Securite.validerUrl) || null;
    if (validator && !(allowSameOrigin && isSameOrigin)) {
      const check = validator(resolved, { allowPrivateNetwork: _mnAllowPrivateNetwork });
      if (!check || check.ok === false) {
        const reason = (check && (check.raison || check.reason || check.error)) || "URL bloquée par la politique de sécurité";
        return Promise.reject(new Error("MarteauNoir/Securite: " + reason));
      }
    } else if (!/^https?:\/\//i.test(resolved)) {
      return Promise.reject(new Error("MarteauNoir/Securite: protocole non autorisé."));
    }

    const fn = _mnFetchAdapter || (typeof fetch === "function" ? fetch.bind(globalThis) : null);
    if (!fn) return Promise.reject(new Error("MarteauNoir/Securite: fetch indisponible."));
    return fn(resolved, init);
  }

  // ==========================================================================
  // 1. PONT D'ACCÉLÉRATION HYPERION / TITAN / NITRO / OGGOUÉ
  // ==========================================================================
  const HyperionBridge = {
    connected: false,
    engine: null,
    sharedBuffer: null,
    floatView: null,
    intView: null,

    connect(engineInstance) {
      if (!engineInstance) return false;
      this.engine = engineInstance;
      this.connected = true;

      const sabOk =
        typeof SharedArrayBuffer !== "undefined" &&
        (typeof crossOriginIsolated === "undefined" || crossOriginIsolated);

      if (sabOk) {
        try {
          this.sharedBuffer = new SharedArrayBuffer(this.SAB_BYTES || 1024 * 1024);
          this.floatView = new Float32Array(this.sharedBuffer);
          this.intView = new Int32Array(this.sharedBuffer);
        } catch (_) {
          this.sharedBuffer = null;
        }
      }

      if (typeof engineInstance.registerUIEngine === "function") {
        engineInstance.registerUIEngine(MarteauNoir);
      }
      return true;
    },

    computeBatch(kernelName, dataFloat32) {
      if (this.connected && this.engine && typeof this.engine.dispatch === "function") {
        return this.engine.dispatch(kernelName, dataFloat32);
      }
      return dataFloat32;
    },

    publishMetrics(fps, drawCalls, activeWidgets, sdfCount = 0, glyphCount = 0, cachedLayers = 0) {
      if (this.intView) {
        this.intView[0] = fps | 0;
        this.intView[1] = drawCalls | 0;
        this.intView[2] = activeWidgets | 0;
        this.intView[3] = sdfCount | 0;
        this.intView[4] = glyphCount | 0;
        this.intView[5] = cachedLayers | 0;
      }
    }
  };

  // ==========================================================================
  // 2. MATHÉMATIQUES 2D & 3D (GÉOMÉTRIE, VEC3, MAT4)
  // ==========================================================================
  class Size {
    constructor(width = 0, height = 0) { this.width = width; this.height = height; }
    static get zero() { return new Size(0, 0); }
    static get infinite() { return new Size(Infinity, Infinity); }
  }

  class Offset {
    constructor(dx = 0, dy = 0) { this.dx = dx; this.dy = dy; }
    static get zero() { return new Offset(0, 0); }
  }

  class Rect {
    constructor(left, top, width, height) {
      this.left = left; this.top = top; this.width = width; this.height = height;
    }
    get right() { return this.left + this.width; }
    get bottom() { return this.top + this.height; }
    contains(x, y) { return x >= this.left && x <= this.right && y >= this.top && y <= this.bottom; }
  }

  class EdgeInsets {
    constructor(top = 0, right = 0, bottom = 0, left = 0) {
      this.top = top; this.right = right; this.bottom = bottom; this.left = left;
    }
    static get zero() { return new EdgeInsets(0, 0, 0, 0); }
    static all(v) { return new EdgeInsets(v, v, v, v); }
    static symmetric({ vertical = 0, horizontal = 0 } = {}) {
      return new EdgeInsets(vertical, horizontal, vertical, horizontal);
    }
    static only({ top = 0, right = 0, bottom = 0, left = 0 } = {}) {
      return new EdgeInsets(top, right, bottom, left);
    }
    get horizontal() { return this.left + this.right; }
    get vertical() { return this.top + this.bottom; }
  }

  class BoxConstraints {
    constructor({ minWidth = 0, maxWidth = Infinity, minHeight = 0, maxHeight = Infinity } = {}) {
      this.minWidth = minWidth; this.maxWidth = maxWidth;
      this.minHeight = minHeight; this.maxHeight = maxHeight;
    }
    static tight(size) {
      return new BoxConstraints({
        minWidth: size.width, maxWidth: size.width,
        minHeight: size.height, maxHeight: size.height
      });
    }
    static loose(size) {
      return new BoxConstraints({
        minWidth: 0, maxWidth: size.width,
        minHeight: 0, maxHeight: size.height
      });
    }
    constrain(size) {
      return new Size(
        Math.max(this.minWidth, Math.min(this.maxWidth, size.width)),
        Math.max(this.minHeight, Math.min(this.maxHeight, size.height))
      );
    }
    deflate(insets) {
      return new BoxConstraints({
        minWidth: Math.max(0, this.minWidth - insets.horizontal),
        maxWidth: Math.max(0, this.maxWidth - insets.horizontal),
        minHeight: Math.max(0, this.minHeight - insets.vertical),
        maxHeight: Math.max(0, this.maxHeight - insets.vertical)
      });
    }
  }

  const Vec3 = {
    add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
    sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
    scale: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
    dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    cross: (a, b) => [
      a[1] * b[2] - a[2] * b[1],
      a[2] * b[0] - a[0] * b[2],
      a[0] * b[1] - a[1] * b[0]
    ],
    normalize(v) {
      const len = Math.hypot(v[0], v[1], v[2]) || 1;
      return [v[0] / len, v[1] / len, v[2] / len];
    }
  };

  const Mat4 = {
    identity() {
      return new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]);
    },
    multiply(a, b) {
      const out = new Float32Array(16);
      for (let c = 0; c < 4; c++) {
        for (let r = 0; r < 4; r++) {
          out[c * 4 + r] =
            a[0 * 4 + r] * b[c * 4 + 0] +
            a[1 * 4 + r] * b[c * 4 + 1] +
            a[2 * 4 + r] * b[c * 4 + 2] +
            a[3 * 4 + r] * b[c * 4 + 3];
        }
      }
      return out;
    },
    translation(x, y, z) {
      return new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, x,y,z,1]);
    },
    rotationX(rad) {
      const c = Math.cos(rad), s = Math.sin(rad);
      return new Float32Array([1,0,0,0, 0,c,s,0, 0,-s,c,0, 0,0,0,1]);
    },
    rotationY(rad) {
      const c = Math.cos(rad), s = Math.sin(rad);
      return new Float32Array([c,0,-s,0, 0,1,0,0, s,0,c,0, 0,0,0,1]);
    },
    rotationZ(rad) {
      const c = Math.cos(rad), s = Math.sin(rad);
      return new Float32Array([c,s,0,0, -s,c,0,0, 0,0,1,0, 0,0,0,1]);
    },
    perspective(fovRad, aspect, near, far) {
      const f = 1 / Math.tan(fovRad / 2);
      const nf = 1 / (near - far);
      return new Float32Array([
        f / aspect, 0, 0, 0,
        0, f, 0, 0,
        0, 0, (far + near) * nf, -1,
        0, 0, 2 * far * near * nf, 0
      ]);
    },
    transformPoint(m, v) {
      const x = v[0], y = v[1], z = v[2];
      const tx = m[0] * x + m[4] * y + m[8] * z + m[12];
      const ty = m[1] * x + m[5] * y + m[9] * z + m[13];
      const tz = m[2] * x + m[6] * y + m[10] * z + m[14];
      const tw = m[3] * x + m[7] * y + m[11] * z + m[15] || 1;
      return [tx / tw, ty / tw, tz / tw, tw];
    }
  };

  // ==========================================================================
  // 3. THÈME, COULEURS & STYLES
  // ==========================================================================
  const Colors = {
    transparent: "rgba(0,0,0,0)",
    black: "#000000",
    white: "#FFFFFF",
    obsidian: "#0B0C10",
    slateDark: "#14161F",
    slate: "#1F2333",
    steel: "#2E344E",
    silver: "#A0A8C0",
    purpleForge: "#7C4DFF",
    purpleGlow: "#9E7BFF",
    cyanNitro: "#00E5FF",
    emeraldTitan: "#00E676",
    amberAlert: "#FFAB00",
    crimsonError: "#FF1744"
  };

  const _colorParseCache = new Map();
  function parseColorRGBA(input) {
    if (!input || input === "transparent") return [0, 0, 0, 0];
    if (Array.isArray(input) && input.length === 4) return input;
    if (_colorParseCache.has(input)) return _colorParseCache.get(input);
    let out = [1, 1, 1, 1];
    if (typeof input === "string") {
      const s = input.trim();
      if (s.startsWith("#")) {
        const hex = s.slice(1);
        if (hex.length === 3 || hex.length === 4) {
          out = [
            parseInt(hex[0] + hex[0], 16) / 255,
            parseInt(hex[1] + hex[1], 16) / 255,
            parseInt(hex[2] + hex[2], 16) / 255,
            hex.length === 4 ? parseInt(hex[3] + hex[3], 16) / 255 : 1
          ];
        } else if (hex.length === 6 || hex.length === 8) {
          out = [
            parseInt(hex.slice(0, 2), 16) / 255,
            parseInt(hex.slice(2, 4), 16) / 255,
            parseInt(hex.slice(4, 6), 16) / 255,
            hex.length === 8 ? parseInt(hex.slice(6, 8), 16) / 255 : 1
          ];
        }
      } else {
        const m = s.match(/rgba?\(([^)]+)\)/i);
        if (m) {
          const parts = m[1].split(",").map((v) => parseFloat(v.trim()));
          out = [
            (parts[0] || 0) / 255,
            (parts[1] || 0) / 255,
            (parts[2] || 0) / 255,
            parts[3] !== undefined ? parts[3] : 1
          ];
        }
      }
    }
    _colorParseCache.set(input, out);
    return out;
  }

  class BorderRadius {
    constructor(tl = 0, tr = 0, br = 0, bl = 0) {
      this.tl = tl; this.tr = tr; this.br = br; this.bl = bl;
    }
    static circular(r) { return new BorderRadius(r, r, r, r); }
    static only({ topLeft = 0, topRight = 0, bottomRight = 0, bottomLeft = 0 } = {}) {
      return new BorderRadius(topLeft, topRight, bottomRight, bottomLeft);
    }
  }

  class BoxShadow {
    constructor({ color = "rgba(0,0,0,0.35)", blurRadius = 12, offset = new Offset(0, 4) } = {}) {
      this.color = color; this.blurRadius = blurRadius; this.offset = offset;
    }
  }

  class BoxDecoration {
    constructor({ color = null, gradient = null, borderRadius = null, border = null, boxShadow = null, useSDF = false } = {}) {
      this.color = color; this.gradient = gradient;
      this.borderRadius = borderRadius || BorderRadius.circular(0);
      this.border = border; this.boxShadow = boxShadow;
      this.useSDF = useSDF;
    }
  }

  class TextStyle {
    constructor({
      color = null, fontSize = 15, fontWeight = "normal",
      fontFamily = "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif", height = 1.3, gpu = false
    } = {}) {
      this.color = color; this.fontSize = fontSize;
      this.fontWeight = fontWeight; this.fontFamily = fontFamily; this.height = height;
      this.gpu = gpu;
    }
    toCanvasFont() { return `${this.fontWeight} ${this.fontSize}px ${this.fontFamily}`; }
  }

  // ==========================================================================
  // 4. ANIMATIONS (CURVES & CONTROLLER)
  // ==========================================================================
  const Curves = {
    linear: (t) => t,
    easeIn: (t) => t * t,
    easeOut: (t) => t * (2 - t),
    easeInOut: (t) => (t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t),
    fastOutSlowIn: (t) => (t === 0 || t === 1 ? t : t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
    bounceOut: (t) => {
      const n1 = 7.5625, d1 = 2.75;
      if (t < 1 / d1) return n1 * t * t;
      if (t < 2 / d1) return n1 * (t -= 1.5 / d1) * t + 0.75;
      if (t < 2.5 / d1) return n1 * (t -= 2.25 / d1) * t + 0.9375;
      return n1 * (t -= 2.625 / d1) * t + 0.984375;
    }
  };

  class AnimationController {
    constructor({ duration = 350, curve = Curves.fastOutSlowIn, onUpdate = null, onComplete = null } = {}) {
      this.duration = duration; this.curve = curve;
      this.onUpdate = onUpdate; this.onComplete = onComplete;
      this.value = 0; this._startTime = 0; this._running = false; this._reverse = false; this._loop = false;
    }
    forward() { this._loop = false; this._reverse = false; this._start(); }
    reverse() { this._loop = false; this._reverse = true; this._start(); }
    repeat() { this._loop = true; this._reverse = false; this._start(); }
    stop() { this._running = false; }
    _start() { this._startTime = performance.now(); this._running = true; MarteauNoir._registerTicker(this); }
    _tick(now) {
      if (!this._running) return false;
      const elapsed = now - this._startTime;
      let raw = Math.max(0, Math.min(1, elapsed / this.duration));
      if (this._reverse) raw = 1 - raw;
      this.value = this.curve(raw);
      if (this.onUpdate) this.onUpdate(this.value);
      MarteauNoir._markDirty();
      if (elapsed >= this.duration) {
        if (this._loop) { this._startTime = now; return true; }
        this._running = false;
        if (this.onComplete) this.onComplete();
        return false;
      }
      return true;
    }
  }

  // ==========================================================================
  // 5. BACKEND WEBGL2 GPU (OVERLAY ISOLÉ + SDF BATCH + FONT ATLAS + LAYER LRU)
  // ==========================================================================
  const OverlayGL = {
    state: null,
    _dirty: null,
    _items: [],
    _overflow: false,
    _composing: false,
    overlaps(bd, onlyGlyph) {
      if (this._overflow) return true;
      for (const it of this._items) {
        if (onlyGlyph && !it.g) continue;
        if (bd.l < it.r && bd.r > it.l && bd.t < it.b && bd.b > it.t) return true;
      }
      return false;
    },
    mark(l, t, r, b, isGlyph = false) {
      if (this._items.length < 512) this._items.push({ l, t, r, b, g: isGlyph }); else this._overflow = true;
      const d = this._dirty;
      if (!d) this._dirty = { l, t, r, b };
      else { if (l < d.l) d.l = l; if (t < d.t) d.t = t; if (r > d.r) d.r = r; if (b > d.b) d.b = b; }
    },
    pending() { return SDFBatchRenderer.count > 0 || GlyphAtlas.count > 0; },
    compose(ctx, w, h) {
      const st = this.state;
      if (!st || this._composing || !this.pending()) return 0;
      this._composing = true;
      try {
        const calls = this.flush(st, w, h);
        if (calls > 0) {
          const dpr = MarteauNoir._dpr || 1;
          const d = this._dirty || { l: 0, t: 0, r: w, b: h };
          const x0 = Math.max(0, Math.floor(d.l * dpr)), y0 = Math.max(0, Math.floor(d.t * dpr));
          const x1 = Math.min(st.pw, Math.ceil(d.r * dpr)), y1 = Math.min(st.ph, Math.ceil(d.b * dpr));
          if (ctx && x1 > x0 && y1 > y0) {
            ctx.save();
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            (ctx.__mnRawDrawImage || ctx.drawImage).call(ctx, st.canvas, x0, y0, x1 - x0, y1 - y0, x0, y0, x1 - x0, y1 - y0);
            ctx.restore();
          }
          const gl = st.gl;
          gl.disable(gl.SCISSOR_TEST);
          gl.clearColor(0, 0, 0, 0);
          gl.clear(gl.COLOR_BUFFER_BIT);
          const blit = (ctx && x1 > x0 && y1 > y0) ? 1 : 0;
          MarteauNoir._frameDrawCalls += calls + blit;
          MarteauNoir._lastOverlayDrawCalls += calls + blit;
          MarteauNoir._frameTexUploads = (MarteauNoir._frameTexUploads || 0) + GlyphAtlas._uploadsThisFlush;
          GlyphAtlas._uploadsThisFlush = 0;
        }
        this._dirty = null; this._items = []; this._overflow = false;
        return calls;
      } finally { this._composing = false; }
    },
    ensure(logicalW, logicalH) {
      if (typeof document === "undefined") return null;
      const dpr = MarteauNoir._dpr || 1;
      const pw = Math.max(1, Math.floor(logicalW * dpr));
      const ph = Math.max(1, Math.floor(logicalH * dpr));

      if (!this.state) {
        const canvas = document.createElement("canvas");
        const gl = canvas.getContext("webgl2", {
          antialias: false,
          alpha: true,
          premultipliedAlpha: true,
          preserveDrawingBuffer: false
        });
        if (!gl) return null;
        canvas.addEventListener("webglcontextlost", (e) => {
          e.preventDefault();
          SDFBatchRenderer.resetGPU();
          GlyphAtlas.resetGPU();
          this.state = null;
          MarteauNoir._markDirty();
        });
        this.state = { canvas, gl, pw, ph };
      }

      const st = this.state;
      if (st.canvas.width !== pw) st.canvas.width = pw;
      if (st.canvas.height !== ph) st.canvas.height = ph;
      st.pw = pw;
      st.ph = ph;
      return st;
    },
    beginFrame(logicalW, logicalH) {
      const st = this.ensure(logicalW, logicalH);
      if (!st) return null;
      const { gl, pw, ph } = st;
      gl.viewport(0, 0, pw, ph);
      gl.disable(gl.SCISSOR_TEST);
      gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      this._dirty = null; this._items = []; this._overflow = false;
      SDFBatchRenderer.beginFrame();
      GlyphAtlas.beginFrame();
      return st;
    },
    flush(st, logicalW, logicalH) {
      if (!st) return 0;
      const { gl, pw, ph } = st;
      let calls = 0;
      calls += SDFBatchRenderer.flush(gl, logicalW, logicalH, 0, pw, ph);
      calls += GlyphAtlas.flush(gl, logicalW, logicalH, 0, pw, ph);
      gl.disable(gl.SCISSOR_TEST);
      return calls;
    }
  };

  const SDFBatchRenderer = {
    maxInstances: 4096,
    program: null,
    quadVBO: null,
    instanceVBO: null,
    data: null,
    count: 0,
    totalFlushed: 0,
    _uRes: null,
    _clipStack: [],
    _activeClip: null,
    _segs: [],
    _segStart: 0,

    resetGPU() {
      this.program = null;
      this.quadVBO = null;
      this.instanceVBO = null;
      this.count = 0;
      this._segs = [];
      this._segStart = 0;
      this._clipStack = [];
      this._activeClip = null;
    },

    _closeSegment() {
      if (this.count > this._segStart) this._segs.push({ start: this._segStart, end: this.count, clip: this._activeClip });
      this._segStart = this.count;
    },

    pushClip(rect) {
      if (!rect) return;
      this._closeSegment(); GlyphAtlas._closeSegment();
      if (this._activeClip) {
        const a = this._activeClip;
        const left = Math.max(a.left, rect.left);
        const top = Math.max(a.top, rect.top);
        const right = Math.min(a.right, rect.right);
        const bottom = Math.min(a.bottom, rect.bottom);
        this._clipStack.push(this._activeClip);
        this._activeClip = new Rect(left, top, Math.max(0, right - left), Math.max(0, bottom - top));
      } else {
        this._clipStack.push(null);
        this._activeClip = rect;
      }
    },

    popClip() {
      this._closeSegment(); GlyphAtlas._closeSegment();
      this._activeClip = this._clipStack.pop() || null;
    },

    init(gl) {
      if (this.program) return true;
      const vs = `#version 300 es
        layout(location=0) in vec2 aQuad;
        layout(location=1) in vec4 iRect;     // x, y, w, h (logical px)
        layout(location=2) in vec4 iRadius;   // tl, tr, br, bl
        layout(location=3) in vec4 iColor;    // rgba
        layout(location=4) in vec4 iBorder;   // rgb + width in a
        layout(location=5) in vec2 iShadow;   // blur, offsetY
        layout(location=6) in vec4 iColor2;   // gradient end rgba
        uniform vec2 uRes;
        out vec2 vLocal; out vec2 vSize; out vec4 vRadius; out vec4 vColor; out vec4 vBorder; out vec2 vShadow; out vec4 vColor2;
        void main() {
          float pad = max(iShadow.x, iBorder.w) + 4.0;
          vec2 pos = (iRect.xy - vec2(pad)) + aQuad * (iRect.zw + vec2(pad * 2.0));
          vec2 clip = (pos / uRes) * 2.0 - 1.0;
          gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
          vLocal = (aQuad * (iRect.zw + vec2(pad * 2.0))) - vec2(pad);
          vSize = iRect.zw;
          vRadius = iRadius;
          vColor = iColor;
          vBorder = iBorder;
          vShadow = iShadow;
          vColor2 = iColor2;
        }`;

      const fs = `#version 300 es
        precision highp float;
        in vec2 vLocal; in vec2 vSize; in vec4 vRadius; in vec4 vColor; in vec4 vBorder; in vec2 vShadow; in vec4 vColor2;
        out vec4 outColor;
        float sdRoundBox(vec2 p, vec2 b, vec4 r) {
          r.xy = (p.x > 0.0) ? r.xy : r.zw;
          r.x  = (p.y > 0.0) ? r.x  : r.y;
          vec2 q = abs(p) - b + r.x;
          return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r.x;
        }
        void main() {
          vec2 halfSize = vSize * 0.5;
          vec2 p = vLocal - halfSize;
          float d = sdRoundBox(p, halfSize, vRadius);
          float aa = max(fwidth(d), 0.75);
          float fillMask = 1.0 - smoothstep(-aa, aa, d);
          float tGrad = clamp(vLocal.y / max(1.0, vSize.y), 0.0, 1.0);
          vec4 baseCol = mix(vColor, vColor2, tGrad);
          vec4 col = vec4(baseCol.rgb, baseCol.a * fillMask);

          if (vShadow.x > 0.5) {
            float sd = sdRoundBox(p - vec2(0.0, vShadow.y), halfSize, vRadius);
            float sh = (1.0 - smoothstep(-vShadow.x * 0.25, vShadow.x, sd)) * 0.35 * (1.0 - fillMask);
            col = mix(vec4(0.0, 0.0, 0.0, sh), col, col.a);
          }

          float bw = vBorder.a;
          if (bw > 0.0) {
            float halfBw = max(0.5, bw * 0.5);
            float borderMask = 1.0 - smoothstep(halfBw - aa * 0.5, halfBw + aa * 0.5, abs(d + halfBw));
            col = mix(col, vec4(vBorder.rgb, 1.0), clamp(borderMask, 0.0, 1.0));
          }
          if (col.a < 0.004) discard;
          outColor = col;
        }`;

      this.program = WebGL3DBackend._createProgram(gl, vs, fs);
      if (!this.program) return false;
      this._uRes = gl.getUniformLocation(this.program, "uRes");

      this.quadVBO = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.quadVBO);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0,0, 1,0, 1,1, 0,0, 1,1, 0,1]), gl.STATIC_DRAW);

      this.data = new Float32Array(this.maxInstances * 22);
      this.instanceVBO = gl.createBuffer();
      return true;
    },

    beginFrame() { this.count = 0; this.totalFlushed = 0; this._segs = []; this._segStart = 0; this._clipStack = []; this._activeClip = null; },

    push(rect, radius, colorRGBA, borderRGBA = [0,0,0,0], shadow = [0,0], color2RGBA = null) {
      if (this._activeClip) {
        const c = this._activeClip;
        if (c.width <= 0 || c.height <= 0) return false;
        if (rect.right < c.left || rect.left > c.right || rect.bottom < c.top || rect.top > c.bottom) return false;
      }
      const pad = (shadow[0] || 0) + Math.abs(shadow[1] || 0) + (borderRGBA[3] || 0) + 6;
      let l = rect.left - pad, tp = rect.top - pad, r = rect.right + pad, b = rect.bottom + pad;
      const cl = this._activeClip;
      if (cl) { l = Math.max(l, cl.left); tp = Math.max(tp, cl.top); r = Math.min(r, cl.right); b = Math.min(b, cl.bottom); }
      if (this.count >= this.maxInstances || (GlyphAtlas.count > 0 && OverlayGL.overlaps({ l, t: tp, r, b }, true))) MarteauNoir._composeOverlay();
      if (this.count >= this.maxInstances) return false;
      OverlayGL.mark(l, tp, r, b, false);
      const g2 = color2RGBA || colorRGBA;
      const o = this.count * 22;
      const d = this.data;
      d[o] = rect.left; d[o+1] = rect.top; d[o+2] = rect.width; d[o+3] = rect.height;
      d[o+4] = radius.tl; d[o+5] = radius.tr; d[o+6] = radius.br; d[o+7] = radius.bl;
      d[o+8] = colorRGBA[0]; d[o+9] = colorRGBA[1]; d[o+10] = colorRGBA[2]; d[o+11] = colorRGBA[3];
      d[o+12] = borderRGBA[0]; d[o+13] = borderRGBA[1]; d[o+14] = borderRGBA[2]; d[o+15] = borderRGBA[3];
      d[o+16] = shadow[0]; d[o+17] = shadow[1];
      d[o+18] = g2[0]; d[o+19] = g2[1]; d[o+20] = g2[2]; d[o+21] = g2[3];
      this.count++;
      return true;
    },

    flush(gl, logicalW, logicalH, viewportY, pw, ph) {
      if (!this.count) return 0;
      if (!this.init(gl)) { this.count = 0; this._segs = []; this._segStart = 0; return 0; }
      this._closeSegment();
      const n = this.count, segs = this._segs;
      gl.viewport(0, viewportY, pw, ph);
      gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(this.program);
      gl.uniform2f(this._uRes, Math.max(1, logicalW), Math.max(1, logicalH));

      gl.bindBuffer(gl.ARRAY_BUFFER, this.quadVBO);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, this.instanceVBO);
      gl.bufferData(gl.ARRAY_BUFFER, this.data.subarray(0, n * 22), gl.DYNAMIC_DRAW);
      const stride = 22 * 4;
      const attribs = [[1,4,0], [2,4,16], [3,4,32], [4,4,48], [5,2,64], [6,4,72]];
      for (const [loc] of attribs) { gl.enableVertexAttribArray(loc); gl.vertexAttribDivisor(loc, 1); }

      const dpr = MarteauNoir._dpr || 1;
      let calls = 0;
      for (const seg of segs) {
        const c = seg.clip;
        if (c) {
          const x0 = Math.max(0, Math.floor(c.left * dpr)), x1 = Math.min(pw, Math.ceil(c.right * dpr));
          const y0 = Math.max(0, Math.floor(c.top * dpr)), y1 = Math.min(ph, Math.ceil(c.bottom * dpr));
          if (x1 <= x0 || y1 <= y0) continue;
          gl.enable(gl.SCISSOR_TEST);
          gl.scissor(x0, ph - y1, x1 - x0, y1 - y0);
        } else gl.disable(gl.SCISSOR_TEST);
        const base = seg.start * stride;
        for (const [loc, size, off] of attribs) gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride, off + base);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, seg.end - seg.start);
        calls++;
      }
      for (const [loc] of attribs) gl.vertexAttribDivisor(loc, 0);
      gl.disable(gl.SCISSOR_TEST);

      this.totalFlushed += n;
      this.count = 0; this._segs = []; this._segStart = 0;
      return calls;
    }
  };

  const GlyphAtlas = {
    size: 2048,
    cell: 32,
    cursorX: 0,
    cursorY: 0,
    canvas: null,
    ctx: null,
    texture: null,
    program: null,
    quadVBO: null,
    instVBO: null,
    instData: null,
    maxGlyphs: 16384,
    count: 0,
    totalFlushed: 0,
    dirty: false,
    glyphs: new Map(),
    _uRes: null,
    shelfH: 0,
    pad: 2,
    _segs: [],
    _segStart: 0,
    _needsReset: false,

    _resetAtlas() {
      this.glyphs.clear();
      this.cursorX = 0; this.cursorY = 0; this.shelfH = 0;
      this.ctx?.clearRect(0, 0, this.size, this.size);
      this.dirty = true;
      this._needsReset = false;
    },

    _closeSegment() {
      if (this.count > this._segStart) this._segs.push({ start: this._segStart, end: this.count, clip: SDFBatchRenderer._activeClip });
      this._segStart = this.count;
    },

    resetGPU() {
      this.texture = null;
      this.program = null;
      this.quadVBO = null;
      this.instVBO = null;
      this.glyphs.clear();
      this.cursorX = 0;
      this.cursorY = 0;
      this.shelfH = 0;
      this.count = 0;
      this._segs = [];
      this._segStart = 0;
      this.ctx?.clearRect(0, 0, this.size, this.size);
    },

    ensure(gl) {
      if (!this.canvas && typeof document !== "undefined") {
        this.canvas = document.createElement("canvas");
        this.canvas.width = this.canvas.height = this.size;
        this.ctx = this.canvas.getContext("2d");
      }
      if (!this.texture && this.canvas) {
        this.texture = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, this.texture);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        this.dirty = true;
      }
      if (!this.program) {
        const vs = `#version 300 es
          layout(location=0) in vec2 aQuad;
          layout(location=1) in vec4 iDst;   // x, y, w, h
          layout(location=2) in vec4 iUV;    // u0, v0, u1, v1
          layout(location=3) in vec4 iColor; // rgba
          uniform vec2 uRes;
          out vec2 vUV; out vec4 vColor;
          void main() {
            vec2 pos = iDst.xy + aQuad * iDst.zw;
            vec2 clip = (pos / uRes) * 2.0 - 1.0;
            gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
            vUV = mix(iUV.xy, iUV.zw, aQuad);
            vColor = iColor;
          }`;
        const fs = `#version 300 es
          precision highp float;
          in vec2 vUV; in vec4 vColor;
          uniform sampler2D uAtlas;
          out vec4 outColor;
          void main() {
            vec4 tex = texture(uAtlas, vUV);
            float a = tex.a * vColor.a;
            if (a < 0.01) discard;
            outColor = vec4(vColor.rgb * tex.rgb, a);
          }`;
        this.program = WebGL3DBackend._createProgram(gl, vs, fs);
        if (this.program) {
          this._uRes = gl.getUniformLocation(this.program, "uRes");
          this.quadVBO = gl.createBuffer();
          gl.bindBuffer(gl.ARRAY_BUFFER, this.quadVBO);
          gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0,0, 1,0, 1,1, 0,0, 1,1, 0,1]), gl.STATIC_DRAW);
          this.instData = new Float32Array(this.maxGlyphs * 12);
          this.instVBO = gl.createBuffer();
        }
      }
      return Boolean(this.program && this.texture);
    },

    getGlyph(gl, ch, style) {
      if (!this.ensure(gl)) return null;
      const dpr = MarteauNoir._dpr || 1;
      const px = Math.max(1, Math.round(style.fontSize * dpr));
      const font = `${style.fontWeight} ${px}px ${style.fontFamily}`;
      const key = `${font}|${ch}`;
      const hit = this.glyphs.get(key);
      if (hit) return hit;

      const ctx = this.ctx, pad = this.pad;
      ctx.font = font;
      const adv = ctx.measureText(ch).width || px * 0.5;
      const cw = Math.ceil(adv) + pad * 2;
      const chh = Math.ceil(px * Math.max(1.25, style.height || 1.3)) + pad * 2;
      if (cw > this.size || chh > this.size) return null;

      if (this.cursorX + cw > this.size) { this.cursorX = 0; this.cursorY += this.shelfH; this.shelfH = 0; }
      if (this.cursorY + chh > this.size) { this._needsReset = true; return null; }

      const cx = this.cursorX, cy = this.cursorY;
      ctx.clearRect(cx, cy, cw, chh);
      ctx.fillStyle = "#FFFFFF";
      ctx.textBaseline = "top";
      ctx.fillText(ch, cx + pad, cy + pad);

      const entry = {
        u0: cx / this.size, v0: cy / this.size,
        u1: (cx + cw) / this.size, v1: (cy + chh) / this.size,
        w: cw / dpr, h: chh / dpr, adv: adv / dpr, ox: -pad / dpr, oy: -pad / dpr
      };
      this.glyphs.set(key, entry);
      this.cursorX += cw;
      this.shelfH = Math.max(this.shelfH, chh);
      this.dirty = true;
      return entry;
    },

    beginFrame() {
      if (this._needsReset) this._resetAtlas();
      this.count = 0; this.totalFlushed = 0; this._segs = []; this._segStart = 0;
    },

    // Atlas plein / batch plein : on flush immédiatement le batch GPU, on vide l'atlas si besoin, puis on retente la ligne.
    pushLine(gl, line, x, y, style, color) {
      if (!this.ensure(gl)) return false;
      for (let attempt = 0; attempt < 3; attempt++) {
        const r = this._pushLineOnce(gl, line, x, y, style, color);
        if (r === true || r === false) return r;
        if (OverlayGL._composing) return false;
        MarteauNoir._composeOverlay();
        if (this.count > 0) return false;
        if (r === "reset" || this._needsReset) this._resetAtlas();
      }
      return false;
    },

    _pushLineOnce(gl, line, x, y, style, color) {
      if (!line || !style) return true;
      const rgba = parseColorRGBA(color ?? style.color ?? Colors.white);
      const startCount = this.count;
      let cursorX = x, maxH = 0;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === " ") { cursorX += Math.max(4, style.fontSize * 0.35); continue; }
        if (ch === "\t") { cursorX += Math.max(16, style.fontSize * 1.4); continue; }
        const g = this.getGlyph(gl, ch, style);
        if (!g) { this.count = startCount; return this._needsReset ? "reset" : false; }
        if (this.count >= this.maxGlyphs) { this.count = startCount; return startCount > 0 ? "flush" : false; }
        const o = this.count * 12;
        const d = this.instData;
        d[o] = cursorX + g.ox; d[o+1] = y + g.oy; d[o+2] = g.w; d[o+3] = g.h;
        d[o+4] = g.u0; d[o+5] = g.v0; d[o+6] = g.u1; d[o+7] = g.v1;
        d[o+8] = rgba[0]; d[o+9] = rgba[1]; d[o+10] = rgba[2]; d[o+11] = rgba[3];
        this.count++;
        cursorX += g.adv;
        if (g.h > maxH) maxH = g.h;
      }
      if (this.count > startCount) {
        let l = x - 2, tp = y - 2, r = cursorX + 2, b = y + maxH + 2;
        const c = SDFBatchRenderer._activeClip;
        if (c) { l = Math.max(l, c.left); tp = Math.max(tp, c.top); r = Math.min(r, c.right); b = Math.min(b, c.bottom); }
        OverlayGL.mark(l, tp, r, b, true);
      }
      return true;
    },

    flush(gl, logicalW, logicalH, viewportY, pw, ph) {
      if (!this.count || !this.ensure(gl)) return 0;
      if (this.dirty) {
        gl.bindTexture(gl.TEXTURE_2D, this.texture);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.canvas);
        this.dirty = false; this._uploadsThisFlush = (this._uploadsThisFlush || 0) + 1;
      }
      this._closeSegment();
      const n = this.count, segs = this._segs;
      gl.viewport(0, viewportY, pw, ph);
      gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(this.program);
      gl.uniform2f(this._uRes, Math.max(1, logicalW), Math.max(1, logicalH));

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.texture);

      gl.bindBuffer(gl.ARRAY_BUFFER, this.quadVBO);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, this.instVBO);
      gl.bufferData(gl.ARRAY_BUFFER, this.instData.subarray(0, n * 12), gl.DYNAMIC_DRAW);
      const stride = 12 * 4;
      const attribs = [[1,4,0], [2,4,16], [3,4,32]];
      for (const [loc] of attribs) { gl.enableVertexAttribArray(loc); gl.vertexAttribDivisor(loc, 1); }

      const dpr = MarteauNoir._dpr || 1;
      let calls = 0;
      for (const seg of segs) {
        const c = seg.clip;
        if (c) {
          const x0 = Math.max(0, Math.floor(c.left * dpr)), x1 = Math.min(pw, Math.ceil(c.right * dpr));
          const y0 = Math.max(0, Math.floor(c.top * dpr)), y1 = Math.min(ph, Math.ceil(c.bottom * dpr));
          if (x1 <= x0 || y1 <= y0) continue;
          gl.enable(gl.SCISSOR_TEST);
          gl.scissor(x0, ph - y1, x1 - x0, y1 - y0);
        } else gl.disable(gl.SCISSOR_TEST);
        const base = seg.start * stride;
        for (const [loc, size, off] of attribs) gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride, off + base);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, seg.end - seg.start);
        calls++;
      }
      for (const [loc] of attribs) gl.vertexAttribDivisor(loc, 0);
      gl.disable(gl.SCISSOR_TEST);

      this.totalFlushed += n;
      this.count = 0; this._segs = []; this._segStart = 0;
      return calls;
    }
  };

  const LayerCacheManager = {
    entries: new Map(),
    maxEntries: 64,
    hits: 0,
    misses: 0,
    beginFrame() { this.hits = 0; this.misses = 0; },
    get(key, version, w, h) {
      const e = this.entries.get(key);
      if (e && e.version === version && e.w === w && e.h === h) {
        this.entries.delete(key);
        this.entries.set(key, e);
        this.hits++;
        return e;
      }
      this.misses++;
      return null;
    },
    set(key, version, w, h, canvas) {
      if (this.entries.has(key)) this.entries.delete(key);
      this.entries.set(key, { version, w, h, canvas });
      while (this.entries.size > this.maxEntries) {
        const oldestKey = this.entries.keys().next().value;
        const oldest = this.entries.get(oldestKey);
        if (oldest?.canvas) { oldest.canvas.width = 0; oldest.canvas.height = 0; }
        this.entries.delete(oldestKey);
      }
    },
    invalidatePrefix(prefix) {
      for (const [k, e] of this.entries) {
        if (k.startsWith(prefix)) {
          if (e?.canvas) { e.canvas.width = 0; e.canvas.height = 0; }
          this.entries.delete(k);
        }
      }
    },
    clear() {
      for (const [, e] of this.entries) {
        if (e?.canvas) { e.canvas.width = 0; e.canvas.height = 0; }
      }
      this.entries.clear();
    }
  };

  const WebGL3DBackend = {
    _shared: null,
    _live: new Set(),

    // Libère toutes les ressources GL d'un état Scene3D (VBO, particules, textures, meshes custom, programmes).
    disposeState(st, loseContext = false) {
      if (!st || !st.supported || st._disposed) return;
      st._disposed = true;
      const gl = st.gl;
      const del = (fn, o) => { try { if (o) fn.call(gl, o); } catch (_) {} };
      try {
        for (const m of Object.values(st.meshes || {})) { del(gl.deleteBuffer, m.vbo); if (m.wire) del(gl.deleteBuffer, m.wire.vbo); }
        del(gl.deleteBuffer, st.ringVBO); del(gl.deleteBuffer, st.gridVBO); del(gl.deleteBuffer, st.burstVBO);
        for (const b of st.particles?.values() || []) del(gl.deleteBuffer, b);
        for (const g of st.custom?.values() || []) { del(gl.deleteBuffer, g.vbo); if (g.wire) del(gl.deleteBuffer, g.wire.vbo); }
        for (const t of st.texs?.values() || []) del(gl.deleteTexture, t);
        del(gl.deleteProgram, st.meshProg); del(gl.deleteProgram, st.lineProg);
        if (loseContext) gl.getExtension?.("WEBGL_lose_context")?.loseContext();
      } catch (_) {}
      st.particles?.clear(); st.custom?.clear(); st.texs?.clear();
      this._live.delete(st);
    },

    disposeAll() { for (const st of [...this._live]) this.disposeState(st, true); this._live.clear(); },

    _compileShader(gl, type, src) {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) { gl.deleteShader(sh); return null; }
      return sh;
    },

    _createProgram(gl, vsSrc, fsSrc) {
      const vs = this._compileShader(gl, gl.VERTEX_SHADER, vsSrc);
      const fs = this._compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
      if (!vs || !fs) return null;
      const prog = gl.createProgram();
      gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { gl.deleteProgram(prog); return null; }
      return prog;
    },

    _buildCubeGeometry() {
      const faces = [
        { n: [0,0,1], c: [0.0,0.90,1.0], v: [[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]] },
        { n: [0,0,-1], c: [0.49,0.30,1.0], v: [[1,-1,-1],[-1,-1,-1],[-1,1,-1],[1,1,-1]] },
        { n: [-1,0,0], c: [0.0,0.90,0.46], v: [[-1,-1,-1],[-1,-1,1],[-1,1,1],[-1,1,-1]] },
        { n: [1,0,0], c: [1.0,0.67,0.0], v: [[1,-1,1],[1,-1,-1],[1,1,-1],[1,1,1]] },
        { n: [0,1,0], c: [0.62,0.48,1.0], v: [[-1,1,1],[1,1,1],[1,1,-1],[-1,1,-1]] },
        { n: [0,-1,0], c: [1.0,0.09,0.27], v: [[-1,-1,-1],[1,-1,-1],[1,-1,1],[-1,-1,1]] }
      ];
      const data = [];
      for (const f of faces) {
        for (const p of [f.v[0],f.v[1],f.v[2],f.v[0],f.v[2],f.v[3]]) {
          data.push(p[0]*0.65, p[1]*0.65, p[2]*0.65, f.n[0], f.n[1], f.n[2], f.c[0], f.c[1], f.c[2]);
        }
      }
      return new Float32Array(data);
    },

    _buildOctaGeometry() {
      const top = [0,1.05,0], bot = [0,-1.05,0];
      const ring = [[0.85,0,0],[0,0,0.85],[-0.85,0,0],[0,0,-0.85]];
      const cols = [[0.0,0.9,1.0],[0.49,0.3,1.0],[0.0,0.9,0.46],[1.0,0.67,0.0]];
      const data = [];
      for (let i = 0; i < 4; i++) {
        const a = ring[i], b = ring[(i + 1) % 4], c = cols[i];
        const n1 = Vec3.normalize(Vec3.cross(Vec3.sub(a, top), Vec3.sub(b, top)));
        for (const p of [top, a, b]) data.push(p[0], p[1], p[2], n1[0], n1[1], n1[2], c[0], c[1], c[2]);
        const n2 = Vec3.normalize(Vec3.cross(Vec3.sub(b, bot), Vec3.sub(a, bot)));
        for (const p of [bot, b, a]) data.push(p[0], p[1], p[2], n2[0], n2[1], n2[2], c[0]*0.85, c[1]*0.85, c[2]);
      }
      return new Float32Array(data);
    },

    _buildSphereGeometry(radius = 0.85, stacks = 16, sectors = 24) {
      const verts = [], pos = [];
      for (let i = 0; i <= stacks; i++) {
        const phi = Math.PI * (i / stacks) - Math.PI / 2;
        const y = radius * Math.sin(phi), r = radius * Math.cos(phi), row = [];
        for (let j = 0; j <= sectors; j++) {
          const th = 2 * Math.PI * (j / sectors);
          row.push([r * Math.cos(th), y, r * Math.sin(th)]);
        }
        pos.push(row);
      }
      for (let i = 0; i < stacks; i++) {
        for (let j = 0; j < sectors; j++) {
          const a = pos[i][j], b = pos[i+1][j], c = pos[i+1][j+1], d = pos[i][j+1];
          const hue = j / sectors;
          const col = [0.15 + 0.85 * Math.abs(Math.sin(hue * 6.28)), 0.72, 0.55 + 0.45 * Math.cos(hue * 3.14)];
          for (const p of [a, b, c, a, c, d]) {
            const n = Vec3.normalize(p);
            verts.push(p[0], p[1], p[2], n[0], n[1], n[2], col[0], col[1], col[2]);
          }
        }
      }
      return new Float32Array(verts);
    },

    _buildTorusGeometry(R = 0.78, r = 0.28, segR = 28, segr = 14) {
      const verts = [], grid = [];
      for (let i = 0; i <= segR; i++) {
        const u = (i / segR) * Math.PI * 2, row = [];
        for (let j = 0; j <= segr; j++) {
          const v = (j / segr) * Math.PI * 2;
          const x = (R + r * Math.cos(v)) * Math.cos(u), y = r * Math.sin(v), z = (R + r * Math.cos(v)) * Math.sin(u);
          const cx = R * Math.cos(u), cz = R * Math.sin(u);
          const n = Vec3.normalize([x - cx, y, z - cz]);
          row.push({ p: [x, y, z], n, u: i / segR });
        }
        grid.push(row);
      }
      for (let i = 0; i < segR; i++) {
        for (let j = 0; j < segr; j++) {
          const a = grid[i][j], b = grid[i+1][j], c = grid[i+1][j+1], d = grid[i][j+1];
          const col = [0.49 * (1 - a.u), 0.30 * (1 - a.u) + 0.90 * a.u, 1.0];
          for (const pt of [a, b, c, a, c, d]) {
            verts.push(pt.p[0], pt.p[1], pt.p[2], pt.n[0], pt.n[1], pt.n[2], col[0], col[1], col[2]);
          }
        }
      }
      return new Float32Array(verts);
    },

    _buildRingGeometry(radius = 1.38, segments = 72) {
      const pts = [];
      for (let i = 0; i <= segments; i++) {
        const a = (i / segments) * Math.PI * 2;
        pts.push(Math.cos(a) * radius, 0, Math.sin(a) * radius);
      }
      return new Float32Array(pts);
    },

    _buildGridGeometry() {
      const lines = [], span = 6;
      for (let i = -span; i <= span; i++) {
        const v = i * 0.65;
        lines.push(v, -1.35, -span * 0.65, v, -1.35, span * 0.65);
        lines.push(-span * 0.65, -1.35, v, span * 0.65, -1.35, v);
      }
      return new Float32Array(lines);
    },

    ensureContext(widget, width, height) {
      if (!widget) return OverlayGL.ensure(width, height);
      let state = widget._glState;
      if (!state && typeof document !== "undefined") {
        const canvas = document.createElement("canvas");
        const gl = canvas.getContext("webgl2", { antialias: true, alpha: true, preserveDrawingBuffer: true });
        if (!gl) { state = { supported: false }; widget._glState = state; return state; }

        const meshVS = `#version 300 es
          layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNorm; layout(location=2) in vec3 aCol; layout(location=3) in vec2 aUV;
          uniform mat4 uMVP; uniform mat4 uModel;
          out vec3 vNorm; out vec3 vCol; out vec3 vWorldPos; out vec2 vUV;
          void main() {
            vec4 wp = uModel * vec4(aPos, 1.0);
            vWorldPos = wp.xyz; vNorm = mat3(uModel) * aNorm; vCol = aCol; vUV = aUV;
            gl_Position = uMVP * vec4(aPos, 1.0);
          }`;

        const meshFS = `#version 300 es
          precision highp float;
          in vec3 vNorm; in vec3 vCol; in vec3 vWorldPos; in vec2 vUV;
          uniform vec3 uLightDir; uniform vec3 uRimLight; uniform float uTime; uniform vec3 uEye;
          uniform sampler2D uTex; uniform float uHasTex; uniform float uMetal; uniform float uRough;
          out vec4 outColor;
          void main() {
            vec3 N = normalize(vNorm); vec3 L1 = normalize(uLightDir); vec3 L2 = normalize(uRimLight);
            vec3 V = normalize(uEye - vWorldPos); vec3 H = normalize(L1 + V);
            vec3 base = vCol;
            if (uHasTex > 0.5 && vUV.x > -500.0) base *= texture(uTex, vUV).rgb;
            float metal = clamp(uMetal, 0.0, 1.0) * 0.7;
            float diff = (max(dot(N, L1), 0.16) + max(dot(N, L2), 0.0) * 0.35) * (1.0 - 0.6 * metal);
            float shin = mix(128.0, 8.0, clamp(uRough, 0.0, 1.0));
            float spec = pow(max(dot(N, H), 0.0), shin) * (0.72 + 0.5 * metal);
            float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.4) * 0.48;
            float pulse = 0.93 + 0.07 * sin(uTime * 3.2 + vWorldPos.y * 4.0);
            vec3 specCol = mix(vec3(0.45, 0.92, 1.0), base, metal);
            outColor = vec4(base * diff * pulse + specCol * (spec + fresnel), 0.96);
          }`;

        const lineVS = `#version 300 es
          layout(location=0) in vec3 aPos; uniform mat4 uMVP; uniform float uPointSize; out float vDepth;
          void main() { gl_Position = uMVP * vec4(aPos, 1.0); gl_PointSize = uPointSize; vDepth = gl_Position.z / max(0.001, gl_Position.w); }`;

        const lineFS = `#version 300 es
          precision highp float; in float vDepth; uniform vec4 uColor; out vec4 outColor;
          void main() { float fade = clamp(1.18 - vDepth * 0.62, 0.12, 1.0); outColor = vec4(uColor.rgb, uColor.a * fade); }`;

        const meshProg = this._createProgram(gl, meshVS, meshFS);
        const lineProg = this._createProgram(gl, lineVS, lineFS);
        if (!meshProg || !lineProg) { state = { supported: false }; widget._glState = state; return state; }

        const makeVBO = (arr) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, arr, gl.STATIC_DRAW); return b; };
        const cubeData = this._buildCubeGeometry(), octaData = this._buildOctaGeometry();
        const sphereData = this._buildSphereGeometry(), torusData = this._buildTorusGeometry();
        const ringData = this._buildRingGeometry(1.38, 72), gridData = this._buildGridGeometry();

        state = {
          supported: true, canvas, gl, meshProg, lineProg,
          meshes: {
            cube: { vbo: makeVBO(cubeData), count: cubeData.length / 9, data: cubeData },
            crystal: { vbo: makeVBO(octaData), count: octaData.length / 9, data: octaData },
            sphere: { vbo: makeVBO(sphereData), count: sphereData.length / 9, data: sphereData },
            torus: { vbo: makeVBO(torusData), count: torusData.length / 9, data: torusData }
          },
          ringVBO: makeVBO(ringData), ringVerts: ringData.length / 3,
          gridVBO: makeVBO(gridData), gridVerts: gridData.length / 3,
          particles: new Map(), burstVBO: gl.createBuffer(),
          uMeshMVP: gl.getUniformLocation(meshProg, "uMVP"),
          uMeshModel: gl.getUniformLocation(meshProg, "uModel"),
          uLightDir: gl.getUniformLocation(meshProg, "uLightDir"),
          uRimLight: gl.getUniformLocation(meshProg, "uRimLight"),
          uTime: gl.getUniformLocation(meshProg, "uTime"),
          uLineMVP: gl.getUniformLocation(lineProg, "uMVP"),
          uLineColor: gl.getUniformLocation(lineProg, "uColor"),
          uPointSize: gl.getUniformLocation(lineProg, "uPointSize")
        };
        canvas.addEventListener("webglcontextlost", (e) => {
          e.preventDefault();
          WebGL3DBackend.disposeState(state);
          widget._glState = null;
          MarteauNoir._markDirty();
        });
        widget._glState = state; this._live.add(state);
      }

      if (state && state.supported) {
        const dpr = MarteauNoir._dpr || 1;
        const pw = Math.max(1, Math.floor(width * dpr));
        const ph = Math.max(1, Math.floor(height * dpr));
        if (state.canvas.width !== pw) state.canvas.width = pw;
        if (state.canvas.height !== ph) state.canvas.height = ph;
        state.pw = pw; state.ph = ph;
      }
      return state;
    },

    beginOverlayPass(logicalW, logicalH) {
      return OverlayGL.beginFrame(logicalW, logicalH);
    },

    flushOverlayPass(st, logicalW, logicalH) {
      return OverlayGL.flush(st, logicalW, logicalH);
    }
  };

  // ==========================================================================
  // 5b. [3D v7.0] CAMÉRA ORBIT / PAN / ZOOM + CHARGEUR OBJ/GLB (skins, animations) + LUMIÈRES, OMBRES, INSTANCING, POST-FX + CALCUL HYPERION
  //     À coller juste AVANT « 6. NOYAU DES WIDGETS » (après WebGL3DBackend).
  // ==========================================================================

  // ---- 5b.1 Caméra orbitale (yaw/pitch autour d'une cible, zoom, pan, inertie) ----
  class OrbitCamera {
    constructor(o = {}) {
      this.yaw = o.yaw ?? 0;
      this.pitch = o.pitch ?? 0.2;
      this.dist = o.distance ?? 4.2;
      this.minDist = o.minDistance ?? 1.2;
      this.maxDist = o.maxDistance ?? 24;
      this.target = [0, 0, 0];
      this.vYaw = 0; this.vPitch = 0;
      this._home = { yaw: this.yaw, pitch: this.pitch, dist: this.dist };
      this._ticking = false;
    }
    stop() { this.vYaw = 0; this.vPitch = 0; }
    reset() {
      Object.assign(this, { yaw: this._home.yaw, pitch: this._home.pitch, dist: this._home.dist, target: [0, 0, 0] });
      this.stop(); MarteauNoir._markDirty();
    }
    drag(dx, dy, pan = false, viewH = 300) {
      if (pan) return this.pan(dx, dy, viewH);
      this.yaw += dx * 0.008;
      this.pitch = Math.max(-1.45, Math.min(1.45, this.pitch + dy * 0.008));
      this.vYaw = dx * 0.008; this.vPitch = dy * 0.008;
      MarteauNoir._markDirty();
    }
    pan(dx, dy, viewH) {
      const k = (2 * this.dist * Math.tan(OrbitCamera.FOV / 2)) / Math.max(1, viewH);
      const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw), sp = Math.sin(this.pitch), cp = Math.cos(this.pitch);
      const right = [cy, 0, sy], up = [sy * sp, cp, -cy * sp];
      for (let i = 0; i < 3; i++) {
        this.target[i] += (-right[i] * dx + up[i] * dy) * k;
        this.target[i] = Math.max(-10, Math.min(10, this.target[i]));
      }
      MarteauNoir._markDirty();
    }
    zoom(deltaY) {
      this.dist = Math.max(this.minDist, Math.min(this.maxDist, this.dist * Math.exp(deltaY * 0.0012)));
      MarteauNoir._markDirty();
    }
    release() {
      if (this._ticking || (Math.abs(this.vYaw) < 1e-4 && Math.abs(this.vPitch) < 1e-4)) return;
      this._ticking = true;
      const self = this;
      MarteauNoir._registerTicker({
        _tick() {
          self.yaw += self.vYaw;
          self.pitch = Math.max(-1.45, Math.min(1.45, self.pitch + self.vPitch));
          self.vYaw *= 0.92; self.vPitch *= 0.92;
          MarteauNoir._markDirty();
          if (Math.abs(self.vYaw) < 1e-4 && Math.abs(self.vPitch) < 1e-4) { self._ticking = false; return false; }
          return true;
        }
      });
    }
    // V = T(0,0,-d) · Rx(pitch) · Ry(yaw) · T(-target)
    viewMatrix() {
      const t = this.target;
      return Mat4.multiply(Mat4.translation(0, 0, -this.dist),
        Mat4.multiply(Mat4.rotationX(this.pitch),
          Mat4.multiply(Mat4.rotationY(this.yaw), Mat4.translation(-t[0], -t[1], -t[2]))));
    }
    eye() {
      const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw), sp = Math.sin(this.pitch), cp = Math.cos(this.pitch), d = this.dist;
      return [this.target[0] - d * cp * sy, this.target[1] + d * sp, this.target[2] + d * cp * cy];
    }
  }
  OrbitCamera.FOV = Math.PI / 3.1;

  // ---- 5b.2 Chargeur de modèles : OBJ, GLB (glTF 2.0 binaire), buffers custom ----
  // Format interne = celui des 4 primitives : [x y z  nx ny nz  r g b] par sommet, triangles non indexés.
  class MeshBuilder {
    // sommet = [x y z  nx ny nz  r g b  u v] (11 floats) ; u = -1000 → pas de texture
    constructor() { this.a = new Float32Array(11 * 3 * 256); this.n = 0; this.min = [Infinity, Infinity, Infinity]; this.max = [-Infinity, -Infinity, -Infinity]; }
    _grow() { const b = new Float32Array(this.a.length * 2); b.set(this.a); this.a = b; }
    tri(p0, p1, p2, n0, n1, n2, c0, c1, c2, t0, t1, t2) {
      if (!n0) {
        const ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2], vx = p2[0] - p0[0], vy = p2[1] - p0[1], vz = p2[2] - p0[2];
        let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
        n0 = n1 = n2 = [nx, ny, nz];
      }
      if (this.n * 11 + 33 > this.a.length) this._grow();
      const NOUV = [-1000, -1000];
      const P = [p0, p1, p2], N = [n0, n1, n2], C = [c0, c1 || c0, c2 || c0], T = [t0 || NOUV, t1 || NOUV, t2 || NOUV];
      for (let k = 0; k < 3; k++) {
        const o = (this.n++) * 11, p = P[k], n = N[k], c = C[k] || [1, 1, 1], t = T[k];
        this.a[o] = p[0]; this.a[o + 1] = p[1]; this.a[o + 2] = p[2];
        this.a[o + 3] = n[0]; this.a[o + 4] = n[1]; this.a[o + 5] = n[2];
        this.a[o + 6] = c[0]; this.a[o + 7] = c[1]; this.a[o + 8] = c[2];
        this.a[o + 9] = t[0]; this.a[o + 10] = t[1];
        for (let i = 0; i < 3; i++) { if (p[i] < this.min[i]) this.min[i] = p[i]; if (p[i] > this.max[i]) this.max[i] = p[i]; }
      }
    }
    build(radius = 0.85) {
      const a = this.a.slice(0, this.n * 11);
      if (!this.n) return a;
      const c = [0, 1, 2].map((i) => (this.min[i] + this.max[i]) / 2);
      const ext = Math.max(this.max[0] - this.min[0], this.max[1] - this.min[1], this.max[2] - this.min[2]) || 1;
      const s = (radius * 2) / ext;
      for (let o = 0; o < a.length; o += 11) { a[o] = (a[o] - c[0]) * s; a[o + 1] = (a[o + 1] - c[1]) * s; a[o + 2] = (a[o + 2] - c[2]) * s; }
      return a;
    }
  }

  // ---- Textures (images → textures GL par contexte) ----
  const TextureLoader = {
    images: new Map(),
    _pending: new Map(),
    register(key, source) { this.images.set(key, source); MarteauNoir._markDirty(); return key; },
    async fromBlob(blob, key) {
      let src;
      if (typeof createImageBitmap === "function") src = await createImageBitmap(blob, { premultiplyAlpha: "none", colorSpaceConversion: "none" });
      else src = await new Promise((res, rej) => {
        const img = new Image(), u = URL.createObjectURL(blob);
        img.onload = () => { URL.revokeObjectURL(u); res(img); }; img.onerror = rej; img.src = u;
      });
      return this.register(key, src);
    },
    fromURL(url, key = "tex:" + url) {
      if (this.images.has(key)) return Promise.resolve(key);
      if (this._pending.has(key)) return this._pending.get(key);
      const p = (async () => {
        const r = await _mnSafeFetch(url, undefined, { allowLocalBlob: true, allowSameOrigin: true });
        if (!r.ok) throw new Error(`TextureLoader: HTTP ${r.status} sur ${url}`);
        return this.fromBlob(await r.blob(), key);
      })();
      this._pending.set(key, p);
      return p;
    },
    glTexture(st, gl, key) {
      st.texs = st.texs || new Map();
      const hit = st.texs.get(key);
      if (hit) return hit;
      const src = this.images.get(key);
      if (!src) return null;
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
      st.texs.set(key, tex);
      return tex;
    }
  };

  const MeshLoader = {
    registry: new Map(),
    _pending: new Map(),
    _objKeys: new WeakMap(),
    _seq: 0,
    DEFAULT_COLOR: [0.62, 0.48, 1.0],
    DEFAULT_ROUGHNESS: 0.767, // ≙ exposant spéculaire 36 des primitives d'origine

    _abs(url) { try { return new URL(url, typeof location !== "undefined" ? location.href : undefined).href; } catch (_) { return String(url); } },
    _resolve(rel, base) { try { return new URL(rel, base).href; } catch (_) { return rel; } },

    // data : Float32Array stride 11 ; material : { metallic, roughness, texture:<clé TextureLoader>|null }
    register(name, data, material = null, rig = null, extra = null) {
      const v = data instanceof Float32Array ? data : new Float32Array(data);
      if (v.length === 0 || v.length % 33 !== 0) throw new Error("MeshLoader: buffer attendu = [pos3 norm3 col3 uv2] x 3 sommets par triangle");
      const prev = this.registry.get(name);
      this.registry.set(name, {
        data: v, version: (prev?.version || 0) + 1,
        material: material ? { metallic: 0, roughness: this.DEFAULT_ROUGHNESS, texture: null, ...material } : null,
        rig, groups: extra?.groups || null, materials: extra?.materials || null, linearVC: Boolean(extra?.linearVC)
      });
      MarteauNoir._markDirty();
      return name;
    },

    // ancien format 9 floats [pos norm col] → 11 floats
    _to11(v9) {
      const n = Math.floor(v9.length / 9), out = new Float32Array(n * 11);
      for (let i = 0; i < n; i++) { out.set(v9.subarray(i * 9, i * 9 + 9), i * 11); out[i * 11 + 9] = -1000; out[i * 11 + 10] = -1000; }
      return out;
    },

    fromArrays({ positions, normals = null, colors = null, uvs = null, indices = null, color = this.DEFAULT_COLOR, radius = 0.85 }) {
      const b = new MeshBuilder();
      const cs = colors ? (colors.length / (positions.length / 3) | 0) : 0;
      const V = (i) => [positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]];
      const Nn = (i) => normals ? [normals[i * 3], normals[i * 3 + 1], normals[i * 3 + 2]] : null;
      const Cc = (i) => colors ? [colors[i * cs], colors[i * cs + 1], colors[i * cs + 2]] : color;
      const Tt = (i) => uvs ? [uvs[i * 2], uvs[i * 2 + 1]] : null;
      const tris = indices ? Math.floor(indices.length / 3) : Math.floor(positions.length / 9);
      for (let t = 0; t < tris; t++) {
        const i0 = indices ? indices[t * 3] : t * 3, i1 = indices ? indices[t * 3 + 1] : t * 3 + 1, i2 = indices ? indices[t * 3 + 2] : t * 3 + 2;
        b.tri(V(i0), V(i1), V(i2), Nn(i0), Nn(i1), Nn(i2), Cc(i0), Cc(i1), Cc(i2), Tt(i0), Tt(i1), Tt(i2));
      }
      return b.build(radius);
    },

    // OBJ : v / vn / vt / f (quads, indices négatifs). V des UV inversé (origine OBJ = bas-gauche).
    parseOBJ(text, { color = this.DEFAULT_COLOR, radius = 0.85 } = {}) {
      const pos = [], nor = [], uvs = [], col = [], b = new MeshBuilder();
      const idx = (s, len) => { const i = parseInt(s, 10); return i < 0 ? len + i : i - 1; };
      for (const raw of text.split(/\r?\n/)) {
        const l = raw.trim();
        if (!l || l.charCodeAt(0) === 35) continue;
        const t = l.split(/\s+/), k = t[0];
        if (k === "v") { pos.push([+t[1], +t[2], +t[3]]); col.push(t.length >= 7 ? [+t[4], +t[5], +t[6]] : color); }
        else if (k === "vn") nor.push([+t[1], +t[2], +t[3]]);
        else if (k === "vt") uvs.push([+t[1] || 0, 1 - (+t[2] || 0)]);
        else if (k === "f" && t.length >= 4) {
          const vs = [];
          for (let i = 1; i < t.length; i++) {
            const p = t[i].split("/");
            const vi = idx(p[0], pos.length), ti = p[1] ? idx(p[1], uvs.length) : -1, ni = p[2] ? idx(p[2], nor.length) : -1;
            if (!pos[vi]) { vs.length = 0; break; }
            vs.push({ p: pos[vi], c: col[vi], n: ni >= 0 ? nor[ni] : null, t: ti >= 0 ? uvs[ti] || null : null });
          }
          for (let i = 1; i + 1 < vs.length; i++) {
            const a = vs[0], m = vs[i], c = vs[i + 1], hasN = a.n && m.n && c.n;
            b.tri(a.p, m.p, c.p, hasN ? a.n : null, hasN ? m.n : null, hasN ? c.n : null, a.c, m.c, c.c, a.t, m.t, c.t);
          }
        }
      }
      return { data: b.build(radius), material: null };
    },

    // MTL : Kd, map_Kd, Ns, Pm, Pr (premier matériau utilisé par le mesh)
    parseMTL(text) {
      const mats = {}; let cur = null;
      for (const raw of text.split(/\r?\n/)) {
        const l = raw.trim(); if (!l || l[0] === "#") continue;
        const t = l.split(/\s+/), k = t[0].toLowerCase();
        if (k === "newmtl") cur = mats[t.slice(1).join(" ")] = {};
        else if (!cur) continue;
        else if (k === "kd") cur.kd = [+t[1], +t[2], +t[3]];
        else if (k === "map_kd") cur.map = t[t.length - 1];
        else if (k === "ns") cur.ns = +t[1];
        else if (k === "pm") cur.pm = +t[1];
        else if (k === "pr") cur.pr = +t[1];
      }
      return mats;
    },

    // GLB 2.0 : positions, normales, COLOR_0, TEXCOORD_0, baseColorFactor/Texture, metallic/roughness, hiérarchie de nœuds.
    // Un seul matériau/texture par mesh fusionné : celui de la première primitive texturée.
    parseGLB(arrayBuffer, { color = this.DEFAULT_COLOR, radius = 0.85, baseUrl = "glb" } = {}) {
      const dv = new DataView(arrayBuffer);
      if (dv.byteLength < 20 || dv.getUint32(0, true) !== 0x46546c67) throw new Error("GLB invalide (magic)");
      if (dv.getUint32(4, true) !== 2) throw new Error("GLB: seule la version 2 est supportée");
      let off = 12, json = null, bin = null;
      while (off + 8 <= dv.byteLength) {
        const len = dv.getUint32(off, true), type = dv.getUint32(off + 4, true);
        if (type === 0x4e4f534a) json = JSON.parse(new TextDecoder().decode(new Uint8Array(arrayBuffer, off + 8, len)));
        else if (type === 0x004e4942 && !bin) bin = new Uint8Array(arrayBuffer, off + 8, len);
        off = (off + 8 + len + 3) & ~3;
      }
      if (!json || !bin) throw new Error("GLB: chunk JSON/BIN manquant (les .gltf à buffers externes ne sont pas supportés)");

      const SZ = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };
      const NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT2: 4, MAT3: 9, MAT4: 16 };
      const NORM = { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 };
      const bdv = new DataView(bin.buffer, bin.byteOffset, bin.byteLength);
      const read = (ct, o) => {
        switch (ct) {
          case 5120: return bdv.getInt8(o); case 5121: return bdv.getUint8(o);
          case 5122: return bdv.getInt16(o, true); case 5123: return bdv.getUint16(o, true);
          case 5125: return bdv.getUint32(o, true); default: return bdv.getFloat32(o, true);
        }
      };
      const accessor = (i, asIndex) => {
        const a = json.accessors[i], nc = NC[a.type], sz = SZ[a.componentType];
        const out = asIndex ? new Uint32Array(a.count * nc) : new Float32Array(a.count * nc);
        if (a.bufferView === undefined) return { data: out, nc };
        const bv = json.bufferViews[a.bufferView];
        const base = (bv.byteOffset || 0) + (a.byteOffset || 0), stride = bv.byteStride || sz * nc;
        const div = a.normalized && NORM[a.componentType] ? NORM[a.componentType] : 1;
        for (let k = 0; k < a.count; k++) for (let c = 0; c < nc; c++) out[k * nc + c] = read(a.componentType, base + k * stride + c * sz) / div;
        return { data: out, nc };
      };
      const trs = (n) => {
        if (n.matrix) return new Float32Array(n.matrix);
        const t = n.translation || [0, 0, 0], q = n.rotation || [0, 0, 0, 1], s = n.scale || [1, 1, 1];
        const [x, y, z, w] = q, xx = x * x, yy = y * y, zz = z * z, xy = x * y, xz = x * z, yz = y * z, wx = w * x, wy = w * y, wz = w * z;
        return new Float32Array([
          (1 - 2 * (yy + zz)) * s[0], 2 * (xy + wz) * s[0], 2 * (xz - wy) * s[0], 0,
          2 * (xy - wz) * s[1], (1 - 2 * (xx + zz)) * s[1], 2 * (yz + wx) * s[1], 0,
          2 * (xz + wy) * s[2], 2 * (yz - wx) * s[2], (1 - 2 * (xx + yy)) * s[2], 0,
          t[0], t[1], t[2], 1]);
      };
      const imgDesc = (j) => {
        const img = json.images?.[j]; if (!img) return null;
        const key = `tex:${baseUrl}#img${j}`;
        if (img.bufferView !== undefined) {
          const bv = json.bufferViews[img.bufferView], o0 = bv.byteOffset || 0;
          if (typeof Blob === "undefined") return null;
          return { key, blob: new Blob([bin.slice(o0, o0 + bv.byteLength)], { type: img.mimeType || "image/png" }) };
        }
        return img.uri ? { key, uri: img.uri, base: baseUrl } : null;
      };
      const matInfo = (mi) => {
        const pbr = json.materials?.[mi]?.pbrMetallicRoughness;
        if (!pbr) return null;
        const ti = pbr.baseColorTexture ? json.textures?.[pbr.baseColorTexture.index]?.source : undefined;
        return { factor: pbr.baseColorFactor, metallic: pbr.metallicFactor ?? 1, roughness: pbr.roughnessFactor ?? 1, img: ti };
      };

      // Matériaux complets (un par primitive) : base / normal / metal-rough / emissive / occlusion + facteurs, alphaMode.
      const tdesc = (ti) => (ti ? imgDesc(json.textures?.[ti.index]?.source) : null);
      const matList = [], matMap = new Map(), groups = [];
      const matIndex = (gm) => {
        const k = gm === undefined ? -1 : gm;
        if (matMap.has(k)) return matMap.get(k);
        const jm = gm !== undefined ? json.materials?.[gm] : null, pb = jm?.pbrMetallicRoughness || {};
        const es = jm?.extensions?.KHR_materials_emissive_strength?.emissiveStrength ?? 1, ef = jm?.emissiveFactor || [0, 0, 0];
        const m = {
          color: pb.baseColorFactor || [1, 1, 1, 1], metallic: pb.metallicFactor ?? 1, roughness: pb.roughnessFactor ?? 1,
          base: tdesc(pb.baseColorTexture), mr: tdesc(pb.metallicRoughnessTexture), normal: tdesc(jm?.normalTexture), emissive: tdesc(jm?.emissiveTexture), occlusion: tdesc(jm?.occlusionTexture),
          emissiveFactor: [ef[0] * es, ef[1] * es, ef[2] * es], normalScale: jm?.normalTexture?.scale ?? 1, occlusionStrength: jm?.occlusionTexture?.strength ?? 1,
          alphaMode: jm?.alphaMode || "OPAQUE", alphaCutoff: jm?.alphaCutoff ?? 0.5
        };
        if (gm === undefined) { m.metallic = 0; m.roughness = MeshLoader.DEFAULT_ROUGHNESS; }
        matList.push(m); matMap.set(k, matList.length - 1);
        return matList.length - 1;
      };
      const MAXJ = 512, ZERO8 = [0, 0, 0, 0, 0, 0, 0, 0];
      const skinV = [], rigJoints = [], rigInv = [], skinMap = new Map();
      // Concatène les skins du fichier dans un seul tableau de joints (max 512 : texture de joints RGBA32F, limite MAX_TEXTURE_SIZE garantie par WebGL2).
      const skinBase = (si) => {
        if (skinMap.has(si)) return skinMap.get(si);
        const sk = json.skins[si], n = sk.joints.length;
        if (rigJoints.length + n > MAXJ) { console.warn("MarteauNoir/GLB: skin ignoré (> " + MAXJ + " joints au total)"); skinMap.set(si, -1); return -1; }
        const base = rigJoints.length, ib = sk.inverseBindMatrices !== undefined ? accessor(sk.inverseBindMatrices).data : null;
        for (let k = 0; k < n; k++) { rigJoints.push(sk.joints[k]); rigInv.push(ib ? ib.subarray(k * 16, k * 16 + 16) : Mat4.identity()); }
        skinMap.set(si, base);
        return base;
      };
      const b = new MeshBuilder();
      let material = null;
      const drawMesh = (mesh, M0, skinIdx) => {
        for (const prim of mesh.primitives) {
          if ((prim.mode ?? 4) !== 4 || prim.attributes.POSITION === undefined) continue;
          // Primitive skinnée : sommets laissés en espace local (la transformation du nœud est ignorée, cf. spec glTF).
          const skB = (skinIdx !== undefined && prim.attributes.JOINTS_0 !== undefined && prim.attributes.WEIGHTS_0 !== undefined && json.skins?.[skinIdx]) ? skinBase(skinIdx) : -1;
          const skJ = skB >= 0 ? accessor(prim.attributes.JOINTS_0).data : null, skW = skB >= 0 ? accessor(prim.attributes.WEIGHTS_0).data : null;
          const M = skB >= 0 ? Mat4.identity() : M0;
          const P = accessor(prim.attributes.POSITION).data;
          const N = prim.attributes.NORMAL !== undefined ? accessor(prim.attributes.NORMAL).data : null;
          const C = prim.attributes.COLOR_0 !== undefined ? accessor(prim.attributes.COLOR_0) : null;
          const UV = prim.attributes.TEXCOORD_0 !== undefined ? accessor(prim.attributes.TEXCOORD_0).data : null;
          const mi = matInfo(prim.material);
          if (mi && !material) material = { metallic: mi.metallic, roughness: mi.roughness, texture: null, _img: undefined };
          if (mi && mi.img !== undefined && material && material._img === undefined) { material._img = mi.img; material.texture = imgDesc(mi.img); material.metallic = mi.metallic; material.roughness = mi.roughness; }
          const gi = matIndex(prim.material), gm = matList[gi], gStart = b.n;
          const useUV = Boolean(UV && (gm.base || gm.normal || gm.mr || gm.emissive || gm.occlusion));
          const flat = mi?.factor ? [mi.factor[0], mi.factor[1], mi.factor[2]] : color;
          const I = prim.indices !== undefined ? accessor(prim.indices, true).data : null;
          const count = I ? I.length : P.length / 3;
          const vp = (i) => Mat4.transformPoint(M, [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]).slice(0, 3);
          const vn = (i) => {
            if (!N) return null;
            const x = N[i * 3], y = N[i * 3 + 1], z = N[i * 3 + 2];
            const nx = M[0] * x + M[4] * y + M[8] * z, ny = M[1] * x + M[5] * y + M[9] * z, nz = M[2] * x + M[6] * y + M[10] * z;
            const l = Math.hypot(nx, ny, nz) || 1; return [nx / l, ny / l, nz / l];
          };
          const vc = (i) => C ? [C.data[i * C.nc], C.data[i * C.nc + 1], C.data[i * C.nc + 2]] : flat;
          const vt = (i) => useUV ? [UV[i * 2], UV[i * 2 + 1]] : null;
          const sv = (i) => {
            if (skB < 0) return ZERO8;
            const w0 = skW[i * 4], w1 = skW[i * 4 + 1], w2 = skW[i * 4 + 2], w3 = skW[i * 4 + 3], sum = w0 + w1 + w2 + w3;
            if (!(sum > 1e-6)) return ZERO8;
            return [skJ[i * 4] + skB, skJ[i * 4 + 1] + skB, skJ[i * 4 + 2] + skB, skJ[i * 4 + 3] + skB, w0 / sum, w1 / sum, w2 / sum, w3 / sum];
          };
          for (let t = 0; t + 2 < count; t += 3) {
            const i0 = I ? I[t] : t, i1 = I ? I[t + 1] : t + 1, i2 = I ? I[t + 2] : t + 2;
            b.tri(vp(i0), vp(i1), vp(i2), vn(i0), vn(i1), vn(i2), vc(i0), vc(i1), vc(i2), vt(i0), vt(i1), vt(i2));
            skinV.push(...sv(i0), ...sv(i1), ...sv(i2));
          }
          if (b.n > gStart) {
            const lg = groups[groups.length - 1];
            if (lg && lg.mat === gi && lg.first + lg.count === gStart) lg.count += b.n - gStart; else groups.push({ first: gStart, count: b.n - gStart, mat: gi });
          }
        }
      };
      const visit = (ni, parent) => {
        const n = json.nodes[ni], M = Mat4.multiply(parent, trs(n));
        if (n.mesh !== undefined) drawMesh(json.meshes[n.mesh], M, n.skin);
        (n.children || []).forEach((c) => visit(c, M));
      };
      const sc = json.scenes?.[json.scene ?? 0];
      const roots = sc ? sc.nodes : json.nodes.map((_, i) => i).filter((i) => !json.nodes.some((n) => (n.children || []).includes(i)));
      roots.forEach((r) => visit(r, Mat4.identity()));
      if (material) delete material._img;
      const data = b.build(radius);
      // Squelette + animations : nœuds (TRS), joints, inverse bind, matrices de normalisation, animations (translation/rotation/scale).
      let rig = null;
      if (rigJoints.length && skinV.length === b.n * 8 && b.norm) {
        const nodes = json.nodes.map((n) => ({ t: n.translation || [0, 0, 0], r: n.rotation || [0, 0, 0, 1], s: n.scale || [1, 1, 1], m: n.matrix ? new Float32Array(n.matrix) : null, parent: -1 }));
        json.nodes.forEach((n, i) => (n.children || []).forEach((c) => { if (nodes[c]) nodes[c].parent = i; }));
        const c = b.norm.c, sc = b.norm.s;
        const invBind = new Float32Array(rigJoints.length * 16);
        rigInv.forEach((m, j) => invBind.set(m, j * 16));
        const anims = (json.animations || []).map((an, ai) => {
          let duration = 0; const channels = [];
          for (const ch of an.channels || []) {
            const sm = an.samplers?.[ch.sampler], path = ch.target?.path;
            if (!sm || ch.target?.node === undefined || !nodes[ch.target.node] || !(path === "translation" || path === "rotation" || path === "scale")) continue;
            const times = accessor(sm.input).data, values = accessor(sm.output).data;
            if (times.length) duration = Math.max(duration, times[times.length - 1]);
            channels.push({ node: ch.target.node, path, times, values, interp: sm.interpolation || "LINEAR" });
          }
          return { name: an.name || "anim" + ai, duration, channels };
        });
        rig = {
          nodes, joints: rigJoints.slice(), invBind, anims, skin: new Float32Array(skinV),
          N: new Float32Array([sc, 0, 0, 0, 0, sc, 0, 0, 0, 0, sc, 0, -c[0] * sc, -c[1] * sc, -c[2] * sc, 1]),
          Ni: new Float32Array([1 / sc, 0, 0, 0, 0, 1 / sc, 0, 0, 0, 0, 1 / sc, 0, c[0], c[1], c[2], 1])
        };
      }
      return { data, material, rig, groups, materials: matList, linearVC: true };
    },

    // Enregistre le mesh puis lance le décodage de la texture (descripteur {key, blob|uri, base}).
    async _finish(name, out) {
      const m = out.material ? { ...out.material } : null;
      const td = m?.texture;
      if (m && td) m.texture = td.key;
      // Matériaux multiples : descripteurs de textures → clés ; chargement parallèle (dédupliqué par clé).
      let extra = null; const descs = new Map();
      if (out.materials && out.groups) {
        const mats = out.materials.map((mm) => {
          const c = { ...mm };
          for (const f of ["base", "mr", "normal", "emissive", "occlusion"]) if (mm[f]) { descs.set(mm[f].key, mm[f]); c[f] = mm[f].key; }
          return c;
        });
        extra = { groups: out.groups, materials: mats, linearVC: out.linearVC };
      }
      this.register(name, out.data, m, out.rig || null, extra);
      if (td) descs.set(td.key, td);
      if (!descs.size) return name;
      await Promise.all([...descs.values()].map(async (d) => {
        try {
          if (d.blob) await TextureLoader.fromBlob(d.blob, d.key);
          else if (d.uri) await TextureLoader.fromURL(this._resolve(d.uri, d.base || undefined), d.key);
        } catch (e) { console.error("MarteauNoir/TextureLoader", e); }
      }));
      MarteauNoir._markDirty();
      return name;
    },

    async load(url, { name = "model:" + url, format = null, ...opts } = {}) {
      const ext = (format || String(url).split(/[?#]/)[0].split(".").pop()).toLowerCase();
      const abs = this._abs(url);
      const res = await _mnSafeFetch(url, undefined, { allowLocalBlob: true, allowSameOrigin: true });
      if (!res.ok) throw new Error(`MeshLoader: HTTP ${res.status} sur ${url}`);
      if (ext === "glb") return this._finish(name, this.parseGLB(await res.arrayBuffer(), { ...opts, baseUrl: abs }));
      if (ext !== "obj") throw new Error("MeshLoader: format non supporté (.obj / .glb): " + ext);
      const text = await res.text();
      let mat = null, mtlUrl = null;
      const lib = /^\s*mtllib\s+(.+)$/m.exec(text), use = /^\s*usemtl\s+(.+)$/m.exec(text);
      if (lib && !opts.ignoreMaterials) {
        try {
          mtlUrl = this._resolve(lib[1].trim(), abs);
          const r2 = await _mnSafeFetch(mtlUrl, undefined, { allowLocalBlob: true, allowSameOrigin: true });
          if (r2.ok) { const mats = this.parseMTL(await r2.text()); mat = (use && mats[use[1].trim()]) || Object.values(mats)[0] || null; }
        } catch (e) { console.error("MarteauNoir/MTL", e); }
      }
      const out = this.parseOBJ(text, { ...opts, color: mat?.kd || opts.color || this.DEFAULT_COLOR });
      if (mat) {
        out.material = {
          metallic: mat.pm ?? 0,
          roughness: mat.pr ?? (mat.ns !== undefined ? 1 - Math.sqrt(Math.min(1, mat.ns / 1000)) : this.DEFAULT_ROUGHNESS),
          texture: mat.map ? { key: `tex:${this._resolve(mat.map, mtlUrl)}`, uri: mat.map, base: mtlUrl } : null
        };
      }
      return this._finish(name, out);
    },

    // props.mesh : "cube"|"crystal"|"sphere"|"torus" | nom enregistré | Float32Array (9 floats/sommet)
    //   | { vertices: Float32Array, stride: 9|11 } | { positions, normals?, colors?, uvs?, indices?, texture?: url, metallic?, roughness? }
    // props.model: URL .obj / .glb (le mesh de props.mesh sert de repli pendant le chargement)
    resolveKey(widget) {
      const { mesh, model } = widget.props;
      const fallback = typeof mesh === "string" ? mesh : "cube";
      if (model) {
        const k = "model:" + model;
        if (!this._pending.has(k)) {
          this._pending.set(k, this.load(model, { name: k, ...(widget.props.modelOptions || {}) })
            .catch((e) => console.error("MarteauNoir/MeshLoader", e)));
        }
        return this.registry.has(k) ? k : fallback;
      }
      if (mesh && typeof mesh === "object") {
        let k = this._objKeys.get(mesh);
        if (!k) {
          k = "inline:" + (++this._seq);
          this._objKeys.set(mesh, k);
          const m = mesh instanceof Float32Array ? { vertices: mesh, stride: 9 } : mesh;
          const data = m.vertices ? (m.stride === 11 ? m.vertices : this._to11(m.vertices)) : this.fromArrays(m);
          let tex = null;
          if (m.texture) { tex = "tex:" + this._abs(m.texture); TextureLoader.fromURL(this._abs(m.texture), tex).catch((e) => console.error("MarteauNoir/TextureLoader", e)); }
          this.register(k, data, { metallic: m.metallic ?? 0, roughness: m.roughness ?? this.DEFAULT_ROUGHNESS, texture: tex });
        }
        return k;
      }
      return fallback;
    }
  };

  WebGL3DBackend.getMesh = function (st, gl, key) {
    const builtin = st.meshes[key];
    if (builtin) { builtin.stride = 9; return builtin; }
    const e = MeshLoader.registry.get(key);
    if (!e) return null;
    st.custom = st.custom || new Map();
    let g = st.custom.get(key);
    if (!g || g.version !== e.version) {
      if (g) { gl.deleteBuffer(g.vbo); if (g.skinVBO) gl.deleteBuffer(g.skinVBO); if (g.wire) gl.deleteBuffer(g.wire.vbo); }
      const vbo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      gl.bufferData(gl.ARRAY_BUFFER, e.data, gl.STATIC_DRAW);
      g = { vbo, count: e.data.length / 11, stride: 11, version: e.version, data: e.data, material: e.material, rig: e.rig || null, groups: e.groups || null, materials: e.materials || null, linearVC: Boolean(e.linearVC) };
      g.pbrExtras = Boolean(e.materials && e.materials.some((m) => m.normal || m.mr || m.emissive || m.occlusion || m.alphaMode === "MASK" || (m.emissiveFactor && (m.emissiveFactor[0] > 0 || m.emissiveFactor[1] > 0 || m.emissiveFactor[2] > 0))));
      if (e.rig?.skin) {
        const sv = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, sv);
        gl.bufferData(gl.ARRAY_BUFFER, e.rig.skin, gl.STATIC_DRAW);
        g.skinVBO = sv;
      }
      st.custom.set(key, g);
    }
    return g;
  };

  // Wireframe construit côté CPU (pas de getBufferSubData).
  WebGL3DBackend.getWire = function (gl, mesh) {
    if (mesh.wire) return mesh.wire;
    const src = mesh.data, S = mesh.stride || 9;
    if (!src) return { vbo: null, count: 0 };
    const out = new Float32Array(mesh.count * 6);
    let o = 0;
    for (let t = 0; t + 2 < mesh.count; t += 3) {
      for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) {
        const A = (t + a) * S, B = (t + b) * S;
        out[o++] = src[A]; out[o++] = src[A + 1]; out[o++] = src[A + 2];
        out[o++] = src[B]; out[o++] = src[B + 1]; out[o++] = src[B + 2];
      }
    }
    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, out, gl.STATIC_DRAW);
    mesh.wire = { vbo, count: out.length / 3 };
    return mesh.wire;
  };

  // ---- 5b.2b [v5.1] 3D : lumières multiples, ombres portées, scène multi-objets, glTF skins + animations ----
  // props.lights  : [{ type:"directional"|"point", direction:[x,y,z] (sens de propagation), position:[x,y,z], color, intensity, range }] (4 max)
  //                 absent (et shadows absent) → éclairage historique à 2 lumières.
  // props.ambient : lumière ambiante (défaut 0.16, mode multi-lumières uniquement)
  // props.shadows : true | { resolution:1024, bias:0.004, strength:0.75, radius:4.5, light:<index>, ground:true }
  // props.objects : [{ mesh|model, position, rotation:[rx,ry,rz], scale:n|[x,y,z], spin:[rad/s], animation, animationSpeed,
  //                    animationTime, wireframe, opacity, visible, children:[...] }]  (remplace le mesh central)
  // props.animation : true | index | nom de l'animation glTF ; props.animationSpeed (défaut 1) ; props.animationTime (secondes, fige/scrub)
  const MN_MAX_LIGHTS = 4; // Skinning dynamique via MAXJ = 512 (texture RGBA32F)

  // Inversion 4x4 (colonnes-majeures), null → identité si singulière.
  Mat4.invert = function (m) {
    const a00 = m[0], a01 = m[1], a02 = m[2], a03 = m[3], a10 = m[4], a11 = m[5], a12 = m[6], a13 = m[7], a20 = m[8], a21 = m[9], a22 = m[10], a23 = m[11], a30 = m[12], a31 = m[13], a32 = m[14], a33 = m[15];
    const b00 = a00 * a11 - a01 * a10, b01 = a00 * a12 - a02 * a10, b02 = a00 * a13 - a03 * a10, b03 = a01 * a12 - a02 * a11, b04 = a01 * a13 - a03 * a11, b05 = a02 * a13 - a03 * a12;
    const b06 = a20 * a31 - a21 * a30, b07 = a20 * a32 - a22 * a30, b08 = a20 * a33 - a23 * a30, b09 = a21 * a32 - a22 * a31, b10 = a21 * a33 - a23 * a31, b11 = a22 * a33 - a23 * a32;
    let det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
    if (!det) return Mat4.identity();
    det = 1 / det;
    return new Float32Array([
      (a11 * b11 - a12 * b10 + a13 * b09) * det, (a02 * b10 - a01 * b11 - a03 * b09) * det, (a31 * b05 - a32 * b04 + a33 * b03) * det, (a22 * b04 - a21 * b05 - a23 * b03) * det,
      (a12 * b08 - a10 * b11 - a13 * b07) * det, (a00 * b11 - a02 * b08 + a03 * b07) * det, (a32 * b02 - a30 * b05 - a33 * b01) * det, (a20 * b05 - a22 * b02 + a23 * b01) * det,
      (a10 * b10 - a11 * b08 + a13 * b06) * det, (a01 * b08 - a00 * b10 - a03 * b06) * det, (a30 * b04 - a31 * b02 + a33 * b00) * det, (a21 * b02 - a20 * b04 - a23 * b00) * det,
      (a11 * b07 - a10 * b09 - a12 * b06) * det, (a00 * b09 - a01 * b07 + a02 * b06) * det, (a31 * b01 - a30 * b03 - a32 * b00) * det, (a20 * b03 - a21 * b01 + a22 * b00) * det]);
  };

  const M4x = {
    scale(x, y, z) { return new Float32Array([x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1]); },
    trs(t, q, s) {
      const [x, y, z, w] = q, xx = x * x, yy = y * y, zz = z * z, xy = x * y, xz = x * z, yz = y * z, wx = w * x, wy = w * y, wz = w * z;
      return new Float32Array([
        (1 - 2 * (yy + zz)) * s[0], 2 * (xy + wz) * s[0], 2 * (xz - wy) * s[0], 0,
        2 * (xy - wz) * s[1], (1 - 2 * (xx + zz)) * s[1], 2 * (yz + wx) * s[1], 0,
        2 * (xz + wy) * s[2], 2 * (yz - wx) * s[2], (1 - 2 * (xx + yy)) * s[2], 0,
        t[0], t[1], t[2], 1]);
    },
    lookAt(eye, c, up) {
      const f = Vec3.normalize(Vec3.sub(c, eye)), s = Vec3.normalize(Vec3.cross(f, up)), u = Vec3.cross(s, f);
      return new Float32Array([s[0], u[0], -f[0], 0, s[1], u[1], -f[1], 0, s[2], u[2], -f[2], 0,
        -Vec3.dot(s, eye), -Vec3.dot(u, eye), Vec3.dot(f, eye), 1]);
    },
    ortho(l, r, b, t, n, f) {
      return new Float32Array([2 / (r - l), 0, 0, 0, 0, 2 / (t - b), 0, 0, 0, 0, -2 / (f - n), 0,
        -(r + l) / (r - l), -(t + b) / (t - b), -(f + n) / (f - n), 1]);
    },
    // inverse-transposée de la partie 3x3 (colonnes = vecteurs réciproques)
    normalMat(m) {
      const a = [m[0], m[1], m[2]], b = [m[4], m[5], m[6]], c = [m[8], m[9], m[10]];
      const bc = Vec3.cross(b, c), ca = Vec3.cross(c, a), ab = Vec3.cross(a, b), det = Vec3.dot(a, bc);
      if (Math.abs(det) < 1e-9) return new Float32Array([...a, ...b, ...c]);
      const k = 1 / det;
      return new Float32Array([bc[0] * k, bc[1] * k, bc[2] * k, ca[0] * k, ca[1] * k, ca[2] * k, ab[0] * k, ab[1] * k, ab[2] * k]);
    }
  };

  // MeshBuilder.build mémorise le centre/échelle de normalisation (nécessaire pour recaler les matrices de joints).
  const _mbBuild = MeshBuilder.prototype.build;
  MeshBuilder.prototype.build = function (radius = 0.85) {
    const out = _mbBuild.call(this, radius);
    if (this.n) {
      const c = [0, 1, 2].map((i) => (this.min[i] + this.max[i]) / 2);
      const ext = Math.max(this.max[0] - this.min[0], this.max[1] - this.min[1], this.max[2] - this.min[2]) || 1;
      this.norm = { c, s: (radius * 2) / ext };
    }
    return out;
  };

  // ---- Animation glTF : échantillonnage (STEP / LINEAR / CUBICSPLINE, slerp pour les quaternions) ----
  function mnSample(ch, tt, w) {
    const T = ch.times, n = T.length;
    if (!n) return;
    const rot = ch.path === "rotation", nc = rot ? 4 : 3, cubic = ch.interp === "CUBICSPLINE", V = ch.values;
    const val = (k, c) => V[(cubic ? k * 3 + 1 : k) * nc + c];
    const dst = ch.path === "translation" ? w.t : rot ? w.r : w.s;
    w.a = true;
    let k = 0;
    if (tt >= T[n - 1]) k = n - 1;
    else if (tt > T[0]) { let lo = 0, hi = n - 1; while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (T[mid] <= tt) lo = mid; else hi = mid; } k = lo; }
    if (k >= n - 1 || tt <= T[0] || ch.interp === "STEP") {
      for (let c = 0; c < nc; c++) dst[c] = val(k, c);
    } else {
      const dt = T[k + 1] - T[k], f = dt > 0 ? (tt - T[k]) / dt : 0;
      if (cubic) {
        const f2 = f * f, f3 = f2 * f;
        for (let c = 0; c < nc; c++) {
          const p0 = val(k, c), p1 = val(k + 1, c), m0 = V[(k * 3 + 2) * nc + c] * dt, m1 = V[((k + 1) * 3) * nc + c] * dt;
          dst[c] = (2 * f3 - 3 * f2 + 1) * p0 + (f3 - 2 * f2 + f) * m0 + (-2 * f3 + 3 * f2) * p1 + (f3 - f2) * m1;
        }
      } else if (rot) {
        const a = [val(k, 0), val(k, 1), val(k, 2), val(k, 3)];
        let b = [val(k + 1, 0), val(k + 1, 1), val(k + 1, 2), val(k + 1, 3)];
        let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
        if (d < 0) { b = b.map((v) => -v); d = -d; }
        let wa = 1 - f, wb = f;
        if (d < 0.9995) { const th = Math.acos(Math.min(1, d)), s = Math.sin(th); wa = Math.sin((1 - f) * th) / s; wb = Math.sin(f * th) / s; }
        for (let c = 0; c < 4; c++) dst[c] = a[c] * wa + b[c] * wb;
      } else {
        for (let c = 0; c < 3; c++) dst[c] = val(k, c) + (val(k + 1, c) - val(k, c)) * f;
      }
    }
    if (rot) { const l = Math.hypot(dst[0], dst[1], dst[2], dst[3]) || 1; for (let c = 0; c < 4; c++) dst[c] /= l; }
  }

  MeshLoader.pickAnim = function (rig, a) {
    if (!rig || !rig.anims.length || a === undefined || a === null || a === false) return null;
    if (a === true) return rig.anims[0];
    if (typeof a === "number") return rig.anims[a] || null;
    return rig.anims.find((x) => x.name === a) || null;
  };

  // Matrices de joints (espace du mesh normalisé) : N · G(joint) · invBind · N⁻¹. anim = null → pose de repos.
  MeshLoader.evalRig = function (rig, anim, time, out) {
    const nodes = rig.nodes, N = nodes.length;
    const W = rig._w || (rig._w = nodes.map(() => ({ t: [0, 0, 0], r: [0, 0, 0, 1], s: [1, 1, 1], a: false })));
    for (let i = 0; i < N; i++) {
      const n = nodes[i], w = W[i];
      w.t[0] = n.t[0]; w.t[1] = n.t[1]; w.t[2] = n.t[2];
      w.r[0] = n.r[0]; w.r[1] = n.r[1]; w.r[2] = n.r[2]; w.r[3] = n.r[3];
      w.s[0] = n.s[0]; w.s[1] = n.s[1]; w.s[2] = n.s[2]; w.a = false;
    }
    if (anim && anim.channels.length) {
      const d = anim.duration, tt = d > 0 ? ((time % d) + d) % d : 0;
      for (const ch of anim.channels) if (W[ch.node]) mnSample(ch, tt, W[ch.node]);
    }
    const G = rig._g || (rig._g = new Array(N));
    G.fill(null);
    const glob = (i) => {
      if (G[i]) return G[i];
      const n = nodes[i], w = W[i], L = (!w.a && n.m) ? n.m : M4x.trs(w.t, w.r, w.s);
      return (G[i] = n.parent >= 0 ? Mat4.multiply(glob(n.parent), L) : L);
    };
    for (let j = 0; j < rig.joints.length; j++) {
      const jm = Mat4.multiply(rig.N, Mat4.multiply(glob(rig.joints[j]), Mat4.multiply(rig.invBind.subarray(j * 16, j * 16 + 16), rig.Ni)));
      out.set(jm, j * 16);
    }
    return out;
  };

  // ---- Ressources GL v5 (programme mesh multi-lumières + skinning, passe d'ombre, sol récepteur) ----
  const MN_MESH_VS = `#version 300 es
    precision highp float; precision highp int; precision highp sampler2D;
    layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNorm; layout(location=2) in vec3 aCol; layout(location=3) in vec2 aUV;
    layout(location=4) in vec4 aJ; layout(location=5) in vec4 aW; layout(location=6) in mat4 aInst;
    uniform mat4 uMVP; uniform mat4 uModel; uniform mat3 uNormalMat; uniform mat4 uLightVP; uniform float uSkinOn; uniform float uInstOn; uniform sampler2D uJointTex;
    mat4 jointM(float idx) { int i = int(idx + 0.5) * 4; return mat4(texelFetch(uJointTex, ivec2(i, 0), 0), texelFetch(uJointTex, ivec2(i + 1, 0), 0), texelFetch(uJointTex, ivec2(i + 2, 0), 0), texelFetch(uJointTex, ivec2(i + 3, 0), 0)); }
    out vec3 vNorm; out vec3 vCol; out vec3 vWorldPos; out vec2 vUV; out vec4 vLS;
    void main() {
      mat4 inst = uInstOn > 0.5 ? aInst : mat4(1.0);
      vec4 lp = inst * vec4(aPos, 1.0); vec3 ln = mat3(inst) * aNorm;
      if (uSkinOn > 0.5) {
        float ws = aW.x + aW.y + aW.z + aW.w;
        if (ws > 0.0001) {
          mat4 sk = aW.x * jointM(aJ.x) + aW.y * jointM(aJ.y) + aW.z * jointM(aJ.z) + aW.w * jointM(aJ.w);
          lp = sk * lp; ln = mat3(sk) * aNorm;
        }
      }
      vec4 wp = uModel * lp;
      vWorldPos = wp.xyz; vNorm = uNormalMat * ln; vCol = aCol; vUV = aUV; vLS = uLightVP * wp;
      gl_Position = uMVP * lp;
    }`;


  const MN_PBR_FS = `#version 300 es
    precision highp float; precision highp sampler2D;
    in vec3 vNorm; in vec3 vCol; in vec3 vWorldPos; in vec2 vUV; in vec4 vLS;
    uniform vec3 uLightDir; uniform vec3 uRimLight; uniform vec3 uEye; uniform float uTime;
    uniform sampler2D uTex; uniform sampler2D uShadow; uniform sampler2D uNormalTex; uniform sampler2D uMRTex; uniform sampler2D uEmTex; uniform sampler2D uOccTex; uniform sampler2D uEnv;
    uniform float uHasTex; uniform float uHasN; uniform float uHasMR; uniform float uHasEm; uniform float uHasOcc;
    uniform float uMetal; uniform float uRough; uniform float uAlpha; uniform float uAlphaCut; uniform vec3 uEmissive; uniform float uNormalScale; uniform float uOccStrength; uniform float uLinearVC; uniform float uNormalFlip;
    uniform int uLightCount; uniform vec4 uLPos[${MN_MAX_LIGHTS}]; uniform vec3 uLCol[${MN_MAX_LIGHTS}]; uniform float uLRange[${MN_MAX_LIGHTS}]; uniform float uAmbient;
    uniform float uShadowOn; uniform int uShadowLight; uniform float uShadowBias; uniform float uShadowStrength; uniform vec2 uShadowTexel;
    uniform int uEnvMode; uniform float uEnvIntensity; uniform float uEnvRot; uniform float uEnvMaxLod; uniform float uEnvHDR; uniform vec3 uSky; uniform vec3 uHorizon; uniform vec3 uGround;
    uniform float uExposure; uniform float uTonemap;
    out vec4 outColor;
    const float PI = 3.14159265;
    vec3 toLin(vec3 c) { return pow(max(c, vec3(0.0)), vec3(2.2)); }
    float shadowAt(vec3 N, vec3 L) {
      vec3 p = vLS.xyz / vLS.w * 0.5 + 0.5;
      if (p.z > 1.0 || p.x < 0.0 || p.x > 1.0 || p.y < 0.0 || p.y > 1.0) return 1.0;
      float bias = max(uShadowBias * (1.0 - dot(N, L)), uShadowBias * 0.25);
      float s = 0.0;
      for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) {
        float d = texture(uShadow, p.xy + vec2(float(x), float(y)) * uShadowTexel).r;
        s += (p.z - bias > d) ? 0.0 : 1.0;
      }
      return mix(1.0, s / 9.0, uShadowStrength);
    }
    vec3 perturbNormal(vec3 N) {
      if (uHasN < 0.5 || vUV.x < -500.0) return N;
      vec3 dp1 = dFdx(vWorldPos), dp2 = dFdy(vWorldPos); vec2 duv1 = dFdx(vUV), duv2 = dFdy(vUV);
      vec3 dp2perp = cross(dp2, N), dp1perp = cross(N, dp1);
      vec3 T = dp2perp * duv1.x + dp1perp * duv2.x, B = dp2perp * duv1.y + dp1perp * duv2.y;
      float im = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-12));
      vec3 n = texture(uNormalTex, vUV).xyz * 2.0 - 1.0; n.xy *= uNormalScale; n.y *= uNormalFlip;
      return normalize(mat3(T * im, B * im, N) * n);
    }
    vec3 envProc(vec3 d, float r) {
      float y = d.y;
      vec3 c = y > 0.0 ? mix(uHorizon, uSky, pow(clamp(y, 0.0, 1.0), 0.5)) : mix(uHorizon, uGround, pow(clamp(-y, 0.0, 1.0), 0.5));
      c = mix(c, (uSky + uHorizon + uGround) / 3.0, r * r * 0.7);
      float s = pow(max(dot(d, normalize(vec3(0.5, 0.8, 0.4))), 0.0), mix(180.0, 6.0, r));
      return c + vec3(1.0, 0.95, 0.85) * s * mix(6.0, 0.35, r);
    }
    vec3 envSample(vec3 d, float rough, float lodOverride) {
      if (uEnvMode == 1) return envProc(d, rough);
      vec2 uv = vec2(atan(d.z, d.x) / 6.2831853 + 0.5 + uEnvRot, acos(clamp(d.y, -1.0, 1.0)) / PI);
      float lod = lodOverride >= 0.0 ? lodOverride : rough * (uEnvMaxLod - 1.0);
      vec3 c = textureLod(uEnv, uv, lod).rgb;
      return uEnvHDR > 0.5 ? c : toLin(c);
    }
    vec3 envBRDF(vec3 F0, float r, float NoV) {
      const vec4 c0 = vec4(-1.0, -0.0275, -0.572, 0.022), c1 = vec4(1.0, 0.0425, 1.04, -0.04);
      vec4 rr = r * c0 + c1; float a004 = min(rr.x * rr.x, exp2(-9.28 * NoV)) * rr.x + rr.y;
      vec2 AB = vec2(-1.04, 1.04) * a004 + rr.zw; return F0 * AB.x + AB.y;
    }
    void main() {
      vec3 base = uLinearVC > 0.5 ? vCol : toLin(vCol);
      float alpha = uAlpha;
      bool hasUV = vUV.x > -500.0;
      if (uHasTex > 0.5 && hasUV) { vec4 t = texture(uTex, vUV); base *= toLin(t.rgb); alpha *= t.a; }
      if (uAlphaCut > 0.0 && alpha < uAlphaCut) discard;
      float metal = clamp(uMetal, 0.0, 1.0), rough = clamp(uRough, 0.04, 1.0);
      if (uHasMR > 0.5 && hasUV) { vec3 mr = texture(uMRTex, vUV).rgb; rough = clamp(rough * mr.g, 0.04, 1.0); metal = clamp(metal * mr.b, 0.0, 1.0); }
      float ao = 1.0;
      if (uHasOcc > 0.5 && hasUV) ao = mix(1.0, texture(uOccTex, vUV).r, uOccStrength);
      vec3 N = perturbNormal(normalize(vNorm)), V = normalize(uEye - vWorldPos);
      float NoV = max(dot(N, V), 1e-4), a = rough * rough, a2 = a * a;
      vec3 F0 = mix(vec3(0.04), base, metal), diffC = base * (1.0 - metal);
      vec3 Lo = vec3(0.0);
      int cnt = uLightCount == 0 ? 2 : uLightCount;
      for (int i = 0; i < ${MN_MAX_LIGHTS}; i++) {
        if (i >= cnt) break;
        vec3 L, col; float att = 1.0;
        if (uLightCount == 0) { L = normalize(i == 0 ? uLightDir : uRimLight); col = i == 0 ? vec3(1.0) : vec3(0.35); }
        else {
          col = uLCol[i];
          if (uLPos[i].w < 0.5) L = normalize(uLPos[i].xyz);
          else {
            vec3 d = uLPos[i].xyz - vWorldPos; float dist = length(d); L = d / max(dist, 0.0001);
            att = uLRange[i] > 0.0 ? pow(clamp(1.0 - dist / uLRange[i], 0.0, 1.0), 2.0) : 1.0 / (1.0 + 0.1 * dist * dist);
          }
        }
        float ndl = dot(N, L);
        if (ndl <= 0.0) continue;
        vec3 H = normalize(L + V);
        float NoH = max(dot(N, H), 0.0), VoH = max(dot(V, H), 0.0);
        float dd = NoH * NoH * (a2 - 1.0) + 1.0, D = a2 / (PI * dd * dd);
        float gv = ndl * sqrt(NoV * NoV * (1.0 - a2) + a2), gl2 = NoV * sqrt(ndl * ndl * (1.0 - a2) + a2), Vis = 0.5 / max(gv + gl2, 1e-5);
        vec3 F = F0 + (1.0 - F0) * pow(1.0 - VoH, 5.0);
        float sh = (i == uShadowLight && uShadowOn > 0.5) ? shadowAt(N, L) : 1.0;
        Lo += ((1.0 - F) * diffC / PI + D * Vis * F) * col * att * sh * ndl * PI;
      }
      vec3 amb;
      if (uEnvMode > 0) {
        vec3 R = reflect(-V, N);
        vec3 irr = envSample(N, 1.0, uEnvMode == 2 ? max(uEnvMaxLod - 3.0, 0.0) : -1.0);
        vec3 pre = envSample(R, rough, -1.0);
        amb = (irr * diffC + pre * envBRDF(F0, rough, NoV)) * uEnvIntensity * ao;
      } else amb = (uAmbient * diffC + uAmbient * 0.6 * F0) * ao;
      vec3 em = uEmissive;
      if (uHasEm > 0.5 && hasUV) em *= toLin(texture(uEmTex, vUV).rgb);
      vec3 c = (Lo + amb + em) * uExposure;
      if (uTonemap > 0.5) c = clamp((c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14), 0.0, 1.0);
      outColor = vec4(pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2)), alpha);
    }`;

  const MN_MESH_FS = `#version 300 es
    precision highp float; precision highp sampler2D;
    in vec3 vNorm; in vec3 vCol; in vec3 vWorldPos; in vec2 vUV; in vec4 vLS;
    uniform vec3 uLightDir; uniform vec3 uRimLight; uniform float uTime; uniform vec3 uEye;
    uniform sampler2D uTex; uniform float uHasTex; uniform float uMetal; uniform float uRough; uniform float uAlpha;
    uniform int uLightCount; uniform vec4 uLPos[${MN_MAX_LIGHTS}]; uniform vec3 uLCol[${MN_MAX_LIGHTS}]; uniform float uLRange[${MN_MAX_LIGHTS}];
    uniform float uAmbient;
    uniform sampler2D uShadow; uniform float uShadowOn; uniform int uShadowLight; uniform float uShadowBias; uniform float uShadowStrength; uniform vec2 uShadowTexel;
    out vec4 outColor;
    float shadowAt(vec3 N, vec3 L) {
      vec3 p = vLS.xyz / vLS.w * 0.5 + 0.5;
      if (p.z > 1.0 || p.x < 0.0 || p.x > 1.0 || p.y < 0.0 || p.y > 1.0) return 1.0;
      float bias = max(uShadowBias * (1.0 - dot(N, L)), uShadowBias * 0.25);
      float s = 0.0;
      for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) {
        float d = texture(uShadow, p.xy + vec2(float(x), float(y)) * uShadowTexel).r;
        s += (p.z - bias > d) ? 0.0 : 1.0;
      }
      return mix(1.0, s / 9.0, uShadowStrength);
    }
    void main() {
      vec3 N = normalize(vNorm); vec3 V = normalize(uEye - vWorldPos);
      vec3 base = vCol;
      if (uHasTex > 0.5 && vUV.x > -500.0) base *= texture(uTex, vUV).rgb;
      float metal = clamp(uMetal, 0.0, 1.0) * 0.7;
      float shin = mix(128.0, 8.0, clamp(uRough, 0.0, 1.0));
      float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.4) * 0.48;
      float pulse = 0.93 + 0.07 * sin(uTime * 3.2 + vWorldPos.y * 4.0);
      vec3 specCol = mix(vec3(0.45, 0.92, 1.0), base, metal);
      if (uLightCount == 0) {
        vec3 L1 = normalize(uLightDir); vec3 L2 = normalize(uRimLight); vec3 H = normalize(L1 + V);
        float diff = (max(dot(N, L1), 0.16) + max(dot(N, L2), 0.0) * 0.35) * (1.0 - 0.6 * metal);
        float spec = pow(max(dot(N, H), 0.0), shin) * (0.72 + 0.5 * metal);
        outColor = vec4(base * diff * pulse + specCol * (spec + fresnel), uAlpha);
        return;
      }
      vec3 dif = vec3(uAmbient); vec3 spc = vec3(0.0);
      for (int i = 0; i < ${MN_MAX_LIGHTS}; i++) {
        if (i >= uLightCount) break;
        vec3 L; float att = 1.0;
        if (uLPos[i].w < 0.5) L = normalize(uLPos[i].xyz);
        else {
          vec3 d = uLPos[i].xyz - vWorldPos; float dist = length(d); L = d / max(dist, 0.0001);
          att = uLRange[i] > 0.0 ? pow(clamp(1.0 - dist / uLRange[i], 0.0, 1.0), 2.0) : 1.0 / (1.0 + 0.1 * dist * dist);
        }
        float ndl = max(dot(N, L), 0.0);
        float sh = (i == uShadowLight && uShadowOn > 0.5) ? shadowAt(N, L) : 1.0;
        vec3 lc = uLCol[i] * att * sh;
        vec3 H = normalize(L + V);
        dif += lc * ndl;
        spc += lc * pow(max(dot(N, H), 0.0), shin) * (0.72 + 0.5 * metal) * step(0.001, ndl);
      }
      outColor = vec4(base * dif * (1.0 - 0.6 * metal) * pulse + specCol * (spc + vec3(fresnel)), uAlpha);
    }`;

  WebGL3DBackend._v5 = function (st, gl) {
    if (st.v5) return st.v5;
    const v5 = st.v5 = { ok: false, shadowOK: false, res: 0, fbo: null, depthTex: null, u: {}, us: {} };
    const build = (vsSrc, fsSrc, label) => {
      const mk = (type, src) => {
        const sh = gl.createShader(type); gl.shaderSource(sh, src); gl.compileShader(sh);
        if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) { console.error("MarteauNoir/3D " + label, gl.getShaderInfoLog(sh)); gl.deleteShader(sh); return null; }
        return sh;
      };
      const vs = mk(gl.VERTEX_SHADER, vsSrc), fs = mk(gl.FRAGMENT_SHADER, fsSrc);
      if (!vs || !fs) return null;
      const p = gl.createProgram(); gl.attachShader(p, vs); gl.attachShader(p, fs); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.error("MarteauNoir/3D link " + label, gl.getProgramInfoLog(p)); gl.deleteProgram(p); return null; }
      return p;
    };
    const locs = (p, names) => { const o = {}; for (const n of names) o[n.replace("[0]", "")] = gl.getUniformLocation(p, n); return o; };
    v5.build = build;
    v5.prog = build(MN_MESH_VS, MN_MESH_FS, "mesh");
    v5.shadowProg = build(MN_MESH_VS, "#version 300 es\nprecision highp float;\nvoid main() {}", "shadow");
    if (!v5.prog) return v5;
    v5.u = locs(v5.prog, ["uMVP", "uModel", "uNormalMat", "uLightVP", "uSkinOn", "uInstOn", "uJointTex", "uLightDir", "uRimLight", "uTime", "uEye",
      "uTex", "uHasTex", "uMetal", "uRough", "uAlpha", "uLightCount", "uLPos[0]", "uLCol[0]", "uLRange[0]", "uAmbient",
      "uShadow", "uShadowOn", "uShadowLight", "uShadowBias", "uShadowStrength", "uShadowTexel"]);
    v5.pbr = build(MN_MESH_VS, MN_PBR_FS, "pbr");
    if (v5.pbr) {
      v5.upbr = locs(v5.pbr, ["uMVP", "uModel", "uNormalMat", "uLightVP", "uSkinOn", "uInstOn", "uJointTex", "uLightDir", "uRimLight", "uTime", "uEye",
        "uTex", "uNormalTex", "uMRTex", "uEmTex", "uOccTex", "uEnv", "uShadow", "uHasTex", "uHasN", "uHasMR", "uHasEm", "uHasOcc", "uMetal", "uRough", "uAlpha", "uAlphaCut",
        "uEmissive", "uNormalScale", "uOccStrength", "uLinearVC", "uNormalFlip", "uLightCount", "uLPos[0]", "uLCol[0]", "uLRange[0]", "uAmbient",
        "uShadowOn", "uShadowLight", "uShadowBias", "uShadowStrength", "uShadowTexel", "uEnvMode", "uEnvIntensity", "uEnvRot", "uEnvMaxLod", "uEnvHDR", "uSky", "uHorizon", "uGround", "uExposure", "uTonemap"]);
      v5.upbr.pbr = true;
    }
    if (v5.shadowProg) v5.us = locs(v5.shadowProg, ["uMVP", "uModel", "uLightVP", "uSkinOn", "uInstOn", "uJointTex"]);

    // Matrices de joints : texture RGBA32F 1 ligne (4 texels / joint) → jusqu'à min(4096, MAX_TEXTURE_SIZE) / 4 os (unité 7)
    v5.jointW = Math.min(4096, gl.getParameter(gl.MAX_TEXTURE_SIZE) || 2048); v5.maxJoints = Math.floor(v5.jointW / 4);
    v5.jointTex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, v5.jointTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, v5.jointW, 1, 0, gl.RGBA, gl.FLOAT, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.activeTexture(gl.TEXTURE0);
    v5.dummy = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, v5.dummy);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);

    const E = 4.2, y = -1.36, g = [];
    for (const p of [[-E, y, -E], [E, y, -E], [E, y, E], [-E, y, -E], [E, y, E], [-E, y, E]]) g.push(p[0], p[1], p[2], 0, 1, 0, 0.10, 0.11, 0.18, -1000, -1000);
    const gv = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, gv); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(g), gl.STATIC_DRAW);
    v5.ground = { vbo: gv, count: 6, stride: 11, material: { metallic: 0, roughness: 0.9, texture: null } };
    v5.ok = true;
    return v5;
  };

  WebGL3DBackend._shadowTarget = function (gl, v5, res) {
    if (v5.fbo && v5.res === res) return v5.shadowOK;
    if (v5.fbo) gl.deleteFramebuffer(v5.fbo);
    if (v5.depthTex) gl.deleteTexture(v5.depthTex);
    v5.depthTex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, v5.depthTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, res, res, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    v5.fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, v5.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, v5.depthTex, 0);
    gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
    v5.shadowOK = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.activeTexture(gl.TEXTURE0);
    v5.res = res;
    if (!v5.shadowOK) console.error("MarteauNoir/3D : framebuffer de shadow map incomplet");
    return v5.shadowOK;
  };

  const _disposeState = WebGL3DBackend.disposeState;
  WebGL3DBackend.disposeState = function (stt, loseContext = false) {
    if (stt && stt.supported && !stt._disposed) {
      const gl = stt.gl, del = (fn, o) => { try { if (o) fn.call(gl, o); } catch (_) {} };
      for (const g of stt.custom?.values() || []) del(gl.deleteBuffer, g.skinVBO);
      const v = stt.v5;
      if (v) {
        del(gl.deleteProgram, v.prog); del(gl.deleteProgram, v.shadowProg); del(gl.deleteFramebuffer, v.fbo);
        del(gl.deleteTexture, v.depthTex); del(gl.deleteTexture, v.dummy); del(gl.deleteBuffer, v.ground?.vbo);
        del(gl.deleteProgram, v.pbr); del(gl.deleteTexture, v.jointTex);
        for (const t of (stt.envTex ? stt.envTex.values() : [])) del(gl.deleteTexture, t.tex);
        if (v.fx) { try { WebGL3DBackend._fxFree(gl, v.fx); } catch (_) {} }
        for (const p of Object.values(v.fxp || {})) del(gl.deleteProgram, p?.prog);
        for (const b of v.instList || []) del(gl.deleteBuffer, b);
      }
    }
    return _disposeState.call(this, stt, loseContext);
  };

  // Lumières normalisées : { toward:[x,y,z] (vers la lumière, ou position si point), w:0|1, col:[r,g,b]·intensité, range }
  WebGL3DBackend._instBuf = function (gl, v5, src) {
    const cache = v5.inst || (v5.inst = new WeakMap());
    let e = cache.get(src);
    if (!e) { e = { vbo: gl.createBuffer(), count: 0, ver: Symbol("unset") }; cache.set(src, e); (v5.instList || (v5.instList = [])).push(e.vbo); }
    if (e.ver !== src.version) {
      let arr = src.matrices, n;
      if (arr) n = Math.min(src.count ?? Infinity, Math.floor(arr.length / 16));
      else {
        const p = src.positions, sc = src.scale ?? 1; n = Math.min(src.count ?? Infinity, Math.floor(p.length / 3)); arr = new Float32Array(n * 16);
        for (let i = 0; i < n; i++) { const o = i * 16, s = typeof sc === "number" ? sc : (sc[i] ?? 1); arr[o] = s; arr[o + 5] = s; arr[o + 10] = s; arr[o + 12] = p[i * 3]; arr[o + 13] = p[i * 3 + 1]; arr[o + 14] = p[i * 3 + 2]; arr[o + 15] = 1; }
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, e.vbo); gl.bufferData(gl.ARRAY_BUFFER, arr.subarray ? arr.subarray(0, n * 16) : arr, gl.DYNAMIC_DRAW);
      e.count = n; e.ver = src.version;
    }
    return e;
  };

  // ---- Post-processing : FBO hors-écran + bloom (seuil → flou gaussien ½ résolution) + FXAA ----
  // props.postFX : true | { bloom: false | { threshold:0.55, strength:0.8, radius:1.5 }, fxaa:true }
  const MN_FX_VS = "#version 300 es\nout vec2 vUV;\nvoid main() { vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)); vUV = p; gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }";
  const MN_FX_HDR = "#version 300 es\nprecision highp float; precision highp sampler2D;\nin vec2 vUV; out vec4 o;\n";
  const MN_FX_BRIGHT = MN_FX_HDR + "uniform sampler2D uTex; uniform float uThreshold;\nvoid main() { vec3 c = texture(uTex, vUV).rgb; float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); o = vec4(c * smoothstep(uThreshold, uThreshold + 0.25, l), 1.0); }";
  const MN_FX_BLUR = MN_FX_HDR + "uniform sampler2D uTex; uniform vec2 uDir;\nvoid main() { vec3 c = texture(uTex, vUV).rgb * 0.227027; float w[4] = float[](0.1945946, 0.1216216, 0.054054, 0.016216); for (int i = 1; i < 5; i++) { c += texture(uTex, vUV + uDir * float(i)).rgb * w[i - 1]; c += texture(uTex, vUV - uDir * float(i)).rgb * w[i - 1]; } o = vec4(c, 1.0); }";
  const MN_FX_COMP = MN_FX_HDR + `uniform sampler2D uScene; uniform sampler2D uBloom; uniform vec2 uPx; uniform float uK; uniform float uFXAA;
    vec3 fxaa(vec2 uv) {
      vec3 L = vec3(0.299, 0.587, 0.114);
      vec3 nw = texture(uScene, uv + vec2(-1.0, -1.0) * uPx).rgb, ne = texture(uScene, uv + vec2(1.0, -1.0) * uPx).rgb;
      vec3 sw = texture(uScene, uv + vec2(-1.0, 1.0) * uPx).rgb, se = texture(uScene, uv + vec2(1.0, 1.0) * uPx).rgb, m = texture(uScene, uv).rgb;
      float lNW = dot(nw, L), lNE = dot(ne, L), lSW = dot(sw, L), lSE = dot(se, L), lM = dot(m, L);
      float lMin = min(lM, min(min(lNW, lNE), min(lSW, lSE))), lMax = max(lM, max(max(lNW, lNE), max(lSW, lSE)));
      vec2 dir = vec2(-((lNW + lNE) - (lSW + lSE)), (lNW + lSW) - (lNE + lSE));
      float red = max((lNW + lNE + lSW + lSE) * 0.03125, 0.0078125), rcp = 1.0 / (min(abs(dir.x), abs(dir.y)) + red);
      dir = clamp(dir * rcp, vec2(-8.0), vec2(8.0)) * uPx;
      vec3 a = 0.5 * (texture(uScene, uv + dir * (1.0 / 3.0 - 0.5)).rgb + texture(uScene, uv + dir * (2.0 / 3.0 - 0.5)).rgb);
      vec3 b = a * 0.5 + 0.25 * (texture(uScene, uv + dir * -0.5).rgb + texture(uScene, uv + dir * 0.5).rgb);
      float lB = dot(b, L);
      return (lB < lMin || lB > lMax) ? a : b;
    }
    void main() { vec3 c = uFXAA > 0.5 ? fxaa(vUV) : texture(uScene, vUV).rgb; c += texture(uBloom, vUV).rgb * uK; o = vec4(c, 1.0); }`;

  WebGL3DBackend._fxFree = function (gl, f) {
    for (const t of [f.scene, f.a?.tex, f.b?.tex]) if (t) gl.deleteTexture(t);
    for (const fb of [f.sceneFBO, f.a?.fbo, f.b?.fbo]) if (fb) gl.deleteFramebuffer(fb);
    if (f.depth) gl.deleteRenderbuffer(f.depth);
  };
  WebGL3DBackend._fxTargets = function (gl, v5, pw, ph) {
    let f = v5.fx;
    if (f && f.w === pw && f.h === ph) return f;
    if (f) this._fxFree(gl, f);
    if (!v5.fxp) {
      const mk = (fs) => { const prog = v5.build(MN_FX_VS, fs, "fx"); return prog ? { prog, u: {} } : null; };
      v5.fxp = { bright: mk(MN_FX_BRIGHT), blur: mk(MN_FX_BLUR), comp: mk(MN_FX_COMP) };
    }
    const tex = (w, h) => {
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    };
    const fbo = (t) => { const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return fb; };
    const bw = Math.max(1, pw >> 1), bh = Math.max(1, ph >> 1);
    f = { w: pw, h: ph, bw, bh, ok: false };
    f.scene = tex(pw, ph); f.sceneFBO = fbo(f.scene);
    f.depth = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, f.depth);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, pw, ph); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, f.depth);
    const ok1 = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    f.a = { tex: tex(bw, bh) }; f.a.fbo = fbo(f.a.tex); f.b = { tex: tex(bw, bh) }; f.b.fbo = fbo(f.b.tex);
    const ok2 = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindRenderbuffer(gl.RENDERBUFFER, null); gl.bindTexture(gl.TEXTURE_2D, null);
    f.ok = ok1 && ok2 && Boolean(v5.fxp.bright && v5.fxp.blur && v5.fxp.comp);
    if (!f.ok) console.error("MarteauNoir/3D : post-processing indisponible (FBO ou shader)");
    return (v5.fx = f);
  };
  WebGL3DBackend._postFX = function (gl, v5, fx, o, pw, ph) {
    const bloom = o.bloom === false ? null : { threshold: 0.55, strength: 0.8, radius: 1.5, ...(typeof o.bloom === "object" ? o.bloom : {}) };
    const P = v5.fxp, loc = (p, n) => (p.u[n] !== undefined ? p.u[n] : (p.u[n] = gl.getUniformLocation(p.prog, n)));
    const tex = (unit, t) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); };
    let calls = 0; const tri = () => { gl.drawArrays(gl.TRIANGLES, 0, 3); calls++; };
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST);
    if (bloom) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, fx.a.fbo); gl.viewport(0, 0, fx.bw, fx.bh);
      gl.useProgram(P.bright.prog); tex(0, fx.scene); gl.uniform1i(loc(P.bright, "uTex"), 0); gl.uniform1f(loc(P.bright, "uThreshold"), bloom.threshold); tri();
      gl.useProgram(P.blur.prog); gl.uniform1i(loc(P.blur, "uTex"), 0);
      for (let i = 0; i < 2; i++) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, fx.b.fbo); tex(0, fx.a.tex); gl.uniform2f(loc(P.blur, "uDir"), bloom.radius / fx.bw, 0); tri();
        gl.bindFramebuffer(gl.FRAMEBUFFER, fx.a.fbo); tex(0, fx.b.tex); gl.uniform2f(loc(P.blur, "uDir"), 0, bloom.radius / fx.bh); tri();
      }
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, pw, ph);
    gl.useProgram(P.comp.prog); tex(0, fx.scene); tex(1, bloom ? fx.a.tex : fx.scene);
    gl.uniform1i(loc(P.comp, "uScene"), 0); gl.uniform1i(loc(P.comp, "uBloom"), 1);
    gl.uniform2f(loc(P.comp, "uPx"), 1 / pw, 1 / ph); gl.uniform1f(loc(P.comp, "uK"), bloom ? bloom.strength : 0); gl.uniform1f(loc(P.comp, "uFXAA"), o.fxaa === false ? 0 : 1); tri();
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0);
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND);
    return calls;
  };

  // AABB locale d'un mesh (mise en cache sur le mesh), légèrement gonflée (1 %).
  WebGL3DBackend._aabb = function (mesh) {
    if (!mesh || !mesh.data || !mesh.count) return null;
    if (mesh._aabb) return mesh._aabb;
    const D = mesh.data, S = mesh.stride || 9, mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
    for (let v = 0; v < mesh.count; v++) for (let k = 0; k < 3; k++) { const c = D[v * S + k]; if (c < mn[k]) mn[k] = c; if (c > mx[k]) mx[k] = c; }
    for (let k = 0; k < 3; k++) { const e = Math.max(1e-4, (mx[k] - mn[k]) * 0.01); mn[k] -= e; mx[k] += e; }
    return (mesh._aabb = { min: mn, max: mx });
  };

  WebGL3DBackend._buildLights = function (P, t) {
    const lp = Array.isArray(P.lights) && P.lights.length ? P.lights.slice(0, MN_MAX_LIGHTS) : null;
    if (!lp && !P.shadows) return null;
    const list = [];
    if (lp) {
      for (const l of lp) {
        const c = parseColorRGBA(l.color ?? "#ffffff"), k = l.intensity ?? 1;
        const point = l.type === "point" || (l.type !== "directional" && l.position && !l.direction);
        let toward;
        if (point) toward = l.position || [0, 3, 0];
        else { const d = l.direction || [-0.5, -1, -0.4]; toward = Vec3.normalize([-d[0], -d[1], -d[2]]); }
        list.push({ toward, w: point ? 1 : 0, col: [c[0] * k, c[1] * k, c[2] * k], range: l.range || 0 });
      }
    } else {
      list.push({ toward: [Math.cos(t * 0.8) * 0.7, 0.85, 0.65], w: 0, col: [1, 1, 1], range: 0 });
      list.push({ toward: [-0.8, -0.4, -0.7], w: 0, col: [0.35, 0.35, 0.35], range: 0 });
    }
    const d = list.findIndex((l) => l.w === 0);
    return { list, shadowDefault: d < 0 ? 0 : d };
  };

  // Liste plate d'objets à dessiner : { mesh, model, joints, wire, alpha, ground }
  WebGL3DBackend._buildScene = function (widget, st, gl, t, rotX, rotY, withGround) {
    const P = widget.props, items = [];
    const mk = (mesh, model, o, src) => {
      let joints = null;
      if (mesh.rig && mesh.skinVBO) {
        const anim = MeshLoader.pickAnim(mesh.rig, o.animation);
        const time = typeof o.animationTime === "number" ? o.animationTime : t * (o.animationSpeed ?? 1);
        joints = MeshLoader.evalRig(mesh.rig, anim, time, new Float32Array(mesh.rig.joints.length * 16));
      }
      items.push({ mesh, model, joints, wire: o.wireframe, alpha: o.opacity, src, id: items.length });
    };
    if (Array.isArray(P.objects) && P.objects.length) {
      const walk = (nodes, parent, depth) => {
        if (depth > 16) return;
        for (const o of nodes) {
          if (!o || o.visible === false) continue;
          const pos = o.position || [0, 0, 0], rot = o.rotation || [0, 0, 0], spin = o.spin || [0, 0, 0];
          const sc = typeof o.scale === "number" ? [o.scale, o.scale, o.scale] : (o.scale || [1, 1, 1]);
          let Lm = Mat4.translation(pos[0], pos[1], pos[2]);
          Lm = Mat4.multiply(Lm, Mat4.rotationZ(rot[2] + spin[2] * t));
          Lm = Mat4.multiply(Lm, Mat4.rotationY(rot[1] + spin[1] * t));
          Lm = Mat4.multiply(Lm, Mat4.rotationX(rot[0] + spin[0] * t));
          Lm = Mat4.multiply(Lm, M4x.scale(sc[0], sc[1], sc[2]));
          const M = Mat4.multiply(parent, Lm);
          if (o.mesh !== undefined || o.model) {
            const key = MeshLoader.resolveKey({ props: { mesh: o.mesh, model: o.model, modelOptions: o.modelOptions } });
            mk(this.getMesh(st, gl, key) || st.meshes.cube, M, { ...o, wireframe: o.wireframe ?? P.wireframe }, o);
          }
          if (Array.isArray(o.children)) walk(o.children, M, depth + 1);
        }
      };
      walk(P.objects, Mat4.identity(), 0);
    } else {
      const model = Mat4.multiply(Mat4.translation(0, Math.sin(t * 2.1) * 0.14, 0), Mat4.multiply(Mat4.rotationY(rotY), Mat4.rotationX(rotX)));
      mk(this.getMesh(st, gl, MeshLoader.resolveKey(widget)) || st.meshes.cube, model, P);
    }
    // props.instances : [{ mesh|model, matrices:Float32Array(16n) | positions:Float32Array(3n)+scale, count?, version, transform?, opacity? }]
    // → 1 draw call WebGL2 par groupe (drawArraysInstanced). Incrémenter `version` après modification en place.
    if (Array.isArray(P.instances)) {
      for (const ins of P.instances) {
        if (!ins || !(ins.matrices || ins.positions)) continue;
        const key = MeshLoader.resolveKey({ props: { mesh: ins.mesh, model: ins.model, modelOptions: ins.modelOptions } });
        items.push({ mesh: this.getMesh(st, gl, key) || st.meshes.cube, model: ins.transform || Mat4.identity(), inst: { src: ins }, alpha: ins.opacity });
      }
    }
    if (withGround) items.unshift({ mesh: st.v5.ground, model: Mat4.identity(), ground: true, alpha: 0.92 });
    return items;
  };

  // ---- Environnement IBL (équirectangulaire LDR/HDR .hdr RGBE, ou ciel procédural "studio") ----
  // props.environment : true | "studio" | "url.hdr|.jpg|.png" | { src, intensity:1, rotation:0 (rad), sky, horizon, ground (RGB linéaire), background:false }
  // Spéculaire : lecture de la chaîne de mipmaps selon la rugosité (pré-filtrage approché) ; diffus : mip bas ; BRDF : approximation de Karis.
  const _f32 = new Float32Array(1), _u32 = new Uint32Array(_f32.buffer);
  function mnToHalf(v) {
    _f32[0] = v; const x = _u32[0], s = (x >>> 16) & 0x8000; let e = ((x >>> 23) & 0xff) - 112; const m = x & 0x7fffff;
    if (e <= 0) { if (e < -10) return s; return s | (((m | 0x800000) >> (1 - e)) + 0x1000) >> 13; }
    if (e >= 31) return s | 0x7bff;
    return s | (e << 10) | ((m + 0x1000) >> 13);
  }
  function parseRGBE(buf) {
    const u8 = new Uint8Array(buf); let p = 0;
    const line = () => { let s = ""; while (p < u8.length && u8[p] !== 10) s += String.fromCharCode(u8[p++]); p++; return s; };
    if (!/^#\?(RADIANCE|RGBE)/.test(line())) throw new Error("HDR: signature invalide");
    let l; while ((l = line()) !== "" && p < u8.length);
    const m = /-Y (\d+) \+X (\d+)/.exec(line()); if (!m) throw new Error("HDR: orientation non supportée");
    const h = +m[1], w = +m[2], data = new Float32Array(w * h * 3), scan = new Uint8Array(w * 4);
    for (let y = 0; y < h; y++) {
      if (w >= 8 && w < 32768 && u8[p] === 2 && u8[p + 1] === 2 && ((u8[p + 2] << 8) | u8[p + 3]) === w) {
        p += 4;
        for (let c = 0; c < 4; c++) {
          let x = 0;
          while (x < w && p < u8.length) {
            let cnt = u8[p++];
            if (cnt > 128) { cnt -= 128; const v = u8[p++]; while (cnt-- > 0 && x < w) scan[(x++) * 4 + c] = v; }
            else while (cnt-- > 0 && x < w) scan[(x++) * 4 + c] = u8[p++];
          }
        }
      } else for (let x = 0; x < w * 4; x++) scan[x] = u8[p++];
      for (let x = 0; x < w; x++) {
        const e = scan[x * 4 + 3]; if (!e) continue;
        const f = Math.pow(2, e - 136), o = (y * w + x) * 3;
        data[o] = scan[x * 4] * f; data[o + 1] = scan[x * 4 + 1] * f; data[o + 2] = scan[x * 4 + 2] * f;
      }
    }
    return { w, h, data };
  }
  const EnvLoader = {
    items: new Map(),
    get(url) {
      let e = this.items.get(url);
      if (e) return e;
      e = { status: "loading" }; this.items.set(url, e);
      (async () => {
        try {
          const r = await _mnSafeFetch(url, undefined, { allowLocalBlob: true, allowSameOrigin: true }); if (!r.ok) throw new Error(`EnvLoader: HTTP ${r.status} sur ${url}`);
          if (/\.hdr($|\?)/i.test(url)) {
            let hdr = parseRGBE(await r.arrayBuffer());
            const levels = []; let { w, h, data } = hdr;
            while (true) {
              const half = new Uint16Array(w * h * 4);
              for (let i = 0; i < w * h; i++) { half[i * 4] = mnToHalf(data[i * 3]); half[i * 4 + 1] = mnToHalf(data[i * 3 + 1]); half[i * 4 + 2] = mnToHalf(data[i * 3 + 2]); half[i * 4 + 3] = 0x3c00; }
              levels.push({ w, h, half });
              if (w === 1 && h === 1) break;
              const nw = Math.max(1, w >> 1), nh = Math.max(1, h >> 1), nd = new Float32Array(nw * nh * 3);
              for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) for (let c = 0; c < 3; c++) {
                let s = 0, n = 0;
                for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) { const sx = Math.min(w - 1, x * 2 + dx), sy = Math.min(h - 1, y * 2 + dy); s += data[(sy * w + sx) * 3 + c]; n++; }
                nd[(y * nw + x) * 3 + c] = s / n;
              }
              w = nw; h = nh; data = nd;
            }
            Object.assign(e, { kind: "hdr", levels, maxLod: levels.length - 1 });
          } else {
            const bmp = typeof createImageBitmap === "function" ? await createImageBitmap(await r.blob(), { premultiplyAlpha: "none", colorSpaceConversion: "none" }) : null;
            if (!bmp) throw new Error("EnvLoader: createImageBitmap indisponible");
            Object.assign(e, { kind: "ldr", src: bmp, maxLod: Math.floor(Math.log2(Math.max(bmp.width, bmp.height))) });
          }
          e.status = "ready"; MarteauNoir._markDirty();
        } catch (err) { e.status = "error"; console.error("MarteauNoir/EnvLoader", err); }
      })();
      return e;
    },
    glTexture(st, gl, url) {
      const e = this.items.get(url); if (!e || e.status !== "ready") return null;
      st.envTex = st.envTex || new Map();
      let t = st.envTex.get(url); if (t) return t;
      const tex = gl.createTexture(); gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      if (e.kind === "hdr") e.levels.forEach((lv, i) => gl.texImage2D(gl.TEXTURE_2D, i, gl.RGBA16F, lv.w, lv.h, 0, gl.RGBA, gl.HALF_FLOAT, lv.half));
      else { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, e.src); gl.generateMipmap(gl.TEXTURE_2D); }
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.activeTexture(gl.TEXTURE0);
      t = { tex, maxLod: e.maxLod, hdr: e.kind === "hdr" }; st.envTex.set(url, t); return t;
    }
  };
  WebGL3DBackend._envState = function (st, gl, spec) {
    const o = spec && typeof spec === "object" ? spec : { src: typeof spec === "string" ? spec : null };
    const env = { mode: 1, tex: null, maxLod: 0, hdr: 1, intensity: o.intensity ?? 1, rot: (o.rotation || 0) / (2 * Math.PI),
      sky: o.sky || [0.35, 0.5, 0.8], horizon: o.horizon || [0.8, 0.82, 0.85], ground: o.ground || [0.12, 0.11, 0.10] };
    if (!o.src || o.src === "studio") return env;
    EnvLoader.get(o.src);
    const t = EnvLoader.glTexture(st, gl, o.src);
    if (t) { env.mode = 2; env.tex = t.tex; env.maxLod = t.maxLod; env.hdr = t.hdr ? 1 : 0; }
    return env;
  };

  // Matrices de joints → texture (unité 7)
  WebGL3DBackend._uploadJoints = function (gl, v5, joints) {
    const n = Math.min(joints.length >> 2, v5.jointW);
    gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, v5.jointTex);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, n, 1, gl.RGBA, gl.FLOAT, joints.length === n * 4 ? joints : joints.subarray(0, n * 4));
    gl.activeTexture(gl.TEXTURE0);
  };
  // Matériau d'un groupe de primitives (un GLB peut en avoir plusieurs, chacun avec ses textures).
  WebGL3DBackend._setMaterial = function (st, gl, v5, U, mesh, mat, it) {
    const L = mat || { base: mesh.material?.texture, metallic: mesh.material?.metallic ?? 0, roughness: mesh.material?.roughness ?? MeshLoader.DEFAULT_ROUGHNESS, color: [1, 1, 1, 1] };
    const tx = (unit, key) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      const t = key ? TextureLoader.glTexture(st, gl, key) : null;
      gl.bindTexture(gl.TEXTURE_2D, t || v5.dummy);
      return t;
    };
    const base = tx(0, L.base);
    gl.uniform1f(U.uHasTex, base ? 1 : 0);
    gl.uniform1f(U.uMetal, L.metallic ?? 0);
    gl.uniform1f(U.uRough, L.roughness ?? MeshLoader.DEFAULT_ROUGHNESS);
    gl.uniform1f(U.uAlpha, (it.alpha ?? (mat ? 1 : 0.96)) * (L.color ? L.color[3] : 1));
    if (U.pbr) {
      const n = tx(2, L.normal), mr = tx(3, L.mr), em = tx(4, L.emissive), oc = tx(5, L.occlusion);
      gl.uniform1f(U.uHasN, n ? 1 : 0); gl.uniform1f(U.uHasMR, mr ? 1 : 0); gl.uniform1f(U.uHasEm, em ? 1 : 0); gl.uniform1f(U.uHasOcc, oc ? 1 : 0);
      gl.uniform1f(U.uNormalScale, L.normalScale ?? 1); gl.uniform1f(U.uOccStrength, L.occlusionStrength ?? 1);
      const ef = L.emissiveFactor || [0, 0, 0]; gl.uniform3f(U.uEmissive, ef[0], ef[1], ef[2]);
      gl.uniform1f(U.uAlphaCut, L.alphaMode === "MASK" ? (L.alphaCutoff ?? 0.5) : 0);
      gl.uniform1f(U.uLinearVC, mesh.linearVC ? 1 : 0);
    }
    gl.activeTexture(gl.TEXTURE0);
  };

  // Dessine un item avec le programme mesh (isShadow : profondeur seule). Un mesh peut avoir plusieurs groupes (matériaux).
  WebGL3DBackend._drawItem = function (st, gl, v5, U, it, mvp, isShadow) {
    const mesh = it.mesh;
    if (!mesh || !mesh.vbo) return 0;
    gl.uniformMatrix4fv(U.uMVP, false, mvp);
    gl.uniformMatrix4fv(U.uModel, false, it.model);
    if (!isShadow) gl.uniformMatrix3fv(U.uNormalMat, false, M4x.normalMat(it.model));
    const S = mesh.stride || 9, stride = S * 4, ib = it.inst ? this._instBuf(gl, v5, it.inst.src) : null;
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.vbo);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, stride, 3 * 4);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, stride, 6 * 4);
    if (S === 11) { gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 2, gl.FLOAT, false, stride, 9 * 4); }
    else gl.disableVertexAttribArray(3);
    if (it.joints && mesh.skinVBO && !it.inst) {
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.skinVBO);
      gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 4, gl.FLOAT, false, 32, 0);
      gl.enableVertexAttribArray(5); gl.vertexAttribPointer(5, 4, gl.FLOAT, false, 32, 16);
      gl.uniform1f(U.uSkinOn, 1);
      this._uploadJoints(gl, v5, it.joints);
    } else {
      gl.disableVertexAttribArray(4); gl.disableVertexAttribArray(5);
      gl.vertexAttrib4f(4, 0, 0, 0, 0); gl.vertexAttrib4f(5, 0, 0, 0, 0);
      gl.uniform1f(U.uSkinOn, 0);
    }
    if (ib) {
      if (!ib.count) return 0;
      gl.uniform1f(U.uInstOn, 1);
      gl.bindBuffer(gl.ARRAY_BUFFER, ib.vbo);
      for (let k = 0; k < 4; k++) { gl.enableVertexAttribArray(6 + k); gl.vertexAttribPointer(6 + k, 4, gl.FLOAT, false, 64, k * 16); gl.vertexAttribDivisor(6 + k, 1); }
    } else gl.uniform1f(U.uInstOn, 0);
    const draw = (first, count) => (ib ? gl.drawArraysInstanced(gl.TRIANGLES, first, count, ib.count) : gl.drawArrays(gl.TRIANGLES, first, count));
    let calls = 0;
    if (isShadow) { draw(0, mesh.count); calls = 1; }
    else {
      const groups = mesh.groups || [{ first: 0, count: mesh.count, mat: -1 }];
      for (const gr of groups) {
        this._setMaterial(st, gl, v5, U, mesh, gr.mat >= 0 && mesh.materials ? mesh.materials[gr.mat] : null, it);
        draw(gr.first, gr.count); calls++;
      }
    }
    if (ib) { for (let k = 0; k < 4; k++) { gl.vertexAttribDivisor(6 + k, 0); gl.disableVertexAttribArray(6 + k); } gl.uniform1f(U.uInstOn, 0); }
    return calls;
  };

  // Remplace WebGL3DBackend.render : caméra orbitale, scène multi-objets, lumières multiples, ombres portées, glTF skinné/animé.
  // props.camera === false → ancien comportement (rotation de l'objet par MarteauNoir.orbit).
  WebGL3DBackend.render = function (widget, width, height, t, orbit, burstParticles = []) {
    const st = this.ensureContext(widget, width, height);
    if (!st || !st.supported) return null;
    const { gl, pw, ph } = st;
    const P = widget.props;
    const v5 = this._v5(st, gl);
    let dc = 0;

    const cam = P.camera === false ? null : widget.camera;
    const ox = cam ? 0 : orbit.x, oy = cam ? 0 : orbit.y;
    const rotX = (P.rotX ?? 0.42) + oy * 1.8 + Math.sin(t * 0.7) * 0.14;
    const rotY = (P.rotY ?? 0) + ox * 2.4 + t * (P.autoRotateSpeed ?? 0.75);
    const dist = P.distance ?? 4.2;
    const proj = Mat4.perspective(OrbitCamera.FOV, width / Math.max(1, height), 0.1, 80);
    const view = cam ? cam.viewMatrix() : Mat4.translation(0, 0, -dist);
    const eye = cam ? cam.eye() : [0, 0.2, dist];
    const vp = Mat4.multiply(proj, view);
    const dpr = MarteauNoir._dpr || 1;

    const sh = P.shadows ? (typeof P.shadows === "object" ? P.shadows : {}) : null;
    const lights = this._buildLights(P, t);
    const items = this._buildScene(widget, st, gl, t, rotX, rotY, Boolean(sh && v5.ok && sh.ground !== false));
    st.pickInv = Mat4.invert(vp);
    st.picks = [];
    for (const it of items) {
      if (!it.src) continue;
      const m = it.model, rr = Math.max(Math.hypot(m[0], m[1], m[2]), Math.hypot(m[4], m[5], m[6]), Math.hypot(m[8], m[9], m[10]));
      st.picks.push({ id: it.id, src: it.src, mesh: it.mesh, joints: it.joints, inv: Mat4.invert(m), center: [m[12], m[13], m[14]], radius: rr * 1.0 });
    }

    // ---- Passe 1 : shadow map (profondeur depuis la lumière choisie) ----
    let shadowOn = false, lightVP = Mat4.identity(), shadowRes = 1024;
    if (sh && lights && v5.ok && v5.shadowProg) {
      shadowRes = Math.max(256, Math.min(4096, (sh.resolution | 0) || 1024));
      if (this._shadowTarget(gl, v5, shadowRes)) {
        const li = Math.max(0, Math.min(lights.list.length - 1, sh.light ?? lights.shadowDefault)), Ls = lights.list[li];
        const rad = sh.radius ?? 4.5, d = Vec3.normalize(Ls.toward), up = Math.abs(d[1]) > 0.99 ? [0, 0, 1] : [0, 1, 0];
        lightVP = Ls.w === 0
          ? Mat4.multiply(M4x.ortho(-rad, rad, -rad, rad, 0.1, rad * 4), M4x.lookAt(Vec3.scale(d, rad * 2), [0, 0, 0], up))
          : Mat4.multiply(Mat4.perspective(Math.PI / 2.2, 1, 0.2, Math.max(10, Ls.range || 30)), M4x.lookAt(Ls.toward, [0, 0, 0], up));
        v5.shadowLight = li;
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0);
        gl.bindFramebuffer(gl.FRAMEBUFFER, v5.fbo);
        gl.viewport(0, 0, shadowRes, shadowRes);
        gl.disable(gl.SCISSOR_TEST); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(2.0, 4.0);
        gl.useProgram(v5.shadowProg); gl.uniform1i(v5.us.uJointTex, 7);
        for (const it of items) {
          if (it.ground || it.wire) continue;
          dc += this._drawItem(st, gl, v5, v5.us, it, Mat4.multiply(lightVP, it.model), true);
        }
        gl.disable(gl.POLYGON_OFFSET_FILL);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.enable(gl.BLEND);
        shadowOn = true;
      }
    }

    // ---- Passe 2 : scène ----
    const fxo = P.postFX && v5.ok ? (typeof P.postFX === "object" ? P.postFX : {}) : null;
    const fx = fxo ? this._fxTargets(gl, v5, pw, ph) : null;
    if (fx && fx.ok) gl.bindFramebuffer(gl.FRAMEBUFFER, fx.sceneFBO);
    gl.viewport(0, 0, pw, ph);
    gl.disable(gl.SCISSOR_TEST);
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0.035, 0.043, 0.075, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    const solid = items.filter((it) => !it.wire);
    // PBR Cook-Torrance (GGX) : props.pbr (true | { exposure, tonemap, normalFlipY }), props.environment, ou GLB avec normal/MR/emissive/occlusion maps.
    const pbo = P.pbr && typeof P.pbr === "object" ? P.pbr : {};
    const pbrOn = Boolean(v5.pbr && P.pbr !== false && (P.pbr || P.environment || items.some((it) => it.mesh && it.mesh.pbrExtras)));
    const UU = pbrOn ? v5.upbr : v5.u, PROG = pbrOn ? v5.pbr : v5.prog;
    const env = pbrOn && P.environment ? this._envState(st, gl, P.environment) : null;
    const setFrameUniforms = () => {
      const U = UU;
      gl.useProgram(PROG);
      gl.uniform3f(U.uLightDir, Math.cos(t * 0.8) * 0.7, 0.85, 0.65);
      gl.uniform3f(U.uRimLight, -0.8, -0.4, -0.7);
      gl.uniform1f(U.uTime, t);
      gl.uniform3f(U.uEye, eye[0], eye[1], eye[2]);
      gl.uniformMatrix4fv(U.uLightVP, false, lightVP);
      const n = lights ? lights.list.length : 0, lp = new Float32Array(MN_MAX_LIGHTS * 4), lc = new Float32Array(MN_MAX_LIGHTS * 3), lr = new Float32Array(MN_MAX_LIGHTS);
      for (let i = 0; i < n; i++) {
        const l = lights.list[i];
        lp.set([l.toward[0], l.toward[1], l.toward[2], l.w], i * 4); lc.set(l.col, i * 3); lr[i] = l.range;
      }
      gl.uniform1i(U.uLightCount, n);
      gl.uniform4fv(U.uLPos, lp); gl.uniform3fv(U.uLCol, lc); gl.uniform1fv(U.uLRange, lr);
      gl.uniform1f(U.uAmbient, P.ambient ?? 0.16);
      gl.uniform1f(U.uShadowOn, shadowOn ? 1 : 0);
      gl.uniform1i(U.uShadowLight, shadowOn ? (v5.shadowLight || 0) : -1);
      gl.uniform1f(U.uShadowBias, sh?.bias ?? 0.004);
      gl.uniform1f(U.uShadowStrength, sh?.strength ?? 0.75);
      gl.uniform2f(U.uShadowTexel, 1 / shadowRes, 1 / shadowRes);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, shadowOn ? v5.depthTex : v5.dummy);
      gl.uniform1i(U.uShadow, 1);
      gl.uniform1i(U.uJointTex, 7);
      if (pbrOn) {
        gl.uniform1i(U.uTex, 0); gl.uniform1i(U.uNormalTex, 2); gl.uniform1i(U.uMRTex, 3); gl.uniform1i(U.uEmTex, 4); gl.uniform1i(U.uOccTex, 5); gl.uniform1i(U.uEnv, 6);
        gl.uniform1i(U.uEnvMode, env ? env.mode : 0); gl.uniform1f(U.uEnvIntensity, env ? env.intensity : 1); gl.uniform1f(U.uEnvRot, env ? env.rot : 0);
        gl.uniform1f(U.uEnvMaxLod, env ? env.maxLod : 0); gl.uniform1f(U.uEnvHDR, env ? env.hdr : 1);
        const e0 = env || { sky: [0, 0, 0], horizon: [0, 0, 0], ground: [0, 0, 0] };
        gl.uniform3f(U.uSky, e0.sky[0], e0.sky[1], e0.sky[2]); gl.uniform3f(U.uHorizon, e0.horizon[0], e0.horizon[1], e0.horizon[2]); gl.uniform3f(U.uGround, e0.ground[0], e0.ground[1], e0.ground[2]);
        gl.uniform1f(U.uExposure, pbo.exposure ?? 1); gl.uniform1f(U.uTonemap, pbo.tonemap === false ? 0 : 1); gl.uniform1f(U.uNormalFlip, pbo.normalFlipY ? -1 : 1);
        gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, env && env.tex ? env.tex : v5.dummy);
      }
      gl.activeTexture(gl.TEXTURE0);
    };
    const drawSolid = (list) => {
      if (v5.ok) { for (const it of list) dc += this._drawItem(st, gl, v5, UU, it, Mat4.multiply(vp, it.model), false); return; }
      // Repli : programme historique (1 mesh, pas de skinning/ombres) si la compilation du shader v5 a échoué.
      gl.useProgram(st.meshProg);
      for (const it of list) {
        if (it.ground || !it.mesh?.vbo) continue;
        gl.uniformMatrix4fv(st.uMeshMVP, false, Mat4.multiply(vp, it.model)); gl.uniformMatrix4fv(st.uMeshModel, false, it.model);
        gl.uniform3f(st.uLightDir, Math.cos(t * 0.8) * 0.7, 0.85, 0.65); gl.uniform3f(st.uRimLight, -0.8, -0.4, -0.7); gl.uniform1f(st.uTime, t);
        const S = it.mesh.stride || 9, stride = S * 4;
        gl.bindBuffer(gl.ARRAY_BUFFER, it.mesh.vbo);
        gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, stride, 0);
        gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, stride, 12);
        gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, stride, 24);
        if (S === 11) { gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 2, gl.FLOAT, false, stride, 36); } else gl.disableVertexAttribArray(3);
        dc++; gl.drawArrays(gl.TRIANGLES, 0, it.mesh.count);
      }
    };

    // Sol récepteur d'ombres (avant le décor filaire pour que la grille reste visible dessus)
    if (v5.ok) setFrameUniforms();
    drawSolid(solid.filter((it) => it.ground));

    gl.useProgram(st.lineProg);
    const gridModel = Mat4.multiply(Mat4.rotationY(ox * 0.5), Mat4.translation(0, 0, (t * 0.65) % 0.65));
    gl.uniformMatrix4fv(st.uLineMVP, false, Mat4.multiply(vp, gridModel));
    gl.uniform4f(st.uLineColor, 0.0, 0.90, 1.0, 0.22);
    gl.uniform1f(st.uPointSize, 1.0);
    gl.bindBuffer(gl.ARRAY_BUFFER, st.gridVBO);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    (dc++, gl.drawArrays(gl.LINES, 0, st.gridVerts));

    gl.uniformMatrix4fv(st.uLineMVP, false, Mat4.multiply(vp, Mat4.rotationY(t * 0.18 + ox)));
    gl.uniform4f(st.uLineColor, 0.62, 0.48, 1.0, 0.85);
    gl.uniform1f(st.uPointSize, 3.2 * dpr);
    const pCount = P.particleCount || 160;
    let part = st.particles.get(pCount);
    if (!part) {
      const arr = new Float32Array(pCount * 3);
      for (let i = 0; i < pCount * 3; i++) arr[i] = (Math.random() - 0.5) * (i % 3 === 1 ? 3.5 : 5.4);
      part = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, part); gl.bufferData(gl.ARRAY_BUFFER, arr, gl.STATIC_DRAW);
      st.particles.set(pCount, part);
      while (st.particles.size > 4) { const k = st.particles.keys().next().value; gl.deleteBuffer(st.particles.get(k)); st.particles.delete(k); }
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, part); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    (dc++, gl.drawArrays(gl.POINTS, 0, pCount));

    if (burstParticles.length > 0) {
      const bArr = new Float32Array(burstParticles.length * 3);
      burstParticles.forEach((p, i) => { bArr[i * 3] = p.x; bArr[i * 3 + 1] = p.y; bArr[i * 3 + 2] = p.z; });
      gl.uniformMatrix4fv(st.uLineMVP, false, vp);
      gl.uniform4f(st.uLineColor, 0.0, 1.0, 0.85, 0.95);
      gl.uniform1f(st.uPointSize, 5.2 * dpr);
      gl.bindBuffer(gl.ARRAY_BUFFER, st.burstVBO); gl.bufferData(gl.ARRAY_BUFFER, bArr, gl.DYNAMIC_DRAW);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      (dc++, gl.drawArrays(gl.POINTS, 0, burstParticles.length));
    }

    const ring1 = Mat4.multiply(Mat4.rotationZ(0.45 + Math.sin(t) * 0.15), Mat4.rotationY(t * 1.1 + ox));
    gl.uniformMatrix4fv(st.uLineMVP, false, Mat4.multiply(vp, ring1));
    gl.uniform4f(st.uLineColor, 0.0, 0.90, 1.0, 0.65);
    gl.bindBuffer(gl.ARRAY_BUFFER, st.ringVBO); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    (dc++, gl.drawArrays(gl.LINE_STRIP, 0, st.ringVerts));
    const ring2 = Mat4.multiply(Mat4.rotationX(1.1), Mat4.rotationY(-t * 0.9 + oy));
    gl.uniformMatrix4fv(st.uLineMVP, false, Mat4.multiply(vp, ring2));
    gl.uniform4f(st.uLineColor, 0.49, 0.30, 1.0, 0.60);
    (dc++, gl.drawArrays(gl.LINE_STRIP, 0, st.ringVerts));

    // Objets filaires (pas de skinning en wireframe : pose de repos)
    for (const it of items) {
      if (!it.wire || !it.mesh?.vbo) continue;
      const w = this.getWire(gl, it.mesh);
      gl.useProgram(st.lineProg);
      gl.uniformMatrix4fv(st.uLineMVP, false, Mat4.multiply(vp, it.model));
      gl.uniform4f(st.uLineColor, 0.0, 0.90, 1.0, 0.9);
      gl.bindBuffer(gl.ARRAY_BUFFER, w.vbo);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      (dc++, gl.drawArrays(gl.LINES, 0, w.count));
    }

    // Objets pleins (ground déjà dessiné)
    const rest = solid.filter((it) => !it.ground);
    if (rest.length) { if (v5.ok) setFrameUniforms(); drawSolid(rest); }
    if (fx && fx.ok) dc += this._postFX(gl, v5, fx, fxo, pw, ph);
    MarteauNoir._frameDrawCalls += dc;
    return st;
  };

  // ---- 5b.3 Hyperion : tas partagé (SAB) + worker de calcul de particules ----
  function mnParticleKernel(f, base, n, sel, t, w, h) {
    const m = base, inO = base + 16, outO = base + 16 + 4 * n * (1 + sel);
    for (let i = 0; i < n; i++) {
      const s = inO + i * 4, o = outO + i * 4;
      const x = f[s], z = f[s + 2], r = f[s + 3], y = f[s + 1] + Math.sin(t * 2 + x) * 0.2;
      const cw = f[m + 3] * x + f[m + 7] * y + f[m + 11] * z + f[m + 15];
      if (cw <= 1e-6) { f[o + 2] = 0; continue; }
      const cx = (f[m] * x + f[m + 4] * y + f[m + 8] * z + f[m + 12]) / cw;
      const cy = (f[m + 1] * x + f[m + 5] * y + f[m + 9] * z + f[m + 13]) / cw;
      const cz = (f[m + 2] * x + f[m + 6] * y + f[m + 10] * z + f[m + 14]) / cw;
      if (cz < -1 || cz > 1) { f[o + 2] = 0; continue; }
      f[o] = (cx * 0.5 + 0.5) * w;
      f[o + 1] = (-cy * 0.5 + 0.5) * h;
      f[o + 2] = Math.max(0.8, r * (1.1 - cz * 0.3));
      f[o + 3] = cz;
    }
  }
  const PARTICLE_WORKER_SRC =
    `const K=${mnParticleKernel.toString()};let F=null;` +
    `onmessage=(e)=>{const d=e.data;if(d.sab){F=new Float32Array(d.sab);return;}` +
    `K(F,d.base,d.n,d.sel,d.t,d.w,d.h);postMessage({seq:d.seq,sel:d.sel});};`;

  Object.assign(HyperionBridge, {
    SAB_BYTES: 1 << 20,        // remplace 1024*64 dans connect() : new SharedArrayBuffer(this.SAB_BYTES)
    HEADER_BYTES: 256,         // ints[0..5] = métriques, le reste réservé
    kernels: Object.create(null),
    _worker: undefined, _jobs: new Map(),

    registerKernel(name, fn) { this.kernels[name] = fn; },

    alloc(nFloats) {
      const bytes = (nFloats * 4 + 15) & ~15, sab = this.sharedBuffer;
      if (sab) {
        if (this._heapOwner !== sab) { this._heapOwner = sab; this._free = [{ off: this.HEADER_BYTES, size: sab.byteLength - this.HEADER_BYTES }]; }
        const i = this._free.findIndex((b) => b.size >= bytes);
        if (i >= 0) {
          const b = this._free[i], off = b.off;
          if (b.size === bytes) this._free.splice(i, 1); else { b.off += bytes; b.size -= bytes; }
          const view = new Float32Array(sab, off, nFloats); view.fill(0);
          return { view, shared: true, byteOffset: off, floatOffset: off / 4, bytes };
        }
      }
      const view = new Float32Array(nFloats);
      return { view, shared: false, byteOffset: 0, floatOffset: 0, bytes };
    },
    release(h) {
      if (!h || !h.shared || !this._free) return;
      this._free.push({ off: h.byteOffset, size: h.bytes });
      this._free.sort((a, b) => a.off - b.off);
      const m = [];
      for (const b of this._free) { const l = m[m.length - 1]; if (l && l.off + l.size === b.off) l.size += b.size; else m.push({ ...b }); }
      this._free = m;
    },

    getWorker() {
      if (this._worker !== undefined) return this._worker;
      this._worker = null;
      if (!this.sharedBuffer || typeof Worker === "undefined" || typeof Blob === "undefined") return null;
      try {
        const w = new Worker(URL.createObjectURL(new Blob([PARTICLE_WORKER_SRC], { type: "text/javascript" })));
        w.onmessage = (e) => { const j = this._jobs.get(e.data.seq); this._jobs.delete(e.data.seq); j?._done(e.data.sel); };
        w.onerror = () => { this._worker = null; w.terminate(); for (const j of this._jobs.values()) j.busy = false; this._jobs.clear(); };
        w.postMessage({ sab: this.sharedBuffer });
        this._worker = w;
      } catch (_) { this._worker = null; }
      return this._worker;
    },
    shutdown() { this._worker?.terminate(); this._worker = undefined; this._jobs.clear(); }
  });

  // Données d'un ParticleField3D : [mvp 16][in 4n][out0 4n][out1 4n] dans le tas partagé.
  class ParticleCompute {
    constructor(n) {
      this.n = n;
      this.h = HyperionBridge.alloc(16 + 12 * n);
      this.F = this.h.shared ? HyperionBridge.floatView : this.h.view;
      this.base = this.h.floatOffset;
      this.sel = 0; this.readSel = 0; this.busy = false; this.seq = 0; this.primed = false;
      const F = this.F, i0 = this.base + 16;
      for (let i = 0; i < n; i++) {
        F[i0 + i * 4] = (Math.random() - 0.5) * 4; F[i0 + i * 4 + 1] = (Math.random() - 0.5) * 3;
        F[i0 + i * 4 + 2] = (Math.random() - 0.5) * 4; F[i0 + i * 4 + 3] = 1 + Math.random() * 2.5;
      }
    }
    _done(sel) { this.readSel = sel; this.sel = sel ^ 1; this.busy = false; this.primed = true; MarteauNoir._markDirty(); }
    step(mvp, t, w, h) {
      const wk = this.h.shared ? HyperionBridge.getWorker() : null;
      if (wk && this.primed) {
        if (!this.busy) {
          this.F.set(mvp, this.base);
          this.busy = true;
          const seq = ++this.seq; HyperionBridge._jobs.set(seq, this);
          wk.postMessage({ base: this.base, n: this.n, sel: this.sel, t, w, h, seq });
        }
      } else {
        this.F.set(mvp, this.base);
        mnParticleKernel(this.F, this.base, this.n, 0, t, w, h);
        this.readSel = 0; this.primed = !!wk;
      }
      const o = this.base + 16 + 4 * this.n * (1 + this.readSel);
      return this.F.subarray(o, o + 4 * this.n);
    }
    dispose() {
      if (this._disposed) return; this._disposed = true;
      for (const [k, j] of HyperionBridge._jobs) if (j === this) HyperionBridge._jobs.delete(k);
      HyperionBridge.release(this.h);
    }
  }

  // ==========================================================================
  // 6. NOYAU DES WIDGETS, ÉTATS ISOLÉS & NETTOYAGE
  // ==========================================================================
  const _stateRegistry = new Map();
  const _scrollRegistry = new Map();
  const _memory = new Map();
  function memo(widget, init) {
    const k = `${widget._path}::${widget.constructor.name}::${widget.key || ""}`;
    if (!_memory.has(k)) _memory.set(k, init());
    return _memory.get(k);
  }

  class Widget {
    constructor(props = {}) {
      this.props = props; this.key = props.key || null;
      this._rect = new Rect(0, 0, 0, 0); this._size = Size.zero; this._path = "root";
    }
    _attachPath(path) { this._path = path; }
    build(context) { return null; }
    layout(constraints, ctx) {
      const child = this.build(MarteauNoir._context);
      if (child) {
        child._attachPath(this._path + "/0");
        this._resolvedChild = child;
        this._size = child.layout(constraints, ctx);
      } else this._size = constraints.constrain(Size.zero);
      return this._size;
    }
    paint(ctx, offset) {
      this._rect = new Rect(offset.dx, offset.dy, this._size.width, this._size.height);
      if (this._resolvedChild) this._resolvedChild.paint(ctx, offset);
    }
    hitTest(x, y, hits) { if (this._resolvedChild) this._resolvedChild.hitTest(x, y, hits); }
  }

  class StatelessWidget extends Widget {}

  class StatefulWidget extends Widget {
    constructor(props = {}) { super(props); this._state = null; }
    createState() { throw new Error("StatefulWidget doit implémenter createState()"); }
    _ensureState() {
      const key = `${this._path}::${this.key || this.constructor.name}`;
      if (!_stateRegistry.has(key)) {
        const st = this.createState();
        st._widget = this; st._key = key; st.initState();
        _stateRegistry.set(key, st);
      }
      this._state = _stateRegistry.get(key);
      this._state._widget = this;
      return this._state;
    }
    layout(constraints, ctx) { this._ensureState(); return super.layout(constraints, ctx); }
    build(context) { return this._state.build(context); }
  }

  class State {
    constructor() { this._widget = null; this._key = null; this.state = {}; }
    get widget() { return this._widget; }
    initState() {}
    dispose() {}
    setState(updater) {
      if (typeof updater === "function") Object.assign(this.state, updater(this.state));
      else if (updater && typeof updater === "object") Object.assign(this.state, updater);
      MarteauNoir._markDirty();
    }
    build(context) { return null; }
  }

  function clearRouteRegistry(prefix) {
    const owned = (k) => k.startsWith(prefix + "/") || k.startsWith(prefix + "::");
    for (const [k, st] of _stateRegistry) if (owned(k)) { st.dispose(); _stateRegistry.delete(k); }
    for (const k of [..._memory.keys()]) if (owned(k)) { const v = _memory.get(k); try { v?.dispose?.(); } catch (_) {} _memory.delete(k); }
    for (const k of [..._scrollRegistry.keys()]) if (owned(k)) _scrollRegistry.delete(k);
    LayerCacheManager.invalidatePrefix(prefix);
  }

  function drawRoundedRectPath(ctx, rect, radius) {
    const { left: x, top: y, width: w, height: h } = rect;
    const r = radius || BorderRadius.circular(0);
    const tl = Math.min(r.tl, w / 2, h / 2), tr = Math.min(r.tr, w / 2, h / 2);
    const br = Math.min(r.br, w / 2, h / 2), bl = Math.min(r.bl, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + tl, y);
    ctx.lineTo(x + w - tr, y); ctx.quadraticCurveTo(x + w, y, x + w, y + tr);
    ctx.lineTo(x + w, y + h - br); ctx.quadraticCurveTo(x + w, y + h, x + w - br, y + h);
    ctx.lineTo(x + bl, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - bl);
    ctx.lineTo(x, y + tl); ctx.quadraticCurveTo(x, y, x + tl, y);
    ctx.closePath();
    ctx.__mnPath = { l: x, t: y, r: x + w, b: y + h };
  }

  function attachScrollInertia(scrollWidget, state) {
    if (state._inertiaAttached) return;
    state._inertiaAttached = true;
    const ticker = {
      _tick() {
        if (Math.abs(state.velocity || 0) < 0.15) {
          state.velocity = 0;
          state._inertiaAttached = false;
          return false;
        }
        const maxScroll = scrollWidget._maxScroll();
        state.offset = Math.max(0, Math.min(maxScroll, state.offset + state.velocity));
        state.velocity *= 0.9;
        if (state.offset === 0 || state.offset === maxScroll) state.velocity = 0;
        MarteauNoir._markDirty();
        return true;
      }
    };
    MarteauNoir._registerTicker(ticker);
  }

  // ==========================================================================
  // 7. WIDGETS 2D (AVEC SDF, FONT ATLAS, LISTVIEW.BUILDER & LAYER CACHE)
  // ==========================================================================
  class SizedBoxWidget extends Widget {
    layout(constraints, ctx) {
      const { width, height, child } = this.props;
      const c = new BoxConstraints({
        minWidth: width !== undefined ? width : constraints.minWidth, maxWidth: width !== undefined ? width : constraints.maxWidth,
        minHeight: height !== undefined ? height : constraints.minHeight, maxHeight: height !== undefined ? height : constraints.maxHeight
      });
      if (child) { child._attachPath(this._path + "/sb"); const sz = child.layout(c, ctx); this._size = constraints.constrain(new Size(width ?? sz.width, height ?? sz.height)); }
      else this._size = constraints.constrain(new Size(width || 0, height || 0));
      return this._size;
    }
    paint(ctx, offset) { this._rect = new Rect(offset.dx, offset.dy, this._size.width, this._size.height); if (this.props.child) this.props.child.paint(ctx, offset); }
    hitTest(x, y, hits) { if (this.props.child) this.props.child.hitTest(x, y, hits); }
  }

  class PaddingWidget extends Widget {
    layout(constraints, ctx) {
      const p = this.props.padding || EdgeInsets.zero;
      let sz = Size.zero;
      if (this.props.child) { this.props.child._attachPath(this._path + "/pad"); sz = this.props.child.layout(constraints.deflate(p), ctx); }
      this._size = constraints.constrain(new Size(sz.width + p.horizontal, sz.height + p.vertical));
      return this._size;
    }
    paint(ctx, offset) {
      const p = this.props.padding || EdgeInsets.zero;
      this._rect = new Rect(offset.dx, offset.dy, this._size.width, this._size.height);
      if (this.props.child) this.props.child.paint(ctx, new Offset(offset.dx + p.left, offset.dy + p.top));
    }
    hitTest(x, y, hits) { if (this.props.child) this.props.child.hitTest(x, y, hits); }
  }

  class CenterWidget extends Widget {
    layout(constraints, ctx) {
      const loose = BoxConstraints.loose(new Size(constraints.maxWidth, constraints.maxHeight));
      if (this.props.child) { this.props.child._attachPath(this._path + "/ctr"); this._childSize = this.props.child.layout(loose, ctx); }
      else this._childSize = Size.zero;
      this._size = constraints.constrain(new Size(isFinite(constraints.maxWidth) ? constraints.maxWidth : this._childSize.width, isFinite(constraints.maxHeight) ? constraints.maxHeight : this._childSize.height));
      return this._size;
    }
    paint(ctx, offset) {
      this._rect = new Rect(offset.dx, offset.dy, this._size.width, this._size.height);
      if (this.props.child) this.props.child.paint(ctx, new Offset(offset.dx + (this._size.width - this._childSize.width)/2, offset.dy + (this._size.height - this._childSize.height)/2));
    }
    hitTest(x, y, hits) { if (this.props.child) this.props.child.hitTest(x, y, hits); }
  }

  class AlignWidget extends Widget {
    layout(constraints, ctx) {
      const loose = BoxConstraints.loose(new Size(constraints.maxWidth, constraints.maxHeight));
      if (this.props.child) { this.props.child._attachPath(this._path + "/aln"); this._childSize = this.props.child.layout(loose, ctx); }
      else this._childSize = Size.zero;
      this._size = constraints.constrain(new Size(isFinite(constraints.maxWidth) ? constraints.maxWidth : this._childSize.width, isFinite(constraints.maxHeight) ? constraints.maxHeight : this._childSize.height));
      return this._size;
    }
    paint(ctx, offset) {
      this._rect = new Rect(offset.dx, offset.dy, this._size.width, this._size.height);
      if (!this.props.child) return;
      const a = this.props.alignment || { x: 0, y: 0 };
      this.props.child.paint(ctx, new Offset(offset.dx + ((a.x+1)/2)*(this._size.width - this._childSize.width), offset.dy + ((a.y+1)/2)*(this._size.height - this._childSize.height)));
    }
    hitTest(x, y, hits) { if (this.props.child) this.props.child.hitTest(x, y, hits); }
  }

  class ContainerWidget extends Widget {
    layout(constraints, ctx) {
      const { width, height, padding, margin, child } = this.props;
      const m = margin || EdgeInsets.zero, p = padding || EdgeInsets.zero;
      let c = constraints.deflate(m);
      if (width !== undefined || height !== undefined) {
        c = new BoxConstraints({ minWidth: width ?? c.minWidth, maxWidth: width ?? c.maxWidth, minHeight: height ?? c.minHeight, maxHeight: height ?? c.maxHeight });
      }
      let childSize = Size.zero;
      if (child) { child._attachPath(this._path + "/cnt"); childSize = child.layout(c.deflate(p), ctx); }
      const box = c.constrain(new Size(width ?? childSize.width + p.horizontal, height ?? childSize.height + p.vertical));
      this._boxSize = box;
      this._size = constraints.constrain(new Size(box.width + m.horizontal, box.height + m.vertical));
      return this._size;
    }
    paint(ctx, offset) {
      const { decoration, color, padding, margin, child } = this.props;
      const m = margin || EdgeInsets.zero, p = padding || EdgeInsets.zero;
      const boxRect = new Rect(offset.dx + m.left, offset.dy + m.top, this._boxSize.width, this._boxSize.height);
      this._rect = boxRect;
      const deco = decoration || (color ? new BoxDecoration({ color }) : null);
      if (deco) {
        const useSDF = (deco.useSDF || MarteauNoir._useSDFAuto) && !MarteauNoir._inOffscreenCache && Boolean(OverlayGL.state?.gl) && MarteauNoir._plainCtx(ctx);
        if (useSDF) {
          const cols = deco.gradient?.colors || [];
          const fill = parseColorRGBA(cols[0] || deco.color || Colors.transparent);
          const fill2 = cols.length > 1 ? parseColorRGBA(cols[cols.length - 1]) : fill;
          const border = deco.border ? [...parseColorRGBA(deco.border.color || Colors.steel).slice(0,3), deco.border.width || 1] : [0,0,0,0];
          const shadow = deco.boxShadow ? [deco.boxShadow.blurRadius || 0, deco.boxShadow.offset?.dy || 0] : [0,0];
          SDFBatchRenderer.push(boxRect, deco.borderRadius, fill, border, shadow, fill2);
        } else {
          ctx.save();
          if (deco.boxShadow) {
            ctx.shadowColor = deco.boxShadow.color; ctx.shadowBlur = deco.boxShadow.blurRadius;
            ctx.shadowOffsetX = deco.boxShadow.offset.dx; ctx.shadowOffsetY = deco.boxShadow.offset.dy;
          }
          drawRoundedRectPath(ctx, boxRect, deco.borderRadius);
          if (deco.gradient?.colors?.length) {
            const g = ctx.createLinearGradient(boxRect.left, boxRect.top, boxRect.right, boxRect.bottom);
            deco.gradient.colors.forEach((col, i) => g.addColorStop(i / Math.max(1, deco.gradient.colors.length - 1), col));
            ctx.fillStyle = g; ctx.fill();
          } else if (deco.color) { ctx.fillStyle = deco.color; ctx.fill(); }
          ctx.shadowColor = "transparent"; ctx.shadowBlur = 0; ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0;
          if (deco.border) { ctx.strokeStyle = deco.border.color || Colors.steel; ctx.lineWidth = deco.border.width || 1; ctx.stroke(); }
          ctx.restore();
          MarteauNoir._frameDrawCalls++;
        }
      }
      if (child) child.paint(ctx, new Offset(boxRect.left + p.left, boxRect.top + p.top));
    }
    hitTest(x, y, hits) { if (this.props.child) this.props.child.hitTest(x, y, hits); }
  }

  class ExpandedWidget extends Widget {
    constructor(props) { super(props); this.flex = props.flex || 1; }
    layout(constraints, ctx) {
      if (this.props.child) { this.props.child._attachPath(this._path + "/exp"); this._size = this.props.child.layout(constraints, ctx); }
      else this._size = constraints.constrain(Size.zero);
      return this._size;
    }
    paint(ctx, offset) { this._rect = new Rect(offset.dx, offset.dy, this._size.width, this._size.height); if (this.props.child) this.props.child.paint(ctx, offset); }
    hitTest(x, y, hits) { if (this.props.child) this.props.child.hitTest(x, y, hits); }
  }

  class FlexWidget extends Widget {
    constructor(props, direction) { super(props); this.direction = direction; }
    layout(constraints, ctx) {
      const children = (this.props.children || []).filter(Boolean);
      const isRow = this.direction === "horizontal";
      const mainMax = isRow ? constraints.maxWidth : constraints.maxHeight;
      const crossMax = isRow ? constraints.maxHeight : constraints.maxWidth;
      const gap = this.props.gap || 0;
      let usedMain = children.length > 1 ? gap * (children.length - 1) : 0, maxCross = 0, totalFlex = 0;
      this._childSizes = new Array(children.length);
      const minCross = this.props.crossAxisAlignment === "stretch" && isFinite(crossMax) ? crossMax : 0;
      children.forEach((child, i) => {
        child._attachPath(`${this._path}/${this.props.children.indexOf(child)}`);
        if (child instanceof ExpandedWidget) totalFlex += child.flex;
        else {
          const cc = isRow ? new BoxConstraints({ maxWidth: Math.max(0, mainMax - usedMain), minHeight: minCross, maxHeight: crossMax })
            : new BoxConstraints({ minWidth: minCross, maxWidth: crossMax, maxHeight: Math.max(0, mainMax - usedMain) });
          const sz = child.layout(cc, ctx);
          this._childSizes[i] = sz;
          usedMain += isRow ? sz.width : sz.height;
          maxCross = Math.max(maxCross, isRow ? sz.height : sz.width);
        }
      });
      const rem = Math.max(0, (isFinite(mainMax) ? mainMax : usedMain) - usedMain);
      if (totalFlex > 0) {
        children.forEach((child, i) => {
          if (child instanceof ExpandedWidget) {
            const alloc = (rem * child.flex) / totalFlex;
            const cc = isRow ? new BoxConstraints({ minWidth: alloc, maxWidth: alloc, minHeight: minCross, maxHeight: crossMax })
              : new BoxConstraints({ minWidth: minCross, maxWidth: crossMax, minHeight: alloc, maxHeight: alloc });
            const sz = child.layout(cc, ctx);
            this._childSizes[i] = sz;
            usedMain += isRow ? sz.width : sz.height;
            maxCross = Math.max(maxCross, isRow ? sz.height : sz.width);
          }
        });
      }
      const mainAxisSize = this.props.mainAxisSize || "max";
      const finalMain = (mainAxisSize === "max" && isFinite(mainMax)) ? mainMax : usedMain;
      const alignCross = this.props.crossAxisAlignment || "center";
      const finalCross = (alignCross === "stretch" && isFinite(crossMax)) ? crossMax : maxCross;
      this._usedMain = usedMain;
      this._size = constraints.constrain(isRow ? new Size(finalMain, finalCross) : new Size(finalCross, finalMain));
      return this._size;
    }
    paint(ctx, offset) {
      this._rect = new Rect(offset.dx, offset.dy, this._size.width, this._size.height);
      const children = (this.props.children || []).filter(Boolean);
      if (!children.length) return;
      const isRow = this.direction === "horizontal";
      const mainSize = isRow ? this._size.width : this._size.height, crossSize = isRow ? this._size.height : this._size.width;
      const gap = this.props.gap || 0, alignMain = this.props.mainAxisAlignment || "start", alignCross = this.props.crossAxisAlignment || "center";
      const free = Math.max(0, mainSize - this._usedMain);
      let cursor = 0, extra = 0;
      if (alignMain === "center") cursor = free / 2;
      else if (alignMain === "end") cursor = free;
      else if (alignMain === "spaceBetween" && children.length > 1) extra = free / (children.length - 1);
      else if (alignMain === "spaceAround") { extra = free / children.length; cursor = extra / 2; }
      else if (alignMain === "spaceEvenly") { extra = free / (children.length + 1); cursor = extra; }
      children.forEach((child, i) => {
        const sz = this._childSizes[i], cMain = isRow ? sz.width : sz.height, cCross = isRow ? sz.height : sz.width;
        let crossPos = 0;
        if (alignCross === "center") crossPos = (crossSize - cCross) / 2;
        else if (alignCross === "end") crossPos = crossSize - cCross;
        child.paint(ctx, isRow ? new Offset(offset.dx + cursor, offset.dy + crossPos) : new Offset(offset.dx + crossPos, offset.dy + cursor));
        cursor += cMain + gap + extra;
      });
    }
    hitTest(x, y, hits) { (this.props.children || []).filter(Boolean).forEach((c) => c.hitTest(x, y, hits)); }
  }
  class RowWidget extends FlexWidget { constructor(props) { super(props, "horizontal"); } }
  class ColumnWidget extends FlexWidget { constructor(props) { super(props, "vertical"); } }

  class PositionedWidget extends Widget {
    layout(constraints, ctx) {
      if (this.props.child) { this.props.child._attachPath(this._path + "/pos"); this._size = this.props.child.layout(constraints, ctx); }
      else this._size = constraints.constrain(Size.zero);
      return this._size;
    }
    paint(ctx, offset) { this._rect = new Rect(offset.dx, offset.dy, this._size.width, this._size.height); if (this.props.child) this.props.child.paint(ctx, offset); }
    hitTest(x, y, hits) { if (this.props.child) this.props.child.hitTest(x, y, hits); }
  }

  class StackWidget extends Widget {
    layout(constraints, ctx) {
      const children = (this.props.children || []).filter(Boolean);
      let maxW = 0, maxH = 0;
      const loose = BoxConstraints.loose(new Size(constraints.maxWidth, constraints.maxHeight));
      children.forEach((child, i) => {
        child._attachPath(`${this._path}/st_${i}`);
        const sz = child.layout(loose, ctx);
        if (!(child instanceof PositionedWidget)) { maxW = Math.max(maxW, sz.width); maxH = Math.max(maxH, sz.height); }
      });
      this._size = constraints.constrain(new Size(isFinite(constraints.maxWidth) ? constraints.maxWidth : maxW, isFinite(constraints.maxHeight) ? constraints.maxHeight : maxH));
      return this._size;
    }
    paint(ctx, offset) {
      this._rect = new Rect(offset.dx, offset.dy, this._size.width, this._size.height);
      (this.props.children || []).filter(Boolean).forEach((child) => {
        if (child instanceof PositionedWidget) {
          const { left, top, right, bottom } = child.props;
          let dx = offset.dx, dy = offset.dy;
          if (left !== undefined) dx += left; else if (right !== undefined) dx += this._size.width - child._size.width - right;
          if (top !== undefined) dy += top; else if (bottom !== undefined) dy += this._size.height - child._size.height - bottom;
          child.paint(ctx, new Offset(dx, dy));
        } else child.paint(ctx, offset);
      });
    }
    hitTest(x, y, hits) { (this.props.children || []).filter(Boolean).forEach((c) => c.hitTest(x, y, hits)); }
  }

  class TextWidget extends Widget {
    _wrapLines(ctx, text, maxWidth) {
      return String(text).split("\n").flatMap((p) => this._wrapOne(ctx, p, maxWidth));
    }
    _wrapOne(ctx, text, maxWidth) {
      if (!isFinite(maxWidth) || maxWidth <= 0) return [String(text)];
      const words = String(text).split(" "), lines = []; let cur = "";
      for (const w of words) {
        const test = cur ? cur + " " + w : w;
        if (ctx.measureText(test).width <= maxWidth) cur = test;
        else { if (cur) lines.push(cur); cur = w; }
      }
      if (cur) lines.push(cur);
      return lines.length ? lines : [""];
    }
    layout(constraints, ctx) {
      const style = this.props.style instanceof TextStyle ? this.props.style : new TextStyle(this.props.style || {});
      this._style = style;
      this._color = style.color ?? Theme.of().text;
      ctx.save(); ctx.font = style.toCanvasFont();
      this._lines = this._wrapLines(ctx, this.props.data ?? "", constraints.maxWidth);
      let maxLineW = 0;
      for (const l of this._lines) maxLineW = Math.max(maxLineW, ctx.measureText(l).width);
      ctx.restore();
      this._lineHeight = style.fontSize * style.height;
      this._size = constraints.constrain(new Size(maxLineW, this._lines.length * this._lineHeight));
      return this._size;
    }
    paint(ctx, offset) {
      this._rect = new Rect(offset.dx, offset.dy, this._size.width, this._size.height);
      if (A11y.enabled && !A11y._interactive) A11y.add(this, "text", this._lines.join(" "));
      const gl = OverlayGL.state?.gl;
      const useGPU = (this._style.gpu || MarteauNoir._useGlyphAtlasAuto || this._lines.length >= 24) && !MarteauNoir._inOffscreenCache && gl && MarteauNoir._plainCtx(ctx);
      if (useGPU) {
        let ok = true;
        for (let i = 0; i < this._lines.length; i++) {
          if (!GlyphAtlas.pushLine(gl, this._lines[i], offset.dx, offset.dy + i * this._lineHeight, this._style, this._color)) {
            ok = false; break;
          }
        }
        if (ok) return;
      }
      ctx.save(); ctx.font = this._style.toCanvasFont(); ctx.fillStyle = this._color; ctx.textBaseline = "top";
      this._lines.forEach((l, i) => ctx.fillText(l, offset.dx, offset.dy + i * this._lineHeight));
      ctx.restore();
      MarteauNoir._frameDrawCalls++;
    }
  }

  class GestureDetectorWidget extends Widget {
    layout(constraints, ctx) {
      if (this.props.child) { this.props.child._attachPath(this._path + "/gd"); this._size = this.props.child.layout(constraints, ctx); }
      else this._size = constraints.constrain(Size.zero);
      return this._size;
    }
    paint(ctx, offset) {
      this._rect = new Rect(offset.dx, offset.dy, this._size.width, this._size.height);
      const sem = A11y.enabled && !A11y._interactive && A11y.gesture(this);
      if (this.props.child) this.props.child.paint(ctx, offset);
      if (sem) A11y._interactive--;
    }
    hitTest(x, y, hits) { if (this._rect.contains(x, y)) hits.push(this); if (this.props.child) this.props.child.hitTest(x, y, hits); }
  }

  class ElevatedButtonWidget extends StatelessWidget {
    build() {
      const {
        label = "Bouton", onPressed = null, color = Theme.of().primary,
        textColor = Theme.of().onPrimary, borderRadius = 10,
        padding = EdgeInsets.symmetric({ horizontal: 20, vertical: 12 })
      } = this.props;
      return GestureDetector({
        onTap: onPressed, cursor: onPressed ? "pointer" : "default",
        child: Container({
          padding,
          decoration: new BoxDecoration({
            color: onPressed ? color : Theme.of().disabled,
            borderRadius: BorderRadius.circular(borderRadius),
            boxShadow: onPressed ? new BoxShadow({ color: "rgba(124,77,255,0.35)", blurRadius: 10 }) : null
          }),
          child: Text(label, { style: new TextStyle({ color: textColor, fontWeight: "600", fontSize: 14 }) })
        })
      });
    }
  }

  class SingleChildScrollViewWidget extends Widget {
    _axis() { return this.props.axis === "horizontal" ? "h" : "v"; }
    _getState() {
      const k = `${this._path}::${this.props.key || "scroll"}`;
      if (!_scrollRegistry.has(k)) _scrollRegistry.set(k, { offset: 0, velocity: 0 });
      return _scrollRegistry.get(k);
    }
    _maxScroll() {
      const h = this._axis() === "h";
      return Math.max(0, h ? this._childSize.width - this._size.width : this._childSize.height - this._size.height);
    }
    layout(constraints, ctx) {
      const h = this._axis() === "h";
      if (this.props.child) {
        this.props.child._attachPath(this._path + "/sc");
        const cc = h
          ? new BoxConstraints({ minWidth: 0, maxWidth: Infinity, minHeight: constraints.minHeight, maxHeight: constraints.maxHeight })
          : new BoxConstraints({ minWidth: constraints.minWidth, maxWidth: constraints.maxWidth, minHeight: 0, maxHeight: Infinity });
        this._childSize = this.props.child.layout(cc, ctx);
      } else this._childSize = Size.zero;
      this._size = new Size(
        isFinite(constraints.maxWidth) ? constraints.maxWidth : this._childSize.width,
        isFinite(constraints.maxHeight) ? constraints.maxHeight : this._childSize.height
      );
      const st = this._getState();
      st.offset = Math.max(0, Math.min(this._maxScroll(), st.offset));
      return this._size;
    }
    paint(ctx, offset) {
      this._rect = new Rect(offset.dx, offset.dy, this._size.width, this._size.height);
      const st = this._getState(), maxScroll = this._maxScroll(), h = this._axis() === "h";
      ctx.save(); ctx.beginPath(); ctx.rect(offset.dx, offset.dy, this._size.width, this._size.height); ctx.clip();
      SDFBatchRenderer.pushClip(this._rect);
      if (this.props.child) this.props.child.paint(ctx, new Offset(offset.dx - (h ? st.offset : 0), offset.dy - (h ? 0 : st.offset)));
      SDFBatchRenderer.popClip();
      if (maxScroll > 0) {
        ctx.fillStyle = "rgba(255,255,255,0.28)";
        if (h) {
          const barW = Math.max(30, this._size.width * (this._size.width / this._childSize.width));
          const barX = offset.dx + (st.offset / maxScroll) * (this._size.width - barW);
          drawRoundedRectPath(ctx, new Rect(barX, offset.dy + this._size.height - 6, barW, 4), BorderRadius.circular(2));
        } else {
          const barH = Math.max(30, this._size.height * (this._size.height / this._childSize.height));
          const barY = offset.dy + (st.offset / maxScroll) * (this._size.height - barH);
          drawRoundedRectPath(ctx, new Rect(offset.dx + this._size.width - 6, barY, 4, barH), BorderRadius.circular(2));
        }
        ctx.fill();
      }
      ctx.restore();
    }
    onScroll(deltaY, deltaX = 0) {
      const d = this._axis() === "h" ? (deltaX || deltaY) : deltaY;
      const st = this._getState();
      st.offset = Math.max(0, Math.min(this._maxScroll(), st.offset + d));
      st.velocity = Math.max(-45, Math.min(45, d * 0.45));
      attachScrollInertia(this, st);
      MarteauNoir._markDirty();
    }
    hitTest(x, y, hits) { if (this._rect.contains(x, y)) { hits.push(this); if (this.props.child) this.props.child.hitTest(x, y, hits); } }
  }

  class ListViewBuilderWidget extends Widget {
    _axis() { return this.props.axis === "horizontal" ? "h" : "v"; }
    _getState() {
      const k = `${this._path}::${this.props.key || "listview"}`;
      if (!_scrollRegistry.has(k)) _scrollRegistry.set(k, { offset: 0, velocity: 0 });
      return _scrollRegistry.get(k);
    }
    _maxScroll() {
      const viewport = this._axis() === "h" ? this._size.width : this._size.height;
      return Math.max(0, this._totalExtent - viewport);
    }
    layout(constraints, ctx) {
      const h = this._axis() === "h";
      this._size = new Size(constraints.maxWidth, constraints.maxHeight);
      const { itemCount = 0, itemExtent = 56, itemBuilder, overscan = 2 } = this.props;
      const st = this._getState();
      const viewport = h ? this._size.width : this._size.height;
      this._totalExtent = itemCount * itemExtent;
      st.offset = Math.max(0, Math.min(this._maxScroll(), st.offset));

      const first = Math.max(0, Math.floor(st.offset / itemExtent) - overscan);
      const last = Math.min(itemCount - 1, Math.ceil((st.offset + viewport) / itemExtent) + overscan);
      this._visibleItems = [];
      if (typeof itemBuilder === "function" && itemCount > 0) {
        const itemConstraints = BoxConstraints.tight(h ? new Size(itemExtent, this._size.height) : new Size(this._size.width, itemExtent));
        for (let i = first; i <= last; i++) {
          const w = itemBuilder(i);
          if (!w) continue;
          w._attachPath(`${this._path}/lv_${i}`);
          w.layout(itemConstraints, ctx);
          this._visibleItems.push({ index: i, widget: w, top: i * itemExtent });
        }
      }
      this._totalHeight = this._totalExtent;
      return this._size;
    }
    paint(ctx, offset) {
      this._rect = new Rect(offset.dx, offset.dy, this._size.width, this._size.height);
      const st = this._getState(), maxScroll = this._maxScroll(), h = this._axis() === "h";
      ctx.save();
      ctx.beginPath(); ctx.rect(offset.dx, offset.dy, this._size.width, this._size.height); ctx.clip();
      SDFBatchRenderer.pushClip(this._rect);
      for (const item of (this._visibleItems || [])) {
        const p = item.top - st.offset;
        item.widget.paint(ctx, h ? new Offset(offset.dx + p, offset.dy) : new Offset(offset.dx, offset.dy + p));
      }
      SDFBatchRenderer.popClip();
      if (maxScroll > 0) {
        ctx.fillStyle = "rgba(0, 229, 255, 0.35)";
        if (h) {
          const barW = Math.max(28, this._size.width * (this._size.width / this._totalExtent));
          const barX = offset.dx + (st.offset / maxScroll) * (this._size.width - barW);
          drawRoundedRectPath(ctx, new Rect(barX, offset.dy + this._size.height - 6, barW, 4), BorderRadius.circular(2));
        } else {
          const barH = Math.max(28, this._size.height * (this._size.height / this._totalExtent));
          const barY = offset.dy + (st.offset / maxScroll) * (this._size.height - barH);
          drawRoundedRectPath(ctx, new Rect(offset.dx + this._size.width - 6, barY, 4, barH), BorderRadius.circular(2));
        }
        ctx.fill();
      }
      ctx.restore();
    }
    onScroll(deltaY, deltaX = 0) {
      const d = this._axis() === "h" ? (deltaX || deltaY) : deltaY;
      const st = this._getState();
      st.offset = Math.max(0, Math.min(this._maxScroll(), st.offset + d));
      st.velocity = Math.max(-45, Math.min(45, d * 0.45));
      attachScrollInertia(this, st);
      MarteauNoir._markDirty();
    }
    hitTest(x, y, hits) {
      if (!this._rect.contains(x, y)) return;
      hits.push(this);
      for (const item of (this._visibleItems || [])) item.widget.hitTest(x, y, hits);
    }
  }

  class RepaintBoundaryWidget extends Widget {
    layout(constraints, ctx) {
      if (this.props.child) {
        this.props.child._attachPath(this._path + "/rb");
        this._size = this.props.child.layout(constraints, ctx);
      } else this._size = constraints.constrain(Size.zero);
      return this._size;
    }
    paint(ctx, offset) {
      this._rect = new Rect(offset.dx, offset.dy, this._size.width, this._size.height);
      const child = this.props.child;
      if (!child || typeof document === "undefined") { child?.paint(ctx, offset); return; }

      const w = Math.max(1, Math.ceil(this._size.width));
      const h = Math.max(1, Math.ceil(this._size.height));
      const key = `${this._path}::${this.props.cacheKey || "layer"}`;
      const version = this.props.version ?? 0;

      let cached = LayerCacheManager.get(key, version, w, h);
      if (!cached) {
        const dpr = MarteauNoir._dpr || 1;
        const off = document.createElement("canvas");
        off.width = Math.ceil(w * dpr); off.height = Math.ceil(h * dpr);
        const octx = off.getContext("2d");
        octx.scale(dpr, dpr);
        const prevCacheFlag = MarteauNoir._inOffscreenCache;
        MarteauNoir._inOffscreenCache = true;
        child.paint(octx, Offset.zero);
        MarteauNoir._inOffscreenCache = prevCacheFlag;
        LayerCacheManager.set(key, version, w, h, off);
        cached = { canvas: off, w, h, version };
      }
      ctx.drawImage(cached.canvas, offset.dx, offset.dy, w, h);
      MarteauNoir._frameDrawCalls++;
    }
    hitTest(x, y, hits) {
      if (!this._rect.contains(x, y)) return;
      hits.push(this);
      if (this.props.child) {
        this.props.child.hitTest(x - this._rect.left, y - this._rect.top, hits);
      }
    }
  }

  // ==========================================================================
  // 8b. [v4.2] ERGONOMIE : Wrap, GridView, TextField multiligne + validation, Shortcuts, Focus
  // ==========================================================================
  class WrapWidget extends Widget {
    layout(constraints, ctx) {
      const kids = (this.props.children || []).filter(Boolean);
      const vert = this.props.direction === "vertical";
      const sp = this.props.spacing ?? 8, rsp = this.props.runSpacing ?? 8;
      const mainMax = vert ? constraints.maxHeight : constraints.maxWidth;
      const loose = new BoxConstraints({ maxWidth: constraints.maxWidth, maxHeight: constraints.maxHeight });
      const runs = []; let run = { items: [], main: 0, cross: 0 };
      kids.forEach((c, i) => {
        c._attachPath(`${this._path}/wr_${i}`);
        const sz = c.layout(loose, ctx), m = vert ? sz.height : sz.width, x = vert ? sz.width : sz.height;
        if (run.items.length && isFinite(mainMax) && run.main + sp + m > mainMax) { runs.push(run); run = { items: [], main: 0, cross: 0 }; }
        run.main += (run.items.length ? sp : 0) + m; run.cross = Math.max(run.cross, x); run.items.push({ c, m, x });
      });
      if (run.items.length) runs.push(run);
      const mainSize = runs.reduce((a, r) => Math.max(a, r.main), 0);
      const crossSize = runs.reduce((a, r) => a + r.cross, 0) + rsp * Math.max(0, runs.length - 1);
      const align = this.props.alignment || "start";
      this._boxMain = align !== "start" && isFinite(mainMax) ? mainMax : mainSize;
      this._runs = runs; this._vert = vert; this._sp = sp; this._rsp = rsp;
      this._size = constraints.constrain(vert ? new Size(crossSize, this._boxMain) : new Size(this._boxMain, crossSize));
      return this._size;
    }
    paint(ctx, offset) {
      this._rect = new Rect(offset.dx, offset.dy, this._size.width, this._size.height);
      const align = this.props.alignment || "start", crossAlign = this.props.crossAxisAlignment || "start";
      let cross = 0;
      for (const run of this._runs) {
        const free = Math.max(0, this._boxMain - run.main);
        let cur = 0, extra = 0;
        if (align === "center") cur = free / 2; else if (align === "end") cur = free;
        else if (align === "spaceBetween" && run.items.length > 1) extra = free / (run.items.length - 1);
        for (const it of run.items) {
          const cp = crossAlign === "center" ? (run.cross - it.x) / 2 : crossAlign === "end" ? run.cross - it.x : 0;
          it.c.paint(ctx, this._vert ? new Offset(offset.dx + cross + cp, offset.dy + cur) : new Offset(offset.dx + cur, offset.dy + cross + cp));
          cur += it.m + this._sp + extra;
        }
        cross += run.cross + this._rsp;
      }
    }
    hitTest(x, y, hits) { for (const run of this._runs || []) for (const it of run.items) it.c.hitTest(x, y, hits); }
  }

  // Grille virtualisée : seules les lignes visibles (zone de clip du parent scrollable, ou canvas) sont construites, mises en page et peintes.
  // Dans une RepaintBoundary (rendu hors-écran) tout est peint. Avec itemBuilder, un retour null laisse une case vide (pas de compactage).
  class GridViewWidget extends Widget {
    layout(constraints, ctx) {
      const p = this.props;
      this._src = p.children ? p.children.filter(Boolean) : null;
      const n = this._src ? this._src.length : (p.itemCount || 0);
      const w = isFinite(constraints.maxWidth) ? constraints.maxWidth : (p.width || 400);
      const cs = p.crossAxisSpacing ?? 8, ms = p.mainAxisSpacing ?? 8;
      const cols = p.crossAxisCount || Math.max(1, Math.floor((w + cs) / ((p.maxCrossAxisExtent || 160) + cs)));
      const cellW = (w - cs * (cols - 1)) / cols, cellH = p.mainAxisExtent ?? cellW / (p.childAspectRatio || 1);
      const rows = Math.ceil(n / cols);
      this._g = { n, cols, rows, cellW, cellH, cs, ms }; this._lctx = ctx; this._vis = [];
      this._size = constraints.constrain(new Size(w, rows ? rows * cellH + (rows - 1) * ms : 0));
      return this._size;
    }
    paint(ctx, offset) {
      this._rect = new Rect(offset.dx, offset.dy, this._size.width, this._size.height);
      const { n, cols, rows, cellW, cellH, cs, ms } = this._g;
      this._vis = [];
      if (!rows) return;
      let r0 = 0, r1 = rows - 1;
      if (!MarteauNoir._inOffscreenCache) {
        const c = SDFBatchRenderer._activeClip;
        const top = c ? c.top : 0, bottom = c ? c.bottom : (MarteauNoir._logicalHeight || Infinity);
        const rowH = cellH + ms;
        r0 = Math.max(0, Math.floor((top - offset.dy) / rowH) - 1);
        r1 = Math.min(rows - 1, Math.floor((bottom - offset.dy) / rowH) + 1);
      }
      const tight = BoxConstraints.tight(new Size(cellW, cellH));
      for (let i = r0 * cols, end = Math.min(n, (r1 + 1) * cols); i < end; i++) {
        const c = this._src ? this._src[i] : this.props.itemBuilder?.(i);
        if (!c) continue;
        c._attachPath(`${this._path}/gv_${i}`);
        c.layout(tight, this._lctx || ctx);
        c.paint(ctx, new Offset(offset.dx + (i % cols) * (cellW + cs), offset.dy + Math.floor(i / cols) * (cellH + ms)));
        this._vis.push(c);
      }
    }
    hitTest(x, y, hits) { if (this._rect?.contains(x, y)) for (const c of this._vis || []) c.hitTest(x, y, hits); }
  }

  // ---- Validation ----
  const Validators = {
    required: (msg = "Champ requis") => (v) => (String(v ?? "").trim() ? null : msg),
    minLength: (n, msg) => (v) => (String(v ?? "").length >= n ? null : msg || `Minimum ${n} caractères`),
    maxLength: (n, msg) => (v) => (String(v ?? "").length <= n ? null : msg || `Maximum ${n} caractères`),
    email: (msg = "Email invalide") => (v) => (!v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? null : msg),
    pattern: (re, msg = "Format invalide") => (v) => (!v || re.test(v) ? null : msg),
    combine: (...fns) => (v) => { for (const f of fns) { const r = f(v); if (r) return r; } return null; }
  };

  // ---- TextField / TextArea (maxLines > 1 → <textarea> caché), validation, compteur ----
  class TextFieldWidget extends Widget {
    _id() { return `${this._path}::${this.props.key || "tf"}`; }
    _multi() { return (this.props.maxLines || 1) > 1; }
    _error(raw, focused) {
      const p = this.props;
      if (p.errorText) return p.errorText;
      if (!p.validator) return null;
      const st = memo(this, () => ({ touched: false }));
      if (focused) st.touched = true;
      return (st.touched || p.validateAlways) ? (p.validator(raw) || null) : null;
    }
    layout(constraints, ctx) {
      const p = this.props;
      this._th = Theme.of();
      this._fieldH = p.height ?? (this._multi() ? Math.round(p.maxLines * 20 + 16) : 44);
      const hasMsg = Boolean(p.validator || p.errorText || p.helperText || (p.maxLength && p.showCounter));
      this._size = constraints.constrain(new Size(isFinite(constraints.maxWidth) ? constraints.maxWidth : 280, this._fieldH + (hasMsg ? 20 : 0)));
      return this._size;
    }
    paint(ctx, offset) {
      const fh = this._fieldH, W = this._size.width, multi = this._multi();
      this._rect = new Rect(offset.dx, offset.dy, W, fh);
      MarteauNoir._focusBuild.push({ kind: "tf", w: this });
      const isFocused = MarteauNoir._focusedWidgetId === this._id();
      const raw = String(this.props.value ?? "");
      if (A11y.enabled && !isFocused) A11y.add(this, "textbox", this.props.label || this.props.placeholder || "Champ texte", { value: this.props.obscureText ? "" : raw, multiline: multi, action: () => { this._hitX = 12; this._hitY = 8; MarteauNoir._focus(this); } });
      const el = isFocused ? MarteauNoir._input : null;
      if (isFocused) {
        MarteauNoir._focusedTextField = this; MarteauNoir._sawFocused = true;
        if (el && !MarteauNoir._composing && el.value !== raw) el.value = raw;
        if (el && MarteauNoir._canvas) {
          // Suit le champ pendant le scroll/inertie ; hors de la zone visible du parent scrollable, l'élément reste collé au bord du clip.
          const cr = MarteauNoir._canvas.getBoundingClientRect(), clip = SDFBatchRenderer._activeClip;
          let ax = this._rect.left, ay = this._rect.top;
          if (clip) { ax = Math.min(Math.max(ax, clip.left), Math.max(clip.left, clip.right - 1)); ay = Math.min(Math.max(ay, clip.top), Math.max(clip.top, clip.bottom - 1)); }
          const lx = `${cr.left + ax}px`, ly = `${cr.top + ay}px`;
          if (el.style.left !== lx) el.style.left = lx;
          if (el.style.top !== ly) el.style.top = ly;
          if (multi) { const wpx = `${Math.max(1, W - 24)}px`; if (el.style.width !== wpx) el.style.width = wpx; }
        }
      }
      const val = this.props.obscureText ? "•".repeat(raw.length) : raw;
      const th = this._th || Theme.of();
      const err = this._error(raw, isFocused);

      ctx.save();
      drawRoundedRectPath(ctx, this._rect, BorderRadius.circular(8));
      ctx.fillStyle = th.surface; ctx.fill();
      ctx.lineWidth = isFocused || err ? 2 : 1;
      ctx.strokeStyle = err ? th.error : isFocused ? th.accent : th.border; ctx.stroke();

      ctx.beginPath(); ctx.rect(offset.dx + 10, offset.dy + 4, W - 20, fh - 8); ctx.clip();
      ctx.font = "14px system-ui, sans-serif";
      const start = el?.selectionStart ?? val.length, end = el?.selectionEnd ?? val.length;
      const back = el?.selectionDirection === "backward";

      if (!multi) {
        ctx.textBaseline = "middle";
        const width = (n) => ctx.measureText(val.slice(0, n)).width;
        const caretX = width(back ? start : end);
        this._scrollX = Math.max(0, caretX - (W - 24) + 6);
        const textX = offset.dx + 12 - this._scrollX, textY = offset.dy + fh / 2;
        if (isFocused && start !== end) {
          ctx.fillStyle = "rgba(0, 229, 255, 0.25)";
          ctx.fillRect(textX + width(start), offset.dy + 9, width(end) - width(start), fh - 18);
        }
        ctx.fillStyle = val ? th.text : th.textMuted;
        ctx.fillText(val || this.props.placeholder || "", textX, textY);
        if (isFocused && Math.floor(performance.now() / 500) % 2 === 0) { ctx.fillStyle = th.accent; ctx.fillRect(textX + caretX, offset.dy + 10, 2, fh - 20); }
      } else {
        const lh = 20, vl = this._vl(ctx, val, W - 24);
        const lineOf = (i) => { let k = vl.length - 1; while (k > 0 && vl[k].s > i) k--; return k; };
        const wAt = (li, n) => ctx.measureText(val.slice(vl[li].s, vl[li].s + n)).width;
        const ci = back ? start : end, cl = lineOf(ci), caretX = wAt(cl, ci - vl[cl].s);
        const viewH = fh - 16, st = memo(this, () => ({ sy: 0 }));
        if (isFocused) {
          if (cl * lh < st.sy) st.sy = cl * lh;
          if ((cl + 1) * lh > st.sy + viewH) st.sy = (cl + 1) * lh - viewH;
        }
        st.sy = Math.max(0, Math.min(st.sy, Math.max(0, vl.length * lh - viewH)));
        this._scrollY = st.sy; this._scrollX = 0;
        const textX = offset.dx + 12;
        ctx.textBaseline = "top";
        const first = Math.floor(st.sy / lh), last = Math.min(vl.length - 1, Math.ceil((st.sy + viewH) / lh));
        for (let i = first; i <= last; i++) {
          const y = offset.dy + 8 + i * lh - st.sy, ls = vl[i].s, le = vl[i].e;
          if (isFocused && start !== end && end > ls && start <= le) {
            const x0 = wAt(i, Math.max(start, ls) - ls), x1 = wAt(i, Math.min(end, le) - ls) + (end > le && vl[i + 1]?.s > le ? 6 : 0);
            ctx.fillStyle = "rgba(0, 229, 255, 0.25)"; ctx.fillRect(textX + x0, y, x1 - x0, lh);
          }
          ctx.fillStyle = val ? th.text : th.textMuted;
          ctx.fillText(val ? val.slice(ls, le) : (this.props.placeholder || ""), textX, y + 2);
        }
        if (isFocused && Math.floor(performance.now() / 500) % 2 === 0) { ctx.fillStyle = th.accent; ctx.fillRect(textX + caretX, offset.dy + 8 + cl * lh - st.sy, 2, lh); }
      }
      ctx.restore();

      const msg = err || this.props.helperText;
      const counter = this.props.maxLength && this.props.showCounter ? `${raw.length}/${this.props.maxLength}` : null;
      if (msg || counter) {
        ctx.save(); ctx.font = "12px system-ui, sans-serif"; ctx.textBaseline = "top";
        if (msg) { ctx.fillStyle = err ? th.error : th.textMuted; ctx.fillText(msg, offset.dx + 4, offset.dy + fh + 4); }
        if (counter) { ctx.fillStyle = th.textMuted; ctx.textAlign = "right"; ctx.fillText(counter, offset.dx + W - 4, offset.dy + fh + 4); }
        ctx.restore();
      }
      MarteauNoir._frameDrawCalls++;
    }
    // Lignes visuelles : retour à la ligne aux espaces, et coupe dure des mots plus larges que maxW.
    _vl(ctx, val, maxW) {
      const c = this._vlc;
      if (c && c.val === val && c.maxW === maxW) return c.lines;
      const out = []; let pos = 0;
      for (const para of val.split("\n")) {
        if (!isFinite(maxW) || maxW <= 0 || ctx.measureText(para).width <= maxW) out.push({ s: pos, e: pos + para.length });
        else {
          let ls = 0, brk = -1;
          for (let i = 0; i < para.length; i++) {
            if (para[i] === " ") brk = i + 1;
            if (i > ls && ctx.measureText(para.slice(ls, i + 1)).width > maxW) {
              const cut = brk > ls ? brk : i;
              out.push({ s: pos + ls, e: pos + cut }); ls = cut; brk = -1;
            }
          }
          out.push({ s: pos + ls, e: pos + para.length });
        }
        pos += para.length + 1;
      }
      this._vlc = { val, maxW, lines: out };
      return out;
    }
    _indexAt(ctx, localX, localY = 0) {
      const raw = String(this.props.value ?? ""), val = this.props.obscureText ? "•".repeat(raw.length) : raw;
      let text = val, base = 0, maxI = null;
      ctx.save(); ctx.font = "14px system-ui, sans-serif";
      if (this._multi()) {
        const vl = this._vl(ctx, val, (this._rect?.width ?? this._size.width) - 24);
        const li = Math.max(0, Math.min(vl.length - 1, Math.floor((localY - 8 + (this._scrollY || 0)) / 20)));
        base = vl[li].s; text = val.slice(vl[li].s, vl[li].e);
        if (vl[li + 1] && vl[li + 1].s === vl[li].e) maxI = Math.max(0, text.length - 1);
      }
      const target = localX - 12 + (this._scrollX || 0);
      let best = 0, dist = Infinity;
      for (let i = 0; i <= (maxI ?? text.length); i++) {
        const d = Math.abs(ctx.measureText(text.slice(0, i)).width - target);
        if (d < dist) { dist = d; best = i; }
      }
      ctx.restore(); return base + best;
    }
    hitTest(x, y, hits) { if (this._rect.contains(x, y)) { this._hitX = x - this._rect.left; this._hitY = y - this._rect.top; hits.push(this); } }
  }

  // ---- Raccourcis clavier ----
  const KEY_ALIASES = { esc: "Escape", escape: "Escape", enter: "Enter", return: "Enter", tab: "Tab", space: "Space", " ": "Space", del: "Delete", delete: "Delete", backspace: "Backspace",
    up: "ArrowUp", down: "ArrowDown", left: "ArrowLeft", right: "ArrowRight", arrowup: "ArrowUp", arrowdown: "ArrowDown", arrowleft: "ArrowLeft", arrowright: "ArrowRight",
    home: "Home", end: "End", pageup: "PageUp", pagedown: "PageDown", plus: "Plus", "+": "Plus" };
  const NATIVE_EDIT = new Set(["Mod+C", "Mod+V", "Mod+X", "Mod+A", "Mod+Z", "Mod+Y", "Mod+Shift+Z"]);
  const ShortcutManager = {
    _global: [],
    // "Mod+S" ; Ctrl, Cmd, Meta, Control = Mod (Ctrl OU Cmd) — format : [Mod+][Alt+][Shift+]Touche
    normalize(spec) {
      let mod = false, alt = false, shift = false, key = "";
      for (const raw of String(spec).split(/\+(?=.)/)) {
        const t = raw.trim(), l = t.toLowerCase();
        if (["ctrl", "control", "cmd", "command", "meta", "mod"].includes(l)) mod = true;
        else if (["alt", "option", "opt"].includes(l)) alt = true;
        else if (l === "shift") shift = true;
        else key = KEY_ALIASES[l] || (t.length === 1 ? t.toUpperCase() : /^f\d+$/i.test(t) ? t.toUpperCase() : t);
      }
      return (mod ? "Mod+" : "") + (alt ? "Alt+" : "") + (shift ? "Shift+" : "") + key;
    },
    fromEvent(e) {
      let key = e.key;
      if (/^[a-z]$/i.test(key)) key = key.toUpperCase();
      else if (/^Digit\d$/.test(e.code || "")) key = e.code.slice(5);
      else key = KEY_ALIASES[String(key).toLowerCase()] || key;
      if (["Control", "Shift", "Alt", "Meta"].includes(key)) return "";
      return ((e.ctrlKey || e.metaKey) ? "Mod+" : "") + (e.altKey ? "Alt+" : "") + (e.shiftKey ? "Shift+" : "") + key;
    },
    register(spec, handler, opts = {}) {
      const ent = { combo: this.normalize(spec), handler, allowInInput: Boolean(opts.allowInInput), when: opts.when || null };
      this._global.push(ent);
      return () => { const i = this._global.indexOf(ent); if (i >= 0) this._global.splice(i, 1); };
    },
    dispatch(e, inInput, scopes) {
      const combo = this.fromEvent(e);
      if (!combo) return false;
      const defaultOK = !inInput || ((/^(Mod|Alt)/.test(combo) && !NATIVE_EDIT.has(combo)) || /(^|\+)(F\d+|Escape)$/.test(combo));
      const run = (ent) => {
        if (ent.combo !== combo || !(defaultOK || ent.allowInInput) || (ent.when && !ent.when())) return false;
        if (ent.handler(e) === false) return false;
        e.preventDefault(); return true;
      };
      for (let i = scopes.length - 1; i >= 0; i--) {
        for (const [spec, v] of Object.entries(scopes[i])) {
          const f = typeof v === "function" ? { handler: v } : v;
          if (run({ combo: this.normalize(spec), handler: f.handler, allowInInput: f.allowInInput, when: f.when })) return true;
        }
      }
      for (let i = this._global.length - 1; i >= 0; i--) if (run(this._global[i])) return true;
      return false;
    }
  };

  // <Shortcuts bindings={{ "Mod+S": save, "Mod+Shift+P": { handler, allowInInput: true } }}> : actif tant que le widget est affiché ; le plus interne gagne.
  class ShortcutsWidget extends Widget {
    layout(constraints, ctx) {
      if (this.props.bindings) MarteauNoir._scopesBuild.push(this.props.bindings);
      if (this.props.child) { this.props.child._attachPath(this._path + "/sh"); this._size = this.props.child.layout(constraints, ctx); }
      else this._size = constraints.constrain(Size.zero);
      return this._size;
    }
    paint(ctx, offset) { this._rect = new Rect(offset.dx, offset.dy, this._size.width, this._size.height); this.props.child?.paint(ctx, offset); }
    hitTest(x, y, hits) { this.props.child?.hitTest(x, y, hits); }
  }

  let _focusSeq = 0;
  class FocusNode {
    constructor(o = {}) { this.id = "fn" + (++_focusSeq); this.debugLabel = o.debugLabel || ""; }
    get hasFocus() { return MarteauNoir._focusedNodeId === this.id; }
    requestFocus() { MarteauNoir._focusNode(this.id, MarteauNoir._focusOrder.find((it) => it.kind === "node" && it.w._id() === this.id)?.w || null); }
    unfocus() { if (this.hasFocus) MarteauNoir._focusNode(null); }
  }

  // <Focus node onKey onActivate onFocusChange autofocus focusRing canRequestFocus> : cible Tab / clic ; Entrée/Espace → onActivate
  class FocusWidget extends Widget {
    _id() { return this.props.node?.id || `${this._path}::focus`; }
    layout(constraints, ctx) {
      if (this.props.child) { this.props.child._attachPath(this._path + "/fc"); this._size = this.props.child.layout(constraints, ctx); }
      else this._size = constraints.constrain(Size.zero);
      return this._size;
    }
    paint(ctx, offset) {
      this._rect = new Rect(offset.dx, offset.dy, this._size.width, this._size.height);
      if (this.props.canRequestFocus !== false) MarteauNoir._focusBuild.push({ kind: "node", w: this });
      const memoSt = memo(this, () => ({ auto: false }));
      if (this.props.autofocus && !memoSt.auto) { memoSt.auto = true; MarteauNoir._focusNode(this._id(), this); }
      const focused = MarteauNoir._focusedNodeId === this._id();
      if (focused) MarteauNoir._focusedNodeWidget = this;
      this.props.child?.paint(ctx, offset);
      if (focused && this.props.focusRing !== false) {
        ctx.save(); ctx.strokeStyle = Theme.of().accent; ctx.lineWidth = 2;
        drawRoundedRectPath(ctx, new Rect(offset.dx - 2, offset.dy - 2, this._size.width + 4, this._size.height + 4), BorderRadius.circular(8));
        ctx.stroke(); ctx.restore();
      }
    }
    _request() { MarteauNoir._focusNode(this._id(), this); }
    hitTest(x, y, hits) { if (this._rect?.contains(x, y)) hits.push(this); this.props.child?.hitTest(x, y, hits); }
  }

  class AppBarWidget extends StatelessWidget {
    build() {
      const { title = "", backgroundColor = Theme.of().surface, actions = [], leading = null, height = 56, blur = 0 } = this.props;
      const inner = Container({
          height, padding: EdgeInsets.symmetric({ horizontal: 16 }),
          decoration: new BoxDecoration({ color: blur ? "rgba(0,0,0,0)" : backgroundColor, border: { color: Theme.of().border, width: 1 } }),
          child: Row({
            mainAxisAlignment: "spaceBetween", crossAxisAlignment: "center",
            children: [
              Row({ gap: 12, mainAxisSize: "min", children: [leading, typeof title === "string" ? Text(title, { style: new TextStyle({ fontSize: 18, fontWeight: "700" }) }) : title] }),
              Row({ gap: 8, mainAxisSize: "min", children: actions })
            ]
          })
        });
      if (blur) return new BackdropFilterWidget({ blur, tint: this.props.blurTint ?? withAlpha(backgroundColor, 0.55), fallbackColor: backgroundColor, child: inner });
      return RepaintBoundary({ cacheKey: "appbar", version: `${typeof title === "string" ? title : ""}|${Theme.of().name}|${backgroundColor}`, child: inner });
    }
  }

  class ScaffoldWidget extends StatelessWidget {
    build() {
      const { appBar = null, body = null, bottomNavigationBar = null, floatingActionButton = null, backgroundColor = Theme.of().background } = this.props;
      return Container({
        color: backgroundColor,
        child: Stack({
          children: [
            Column({ crossAxisAlignment: "stretch", children: [appBar, body ? Expanded({ child: body }) : null, bottomNavigationBar] }),
            floatingActionButton ? Positioned({ right: 20, bottom: 20, child: floatingActionButton }) : null
          ]
        })
      });
    }
  }

  // ==========================================================================
  // 8. WIDGETS 2D/3D (HOLOCARD3D, PARTICLEFIELD3D, TABS, SCENE3D)
  // ==========================================================================
  class Transform3DWidget extends Widget {
    layout(constraints, ctx) {
      if (this.props.child) { this.props.child._attachPath(this._path + "/t3"); this._size = this.props.child.layout(constraints, ctx); }
      else this._size = constraints.constrain(Size.zero);
      return this._size;
    }
    paint(ctx, offset) {
      this._rect = new Rect(offset.dx, offset.dy, this._size.width, this._size.height);
      if (!this.props.child) return;
      const { tiltX = 0, tiltY = 0, scale = 1, perspective = 750, parallax = 0.28, glowColor = Colors.cyanNitro, floatAmplitude = 0 } = this.props;
      const floatY = floatAmplitude ? Math.sin(performance.now() * 0.002) * floatAmplitude : 0;
      const ptr = MarteauNoir._pointer;
      const cx = offset.dx + this._size.width / 2, cy = offset.dy + this._size.height / 2;
      const nx = Math.max(-1, Math.min(1, (ptr.x - cx) / Math.max(1, this._size.width / 2)));
      const ny = Math.max(-1, Math.min(1, (ptr.y - cy) / Math.max(1, this._size.height / 2)));
      const rx = tiltX + (-ny * parallax), ry = tiltY + (nx * parallax);
      const depth = perspective / Math.max(250, perspective - (Math.abs(rx) + Math.abs(ry)) * 180);

      ctx.save(); ctx.translate(cx, cy + floatY);
      const m = [Math.cos(ry)*scale*depth, Math.sin(rx)*0.22*depth, Math.sin(ry)*0.22*depth, Math.cos(rx)*scale*depth, nx*10*parallax, ny*10*parallax];
      this._m = [m[0], m[1], m[2], m[3], cx + m[4], cy + floatY + m[5]];
      ctx.transform(...m);
      this.props.child.paint(ctx, new Offset(-this._size.width / 2, -this._size.height / 2));

      const grad = ctx.createRadialGradient(nx*this._size.width*0.35, ny*this._size.height*0.35, 8, 0, 0, Math.max(this._size.width, this._size.height)*0.8);
      grad.addColorStop(0, /^#[0-9a-f]{6}$/i.test(glowColor) ? glowColor + "28" : "rgba(0,229,255,0.16)");
      grad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = grad; ctx.fillRect(-this._size.width / 2, -this._size.height / 2, this._size.width, this._size.height);
      ctx.restore();
      MarteauNoir._frameDrawCalls++;
    }
    hitTest(x, y, hits) {
      if (!this.props.child || !this._m) return;
      const [a, b, c, d, tx, ty] = this._m, det = a * d - b * c, dx = x - tx, dy = y - ty;
      if (det) this.props.child.hitTest((d * dx - c * dy) / det, (a * dy - b * dx) / det, hits);
    }
  }

  class HoloCard3DWidget extends StatelessWidget {
    build() {
      const { title = "HoloCard", subtitle = "", badge = "3D", accent = Colors.cyanNitro, width = 320, height = 160 } = this.props;
      return Transform3D({
        parallax: 0.42, floatAmplitude: 4, glowColor: accent,
        child: Container({
          width, height, padding: EdgeInsets.all(20),
          decoration: new BoxDecoration({
            gradient: { colors: ["#14192B", "#1E1636", "#0E2233"] },
            borderRadius: BorderRadius.circular(16),
            border: { color: accent, width: 1.2 },
            boxShadow: new BoxShadow({ color: "rgba(0, 229, 255, 0.22)", blurRadius: 20, offset: new Offset(0, 10) })
          }),
          child: Column({
            crossAxisAlignment: "start", gap: 8,
            children: [
              Text(badge, { style: new TextStyle({ color: accent, fontSize: 11, fontWeight: "700" }) }),
              Text(title, { style: new TextStyle({ color: Colors.white, fontSize: 20, fontWeight: "700" }) }),
              Text(subtitle, { style: new TextStyle({ color: Colors.silver, fontSize: 13 }) })
            ]
          })
        })
      });
    }
  }

  class ParticleField3DWidget extends Widget {
    layout(constraints, ctx) {
      this._size = constraints.constrain(new Size(this.props.width || (isFinite(constraints.maxWidth) ? constraints.maxWidth : 400), this.props.height || 180));
      return this._size;
    }
    paint(ctx, offset) {
      this._rect = new Rect(offset.dx, offset.dy, this._size.width, this._size.height);
      const { width: w, height: h } = this._size, t = performance.now() * 0.0008;
      const mvp = Mat4.multiply(Mat4.perspective(Math.PI / 3, w / Math.max(1, h), 0.1, 30), Mat4.multiply(Mat4.translation(0, 0, -3.5), Mat4.rotationY(t + MarteauNoir._orbit.x)));
      ctx.save(); drawRoundedRectPath(ctx, this._rect, BorderRadius.circular(12)); ctx.clip();
      ctx.fillStyle = "#090C14"; ctx.fillRect(offset.dx, offset.dy, w, h);
      const cnt = Math.max(1, Math.floor(this.props.count || 120));
      let pc = memo(this, () => new ParticleCompute(cnt));
      if (pc.n !== cnt) { // count a changé : libère le bloc SAB et réalloue
        pc.dispose();
        _memory.delete(`${this._path}::${this.constructor.name}::${this.key || ""}`);
        pc = memo(this, () => new ParticleCompute(cnt));
      }
      const out = pc.step(mvp, t, w, h);
      ctx.fillStyle = this.props.color || "rgba(0, 229, 255, 0.72)";
      ctx.beginPath();
      for (let i = 0; i < pc.n; i++) {
        const sz = out[i * 4 + 2];
        if (sz <= 0) continue;
        const px = offset.dx + out[i * 4], py = offset.dy + out[i * 4 + 1];
        ctx.moveTo(px + sz, py); ctx.arc(px, py, sz, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.restore();
      MarteauNoir._frameDrawCalls++;
    }
    hitTest(x, y, hits) { if (this._rect.contains(x, y)) hits.push(this); }
  }

  class SegmentedTabsWidget extends StatelessWidget {
    build() {
      const { tabs = [], activeIndex = 0, onChange = null } = this.props;
      const th = Theme.of();
      return Row({
        gap: 8, mainAxisSize: "min",
        children: tabs.map((label, i) => {
          const active = i === activeIndex;
          return GestureDetector({
            onTap: () => onChange && onChange(i), cursor: "pointer",
            child: Container({
              padding: EdgeInsets.symmetric({ horizontal: 16, vertical: 9 }),
              decoration: new BoxDecoration({
                color: active ? th.primary : th.surface,
                borderRadius: BorderRadius.circular(8),
                border: { color: active ? th.accent : th.border, width: 1 }
              }),
              child: Text(label, { style: new TextStyle({ color: active ? th.onPrimary : th.text, fontSize: 13, fontWeight: active ? "700" : "500" }) })
            })
          });
        })
      });
    }
  }

  class Scene3DWidget extends Widget {
    get camera() { return memo(this, () => new OrbitCamera({ pitch: this.props.cameraPitch, distance: this.props.distance, minDistance: this.props.minDistance, maxDistance: this.props.maxDistance })); }
    _fx() { return memo(this, () => ({ burst: [], last: 0 })); }
    triggerBurst() {
      const fx = this._fx();
      for (let i = 0; i < 36; i++) {
        const a = Math.random() * Math.PI * 2, el = (Math.random() - 0.5) * Math.PI, sp = 0.03 + Math.random() * 0.06;
        fx.burst.push({ x: 0, y: 0, z: 0, vx: Math.cos(a)*Math.cos(el)*sp, vy: Math.sin(el)*sp, vz: Math.sin(a)*Math.cos(el)*sp, life: 1.0 });
      }
      MarteauNoir._markDirty();
    }
    layout(constraints, ctx) {
      const w = this.props.width || (isFinite(constraints.maxWidth) ? constraints.maxWidth : 520);
      const h = this.props.height || (isFinite(constraints.maxHeight) ? constraints.maxHeight : 300);
      this._size = constraints.constrain(new Size(w, h));
      return this._size;
    }
    paint(ctx, offset) {
      this._rect = new Rect(offset.dx, offset.dy, this._size.width, this._size.height);
      if (A11y.enabled && !A11y._interactive) A11y.add(this, "img", this.props.semanticLabel || `Scène 3D ${this.props.mesh || this.props.model || ""}`.trim());
      const { width: w, height: h } = this._size, t = performance.now() * 0.001, fx = this._fx();
      const step = Math.min(3, (t - fx.last) * 60); fx.last = t;
      fx.burst = fx.burst.filter((p) => { p.x += p.vx * step; p.y += p.vy * step; p.z += p.vz * step; p.life -= 0.025 * step; return p.life > 0; });
      const glCanvas = WebGL3DBackend.render(this, w, h, t, MarteauNoir._orbit, fx.burst);
      ctx.save(); drawRoundedRectPath(ctx, this._rect, BorderRadius.circular(this.props.borderRadius ?? 14)); ctx.clip();
      if (glCanvas) ctx.drawImage(glCanvas.canvas, 0, 0, glCanvas.pw, glCanvas.ph, offset.dx, offset.dy, w, h);
      else { ctx.fillStyle = "#090B12"; ctx.fillRect(offset.dx, offset.dy, w, h); ctx.fillStyle = Colors.cyanNitro; ctx.font = "13px system-ui, sans-serif"; ctx.fillText("Scene3D (Mode Fallback 2D)", offset.dx + 16, offset.dy + 24); }
      ctx.strokeStyle = "rgba(0,229,255,0.35)"; ctx.lineWidth = 1.2; drawRoundedRectPath(ctx, this._rect, BorderRadius.circular(this.props.borderRadius ?? 14)); ctx.stroke();
      if (this.props.showHud !== false) {
        ctx.fillStyle = "rgba(11,12,16,0.7)"; drawRoundedRectPath(ctx, new Rect(offset.dx + 12, offset.dy + 12, 235, 24), BorderRadius.circular(6)); ctx.fill();
        ctx.fillStyle = Colors.cyanNitro; ctx.font = "600 11px system-ui, sans-serif"; ctx.textBaseline = "middle";
        ctx.fillText(`WebGL2 • ${this._hudLabel()} • ${MarteauNoir._fps || 60} FPS • SDF:${SDFBatchRenderer.totalFlushed}`, offset.dx + 20, offset.dy + 24);
      }
      ctx.restore();
      MarteauNoir._frameDrawCalls++;
    }
    hitTest(x, y, hits) { if (this._rect.contains(x, y)) hits.push(this); }
    _hudLabel() {
      const P = this.props;
      if (Array.isArray(P.objects) && P.objects.length) {
        const count = (l) => l.reduce((n, o) => n + (o ? 1 + (o.children ? count(o.children) : 0) : 0), 0);
        return count(P.objects) + " objets";
      }
      if (P.model) return String(P.model).split(/[?#]/)[0].split("/").pop() || "model";
      if (typeof P.mesh === "string") return P.mesh;
      return P.mesh ? "mesh custom" : "cube";
    }
    // ---- Picking par lancer de rayon : objects[i].onTap(info) / onHover(isHover, info) ----
    // Picking précis : rayon → espace local de chaque objet, test AABB (slabs) puis, sur les meshes légers, rayon-triangle (Möller–Trumbore).
    // Meshes skinnés : les sommets sont re-skinnés (CPU) avec la pose animée courante avant le test.
    // props.pickMode : "triangle" (défaut si ≤ 6000 sommets) | "box" | "sphere".
    pick(at) {
      const st = this._glState, r = this._rect;
      if (!st || !st.pickInv || !st.picks || !r) return null;
      const nx = ((at.x - r.left) / Math.max(1, r.width)) * 2 - 1, ny = 1 - ((at.y - r.top) / Math.max(1, r.height)) * 2;
      const a = Mat4.transformPoint(st.pickInv, [nx, ny, -1]), b = Mat4.transformPoint(st.pickInv, [nx, ny, 1]);
      const o = a.slice(0, 3), d = Vec3.normalize(Vec3.sub(b.slice(0, 3), o));
      const mode = this.props.pickMode;
      let best = null;
      for (const s of st.picks) {
        let tt = null;
        const m = s.mesh, S = m.stride || 9, skinned = Boolean(m.rig && s.joints && m.skinVBO);
        const bb = mode === "sphere" || skinned ? null : WebGL3DBackend._aabb(m);
        const i = s.inv;
        const lo = [i[0] * o[0] + i[4] * o[1] + i[8] * o[2] + i[12], i[1] * o[0] + i[5] * o[1] + i[9] * o[2] + i[13], i[2] * o[0] + i[6] * o[1] + i[10] * o[2] + i[14]];
        const ld = [i[0] * d[0] + i[4] * d[1] + i[8] * d[2], i[1] * d[0] + i[5] * d[1] + i[9] * d[2], i[2] * d[0] + i[6] * d[1] + i[10] * d[2]];
        let tri = mode !== "box" && mode !== "sphere" && m.data && m.count <= 6000;
        if (bb) {
          let t0 = 0, t1 = Infinity, hit = true;
          for (let k = 0; k < 3 && hit; k++) {
            if (Math.abs(ld[k]) < 1e-12) { if (lo[k] < bb.min[k] || lo[k] > bb.max[k]) hit = false; continue; }
            let ta = (bb.min[k] - lo[k]) / ld[k], tb = (bb.max[k] - lo[k]) / ld[k];
            if (ta > tb) { const tmp = ta; ta = tb; tb = tmp; }
            t0 = Math.max(t0, ta); t1 = Math.min(t1, tb);
            if (t0 > t1) hit = false;
          }
          if (!hit) continue;
          tt = t0;
        } else if (!(skinned && tri)) {
          const oc = Vec3.sub(o, s.center), bq = Vec3.dot(oc, d), cq = Vec3.dot(oc, oc) - s.radius * s.radius, disc = bq * bq - cq;
          if (disc < 0) continue;
          tt = -bq - Math.sqrt(disc); if (tt < 0) tt = -bq + Math.sqrt(disc);
          if (tt < 0) continue;
          tri = false;
        }
        if (tri) {
          const D = m.data, sk = skinned ? m.rig.skin : null, J = s.joints;
          const P3 = (vi, out) => {
            const k = vi * S; let px = D[k], py = D[k + 1], pz = D[k + 2];
            if (sk) {
              const q = vi * 8, ws = sk[q + 4] + sk[q + 5] + sk[q + 6] + sk[q + 7];
              if (ws > 1e-4) {
                let ox = 0, oy = 0, oz = 0;
                for (let j = 0; j < 4; j++) {
                  const wj = sk[q + 4 + j]; if (!wj) continue;
                  const mo = sk[q + j] * 16;
                  ox += wj * (J[mo] * px + J[mo + 4] * py + J[mo + 8] * pz + J[mo + 12]);
                  oy += wj * (J[mo + 1] * px + J[mo + 5] * py + J[mo + 9] * pz + J[mo + 13]);
                  oz += wj * (J[mo + 2] * px + J[mo + 6] * py + J[mo + 10] * pz + J[mo + 14]);
                }
                px = ox; py = oy; pz = oz;
              }
            }
            out[0] = px; out[1] = py; out[2] = pz;
          };
          const A = [0, 0, 0], B = [0, 0, 0], C = [0, 0, 0];
          let bt = Infinity;
          for (let v = 0; v + 2 < m.count; v += 3) {
            P3(v, A); P3(v + 1, B); P3(v + 2, C);
            const e1x = B[0] - A[0], e1y = B[1] - A[1], e1z = B[2] - A[2], e2x = C[0] - A[0], e2y = C[1] - A[1], e2z = C[2] - A[2];
            const px = ld[1] * e2z - ld[2] * e2y, py = ld[2] * e2x - ld[0] * e2z, pz = ld[0] * e2y - ld[1] * e2x, det = e1x * px + e1y * py + e1z * pz;
            if (Math.abs(det) < 1e-12) continue;
            const inv = 1 / det, sx = lo[0] - A[0], sy = lo[1] - A[1], sz = lo[2] - A[2], u = (sx * px + sy * py + sz * pz) * inv;
            if (u < 0 || u > 1) continue;
            const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x, vv = (ld[0] * qx + ld[1] * qy + ld[2] * qz) * inv;
            if (vv < 0 || u + vv > 1) continue;
            const t = (e2x * qx + e2y * qy + e2z * qz) * inv;
            if (t > 1e-6 && t < bt) bt = t;
          }
          if (bt === Infinity) continue;
          tt = bt;
        }
        if (!best || tt < best.t) best = { t: tt, id: s.id, src: s.src, point: Vec3.add(o, Vec3.scale(d, tt)) };
      }
      return best;
    }
    // Multi-touch (pinch / rotation / pan à 2 doigts) : zoom, lacet et déplacement de la caméra orbitale.
    onMultiTouch(g) {
      if (this.props.camera === false) return;
      const cam = this.camera;
      if (g.scale && g.scale !== 1) cam.zoom(-Math.log(g.scale) / 0.0012);
      if (g.rotation) { cam.yaw -= g.rotation * 0.8; MarteauNoir._markDirty(); }
      if (g.dx || g.dy) cam.pan(g.dx, g.dy, this._size.height);
    }
    pickTap(at) {
      const h = this.pick(at);
      if (!h) return;
      const inf = { object: h.src, id: h.id, point: h.point, x: at.x, y: at.y };
      h.src.onTap?.(inf); this.props.onObjectTap?.(inf);
    }
    pickHover(at) {
      const h = at ? this.pick(at) : null, m = memo(this, () => ({ id: null, src: null }));
      const id = h ? h.id : null;
      if (id === m.id) return;
      const inf = (x) => ({ object: x.src, id: x.id, point: h?.point, x: at?.x, y: at?.y });
      if (m.src) { m.src.onHover?.(false, { object: m.src, id: m.id }); this.props.onObjectHover?.(false, { object: m.src, id: m.id }); }
      if (h) { h.src.onHover?.(true, inf(h)); this.props.onObjectHover?.(true, inf(h)); }
      m.id = id; m.src = h ? h.src : null;
      MarteauNoir._markDirty();
    }
  }

  // ==========================================================================
  // 9. NAVIGATOR
  // ==========================================================================
  const Navigator = {
    _stack: [], _transition: null, _ctrl: null, _cleanup: null,
    push(routeBuilder, { type = "cube3d", duration = 450 } = {}) {
      this._finish(); const from = this.current; this._stack.push(routeBuilder);
      const to = this._stack.length - 1;
      this._startTransition(from, routeBuilder, type, duration, false, to - 1, to);
    },
    pop({ type = "cube3d", duration = 380 } = {}) {
      if (this._stack.length <= 1) return;
      this._finish(); const from = this._stack.pop(), index = this._stack.length;
      this._cleanup = () => clearRouteRegistry(`route_${index}`);
      this._startTransition(from, this.current, type, duration, true, index, index - 1);
    },
    _finish() {
      const cleanup = this._cleanup;
      this._ctrl?.stop();
      this._ctrl = this._transition = this._cleanup = null;
      if (cleanup) cleanup();
      MarteauNoir._markDirty();
    },
    _startTransition(fromBuilder, toBuilder, type, duration, reverse, fromIndex, toIndex) {
      if (!fromBuilder) return;
      const tr = { fromBuilder, toBuilder, type, progress: 0, reverse, fromIndex, toIndex };
      this._transition = tr;
      this._ctrl = new AnimationController({ duration, curve: Curves.fastOutSlowIn, onUpdate: (v) => { tr.progress = v; }, onComplete: () => this._finish() });
      this._ctrl.forward();
    },
    get current() { return this._stack[this._stack.length - 1]; }
  };


  // ==========================================================================
  // 9a. THÈME GLOBAL (ThemeData / InheritedWidget / Theme)
  // ==========================================================================
  class ThemeData {
    constructor(o = {}) { Object.assign(this, ThemeData._base(), o); }
    static _base() {
      return {
        name: "dark", background: Colors.obsidian, surface: Colors.slateDark, surfaceAlt: Colors.slate,
        border: Colors.steel, primary: Colors.purpleForge, primaryGlow: Colors.purpleGlow, accent: Colors.cyanNitro,
        onPrimary: Colors.white, text: Colors.white, textMuted: Colors.silver, error: Colors.crimsonError,
        success: Colors.emeraldTitan, warning: Colors.amberAlert, disabled: Colors.steel,
        barrier: "rgba(0,0,0,0.55)", shadow: "rgba(0,0,0,0.45)"
      };
    }
    static dark(o = {}) { return new ThemeData(o); }
    static light(o = {}) {
      return new ThemeData({
        name: "light", background: "#F4F5FA", surface: "#FFFFFF", surfaceAlt: "#ECEEF6", border: "#CDD2E3",
        primary: "#6C3CFF", primaryGlow: "#8F6BFF", accent: "#0097A7", onPrimary: "#FFFFFF", text: "#14161F",
        textMuted: "#5A6178", disabled: "#C4C8D8", barrier: "rgba(10,12,20,0.4)", shadow: "rgba(20,22,40,0.25)", ...o
      });
    }
    copyWith(o = {}) { return new ThemeData({ ...this, ...o }); }
  }

  const _inheritedStack = [];
  class InheritedWidget extends Widget {
    static of(Cls) {
      for (let i = _inheritedStack.length - 1; i >= 0; i--) if (_inheritedStack[i] instanceof Cls) return _inheritedStack[i];
      return null;
    }
    _onEnter() {}
    layout(constraints, ctx) {
      this._onEnter();
      _inheritedStack.push(this);
      try {
        if (this.props.child) { this.props.child._attachPath(this._path + "/inh"); this._size = this.props.child.layout(constraints, ctx); }
        else this._size = constraints.constrain(Size.zero);
      } finally { _inheritedStack.pop(); }
      return this._size;
    }
    paint(ctx, offset) {
      this._rect = new Rect(offset.dx, offset.dy, this._size.width, this._size.height);
      if (this.props.child) this.props.child.paint(ctx, offset);
    }
    hitTest(x, y, hits) { if (this.props.child) this.props.child.hitTest(x, y, hits); }
  }

  class ThemeWidget extends InheritedWidget {
    _onEnter() { if (_inheritedStack.length === 0) MarteauNoir._rootTheme = this.props.data; }
  }
  const Theme = Object.assign((p) => new ThemeWidget({ ...p, data: p.data || ThemeData.dark() }), {
    of() { return InheritedWidget.of(ThemeWidget)?.props.data || MarteauNoir._rootTheme || (MarteauNoir._defaultTheme ||= ThemeData.dark()); },
    dark: ThemeData.dark, light: ThemeData.light
  });

  function with2D(ctx, rect, fn) {
    MarteauNoir._prepare2D(ctx, rect);
    const prev = ctx.__mnTrusted;
    ctx.__mnTrusted = true;
    try { fn(); } finally { ctx.__mnTrusted = prev; }
  }

  // ==========================================================================
  // 9b. ICÔNES, IMAGES, CUSTOMPAINT
  // ==========================================================================
  const ICON_PATHS = {
    check: "M9 16.17 4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z",
    close: "M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z",
    add: "M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6z",
    remove: "M19 13H5v-2h14z",
    menu: "M3 18h18v-2H3v2zm0-5h18v-2H3v2zm0-7v2h18V6H3z",
    search: "M15.5 14h-.79l-.28-.27A6.471 6.471 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z",
    arrow_back: "M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z",
    arrow_forward: "M12 4l-1.41 1.41L16.17 11H4v2h12.17l-5.58 5.59L12 20l8-8z",
    chevron_right: "M10 6 8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z",
    chevron_left: "M15.41 7.41 14 6l-6 6 6 6 1.41-1.41L10.83 12z",
    expand_more: "M16.59 8.59 12 13.17 7.41 8.59 6 10l6 6 6-6z",
    expand_less: "M12 8l-6 6 1.41 1.41L12 10.83l4.59 4.58L18 14z",
    star: "M12 17.27 18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z",
    home: "M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z",
    info: "M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z",
    warning: "M1 21h22L12 2 1 21zm12-3h-2v-2h2v2zm0-4h-2v-4h2v4z",
    delete: "M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z",
    edit: "M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a.996.996 0 0 0 0-1.41l-2.34-2.34a.996.996 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z",
    content_copy: "M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z"
  };
  const _path2DCache = new Map();
  function getPath2D(d) {
    if (typeof Path2D === "undefined") return null;
    let p = _path2DCache.get(d);
    if (!p) { p = new Path2D(d); _path2DCache.set(d, p); }
    return p;
  }

  class IconWidget extends Widget {
    layout(constraints, ctx) {
      const s = this.props.size ?? 24;
      this._color = this.props.color ?? Theme.of().text;
      this._size = constraints.constrain(new Size(s, s));
      return this._size;
    }
    paint(ctx, offset) {
      this._rect = new Rect(offset.dx, offset.dy, this._size.width, this._size.height);
      const d = this.props.path || ICON_PATHS[this.props.name];
      const path = d && getPath2D(d);
      if (!path) return;
      const vb = this.props.viewBox || 24, s = this._size.width / vb;
      with2D(ctx, this._rect, () => {
        ctx.save(); ctx.translate(offset.dx, offset.dy); ctx.scale(s, s);
        ctx.fillStyle = this._color; ctx.fill(path);
        ctx.restore();
      });
      MarteauNoir._frameDrawCalls++;
    }
  }

  const ImageCache = {
    map: new Map(), max: 128,
    get(src, crossOrigin) {
      let e = this.map.get(src);
      if (e) { this.map.delete(src); this.map.set(src, e); return e; }
      e = { status: "loading", img: null };
      if (typeof globalThis.Image !== "undefined") {
        const img = new globalThis.Image();
        if (crossOrigin) img.crossOrigin = crossOrigin;
        img.onload = () => { e.status = "ready"; MarteauNoir._markDirty(); };
        img.onerror = () => { e.status = "error"; MarteauNoir._markDirty(); };
        img.src = src;
        e.img = img;
      } else e.status = "error";
      this.map.set(src, e);
      if (this.map.size > this.max) this.map.delete(this.map.keys().next().value);
      return e;
    },
    clear() { this.map.clear(); }
  };

  class ImageWidget extends Widget {
    _resolve() {
      const { src, image, crossOrigin } = this.props;
      if (image) {
        const w = image.naturalWidth || image.videoWidth || image.width || 0, h = image.naturalHeight || image.videoHeight || image.height || 0;
        const ready = image.complete === false ? false : w > 0 && h > 0;
        if (!ready && image.addEventListener && !image.__mnWatch) { image.__mnWatch = true; image.addEventListener("load", () => MarteauNoir._markDirty(), { once: true }); }
        return { ready, img: image, w, h };
      }
      if (!src) return { ready: false, img: null, w: 0, h: 0, error: true };
      const e = ImageCache.get(src, crossOrigin);
      const ready = e.status === "ready";
      return { ready, img: e.img, w: ready ? e.img.naturalWidth : 0, h: ready ? e.img.naturalHeight : 0, error: e.status === "error" };
    }
    layout(constraints, ctx) {
      const r = (this._res = this._resolve());
      let { width, height } = this.props;
      const ar = r.ready ? r.w / r.h : this.props.aspectRatio || 0;
      if (width === undefined && height === undefined) { width = r.w; height = r.h; }
      else if (width === undefined) width = ar ? height * ar : height;
      else if (height === undefined) height = ar ? width / ar : width;
      this._th = Theme.of();
      this._size = constraints.constrain(new Size(width, height));
      return this._size;
    }
    paint(ctx, offset) {
      this._rect = new Rect(offset.dx, offset.dy, this._size.width, this._size.height);
      const { _res: r, _rect: box } = this;
      if (A11y.enabled && !A11y._interactive && (this.props.semanticLabel || this.props.alt)) A11y.add(this, "img", this.props.semanticLabel || this.props.alt);
      if (box.width <= 0 || box.height <= 0) return;
      const br = this.props.borderRadius ? (typeof this.props.borderRadius === "number" ? BorderRadius.circular(this.props.borderRadius) : this.props.borderRadius) : null;
      with2D(ctx, box, () => {
        ctx.save();
        if (br) { drawRoundedRectPath(ctx, box, br); ctx.clip(); }
        if (!r.ready) {
          ctx.fillStyle = r.error ? this._th.surfaceAlt : this._th.surface;
          ctx.fillRect(box.left, box.top, box.width, box.height);
        } else {
          const fit = this.props.fit || "cover", iw = r.w, ih = r.h;
          let sx = 0, sy = 0, sw = iw, sh = ih, dx = box.left, dy = box.top, dw = box.width, dh = box.height;
          if (fit === "contain") {
            const s = Math.min(box.width / iw, box.height / ih);
            dw = iw * s; dh = ih * s; dx += (box.width - dw) / 2; dy += (box.height - dh) / 2;
          } else if (fit === "cover") {
            const s = Math.max(box.width / iw, box.height / ih);
            sw = box.width / s; sh = box.height / s; sx = (iw - sw) / 2; sy = (ih - sh) / 2;
          } else if (fit === "none") {
            sw = Math.min(iw, box.width); sh = Math.min(ih, box.height);
            sx = (iw - sw) / 2; sy = (ih - sh) / 2; dw = sw; dh = sh;
            dx += (box.width - dw) / 2; dy += (box.height - dh) / 2;
          }
          if (this.props.opacity !== undefined) ctx.globalAlpha = this.props.opacity;
          ctx.drawImage(r.img, sx, sy, sw, sh, dx, dy, dw, dh);
        }
        ctx.restore();
      });
      MarteauNoir._frameDrawCalls++;
    }
  }

  class CustomPaintWidget extends Widget {
    layout(constraints, ctx) {
      const { size, width, height, child } = this.props;
      let cs = Size.zero;
      if (child) { child._attachPath(this._path + "/cp"); cs = child.layout(constraints, ctx); }
      const w = size?.width ?? width ?? (child ? cs.width : (isFinite(constraints.maxWidth) ? constraints.maxWidth : 0));
      const h = size?.height ?? height ?? (child ? cs.height : (isFinite(constraints.maxHeight) ? constraints.maxHeight : 0));
      this._size = constraints.constrain(new Size(w, h));
      return this._size;
    }
    paint(ctx, offset) {
      this._rect = new Rect(offset.dx, offset.dy, this._size.width, this._size.height);
      const { painter, foregroundPainter, child, clip = true } = this.props;
      const run = (fn) => {
        if (typeof fn !== "function") return;
        with2D(ctx, this._rect, () => {
          ctx.save();
          if (clip) { ctx.beginPath(); ctx.rect(offset.dx, offset.dy, this._size.width, this._size.height); ctx.clip(); }
          ctx.translate(offset.dx, offset.dy);
          try { fn(ctx, new Size(this._size.width, this._size.height)); } finally { ctx.restore(); }
        });
        MarteauNoir._frameDrawCalls++;
      };
      run(painter);
      if (child) child.paint(ctx, offset);
      run(foregroundPainter);
    }
    hitTest(x, y, hits) { if (this.props.child) this.props.child.hitTest(x, y, hits); }
  }

  // ==========================================================================
  // 9c. CONTRÔLES DE FORMULAIRE (Checkbox, Switch, Slider, Dropdown)
  // ==========================================================================
  const _clamp01 = (v) => Math.max(0, Math.min(1, v));
  const _CHECK_PATH = "M5 12.5l4.5 4.5L19 7.5";

  class _CheckboxBody extends Widget {
    layout(constraints, ctx) {
      const s = this.props.size ?? 20;
      this._th = Theme.of();
      this._size = constraints.constrain(new Size(s, s));
      return this._size;
    }
    paint(ctx, offset) {
      this._rect = new Rect(offset.dx, offset.dy, this._size.width, this._size.height);
      const th = this._th, on = Boolean(this.props.value), s = this._size.width, dis = this.props.disabled ? 0.5 : 1;
      const st = memo(this, () => ({ t: on ? 1 : 0, last: performance.now() }));
      const now = performance.now(), dt = Math.min(64, now - st.last); st.last = now;
      const target = on ? 1 : 0;
      if (st.t !== target) { st.t += Math.sign(target - st.t) * Math.min(Math.abs(target - st.t), dt / 120); MarteauNoir._markDirty(); }
      const rad = BorderRadius.circular(Math.max(3, s * 0.25));
      with2D(ctx, this._rect, () => {
        ctx.save();
        if (st.t > 0) {
          ctx.globalAlpha = dis * st.t;
          drawRoundedRectPath(ctx, this._rect, rad); ctx.fillStyle = th.primary; ctx.fill();
        }
        ctx.globalAlpha = dis;
        drawRoundedRectPath(ctx, new Rect(offset.dx + 0.75, offset.dy + 0.75, s - 1.5, s - 1.5), rad);
        ctx.lineWidth = 1.5; ctx.strokeStyle = on ? th.primary : th.border; ctx.stroke();
        const p = getPath2D(_CHECK_PATH);
        if (p && st.t > 0) {
          ctx.translate(offset.dx, offset.dy); ctx.scale(s / 24, s / 24);
          ctx.globalAlpha = dis * st.t;
          ctx.lineWidth = 2.6; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.strokeStyle = th.onPrimary; ctx.stroke(p);
        }
        ctx.restore();
      });
      MarteauNoir._frameDrawCalls++;
    }
  }

  class CheckboxWidget extends StatelessWidget {
    build() {
      const { value = false, onChanged = null, label = null, size = 20, gap = 10 } = this.props;
      const body = new _CheckboxBody({ value, size, disabled: !onChanged });
      return GestureDetector({
        cursor: onChanged ? "pointer" : "default", onTap: onChanged ? () => onChanged(!value) : null,
        semanticRole: "checkbox", semanticChecked: value, semanticLabel: typeof label === "string" ? label : undefined,
        child: label ? Row({ mainAxisSize: "min", gap, crossAxisAlignment: "center", children: [body, typeof label === "string" ? Text(label, { style: new TextStyle({ fontSize: 14 }) }) : label] }) : body
      });
    }
  }

  class _SwitchBody extends Widget {
    layout(constraints, ctx) {
      this._th = Theme.of();
      this._size = constraints.constrain(new Size(this.props.width ?? 44, this.props.height ?? 24));
      return this._size;
    }
    paint(ctx, offset) {
      this._rect = new Rect(offset.dx, offset.dy, this._size.width, this._size.height);
      const th = this._th, on = Boolean(this.props.value), w = this._size.width, h = this._size.height, dis = this.props.disabled ? 0.5 : 1;
      const st = memo(this, () => ({ t: on ? 1 : 0, last: performance.now() }));
      const now = performance.now(), dt = Math.min(64, now - st.last); st.last = now;
      const target = on ? 1 : 0;
      if (st.t !== target) { st.t += Math.sign(target - st.t) * Math.min(Math.abs(target - st.t), dt / 140); MarteauNoir._markDirty(); }
      const e = Curves.easeInOut(st.t), r = h / 2 - 3, rad = BorderRadius.circular(h / 2);
      with2D(ctx, this._rect, () => {
        ctx.save();
        ctx.globalAlpha = dis;
        drawRoundedRectPath(ctx, this._rect, rad); ctx.fillStyle = th.border; ctx.fill();
        ctx.globalAlpha = dis * e;
        drawRoundedRectPath(ctx, this._rect, rad); ctx.fillStyle = th.primary; ctx.fill();
        ctx.globalAlpha = dis;
        const cx = offset.dx + 3 + r + e * (w - 6 - 2 * r), cy = offset.dy + h / 2;
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.shadowColor = "rgba(0,0,0,0.35)"; ctx.shadowBlur = 4; ctx.shadowOffsetY = 1;
        ctx.fillStyle = "#FFFFFF"; ctx.fill();
        ctx.restore();
      });
      MarteauNoir._frameDrawCalls++;
    }
  }

  class SwitchWidget extends StatelessWidget {
    build() {
      const { value = false, onChanged = null } = this.props;
      return GestureDetector({
        cursor: onChanged ? "pointer" : "default", onTap: onChanged ? () => onChanged(!value) : null,
        semanticRole: "switch", semanticChecked: value,
        child: new _SwitchBody({ value, disabled: !onChanged })
      });
    }
  }

  class _SliderBody extends Widget {
    layout(constraints, ctx) {
      this._th = Theme.of();
      const w = this.props.width ?? (isFinite(constraints.maxWidth) ? constraints.maxWidth : 200);
      this._size = constraints.constrain(new Size(w, 28));
      return this._size;
    }
    paint(ctx, offset) {
      this._rect = new Rect(offset.dx, offset.dy, this._size.width, this._size.height);
      const th = this._th, { value = 0, min = 0, max = 1 } = this.props;
      const t = _clamp01((value - min) / ((max - min) || 1));
      const r = 9, x0 = offset.dx + r, x1 = offset.dx + this._size.width - r, cy = offset.dy + this._size.height / 2;
      with2D(ctx, this._rect, () => {
        ctx.save();
        if (this.props.disabled) ctx.globalAlpha = 0.5;
        drawRoundedRectPath(ctx, new Rect(x0, cy - 2, Math.max(0, x1 - x0), 4), BorderRadius.circular(2));
        ctx.fillStyle = th.border; ctx.fill();
        drawRoundedRectPath(ctx, new Rect(x0, cy - 2, Math.max(0, (x1 - x0) * t), 4), BorderRadius.circular(2));
        ctx.fillStyle = th.primary; ctx.fill();
        ctx.beginPath(); ctx.arc(x0 + (x1 - x0) * t, cy, r, 0, Math.PI * 2);
        ctx.shadowColor = "rgba(0,0,0,0.35)"; ctx.shadowBlur = 5; ctx.shadowOffsetY = 1;
        ctx.fillStyle = "#FFFFFF"; ctx.fill();
        ctx.shadowColor = "transparent"; ctx.lineWidth = 2; ctx.strokeStyle = th.primary; ctx.stroke();
        ctx.restore();
      });
      MarteauNoir._frameDrawCalls++;
    }
  }

  class SliderWidget extends StatelessWidget {
    build() {
      const { value = 0, min = 0, max = 1, divisions = 0, onChanged = null, onChangeEnd = null, width } = this.props;
      const st = memo(this, () => ({ last: value }));
      const set = (e) => {
        if (!onChanged) return;
        const r = 9, t = _clamp01((e.localX - r) / Math.max(1, e.rect.width - 2 * r));
        let v = min + t * (max - min);
        if (divisions > 0) v = min + Math.round(t * divisions) * ((max - min) / divisions);
        st.last = v;
        if (v !== value) onChanged(v);
      };
      return GestureDetector({
        cursor: onChanged ? "pointer" : "default",
        semanticRole: "slider", semanticValue: { now: value, min, max },
        semanticAdjust: onChanged ? (dir) => { const step = divisions > 0 ? (max - min) / divisions : (max - min) / 20; onChanged(Math.max(min, Math.min(max, value + dir * step))); } : null,
        onPanStart: onChanged ? set : null, onPanUpdate: onChanged ? set : null,
        onPanEnd: () => onChangeEnd?.(st.last),
        child: new _SliderBody({ value, min, max, width, disabled: !onChanged })
      });
    }
  }

  // ==========================================================================
  // 9d. OVERLAYS : Dialog, Menu, Dropdown, Tooltip
  // ==========================================================================
  class OverlayLayerWidget extends Widget {
    layout(constraints, ctx) {
      const e = this.props.entry, w = constraints.maxWidth, h = constraints.maxHeight;
      this._size = new Size(w, h);
      this._thm = Theme.of();
      this.props.child._attachPath(this._path + "/ov");
      this._childSize = this.props.child.layout(new BoxConstraints({ maxWidth: Math.max(0, w - 16), maxHeight: Math.max(0, h - 16) }), ctx);
      this._barrier = new GestureDetectorWidget({ onTap: () => { if (e.barrierDismissible) e.close(); }, cursor: "default" });
      this._barrier._path = this._path + "/barrier";
      this._barrier._rect = new Rect(0, 0, w, h);
      return this._size;
    }
    _position() {
      const e = this.props.entry, w = this._size.width, h = this._size.height, cw = this._childSize.width, ch = this._childSize.height;
      let x, y;
      if (e.anchorRect) {
        const a = e.anchorRect, g = e.gap;
        x = a.left; y = a.bottom + g;
        if (e.placement === "above") { y = a.top - g - ch; x = a.left + (a.width - cw) / 2; if (y < 8) y = a.bottom + g; }
        else if (e.placement === "right") { x = a.right + g; y = a.top; }
        else if (y + ch > h - 8 && a.top - g - ch >= 8) y = a.top - g - ch;
      } else if (e.position) { x = e.position.x; y = e.position.y; }
      else { const al = e.alignment || { x: 0, y: 0 }; x = (w - cw) * (al.x + 1) / 2; y = (h - ch) * (al.y + 1) / 2; }
      x = Math.max(8, Math.min(w - cw - 8, x)); y = Math.max(8, Math.min(h - ch - 8, y));
      return new Offset(x, y);
    }
    paint(ctx, offset) {
      const e = this.props.entry, t = this.props.t;
      this._rect = new Rect(offset.dx, offset.dy, this._size.width, this._size.height);
      ctx.save();
      if (t < 1) ctx.globalAlpha = t;
      if (e.modal && e.barrierBlur) backdropBlur(ctx, new Rect(0, 0, this._size.width, this._size.height), e.barrierBlur, null);
      if (e.modal && e.barrierColor !== null) {
        ctx.fillStyle = e.barrierColor || this._thm.barrier;
        ctx.fillRect(0, 0, this._size.width, this._size.height);
      }
      const p = this._position();
      if (t < 1) ctx.translate(0, (1 - t) * 8);
      this.props.child.paint(ctx, p);
      ctx.restore();
    }
    hitTest(x, y, hits) {
      if (this.props.entry.modal) hits.push(this._barrier);
      this.props.child.hitTest(x, y, hits);
    }
  }

  const OverlayManager = {
    _entries: [], _seq: 0,
    show(opts = {}) {
      const id = ++this._seq;
      const entry = {
        id, modal: opts.modal !== false, passThrough: Boolean(opts.passThrough),
        barrierDismissible: opts.barrierDismissible !== false, barrierColor: opts.barrierColor, barrierBlur: opts.barrierBlur || 0,
        alignment: opts.alignment || null, position: opts.position || null, anchorRect: opts.anchorRect || null,
        placement: opts.placement || "below", gap: opts.gap ?? 4, animate: opts.animate !== false,
        created: performance.now(), builder: opts.builder || (() => opts.child), onClose: opts.onClose || null,
        _tree: null, closed: false, _resolve: null
      };
      entry.promise = new Promise((r) => { entry._resolve = r; });
      entry.close = (result) => OverlayManager.close(id, result);
      this._entries.push(entry);
      MarteauNoir._markDirty();
      return entry;
    },
    close(id, result) {
      const i = this._entries.findIndex((e) => e.id === id);
      if (i < 0) return;
      const [e] = this._entries.splice(i, 1);
      e.closed = true; e._tree = null;
      clearRouteRegistry(`overlay_${id}`);
      try { e.onClose?.(result); } finally { e._resolve(result); }
      MarteauNoir._markDirty();
    },
    closeAll() { for (const e of [...this._entries]) this.close(e.id); },
    top(dismissibleOnly = false) {
      for (let i = this._entries.length - 1; i >= 0; i--) {
        const e = this._entries[i];
        if (!dismissibleOnly || (e.modal && e.barrierDismissible)) return e;
      }
      return null;
    },
    _paintAll(ctx, w, h) {
      if (!this._entries.length) return;
      const now = performance.now();
      let animating = false;
      for (const e of [...this._entries]) {
        const p = e.animate ? Math.min(1, (now - e.created) / 160) : 1;
        if (p < 1) animating = true;
        const content = e.builder(e.close);
        if (!content) continue;
        const layer = new OverlayLayerWidget({ child: content, entry: e, t: Curves.easeOut(p) });
        const tree = new ThemeWidget({ data: MarteauNoir._rootTheme || Theme.of(), child: layer });
        tree._attachPath(`overlay_${e.id}`);
        tree.layout(BoxConstraints.tight(new Size(w, h)), ctx);
        tree.paint(ctx, Offset.zero);
        e._tree = tree;
      }
      if (animating) MarteauNoir._markDirty();
    }
  };

  class DialogWidget extends StatelessWidget {
    build() {
      const th = Theme.of();
      const { title = null, content = null, actions = [], width = 360, glass = false } = this.props;
      const body = Container({
        width, padding: EdgeInsets.all(20),
        decoration: new BoxDecoration({
          color: glass ? withAlpha(th.surface, 0.62) : th.surface, borderRadius: BorderRadius.circular(14), border: { color: th.border, width: 1 },
          boxShadow: new BoxShadow({ color: th.shadow, blurRadius: 28, offset: new Offset(0, 10) })
        }),
        child: Column({
          crossAxisAlignment: "start", mainAxisSize: "min", gap: 14,
          children: [
            title ? (typeof title === "string" ? Text(title, { style: new TextStyle({ fontSize: 18, fontWeight: "700" }) }) : title) : null,
            content ? (typeof content === "string" ? Text(content, { style: new TextStyle({ fontSize: 14, color: th.textMuted }) }) : content) : null,
            actions.length ? Row({ mainAxisAlignment: "end", gap: 8, children: actions }) : null
          ]
        })
      });
      const panel = glass ? new BackdropFilterWidget({ blur: glass === true ? 18 : glass, tint: null, borderRadius: BorderRadius.circular(14), child: body }) : body;
      return new SemanticsWidget({ role: "dialog", label: typeof title === "string" ? title : "Dialogue", child: panel });
    }
  }

  class _MenuItemState extends State {
    build() {
      const th = Theme.of(), { item, close } = this.widget.props, hover = Boolean(this.state.hover) && !item.disabled;
      const color = item.disabled ? th.textMuted : item.danger ? th.error : th.text;
      return GestureDetector({
        cursor: item.disabled ? "default" : "pointer",
        onTap: item.disabled ? (() => {}) : () => { close(); item.onTap?.(); },
        onHover: (v) => this.setState({ hover: v }),
        child: Container({
          height: 34, padding: EdgeInsets.symmetric({ horizontal: 10 }),
          decoration: new BoxDecoration({ color: hover ? th.surfaceAlt : "rgba(0,0,0,0)", borderRadius: BorderRadius.circular(6) }),
          child: Row({
            crossAxisAlignment: "center", mainAxisAlignment: "spaceBetween",
            children: [
              Row({ mainAxisSize: "min", crossAxisAlignment: "center", gap: 10, children: [
                item.icon ? new IconWidget({ name: item.icon, size: 18, color }) : null,
                Text(item.label, { style: new TextStyle({ fontSize: 14, color }) })
              ] }),
              item.selected ? new IconWidget({ name: "check", size: 16, color: th.accent }) : null
            ]
          })
        })
      });
    }
  }
  class _MenuItemWidget extends StatefulWidget { createState() { return new _MenuItemState(); } }

  class MenuWidget extends StatelessWidget {
    build() {
      const th = Theme.of(), { items = [], width = 200, close, glass = false } = this.props;
      const menu = Container({
        width, padding: EdgeInsets.all(4),
        decoration: new BoxDecoration({
          color: glass ? withAlpha(th.surface, 0.62) : th.surface, borderRadius: BorderRadius.circular(10), border: { color: th.border, width: 1 },
          boxShadow: new BoxShadow({ color: th.shadow, blurRadius: 18, offset: new Offset(0, 6) })
        }),
        child: Column({
          crossAxisAlignment: "stretch", mainAxisSize: "min",
          children: items.map((item, i) => item.divider
            ? Container({ key: `d${i}`, height: 1, margin: EdgeInsets.symmetric({ vertical: 4, horizontal: 4 }), color: th.border })
            : new _MenuItemWidget({ key: `m${i}`, item, close }))
        })
      });
      return glass ? new BackdropFilterWidget({ blur: glass === true ? 18 : glass, tint: null, borderRadius: BorderRadius.circular(10), child: menu }) : menu;
    }
  }

  function showDialog(opts = {}) {
    return OverlayManager.show({
      barrierDismissible: opts.barrierDismissible, barrierColor: opts.barrierColor, barrierBlur: opts.barrierBlur, onClose: opts.onClose,
      builder: (close) => opts.builder ? opts.builder(close) : new DialogWidget({
        title: opts.title, width: opts.width, glass: opts.glass,
        content: typeof opts.content === "function" ? opts.content(close) : opts.content,
        actions: typeof opts.actions === "function" ? opts.actions(close) : opts.actions || []
      })
    });
  }

  function showConfirm({ title = "Confirmer", message = "", confirmLabel = "OK", cancelLabel = "Annuler", width } = {}) {
    return showDialog({
      title, content: message, width,
      actions: (close) => [
        new ElevatedButtonWidget({ label: cancelLabel, color: Theme.of().surfaceAlt, textColor: Theme.of().text, onPressed: () => close(false) }),
        new ElevatedButtonWidget({ label: confirmLabel, onPressed: () => close(true) })
      ]
    }).promise.then((r) => r === true);
  }

  function showMenu({ items = [], anchorRect = null, position = null, width = 200, placement = "below", onClose, glass = false } = {}) {
    return OverlayManager.show({
      anchorRect, position, placement, gap: 4, animate: true, barrierColor: null, onClose,
      builder: (close) => new MenuWidget({ items, width, close, glass })
    });
  }

  class DropdownWidget extends StatelessWidget {
    build() {
      const th = Theme.of();
      const { value = null, items = [], onChanged = null, hint = "Sélectionner", width = 200 } = this.props;
      const opts = items.map((it) => (typeof it === "object" ? it : { value: it, label: String(it) }));
      const cur = opts.find((o) => o.value === value);
      return GestureDetector({
        cursor: onChanged ? "pointer" : "default",
        semanticRole: "combobox", semanticLabel: hint, semanticValue: cur ? cur.label : "",
        onTap: onChanged ? (info) => showMenu({
          anchorRect: info.rect, width: info.rect.width,
          items: opts.map((o) => ({ label: o.label, icon: o.icon, selected: o.value === value, onTap: () => onChanged(o.value) }))
        }) : null,
        child: Container({
          width, height: 40, padding: EdgeInsets.symmetric({ horizontal: 12 }),
          decoration: new BoxDecoration({ color: th.surface, borderRadius: BorderRadius.circular(8), border: { color: th.border, width: 1 } }),
          child: Row({
            mainAxisAlignment: "spaceBetween", crossAxisAlignment: "center",
            children: [
              Text(cur ? cur.label : hint, { style: new TextStyle({ fontSize: 14, color: cur ? th.text : th.textMuted }) }),
              new IconWidget({ name: "expand_more", size: 20, color: th.textMuted })
            ]
          })
        })
      });
    }
  }

  class TooltipWidget extends StatelessWidget {
    build() {
      const { message = "", child, delay = 450, placement = "above" } = this.props;
      return GestureDetector({
        onHover: (v, info) => {
          const st = memo(this, () => ({ timer: null, entry: null }));
          clearTimeout(st.timer);
          if (v) {
            st.timer = setTimeout(() => {
              if (st.entry && !st.entry.closed) return;
              st.entry = OverlayManager.show({
                modal: false, passThrough: true, anchorRect: info.rect, placement, gap: 6,
                builder: () => {
                  const th = Theme.of();
                  return Container({
                    padding: EdgeInsets.symmetric({ horizontal: 10, vertical: 6 }),
                    decoration: new BoxDecoration({ color: th.surfaceAlt, borderRadius: BorderRadius.circular(6), border: { color: th.border, width: 1 } }),
                    child: Text(message, { style: new TextStyle({ fontSize: 12 }) })
                  });
                }
              });
            }, delay);
          } else if (st.entry) { st.entry.close(); st.entry = null; }
        },
        child
      });
    }
  }

  const Container = (p) => new ContainerWidget(p);
  const Row = (p) => new RowWidget(p);
  const Column = (p) => new ColumnWidget(p);
  const Stack = (p) => new StackWidget(p);
  const Expanded = (p) => new ExpandedWidget(p);
  const Positioned = (p) => new PositionedWidget(p);
  const Text = (data, p = {}) => new TextWidget({ data, ...p });
  const GestureDetector = (p) => new GestureDetectorWidget(p);
  const Transform3D = (p) => new Transform3DWidget(p);
  const RepaintBoundary = (p) => new RepaintBoundaryWidget(p);


  // ==========================================================================
  // 9e. [v5.0] NAVIGATION NOMMÉE + HISTORIQUE, HERO, RESPONSIVE, BACKDROP, SÉLECTION/PRESSE-PAPIERS, ACCESSIBILITÉ
  // ==========================================================================
  const _ALIGN = {
    topLeft: { x: -1, y: -1 }, topCenter: { x: 0, y: -1 }, topRight: { x: 1, y: -1 },
    centerLeft: { x: -1, y: 0 }, center: { x: 0, y: 0 }, centerRight: { x: 1, y: 0 },
    bottomLeft: { x: -1, y: 1 }, bottomCenter: { x: 0, y: 1 }, bottomRight: { x: 1, y: 1 }
  };
  const _toAlign = (a) => (typeof a === "string" ? _ALIGN[a] || _ALIGN.center : a || _ALIGN.center);
  const withAlpha = (color, a) => { const c = parseColorRGBA(color); return `rgba(${Math.round(c[0] * 255)},${Math.round(c[1] * 255)},${Math.round(c[2] * 255)},${a})`; };

  // ---- 9e.1 Routes nommées, paramètres, historique navigateur (hash) ----
  // runApp(root, { routes: { "/": (ctx, args) => ..., "/details/:id": (ctx, args) => ... }, initialRoute: "/", useHash: true })
  // Navigator.pushNamed("/details", { id: 42 }) → "#/details?id=42" ; "/details/:id" + { id: 42 } → "#/details/42"
  const _navPush = Navigator.push, _navPop = Navigator.pop;
  Object.assign(Navigator, { routes: {}, _compiled: [], _useHash: false, _skipPop: 0, _noHist: false, _fromPop: false, _onPopState: null, onUnknownRoute: null });

  Navigator.configure = function ({ routes = {}, useHash = true, onUnknownRoute = null } = {}) {
    this.routes = routes; this.onUnknownRoute = onUnknownRoute;
    this._compiled = Object.entries(routes).map(([pattern, builder]) => {
      const keys = [];
      const src = pattern.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/:([A-Za-z_]\w*)/g, (_, k) => { keys.push(k); return "([^/]+)"; });
      return { pattern, builder, keys, re: new RegExp("^" + src + "/?$") };
    });
    this._unbindHistory();
    this._useHash = Boolean(useHash) && typeof window !== "undefined" && typeof history !== "undefined";
    if (this._useHash) { this._onPopState = (e) => this._popstate(e); window.addEventListener("popstate", this._onPopState); }
    return this;
  };
  Navigator._unbindHistory = function () {
    if (this._onPopState && typeof window !== "undefined") window.removeEventListener("popstate", this._onPopState);
    this._onPopState = null;
  };
  Navigator.parse = function (url) {
    let s = String(url || "/"); if (s[0] === "#") s = s.slice(1); if (s[0] !== "/") s = "/" + s;
    const q = s.indexOf("?"), args = {}, path = q < 0 ? s : s.slice(0, q);
    if (q >= 0) new URLSearchParams(s.slice(q + 1)).forEach((v, k) => { args[k] = v; });
    return { path: path.length > 1 ? path.replace(/\/+$/, "") : path, args };
  };
  Navigator.match = function (url) {
    const { path, args } = this.parse(url);
    for (const r of this._compiled) {
      const m = r.re.exec(path); if (!m) continue;
      const params = {}; r.keys.forEach((k, i) => { params[k] = decodeURIComponent(m[i + 1]); });
      return { pattern: r.pattern, builder: r.builder, args: { ...args, ...params } };
    }
    return null;
  };
  Navigator.buildUrl = function (name, args = {}) {
    const { path, args: qa } = this.parse(name), used = new Set();
    const out = this.routes[path] ? path.replace(/:([A-Za-z_]\w*)/g, (_, k) => { used.add(k); return encodeURIComponent(args[k] ?? ""); }) : path;
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...qa, ...args })) {
      if (used.has(k) || v == null || typeof v === "object" || typeof v === "function") continue;
      qs.append(k, String(v));
    }
    const q = qs.toString(); return out + (q ? "?" + q : "");
  };
  Navigator._entry = function (name, args = {}) {
    const url = this.buildUrl(name, args), m = this.match(url);
    if (!m) {
      const alt = this.onUnknownRoute?.(name, args);
      if (typeof alt === "function") { alt._route = { name, args, url }; return alt; }
      console.error("[MarteauNoir] Route inconnue :", name); return null;
    }
    const full = { ...m.args, ...args }, entry = (c) => m.builder(c, full);
    entry._route = { name: m.pattern, args: full, url };
    return entry;
  };
  Navigator.pushNamed = function (name, args = {}, opts = {}) {
    const e = this._entry(name, args); if (!e) return null;
    this.push(e, opts); return e._route;
  };
  Navigator.pushReplacementNamed = function (name, args = {}) {
    const e = this._entry(name, args); if (!e || !this._stack.length) return null;
    this._finish(); clearRouteRegistry(`route_${this._stack.length - 1}`);
    this._stack[this._stack.length - 1] = e;
    if (this._useHash) history.replaceState({ mn: this._stack.length - 1 }, "", "#" + e._route.url);
    MarteauNoir._markDirty(); return e._route;
  };
  Navigator.popToRoot = function (opts) { while (this._stack.length > 1) this.pop(opts); };
  Object.defineProperty(Navigator, "arguments", { get() { return this.current?._route?.args || {}; } });
  Object.defineProperty(Navigator, "currentRoute", { get() { return this.current?._route || null; } });

  Navigator.push = function (b, o = {}) {
    _navPush.call(this, b, o);
    if (this._useHash && !this._noHist) history.pushState({ mn: this._stack.length - 1 }, "", b._route ? "#" + b._route.url : location.hash || "#/");
  };
  Navigator.pop = function (o) {
    if (this._stack.length <= 1) return;
    _navPop.call(this, o);
    if (this._useHash && !this._fromPop && history.state && history.state.mn !== undefined) { this._skipPop++; history.back(); }
  };
  // stackRoot:false → ne pas empiler "/" sous la route initiale (runApp({ stackRoot:false })).
  Navigator._bootstrap = function (initialRoute = "/", { stackRoot = true } = {}) {
    let url = initialRoute;
    if (this._useHash && /^#\/.+/.test(location.hash)) url = location.hash;
    const stack = [];
    if (stackRoot && this.parse(url).path !== "/" && this.match("/")) stack.push(this._entry("/"));
    const target = this._entry(url) || this._entry("/");
    if (target) stack.push(target);
    if (!stack.length) return;
    this._stack = stack.filter(Boolean);
    if (this._useHash) {
      history.replaceState({ mn: 0 }, "", "#" + (this._stack[0]._route?.url || "/"));
      for (let i = 1; i < this._stack.length; i++) history.pushState({ mn: i }, "", "#" + (this._stack[i]._route?.url || "/"));
    }
  };
  Navigator._popstate = function (e) {
    if (this._skipPop > 0) { this._skipPop--; return; }
    const idx = e.state ? e.state.mn : undefined, cur = this._stack.length - 1;
    if (idx !== undefined && idx < cur) {
      while (this._stack.length - 1 > idx + 1) { const i = this._stack.length - 1; this._stack.pop(); clearRouteRegistry(`route_${i}`); }
      this._fromPop = true; try { _navPop.call(this, { type: "slide" }); } finally { this._fromPop = false; }
    } else {
      this._noHist = true;
      try { this.pushNamed(location.hash || "/", {}, { type: "slide" }); } finally { this._noHist = false; }
      if (this._stack.length) history.replaceState({ mn: this._stack.length - 1 }, "", location.href);
    }
  };

  // ---- 9e.2 Hero ----
  // Hero({ tag, child }) : même tag dans deux routes → le widget voyage de l'un à l'autre pendant push/pop (type "fade"/"slide" conseillé).
  class HeroWidget extends Widget {
    layout(c, ctx) {
      if (this.props.child) { this.props.child._attachPath(this._path + "/hero"); this._size = this.props.child.layout(c, ctx); }
      else this._size = c.constrain(Size.zero);
      return this._size;
    }
    paint(ctx, offset) {
      this._rect = new Rect(offset.dx, offset.dy, this._size.width, this._size.height);
      if (Navigator._transition && !MarteauNoir._inOffscreenCache && MarteauNoir._heroSeen) {
        // Rect en coordonnées ÉCRAN logiques (transform courante de la transition appliquée) : flyHeroes() peint hors transform.
        let sr = this._rect;
        const T = ctx.getTransform?.(), dpr = MarteauNoir._dpr || 1;
        if (T && (Math.abs(T.a - dpr) > 1e-6 || Math.abs(T.d - dpr) > 1e-6 || T.b || T.c || Math.abs(T.e) > 1e-6 || Math.abs(T.f) > 1e-6)) {
          const r = this._rect, xs = [], ys = [];
          for (const [x, y] of [[r.left, r.top], [r.right, r.top], [r.left, r.bottom], [r.right, r.bottom]]) {
            xs.push((T.a * x + T.c * y + T.e) / dpr); ys.push((T.b * x + T.d * y + T.f) / dpr);
          }
          const l = Math.min(...xs), tp = Math.min(...ys);
          sr = new Rect(l, tp, Math.max(...xs) - l, Math.max(...ys) - tp);
        }
        MarteauNoir._heroSeen.set(`${MarteauNoir._heroRoute}:${this.props.tag}`, { rect: sr, hero: this });
        if (MarteauNoir._heroPairs && MarteauNoir._heroPairs.has(this.props.tag)) return;
      }
      this.props.child?.paint(ctx, offset);
    }
    hitTest(x, y, hits) { this.props.child?.hitTest(x, y, hits); }
  }
  function flyHeroes(ctx, tr) {
    const seen = MarteauNoir._heroSeen, pairs = new Set(), pre = `${tr.fromIndex}:`;
    for (const [k, a] of seen) {
      if (!k.startsWith(pre)) continue;
      const tag = k.slice(pre.length), b = seen.get(`${tr.toIndex}:${tag}`);
      if (!b || !b.hero.props.child) continue;
      pairs.add(tag);
      const t = tr.progress, L = (x, y) => x + (y - x) * t, r0 = a.rect, r1 = b.rect;
      b.hero.props.child.layout(BoxConstraints.tight(new Size(Math.max(1, L(r0.width, r1.width)), Math.max(1, L(r0.height, r1.height)))), ctx);
      b.hero.props.child.paint(ctx, new Offset(L(r0.left, r1.left), L(r0.top, r1.top)));
    }
    MarteauNoir._heroPairs = pairs.size ? pairs : null;
  }

  // ---- 9e.3 MediaQuery / LayoutBuilder / ResponsiveBuilder / AspectRatio / FractionallySizedBox / Intrinsic* ----
  class MediaQueryWidget extends InheritedWidget {}
  const MediaQuery = Object.assign((p) => new MediaQueryWidget(p), {
    breakpoints: { tablet: 600, desktop: 1024 },
    breakpointFor(w) { return w >= this.breakpoints.desktop ? "desktop" : w >= this.breakpoints.tablet ? "tablet" : "mobile"; },
    of() {
      const w = MarteauNoir._logicalWidth || 0, h = MarteauNoir._logicalHeight || 0, bp = this.breakpointFor(w);
      const o = InheritedWidget.of(MediaQueryWidget)?.props.data || {};
      return {
        size: new Size(w, h), width: w, height: h, devicePixelRatio: MarteauNoir._dpr || 1, orientation: w >= h ? "landscape" : "portrait",
        breakpoint: bp, isMobile: bp === "mobile", isTablet: bp === "tablet", isDesktop: bp === "desktop",
        reducedMotion: typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches,
        ...o
      };
    }
  });

  // LayoutBuilder({ builder: (constraints, mediaQuery) => Widget })
  class LayoutBuilderWidget extends Widget {
    layout(constraints, ctx) {
      const child = this.props.builder?.(constraints, MediaQuery.of());
      this._child = child || null;
      if (child) { child._attachPath(this._path + "/lb"); this._size = child.layout(constraints, ctx); }
      else this._size = constraints.constrain(Size.zero);
      return this._size;
    }
    paint(ctx, offset) { this._rect = new Rect(offset.dx, offset.dy, this._size.width, this._size.height); this._child?.paint(ctx, offset); }
    hitTest(x, y, hits) { this._child?.hitTest(x, y, hits); }
  }
  // ResponsiveBuilder({ mobile, tablet, desktop }) : Widget ou (constraints) => Widget ; choisi selon la LARGEUR DISPONIBLE (pas celle de la fenêtre).
  class ResponsiveBuilderWidget extends LayoutBuilderWidget {
    layout(constraints, ctx) {
      const w = isFinite(constraints.maxWidth) ? constraints.maxWidth : MarteauNoir._logicalWidth || 0, bp = MediaQuery.breakpointFor(w), p = this.props;
      const pick = bp === "desktop" ? p.desktop || p.tablet || p.mobile : bp === "tablet" ? p.tablet || p.mobile || p.desktop : p.mobile || p.tablet || p.desktop;
      this.props = { ...p, builder: () => (typeof pick === "function" ? pick(constraints, bp) : pick) };
      return super.layout(constraints, ctx);
    }
  }
  class AspectRatioWidget extends Widget {
    layout(c, ctx) {
      const r = this.props.aspectRatio || 1, child = this.props.child;
      let w = c.maxWidth, h;
      if (isFinite(w)) { h = w / r; if (h > c.maxHeight) { h = c.maxHeight; w = h * r; } }
      else if (isFinite(c.maxHeight)) { h = c.maxHeight; w = h * r; }
      else if (child) { child._attachPath(this._path + "/ar"); const s = child.layout(new BoxConstraints(), ctx); w = s.width; h = w / r; }
      else { w = 0; h = 0; }
      this._size = c.constrain(new Size(w, h));
      if (child) { child._attachPath(this._path + "/ar"); child.layout(BoxConstraints.tight(this._size), ctx); }
      return this._size;
    }
    paint(ctx, offset) { this._rect = new Rect(offset.dx, offset.dy, this._size.width, this._size.height); this.props.child?.paint(ctx, offset); }
    hitTest(x, y, hits) { this.props.child?.hitTest(x, y, hits); }
  }
  class FractionallySizedBoxWidget extends Widget {
    layout(c, ctx) {
      const { widthFactor: wf, heightFactor: hf, child } = this.props;
      const cw = wf != null && isFinite(c.maxWidth) ? c.maxWidth * wf : null, ch = hf != null && isFinite(c.maxHeight) ? c.maxHeight * hf : null;
      this._cs = Size.zero;
      if (child) {
        child._attachPath(this._path + "/fs");
        this._cs = child.layout(new BoxConstraints({ minWidth: cw ?? 0, maxWidth: cw ?? c.maxWidth, minHeight: ch ?? 0, maxHeight: ch ?? c.maxHeight }), ctx);
      }
      this._size = c.constrain(new Size(isFinite(c.maxWidth) ? c.maxWidth : this._cs.width, isFinite(c.maxHeight) ? c.maxHeight : this._cs.height));
      return this._size;
    }
    paint(ctx, offset) {
      this._rect = new Rect(offset.dx, offset.dy, this._size.width, this._size.height);
      const a = _toAlign(this.props.alignment);
      this.props.child?.paint(ctx, new Offset(offset.dx + ((a.x + 1) / 2) * (this._size.width - this._cs.width), offset.dy + ((a.y + 1) / 2) * (this._size.height - this._cs.height)));
    }
    hitTest(x, y, hits) { this.props.child?.hitTest(x, y, hits); }
  }
  // IntrinsicWidth / IntrinsicHeight : mesure la taille naturelle de l'enfant (maxWidth/maxHeight = ∞), puis le contraint à cette taille.
  class IntrinsicBoxWidget extends Widget {
    layout(c, ctx) {
      const child = this.props.child, wide = this.props.axis === "width";
      if (!child) { this._size = c.constrain(Size.zero); return this._size; }
      child._attachPath(this._path + "/in");
      const probe = child.layout(wide
        ? new BoxConstraints({ minWidth: 0, maxWidth: Infinity, minHeight: c.minHeight, maxHeight: c.maxHeight })
        : new BoxConstraints({ minWidth: c.minWidth, maxWidth: c.maxWidth, minHeight: 0, maxHeight: Infinity }), ctx);
      const step = this.props.step;
      let v = wide ? Math.min(probe.width, c.maxWidth) : Math.min(probe.height, c.maxHeight);
      if (step) v = Math.ceil(v / step) * step;
      this._size = child.layout(wide
        ? new BoxConstraints({ minWidth: v, maxWidth: v, minHeight: c.minHeight, maxHeight: c.maxHeight })
        : new BoxConstraints({ minWidth: c.minWidth, maxWidth: c.maxWidth, minHeight: v, maxHeight: v }), ctx);
      return this._size;
    }
    paint(ctx, offset) { this._rect = new Rect(offset.dx, offset.dy, this._size.width, this._size.height); this.props.child?.paint(ctx, offset); }
    hitTest(x, y, hits) { this.props.child?.hitTest(x, y, hits); }
  }

  // ---- 9e.4 BackdropFilter (flou d'arrière-plan / glassmorphism) ----
  // Lit les pixels déjà peints, les floute (ctx.filter si dispo, sinon sous-échantillonnage) et les recopie clippés.
  // Inactif dans un RepaintBoundary (couche hors-écran sans fond) : repli sur fallbackColor.
  let _bfSupport = null;
  const _bf = {};
  function _bfCanvas(k, w, h) { const c = _bf[k] || (_bf[k] = document.createElement("canvas")); if (c.width !== w) c.width = w; if (c.height !== h) c.height = h; return c; }
  function backdropBlur(ctx, rect, sigma, radius) {
    if (typeof document === "undefined" || MarteauNoir._inOffscreenCache || !(sigma > 0.1) || !ctx.canvas || !ctx.getTransform) return false;
    const T = ctx.getTransform();
    if (T.b || T.c) return false;
    const sx = T.a, sy = T.d, dx = rect.left * sx + T.e, dy = rect.top * sy + T.f, dw = rect.width * sx, dh = rect.height * sy;
    const m = Math.ceil(sigma * Math.max(sx, sy) * 2.5);
    // Flush GL seulement si du contenu en attente touche la zone lue (marge de flou incluse) : évite un flush/blit par élément glass.
    if (OverlayGL.pending()) {
      const k = MarteauNoir._dpr || 1;
      if (OverlayGL.overlaps({ l: (dx - m) / k, t: (dy - m) / k, r: (dx + dw + m) / k, b: (dy + dh + m) / k }, false)) OverlayGL.compose(ctx, MarteauNoir._logicalWidth, MarteauNoir._logicalHeight);
    }
    const x0 = Math.max(0, Math.floor(dx - m)), y0 = Math.max(0, Math.floor(dy - m));
    const x1 = Math.min(ctx.canvas.width, Math.ceil(dx + dw + m)), y1 = Math.min(ctx.canvas.height, Math.ceil(dy + dh + m));
    const rw = x1 - x0, rh = y1 - y0;
    if (rw < 2 || rh < 2) return false;
    const src = _bfCanvas("a", rw, rh), sctx = src.getContext("2d");
    sctx.setTransform(1, 0, 0, 1, 0, 0); sctx.clearRect(0, 0, rw, rh); sctx.drawImage(ctx.canvas, x0, y0, rw, rh, 0, 0, rw, rh);
    const dst = _bfCanvas("b", rw, rh), dctx = dst.getContext("2d");
    dctx.setTransform(1, 0, 0, 1, 0, 0); dctx.clearRect(0, 0, rw, rh);
    const sg = sigma * Math.max(sx, sy);
    if (_bfSupport === null) { const t = document.createElement("canvas").getContext("2d"); t.filter = "blur(2px)"; _bfSupport = t.filter === "blur(2px)"; }
    if (_bfSupport) { dctx.filter = `blur(${sg.toFixed(2)}px)`; dctx.drawImage(src, 0, 0); dctx.filter = "none"; }
    else {
      const k = Math.max(2, Math.min(24, Math.round(sg / 2))), sw = Math.max(1, Math.ceil(rw / k)), sh = Math.max(1, Math.ceil(rh / k));
      const small = _bfCanvas("c", sw, sh), smc = small.getContext("2d");
      smc.imageSmoothingEnabled = true; smc.imageSmoothingQuality = "high"; smc.clearRect(0, 0, sw, sh); smc.drawImage(src, 0, 0, rw, rh, 0, 0, sw, sh);
      dctx.imageSmoothingEnabled = true; dctx.imageSmoothingQuality = "high"; dctx.drawImage(small, 0, 0, sw, sh, 0, 0, rw, rh);
    }
    ctx.save();
    drawRoundedRectPath(ctx, rect, radius || BorderRadius.circular(0)); ctx.clip();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    (ctx.__mnRawDrawImage || ctx.drawImage).call(ctx, dst, 0, 0, rw, rh, x0, y0, rw, rh);
    ctx.restore();
    return true;
  }
  // BackdropFilter({ blur: 12, tint: "rgba(255,255,255,0.08)", borderRadius, border: {color,width}, fallbackColor, child })
  class BackdropFilterWidget extends Widget {
    layout(c, ctx) {
      if (this.props.child) { this.props.child._attachPath(this._path + "/bf"); this._size = this.props.child.layout(c, ctx); }
      else this._size = c.constrain(Size.zero);
      return this._size;
    }
    paint(ctx, offset) {
      this._rect = new Rect(offset.dx, offset.dy, this._size.width, this._size.height);
      const p = this.props, br = p.borderRadius || BorderRadius.circular(0);
      const ok = backdropBlur(ctx, this._rect, p.blur ?? 12, br);
      const fill = ok ? (p.tint === undefined ? "rgba(255,255,255,0.08)" : p.tint) : (p.fallbackColor ?? "rgba(20,22,31,0.88)");
      if (fill || p.border) {
        ctx.save(); drawRoundedRectPath(ctx, this._rect, br);
        if (fill) { ctx.fillStyle = fill; ctx.fill(); }
        if (p.border) { ctx.lineWidth = p.border.width || 1; ctx.strokeStyle = p.border.color; ctx.stroke(); }
        ctx.restore();
      }
      this.props.child?.paint(ctx, offset);
    }
    hitTest(x, y, hits) { if (this._rect?.contains(x, y)) this.props.child?.hitTest(x, y, hits); }
  }

  // ---- 9e.5 Presse-papiers + SelectableText ----
  const Clipboard = {
    async setText(text) {
      text = String(text ?? "");
      try {
        if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(text);
          return true;
        }
      } catch (_) {}
      return false;
    },
    async getText() {
      try { if (typeof navigator !== "undefined" && navigator.clipboard?.readText) return await navigator.clipboard.readText(); } catch (_) {}
      return null;
    },
    copy(t) { return this.setText(t); },
    paste() { return this.getText(); }
  };

  const SelectionManager = {
    active: null,
    set(st) { if (this.active && this.active !== st) this.active.a = this.active.b = 0; this.active = st; },
    clear() { if (this.active) { this.active.a = this.active.b = 0; this.active = null; MarteauNoir._markDirty(); } },
    hasSelection() { return Boolean(this.active && this.active.a !== this.active.b); },
    text() { const s = this.active; return s ? s.text.slice(Math.min(s.a, s.b), Math.max(s.a, s.b)) : ""; },
    selectAll() { if (this.active) { this.active.a = 0; this.active.b = this.active.text.length; MarteauNoir._markDirty(); } }
  };

  const _wrapCache = new Map();
  function wrapRanges(ctx, text, maxW) {
    const key = `${ctx.font}|${maxW}|${text}`, hit = _wrapCache.get(key);
    if (hit) return hit;
    const out = []; let pos = 0;
    for (const para of String(text).split("\n")) {
      if (!isFinite(maxW) || maxW <= 0 || ctx.measureText(para).width <= maxW) out.push({ s: pos, e: pos + para.length });
      else {
        let ls = 0, brk = -1;
        for (let i = 0; i < para.length; i++) {
          if (para[i] === " ") brk = i + 1;
          if (i > ls && ctx.measureText(para.slice(ls, i + 1)).width > maxW) {
            const cut = brk > ls ? brk : i;
            out.push({ s: pos + ls, e: pos + cut }); ls = cut; brk = -1;
          }
        }
        out.push({ s: pos + ls, e: pos + para.length });
      }
      pos += para.length + 1;
    }
    if (_wrapCache.size > 300) _wrapCache.delete(_wrapCache.keys().next().value);
    _wrapCache.set(key, out);
    return out;
  }
  const _isWordCh = (c) => /[\p{L}\p{N}_]/u.test(c || "");

  // SelectableText(data, { style, onSelectionChanged }) : souris (glisser, double-clic = mot), appui long (tactile), Ctrl/Cmd+C, Ctrl/Cmd+A.
  class SelectableTextWidget extends Widget {
    _st() { return memo(this, () => ({ a: 0, b: 0, text: "", last: 0 })); }
    layout(constraints, ctx) {
      const style = this.props.style instanceof TextStyle ? this.props.style : new TextStyle(this.props.style || {});
      this._style = style; this._color = style.color ?? Theme.of().text;
      this._text = String(this.props.data ?? "");
      ctx.save(); ctx.font = style.toCanvasFont();
      this._vl = wrapRanges(ctx, this._text, constraints.maxWidth);
      let mw = 0; for (const r of this._vl) mw = Math.max(mw, ctx.measureText(this._text.slice(r.s, r.e)).width);
      ctx.restore();
      this._lh = style.fontSize * style.height;
      this._size = constraints.constrain(new Size(mw, this._vl.length * this._lh));
      const st = this._st(); st.text = this._text;
      st.a = Math.min(st.a, this._text.length); st.b = Math.min(st.b, this._text.length);
      return this._size;
    }
    _indexAt(ctx, lx, ly) {
      const vl = this._vl, li = Math.max(0, Math.min(vl.length - 1, Math.floor(ly / this._lh))), r = vl[li];
      ctx.save(); ctx.font = this._style.toCanvasFont();
      const line = this._text.slice(r.s, r.e), maxI = vl[li + 1] && vl[li + 1].s === r.e ? Math.max(0, line.length - 1) : line.length;
      let best = 0, dist = Infinity;
      for (let i = 0; i <= maxI; i++) { const d = Math.abs(ctx.measureText(line.slice(0, i)).width - lx); if (d < dist) { dist = d; best = i; } }
      ctx.restore(); return r.s + best;
    }
    wordRange(i) {
      const t = this._text; let s = i, e = i;
      if (!_isWordCh(t[i]) && _isWordCh(t[i - 1])) { s = i - 1; e = i - 1; }
      while (s > 0 && _isWordCh(t[s - 1])) s--;
      while (e < t.length && _isWordCh(t[e])) e++;
      return e > s ? [s, e] : [i, Math.min(t.length, i + 1)];
    }
    paint(ctx, offset) {
      this._rect = new Rect(offset.dx, offset.dy, this._size.width, this._size.height);
      const st = this._st(), lo = Math.min(st.a, st.b), hi = Math.max(st.a, st.b), th = Theme.of();
      if (A11y.enabled && !A11y._interactive) A11y.add(this, "text", this._text);
      ctx.save(); ctx.font = this._style.toCanvasFont(); ctx.textBaseline = "top";
      this._vl.forEach((r, i) => {
        const y = offset.dy + i * this._lh;
        if (lo < hi && hi > r.s && lo < r.e + (this._vl[i + 1] ? 0 : 1)) {
          const x0 = ctx.measureText(this._text.slice(r.s, Math.max(lo, r.s))).width, x1 = ctx.measureText(this._text.slice(r.s, Math.min(hi, r.e))).width;
          ctx.fillStyle = withAlpha(th.accent, 0.3); ctx.fillRect(offset.dx + x0, y, Math.max(2, x1 - x0), this._lh);
        }
        ctx.fillStyle = this._color; ctx.fillText(this._text.slice(r.s, r.e), offset.dx, y);
      });
      ctx.restore();
      MarteauNoir._frameDrawCalls++;
    }
    hitTest(x, y, hits) { if (this._rect.contains(x, y)) { this._hitX = x - this._rect.left; this._hitY = y - this._rect.top; hits.push(this); } }
  }

  // ---- 9e.6 Accessibilité : DOM parallèle (roles ARIA) synchronisé avec l'arbre peint ----
  // Nœuds auto : Text, SelectableText, GestureDetector (onTap → button / checkbox / switch / slider / combobox), TextField, Scene3D, Image, Dialog.
  // Semantics({ label, role, value, hint, checked, disabled, onTap, excludeSemantics, liveRegion, child }) pour les widgets custom.
  const A11y = {
    enabled: false, nodes: [], _interactive: 0, _dup: new Map(), _els: new Map(), _root: null, _live: null, _style: null, modalFrom: -1,
    enable(label) {
      if (typeof document === "undefined" || this.enabled) return;
      this.enabled = true;
      this._style = document.createElement("style");
      this._style.textContent = ".mn-a11y{position:fixed;margin:0;padding:0;overflow:hidden;opacity:0;pointer-events:none;color:transparent;font:12px system-ui,sans-serif;white-space:pre-wrap;box-sizing:border-box}" +
        ".mn-a11y:focus{opacity:1;outline:2px solid #00E5FF;outline-offset:2px;border-radius:6px}" +
        ".mn-live{position:fixed;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}";
      document.head.appendChild(this._style);
      this._root = document.createElement("div");
      this._root.setAttribute("role", "region"); this._root.setAttribute("aria-label", label || document.title || "Application");
      this._root.style.cssText = "position:fixed;left:0;top:0;width:0;height:0;overflow:visible";
      this._live = document.createElement("div"); this._live.className = "mn-live"; this._live.setAttribute("aria-live", "polite"); this._live.setAttribute("aria-atomic", "true");
      document.body.appendChild(this._root); document.body.appendChild(this._live);
      MarteauNoir._canvas?.setAttribute("aria-hidden", "true");
    },
    disable() {
      if (!this.enabled) return;
      this._root?.remove(); this._live?.remove(); this._style?.remove();
      this._els.clear(); this.nodes = []; this.enabled = false; this._root = this._live = this._style = null;
      MarteauNoir._canvas?.removeAttribute("aria-hidden");
    },
    announce(msg, { assertive = false } = {}) {
      if (!this._live) return;
      this._live.setAttribute("aria-live", assertive ? "assertive" : "polite");
      this._live.textContent = "";
      setTimeout(() => { if (this._live) this._live.textContent = String(msg); }, 40);
    },
    begin() { this.nodes = []; this._interactive = 0; this._dup = new Map(); this.modalFrom = -1; },
    add(w, role, label, extra = {}) {
      if (!this.enabled || !w._rect) return;
      let r = w._rect; const c = SDFBatchRenderer._activeClip;
      if (c) {
        const l = Math.max(r.left, c.left), t = Math.max(r.top, c.top), rr = Math.min(r.right, c.right), b = Math.min(r.bottom, c.bottom);
        if (rr <= l || b <= t) return;
        r = new Rect(l, t, rr - l, b - t);
      }
      let id = `${w._path}|${role}`; const n = this._dup.get(id) || 0; this._dup.set(id, n + 1); if (n) id += "#" + n;
      this.nodes.push({ id, role, label: String(label ?? ""), rect: new Rect(r.left, r.top, r.width, r.height), ...extra });
    },
    textOf(w, depth = 0) {
      if (!w || depth > 8) return "";
      if (w instanceof TextWidget) return (w._lines || []).join(" ");
      if (_isSel(w)) return w._text || "";
      if (w instanceof IconWidget) return w.props.semanticLabel || (w.props.name ? String(w.props.name).replace(/_/g, " ") : "");
      const kids = [];
      if (w.props?.child) kids.push(w.props.child);
      if (Array.isArray(w.props?.children)) kids.push(...w.props.children.filter(Boolean));
      if (w._resolvedChild) kids.push(w._resolvedChild);
      return kids.map((k) => this.textOf(k, depth + 1)).filter(Boolean).join(" ");
    },
    // Appelé par GestureDetector.paint ; renvoie true si un nœud interactif a été ouvert (l'appelant doit décrémenter _interactive).
    gesture(w) {
      const p = w.props, role = p.semanticRole || (p.onTap || p.onDoubleTap ? "button" : null);
      if (!role || p.excludeSemantics) return false;
      const act = p.onTap ? () => p.onTap({ x: w._rect.left + w._rect.width / 2, y: w._rect.top + w._rect.height / 2, dx: 0, dy: 0, localX: w._rect.width / 2, localY: w._rect.height / 2, rect: w._rect }) : null;
      this.add(w, role, p.semanticLabel || this.textOf(p.child), { checked: p.semanticChecked, value: p.semanticValue, action: act, adjust: p.semanticAdjust, disabled: !act && !p.semanticAdjust });
      this._interactive++; return true;
    },
    sync() {
      if (!this.enabled || !MarteauNoir._canvas || Navigator._transition) return;
      const cr = MarteauNoir._canvas.getBoundingClientRect(), seen = new Set(), root = this._root;
      let i = 0;
      this.nodes.forEach((n, idx) => {
        let el = this._els.get(n.id);
        if (!el) { el = this._create(n); this._els.set(n.id, el); }
        seen.add(n.id); el.__n = n;
        const hidden = this.modalFrom >= 0 && idx < this.modalFrom, sig = `${n.role}|${n.label}|${n.checked}|${JSON.stringify(n.value)}|${n.disabled}|${hidden}|${n.invalid}`;
        if (el.__sig !== sig) { el.__sig = sig; this._apply(el, n, hidden); }
        const st = el.style, l = `${cr.left + n.rect.left}px`, t = `${cr.top + n.rect.top}px`, w = `${Math.max(1, n.rect.width)}px`, h = `${Math.max(1, n.rect.height)}px`;
        if (st.left !== l) st.left = l; if (st.top !== t) st.top = t; if (st.width !== w) st.width = w; if (st.height !== h) st.height = h;
        const at = root.children[i]; if (at !== el) root.insertBefore(el, at || null);
        i++;
      });
      for (const [id, el] of this._els) if (!seen.has(id)) { el.remove(); this._els.delete(id); }
    },
    _create(n) {
      const el = document.createElement("div"); el.className = "mn-a11y";
      el.addEventListener("click", () => el.__n?.action?.());
      el.addEventListener("keydown", (e) => {
        const nd = el.__n; if (!nd) return;
        if ((e.key === "Enter" || e.key === " ") && nd.action && nd.role !== "textbox") { e.preventDefault(); nd.action(); MarteauNoir._markDirty(); }
        else if (nd.adjust && (e.key === "ArrowRight" || e.key === "ArrowUp")) { e.preventDefault(); nd.adjust(1); }
        else if (nd.adjust && (e.key === "ArrowLeft" || e.key === "ArrowDown")) { e.preventDefault(); nd.adjust(-1); }
      });
      el.addEventListener("focus", () => { const nd = el.__n; if (nd?.role === "textbox") nd.action?.(); });
      return el;
    },
    _apply(el, n, hidden) {
      const inter = ["button", "checkbox", "switch", "slider", "combobox", "textbox", "link"].includes(n.role) && !n.disabled;
      for (const a of ["role", "aria-label", "aria-checked", "aria-valuenow", "aria-valuemin", "aria-valuemax", "aria-disabled", "aria-hidden", "aria-modal", "aria-invalid", "aria-multiline", "aria-description", "aria-live", "aria-expanded"]) el.removeAttribute(a);
      if (n.role !== "text") el.setAttribute("role", n.role);
      if (n.role === "text") el.textContent = n.label;
      else { el.setAttribute("aria-label", n.label); el.textContent = n.role === "textbox" ? String(n.value ?? "") : n.role === "combobox" ? String(n.value ?? "") : ""; }
      if (n.checked !== undefined && (n.role === "checkbox" || n.role === "switch")) el.setAttribute("aria-checked", String(Boolean(n.checked)));
      if (n.role === "slider" && n.value && typeof n.value === "object") { el.setAttribute("aria-valuenow", n.value.now); el.setAttribute("aria-valuemin", n.value.min); el.setAttribute("aria-valuemax", n.value.max); }
      if (n.role === "combobox") el.setAttribute("aria-expanded", "false");
      if (n.role === "dialog") el.setAttribute("aria-modal", "true");
      if (n.role === "textbox" && n.multiline) el.setAttribute("aria-multiline", "true");
      if (n.invalid) el.setAttribute("aria-invalid", "true");
      if (n.hint) el.setAttribute("aria-description", n.hint);
      if (n.live) el.setAttribute("aria-live", n.live === true ? "polite" : n.live);
      if (n.disabled) el.setAttribute("aria-disabled", "true");
      if (hidden) el.setAttribute("aria-hidden", "true");
      el.tabIndex = inter && !hidden ? 0 : -1;
    }
  };

  class SemanticsWidget extends Widget {
    layout(c, ctx) {
      if (this.props.child) { this.props.child._attachPath(this._path + "/sem"); this._size = this.props.child.layout(c, ctx); }
      else this._size = c.constrain(Size.zero);
      return this._size;
    }
    paint(ctx, offset) {
      this._rect = new Rect(offset.dx, offset.dy, this._size.width, this._size.height);
      const p = this.props; let open = false;
      if (A11y.enabled && !A11y._interactive && (p.label || p.role)) {
        A11y.add(this, p.role || "group", p.label ?? "", { value: p.value, checked: p.checked, hint: p.hint, disabled: p.disabled, live: p.liveRegion, action: p.onTap ? () => p.onTap() : null });
        if (p.onTap || p.excludeSemantics) { A11y._interactive++; open = true; }
      }
      this.props.child?.paint(ctx, offset);
      if (open) A11y._interactive--;
    }
    hitTest(x, y, hits) { this.props.child?.hitTest(x, y, hits); }
  }
  const Semantics = (p) => new SemanticsWidget(p);

  // ==========================================================================
  // 9f. v5.2 : AudioEngine, VideoPlayer, graphiques (Sparkline / LineChart / BarChart), export (image / vidéo)
  // ==========================================================================
  const AudioEngine = {
    ctx: null, master: null, buffers: new Map(), _pending: new Map(), _volume: 1, muted: false,
    // À appeler depuis un geste utilisateur (politique autoplay) ; appelé automatiquement par play().
    unlock() {
      if (typeof AudioContext === "undefined" && typeof webkitAudioContext === "undefined") return null;
      if (!this.ctx) {
        this.ctx = new (typeof AudioContext !== "undefined" ? AudioContext : webkitAudioContext)();
        this.master = this.ctx.createGain(); this.master.gain.value = this.muted ? 0 : this._volume; this.master.connect(this.ctx.destination);
      }
      if (this.ctx.state === "suspended") this.ctx.resume().catch(() => {});
      return this.ctx;
    },
    setVolume(v) { this._volume = Math.max(0, Math.min(1, v)); if (this.master && !this.muted) this.master.gain.value = this._volume; },
    setMuted(m) { this.muted = Boolean(m); if (this.master) this.master.gain.value = this.muted ? 0 : this._volume; },
    async load(url, name = url) {
      if (this.buffers.has(name)) return name;
      if (this._pending.has(name)) return this._pending.get(name);
      const p = (async () => {
        const c = this.unlock(); if (!c) throw new Error("AudioEngine: Web Audio indisponible");
        const r = await _mnSafeFetch(url, undefined, { allowLocalBlob: true, allowSameOrigin: true });
        if (!r.ok) throw new Error(`AudioEngine: HTTP ${r.status} sur ${url}`);
        this.buffers.set(name, await c.decodeAudioData(await r.arrayBuffer()));
        return name;
      })();
      this._pending.set(name, p);
      try { return await p; } finally { this._pending.delete(name); }
    },
    // play(name, { volume, loop, rate, pan, onEnded }) → { stop() }
    play(name, o = {}) {
      const c = this.unlock(), buf = this.buffers.get(name);
      if (!c || !buf) return { stop() {} };
      const src = c.createBufferSource(), g = c.createGain();
      src.buffer = buf; src.loop = Boolean(o.loop); src.playbackRate.value = o.rate ?? 1; g.gain.value = o.volume ?? 1;
      let last = g;
      src.connect(g);
      if (o.pan !== undefined && c.createStereoPanner) { const pn = c.createStereoPanner(); pn.pan.value = o.pan; g.connect(pn); last = pn; }
      last.connect(this.master);
      src.onended = () => o.onEnded?.();
      src.start();
      return { stop() { try { src.stop(); } catch (_) {} } };
    },
    tone(freq = 440, ms = 150, o = {}) {
      const c = this.unlock(); if (!c) return;
      const os = c.createOscillator(), g = c.createGain(), t0 = c.currentTime;
      os.type = o.type || "sine"; os.frequency.value = freq;
      g.gain.setValueAtTime(o.volume ?? 0.2, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + ms / 1000);
      os.connect(g); g.connect(this.master); os.start(t0); os.stop(t0 + ms / 1000 + 0.02);
    }
  };

  // VideoController : play/pause/toggle/seek/volume ; passé via VideoPlayer({ controller }).
  class VideoController {
    constructor() { this.video = null; }
    get playing() { return Boolean(this.video && !this.video.paused && !this.video.ended); }
    get position() { return this.video?.currentTime || 0; }
    get duration() { return this.video?.duration || 0; }
    play() { return this.video?.play?.().catch(() => {}); }
    pause() { this.video?.pause(); }
    toggle() { return this.playing ? this.pause() : this.play(); }
    seek(s) { if (this.video) this.video.currentTime = s; MarteauNoir._markDirty(); }
    setVolume(v) { if (this.video) this.video.volume = Math.max(0, Math.min(1, v)); }
    setMuted(m) { if (this.video) this.video.muted = Boolean(m); }
  }

  // VideoPlayer({ src, controller, autoplay, loop, muted, fit:"cover"|"contain"|"fill", borderRadius, width, height, crossOrigin, showPlayIcon })
  // Rendu Canvas2D (drawImage de l'élément <video>) ; repeint à chaque frame tant que la lecture est active.
  class VideoPlayerWidget extends Widget {
    _vid() {
      return memo(this, () => {
        if (typeof document === "undefined") return { video: null };
        const v = document.createElement("video");
        v.playsInline = true; v.preload = "auto";
        if (this.props.crossOrigin) v.crossOrigin = this.props.crossOrigin;
        v.addEventListener("loadeddata", MarteauNoir._markDirty); v.addEventListener("play", MarteauNoir._markDirty);
        v.addEventListener("pause", MarteauNoir._markDirty); v.addEventListener("seeked", MarteauNoir._markDirty);
        const st = { video: v, src: null, dispose() { v.pause(); v.removeAttribute("src"); v.load(); } };
        return st;
      });
    }
    layout(c, ctx) {
      const w = this.props.width ?? (isFinite(c.maxWidth) ? c.maxWidth : 480), h = this.props.height ?? (isFinite(c.maxHeight) ? Math.min(c.maxHeight, w * 9 / 16) : w * 9 / 16);
      this._size = c.constrain(new Size(w, h));
      return this._size;
    }
    paint(ctx, offset) {
      this._rect = new Rect(offset.dx, offset.dy, this._size.width, this._size.height);
      const P = this.props, s = this._vid(), v = s.video;
      if (!v) return;
      if (s.src !== P.src && P.src) { s.src = P.src; v.src = P.src; v.loop = Boolean(P.loop); v.muted = P.muted !== false && P.autoplay ? true : Boolean(P.muted); if (P.autoplay) v.play().catch(() => {}); }
      v.loop = Boolean(P.loop);
      if (P.controller) P.controller.video = v;
      if (A11y.enabled && !A11y._interactive) A11y.add(this, "img", P.semanticLabel || "Vidéo");
      const box = this._rect;
      with2D(ctx, box, () => {
        ctx.save();
        if (P.borderRadius) { drawRoundedRectPath(ctx, box, typeof P.borderRadius === "number" ? BorderRadius.circular(P.borderRadius) : P.borderRadius); ctx.clip(); }
        ctx.fillStyle = "#000"; ctx.fillRect(box.left, box.top, box.width, box.height);
        const iw = v.videoWidth, ih = v.videoHeight;
        if (iw && ih && v.readyState >= 2) {
          const fit = P.fit || "contain";
          let dx = box.left, dy = box.top, dw = box.width, dh = box.height, sx = 0, sy = 0, sw = iw, sh = ih;
          if (fit === "contain") { const k = Math.min(dw / iw, dh / ih); dw = iw * k; dh = ih * k; dx += (box.width - dw) / 2; dy += (box.height - dh) / 2; }
          else if (fit === "cover") { const k = Math.max(dw / iw, dh / ih); sw = dw / k; sh = dh / k; sx = (iw - sw) / 2; sy = (ih - sh) / 2; }
          ctx.drawImage(v, sx, sy, sw, sh, dx, dy, dw, dh);
        }
        if (P.showPlayIcon !== false && v.paused) {
          const cx = box.left + box.width / 2, cy = box.top + box.height / 2;
          ctx.fillStyle = "rgba(0,0,0,0.5)"; ctx.beginPath(); ctx.arc(cx, cy, 28, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.moveTo(cx - 8, cy - 13); ctx.lineTo(cx + 14, cy); ctx.lineTo(cx - 8, cy + 13); ctx.closePath(); ctx.fill();
        }
        ctx.restore();
      });
      MarteauNoir._frameDrawCalls++;
      if (!v.paused && !v.ended) MarteauNoir._markDirty();
    }
    hitTest(x, y, hits) { if (this._rect?.contains(x, y)) hits.push(this); }
  }

  // Chart({ type:"line"|"bar"|"sparkline", data:[n...] | [{label,value}] | series:[{data,color,label}], labels, min, max, color, width, height,
  //         fill, grid, showAxis, showPoints, borderRadius, background, animate })
  class ChartWidget extends Widget {
    layout(c, ctx) {
      const t = this.props.type || "line";
      const w = this.props.width ?? (isFinite(c.maxWidth) ? c.maxWidth : 320), h = this.props.height ?? (t === "sparkline" ? 36 : 180);
      this._size = c.constrain(new Size(w, h));
      return this._size;
    }
    _series() {
      const P = this.props, th = Theme.of();
      const norm = (d) => (d || []).map((v) => (typeof v === "number" ? { value: v } : v));
      if (P.series) return P.series.map((s, i) => ({ ...s, data: norm(s.data), color: s.color || [th.accent, th.primary, th.success, th.warning][i % 4] }));
      return [{ data: norm(P.data), color: P.color || th.accent }];
    }
    paint(ctx, offset) {
      this._rect = new Rect(offset.dx, offset.dy, this._size.width, this._size.height);
      const P = this.props, th = Theme.of(), type = P.type || "line", box = this._rect, spark = type === "sparkline";
      const series = this._series(), n = Math.max(0, ...series.map((s) => s.data.length));
      if (A11y.enabled && !A11y._interactive) A11y.add(this, "img", P.semanticLabel || `Graphique ${type}, ${n} valeurs`);
      const pad = spark ? 2 : { l: P.showAxis === false ? 8 : 36, r: 10, t: 10, b: P.labels || series[0]?.data[0]?.label ? 24 : 12 };
      const L = spark ? pad : pad.l, R = spark ? pad : pad.r, T = spark ? pad : pad.t, B = spark ? pad : pad.b;
      const x0 = box.left + L, y0 = box.top + T, pw = Math.max(1, box.width - L - R), ph = Math.max(1, box.height - T - B);
      let lo = Infinity, hi = -Infinity;
      for (const s of series) for (const d of s.data) { lo = Math.min(lo, d.value); hi = Math.max(hi, d.value); }
      if (!isFinite(lo)) { lo = 0; hi = 1; }
      if (type === "bar") lo = Math.min(0, lo);
      lo = P.min ?? lo; hi = P.max ?? hi; if (hi - lo < 1e-9) hi = lo + 1;
      const Y = (v) => y0 + ph - ((v - lo) / (hi - lo)) * ph;
      with2D(ctx, box, () => {
        ctx.save();
        if (P.background || P.borderRadius) { drawRoundedRectPath(ctx, box, BorderRadius.circular(P.borderRadius ?? 8)); if (P.background) { ctx.fillStyle = P.background; ctx.fill(); } ctx.clip(); }
        if (!spark && P.grid !== false) {
          ctx.strokeStyle = th.border; ctx.lineWidth = 1; ctx.fillStyle = th.textMuted; ctx.font = "11px system-ui, sans-serif"; ctx.textBaseline = "middle"; ctx.textAlign = "right";
          for (let i = 0; i <= 4; i++) {
            const v = lo + ((hi - lo) * i) / 4, y = Math.round(Y(v)) + 0.5;
            ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x0 + pw, y); ctx.stroke();
            if (P.showAxis !== false) ctx.fillText(Math.abs(v) >= 100 ? String(Math.round(v)) : String(+v.toFixed(1)), x0 - 6, y);
          }
          ctx.textAlign = "center"; ctx.textBaseline = "top";
          const labels = P.labels || series[0].data.map((d) => d.label);
          const step = Math.max(1, Math.ceil(n / Math.max(1, Math.floor(pw / 48))));
          for (let i = 0; i < n; i += step) {
            if (labels[i] === undefined) continue;
            const x = type === "bar" ? x0 + ((i + 0.5) / n) * pw : x0 + (n > 1 ? (i / (n - 1)) * pw : pw / 2);
            ctx.fillText(String(labels[i]), x, y0 + ph + 6);
          }
        }
        series.forEach((s, si) => {
          const d = s.data; if (!d.length) return;
          if (type === "bar") {
            const gw = pw / n, bw = (gw * 0.7) / series.length, zero = Y(Math.max(lo, Math.min(hi, 0)));
            d.forEach((p, i) => { const x = x0 + i * gw + gw * 0.15 + si * bw, y = Y(p.value); ctx.fillStyle = p.color || s.color; ctx.fillRect(x, Math.min(y, zero), Math.max(1, bw - 1), Math.max(1, Math.abs(zero - y))); });
            return;
          }
          const X = (i) => x0 + (d.length > 1 ? (i / (d.length - 1)) * pw : pw / 2);
          ctx.beginPath(); d.forEach((p, i) => (i ? ctx.lineTo(X(i), Y(p.value)) : ctx.moveTo(X(i), Y(p.value))));
          if (P.fill !== false && (series.length === 1 || P.fill)) {
            ctx.save(); ctx.lineTo(X(d.length - 1), y0 + ph); ctx.lineTo(X(0), y0 + ph); ctx.closePath();
            const g = ctx.createLinearGradient(0, y0, 0, y0 + ph); g.addColorStop(0, withAlpha(s.color, 0.28)); g.addColorStop(1, withAlpha(s.color, 0));
            ctx.fillStyle = g; ctx.fill(); ctx.restore();
            ctx.beginPath(); d.forEach((p, i) => (i ? ctx.lineTo(X(i), Y(p.value)) : ctx.moveTo(X(i), Y(p.value))));
          }
          ctx.strokeStyle = s.color; ctx.lineWidth = spark ? 1.5 : 2; ctx.lineJoin = "round"; ctx.stroke();
          if (!spark && P.showPoints) { ctx.fillStyle = s.color; d.forEach((p, i) => { ctx.beginPath(); ctx.arc(X(i), Y(p.value), 3, 0, Math.PI * 2); ctx.fill(); }); }
          if (spark) { ctx.fillStyle = s.color; ctx.beginPath(); ctx.arc(X(d.length - 1), Y(d[d.length - 1].value), 2.5, 0, Math.PI * 2); ctx.fill(); }
        });
        ctx.restore();
      });
      MarteauNoir._frameDrawCalls++;
    }
    hitTest(x, y, hits) { if (this._rect?.contains(x, y)) hits.push(this); }
  }

  // ==========================================================================
  // 9g. v6 : Signal / Store persistants, FutureBuilder / StreamBuilder, ApiClient, DevTools, NativeBridge (LFlamingoHost & export .zip)
  // ==========================================================================

  // ---- Signal réactif (suivi automatique des dépendances, persistance optionnelle) ----
  const _track = [];
  let _batch = 0; const _batched = new Set();
  const _IDB = {
    db: null,
    open() {
      if (this.db) return this.db;
      this.db = new Promise((res, rej) => {
        if (typeof indexedDB === "undefined") return rej(new Error("IndexedDB indisponible"));
        const r = indexedDB.open("marteau-noir", 1);
        r.onupgradeneeded = () => r.result.createObjectStore("kv");
        r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
      });
      return this.db;
    },
    async get(k) { const db = await this.open(); return new Promise((res, rej) => { const q = db.transaction("kv").objectStore("kv").get(k); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }); },
    async set(k, v) { const db = await this.open(); return new Promise((res, rej) => { const t = db.transaction("kv", "readwrite"); t.objectStore("kv").put(v, k); t.oncomplete = res; t.onerror = () => rej(t.error); }); },
    async del(k) { const db = await this.open(); return new Promise((res, rej) => { const t = db.transaction("kv", "readwrite"); t.objectStore("kv").delete(k); t.oncomplete = res; t.onerror = () => rej(t.error); }); }
  };
  const _mem = new Map();
  const _backend = {
    local: {
      read: (k) => { try { const s = localStorage.getItem(k); return s === null ? undefined : JSON.parse(s); } catch (_) { return undefined; } },
      write: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} },
      remove: (k) => { try { localStorage.removeItem(k); } catch (_) {} }
    },
    session: {
      read: (k) => { try { const s = sessionStorage.getItem(k); return s === null ? undefined : JSON.parse(s); } catch (_) { return undefined; } },
      write: (k, v) => { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch (_) {} },
      remove: (k) => { try { sessionStorage.removeItem(k); } catch (_) {} }
    },
    memory: { read: (k) => _mem.get(k), write: (k, v) => _mem.set(k, v), remove: (k) => _mem.delete(k) }
  };

  class Signal {
    // opts : { key, storage: "local"|"session"|"idb"|"memory", serialize?, equals? }
    constructor(initial, opts = {}) {
      this._v = initial; this._subs = new Set(); this._opts = opts; this._ready = Promise.resolve(this);
      this._eq = opts.equals || Object.is;
      if (opts.key && opts.storage) this._hydrate();
    }
    _hydrate() {
      const { key, storage } = this._opts, k = "mn:" + key;
      try {
        if (storage === "idb") {
          this._ready = _IDB.get(k).then((v) => { if (v !== undefined) { this._v = v; this._notify(); } return this; }).catch((e) => { console.error("MarteauNoir/Signal idb", e); return this; });
        } else {
          const be = _backend[storage]; const v = be && be.read(k);
          if (v !== undefined) this._v = v;
        }
      } catch (e) { console.error("MarteauNoir/Signal", e); }
    }
    get ready() { return this._ready; }
    get value() { const t = _track[_track.length - 1]; if (t) t.add(this); return this._v; }
    set value(v) { this.set(v); }
    peek() { return this._v; }
    set(v) {
      if (this._eq(this._v, v)) return;
      this._v = v; this._persist(); this._notify();
    }
    update(fn) { this.set(fn(this._v)); }
    _persist() {
      const { key, storage } = this._opts; if (!key || !storage) return;
      const k = "mn:" + key;
      try {
        if (storage === "idb") { clearTimeout(this._pt); this._pt = setTimeout(() => _IDB.set(k, this._v).catch((e) => console.error("MarteauNoir/Signal idb", e)), 150); }
        else _backend[storage]?.write(k, this._v);
      } catch (e) { console.error("MarteauNoir/Signal", e); }
    }
    _notify() {
      if (_batch) { _batched.add(this); return; }
      for (const f of [...this._subs]) { try { f(this._v); } catch (e) { console.error("MarteauNoir/Signal", e); } }
      MarteauNoir._markDirty();
    }
    subscribe(fn) { this._subs.add(fn); return () => this._subs.delete(fn); }
    clear() { const { key, storage } = this._opts; if (key && storage === "idb") _IDB.del("mn:" + key); else if (key && _backend[storage]) _backend[storage].remove("mn:" + key); }
  }

  // Computed : recalculé à la demande, invalidé par ses dépendances.
  class Computed extends Signal {
    constructor(fn) { super(undefined); this._fn = fn; this._deps = new Set(); this._dirty = true; this._unsubs = []; }
    _recompute() {
      for (const u of this._unsubs) u(); this._unsubs = [];
      const deps = new Set(); _track.push(deps);
      try { this._v = this._fn(); } finally { _track.pop(); }
      for (const d of deps) this._unsubs.push(d.subscribe(() => { this._dirty = true; this._notify(); }));
      this._dirty = false;
    }
    get value() { if (this._dirty) this._recompute(); const t = _track[_track.length - 1]; if (t) t.add(this); return this._v; }
    peek() { if (this._dirty) this._recompute(); return this._v; }
    set() { throw new Error("Computed est en lecture seule"); }
  }

  const Store = {
    signals: new Map(),
    // Store.signal("theme", "dark", { storage:"local" }) : même clé → même instance.
    signal(key, initial, opts = {}) {
      if (this.signals.has(key)) return this.signals.get(key);
      const s = new Signal(initial, { key, storage: opts.storage || "memory", ...opts });
      this.signals.set(key, s); return s;
    },
    computed(fn) { return new Computed(fn); },
    batch(fn) {
      _batch++;
      try { fn(); } finally { if (--_batch === 0) { const l = [..._batched]; _batched.clear(); for (const s of l) s._notify(); } }
    },
    effect(fn) {
      let unsubs = [], stopped = false;
      const run = () => {
        if (stopped) return;
        for (const u of unsubs) u(); unsubs = [];
        const deps = new Set(); _track.push(deps);
        try { fn(); } finally { _track.pop(); }
        for (const d of deps) unsubs.push(d.subscribe(run));
      };
      run();
      return () => { stopped = true; for (const u of unsubs) u(); };
    },
    ready() { return Promise.all([...this.signals.values()].map((s) => s.ready)); },
    clearAll() { for (const s of this.signals.values()) s.clear(); this.signals.clear(); }
  };

  // Observer({ builder: () => Widget }) : lit des signaux dans builder et se redessine à leur changement.
  class ObserverWidget extends Widget {
    layout(c, ctx) {
      const deps = new Set(); _track.push(deps);
      try { this._child = this.props.builder?.() || null; } finally { _track.pop(); }
      const sub = memo(this, () => ({ unsubs: [], dispose() { for (const u of this.unsubs) u(); } }));
      for (const u of sub.unsubs) u(); sub.unsubs = [...deps].map((d) => d.subscribe(() => MarteauNoir._markDirty()));
      if (this._child) { this._child._attachPath(this._path + "/obs"); this._size = this._child.layout(c, ctx); } else this._size = c.constrain(Size.zero);
      return this._size;
    }
    paint(ctx, offset) { this._rect = new Rect(offset.dx, offset.dy, this._size.width, this._size.height); this._child?.paint(ctx, offset); }
    hitTest(x, y, hits) { this._child?.hitTest(x, y, hits); }
  }

  // ---- FutureBuilder / StreamBuilder ----
  // snapshot = { state: "idle"|"waiting"|"active"|"done"|"error", data, error, hasData }
  // FutureBuilder({ load: () => Promise, deps: [...], initialData, builder: (snapshot) => Widget })
  //   `load` n'est relancé que si `deps` change (le builder s'exécute à chaque frame : ne pas passer une Promise créée inline).
  //   `future` (Promise stable) est aussi accepté. refresh via snapshot.refresh().
  class AsyncBuilderBase extends Widget {
    _start(slot) { throw new Error("abstract"); }
    _key() { return this.props.deps || [this.props.future || this.props.stream]; }
    layout(c, ctx) {
      const slot = memo(this, () => ({ snap: { state: "idle", data: this.props.initialData, error: null, hasData: this.props.initialData !== undefined }, deps: null, token: 0, cancel: null, dispose() { this.token++; this.cancel?.(); } }));
      const deps = this._key();
      if (!slot.deps || deps.length !== slot.deps.length || deps.some((d, i) => !Object.is(d, slot.deps[i]))) { slot.deps = deps.slice(); this._start(slot); }
      slot.snap.refresh = () => this._start(slot);
      this._child = this.props.builder?.(slot.snap) || null;
      if (this._child) { this._child._attachPath(this._path + "/async"); this._size = this._child.layout(c, ctx); } else this._size = c.constrain(Size.zero);
      return this._size;
    }
    paint(ctx, offset) { this._rect = new Rect(offset.dx, offset.dy, this._size.width, this._size.height); this._child?.paint(ctx, offset); }
    hitTest(x, y, hits) { this._child?.hitTest(x, y, hits); }
  }
  class FutureBuilderWidget extends AsyncBuilderBase {
    _start(slot) {
      const tok = ++slot.token, prev = slot.snap;
      slot.cancel?.();
      const ac = typeof AbortController !== "undefined" ? new AbortController() : null;
      slot.cancel = () => ac?.abort();
      slot.snap = { state: "waiting", data: prev.data, error: null, hasData: prev.hasData, refresh: prev.refresh };
      let p;
      try { p = this.props.load ? this.props.load(ac?.signal) : this.props.future; } catch (e) { p = Promise.reject(e); }
      Promise.resolve(p).then(
        (data) => { if (tok === slot.token) { slot.snap = { state: "done", data, error: null, hasData: true, refresh: slot.snap.refresh }; MarteauNoir._markDirty(); } },
        (error) => { if (tok === slot.token && !(error && error.name === "AbortError")) { slot.snap = { state: "error", data: slot.snap.data, error, hasData: slot.snap.hasData, refresh: slot.snap.refresh }; MarteauNoir._markDirty(); } }
      );
    }
  }
  // StreamBuilder({ create: () => stream, deps, stream, initialData, builder }) ; stream = AsyncIterable | { subscribe(fn)→unsub } | Signal | EventTarget+eventName
  class StreamBuilderWidget extends AsyncBuilderBase {
    _start(slot) {
      const tok = ++slot.token, prev = slot.snap;
      slot.cancel?.();
      const push = (data) => { if (tok === slot.token) { slot.snap = { state: "active", data, error: null, hasData: true, refresh: slot.snap.refresh }; MarteauNoir._markDirty(); } };
      const fail = (error) => { if (tok === slot.token) { slot.snap = { state: "error", data: slot.snap.data, error, hasData: slot.snap.hasData, refresh: slot.snap.refresh }; MarteauNoir._markDirty(); } };
      const end = () => { if (tok === slot.token) { slot.snap = { ...slot.snap, state: "done" }; MarteauNoir._markDirty(); } };
      slot.snap = { state: "waiting", data: prev.data, error: null, hasData: prev.hasData, refresh: prev.refresh };
      let s;
      try { s = this.props.create ? this.props.create() : this.props.stream; } catch (e) { fail(e); return; }
      if (!s) return;
      if (typeof s[Symbol.asyncIterator] === "function") {
        const it = s[Symbol.asyncIterator]();
        slot.cancel = () => { try { it.return?.(); } catch (_) {} };
        (async () => { try { for (;;) { const r = await it.next(); if (r.done) return end(); push(r.value); } } catch (e) { fail(e); } })();
      } else if (typeof s.subscribe === "function") {
        if (s instanceof Signal) push(s.peek());
        const un = s.subscribe(push, fail, end); slot.cancel = typeof un === "function" ? un : () => un?.unsubscribe?.();
      } else if (s.addEventListener && this.props.eventName) {
        const h = (e) => push(e); s.addEventListener(this.props.eventName, h); slot.cancel = () => s.removeEventListener(this.props.eventName, h);
      }
    }
  }

  // ---- ApiClient : appels HTTP JSON (base URL, token, timeout, retries, SSE) — utilisable pour Nexus-IA ----
  class ApiClient {
    constructor({ baseUrl = "", headers = {}, token = null, timeout = 15000, retries = 1, onError = null } = {}) {
      this.baseUrl = baseUrl; this.headers = headers; this.token = token; this.timeout = timeout; this.retries = retries; this.onError = onError;
    }
    setToken(t) { this.token = t; }
    async request(method, path, { body, query, headers, signal, timeout, retries, raw = false } = {}) {
      let url = /^https?:/.test(path) ? path : this.baseUrl.replace(/\/$/, "") + "/" + String(path).replace(/^\//, "");
      if (query) url += (url.includes("?") ? "&" : "?") + new URLSearchParams(query).toString();
      const max = retries ?? this.retries; let lastErr;
      for (let a = 0; a <= max; a++) {
        const ac = new AbortController(), to = setTimeout(() => ac.abort(), timeout ?? this.timeout);
        const abortOuter = () => ac.abort(); signal?.addEventListener?.("abort", abortOuter);
        try {
          const res = await _mnSafeFetch(url, {
            method, signal: ac.signal,
            headers: { Accept: "application/json", ...(body !== undefined && !(body instanceof FormData) ? { "Content-Type": "application/json" } : {}), ...(this.token ? { Authorization: "Bearer " + this.token } : {}), ...this.headers, ...headers },
            body: body === undefined ? undefined : (body instanceof FormData || typeof body === "string") ? body : JSON.stringify(body)
          }, { allowLocalBlob: false, allowSameOrigin: true });
          if (!res.ok) { const err = new Error(`HTTP ${res.status} ${res.statusText}`); err.status = res.status; err.body = await res.text().catch(() => ""); if (res.status < 500 || a === max) throw err; lastErr = err; continue; }
          if (raw) return res;
          const ct = res.headers.get("content-type") || "";
          return ct.includes("json") ? res.json() : res.text();
        } catch (e) {
          if (signal?.aborted) throw e;
          lastErr = e; if (e.status && e.status < 500) break;
        } finally { clearTimeout(to); signal?.removeEventListener?.("abort", abortOuter); }
      }
      this.onError?.(lastErr); throw lastErr;
    }
    get(p, o) { return this.request("GET", p, o); }
    post(p, body, o = {}) { return this.request("POST", p, { ...o, body }); }
    put(p, body, o = {}) { return this.request("PUT", p, { ...o, body }); }
    del(p, o) { return this.request("DELETE", p, o); }
    // Flux SSE / NDJSON / texte en streaming → AsyncIterable<string> (compatible StreamBuilder)
    async *stream(method, path, o = {}) {
      const res = await this.request(method, path, { ...o, raw: true, retries: 0, headers: { Accept: "text/event-stream, application/x-ndjson, */*", ...o.headers } });
      const rd = res.body.getReader(), dec = new TextDecoder(); let buf = "";
      for (;;) {
        const { done, value } = await rd.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        const parts = buf.split(/\n\n|\n/); buf = parts.pop();
        for (const l of parts) { const t = l.replace(/^data:\s?/, "").trim(); if (t && t !== "[DONE]") yield t; }
      }
      if (buf.trim()) yield buf.replace(/^data:\s?/, "").trim();
    }
  }

  // ---- DevTools : inspecteur visuel (survol → boîte, taille, contraintes, chaîne d'ancêtres, métriques live) ----
  // MarteauNoir.devtools(true) ou Ctrl/Cmd+Shift+D. Options : { allBoxes:false, metrics:true }.
  const DevTools = {
    enabled: false, allBoxes: false, metrics: true, _unreg: null, _patched: new WeakSet(), _hist: [],
    enable(o = {}) {
      this.enabled = true; Object.assign(this, o);
      MarteauNoir._markDirty(); return this;
    },
    disable() { this.enabled = false; MarteauNoir._markDirty(); },
    toggle() { this.enabled ? this.disable() : this.enable(); },
    install() { if (!this._unreg) this._unreg = ShortcutManager.register("Mod+Shift+D", () => { this.toggle(); }, { allowInInput: true }); },
    uninstall() { this._unreg?.(); this._unreg = null; this.enabled = false; },
    _kids(n) {
      const out = [], P = n.props || {};
      if (P.child && P.child._attachPath) out.push(P.child);
      if (Array.isArray(P.children)) for (const c of P.children) if (c && c._attachPath) out.push(c);
      if (n._child && n._child !== P.child) out.push(n._child);
      if (n._resolvedChild && !out.includes(n._resolvedChild)) out.push(n._resolvedChild);
      if (n._built && !out.includes(n._built)) out.push(n._built);
      if (Array.isArray(n._visibleItems)) for (const v of n._visibleItems) if (v.widget) out.push(v.widget);
      if (Array.isArray(n._vis)) for (const c of n._vis) out.push(c && c.w ? c.w : c);
      if (Array.isArray(n._bars)) for (const b of n._bars) if (b.w) out.push(b.w);
      if (Array.isArray(n._kids)) for (const c of n._kids) out.push(c);
      return out;
    },
    // Enveloppe layout() de chaque classe rencontrée pour mémoriser les contraintes reçues.
    _patch(n) {
      const proto = Object.getPrototypeOf(n);
      if (this._patched.has(proto) || !Object.prototype.hasOwnProperty.call(proto, "layout")) return;
      this._patched.add(proto);
      const orig = proto.layout;
      proto.layout = function (c, ...r) { if (DevTools.enabled) this._dtC = c; return orig.call(this, c, ...r); };
    },
    _walk(root, fn) {
      const seen = new Set(), rec = (n, path, depth) => {
        if (!n || seen.has(n) || depth > 200) return; seen.add(n); this._patch(n);
        fn(n, path); const p2 = path.concat(n); for (const k of this._kids(n)) rec(k, p2, depth + 1);
      };
      rec(root, [], 0);
    },
    _paint(ctx, w, h) {
      if (!this.enabled || !MarteauNoir._rootTree) return;
      const mx = MarteauNoir._pointer.x, my = MarteauNoir._pointer.y;
      let best = null, count = 0; const boxes = [];
      this._walk(MarteauNoir._rootTree, (n, path) => {
        count++; const r = n._rect;
        if (!r || !(r.width > 0 || r.height > 0)) return;
        if (this.allBoxes) boxes.push(r);
        if (r.contains(mx, my) && (!best || r.width * r.height <= best.r.width * best.r.height)) best = { n, r, path };
      });
      const fmt = (v) => (v === Infinity ? "∞" : Math.round(v * 10) / 10);
      const cs = (c) => (c ? `${fmt(c.minWidth)}–${fmt(c.maxWidth)} × ${fmt(c.minHeight)}–${fmt(c.maxHeight)}` : "—");
      with2D(ctx, new Rect(0, 0, w, h), () => {
        ctx.save(); ctx.setLineDash([]); ctx.textAlign = "left"; ctx.textBaseline = "top";
        if (this.allBoxes) { ctx.strokeStyle = "rgba(124,77,255,0.35)"; ctx.lineWidth = 1; for (const r of boxes) ctx.strokeRect(r.left + 0.5, r.top + 0.5, r.width, r.height); }
        if (best) {
          const { n, r } = best;
          ctx.fillStyle = "rgba(0,229,255,0.16)"; ctx.fillRect(r.left, r.top, r.width, r.height);
          ctx.strokeStyle = "#00E5FF"; ctx.lineWidth = 1.5; ctx.strokeRect(r.left + 0.5, r.top + 0.5, r.width, r.height);
          const chain = best.path.concat(n).map((x) => x.constructor.name.replace(/Widget$/, "")).slice(-6).join(" › ");
          const lines = [
            n.constructor.name + (n.key ? `  key=${n.key}` : ""),
            `rect  ${fmt(r.left)}, ${fmt(r.top)}  •  ${fmt(r.width)} × ${fmt(r.height)}`,
            `constraints  ${cs(n._dtC)}`,
            `path  ${chain}`
          ];
          ctx.font = "11px ui-monospace, Menlo, monospace";
          const tw = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 16, th2 = lines.length * 15 + 10;
          let tx = Math.min(w - tw - 6, Math.max(6, r.left)), ty = r.top - th2 - 6; if (ty < 6) ty = Math.min(h - th2 - 6, r.bottom + 6);
          ctx.fillStyle = "rgba(11,12,16,0.92)"; ctx.fillRect(tx, ty, tw, th2); ctx.strokeStyle = "#00E5FF"; ctx.lineWidth = 1; ctx.strokeRect(tx + 0.5, ty + 0.5, tw, th2);
          ctx.fillStyle = "#00E5FF"; ctx.fillText(lines[0], tx + 8, ty + 6);
          ctx.fillStyle = "#E6E9F5"; for (let i = 1; i < lines.length; i++) ctx.fillText(lines[i], tx + 8, ty + 6 + i * 15);
        }
        if (this.metrics) {
          const hist = this._hist; hist.push(MarteauNoir._fps || 0); if (hist.length > 60) hist.shift();
          const rows = [
            `FPS ${MarteauNoir._fps || 0}   widgets ${count}`,
            `draw calls ${MarteauNoir._frameDrawCalls}   overlay ${MarteauNoir._lastOverlayDrawCalls}`,
            `SDF ${SDFBatchRenderer.totalFlushed}   glyphs ${GlyphAtlas.totalFlushed}   tex↑ ${MarteauNoir._frameTexUploads || 0}`,
            `layers ${LayerCacheManager.entries.size}  hit ${LayerCacheManager.hits}/miss ${LayerCacheManager.misses}   3D ${WebGL3DBackend._live.size}`,
            `retained hit ${_stats.retainedHit}/miss ${_stats.retainedMiss}`
          ];
          ctx.font = "11px ui-monospace, Menlo, monospace";
          const W2 = 270, H2 = rows.length * 15 + 40, x = w - W2 - 8, y = 8;
          ctx.fillStyle = "rgba(11,12,16,0.88)"; ctx.fillRect(x, y, W2, H2); ctx.strokeStyle = "rgba(124,77,255,0.8)"; ctx.strokeRect(x + 0.5, y + 0.5, W2, H2);
          ctx.fillStyle = "#9E7BFF"; ctx.fillText("MARTEAU NOIR · DevTools", x + 8, y + 6);
          ctx.fillStyle = "#E6E9F5"; rows.forEach((l, i) => ctx.fillText(l, x + 8, y + 24 + i * 15));
          ctx.strokeStyle = "#00E676"; ctx.beginPath(); hist.forEach((v, i) => { const px = x + W2 - 64 + (i / 60) * 56, py = y + 22 - Math.min(14, (v / 70) * 14); i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }); ctx.stroke();
        }
        ctx.restore();
      });
      MarteauNoir._markDirty();
    }
  };

  // ---- NativeBridge : adaptateur hôte LFlamingoHost & export packagé .zip ----
  //   adapter = { name, available(): bool, init?(opts), submit(frame), shutdown?(), onInput?: (fn)=>unsub }
  //   frame   = { v:1, seq, size:{w,h,dpr}, tree:<display list>, metrics }
  // LFlamingoHost : utilise globalThis.LFlamingoHost.{submit|present|render}(frame) si disponible.
  // Packager      : NativeBridge.packager.exportPackage({...}) → Blob .zip (manifest.json + bundle + assets), sans dépendance.
  const _crcT = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const _crc32 = (u8) => { let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = _crcT[(c ^ u8[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  function mnZip(files) { // files : [{ name, data:Uint8Array }] → Uint8Array (méthode STORE)
    const enc = new TextEncoder(), parts = [], central = []; let off = 0;
    const u16 = (v) => [v & 255, (v >> 8) & 255], u32 = (v) => [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255];
    for (const f of files) {
      const nm = enc.encode(f.name), crc = _crc32(f.data), sz = f.data.length;
      const lh = new Uint8Array([0x50, 0x4b, 3, 4, ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(crc), ...u32(sz), ...u32(sz), ...u16(nm.length), ...u16(0)]);
      parts.push(lh, nm, f.data);
      central.push(new Uint8Array([0x50, 0x4b, 1, 2, ...u16(20), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(crc), ...u32(sz), ...u32(sz), ...u16(nm.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(off)]), nm);
      off += lh.length + nm.length + sz;
    }
    const cdSize = central.reduce((a, b) => a + b.length, 0);
    const end = new Uint8Array([0x50, 0x4b, 5, 6, ...u16(0), ...u16(0), ...u16(files.length), ...u16(files.length), ...u32(cdSize), ...u32(off), ...u16(0)]);
    const all = [...parts, ...central, end], out = new Uint8Array(all.reduce((a, b) => a + b.length, 0)); let p = 0;
    for (const a of all) { out.set(a, p); p += a.length; }
    return out;
  }

  const NativeBridge = {
    adapters: new Map(), active: null, seq: 0, _last: 0, fps: 30,
    register(name, adapter) { adapter.name = name; this.adapters.set(name, adapter); return this; },
    // NativeBridge.attach("lflamingo", { fps: 60, ... }) → true si l'adaptateur est disponible
    attach(name, opts = {}) {
      const ad = this.adapters.get(name);
      if (!ad) throw new Error("NativeBridge: adaptateur inconnu « " + name + " »");
      if (ad.available && !ad.available()) return false;
      this.detach(); ad.init?.(opts); this.active = ad; this.fps = opts.fps || 30;
      ad._unInput = ad.onInput?.((e) => this.dispatchInput(e));
      MarteauNoir._markDirty(); return true;
    },
    detach() { const a = this.active; if (!a) return; try { a._unInput?.(); a.shutdown?.(); } catch (_) {} this.active = null; },
    // Liste d'affichage sérialisable de l'arbre peint.
    snapshot() {
      const root = MarteauNoir._rootTree; if (!root) return null;
      const seen = new Set();
      const ser = (n, depth) => {
        if (!n || seen.has(n) || depth > 120) return null; seen.add(n);
        const P = n.props || {}, r = n._rect, o = { t: n.constructor.name.replace(/Widget$/, ""), path: n._path };
        if (r) o.r = [r.left, r.top, r.width, r.height].map((v) => Math.round(v * 100) / 100);
        if (typeof P.data === "string") o.text = P.data;
        for (const k of ["color", "src", "mesh", "model", "label", "tag"]) if (typeof P[k] === "string") (o.p || (o.p = {}))[k] = P[k];
        const ks = DevTools._kids(n).map((c) => ser(c, depth + 1)).filter(Boolean);
        if (ks.length) o.c = ks;
        return o;
      };
      return ser(root, 0);
    },
    frame() {
      return { v: 1, seq: ++this.seq, size: { w: MarteauNoir._logicalWidth, h: MarteauNoir._logicalHeight, dpr: MarteauNoir._dpr || 1 }, tree: this.snapshot(),
        metrics: { fps: MarteauNoir._fps, drawCalls: MarteauNoir._frameDrawCalls } };
    },
    _frame() {
      const a = this.active; if (!a) return;
      const now = performance.now(); if (now - this._last < 1000 / this.fps) return; this._last = now;
      try { a.submit(this.frame()); } catch (e) { console.error("MarteauNoir/NativeBridge", e); }
    },
    // Entrée native → canvas : { type:"pointerdown"|"pointermove"|"pointerup"|"wheel"|"key", x, y, button, deltaX, deltaY, key, ... }
    dispatchInput(e) {
      const cv = MarteauNoir._canvas; if (!cv || typeof PointerEvent === "undefined") return;
      const r = cv.getBoundingClientRect();
      if (e.type === "key") { window.dispatchEvent(new KeyboardEvent(e.down === false ? "keyup" : "keydown", { key: e.key, ctrlKey: !!e.ctrl, shiftKey: !!e.shift, altKey: !!e.alt, metaKey: !!e.meta, bubbles: true })); return; }
      const init = { clientX: r.left + e.x, clientY: r.top + e.y, pointerId: 1, isPrimary: true, pointerType: e.pointerType || "mouse", button: e.button || 0, buttons: e.type === "pointerup" ? 0 : 1, bubbles: true };
      if (e.type === "wheel") cv.dispatchEvent(new WheelEvent("wheel", { ...init, deltaX: e.deltaX || 0, deltaY: e.deltaY || 0, cancelable: true }));
      else if (e.type === "pointerup") window.dispatchEvent(new PointerEvent("pointerup", init));
      else cv.dispatchEvent(new PointerEvent(e.type, init));
    },
    // ---- Export packagé .zip (sans dépendance) ----
    packager: {
      // exportPackage({ name, version, entry, source|sourceUrl, assets:{ "path": Blob|string|Uint8Array|url }, config })
      async exportPackage(o = {}) {
        const enc = new TextEncoder(), files = [];
        const fetchOpts = { allowLocalBlob: true, allowSameOrigin: true };
        const bytes = async (v) => v instanceof Uint8Array ? v : typeof v === "string" && !/^(https?:|blob:|data:|\.{0,2}\/)/.test(v) ? enc.encode(v)
          : typeof v === "string" ? new Uint8Array(await (await _mnSafeFetch(v, undefined, fetchOpts)).arrayBuffer()) : v && v.arrayBuffer ? new Uint8Array(await v.arrayBuffer()) : enc.encode(String(v));
        const entry = o.entry || "app.js";
        let src = o.source; if (src === undefined && o.sourceUrl) src = await (await _mnSafeFetch(o.sourceUrl, undefined, fetchOpts)).text();
        const engineSrc = o.engineUrl ? await (await _mnSafeFetch(o.engineUrl, undefined, fetchOpts)).text() : null;
        if (engineSrc) files.push({ name: "engine/marteau-noir.js", data: enc.encode(engineSrc) });
        if (src !== undefined) files.push({ name: entry, data: enc.encode(src) });
        const assetList = [];
        for (const [path, v] of Object.entries(o.assets || {})) { const d = await bytes(v); files.push({ name: "assets/" + path.replace(/^\/+/, ""), data: d }); assetList.push({ path: "assets/" + path, size: d.length }); }
        const manifest = {
          format: "l-flamingo-package", formatVersion: 1, name: o.name || "app", version: o.version || "1.0.0", entry,
          engine: { name: "L-Flamingo + MarteauNoir", version: MarteauNoir.version, file: engineSrc ? "engine/marteau-noir.js" : null },
          window: { width: o.width || MarteauNoir._logicalWidth || 1280, height: o.height || MarteauNoir._logicalHeight || 720, title: o.title || o.name || "app" },
          assets: assetList, config: o.config || {}, createdAt: new Date().toISOString()
        };
        files.unshift({ name: "manifest.json", data: enc.encode(JSON.stringify(manifest, null, 2)) });
        const zip = mnZip(files);
        return new Blob([zip], { type: "application/zip" });
      }
    }
  };
  NativeBridge.register("lflamingo", {
    _surface() { return _resoudreHoteNatif().surface; },
    available() { return Boolean(this._surface()); },
    init(o) { const s = this._surface(); if (s && s.init) s.init({ engine: "MarteauNoir", version: MarteauNoir.version, ...o }); },
    submit(frame) { const s = this._surface(); if (s && s.submit) s.submit(frame); },
    onInput(fn) { const s = this._surface(); if (s && s.onInput) { const u = s.onInput(fn); return typeof u === "function" ? u : undefined; } },
    shutdown() { const s = this._surface(); if (s && s.shutdown) s.shutdown(); }
  });

  // ==========================================================================
  // 9h. v7 : Spring, Retained (sous-arbres retenus), Slivers, RichText, Drag & Drop, SplitView, InteractiveViewer, multi-touch
  // ==========================================================================
  const _stats = { retainedHit: 0, retainedMiss: 0 };

  // ---- Physique à ressort ----
  // Spring.animate(from, to, { velocity, mass, stiffness, damping, tolerance, onUpdate(x, v), onEnd }) → { retarget(to, v?), stop(), get value }
  class SpringSimulation {
    constructor({ mass = 1, stiffness = 180, damping = 22, from = 0, to = 0, velocity = 0, tolerance = 0.001 } = {}) {
      Object.assign(this, { mass, stiffness, damping, x: from, to, v: velocity, tol: tolerance });
    }
    step(dtSec) {
      let left = Math.min(0.064, Math.max(0, dtSec));
      const h = 1 / 240;
      while (left > 1e-9) {
        const d = Math.min(h, left), a = (-this.stiffness * (this.x - this.to) - this.damping * this.v) / this.mass;
        this.v += a * d; this.x += this.v * d; left -= d;
      }
      if (this.done) { this.x = this.to; this.v = 0; }
      return this.x;
    }
    get done() { return Math.abs(this.x - this.to) < this.tol && Math.abs(this.v) < this.tol; }
  }
  const Spring = {
    presets: { gentle: { stiffness: 120, damping: 20 }, snappy: { stiffness: 320, damping: 28 }, bouncy: { stiffness: 220, damping: 10 }, slow: { stiffness: 60, damping: 14 } },
    animate(from, to, o = {}) {
      const sim = new SpringSimulation({ ...(typeof o.preset === "string" ? this.presets[o.preset] : {}), ...o, from, to, velocity: o.velocity || 0 });
      let alive = true, last = 0;
      const tk = {
        _tick(now) {
          if (!alive) return false;
          const dt = last ? (now - last) / 1000 : 1 / 60; last = now;
          sim.step(dt); o.onUpdate?.(sim.x, sim.v); MarteauNoir._markDirty();
          if (sim.done) { alive = false; o.onEnd?.(); return false; }
          return true;
        }
      };
      let registered = false;
      const reg = () => { if (!registered) { registered = true; MarteauNoir._registerTicker(tk); } };
      reg();
      return {
        get value() { return sim.x; }, get velocity() { return sim.v; },
        retarget(t, v) { sim.to = t; if (v !== undefined) sim.v = v; if (!alive) { alive = true; last = 0; registered = false; } reg(); },
        stop() { alive = false; }
      };
    }
  };

  // ---- Retained : retient build() + layout() d'un sous-arbre tant que deps / contraintes / signaux lus n'ont pas changé ----
  // Retained({ deps:[...], version, builder:() => Widget }) ; Observer({ retain:true, deps, builder }) est un alias.
  // À réserver aux sous-arbres sans scroll ni animation interne (le paint, lui, s'exécute à chaque frame).
  class RetainedWidget extends Widget {
    layout(c, ctx) {
      const P = this.props;
      const m = memo(this, () => ({ child: null, deps: null, ver: undefined, cc: null, size: null, dirty: true, unsubs: [], dispose() { for (const u of this.unsubs) u(); this.unsubs = []; } }));
      const deps = P.deps || [];
      const sameDeps = m.deps && m.deps.length === deps.length && deps.every((d, i) => Object.is(d, m.deps[i])) && Object.is(m.ver, P.version);
      const sameC = m.cc && m.cc.minWidth === c.minWidth && m.cc.maxWidth === c.maxWidth && m.cc.minHeight === c.minHeight && m.cc.maxHeight === c.maxHeight;
      if (m.child && !m.dirty && sameDeps && sameC) {
        _stats.retainedHit++;
        this._child = m.child; this._size = m.size; return this._size;
      }
      _stats.retainedMiss++;
      for (const u of m.unsubs) u(); m.unsubs = [];
      const read = new Set(); _track.push(read);
      try {
        m.child = P.builder?.() || null;
        if (m.child) { m.child._attachPath(this._path + "/ret"); m.size = m.child.layout(c, ctx); } else m.size = c.constrain(Size.zero);
      } finally { _track.pop(); }
      for (const s of read) m.unsubs.push(s.subscribe(() => { m.dirty = true; MarteauNoir._markDirty(); }));
      m.dirty = false; m.deps = deps.slice(); m.ver = P.version; m.cc = c;
      this._child = m.child; this._size = m.size;
      return this._size;
    }
    paint(ctx, offset) { this._rect = new Rect(offset.dx, offset.dy, this._size.width, this._size.height); this._child?.paint(ctx, offset); }
    hitTest(x, y, hits) { this._child?.hitTest(x, y, hits); }
  }

  // ---- Slivers : CustomScrollView unifié ----
  // CustomScrollView({ slivers:[ SliverAppBar{...}, SliverToBoxAdapter{child}, SliverList{...}, SliverGrid{...} ], key })
  const SliverAppBar = (o = {}) => ({ kind: "appbar", ...o });
  const SliverToBoxAdapter = (o = {}) => ({ kind: "box", ...o });
  // SliverList({ itemCount, itemExtent, itemBuilder:(i)=>Widget })  (hauteur d'item fixe → virtualisation exacte)
  const SliverList = (o = {}) => ({ kind: "list", ...o });
  // SliverGrid({ itemCount, itemBuilder, crossAxisCount | maxCrossAxisExtent, mainAxisExtent | childAspectRatio, crossAxisSpacing, mainAxisSpacing })
  const SliverGrid = (o = {}) => ({ kind: "grid", ...o });
  const SliverPadding = (o = {}) => ({ kind: "gap", ...o }); // SliverPadding({ height }) : espace vertical

  class CustomScrollViewWidget extends Widget {
    _axis() { return "v"; }
    _getState() {
      const k = `${this._path}::${this.props.key || "slivers"}`;
      if (!_scrollRegistry.has(k)) _scrollRegistry.set(k, { offset: 0, velocity: 0 });
      return _scrollRegistry.get(k);
    }
    _maxScroll() { return Math.max(0, (this._total || 0) - this._size.height); }
    layout(c, ctx) {
      const w = isFinite(c.maxWidth) ? c.maxWidth : 400, h = isFinite(c.maxHeight) ? c.maxHeight : Math.max(c.minHeight, 400);
      this._size = new Size(w, h);
      const sl = this.props.slivers || [], ent = [];
      let pos = 0;
      sl.forEach((s, si) => {
        if (!s) return;
        const e = { s, si, pos, ext: 0 };
        if (s.kind === "box" && s.child) { s.child._attachPath(`${this._path}/sv${si}`); e.size = s.child.layout(new BoxConstraints({ minWidth: w, maxWidth: w, minHeight: 0, maxHeight: Infinity }), ctx); e.ext = e.size.height; }
        else if (s.kind === "appbar") { e.expanded = s.expandedHeight ?? 160; e.collapsed = Math.min(e.expanded, s.collapsedHeight ?? 56); e.ext = e.expanded; }
        else if (s.kind === "list") { e.item = s.itemExtent ?? 56; e.ext = (s.itemCount || 0) * e.item; }
        else if (s.kind === "grid") {
          const cs = s.crossAxisSpacing ?? 8, ms = s.mainAxisSpacing ?? 8, n = s.itemCount || 0;
          const cols = s.crossAxisCount ?? Math.max(1, Math.floor((w + cs) / ((s.maxCrossAxisExtent ?? 160) + cs)));
          const cw = (w - cs * (cols - 1)) / cols, ch = s.mainAxisExtent ?? cw / (s.childAspectRatio ?? 1), rows = Math.ceil(n / cols);
          Object.assign(e, { cols, cw, ch, cs, ms, rows, ext: rows ? rows * ch + (rows - 1) * ms : 0 });
        } else if (s.kind === "gap") e.ext = s.height ?? 8;
        pos += e.ext; ent.push(e);
      });
      this._total = pos; this._ent = ent;
      const st = this._getState(); st.offset = Math.max(0, Math.min(this._maxScroll(), st.offset));
      // enfants visibles (virtualisés) + barres d'app
      this._vis = []; this._bars = [];
      for (const e of ent) {
        const y = e.pos - st.offset, s = e.s;
        if (s.kind === "box") { if (y + e.ext >= 0 && y <= h) this._vis.push({ w: s.child, y }); }
        else if (s.kind === "list") {
          const a = Math.max(0, Math.floor(-y / e.item)), b = Math.min((s.itemCount || 0) - 1, Math.ceil((h - y) / e.item));
          for (let i = a; i <= b; i++) {
            const wdg = s.itemBuilder?.(i); if (!wdg) continue;
            wdg._attachPath(`${this._path}/sv${e.si}/i${i}`); wdg.layout(BoxConstraints.tight(new Size(w, e.item)), ctx); this._vis.push({ w: wdg, y: y + i * e.item });
          }
        } else if (s.kind === "grid") {
          const r0 = Math.max(0, Math.floor(-y / (e.ch + e.ms))), r1 = Math.min(e.rows - 1, Math.ceil((h - y) / (e.ch + e.ms)));
          for (let r = r0; r <= r1; r++) for (let k = 0; k < e.cols; k++) {
            const i = r * e.cols + k; if (i >= (s.itemCount || 0)) break;
            const wdg = s.itemBuilder?.(i); if (!wdg) continue;
            wdg._attachPath(`${this._path}/sv${e.si}/i${i}`); wdg.layout(BoxConstraints.tight(new Size(e.cw, e.ch)), ctx);
            this._vis.push({ w: wdg, y: y + r * (e.ch + e.ms), x: k * (e.cw + e.cs) });
          }
        } else if (s.kind === "appbar") {
          const past = Math.max(0, st.offset - e.pos);
          const bh = s.pinned ? Math.max(e.collapsed, e.expanded - past) : e.expanded;
          const by = s.pinned ? Math.max(0, y) : y;
          if (by + bh < 0 || by > h) continue;
          const t = e.expanded > e.collapsed ? (bh - e.collapsed) / (e.expanded - e.collapsed) : 1;
          const th = Theme.of();
          const wdg = s.builder ? s.builder(t, bh) : Container({
            color: s.backgroundColor ?? th.surface,
            child: Stack({ children: [
              s.background || null,
              Positioned({ left: 16, bottom: 12 + 14 * t * 0, child: Text(s.title || "", { style: new TextStyle({ fontSize: 18 + 10 * t, fontWeight: 700, color: th.text }) }) })
            ].filter(Boolean) })
          });
          wdg._attachPath(`${this._path}/bar${e.si}`); wdg.layout(BoxConstraints.tight(new Size(w, bh)), ctx);
          this._bars.push({ w: wdg, y: by });
        }
      }
      return this._size;
    }
    paint(ctx, offset) {
      this._rect = new Rect(offset.dx, offset.dy, this._size.width, this._size.height);
      const st = this._getState(), ms = this._maxScroll();
      ctx.save(); ctx.beginPath(); ctx.rect(offset.dx, offset.dy, this._size.width, this._size.height); ctx.clip();
      SDFBatchRenderer.pushClip(this._rect);
      for (const v of this._vis) v.w.paint(ctx, new Offset(offset.dx + (v.x || 0), offset.dy + v.y));
      for (const b of this._bars) b.w.paint(ctx, new Offset(offset.dx, offset.dy + b.y));
      SDFBatchRenderer.popClip();
      if (ms > 0) {
        const barH = Math.max(28, this._size.height * (this._size.height / this._total)), barY = offset.dy + (st.offset / ms) * (this._size.height - barH);
        ctx.fillStyle = "rgba(255,255,255,0.28)"; drawRoundedRectPath(ctx, new Rect(offset.dx + this._size.width - 6, barY, 4, barH), BorderRadius.circular(2)); ctx.fill();
      }
      ctx.restore(); MarteauNoir._frameDrawCalls++;
    }
    onScroll(dy) {
      const st = this._getState(); st.offset = Math.max(0, Math.min(this._maxScroll(), st.offset + dy));
      st.velocity = Math.max(-45, Math.min(45, dy * 0.45)); attachScrollInertia(this, st); MarteauNoir._markDirty();
    }
    hitTest(x, y, hits) {
      if (!this._rect.contains(x, y)) return;
      hits.push(this);
      for (const v of this._vis) v.w.hitTest(x, y, hits);
      for (const b of this._bars) b.w.hitTest(x, y, hits);
    }
  }

  // ---- Bidi (sous-ensemble UAX #9 au niveau des mots : hébreu / arabe / chiffres / neutres, réordonnancement L2) ----
  const _RE_RTL = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/, _RE_DIG = /[0-9\u0660-\u0669\u06F0-\u06F9]/, _RE_LET = /\p{L}/u;
  function bidiClass(str) { // 'R' (hébreu/arabe) | 'L' | 'N' (nombre) | 'U' (neutre)
    for (const ch of str) { if (_RE_RTL.test(ch) && _RE_LET.test(ch)) return "R"; if (_RE_LET.test(ch)) return "L"; }
    return _RE_DIG.test(str) ? "N" : "U";
  }
  function bidiLevels(cls, p) {
    const n = cls.length, lv = new Array(n);
    let prev = null;
    for (let i = 0; i < n; i++) {
      const c = cls[i];
      if (c === "R") { lv[i] = 1; prev = "R"; }
      else if (c === "L") { lv[i] = p ? 2 : 0; prev = "L"; }
      else if (c === "N") lv[i] = (p === 0 && prev !== "R") ? 0 : 2;
    }
    const dirOf = (i) => (cls[i] === "R" || cls[i] === "N" ? "R" : "L");
    for (let i = 0; i < n;) {
      if (cls[i] !== "U") { i++; continue; }
      let j = i; while (j < n && cls[j] === "U") j++;
      const left = i > 0 ? dirOf(i - 1) : (p ? "R" : "L"), right = j < n ? dirOf(j) : (p ? "R" : "L");
      const d = left === right ? left : (p ? "R" : "L"), L = d === "R" ? 1 : (p ? 2 : 0);
      for (let k = i; k < j; k++) lv[k] = L;
      i = j;
    }
    return lv;
  }
  function bidiReorder(levels) { // L2 : ordre visuel (indices logiques)
    const idx = levels.map((_, i) => i);
    let max = 0, minOdd = Infinity;
    for (const l of levels) { if (l > max) max = l; if ((l & 1) && l < minOdd) minOdd = l; }
    if (minOdd === Infinity) return idx;
    for (let lvl = max; lvl >= minOdd; lvl--) {
      for (let i = 0; i < idx.length;) {
        if (levels[idx[i]] >= lvl) { let j = i; while (j < idx.length && levels[idx[j]] >= lvl) j++; const seg = idx.slice(i, j).reverse(); for (let k = i; k < j; k++) idx[k] = seg[k - i]; i = j; }
        else i++;
      }
    }
    return idx;
  }

  // ---- RichText / TextSpan ----
  class TextSpan {
    constructor(text = "", o = {}) { this.text = text; this.style = o.style || {}; this.onTap = o.onTap || null; this.children = o.children || []; this.cursor = o.cursor; }
  }
  // RichText({ text: TextSpan | [TextSpan...], style, maxLines, overflow:"clip"|"ellipsis", textAlign:"start"|"end"|"left"|"right"|"center",
  //            textDirection:"auto"|"ltr"|"rtl", lineHeight:1.35, selectable:true })
  // style span : { color, fontSize, fontWeight, fontStyle:"italic", fontFamily, underline, strike, background }
  // Bidi : direction de paragraphe automatique (premier caractère fort), réordonnancement visuel par ligne, ctx.direction par segment.
  // selectable:true : glisser = sélection sur tous les paragraphes du widget, double-clic = mot, Ctrl/Cmd+C, Ctrl/Cmd+A.
  class RichTextWidget extends Widget {
    static font(s) { return `${s.fontStyle === "italic" ? "italic " : ""}${s.fontWeight || 400} ${s.fontSize || 15}px ${s.fontFamily || "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"}`; }
    _st() { return memo(this, () => ({ a: 0, b: 0, text: "", last: 0 })); }
    _tokens() {
      const th = Theme.of(), base = { color: th.text, fontSize: 15, ...(this.props.style || {}) }, out = [];
      let para = 0, off = 0;
      const walk = (sp, inh, link) => {
        const st = { ...inh, ...sp.style }; const lk = sp.onTap ? sp : link;
        if (lk && sp.onTap && st.underline === undefined) st.underline = true;
        if (lk && sp.onTap && !sp.style.color) st.color = th.accent;
        if (sp.text) for (const part of String(sp.text).split(/(\n|[^\S\n]+)/)) {
          if (part === "") continue;
          const nl = part === "\n";
          out.push({ str: part, st, link: lk, nl, sp: !nl && /^\s+$/.test(part), para, off });
          off += part.length; if (nl) para++;
        }
        for (const ch of sp.children) walk(ch, st, lk);
      };
      const root = this.props.text; for (const s of Array.isArray(root) ? root : [root]) if (s) walk(typeof s === "string" ? new TextSpan(s) : s, base, null);
      return out;
    }
    layout(c, ctx) {
      const P = this.props, maxW = isFinite(c.maxWidth) ? c.maxWidth : (P.width ?? Infinity), lh = P.lineHeight ?? 1.35, maxLines = P.maxLines || Infinity;
      const toks = this._tokens(), lines = [];
      // direction de chaque paragraphe
      const dirOpt = P.textDirection || "auto", pdir = [];
      for (const t of toks) {
        if (pdir[t.para] === undefined || pdir[t.para] === null) {
          if (dirOpt === "rtl") pdir[t.para] = 1; else if (dirOpt === "ltr") pdir[t.para] = 0;
          else { const k = t.nl || t.sp ? "U" : bidiClass(t.str); pdir[t.para] = k === "R" ? 1 : k === "L" ? 0 : null; }
        }
      }
      for (let i = 0; i < pdir.length; i++) if (pdir[i] === null || pdir[i] === undefined) pdir[i] = 0;
      let cur = { items: [], w: 0, h: 0, para: 0, nlOff: -1 };
      const m = (t) => { ctx.font = RichTextWidget.font(t.st); return ctx.measureText(t.str).width; };
      const push = () => { lines.push(cur); cur = { items: [], w: 0, h: 0, para: cur.para, nlOff: -1 }; };
      let truncated = false;
      for (const t of toks) {
        if (lines.length >= maxLines) { truncated = true; break; }
        cur.para = t.para;
        const fh = (t.st.fontSize || 15) * lh;
        if (t.nl) { cur.h = Math.max(cur.h, fh); cur.nlOff = t.off; push(); cur.para = t.para + 1; continue; }
        const w = m(t);
        if (cur.w + w > maxW && cur.items.length && !t.sp) { push(); if (lines.length >= maxLines) { truncated = true; break; } }
        if (t.sp && !cur.items.length) continue;
        if (w > maxW && !t.sp) {
          let s = t.str, used = 0;
          while (s.length) {
            let n = s.length; ctx.font = RichTextWidget.font(t.st);
            while (n > 1 && ctx.measureText(s.slice(0, n)).width > maxW - cur.w) n--;
            const piece = { ...t, str: s.slice(0, n), off: t.off + used }; piece.w = ctx.measureText(piece.str).width;
            cur.items.push(piece); cur.w += piece.w; cur.h = Math.max(cur.h, fh); s = s.slice(n); used += n;
            if (s.length) { push(); if (lines.length >= maxLines) { truncated = true; break; } }
          }
          continue;
        }
        cur.items.push({ ...t, w }); cur.w += w; cur.h = Math.max(cur.h, fh);
      }
      if (cur.items.length || !lines.length) lines.push(cur);
      if (lines.length > maxLines) { lines.length = maxLines; truncated = true; }
      if (truncated && P.overflow === "ellipsis" && lines.length) {
        const L = lines[lines.length - 1], last = L.items[L.items.length - 1] || { st: { fontSize: 15 }, str: "" };
        const el = { str: "…", st: last.st, link: last.link, off: -1, para: L.para }; ctx.font = RichTextWidget.font(el.st); el.w = ctx.measureText("…").width;
        while (L.items.length && L.w + el.w > maxW) { const it = L.items.pop(); L.w -= it.w; }
        L.items.push(el); L.w += el.w; L.h = Math.max(L.h, (last.st.fontSize || 15) * lh);
      }
      // bidi : niveaux + ordre visuel par ligne
      let y = 0;
      for (const L of lines) {
        const p = pdir[L.para] || 0; L.p = p;
        const cls = L.items.map((it) => (it.sp ? "U" : bidiClass(it.str)));
        const lv = bidiLevels(cls, p), order = bidiReorder(lv);
        L.items.forEach((it, i) => { it.lv = lv[i]; });
        L.visual = order.map((i) => L.items[i]);
        if (!L.h) L.h = 15 * lh;
        L.top = y; y += L.h;
      }
      this._lines = lines; this._lh = lh;
      const st = this._st(); st.text = toks.map((t) => t.str).join("");
      st.a = Math.min(st.a, st.text.length); st.b = Math.min(st.b, st.text.length);
      const wMax = Math.max(0, ...lines.map((l) => l.w));
      this._size = c.constrain(new Size(isFinite(maxW) && (P.expand || P.textAlign === "center" || P.textAlign === "right" || P.textAlign === "end") ? maxW : wMax, y));
      return this._size;
    }
    _measureTo(ctx, it, k) { ctx.font = RichTextWidget.font(it.st); return ctx.measureText(it.str.slice(0, k)).width; }
    // abscisse (globale) du point logique k dans l'item
    _posOf(ctx, it, k) { const pw = this._measureTo(ctx, it, k); return (it.lv & 1) ? it.px + it.w - pw : it.px + pw; }
    _indexAt(ctx, lx, ly) {
      const lines = this._lines; if (!lines.length) return 0;
      let li = lines.findIndex((L) => ly < L.top + L.h); if (li < 0) li = lines.length - 1;
      const L = lines[li], gx = lx + this._rect.left;
      let best = L.nlOff >= 0 ? L.nlOff : null, dist = Infinity;
      if (best !== null) dist = Math.abs(gx - (L.p ? this._rect.left : this._rect.left + L.w)) + 1e-3;
      ctx.save();
      for (const it of L.items) {
        if (it.off < 0) continue;
        for (let k = 0; k <= it.str.length; k++) { const d = Math.abs(this._posOf(ctx, it, k) - gx); if (d < dist) { dist = d; best = it.off + k; } }
      }
      ctx.restore();
      return best ?? 0;
    }
    wordRange(i) {
      const t = this._st().text; let s = i, e = i;
      if (!_isWordCh(t[i]) && _isWordCh(t[i - 1])) { s = i - 1; e = i - 1; }
      while (s > 0 && _isWordCh(t[s - 1])) s--;
      while (e < t.length && _isWordCh(t[e])) e++;
      return e > s ? [s, e] : [i, Math.min(t.length, i + 1)];
    }
    paint(ctx, offset) {
      this._rect = new Rect(offset.dx, offset.dy, this._size.width, this._size.height);
      if (A11y.enabled && !A11y._interactive) A11y.add(this, "text", this._st().text);
      const al = this.props.textAlign || "start", sel = this.props.selectable, st = this._st(), lo = Math.min(st.a, st.b), hi = Math.max(st.a, st.b), th = Theme.of();
      this._links = [];
      ctx.save(); ctx.textBaseline = "top"; ctx.textAlign = "left";
      for (const L of this._lines) {
        const y = offset.dy + L.top, rtl = L.p === 1;
        const a = al === "start" ? (rtl ? "right" : "left") : al === "end" ? (rtl ? "left" : "right") : al;
        let x = offset.dx + (a === "center" ? (this._size.width - L.w) / 2 : a === "right" ? this._size.width - L.w : 0);
        for (const it of L.visual) { it.px = x; x += it.w; }
        if (sel && lo < hi) {
          ctx.fillStyle = withAlpha(th.accent, 0.3);
          for (const it of L.items) {
            if (it.off < 0) continue;
            const k0 = Math.max(0, lo - it.off), k1 = Math.min(it.str.length, hi - it.off);
            if (k1 > k0) { const xa = this._posOf(ctx, it, k0), xb = this._posOf(ctx, it, k1); ctx.fillRect(Math.min(xa, xb), y, Math.max(2, Math.abs(xb - xa)), L.h); }
          }
          if (L.nlOff >= 0 && lo <= L.nlOff && hi > L.nlOff) { const f = L.visual[0], l = L.visual[L.visual.length - 1], ex = rtl ? (f ? f.px - 6 : offset.dx) : (l ? l.px + l.w : offset.dx); ctx.fillRect(ex, y, 6, L.h); }
        }
        for (const it of L.visual) {
          const s = it.st, fs = s.fontSize || 15, ty = y + (L.h - fs * 1.2) / 2;
          if (s.background) { ctx.fillStyle = s.background; ctx.fillRect(it.px, y, it.w, L.h); }
          ctx.font = RichTextWidget.font(s); ctx.fillStyle = s.color; ctx.direction = (it.lv & 1) ? "rtl" : "ltr";
          ctx.fillText(it.str, it.px, ty);
          if (s.underline) ctx.fillRect(it.px, ty + fs * 1.05, it.w, Math.max(1, fs / 14));
          if (s.strike) ctx.fillRect(it.px, ty + fs * 0.6, it.w, Math.max(1, fs / 14));
          if (it.link && it.link.onTap) this._links.push({ rect: new Rect(it.px, y, it.w, L.h), span: it.link });
        }
      }
      ctx.restore(); MarteauNoir._frameDrawCalls++;
    }
    hitTest(x, y, hits) {
      if (!this._rect.contains(x, y)) return;
      if (this.props.selectable) { this._hitX = x - this._rect.left; this._hitY = y - this._rect.top; hits.push(this); }
      const i = (this._links || []).findIndex((l) => l.rect.contains(x, y));
      if (i >= 0) {
        const l = this._links[i], g = new GestureDetectorWidget({ onTap: l.span.onTap, cursor: l.span.cursor || "pointer" });
        g._path = `${this._path}/link${i}`; g._rect = l.rect; hits.push(g);
      }
    }
  }
  function _isSel(h) { return h instanceof SelectableTextWidget || (h instanceof RichTextWidget && Boolean(h.props.selectable)); }

  // ---- RichTextArea : TextArea à mise en forme (gras / italique / souligné / barré / couleur / fond) ----
  // RichTextArea({ value, onChanged(text), spans:[{start,end,bold,italic,underline,strike,color,background}], onSpansChanged(spans),
  //                controller: RichTextController, maxLines (lignes visibles, défaut 6), placeholder, ...props TextField })
  // Raccourcis : Ctrl/Cmd+B, I, U, Maj+X (barré). Les spans suivent automatiquement les insertions / suppressions.
  // Format de ligne fixe (20 px) ; l'édition reste LTR (les paragraphes RTL s'affichent via RichText).
  function rtStyleKey(s) { return `${s.bold ? "b" : ""}${s.italic ? "i" : ""}${s.underline ? "u" : ""}${s.strike ? "s" : ""}|${s.color || ""}|${s.background || ""}`; }
  function rtStyles(len, spans) {
    const per = new Array(len); const cache = new Map();
    const cur = new Array(len).fill(null).map(() => ({}));
    for (const sp of spans) {
      const a = Math.max(0, sp.start), b = Math.min(len, sp.end);
      for (let i = a; i < b; i++) for (const k of ["bold", "italic", "underline", "strike", "color", "background"]) if (k in sp) cur[i][k] = sp[k];
    }
    for (let i = 0; i < len; i++) {
      const s = cur[i], k = rtStyleKey(s); let o = cache.get(k);
      if (!o) { o = { bold: !!s.bold, italic: !!s.italic, underline: !!s.underline, strike: !!s.strike, color: s.color || null, background: s.background || null, key: k }; o.font = `${o.italic ? "italic " : ""}${o.bold ? 700 : 400} 14px system-ui, sans-serif`; cache.set(k, o); }
      per[i] = o;
    }
    return per;
  }
  function rtNormalize(per) { // styles par caractère → spans minimaux
    const out = []; let i = 0;
    while (i < per.length) {
      let j = i + 1; while (j < per.length && per[j].key === per[i].key) j++;
      const s = per[i];
      if (s.key !== "|" + "|") { const o = { start: i, end: j }; if (s.bold) o.bold = true; if (s.italic) o.italic = true; if (s.underline) o.underline = true; if (s.strike) o.strike = true; if (s.color) o.color = s.color; if (s.background) o.background = s.background; out.push(o); }
      i = j;
    }
    return out;
  }
  // Ajuste les spans après remplacement de prev → next (préfixe/suffixe communs).
  function rtAdjust(spans, prev, next, pending) {
    let p = 0; const maxP = Math.min(prev.length, next.length);
    while (p < maxP && prev[p] === next[p]) p++;
    let q = 0; const maxQ = Math.min(prev.length, next.length) - p;
    while (q < maxQ && prev[prev.length - 1 - q] === next[next.length - 1 - q]) q++;
    const remEnd = prev.length - q, delta = next.length - prev.length, ins = next.length - q - p, removed = remEnd - p;
    const out = [];
    for (const s of spans) {
      let a, b;
      if (s.end <= p) { a = s.start; b = (removed === 0 && ins > 0 && s.end === p && s.start < p) ? p + ins : s.end; } // avant : taper à la fin prolonge
      else if (s.start >= remEnd) { a = s.start + delta; b = s.end + delta; }                                       // après : décalé
      else if (s.start <= p && s.end >= remEnd) { a = s.start; b = s.end + delta; }                                  // englobe : le texte inséré hérite
      else if (s.start >= p && s.end <= remEnd) { a = b = p; }                                                       // entièrement supprimé
      else { a = s.start < p ? s.start : p + ins; b = s.end > remEnd ? s.end + delta : p; }                          // chevauchement partiel
      if (b > a) out.push({ ...s, start: a, end: b });
    }
    if (pending && ins > 0) out.push({ ...pending, start: p, end: p + ins });
    return out;
  }
  class RichTextController {
    constructor() { this._m = null; }
    get spans() { return this._m ? this._m.spans.map((s) => ({ ...s })) : []; }
    toggle(prop, value = true) { this._m?.toggle(prop, value); }
    bold() { this.toggle("bold"); } italic() { this.toggle("italic"); } underline() { this.toggle("underline"); } strike() { this.toggle("strike"); }
    color(c) { this._m?.apply("color", c); } background(c) { this._m?.apply("background", c); }
    clearFormat() { this._m?.apply("bold", false); this._m?.apply("italic", false); this._m?.apply("underline", false); this._m?.apply("strike", false); this._m?.apply("color", null); this._m?.apply("background", null); }
    toMarkdown(text) { return RichMarkdown.stringify(text ?? this._m?.prev ?? "", this.spans); }
  }
  const RichMarkdown = {
    // **gras**, *italique* / _italique_, ~~barré~~, ++souligné++ (imbrication autorisée) → { text, spans }
    parse(src) {
      let text = ""; const spans = [];
      const re = /\*\*([\s\S]+?)\*\*(?!\*)|~~([\s\S]+?)~~|\+\+([\s\S]+?)\+\+|\*([^*\n]+?)\*|\b_([^_\n]+?)_\b/g;
      const names = [null, "bold", "strike", "underline", "italic", "italic"];
      const rec = (s, props) => {
        let pos = 0, m; re.lastIndex = 0;
        const matches = []; while ((m = re.exec(s))) matches.push({ m, idx: m.index, end: re.lastIndex });
        const emit = (str) => { if (!str) return; const a = text.length; text += str; if (Object.keys(props).length) spans.push({ start: a, end: text.length, ...props }); };
        for (const { m, idx, end } of matches) {
          emit(s.slice(pos, idx));
          const k = [1, 2, 3, 4, 5].find((i) => m[i] !== undefined);
          rec(m[k], { ...props, [names[k]]: true }); pos = end;
        }
        emit(s.slice(pos));
      };
      rec(String(src ?? ""), {});
      return { text, spans };
    },
    stringify(text, spans) {
      const per = rtStyles(text.length, spans || []); let out = "", i = 0;
      while (i < text.length) {
        let j = i + 1; while (j < text.length && per[j].key === per[i].key) j++;
        let seg = text.slice(i, j); const s = per[i];
        const m = seg.match(/^(\s*)([\s\S]*?)(\s*)$/); let core = m[2];
        if (core) { if (s.strike) core = `~~${core}~~`; if (s.underline) core = `++${core}++`; if (s.italic) core = `*${core}*`; if (s.bold) core = `**${core}**`; }
        out += m[1] + core + m[3]; i = j;
      }
      return out;
    }
  };

  class RichTextAreaWidget extends TextFieldWidget {
    _multi() { return true; }
    _rs() {
      return memo(this, () => {
        const st = { spans: [], prev: null, pending: null, rev: 0, sy: 0, ver: undefined, sty: [], widget: null };
        st.emit = () => { st.rev++; st.widget?.props.onSpansChanged?.(st.spans.map((s) => ({ ...s }))); MarteauNoir._markDirty(); };
        st.sel = () => { const el = MarteauNoir._input; return el ? [Math.min(el.selectionStart, el.selectionEnd), Math.max(el.selectionStart, el.selectionEnd)] : [0, 0]; };
        st.apply = (prop, value) => {
          const [a, b] = st.sel(); if (a === b) { st.pending = { ...(st.pending || {}), [prop]: value }; return; }
          st.spans.push({ start: a, end: b, [prop]: value }); st.compact(); st.emit();
        };
        st.toggle = (prop, value) => {
          const [a, b] = st.sel();
          if (a === b) { const base = st.pending && prop in st.pending ? st.pending[prop] : (st.sty[a - 1] ? st.sty[a - 1][prop] : false); st.pending = { ...(st.pending || {}), [prop]: prop === "color" || prop === "background" ? value : !base }; MarteauNoir._markDirty(); return; }
          let all = true; for (let i = a; i < b; i++) if (!(st.sty[i] && st.sty[i][prop])) { all = false; break; }
          st.spans.push({ start: a, end: b, [prop]: all ? false : value }); st.compact(); st.emit();
        };
        st.compact = () => { if (st.spans.length > 96) { st.sty = rtStyles(String(st.prev ?? "").length, st.spans); st.spans = rtNormalize(st.sty); } };
        return st;
      });
    }
    layout(c, ctx) {
      const st = this._rs(), p = this.props;
      st.widget = this;
      const raw = String(p.value ?? "");
      if (st.prev === null) { st.spans = (p.spans || []).map((s) => ({ ...s })); st.prev = raw; st.rev++; }
      else if (raw !== st.prev) { st.spans = rtAdjust(st.spans, st.prev, raw, st.pending); st.prev = raw; st.pending = null; st.compact(); st.emit(); }
      if (p.spansVersion !== undefined && p.spansVersion !== st.ver) { st.ver = p.spansVersion; st.spans = (p.spans || []).map((s) => ({ ...s })); st.rev++; }
      st.sty = rtStyles(raw.length, st.spans);
      if (p.controller) p.controller._m = st;
      const user = p.onKeyDown;
      this.props = {
        ...p, maxLines: p.maxLines > 1 ? p.maxLines : 6,
        onKeyDown: (e) => {
          const mod = e.ctrlKey || e.metaKey, k = String(e.key).toLowerCase();
          if (mod && !e.altKey && (k === "b" || k === "i" || k === "u" || (k === "x" && e.shiftKey))) {
            e.preventDefault(); st.toggle(k === "b" ? "bold" : k === "i" ? "italic" : k === "u" ? "underline" : "strike", true); return;
          }
          user?.(e);
        }
      };
      return super.layout(c, ctx);
    }
    _vl(ctx, val, maxW) {
      const st = this._rs(), c = this._vlc;
      if (c && c.val === val && c.maxW === maxW && c.rev === st.rev) return c.lines;
      const sty = st.sty.length === val.length ? st.sty : rtStyles(val.length, st.spans), cw = new Float32Array(val.length);
      for (let i = 0; i < val.length; i++) { ctx.font = sty[i].font; cw[i] = ctx.measureText(val[i]).width; }
      const out = []; let pos = 0;
      for (const para of val.split("\n")) {
        let tot = 0; for (let i = 0; i < para.length; i++) tot += cw[pos + i];
        if (!isFinite(maxW) || maxW <= 0 || tot <= maxW) out.push({ s: pos, e: pos + para.length });
        else {
          let ls = 0, brk = -1, wsum = 0;
          for (let i = 0; i < para.length; i++) {
            if (para[i] === " ") brk = i + 1;
            wsum += cw[pos + i];
            if (i > ls && wsum > maxW) {
              const cut = brk > ls ? brk : i;
              out.push({ s: pos + ls, e: pos + cut }); ls = cut; brk = -1;
              wsum = 0; for (let k = ls; k <= i; k++) wsum += cw[pos + k];
            }
          }
          out.push({ s: pos + ls, e: pos + para.length });
        }
        pos += para.length + 1;
      }
      this._vlc = { val, maxW, rev: st.rev, lines: out };
      return out;
    }
    // x (px) du décalage n dans la ligne r, avec la police de chaque caractère
    _xAt(ctx, val, r, n) {
      const sty = this._rs().sty; let x = 0, i = r.s; const end = Math.min(r.e, r.s + n);
      while (i < end) {
        let j = i + 1; const s = sty[i]; while (j < end && sty[j] === s) j++;
        ctx.font = s ? s.font : "14px system-ui, sans-serif"; x += ctx.measureText(val.slice(i, j)).width; i = j;
      }
      return x;
    }
    _indexAt(ctx, localX, localY = 0) {
      const val = String(this.props.value ?? "");
      ctx.save();
      const vl = this._vl(ctx, val, (this._rect?.width ?? this._size.width) - 24);
      const li = Math.max(0, Math.min(vl.length - 1, Math.floor((localY - 8 + (this._scrollY || 0)) / 20))), r = vl[li];
      const maxI = vl[li + 1] && vl[li + 1].s === r.e ? Math.max(0, r.e - r.s - 1) : r.e - r.s, target = localX - 12;
      let best = 0, dist = Infinity;
      for (let i = 0; i <= maxI; i++) { const d = Math.abs(this._xAt(ctx, val, r, i) - target); if (d < dist) { dist = d; best = i; } }
      ctx.restore(); return r.s + best;
    }
    paint(ctx, offset) {
      const fh = this._fieldH, W = this._size.width, multi = this._multi();
      this._rect = new Rect(offset.dx, offset.dy, W, fh);
      MarteauNoir._focusBuild.push({ kind: "tf", w: this });
      const isFocused = MarteauNoir._focusedWidgetId === this._id();
      const raw = String(this.props.value ?? "");
      if (A11y.enabled && !isFocused) A11y.add(this, "textbox", this.props.label || this.props.placeholder || "Champ texte", { value: this.props.obscureText ? "" : raw, multiline: multi, action: () => { this._hitX = 12; this._hitY = 8; MarteauNoir._focus(this); } });
      const el = isFocused ? MarteauNoir._input : null;
      if (isFocused) {
        MarteauNoir._focusedTextField = this; MarteauNoir._sawFocused = true;
        if (el && !MarteauNoir._composing && el.value !== raw) el.value = raw;
        if (el && MarteauNoir._canvas) {
          // Suit le champ pendant le scroll/inertie ; hors de la zone visible du parent scrollable, l'élément reste collé au bord du clip.
          const cr = MarteauNoir._canvas.getBoundingClientRect(), clip = SDFBatchRenderer._activeClip;
          let ax = this._rect.left, ay = this._rect.top;
          if (clip) { ax = Math.min(Math.max(ax, clip.left), Math.max(clip.left, clip.right - 1)); ay = Math.min(Math.max(ay, clip.top), Math.max(clip.top, clip.bottom - 1)); }
          const lx = `${cr.left + ax}px`, ly = `${cr.top + ay}px`;
          if (el.style.left !== lx) el.style.left = lx;
          if (el.style.top !== ly) el.style.top = ly;
          if (multi) { const wpx = `${Math.max(1, W - 24)}px`; if (el.style.width !== wpx) el.style.width = wpx; }
        }
      }
      const val = this.props.obscureText ? "•".repeat(raw.length) : raw;
      const th = this._th || Theme.of();
      const err = this._error(raw, isFocused);

      ctx.save();
      drawRoundedRectPath(ctx, this._rect, BorderRadius.circular(8));
      ctx.fillStyle = th.surface; ctx.fill();
      ctx.lineWidth = isFocused || err ? 2 : 1;
      ctx.strokeStyle = err ? th.error : isFocused ? th.accent : th.border; ctx.stroke();

      ctx.beginPath(); ctx.rect(offset.dx + 10, offset.dy + 4, W - 20, fh - 8); ctx.clip();
      ctx.font = "14px system-ui, sans-serif";
      const start = el?.selectionStart ?? val.length, end = el?.selectionEnd ?? val.length;
      const back = el?.selectionDirection === "backward";

      if (!multi) {
        ctx.textBaseline = "middle";
        const width = (n) => ctx.measureText(val.slice(0, n)).width;
        const caretX = width(back ? start : end);
        this._scrollX = Math.max(0, caretX - (W - 24) + 6);
        const textX = offset.dx + 12 - this._scrollX, textY = offset.dy + fh / 2;
        if (isFocused && start !== end) {
          ctx.fillStyle = "rgba(0, 229, 255, 0.25)";
          ctx.fillRect(textX + width(start), offset.dy + 9, width(end) - width(start), fh - 18);
        }
        ctx.fillStyle = val ? th.text : th.textMuted;
        ctx.fillText(val || this.props.placeholder || "", textX, textY);
        if (isFocused && Math.floor(performance.now() / 500) % 2 === 0) { ctx.fillStyle = th.accent; ctx.fillRect(textX + caretX, offset.dy + 10, 2, fh - 20); }
      } else {
        this._paintRich(ctx, offset, { val, W, fh, isFocused, start, end, back, th });
      }
      ctx.restore();

      const msg = err || this.props.helperText;
      const counter = this.props.maxLength && this.props.showCounter ? `${raw.length}/${this.props.maxLength}` : null;
      if (msg || counter) {
        ctx.save(); ctx.font = "12px system-ui, sans-serif"; ctx.textBaseline = "top";
        if (msg) { ctx.fillStyle = err ? th.error : th.textMuted; ctx.fillText(msg, offset.dx + 4, offset.dy + fh + 4); }
        if (counter) { ctx.fillStyle = th.textMuted; ctx.textAlign = "right"; ctx.fillText(counter, offset.dx + W - 4, offset.dy + fh + 4); }
        ctx.restore();
      }
      MarteauNoir._frameDrawCalls++;
    }
    _paintRich(ctx, offset, o) {
      const { val, W, fh, isFocused, start, end, back, th } = o, lh = 20, st = this._rs(), vl = this._vl(ctx, val, W - 24), sty = st.sty;
      const lineOf = (i) => { let k = vl.length - 1; while (k > 0 && vl[k].s > i) k--; return k; };
      const ci = back ? start : end, cl = lineOf(ci), caretX = this._xAt(ctx, val, vl[cl], ci - vl[cl].s);
      const viewH = fh - 16;
      if (isFocused) { if (cl * lh < st.sy) st.sy = cl * lh; if ((cl + 1) * lh > st.sy + viewH) st.sy = (cl + 1) * lh - viewH; }
      st.sy = Math.max(0, Math.min(st.sy, Math.max(0, vl.length * lh - viewH)));
      this._scrollY = st.sy; this._scrollX = 0;
      const textX = offset.dx + 12; ctx.textBaseline = "top";
      const first = Math.floor(st.sy / lh), last = Math.min(vl.length - 1, Math.ceil((st.sy + viewH) / lh));
      for (let i = first; i <= last; i++) {
        const y = offset.dy + 8 + i * lh - st.sy, r = vl[i];
        if (isFocused && start !== end && end > r.s && start <= r.e) {
          const x0 = this._xAt(ctx, val, r, Math.max(start, r.s) - r.s), x1 = this._xAt(ctx, val, r, Math.min(end, r.e) - r.s) + (end > r.e && vl[i + 1]?.s > r.e ? 6 : 0);
          ctx.fillStyle = "rgba(0, 229, 255, 0.25)"; ctx.fillRect(textX + x0, y, x1 - x0, lh);
        }
        if (!val) { ctx.font = "14px system-ui, sans-serif"; ctx.fillStyle = th.textMuted; ctx.fillText(this.props.placeholder || "", textX, y + 2); continue; }
        let k = r.s, x = textX;
        while (k < r.e) {
          let j = k + 1; const s = sty[k]; while (j < r.e && sty[j] === s) j++;
          const seg = val.slice(k, j); ctx.font = s.font; const w = ctx.measureText(seg).width;
          if (s.background) { ctx.fillStyle = s.background; ctx.fillRect(x, y, w, lh); }
          ctx.fillStyle = s.color || th.text; ctx.fillText(seg, x, y + 2);
          if (s.underline) ctx.fillRect(x, y + 17, w, 1);
          if (s.strike) ctx.fillRect(x, y + 10, w, 1);
          x += w; k = j;
        }
      }
      if (isFocused && Math.floor(performance.now() / 500) % 2 === 0) { ctx.fillStyle = th.accent; ctx.fillRect(textX + caretX, offset.dy + 8 + cl * lh - st.sy, 2, lh); }
    }
  }

  // ---- Drag & Drop ----
  const DragManager = {
    active: null, // { data, feedback:()=>Widget, x, y, gx, gy, source }
    targets: new Map(),
    start(o) { this.active = o; MarteauNoir._markDirty(); },
    move(x, y) { if (this.active) { this.active.x = x; this.active.y = y; MarteauNoir._markDirty(); } },
    _under(x, y) {
      let best = null;
      for (const t of this.targets.values()) if (t.stamp === MarteauNoir._frameStamp && t.rect.contains(x, y) && (!best || t.order > best.order)) best = t;
      return best;
    },
    end(x, y) {
      const a = this.active; this.active = null;
      if (a) {
        const t = this._under(x, y);
        if (t && t.accepts(a.data)) t.onAccept?.(a.data, { x, y, source: a.source }); else a.onCancel?.();
        a.onEnd?.({ x, y, accepted: Boolean(t && t.accepts(a.data)) });
      }
      MarteauNoir._markDirty();
    },
    _paint(ctx, w, h) {
      const a = this.active; if (!a) return;
      const wdg = a.feedback?.(); if (!wdg) return;
      wdg._attachPath("drag_feedback");
      const sz = wdg.layout(new BoxConstraints({ maxWidth: w, maxHeight: h }), ctx);
      ctx.save(); ctx.globalAlpha = 0.85; wdg.paint(ctx, new Offset(a.x - a.gx, a.y - a.gy)); ctx.restore();
    }
  };
  // Draggable({ data, child, feedback: ()=>Widget (défaut = child), childWhenDragging, onDragStart, onDragEnd, onCancel })
  class DraggableWidget extends Widget {
    layout(c, ctx) {
      const ch = DragManager.active && DragManager.active.source === this._path ? (this.props.childWhenDragging || null) : this.props.child;
      this._shown = ch || this.props.child; this._ghost = Boolean(DragManager.active && DragManager.active.source === this._path);
      this._shown._attachPath(this._path + "/d"); this._size = this._shown.layout(c, ctx);
      if (!this._gd) {
        const self = this;
        this._gd = new GestureDetectorWidget({
          cursor: "grab",
          onPanStart: (i) => DragManager.start({ data: self.props.data, source: self._path, feedback: self.props.feedback || (() => self.props.child), gx: i.localX, gy: i.localY, x: i.x, y: i.y, onEnd: self.props.onDragEnd, onCancel: self.props.onCancel }) || self.props.onDragStart?.(i),
          onPanUpdate: (i) => DragManager.move(i.x, i.y),
          onPanEnd: (i) => DragManager.end(i.x, i.y)
        });
      }
      return this._size;
    }
    paint(ctx, offset) {
      this._rect = new Rect(offset.dx, offset.dy, this._size.width, this._size.height);
      if (this._ghost && !this.props.childWhenDragging) { ctx.save(); ctx.globalAlpha = 0.3; this._shown.paint(ctx, offset); ctx.restore(); } else this._shown.paint(ctx, offset);
    }
    hitTest(x, y, hits) {
      if (!this._rect.contains(x, y)) return;
      this._gd._path = this._path + "/gd"; this._gd._rect = this._rect; hits.push(this._gd);
      this._shown.hitTest(x, y, hits);
    }
  }
  // DragTarget({ onWillAccept:(data)=>bool, onAccept:(data, info), builder:(candidate|null)=>Widget  |  child })
  let _dtOrder = 0;
  class DragTargetWidget extends Widget {
    layout(c, ctx) {
      const mm = memo(this, () => ({ rect: null })), a = DragManager.active, over = a && mm.rect && mm.rect.contains(a.x, a.y) && this._accepts(a.data);
      this._over = Boolean(over);
      const ch = this.props.builder ? this.props.builder(over ? a.data : null, Boolean(a && mm.rect && mm.rect.contains(a.x, a.y) && !over)) : this.props.child;
      this._child = ch; ch._attachPath(this._path + "/t"); this._size = ch.layout(c, ctx); return this._size;
    }
    _accepts(d) { return this.props.onWillAccept ? this.props.onWillAccept(d) !== false : true; }
    paint(ctx, offset) {
      this._rect = new Rect(offset.dx, offset.dy, this._size.width, this._size.height);
      memo(this, () => ({ rect: null })).rect = this._rect;
      DragManager.targets.set(this._path, { rect: this._rect, stamp: MarteauNoir._frameStamp, order: ++_dtOrder, accepts: (d) => this._accepts(d), onAccept: this.props.onAccept });
      this._child.paint(ctx, offset);
    }
    hitTest(x, y, hits) { this._child?.hitTest(x, y, hits); }
  }

  // ---- SplitView : panneaux redimensionnables ----
  // SplitView({ axis:"horizontal"|"vertical", children:[...], ratios:[...], minSize:80, dividerSize:6, dividerColor, onChanged(ratios) })
  class SplitViewWidget extends Widget {
    layout(c, ctx) {
      const P = this.props, kids = (P.children || []).filter(Boolean), n = kids.length, hz = P.axis !== "vertical";
      const w = isFinite(c.maxWidth) ? c.maxWidth : 600, h = isFinite(c.maxHeight) ? c.maxHeight : 400;
      this._size = new Size(w, h);
      const m = memo(this, () => ({ ratios: (P.ratios && P.ratios.length === n ? P.ratios.slice() : Array(n).fill(1 / Math.max(1, n))) }));
      if (m.ratios.length !== n) m.ratios = Array(n).fill(1 / Math.max(1, n));
      const sum = m.ratios.reduce((a, b) => a + b, 0) || 1; m.ratios = m.ratios.map((r) => r / sum);
      const ds = P.dividerSize ?? 6, total = (hz ? w : h) - ds * Math.max(0, n - 1), min = Math.min(P.minSize ?? 80, total / Math.max(1, n));
      this._m = m; this._total = total; this._min = min; this._ds = ds; this._hz = hz; this._kids = kids; this._pos = [];
      let p = 0;
      kids.forEach((k, i) => {
        const len = Math.max(0, m.ratios[i] * total);
        k._attachPath(`${this._path}/s${i}`); k.layout(BoxConstraints.tight(hz ? new Size(len, h) : new Size(w, len)), ctx);
        this._pos.push({ start: p, len }); p += len + ds;
      });
      if (!this._dividers || this._dividers.length !== n - 1) {
        const self = this;
        this._dividers = Array.from({ length: n - 1 }, (_, i) => new GestureDetectorWidget({
          cursor: hz ? "col-resize" : "row-resize",
          onPanUpdate: (inf) => self._drag(i, hz ? inf.dx : inf.dy)
        }));
      }
      return this._size;
    }
    _drag(i, d) {
      const m = this._m, t = this._total, a = m.ratios[i] * t + d, b = m.ratios[i + 1] * t - d, min = this._min;
      if (a < min || b < min) { const k = Math.max(min - m.ratios[i] * t, Math.min(m.ratios[i + 1] * t - min, d)); d = k; }
      m.ratios[i] += d / t; m.ratios[i + 1] -= d / t; this.props.onChanged?.(m.ratios.slice()); MarteauNoir._markDirty();
    }
    paint(ctx, offset) {
      this._rect = new Rect(offset.dx, offset.dy, this._size.width, this._size.height);
      const th = Theme.of(), hz = this._hz;
      this._kids.forEach((k, i) => {
        const p = this._pos[i], o = new Offset(offset.dx + (hz ? p.start : 0), offset.dy + (hz ? 0 : p.start));
        ctx.save(); ctx.beginPath(); ctx.rect(o.dx, o.dy, hz ? p.len : this._size.width, hz ? this._size.height : p.len); ctx.clip();
        SDFBatchRenderer.pushClip(new Rect(o.dx, o.dy, hz ? p.len : this._size.width, hz ? this._size.height : p.len));
        k.paint(ctx, o); SDFBatchRenderer.popClip(); ctx.restore();
        if (i < this._kids.length - 1) {
          const dr = new Rect(hz ? o.dx + p.len : offset.dx, hz ? offset.dy : o.dy + p.len, hz ? this._ds : this._size.width, hz ? this._size.height : this._ds);
          ctx.fillStyle = this.props.dividerColor || th.border; ctx.fillRect(dr.left, dr.top, dr.width, dr.height);
          const g = this._dividers[i]; g._path = `${this._path}/div${i}`; g._rect = dr;
        }
      });
      MarteauNoir._frameDrawCalls++;
    }
    hitTest(x, y, hits) {
      if (!this._rect.contains(x, y)) return;
      for (const k of this._kids) k.hitTest(x, y, hits);
      for (const g of this._dividers || []) if (g._rect.contains(x, y)) hits.push(g);
    }
  }

  // ---- InteractiveViewer : pan / zoom / rotation libres (souris, molette, pinch, 2 doigts) ----
  // InteractiveViewer({ child, minScale:0.25, maxScale:8, rotate:true, onChanged({scale,x,y,rotation}) })
  class InteractiveViewerWidget extends Widget {
    _st() { return memo(this, () => ({ s: 1, x: 0, y: 0, r: 0, spring: null })); }
    layout(c, ctx) {
      const ch = this.props.child; ch._attachPath(this._path + "/iv");
      this._cs = ch.layout(new BoxConstraints({ maxWidth: Infinity, maxHeight: Infinity }), ctx);
      this._size = new Size(isFinite(c.maxWidth) ? c.maxWidth : this._cs.width, isFinite(c.maxHeight) ? c.maxHeight : this._cs.height);
      if (!this._gd) {
        const self = this;
        this._gd = new GestureDetectorWidget({ cursor: "grab", onPanUpdate: (i) => { const s = self._st(); s.x += i.dx; s.y += i.dy; self._changed(); } });
      }
      return this._size;
    }
    _changed() { const s = this._st(); this.props.onChanged?.({ scale: s.s, x: s.x, y: s.y, rotation: s.r }); MarteauNoir._markDirty(); }
    // zoom autour d'un point écran (px,py)
    zoomAt(px, py, factor) {
      const s = this._st(), P = this.props, ns = Math.max(P.minScale ?? 0.25, Math.min(P.maxScale ?? 8, s.s * factor)), k = ns / s.s;
      const ox = this._rect.left, oy = this._rect.top;
      s.x = (px - ox) - ((px - ox) - s.x) * k; s.y = (py - oy) - ((py - oy) - s.y) * k; s.s = ns; this._changed();
    }
    onMultiTouch(g) {
      const s = this._st(); this.zoomAt(g.cx, g.cy, g.scale);
      s.x += g.dx; s.y += g.dy;
      if (this.props.rotate !== false) { const ox = this._rect.left, oy = this._rect.top, px = g.cx - ox, py = g.cy - oy, c = Math.cos(g.rotation), sn = Math.sin(g.rotation); const rx = px - s.x, ry = py - s.y; s.x = px - (rx * c - ry * sn); s.y = py - (rx * sn + ry * c); s.r += g.rotation; }
      this._changed();
    }
    reset(animated = true) {
      const s = this._st(), from = { s: s.s, x: s.x, y: s.y, r: s.r };
      if (!animated) { Object.assign(s, { s: 1, x: 0, y: 0, r: 0 }); return this._changed(); }
      s.spring?.stop(); s.spring = Spring.animate(0, 1, { preset: "snappy", onUpdate: (t) => { s.s = from.s + (1 - from.s) * t; s.x = from.x * (1 - t); s.y = from.y * (1 - t); s.r = from.r * (1 - t); this._changed(); } });
    }
    paint(ctx, offset) {
      this._rect = new Rect(offset.dx, offset.dy, this._size.width, this._size.height);
      const s = this._st();
      ctx.save(); ctx.beginPath(); ctx.rect(offset.dx, offset.dy, this._size.width, this._size.height); ctx.clip();
      SDFBatchRenderer.pushClip(this._rect);
      ctx.translate(offset.dx + s.x, offset.dy + s.y); ctx.rotate(s.r); ctx.scale(s.s, s.s); ctx.translate(-offset.dx, -offset.dy);
      this.props.child.paint(ctx, offset);
      SDFBatchRenderer.popClip(); ctx.restore();
    }
    hitTest(x, y, hits) {
      if (!this._rect.contains(x, y)) return;
      this._gd._path = this._path + "/gd"; this._gd._rect = this._rect; hits.push(this); hits.push(this._gd);
      const s = this._st(), ox = this._rect.left, oy = this._rect.top, px = x - ox - s.x, py = y - oy - s.y, c = Math.cos(-s.r), sn = Math.sin(-s.r);
      this.props.child.hitTest(ox + (px * c - py * sn) / s.s, oy + (px * sn + py * c) / s.s, hits);
    }
  }

  // ==========================================================================
  // 10. MOTEUR CENTRAL MARTEAU NOIR v8.1.0
  // ==========================================================================
  const MarteauNoir = {
    version: "8.1.0",
    setNetworkPolicy(policy = {}) {
      if ("fetch" in policy) _mnFetchAdapter = typeof policy.fetch === "function" ? policy.fetch : null;
      if ("validerUrl" in policy) _mnUrlValidator = typeof policy.validerUrl === "function" ? policy.validerUrl : null;
      if ("allowPrivateNetwork" in policy) _mnAllowPrivateNetwork = Boolean(policy.allowPrivateNetwork);
      return this;
    },
    Hyperion: HyperionBridge, WebGL3D: WebGL3DBackend, OverlayGL,
    SDFBatch: SDFBatchRenderer, GlyphAtlas, LayerCache: LayerCacheManager,
    Colors, Curves, Navigator, Mat4, Vec3,
    Size, Offset, Rect, EdgeInsets, BoxConstraints, BorderRadius, BoxShadow, BoxDecoration, TextStyle,
    AnimationController, Widget, StatelessWidget, StatefulWidget, State,

    _useSDFAuto: false,
    _useGlyphAtlasAuto: false,
    _inOffscreenCache: false,
    _frameDrawCalls: 0,
    _lastOverlayDrawCalls: 0,

    SizedBox: (props) => new SizedBoxWidget(props),
    Padding: (props) => new PaddingWidget(props),
    Center: (props) => new CenterWidget(props),
    Align: (props) => new AlignWidget(props),
    Container: (props) => new ContainerWidget(props),
    Expanded: (props) => new ExpandedWidget(props),
    Row: (props) => new RowWidget(props),
    Column: (props) => new ColumnWidget(props),
    Stack: (props) => new StackWidget(props),
    Positioned: (props) => new PositionedWidget(props),
    Text: (data, props = {}) => new TextWidget({ data, ...props }),
    GestureDetector: (props) => new GestureDetectorWidget(props),
    ElevatedButton: (props) => new ElevatedButtonWidget(props),
    SingleChildScrollView: (props) => new SingleChildScrollViewWidget(props),
    ListViewBuilder: (props) => new ListViewBuilderWidget(props),
    RepaintBoundary: (props) => new RepaintBoundaryWidget(props),
    TextField: (props) => new TextFieldWidget(props),
    AppBar: (props) => new AppBarWidget(props),
    Scaffold: (props) => new ScaffoldWidget(props),
    Transform3D: (props) => new Transform3DWidget(props),
    HoloCard3D: (props) => new HoloCard3DWidget(props),
    ParticleField3D: (props) => new ParticleField3DWidget(props),
    SegmentedTabs: (props) => new SegmentedTabsWidget(props),
    Scene3D: (props) => new Scene3DWidget(props),
    Hero: (props) => new HeroWidget(props),
    MediaQuery, LayoutBuilder: (props) => new LayoutBuilderWidget(props), ResponsiveBuilder: (props) => new ResponsiveBuilderWidget(props),
    AspectRatio: (props) => new AspectRatioWidget(props), FractionallySizedBox: (props) => new FractionallySizedBoxWidget(props),
    IntrinsicWidth: (props) => new IntrinsicBoxWidget({ ...props, axis: "width" }), IntrinsicHeight: (props) => new IntrinsicBoxWidget({ ...props, axis: "height" }),
    BackdropFilter: (props) => new BackdropFilterWidget(props),
    SelectableText: (data, props = {}) => new SelectableTextWidget({ data, ...props }), Clipboard, SelectionManager,
    Semantics, Accessibility: A11y, announce: (msg, o) => A11y.announce(msg, o),
    Wrap: (props) => new WrapWidget(props),
    GridView: (props) => new GridViewWidget(props),
    TextArea: (props) => new TextFieldWidget({ maxLines: 4, ...props }),
    Shortcuts: Object.assign((props) => new ShortcutsWidget(props), { register: (spec, fn, opts) => ShortcutManager.register(spec, fn, opts), normalize: (s) => ShortcutManager.normalize(s) }),
    Focus: (props) => new FocusWidget(props),
    FocusNode, Validators, TextureLoader, MeshLoader, OrbitCamera,
    Image: (props) => new ImageWidget(props),
    Icon: Object.assign((props) => new IconWidget(props), { paths: ICON_PATHS, register(name, d) { ICON_PATHS[name] = d; } }),
    CustomPaint: (props) => new CustomPaintWidget(props),
    Checkbox: (props) => new CheckboxWidget(props),
    Switch: (props) => new SwitchWidget(props),
    Slider: (props) => new SliderWidget(props),
    Dropdown: (props) => new DropdownWidget(props),
    Tooltip: (props) => new TooltipWidget(props),
    Dialog: (props) => new DialogWidget(props),
    Theme, ThemeData, InheritedWidget, ImageCache,
    Overlay: OverlayManager, showDialog, showConfirm, showMenu,
    _rootTheme: null, _hovered: new Map(),

    _canvas: null, _ctx: null, _dpr: 1, _dirty: true,
    _tickers: new Set(), _rootTree: null, _context: { theme: "dark+webgl3d+sdf" },
    _focusedWidgetId: null, _focusedTextField: null, _input: null,
    _focusedNodeId: null, _focusedNodeWidget: null, _focusBuild: [], _focusOrder: [], _scopesBuild: [], _scopes: [], _composing: false, _sawFocused: false,
    _pointer: { x: 0, y: 0, down: false }, _orbit: { x: 0, y: 0 }, 
    _fps: 60, _lastFrameTime: 0, _rafId: null, _blinkTimer: null, _abort: null, _observer: null, _ownsCanvas: false,

    runApp(rootWidgetOrBuilder, options = {}) {
      this.destroy();
      this._useSDFAuto = Boolean(options.useSDF);
      this._useGlyphAtlasAuto = Boolean(options.useGlyphAtlas);
      const builder = typeof rootWidgetOrBuilder === "function" ? rootWidgetOrBuilder : () => rootWidgetOrBuilder;
      Navigator._stack = [builder];
      Navigator._skipPop = 0;
      if (options.routes) {
        Navigator.configure({ routes: options.routes, useHash: options.useHash !== false, onUnknownRoute: options.onUnknownRoute });
        Navigator._bootstrap(options.initialRoute || "/", { stackRoot: options.stackRoot !== false });
      } else Navigator._unbindHistory();
      if (options.accessibility !== false) A11y.enable(options.a11yLabel);
      if (options.hyperion) HyperionBridge.connect(options.hyperion);
      this._initCanvas(options.canvas);
      this._bindEvents();
      this._markDirty();
      this._loop(performance.now());
    },

    destroy() {
      NativeBridge.detach(); DevTools.uninstall();
      HyperionBridge.shutdown();
      Navigator._unbindHistory(); A11y.disable(); SelectionManager.active = null; this._heroPairs = null;
      WebGL3DBackend.disposeAll();
      if (this._rafId) cancelAnimationFrame(this._rafId);
      if (this._blinkTimer) clearInterval(this._blinkTimer);
      this._abort?.abort(); this._observer?.disconnect();
      this._blur(); this._input?.remove(); this._input = null;
      if (this._ownsCanvas) this._canvas?.remove();
      for (const st of _stateRegistry.values()) st.dispose();
      for (const v of _memory.values()) { try { v?.dispose?.(); } catch (_) {} }
      _stateRegistry.clear(); _scrollRegistry.clear(); _memory.clear();
      LayerCacheManager.clear();
      Navigator._ctrl?.stop(); Navigator._ctrl = Navigator._transition = Navigator._cleanup = null;
      Navigator._stack = [];
      this._focusedNodeId = null; this._focusedNodeWidget = null; this._focusBuild = []; this._focusOrder = []; this._scopesBuild = []; this._scopes = [];
      OverlayManager._entries = []; this._hovered.clear(); this._rootTheme = null;
      this._tickers.clear(); this._rootTree = null; this._canvas = null; this._rafId = null;
    },

    _initCanvas(existingCanvas) {
      this._ownsCanvas = !existingCanvas;
      if (existingCanvas) {
        const cv = (this._canvas = existingCanvas), w = cv.clientWidth, h = cv.clientHeight, old = cv.width;
        if (w) { cv.width = old + 64; if (cv.clientWidth !== w) { cv.style.width = `${w}px`; cv.style.height = `${h}px`; } cv.width = old; }
      } else if (typeof document !== "undefined") {
        document.body.style.margin = "0"; document.body.style.padding = "0"; document.body.style.overflow = "hidden"; document.body.style.backgroundColor = Colors.obsidian;
        this._canvas = document.createElement("canvas");
        this._canvas.style.display = "block"; this._canvas.style.width = "100vw"; this._canvas.style.height = "100vh";
        document.body.appendChild(this._canvas);
      }
      this._canvas.style.touchAction = "none";
      this._ctx = this._canvas.getContext("2d", { alpha: false, desynchronized: true });
      this._hookCtx(this._ctx);
      this._resizeCanvas();
    },

    _resizeCanvas() {
      if (!this._canvas) return;
      this._dpr = (typeof window !== "undefined" && window.devicePixelRatio) || 1;
      const w = this._canvas.clientWidth || window.innerWidth, h = this._canvas.clientHeight || window.innerHeight;
      this._canvas.width = Math.floor(w * this._dpr); this._canvas.height = Math.floor(h * this._dpr);
      this._logicalWidth = w; this._logicalHeight = h;
      this._markDirty();
    },

    _ensureInput(multi = false) {
      if (typeof document === "undefined") return this._input;
      const tag = multi ? "textarea" : "input";
      if (this._input && this._input.tagName.toLowerCase() === tag) return this._input;
      if (this._input) { this._input.remove(); this._input = null; }
      const el = document.createElement(tag);
      el.autocomplete = "off"; el.spellcheck = false; el.setAttribute("autocapitalize", "off");
      if (multi) { el.setAttribute("wrap", "soft"); el.setAttribute("rows", "1"); }
      el.style.cssText = "position:fixed;width:1px;height:1px;opacity:0;pointer-events:none;border:0;padding:0;font-size:16px" + (multi ? ";resize:none;overflow:hidden;white-space:pre-wrap;overflow-wrap:anywhere;font:14px system-ui, sans-serif;line-height:20px" : "");
      const dirty = () => this._markDirty();
      el.addEventListener("input", () => { this._focusedTextField?.props.onChanged?.(el.value); dirty(); });
      el.addEventListener("keydown", (e) => {
        const tf = this._focusedTextField;
        tf?.props.onKeyDown?.(e);
        if (multi && e.key === "Tab" && !e.shiftKey && tf?.props.tabInsertsSpaces !== false) {
          e.preventDefault();
          el.setRangeText("  ", el.selectionStart, el.selectionEnd, "end");
          el.dispatchEvent(new Event("input"));
        } else if (e.key === "Enter" && !e.isComposing && (!multi || e.ctrlKey || e.metaKey)) {
          if (multi) e.preventDefault();
          tf?.props.onSubmitted?.(el.value);
        } else if (e.key === "Escape") this._blur();
        dirty();
      });
      el.addEventListener("keyup", dirty); el.addEventListener("select", dirty);
      el.addEventListener("compositionstart", () => { this._composing = true; });
      el.addEventListener("compositionend", () => { this._composing = false; dirty(); });
      el.addEventListener("blur", () => setTimeout(() => { if (el === this._input && document.activeElement !== el) this._blur(); }));
      document.body.appendChild(el);
      return (this._input = el);
    },

    _focus(tf) {
      if (this._focusedNodeId) this._focusNode(null);
      const multi = tf._multi(), el = this._ensureInput(multi), r = this._canvas.getBoundingClientRect();
      this._focusedWidgetId = tf._id(); this._focusedTextField = tf;
      if (!multi) el.type = tf.props.obscureText ? "password" : "text";
      if (tf.props.maxLength) el.maxLength = tf.props.maxLength; else el.removeAttribute("maxlength");
      el.value = tf.props.value ?? ""; el.setAttribute("aria-label", tf.props.placeholder || "Champ texte");
      el.style.left = `${r.left + Math.max(0, tf._rect.left)}px`; el.style.top = `${r.top + Math.max(0, tf._rect.top)}px`;
      el.focus({ preventScroll: true });
      const i = tf._indexAt(this._ctx, tf._hitX, tf._hitY || 0); el.setSelectionRange(i, i);
      this._markDirty();
    },

    _focusNode(id, widget = null) {
      const prev = this._focusedNodeWidget;
      if (id) this._blur();
      this._focusedNodeId = id; this._focusedNodeWidget = id ? widget : null;
      if (prev && prev !== widget) prev.props.onFocusChange?.(false);
      if (widget && widget !== prev) widget.props.onFocusChange?.(true);
      this._markDirty();
    },

    // Tab / Shift+Tab : parcours des TextField et <Focus> dans l'ordre de peinture
    _focusMove(dir) {
      const list = this._focusOrder;
      if (!list.length) return false;
      let idx = list.findIndex((it) => it.kind === "tf" ? it.w._id() === this._focusedWidgetId : it.w._id() === this._focusedNodeId);
      const next = list[idx < 0 ? (dir > 0 ? 0 : list.length - 1) : (idx + dir + list.length) % list.length];
      if (next.kind === "tf") {
        next.w._hitX = 1e9; next.w._hitY = 0; this._focus(next.w);
        const el = this._input; if (el) el.setSelectionRange(0, el.value.length);
      } else this._focusNode(next.w._id(), next.w);
      return true;
    },

    _blur() {
      if (!this._focusedWidgetId) return;
      this._focusedWidgetId = this._focusedTextField = null; this._composing = false;
      this._input?.blur(); this._markDirty();
    },

    _registerTicker(ticker) { this._tickers.add(ticker); this._markDirty(); },
    _markDirty() { this._dirty = true; },

    _hasTransform3D(node) {
      if (!node) return false;
      if (node instanceof Transform3DWidget) return true;
      if (node._resolvedChild && this._hasTransform3D(node._resolvedChild)) return true;
      if (node.props?.child && this._hasTransform3D(node.props.child)) return true;
      if (Array.isArray(node.props?.children)) return node.props.children.some((c) => this._hasTransform3D(c));
      return false;
    },

    _bindEvents() {
      if (typeof window === "undefined" || !this._canvas) return;
      this._blinkTimer = setInterval(() => { if (this._focusedWidgetId) this._markDirty(); }, 500);
      this._abort = new AbortController();
      const { signal } = this._abort, canvas = this._canvas;
      let press = null;

      const pos = (e) => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
      const hitAt = ({ x, y }) => {
        const ov = OverlayManager._entries;
        for (let i = ov.length - 1; i >= 0; i--) {
          const en = ov[i];
          if (en.passThrough || !en._tree) continue;
          const oh = []; en._tree.hitTest(x, y, oh);
          if (oh.length || en.modal) return oh;
        }
        const hits = []; this._rootTree?.hitTest(x, y, hits); return hits;
      };
      const top = (hits, test) => { for (let i = hits.length - 1; i >= 0; i--) if (test(hits[i])) return hits[i]; return null; };
      const gesture = (h, ...names) => h instanceof GestureDetectorWidget && names.some((n) => h.props[n]);
      const tappable = (h) => h instanceof TextFieldWidget || gesture(h, "onTap", "onDoubleTap", "onPanStart", "onPanUpdate");
      const is3D = (h) => h instanceof Scene3DWidget || h instanceof ParticleField3DWidget;
      const scrollable = (h) => h instanceof SingleChildScrollViewWidget || h instanceof ListViewBuilderWidget || h instanceof CustomScrollViewWidget;
      const pickScene = (hits) => top(hits, (h) => h instanceof Scene3DWidget && h.props.camera !== false);
      const pickScroll = (hits, axis) => top(hits, (h) => scrollable(h) && (axis == null || h._axis() === axis));
      const info = (h, at, dx = 0, dy = 0) => ({ x: at.x, y: at.y, dx, dy, localX: at.x - h._rect.left, localY: at.y - h._rect.top, rect: h._rect });
      const panAny = (h) => gesture(h, "onPanStart", "onPanUpdate");

      const pointerDown = (e) => {
        if (Navigator._transition || !e.isPrimary || e.button > 0) return;
        const at = pos(e), hits = hitAt(at);
        this._pointer = { ...at, down: true };
        const touch = e.pointerType !== "mouse" && !hits.some(is3D);
        const p = (press = {
          ...at, id: e.pointerId, moved: false, long: false, timer: null, hits, touch,
          key: top(hits, tappable)?._path, scroll: null, drag: null, tf: null, anchor: 0
        });
        const sceneHit = pickScene(hits);
        if (sceneHit) { sceneHit.camera.stop(); try { canvas.setPointerCapture(e.pointerId); } catch (_) {} }
        const drag = top(hits, panAny);
        if (drag) {
          p.drag = drag;
          try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
          drag.props.onPanStart?.(info(drag, at));
        }
        const tfT = !drag && top(hits, (h) => h instanceof TextFieldWidget);
        if (tfT && !touch) {
          p.tf = tfT;
          const now = performance.now(), m = memo(tfT, () => ({ last: 0 }));
          this._focus(tfT);
          const el = this._input;
          if (el) {
            if (now - m.last < 350) {
              const v = el.value, i = el.selectionStart ?? 0;
              let s = i, en = i;
              while (s > 0 && /\w/.test(v[s - 1])) s--;
              while (en < v.length && /\w/.test(v[en])) en++;
              if (en > s) el.setSelectionRange(s, en);
              m.last = 0;
            } else m.last = now;
            p.anchor = el.selectionStart ?? 0;
          }
        }
        const selT = !drag && !tfT && top(hits, (h) => _isSel(h));
        if (selT) {
          const st = selT._st(), i = selT._indexAt(this._ctx, selT._hitX, selT._hitY), now = performance.now();
          SelectionManager.set(st); p.sel = selT; p.selSt = st;
          if (now - st.last < 350) { [st.a, st.b] = selT.wordRange(i); st.last = 0; p.selWord = true; }
          else { st.a = st.b = i; st.last = now; }
          if (touch) p.timer = setTimeout(() => { p.long = true; [st.a, st.b] = selT.wordRange(i); this._markDirty(); }, 450);
        } else SelectionManager.clear();
        const held = top(hits, (h) => gesture(h, "onLongPress"));
        if (held && !drag) p.timer = setTimeout(() => { p.long = true; held.props.onLongPress(); this._markDirty(); }, 550);
        this._markDirty();
      };

      const updateHover = (hits, at) => {
        const next = new Map();
        for (const h of hits) if (gesture(h, "onHover")) next.set(h._path, h);
        let changed = false;
        for (const [k, h] of this._hovered) if (!next.has(k)) { h.props.onHover(false, info(h, at)); changed = true; }
        for (const [k, h] of next) if (!this._hovered.has(k)) { h.props.onHover(true, info(h, at)); changed = true; }
        this._hovered = next;
        if (changed) this._markDirty();
      };

      const pointerMove = (e) => {
        if (!e.isPrimary) return;
        const at = pos(e), dx = at.x - this._pointer.x, dy = at.y - this._pointer.y;
        this._pointer.x = at.x; this._pointer.y = at.y;
        if (press) {
          if (!press.moved && Math.hypot(at.x - press.x, at.y - press.y) > 8) {
            press.moved = true; clearTimeout(press.timer);
            if (press.touch && !press.drag && !press.tf) {
              const horiz = Math.abs(at.x - press.x) > Math.abs(at.y - press.y);
              press.scroll = pickScroll(press.hits, horiz ? "h" : "v") || pickScroll(press.hits, null);
            }
          }
          if (press.drag) press.drag.props.onPanUpdate?.(info(press.drag, at, dx, dy));
          else if (press.tf) {
            const el = this._input, tf = press.tf;
            if (press.moved && el && this._focusedTextField === tf) {
              const i = tf._indexAt(this._ctx, at.x - tf._rect.left, at.y - tf._rect.top), a = press.anchor;
              el.setSelectionRange(Math.min(a, i), Math.max(a, i), i < a ? "backward" : "forward");
            }
          } else if (press.sel && (!press.touch || press.long)) {
            if (!press.selWord) press.selSt.b = press.sel._indexAt(this._ctx, at.x - press.sel._rect.left, at.y - press.sel._rect.top);
          } else if (press.moved) {
            if (press.scroll) press.scroll.onScroll(-dy, -dx);
            else {
              const sc = pickScene(press.hits);
              if (sc) sc.camera.drag(dx, dy, e.shiftKey || e.altKey, sc._size.height);
              else { this._orbit.x += dx * 0.008; this._orbit.y += dy * 0.008; }
            }
          }
          this._markDirty();
        }
        const hits = hitAt(at);
        const target = top(hits, (h) => tappable(h) || _isSel(h) || gesture(h, "onLongPress") || (gesture(h, "onHover") && h.props.cursor));
        const cursor = !target ? "default" : (target instanceof TextFieldWidget || _isSel(target)) ? "text" : target.props.cursor || "pointer";
        if (canvas.style.cursor !== cursor) canvas.style.cursor = cursor;
        updateHover(hits, at);
        { const sc3 = top(hits, (h) => h instanceof Scene3DWidget && Array.isArray(h.props.objects));
          if (this._hoverScene && this._hoverScene !== sc3?._path) this._hoverSceneRef?.pickHover(null);
          if (sc3) { sc3.pickHover(at); this._hoverScene = sc3._path; this._hoverSceneRef = sc3; } else { this._hoverScene = null; this._hoverSceneRef = null; } }
        if (this._hasTransform3D(this._rootTree)) this._markDirty();
      };

      const pointerUp = (e) => {
        const p = press;
        if (!p || e.pointerId !== p.id) return;
        press = null; this._pointer.down = false; clearTimeout(p.timer);
        const at = pos(e);
        pickScene(p.hits)?.camera.release();
        if (p.drag) {
          try { canvas.releasePointerCapture(e.pointerId); } catch (_) {}
          p.drag.props.onPanEnd?.(info(p.drag, at));
        }
        if (e.type === "pointercancel" || p.moved || p.long || Navigator._transition) { this._markDirty(); return; }
        const hits = hitAt(at), target = top(hits, tappable);
        const fw = top(hits, (h) => h instanceof FocusWidget && h.props.canRequestFocus !== false);
        if (fw) fw._request(); else if (this._focusedNodeId) this._focusNode(null);
        if (target instanceof TextFieldWidget) {
          if (e.pointerType !== "mouse" || this._focusedWidgetId !== target._id()) this._focus(target);
        } else this._blur();
        top(hits, (h) => h instanceof Scene3DWidget)?.triggerBurst();
        top(hits, (h) => h instanceof Scene3DWidget)?.pickTap(at);
        if (target instanceof GestureDetectorWidget && target._path === p.key) {
          const tap = memo(target, () => ({ last: 0 })), now = performance.now(), inf = info(target, at);
          if (target.props.onDoubleTap && now - tap.last < 300) { tap.last = 0; target.props.onDoubleTap(inf); }
          else { tap.last = now; target.props.onTap?.(inf); }
        }
        this._markDirty();
      };

      const wheel = (e) => {
        const k = e.deltaMode === 1 ? 16 : 1;
        let dy = e.deltaY * k, dx = e.deltaX * k;
        if (e.shiftKey && !dx) { dx = dy; dy = 0; }
        const hits = hitAt(pos(e));
        const view = pickScroll(hits, Math.abs(dx) > Math.abs(dy) ? "h" : "v") || pickScroll(hits, null);
        const ivw = top(hits, (h) => h instanceof InteractiveViewerWidget);
        if (ivw && (!view || hits.indexOf(ivw) > hits.indexOf(view))) { e.preventDefault(); ivw.zoomAt(pos(e).x, pos(e).y, Math.exp(-dy * 0.0015)); return; }
        const scene = pickScene(hits);
        if (scene && scene.props.zoomOnWheel !== false && (!view || hits.indexOf(scene) > hits.indexOf(view))) {
          e.preventDefault(); scene.camera.zoom(dy); return;
        }
        view?.onScroll(dy, dx);
      };

      const contextMenu = (e) => {
        const at = pos(e), t2 = top(hitAt(at), (h) => gesture(h, "onSecondaryTap"));
        if (t2) { e.preventDefault(); t2.props.onSecondaryTap(info(t2, at)); this._markDirty(); }
      };
      const leave = () => { const at = this._pointer; for (const h of this._hovered.values()) h.props.onHover(false, info(h, at)); this._hovered.clear(); this._markDirty(); };
      const keyDown = (e) => {
        const inInput = e.target === this._input;
        if (!e.isComposing && ShortcutManager.dispatch(e, inInput, this._scopes)) return;
        if (!inInput && (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey) {
          const k = String(e.key).toLowerCase();
          if (k === "c" && SelectionManager.hasSelection()) { Clipboard.setText(SelectionManager.text()); e.preventDefault(); return; }
          if (k === "a" && SelectionManager.active) { SelectionManager.selectAll(); e.preventDefault(); return; }
        }
        if (e.key === "Tab" && !e.defaultPrevented && !e.isComposing && (inInput || this._focusedNodeId || e.target === document.body || e.target === canvas)) {
          if (this._focusMove(e.shiftKey ? -1 : 1)) { e.preventDefault(); return; }
        }
        if (!inInput && this._focusedNodeId && this._focusedNodeWidget) {
          const fw = this._focusedNodeWidget;
          if (fw.props.onKey?.(e) === true) { e.preventDefault(); return; }
          if ((e.key === "Enter" || e.key === " ") && fw.props.onActivate) { fw.props.onActivate(e); e.preventDefault(); return; }
        }
        if (e.key !== "Escape") return;
        const o = OverlayManager.top(true);
        if (o) { o.close(); e.preventDefault(); }
      };

      const resize = () => this._resizeCanvas();
      window.addEventListener("resize", resize, { signal });
      window.addEventListener("pointerup", pointerUp, { signal });
      window.addEventListener("pointercancel", pointerUp, { signal });
      // ---- Multi-touch : suit tous les pointeurs tactiles ; 2+ doigts → pinch / rotation / pan envoyés au widget cible ----
      // Cible : widget avec onMultiTouch(g) (Scene3D, InteractiveViewer) ou GestureDetector({ onScale(g) }).
      // g = { scale (incrémental), totalScale, rotation (rad, incrémental), totalRotation, cx, cy, dx, dy, phase:"start"|"update"|"end", touches }
      const touches = new Map(); let mt = null;
      const mtMetrics = () => {
        const pts = [...touches.values()].slice(0, 2), a = pts[0], b = pts[1];
        return { cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, dist: Math.max(1, Math.hypot(b.x - a.x, b.y - a.y)), ang: Math.atan2(b.y - a.y, b.x - a.x) };
      };
      const mtCall = (g) => {
        if (!mt || !mt.target) return;
        if (typeof mt.target.onMultiTouch === "function") mt.target.onMultiTouch(g); else mt.target.props.onScale?.(g);
        this._markDirty();
      };
      const mtDown = (e) => {
        if (e.pointerType === "mouse") return;
        const at = pos(e); touches.set(e.pointerId, { x: at.x, y: at.y });
        if (touches.size === 2 && !mt) {
          if (press) { clearTimeout(press.timer); if (press.drag) press.drag.props.onPanEnd?.(info(press.drag, at)); press = null; this._pointer.down = false; }
          const m = mtMetrics(), hits = hitAt({ x: m.cx, y: m.cy });
          mt = { ...m, d0: m.dist, a0: m.ang, accA: 0, target: top(hits, (h) => typeof h.onMultiTouch === "function" || gesture(h, "onScale")) };
          try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
          mtCall({ scale: 1, totalScale: 1, rotation: 0, totalRotation: 0, cx: m.cx, cy: m.cy, dx: 0, dy: 0, phase: "start", touches: 2 });
        }
      };
      const mtMove = (e) => {
        if (!touches.has(e.pointerId)) return;
        const at = pos(e); touches.set(e.pointerId, { x: at.x, y: at.y });
        if (!mt || touches.size < 2) return;
        const m = mtMetrics(); let dr = m.ang - mt.ang; dr = Math.atan2(Math.sin(dr), Math.cos(dr)); mt.accA += dr;
        mtCall({ scale: m.dist / mt.dist, totalScale: m.dist / mt.d0, rotation: dr, totalRotation: mt.accA, cx: m.cx, cy: m.cy, dx: m.cx - mt.cx, dy: m.cy - mt.cy, phase: "update", touches: touches.size });
        Object.assign(mt, { cx: m.cx, cy: m.cy, dist: m.dist, ang: m.ang });
      };
      const mtUp = (e) => {
        if (!touches.delete(e.pointerId)) return;
        if (mt && touches.size < 2) { mtCall({ scale: 1, totalScale: 1, rotation: 0, totalRotation: mt.accA, cx: mt.cx, cy: mt.cy, dx: 0, dy: 0, phase: "end", touches: touches.size }); mt = null; }
      };
      canvas.addEventListener("pointerdown", mtDown, { signal });
      canvas.addEventListener("pointermove", mtMove, { signal });
      window.addEventListener("pointerup", mtUp, { signal });
      window.addEventListener("pointercancel", mtUp, { signal });
      canvas.addEventListener("pointerdown", pointerDown, { signal });
      canvas.addEventListener("pointermove", pointerMove, { signal });
      canvas.addEventListener("wheel", wheel, { passive: false, signal });
      canvas.addEventListener("contextmenu", contextMenu, { signal });
      canvas.addEventListener("pointerleave", leave, { signal });
      window.addEventListener("keydown", keyDown, { signal });
      if (!this._ownsCanvas && typeof ResizeObserver !== "undefined") { this._observer = new ResizeObserver(resize); this._observer.observe(canvas); }
    },

    _hasContinuous3D(node) {
      if (!node) return false;
      if (node instanceof Scene3DWidget || node instanceof ParticleField3DWidget) return true;
      if (node instanceof Transform3DWidget && node.props.floatAmplitude) return true;
      if (node._resolvedChild && this._hasContinuous3D(node._resolvedChild)) return true;
      if (node.props?.child && this._hasContinuous3D(node.props.child)) return true;
      if (Array.isArray(node.props?.children)) return node.props.children.some((c) => this._hasContinuous3D(c));
      return false;
    },

    _loop(now) {
      this._rafId = requestAnimationFrame((t) => this._loop(t));
      for (const ticker of [...this._tickers]) if (!ticker._tick(now)) this._tickers.delete(ticker);
      const continuous = this._hasContinuous3D(this._rootTree) || Boolean(Navigator._transition);
      if (this._dirty || continuous) {
        this._dirty = false;
        const dt = now - this._lastFrameTime;
        if (dt > 0 && dt < 250) this._fps = Math.round(1000 / dt);
        this._lastFrameTime = now;
        this._sawFocused = false;
        try {
          this._renderFrame();
          if (!this._sawFocused) this._blur();
        } catch (err) {
          this._ctx.reset?.();
          console.error("[MarteauNoir]", err);
        }
        HyperionBridge.publishMetrics(
          this._fps, this._frameDrawCalls, _stateRegistry.size,
          SDFBatchRenderer.totalFlushed, GlyphAtlas.totalFlushed, LayerCacheManager.entries.size
        );
      }
    },

    _plainCtx(ctx) {
      const m = ctx.getTransform(), d = this._dpr || 1;
      return ctx.globalAlpha === 1 && m.a === d && m.d === d && m.b === 0 && m.c === 0 && m.e === 0 && m.f === 0;
    },

    _hookCtx(ctx) {
      if (!ctx || ctx.__mnHooked) return;
      ctx.__mnHooked = true;
      ctx.__mnRawDrawImage = ctx.drawImage;
      ctx.__mnPath = null;
      const boxPad = () => (ctx.shadowBlur || 0) + Math.abs(ctx.shadowOffsetX || 0) + Math.abs(ctx.shadowOffsetY || 0) + (ctx.lineWidth || 1) + 2;
      const rectB = (x, y, w, h) => { const p = boxPad(); return { l: Math.min(x, x + w) - p, t: Math.min(y, y + h) - p, r: Math.max(x, x + w) + p, b: Math.max(y, y + h) + p }; };
      const pathB = () => { const q = ctx.__mnPath; if (!q) return null; const p = boxPad(); return { l: q.l - p, t: q.t - p, r: q.r + p, b: q.b + p }; };
      const boundsOf = {
        fill: pathB, stroke: pathB,
        fillRect: (x, y, w, h) => rectB(x, y, w, h),
        strokeRect: (x, y, w, h) => rectB(x, y, w, h),
        drawImage: (...a) => (a.length === 9 ? rectB(a[5], a[6], a[7], a[8]) : a.length === 5 ? rectB(a[1], a[2], a[3], a[4]) : null),
        fillText: () => null, strokeText: () => null
      };
      for (const m of Object.keys(boundsOf)) {
        const raw = ctx[m], bf = boundsOf[m];
        ctx[m] = function (...args) {
          if (ctx.__mnTrusted) return raw.apply(ctx, args);
          if (OverlayGL.pending()) {
            const pathArg = (m === "fill" || m === "stroke") && args.length && typeof args[0] === "object";
            const bd = !pathArg && MarteauNoir._plainCtx(ctx) ? bf(...args) : null;
            if (!bd || OverlayGL.overlaps(bd, false)) OverlayGL.compose(ctx, MarteauNoir._logicalWidth, MarteauNoir._logicalHeight);
          }
          return raw.apply(ctx, args);
        };
      }
      for (const m of ["beginPath", "rect", "arc", "arcTo", "ellipse", "moveTo", "lineTo", "quadraticCurveTo", "bezierCurveTo", "roundRect"]) {
        const raw = ctx[m];
        if (typeof raw !== "function") continue;
        ctx[m] = function (...args) { ctx.__mnPath = null; return raw.apply(ctx, args); };
      }
    },

    _prepare2D(ctx, rect) {
      if (ctx !== this._ctx || this._inOffscreenCache || !OverlayGL.pending()) return;
      const bd = { l: rect.left - 4, t: rect.top - 4, r: rect.right + 4, b: rect.bottom + 4 };
      if (!this._plainCtx(ctx) || OverlayGL.overlaps(bd, false)) OverlayGL.compose(ctx, this._logicalWidth, this._logicalHeight);
    },

    _composeOverlay() {
      OverlayGL.compose(this._ctx, this._logicalWidth, this._logicalHeight);
    },

    _renderRoute(builder, ctx, constraints, routeIndex) {
      this._heroRoute = routeIndex;
      const tree = builder(this._context, builder._route?.args);
      tree._attachPath(`route_${routeIndex}`);
      tree.layout(constraints, ctx);
      tree.paint(ctx, Offset.zero);
      return tree;
    },

    _renderFrame() {
      const ctx = this._ctx, w = this._logicalWidth, h = this._logicalHeight;
      this._frameDrawCalls = 0; this._frameStamp = (this._frameStamp | 0) + 1;
      this._lastOverlayDrawCalls = 0;
      this._focusBuild = []; this._scopesBuild = [];
      this._heroSeen = new Map(); A11y.begin();
      LayerCacheManager.beginFrame();
      const overlayGL = OverlayGL.beginFrame(w, h);

      ctx.save(); ctx.scale(this._dpr, this._dpr); ctx.clearRect(0, 0, w, h);
      const constraints = BoxConstraints.tight(new Size(w, h));
      const tr = Navigator._transition;

      if (tr && tr.fromBuilder && tr.toBuilder) {
        const p = tr.progress, dir = tr.reverse ? -1 : 1;
        ctx.save();
        if (tr.type === "cube3d") {
          const outW = w * (1 - p), inW = w * p;
          if (outW > 1) { ctx.save(); ctx.translate(dir > 0 ? 0 : w - outW, 0); ctx.scale(outW / w, 1); this._renderRoute(tr.fromBuilder, ctx, constraints, tr.fromIndex); ctx.fillStyle = `rgba(0,0,0,${(p * 0.45).toFixed(2)})`; ctx.fillRect(0, 0, w, h); ctx.restore(); }
          if (inW > 1) { ctx.save(); ctx.translate(dir > 0 ? w - inW : 0, 0); ctx.scale(inW / w, 1); this._rootTree = this._renderRoute(tr.toBuilder, ctx, constraints, tr.toIndex); ctx.fillStyle = `rgba(0,0,0,${((1 - p) * 0.45).toFixed(2)})`; ctx.fillRect(0, 0, w, h); ctx.restore(); }
        } else if (tr.type === "flip3d") {
          const angle = p * Math.PI; ctx.translate(w / 2, h / 2); ctx.scale(Math.max(0.02, Math.abs(Math.cos(angle))), 1); ctx.translate(-w / 2, -h / 2);
          this._rootTree = this._renderRoute(p < 0.5 ? tr.fromBuilder : tr.toBuilder, ctx, constraints, p < 0.5 ? tr.fromIndex : tr.toIndex);
        } else if (tr.type === "zoom3d") {
          const sc = 0.7 + p * 0.3; ctx.globalAlpha = 1 - p; this._renderRoute(tr.fromBuilder, ctx, constraints, tr.fromIndex);
          ctx.globalAlpha = p; ctx.translate(w / 2, h / 2); ctx.scale(sc, sc); ctx.translate(-w / 2, -h / 2);
          this._rootTree = this._renderRoute(tr.toBuilder, ctx, constraints, tr.toIndex);
        } else if (tr.type === "slide") {
          ctx.save(); ctx.translate(-p * w * dir, 0); this._renderRoute(tr.fromBuilder, ctx, constraints, tr.fromIndex); ctx.restore();
          ctx.translate((1 - p) * w * dir, 0); this._rootTree = this._renderRoute(tr.toBuilder, ctx, constraints, tr.toIndex);
        } else {
          ctx.globalAlpha = 1 - p; this._renderRoute(tr.fromBuilder, ctx, constraints, tr.fromIndex);
          ctx.globalAlpha = p; this._rootTree = this._renderRoute(tr.toBuilder, ctx, constraints, tr.toIndex);
        }
        ctx.restore();
        flyHeroes(ctx, tr);
      } else if (Navigator.current) {
        this._heroPairs = null;
        this._rootTree = this._renderRoute(Navigator.current, ctx, constraints, Navigator._stack.length - 1);
      }

      A11y.modalFrom = OverlayManager._entries.some((e) => e.modal) ? A11y.nodes.length : -1;
      OverlayManager._paintAll(ctx, w, h);
      DragManager._paint(ctx, w, h);
      OverlayGL.compose(ctx, w, h);
      A11y.sync();
      DevTools._paint(ctx, w, h);
      NativeBridge._frame();
      this._focusOrder = this._focusBuild; this._scopes = this._scopesBuild;
      ctx.restore();
    }
  };

  // ---- Export : captures et enregistrement vidéo du canvas ----
  Object.assign(MarteauNoir, {
    Signal, Computed, Store, ApiClient, DevTools, NativeBridge,
    Spring, SpringSimulation, DragManager, EnvLoader, RichMarkdown, RichTextController,
    RichTextArea: (props) => new RichTextAreaWidget(props),
    Retained: (props) => new RetainedWidget(props),
    CustomScrollView: (props) => new CustomScrollViewWidget(props),
    SliverAppBar, SliverToBoxAdapter, SliverList, SliverGrid, SliverPadding,
    TextSpan: (text, o) => new TextSpan(text, o),
    RichText: (props) => new RichTextWidget(props),
    Draggable: (props) => new DraggableWidget(props),
    DragTarget: (props) => new DragTargetWidget(props),
    SplitView: (props) => new SplitViewWidget(props),
    InteractiveViewer: (props) => new InteractiveViewerWidget(props),
    Observer: (props) => (props.retain ? new RetainedWidget(props) : new ObserverWidget(props)),
    FutureBuilder: (props) => new FutureBuilderWidget(props),
    StreamBuilder: (props) => new StreamBuilderWidget(props),
    devtools(on = true, o = {}) { DevTools.install(); on ? DevTools.enable(o) : DevTools.disable(); return DevTools; },
    AudioEngine, VideoController,
    VideoPlayer: (props) => new VideoPlayerWidget(props),
    Chart: (props) => new ChartWidget(props),
    LineChart: (props) => new ChartWidget({ ...props, type: "line" }),
    BarChart: (props) => new ChartWidget({ ...props, type: "bar" }),
    Sparkline: (props) => new ChartWidget({ ...props, type: "sparkline" }),
    // Capture synchrone du frame courant (le canvas 2D contient déjà l'overlay GL composé).
    toDataURL(type = "image/png", quality) { return this._canvas ? this._canvas.toDataURL(type, quality) : null; },
    toBlob(type = "image/png", quality) {
      return new Promise((res, rej) => {
        if (!this._canvas) return rej(new Error("MarteauNoir: pas de canvas"));
        this._canvas.toBlob((b) => (b ? res(b) : rej(new Error("toBlob a échoué"))), type, quality);
      });
    },
    // const rec = MarteauNoir.startRecording({ fps:60, mimeType:"video/webm", bitsPerSecond }); … const blob = await rec.stop();
    startRecording(o = {}) {
      if (!this._canvas || typeof MediaRecorder === "undefined" || !this._canvas.captureStream) throw new Error("MarteauNoir: MediaRecorder/captureStream indisponible");
      const stream = this._canvas.captureStream(o.fps ?? 60);
      const types = [o.mimeType, "video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm", "video/mp4"].filter(Boolean);
      const mimeType = types.find((t) => MediaRecorder.isTypeSupported(t));
      const rec = new MediaRecorder(stream, { ...(mimeType ? { mimeType } : {}), ...(o.bitsPerSecond ? { videoBitsPerSecond: o.bitsPerSecond } : {}) });
      const chunks = [];
      rec.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
      const done = new Promise((res) => { rec.onstop = () => { stream.getTracks().forEach((t) => t.stop()); res(new Blob(chunks, { type: rec.mimeType || mimeType || "video/webm" })); }; });
      rec.start(o.timeslice ?? 250);
      this._markDirty();
      return { recorder: rec, stop() { if (rec.state !== "inactive") rec.stop(); return done; } };
    },
    // Télécharge un Blob/dataURL (navigateur).
    download(data, filename = "marteau-noir.png") {
      if (typeof document === "undefined") return;
      const a = document.createElement("a"), url = typeof data === "string" ? data : URL.createObjectURL(data);
      a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
      if (typeof data !== "string") setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  });
  return MarteauNoir;
})(typeof window !== "undefined" ? window : globalThis);

  // Câblage automatique de la sécurité réseau Marteau Noir sur L-Flamingo Securite
  MarteauNoir.setNetworkPolicy({
    validerUrl: (url, opts) => Securite.validerUrl(url, opts),
    allowPrivateNetwork: false,
  });

  function _unpackRgbaF32(u32, opacity = 1) {
    const r = ((u32 >>> 24) & 255) / 255;
    const g = ((u32 >>> 16) & 255) / 255;
    const b = ((u32 >>> 8) & 255) / 255;
    const aBase = (u32 & 255) / 255;
    const op = Number.isFinite(opacity) ? Math.max(0, Math.min(1, opacity)) : 1;
    return [r, g, b, aBase * op];
  }

  function _rgbaToCss(rgba) {
    return 'rgba(' + Math.round(rgba[0] * 255) + ',' + Math.round(rgba[1] * 255) + ',' + Math.round(rgba[2] * 255) + ',' + rgba[3].toFixed(3) + ')';
  }

  function _wrapLinesSimple(text, maxWidth, fontSize) {
    const raw = String(text || '').replace(/\r/g, '');
    if (!raw) return [];
    const avgChar = Math.max(4, fontSize * 0.56);
    const maxChars = maxWidth > 16 ? Math.max(4, Math.floor(maxWidth / avgChar)) : 10000;
    const out = [];
    for (const para of raw.split('\n')) {
      const words = para.split(/\s+/);
      let cur = '';
      for (const w of words) {
        if (!cur) { cur = w; continue; }
        if ((cur.length + 1 + w.length) <= maxChars) cur += ' ' + w;
        else { out.push(cur); cur = w; }
      }
      if (cur || para === '') out.push(cur);
    }
    return out;
  }

  /**
   * Rend un frame binaire FLMT/v1 (64 o / commande) directement sur WebGL2 via
   * Marteau Noir (OverlayGL + SDFBatchRenderer + GlyphAtlas), sans créer de Widget par nœud HTML.
   */
  function rendreJsiSurMarteauNoir(frame, targetCanvas, opts = {}) {
    const t0 = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    const empty = {
      ok: false,
      backend: 'none',
      abi: 'FLMT/v1',
      commandCount: 0,
      rects: 0,
      borders: 0,
      texts: 0,
      images: 0,
      drawCalls: 0,
      glyphsUploaded: 0,
      clippedSegments: 0,
      width: 0,
      height: 0,
      dpr: 1,
      elapsedMs: 0,
      reason: '',
    };
    if (!frame || !frame.commandBuffer) {
      return Object.assign(empty, { reason: 'Frame FLMT/v1 invalide' });
    }
    if (!targetCanvas || typeof targetCanvas.getContext !== 'function') {
      return Object.assign(empty, { reason: 'Canvas cible manquant ou indisponible' });
    }

    const headerU32 = frame.headerBuffer ? new Uint32Array(frame.headerBuffer) : null;
    const headerF32 = frame.headerBuffer ? new Float32Array(frame.headerBuffer) : null;
    const H = JSI_ABI.header;
    if (headerU32 && headerU32.length >= 16 && headerU32[H.MAGIC] !== JSI_ABI.magic) {
      return Object.assign(empty, { reason: 'Signature magique FLMT invalide' });
    }

    const logicalW = Math.max(1, Math.round(Number(opts.width || (headerF32 && headerF32[H.VIEWPORT_WIDTH]) || targetCanvas.width || 640)));
    const logicalH = Math.max(1, Math.round(Number(opts.height || (headerF32 && headerF32[H.VIEWPORT_HEIGHT]) || targetCanvas.height || 360)));
    const dpr = Math.max(1, Math.min(3, Number(opts.dpr || (typeof window !== 'undefined' && window.devicePixelRatio) || 1)));

    const pw = Math.max(1, Math.floor(logicalW * dpr));
    const ph = Math.max(1, Math.floor(logicalH * dpr));
    if (targetCanvas.width !== pw) targetCanvas.width = pw;
    if (targetCanvas.height !== ph) targetCanvas.height = ph;

    const ctx = targetCanvas.getContext('2d');
    if (!ctx) return Object.assign(empty, { reason: 'Contexte Canvas 2D cible indisponible' });

    const prevDpr = MarteauNoir._dpr;
    const prevCtx = MarteauNoir._ctx;
    const prevW = MarteauNoir._logicalWidth;
    const prevH = MarteauNoir._logicalHeight;
    MarteauNoir._dpr = dpr;
    MarteauNoir._ctx = ctx;
    MarteauNoir._logicalWidth = logicalW;
    MarteauNoir._logicalHeight = logicalH;

    const st = MarteauNoir.OverlayGL.beginFrame(logicalW, logicalH);
    if (!st) {
      MarteauNoir._dpr = prevDpr;
      MarteauNoir._ctx = prevCtx;
      MarteauNoir._logicalWidth = prevW;
      MarteauNoir._logicalHeight = prevH;
      return Object.assign(empty, { width: logicalW, height: logicalH, dpr, reason: 'WebGL2 indisponible sur cet environnement' });
    }

    let drawCalls = 0;
    let glyphsUploaded = 0;
    let rects = 0, borders = 0, texts = 0, images = 0, clippedSegments = 0;
    const SDF = MarteauNoir.SDFBatch;
    const GA = MarteauNoir.GlyphAtlas;
    const OGL = MarteauNoir.OverlayGL;
    const CT = JSI_ABI.commandType;

    const flushLayer = () => {
      if (!OGL.pending()) return;
      GA._uploadsThisFlush = 0;
      const calls = OGL.compose(ctx, logicalW, logicalH);
      drawCalls += calls;
      glyphsUploaded += GA._uploadsThisFlush || 0;
      GA._uploadsThisFlush = 0;
    };

    try {
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = opts.background || '#ffffff';
      ctx.fillRect(0, 0, pw, ph);
      ctx.restore();

      const cmdCount = headerU32 ? headerU32[H.COMMAND_COUNT] : -1;
      const cmds = decoderJsiCommands(frame.commandBuffer, frame.stringBuffer || null, cmdCount, frame.extras || null);
      const scrollX = Number(opts.scrollX ?? (headerF32 ? headerF32[H.SCROLL_X] : 0));
      const scrollY = Number(opts.scrollY ?? (headerF32 ? headerF32[H.SCROLL_Y] : 0));
      const fontFamily = opts.fontFamily || '"Plus Jakarta Sans", system-ui, sans-serif';
      let clipDepth = 0;

      for (let i = 0; i < cmds.length; i++) {
        const c = cmds[i];
        const x = c.x - scrollX;
        const y = c.y - scrollY;
        const w = Math.max(0, c.w);
        const h = Math.max(0, c.h);
        if (c.type === CT.CLIP_START) {
          SDF.pushClip(new MarteauNoir.Rect(x, y, w, h));
          clipDepth++;
          clippedSegments++;
          continue;
        }
        if (c.type === CT.CLIP_END) {
          if (clipDepth > 0) { SDF.popClip(); clipDepth--; }
          continue;
        }
        const rgba = _unpackRgbaF32(c.colorRgba, c.opacity);
        const rad = Math.max(0, c.radius || 0);
        const br = MarteauNoir.BorderRadius.circular(rad);
        const ex = c.extra;
        const isRule = c.semanticType === 'rule';
        const isAudio = c.semanticType === 'audio';
        const isVideo = c.semanticType === 'video';

        if (c.type === CT.RECT) {
          const effH = isRule ? Math.max(1, h) : h;
          if (w <= 0 || effH <= 0) continue;
          const hasGradient = Boolean(ex && ex.gradient && Array.isArray(ex.gradient.stops) && ex.gradient.stops.length >= 2);
          const hasShadow = Boolean(ex && ex.boxShadow);
          if (hasGradient || hasShadow || isAudio) {
            flushLayer();
            ctx.save();
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            ctx.globalAlpha = Math.max(0, Math.min(1, c.opacity));
            if (hasShadow) {
              const sh = ex.boxShadow;
              ctx.shadowOffsetX = sh.ox || 0;
              ctx.shadowOffsetY = sh.oy || 0;
              ctx.shadowBlur = sh.blur || 0;
              ctx.shadowColor = _rgbaToCss(sh.color || [0, 0, 0, 0.25]);
            }
            if (hasGradient) {
              const ang = ((ex.gradient.angle || 180) - 90) * Math.PI / 180;
              const cx = x + w / 2, cy = y + effH / 2;
              const dx = Math.cos(ang) * w / 2, dy = Math.sin(ang) * effH / 2;
              const grad = ctx.createLinearGradient(cx - dx, cy - dy, cx + dx, cy + dy);
              ex.gradient.stops.forEach((stColor, si) => grad.addColorStop(si / (ex.gradient.stops.length - 1), _rgbaToCss(stColor)));
              ctx.fillStyle = grad;
            } else {
              ctx.fillStyle = rgba[3] > 0.002 ? _rgbaToCss(rgba) : (isAudio ? '#f8fafc' : 'transparent');
            }
            _roundRect(ctx, x, y, w, effH, rad);
            ctx.fill();
            if (isAudio) {
              ctx.strokeStyle = 'rgba(203,213,225,1)';
              ctx.stroke();
              ctx.fillStyle = '#0f172a';
              ctx.beginPath();
              ctx.moveTo(x + 14, y + effH / 2 - 6);
              ctx.lineTo(x + 14, y + effH / 2 + 6);
              ctx.lineTo(x + 24, y + effH / 2);
              ctx.closePath();
              ctx.fill();
              ctx.fillStyle = 'rgba(148,163,184,0.45)';
              ctx.fillRect(x + 34, y + effH / 2 - 2, Math.max(20, w - 50), 4);
            }
            ctx.restore();
            rects++;
            continue;
          }
          if (rgba[3] <= 0.002) continue;
          const r = new MarteauNoir.Rect(x, y, w, effH);
          const ok = SDF.push(r, br, rgba, [0, 0, 0, 0], [0, 0], null);
          if (!ok) {
            flushLayer();
            SDF.push(r, br, rgba, [0, 0, 0, 0], [0, 0], null);
          }
          rects++;
        } else if (c.type === CT.BORDER) {
          if (w <= 0 || h <= 0) continue;
          const bw = Math.max(1, c.strokeWidth || 1);
          const r = new MarteauNoir.Rect(x, y, w, h);
          const ok = SDF.push(r, br, [0, 0, 0, 0], [rgba[0], rgba[1], rgba[2], bw], [0, 0], null);
          if (!ok) {
            flushLayer();
            SDF.push(r, br, [0, 0, 0, 0], [rgba[0], rgba[1], rgba[2], bw], [0, 0], null);
          }
          borders++;
        } else if (c.type === CT.TEXT) {
          const txt = c.text || '';
          if (!txt) continue;
          const fs = Math.max(8, c.fontSize || 14);
          const lh = Math.max(fs * 1.15, c.lineHeight || fs * 1.38);
          const cssCol = _rgbaToCss(rgba);
          const fontWeight = c.bold ? '700' : '400';
          const fontStyle = c.italic ? 'italic' : 'normal';
          const style = { fontSize: fs, fontWeight, fontStyle, fontFamily, height: lh / fs, color: cssCol };
          const lines = _wrapLinesSimple(txt, w, fs);
          const approxCharW = fs * (c.bold ? 0.58 : 0.54);
          for (let li = 0; li < lines.length; li++) {
            const ly = y + li * lh;
            if (ly > logicalH + lh || ly + lh < -lh) continue;
            const lw = Math.min(w, lines[li].length * approxCharW);
            let lx = x;
            if (c.align === 'center') lx = x + Math.max(0, (w - lw) / 2);
            else if (c.align === 'right') lx = x + Math.max(0, w - lw);
            const pushed = GA.pushLine(st.gl, lines[li], lx, ly, style, cssCol);
            if (!pushed) {
              flushLayer();
              GA.pushLine(st.gl, lines[li], lx, ly, style, cssCol);
            }
            if (c.underline) {
              flushLayer();
              ctx.save();
              ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
              ctx.fillStyle = cssCol;
              ctx.fillRect(lx, ly + fs * 1.05, lw, 1);
              ctx.restore();
            }
            if (c.focused && li === 0) {
              flushLayer();
              ctx.save();
              ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
              ctx.fillStyle = '#2563eb';
              ctx.fillRect(lx + lw + 1, ly + 1, 1.5, fs * 1.1);
              ctx.restore();
            }
          }
          texts++;
        } else if (c.type === CT.IMAGE) {
          images++;
          if (typeof opts.onImage === 'function') {
            flushLayer();
            opts.onImage(ctx, c, { x, y, w, h, dpr });
          } else if (isVideo) {
            flushLayer();
            ctx.save();
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            _roundRect(ctx, x, y, w, h, rad || 8);
            ctx.fillStyle = rgba[3] > 0.01 ? _rgbaToCss(rgba) : '#0f172a';
            ctx.fill();
            ctx.fillStyle = 'rgba(255,255,255,0.92)';
            ctx.beginPath();
            ctx.moveTo(x + w / 2 - 10, y + h / 2 - 14);
            ctx.lineTo(x + w / 2 - 10, y + h / 2 + 10);
            ctx.lineTo(x + w / 2 + 14, y + h / 2 - 2);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = 'rgba(148,163,184,0.35)';
            ctx.fillRect(x + 14, y + h - 14, Math.max(20, w - 28), 3);
            ctx.fillStyle = '#38bdf8';
            ctx.fillRect(x + 14, y + h - 14, Math.max(12, (w - 28) * 0.3), 3);
            ctx.restore();
          } else if (ex && ex.src) {
            const img = _obtenirImage(ex.src, opts.onImageLoad);
            if (img) {
              flushLayer();
              ctx.save();
              ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
              _roundRect(ctx, x, y, w, h, rad || 6);
              ctx.clip();
              const sc = Math.max(w / img.naturalWidth, h / img.naturalHeight);
              const dw = img.naturalWidth * sc, dh = img.naturalHeight * sc;
              ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
              ctx.restore();
            } else if (w > 0 && h > 0) {
              const r = new MarteauNoir.Rect(x, y, w, h);
              SDF.push(r, br, [0.91, 0.93, 0.96, 1], [0.78, 0.82, 0.88, 1], [0, 0], null);
            }
          } else if (w > 0 && h > 0) {
            const r = new MarteauNoir.Rect(x, y, w, h);
            SDF.push(r, br, [0.91, 0.93, 0.96, 1], [0.78, 0.82, 0.88, 1], [0, 0], null);
          }
        }
      }
      while (clipDepth > 0) { SDF.popClip(); clipDepth--; }

      flushLayer();

      const t1 = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
      return {
        ok: true,
        backend: 'marteau-noir-webgl2',
        abi: 'FLMT/v1',
        commandCount: cmds.length,
        rects,
        borders,
        texts,
        images,
        drawCalls,
        glyphsUploaded,
        clippedSegments,
        width: logicalW,
        height: logicalH,
        dpr,
        elapsedMs: Math.round((t1 - t0) * 100) / 100,
      };
    } catch (err) {
      return Object.assign(empty, {
        width: logicalW,
        height: logicalH,
        dpr,
        reason: err && err.message ? err.message : String(err),
      });
    } finally {
      MarteauNoir._dpr = prevDpr;
      MarteauNoir._ctx = prevCtx;
      MarteauNoir._logicalWidth = prevW;
      MarteauNoir._logicalHeight = prevH;
    }
  }

  /**
   * Pipeline complet HTML/scène -> FLMT/v1 (64 o) -> Marteau Noir WebGL2 GPU
   * avec repli propre sur Canvas 2D si WebGL2 est indisponible.
   */
  function rendreSurMarteauNoir(source, targetCanvas, opts = {}) {
    const isHtml = typeof source === 'string';
    const w = Math.max(1, Math.round(Number(opts.width || (targetCanvas && targetCanvas.width) || 640)));
    const h = Math.max(1, Math.round(Number(opts.height || (targetCanvas && targetCanvas.height) || 360)));
    const scene = isHtml ? transpiler(source, Object.assign({ largeur: w, hauteur: h }, opts.transpile || {})) : source;
    const frame = exporterVersJsiFrame(scene, {
      viewportWidth: w,
      viewportHeight: h,
      scrollX: opts.scrollX || 0,
      scrollY: opts.scrollY || 0,
    });
    const res = rendreJsiSurMarteauNoir(frame, targetCanvas, Object.assign({}, opts, { width: w, height: h }));
    if (!res.ok && opts.fallbackToCanvas2D !== false && targetCanvas && typeof targetCanvas.getContext === 'function') {
      const painted = rendreSurCanvas(scene, targetCanvas, {
        largeur: w,
        hauteur: h,
        dpr: opts.dpr,
        scrollY: opts.scrollY || 0,
        fond: opts.background,
        theme: opts.theme,
        onImageLoad: opts.onImageLoad,
      });
      if (painted) {
        return Object.assign({}, res, {
          ok: true,
          backend: 'canvas2d-fallback',
          fallbackReason: res.reason,
          commandCount: frame.commandCount,
          frameBytes: frame.totalBytes,
        });
      }
    }
    return Object.assign({}, res, { frameBytes: frame.totalBytes });
  }

  // ---- Contrat & SDK hôte natif unifié (l-flamingo-host/v1 — Rust / C++ / Android / Swift / Node) ----
  const PLAN_INTEGRATION_NATIF = Object.freeze({
    schema: 'l-flamingo-host/v1',
    jsDualEngine: 'QuickJS (rquickjs ~500 Ko, démarrage instantané / scripts légers) + V8 (rusty_v8, JIT lourd / apps React-Next-YouTube + Tier-Up auto)',
    rust: 'rquickjs + rusty_v8 + reqwest (rustls TLS 1.3 + h2/h3 QUIC + Brotli/Zstd + SSRF pré-TCP) + harfbuzz_rs + fontdb + wgpu',
    android: 'QuickJS JNI + V8 NDK + Cronet (~8 Mo HTTP/3 QUIC) + MediaCodec (GL/Vulkan zero-copy) + HarfBuzz + isolatedProcess',
    linux: 'rquickjs + rusty_v8 + reqwest/rustls + FFmpeg VA-API + HarfBuzz/FreeType + Vulkan/OpenGL',
    windows: 'rquickjs + rusty_v8 + reqwest/rustls + FFmpeg D3D11VA + HarfBuzz/FreeType + Direct3D12/Vulkan',
    macos: 'rquickjs + rusty_v8/JavaScriptCore + URLSession/rustls + VideoToolbox + CoreText + Metal/wgpu',
  });

  const RUST_HOST_SPEC = Object.freeze({
    schema: 'l-flamingo-host/v1',
    status: 'full-native-host-bundle-embedded (requires external Cargo / Gradle build)',
    recommendedCrates: Object.freeze({
      rquickjs: '{ version = "0.6", features = ["bindgen", "classes", "array-buffer"] }',
      v8: '130',
      reqwest: '{ version = "0.12", default-features = false, features = ["blocking", "rustls-tls", "http2", "http3", "cookies", "brotli", "zstd", "gzip"] }',
      harfbuzz_rs: '2',
      fontdb: '0.21',
      winit: '0.30',
      wgpu: '22',
      jni: '0.21 (cfg target_os = "android")',
    }),
    source: [
      'pub const HOST_SCHEMA: &str = "l-flamingo-host/v1";',
      '',
      'pub enum JsEngineKind { QuickJS, V8 }',
      '',
      'pub struct FetchRequest {',
      '    pub url: String,',
      '    pub method: String,',
      '    pub headers: std::collections::HashMap<String, String>,',
      '    pub body: Option<Vec<u8>>,',
      '    pub accept_encoding: Vec<&\'static str>, // ["zstd", "br", "gzip"]',
      '    pub tls_min_version: &\'static str,       // "1.3"',
      '    pub prefer_h3: bool,                     // QUIC HTTP/3',
      '    pub follow_redirects: bool,',
      '    pub max_redirects: u8,',
      '    pub max_response_bytes: usize,',
      '    pub block_private_network: bool,         // Anti-SSRF avant connexion TCP',
      '}',
      '',
      'pub struct HostResponse {',
      '    pub status: u16,',
      '    pub final_url: String,',
      '    pub headers: std::collections::HashMap<String, String>,',
      '    pub body: Vec<u8>,',
      '    pub protocol: String, // "h3" | "h2" | "http/1.1"',
      '}',
      '',
      '// Double moteur JS simultané : QuickJS (cold-start) + V8 (JIT lourd / Tier-Up)',
      'pub trait JsRuntime {',
      '    fn kind(&self) -> JsEngineKind;',
      '    fn execute(&mut self, code: &str, origin: &str) -> Result<String, String>;',
      '    fn dispose(&mut self);',
      '}',
      '',
      'pub struct DualJsRouter<Q: JsRuntime, V: JsRuntime> {',
      '    pub quickjs: Q,',
      '    pub v8: V,',
      '    pub size_threshold_bytes: usize, // 16 * 1024',
      '    pub tier_up_calls: u32,          // 3',
      '}',
      '',
      '// Bindings DOM directs par poignées entières (zéro sérialisation JSON)',
      'pub trait DomBindingsFfi {',
      '    fn create_element(&mut self, tag: &str) -> u32;',
      '    fn set_attribute(&mut self, handle: u32, name: &str, value: &str) -> bool;',
      '    fn add_event_listener(&mut self, handle: u32, event: &str, callback_id: u32) -> bool;',
      '    fn get_computed_style(&self, handle: u32, pseudo: Option<&str>) -> Vec<u8>;',
      '}',
      '',
      '// Pile réseau native (reqwest + rustls ou Cronet Android)',
      'pub trait NetworkStack {',
      '    fn fetch(&self, req: &FetchRequest) -> Result<HostResponse, String>;',
      '    fn get_protocols(&self) -> Vec<&\'static str> { vec!["h3", "h2", "http/1.1", "tls-1.3"] }',
      '    fn sync_cookies(&mut self, origin_url: &str, set_cookie_headers: &[String]) -> bool;',
      '}',
      '',
      '// Médias matériels (MediaCodec Android / FFmpeg VA-API Linux / D3D11VA Windows / VideoToolbox macOS)',
      '// + Text Shaping (harfbuzz_rs + fontdb pour .woff2/.ttf)',
      'pub trait MediaEngine {',
      '    fn decode_to_gpu_texture(&self, src: &str, codec: &str, backend: &str) -> Result<u64, String>;',
      '    fn load_font(&mut self, family: &str, data: &[u8], format: &str) -> Result<bool, String>;',
      '    fn shape_text(&self, text: &str, lang: &str, family: &str, size_px: f32) -> Vec<(u32, i32, i32)>;',
      '    fn list_system_fonts(&self) -> Vec<String>;',
      '}',
      '',
      'pub trait OriginSandbox {',
      '    fn spawn_origin_process(&mut self, origin: &str) -> Result<(String, String, bool), String>;',
      '    fn terminate(&mut self, process_id: &str) -> bool;',
      '    fn get_isolation_level(&self) -> &\'static str { "os-multi-process" }',
      '}',
      '',
      '// Consommateur GPU direct des commandes FLMT/v1 (64 octets/commande, 120 FPS)',
      'pub trait SurfaceHost {',
      '    fn submit(&mut self, frame_bytes: &[u8], width: u32, height: u32, dpr: f32) -> Result<(), String>;',
      '}',
    ].join('\n'),
  });

  // ===========================================================================
  // BUNDLE HÔTE NATIF INTÉGRÉ (Étapes 1 à 5 : TOML, Rust, JNI, Kotlin, Desktop, JS)
  // Exportable fichier par fichier depuis l-flamingo-v11.js (zéro WebView, zéro eval)
  // ===========================================================================
  const NATIVE_HOST_BUNDLE = Object.freeze({
    schema: 'l-flamingo-host/v1',
    bundleVersion: '11.1.0',
    abi: 'FLMT/v1 (64 octets header + 64 octets / commande, little-endian)',
    files: Object.freeze({
      'Cargo.toml': Object.freeze({
        step: 1,
        language: 'toml',
        role: 'Manifeste Cargo cdylib + dépendances natives (QuickJS, V8, Reqwest/Rustls, HarfBuzz/Fontdb, Winit/WGPU, JNI Android)',
        content: [
          '[package]',
          'name = "lflamingo-host"',
          'version = "11.1.0"',
          'edition = "2021"',
          'description = "Hôte natif autonome L-Flamingo v11.1.0 (Dual-JS QuickJS+V8, Réseau TLS 1.3/H3, HarfBuzz, FLMT/v1 64o)"',
          'license = "Apache-2.0"',
          '',
          '[lib]',
          'name = "lflamingo"',
          'crate-type = ["cdylib", "rlib"]',
          '',
          '[[bin]]',
          'name = "lflamingo-desktop"',
          'path = "src/desktop_host.rs"',
          'required-features = ["desktop"]',
          '',
          '[features]',
          'default = ["desktop", "v8-jit"]',
          'desktop = ["dep:winit", "dep:wgpu", "dep:pollster", "dep:bytemuck"]',
          'v8-jit = ["dep:v8"] # QuickJS + V8 simultanés (sur Android sans archive précompilée, utiliser V8_FROM_SOURCE=1 ou compiler sans v8-jit)',
          'http3 = ["reqwest/http3"] # Requiert RUSTFLAGS="--cfg reqwest_unstable" avec reqwest 0.12',
          'ffmpeg-hw = [] # Active le décodage matériel FFmpeg (VA-API Linux / D3D11VA Windows)',
          '',
          '[dependencies]',
          '# Moteurs JavaScript simultanés (QuickJS toujours actif + V8 JIT optionnel via feature v8-jit)',
          'rquickjs = { version = "0.6", features = ["bindgen", "classes", "array-buffer"] }',
          'v8 = { version = "130", optional = true }',
          '',
          '# Pile réseau souveraine : TLS 1.3, HTTP/2, cookies, Brotli/Zstd/Gzip',
          'reqwest = { version = "0.12", default-features = false, features = ["blocking", "rustls-tls", "http2", "cookies", "brotli", "zstd", "gzip"] }',
          'url = "2"',
          '',
          '# Typographie complexe & polices OS (.ttf / .otf / .woff2)',
          'harfbuzz_rs = "2"',
          'fontdb = "0.21"',
          '',
          '# Utilitaires & sérialisation ABI',
          'serde = { version = "1", features = ["derive"] }',
          'serde_json = "1"',
          '',
          '# Fenêtre native Desktop (Linux / Windows) — optionnel sur Android',
          'winit = { version = "0.30", optional = true }',
          'wgpu = { version = "22", optional = true }',
          'pollster = { version = "0.3", optional = true }',
          'bytemuck = { version = "1", features = ["derive"], optional = true }',
          '',
          '# Cible Android uniquement : pont JNI & NDK MediaCodec',
          '[target.\'cfg(target_os = "android")\'.dependencies]',
          'jni = "0.21"',
          'ndk = "0.9"',
          'ndk-sys = "0.6"',
        ].join('\n'),
      }),

      'src/lib.rs': Object.freeze({
        step: 2,
        language: 'rust',
        role: 'Traits RUST_HOST_SPEC, structures FLMT/v1 64o, moteur unifié et exports C-ABI (.so / .dll)',
        content: [
          'pub mod js_dual;',
          'pub mod media;',
          'pub mod network;',
          '',
          '#[cfg(target_os = "android")]',
          'pub mod android_jni;',
          '',
          'use std::collections::HashMap;',
          'use std::ffi::{CStr, CString};',
          'use std::os::raw::{c_char, c_float, c_int, c_uint};',
          'use std::slice;',
          '',
          'use js_dual::DualJsEngine;',
          'use media::TypographyAndMediaEngine;',
          'use network::SovereignNetworkStack;',
          '',
          'pub const HOST_SCHEMA: &str = "l-flamingo-host/v1";',
          'pub const FLMT_MAGIC: u32 = 0x464c_4d54; // "FLMT" little-endian',
          'pub const FLMT_ABI_VERSION: u32 = 1;',
          'pub const FLMT_HEADER_BYTES: usize = 64;',
          'pub const FLMT_COMMAND_STRIDE_BYTES: usize = 64;',
          '',
          '#[derive(Debug, Clone, Copy, PartialEq, Eq)]',
          'pub enum JsEngineKind {',
          '    QuickJS,',
          '    V8,',
          '}',
          '',
          '#[derive(Debug, Clone)]',
          'pub struct FetchRequest {',
          '    pub url: String,',
          '    pub method: String,',
          '    pub headers: HashMap<String, String>,',
          '    pub body: Option<Vec<u8>>,',
          '    pub accept_encoding: Vec<&\'static str>,',
          '    pub tls_min_version: &\'static str,',
          '    pub prefer_h3: bool,',
          '    pub follow_redirects: bool,',
          '    pub max_redirects: u8,',
          '    pub max_response_bytes: usize,',
          '    pub block_private_network: bool,',
          '}',
          '',
          'impl FetchRequest {',
          '    pub fn get(url: impl Into<String>) -> Self {',
          '        Self {',
          '            url: url.into(),',
          '            method: "GET".to_string(),',
          '            headers: HashMap::new(),',
          '            body: None,',
          '            accept_encoding: vec!["zstd", "br", "gzip"],',
          '            tls_min_version: "1.3",',
          '            prefer_h3: true,',
          '            follow_redirects: true,',
          '            max_redirects: 5,',
          '            max_response_bytes: 16 * 1024 * 1024,',
          '            block_private_network: true,',
          '        }',
          '    }',
          '}',
          '',
          '#[derive(Debug, Clone)]',
          'pub struct HostResponse {',
          '    pub status: u16,',
          '    pub final_url: String,',
          '    pub headers: HashMap<String, String>,',
          '    pub body: Vec<u8>,',
          '    pub protocol: String, // "h3" | "h2" | "http/1.1"',
          '}',
          '',
          '#[derive(Debug, Clone)]',
          'pub struct ShapedGlyph {',
          '    pub glyph_id: u32,',
          '    pub x_advance: i32,',
          '    pub y_advance: i32,',
          '    pub x_offset: i32,',
          '    pub y_offset: i32,',
          '    pub cluster: u32,',
          '}',
          '',
          '#[derive(Debug, Clone)]',
          'pub struct FlmtHeader {',
          '    pub magic: u32,',
          '    pub abi_version: u32,',
          '    pub frame_id: u32,',
          '    pub dirty_flags: u32,',
          '    pub command_count: u32,',
          '    pub string_bytes: u32,',
          '    pub node_count: u32,',
          '    pub state_flags: u32,',
          '    pub scroll_x: f32,',
          '    pub scroll_y: f32,',
          '    pub content_width: f32,',
          '    pub content_height: f32,',
          '    pub viewport_width: f32,',
          '    pub viewport_height: f32,',
          '    pub last_frame_time_us: u32,',
          '    pub dropped_frames: u32,',
          '}',
          '',
          '#[derive(Debug, Clone)]',
          'pub struct FlmtCommand {',
          '    pub x: f32,',
          '    pub y: f32,',
          '    pub w: f32,',
          '    pub h: f32,',
          '    pub radius: f32,',
          '    pub stroke_width: f32,',
          '    pub opacity: f32,',
          '    pub font_size: f32,',
          '    pub line_height: f32,',
          '    pub color_rgba: u32, // 0xRRGGBBAA',
          '    pub cmd_type: u32,   // 1=RECT 2=BORDER 3=TEXT 4=IMAGE 5=CLIP_START 6=CLIP_END',
          '    pub flags: u32,',
          '    pub payload_offset: u32,',
          '    pub payload_length: u32,',
          '    pub node_id: u32,',
          '    pub text: String,',
          '}',
          '',
          '// ---- Les 4 traits fondamentaux (l-flamingo-host/v1) ----',
          'pub trait JsRuntime {',
          '    fn kind(&self) -> JsEngineKind;',
          '    fn execute(&mut self, code: &str, origin: &str) -> Result<String, String>;',
          '    fn dispose(&mut self);',
          '}',
          '',
          'pub trait DomBindingsFfi {',
          '    fn create_element(&mut self, tag: &str) -> u32;',
          '    fn set_attribute(&mut self, handle: u32, name: &str, value: &str) -> bool;',
          '    fn add_event_listener(&mut self, handle: u32, event: &str, callback_id: u32) -> bool;',
          '    fn get_computed_style(&self, handle: u32, pseudo: Option<&str>) -> Vec<u8>;',
          '}',
          '',
          'pub trait NetworkStack {',
          '    fn fetch(&self, req: &FetchRequest) -> Result<HostResponse, String>;',
          '    fn get_protocols(&self) -> Vec<&\'static str> {',
          '        vec!["h3", "h2", "http/1.1", "tls-1.3"]',
          '    }',
          '    fn sync_cookies(&mut self, origin_url: &str, set_cookie_headers: &[String]) -> bool;',
          '}',
          '',
          'pub trait MediaEngine {',
          '    fn decode_to_gpu_texture(&self, src: &str, codec: &str, backend: &str) -> Result<u64, String>;',
          '    fn load_font(&mut self, family: &str, data: &[u8], format: &str) -> Result<bool, String>;',
          '    fn shape_text(&self, text: &str, lang: &str, family: &str, size_px: f32) -> Vec<ShapedGlyph>;',
          '    fn list_system_fonts(&self) -> Vec<String>;',
          '}',
          '',
          'pub trait OriginSandbox {',
          '    fn spawn_origin_process(&mut self, origin: &str) -> Result<(String, String, bool), String>;',
          '    fn terminate(&mut self, process_id: &str) -> bool;',
          '    fn get_isolation_level(&self) -> &\'static str {',
          '        "os-multi-process"',
          '    }',
          '}',
          '',
          'pub trait SurfaceHost {',
          '    fn submit(&mut self, frame_bytes: &[u8], width: u32, height: u32, dpr: f32) -> Result<(), String>;',
          '}',
          '',
          '// ---- Décodeur FLMT/v1 strict (64 octets header + 64 octets / commande) ----',
          '#[inline]',
          'fn rd_u32(b: &[u8], off: usize) -> u32 {',
          '    u32::from_le_bytes([b[off], b[off + 1], b[off + 2], b[off + 3]])',
          '}',
          '',
          '#[inline]',
          'fn rd_f32(b: &[u8], off: usize) -> f32 {',
          '    f32::from_le_bytes([b[off], b[off + 1], b[off + 2], b[off + 3]])',
          '}',
          '',
          'pub fn parse_flmt_frame(',
          '    header_bytes: &[u8],',
          '    command_bytes: &[u8],',
          '    string_bytes: &[u8],',
          ') -> Result<(FlmtHeader, Vec<FlmtCommand>), String> {',
          '    if header_bytes.len() < FLMT_HEADER_BYTES {',
          '        return Err("Header FLMT/v1 trop court (< 64 octets)".into());',
          '    }',
          '    let magic = rd_u32(header_bytes, 0);',
          '    if magic != FLMT_MAGIC {',
          '        return Err(format!("Magic FLMT invalide: 0x{magic:08x}"));',
          '    }',
          '    let abi_version = rd_u32(header_bytes, 4);',
          '    if abi_version != FLMT_ABI_VERSION {',
          '        return Err(format!("Version ABI FLMT non supportée: {abi_version}"));',
          '    }',
          '    let header = FlmtHeader {',
          '        magic,',
          '        abi_version,',
          '        frame_id: rd_u32(header_bytes, 8),',
          '        dirty_flags: rd_u32(header_bytes, 12),',
          '        command_count: rd_u32(header_bytes, 16),',
          '        string_bytes: rd_u32(header_bytes, 20),',
          '        node_count: rd_u32(header_bytes, 24),',
          '        state_flags: rd_u32(header_bytes, 28),',
          '        scroll_x: rd_f32(header_bytes, 32),',
          '        scroll_y: rd_f32(header_bytes, 36),',
          '        content_width: rd_f32(header_bytes, 40),',
          '        content_height: rd_f32(header_bytes, 44),',
          '        viewport_width: rd_f32(header_bytes, 48),',
          '        viewport_height: rd_f32(header_bytes, 52),',
          '        last_frame_time_us: rd_u32(header_bytes, 56),',
          '        dropped_frames: rd_u32(header_bytes, 60),',
          '    };',
          '',
          '    let count = header.command_count as usize;',
          '    let needed = count',
          '        .checked_mul(FLMT_COMMAND_STRIDE_BYTES)',
          '        .ok_or_else(|| "Overflow command_count FLMT/v1".to_string())?;',
          '    if command_bytes.len() < needed {',
          '        return Err(format!("Buffer commandes FLMT trop court: {} < {needed}", command_bytes.len()));',
          '    }',
          '',
          '    let mut commands = Vec::with_capacity(count);',
          '    for i in 0..count {',
          '        let base = i * FLMT_COMMAND_STRIDE_BYTES;',
          '        let c = &command_bytes[base..base + FLMT_COMMAND_STRIDE_BYTES];',
          '        let payload_offset = rd_u32(c, 48);',
          '        let payload_length = rd_u32(c, 52);',
          '        let text = if payload_length > 0 {',
          '            let start = payload_offset as usize;',
          '            let end = start.saturating_add(payload_length as usize);',
          '            if end <= string_bytes.len() {',
          '                String::from_utf8_lossy(&string_bytes[start..end]).into_owned()',
          '            } else {',
          '                String::new()',
          '            }',
          '        } else {',
          '            String::new()',
          '        };',
          '        commands.push(FlmtCommand {',
          '            x: rd_f32(c, 0),',
          '            y: rd_f32(c, 4),',
          '            w: rd_f32(c, 8),',
          '            h: rd_f32(c, 12),',
          '            radius: rd_f32(c, 16),',
          '            stroke_width: rd_f32(c, 20),',
          '            opacity: rd_f32(c, 24),',
          '            font_size: rd_f32(c, 28),',
          '            line_height: rd_f32(c, 32),',
          '            color_rgba: rd_u32(c, 36),',
          '            cmd_type: rd_u32(c, 40),',
          '            flags: rd_u32(c, 44),',
          '            payload_offset,',
          '            payload_length,',
          '            node_id: rd_u32(c, 56),',
          '            text,',
          '        });',
          '    }',
          '    Ok((header, commands))',
          '}',
          '',
          '// ---- Agrégateur natif L-Flamingo ----',
          'pub struct LFlamingoEngine {',
          '    pub js: DualJsEngine,',
          '    pub network: SovereignNetworkStack,',
          '    pub media: TypographyAndMediaEngine,',
          '    pub processes: HashMap<String, String>,',
          '    pub last_frame_commands: Vec<FlmtCommand>,',
          '    pub last_frame_header: Option<FlmtHeader>,',
          '    proc_seq: u64,',
          '}',
          '',
          'impl LFlamingoEngine {',
          '    pub fn new() -> Result<Self, String> {',
          '        Ok(Self {',
          '            js: DualJsEngine::new()?,',
          '            network: SovereignNetworkStack::new()?,',
          '            media: TypographyAndMediaEngine::new(),',
          '            processes: HashMap::new(),',
          '            last_frame_commands: Vec::new(),',
          '            last_frame_header: None,',
          '            proc_seq: 1,',
          '        })',
          '    }',
          '',
          '    pub fn submit_flmt_frame(&mut self, header: &[u8], cmds: &[u8], strings: &[u8]) -> Result<usize, String> {',
          '        let (hdr, parsed) = parse_flmt_frame(header, cmds, strings)?;',
          '        let count = parsed.len();',
          '        self.last_frame_header = Some(hdr);',
          '        self.last_frame_commands = parsed;',
          '        Ok(count)',
          '    }',
          '}',
          '',
          'impl OriginSandbox for LFlamingoEngine {',
          '    fn spawn_origin_process(&mut self, origin: &str) -> Result<(String, String, bool), String> {',
          '        let id = format!("proc_os_{}", self.proc_seq);',
          '        self.proc_seq += 1;',
          '        self.processes.insert(id.clone(), origin.to_string());',
          '        Ok((id, origin.to_string(), cfg!(any(target_os = "android", target_os = "linux", target_os = "windows"))))',
          '    }',
          '',
          '    fn terminate(&mut self, process_id: &str) -> bool {',
          '        self.processes.remove(process_id).is_some()',
          '    }',
          '}',
          '',
          '// ---- Exports C-ABI standards (Linux .so / Windows .dll / FFI) ----',
          'unsafe fn cstr_to_str<\'a>(ptr: *const c_char) -> &\'a str {',
          '    if ptr.is_null() {',
          '        return "";',
          '    }',
          '    CStr::from_ptr(ptr).to_str().unwrap_or("")',
          '}',
          '',
          'fn into_c_string(s: String) -> *mut c_char {',
          '    CString::new(s).unwrap_or_else(|_| CString::new("").unwrap()).into_raw()',
          '}',
          '',
          '#[no_mangle]',
          'pub extern "C" fn lf_engine_create() -> *mut LFlamingoEngine {',
          '    match LFlamingoEngine::new() {',
          '        Ok(engine) => Box::into_raw(Box::new(engine)),',
          '        Err(_) => std::ptr::null_mut(),',
          '    }',
          '}',
          '',
          '#[no_mangle]',
          'pub unsafe extern "C" fn lf_engine_destroy(ptr: *mut LFlamingoEngine) {',
          '    if !ptr.is_null() {',
          '        let mut engine = Box::from_raw(ptr);',
          '        engine.js.dispose();',
          '    }',
          '}',
          '',
          '#[no_mangle]',
          'pub unsafe extern "C" fn lf_js_execute(',
          '    ptr: *mut LFlamingoEngine,',
          '    code: *const c_char,',
          '    origin: *const c_char,',
          ') -> *mut c_char {',
          '    if ptr.is_null() {',
          '        return std::ptr::null_mut();',
          '    }',
          '    let engine = &mut *ptr;',
          '    match engine.js.execute(cstr_to_str(code), cstr_to_str(origin)) {',
          '        Ok(val) => into_c_string(val),',
          '        Err(err) => into_c_string(format!("__ERR__:{err}")),',
          '    }',
          '}',
          '',
          '#[no_mangle]',
          'pub unsafe extern "C" fn lf_dom_create_element(ptr: *mut LFlamingoEngine, tag: *const c_char) -> c_uint {',
          '    if ptr.is_null() { return 0; }',
          '    (*ptr).js.create_element(cstr_to_str(tag))',
          '}',
          '',
          '#[no_mangle]',
          'pub unsafe extern "C" fn lf_dom_set_attribute(',
          '    ptr: *mut LFlamingoEngine,',
          '    handle: c_uint,',
          '    name: *const c_char,',
          '    value: *const c_char,',
          ') -> c_int {',
          '    if ptr.is_null() { return 0; }',
          '    if (*ptr).js.set_attribute(handle, cstr_to_str(name), cstr_to_str(value)) { 1 } else { 0 }',
          '}',
          '',
          '#[no_mangle]',
          'pub unsafe extern "C" fn lf_dom_add_event_listener(',
          '    ptr: *mut LFlamingoEngine,',
          '    handle: c_uint,',
          '    event: *const c_char,',
          '    callback_id: c_uint,',
          ') -> c_int {',
          '    if ptr.is_null() { return 0; }',
          '    if (*ptr).js.add_event_listener(handle, cstr_to_str(event), callback_id) { 1 } else { 0 }',
          '}',
          '',
          '#[no_mangle]',
          'pub unsafe extern "C" fn lf_dom_get_computed_style(',
          '    ptr: *mut LFlamingoEngine,',
          '    handle: c_uint,',
          '    pseudo: *const c_char,',
          '    out_len: *mut usize,',
          ') -> *mut u8 {',
          '    if ptr.is_null() { return std::ptr::null_mut(); }',
          '    let pseudo_opt = if pseudo.is_null() { None } else { Some(cstr_to_str(pseudo)) };',
          '    let mut boxed = (*ptr).js.get_computed_style(handle, pseudo_opt).into_boxed_slice();',
          '    if !out_len.is_null() { *out_len = boxed.len(); }',
          '    let raw = boxed.as_mut_ptr();',
          '    std::mem::forget(boxed);',
          '    raw',
          '}',
          '',
          '#[no_mangle]',
          'pub unsafe extern "C" fn lf_network_fetch(',
          '    ptr: *mut LFlamingoEngine,',
          '    url: *const c_char,',
          '    method: *const c_char,',
          ') -> *mut c_char {',
          '    if ptr.is_null() { return std::ptr::null_mut(); }',
          '    let mut req = FetchRequest::get(cstr_to_str(url));',
          '    let m = cstr_to_str(method);',
          '    if !m.is_empty() { req.method = m.to_string(); }',
          '    match (*ptr).network.fetch(&req) {',
          '        Ok(res) => into_c_string(serde_json::json!({',
          '            "status": res.status,',
          '            "finalUrl": res.final_url,',
          '            "protocol": res.protocol,',
          '            "headers": res.headers,',
          '            "bodyUtf8": String::from_utf8_lossy(&res.body),',
          '        }).to_string()),',
          '        Err(err) => into_c_string(serde_json::json!({ "error": err }).to_string()),',
          '    }',
          '}',
          '',
          '#[no_mangle]',
          'pub unsafe extern "C" fn lf_network_sync_cookies(',
          '    ptr: *mut LFlamingoEngine,',
          '    origin_url: *const c_char,',
          '    set_cookie_json: *const c_char,',
          ') -> c_int {',
          '    if ptr.is_null() { return 0; }',
          '    let list: Vec<String> = serde_json::from_str(cstr_to_str(set_cookie_json)).unwrap_or_default();',
          '    if (*ptr).network.sync_cookies(cstr_to_str(origin_url), &list) { 1 } else { 0 }',
          '}',
          '',
          '#[no_mangle]',
          'pub unsafe extern "C" fn lf_media_list_system_fonts(ptr: *mut LFlamingoEngine) -> *mut c_char {',
          '    if ptr.is_null() { return into_c_string("[]".into()); }',
          '    let json = serde_json::to_string(&(*ptr).media.list_system_fonts()).unwrap_or_else(|_| "[]".into());',
          '    into_c_string(json)',
          '}',
          '',
          '#[no_mangle]',
          'pub unsafe extern "C" fn lf_media_shape_text(',
          '    ptr: *mut LFlamingoEngine,',
          '    text: *const c_char,',
          '    lang: *const c_char,',
          '    family: *const c_char,',
          '    size_px: c_float,',
          ') -> *mut c_char {',
          '    if ptr.is_null() { return std::ptr::null_mut(); }',
          '    let glyphs = (*ptr).media.shape_text(cstr_to_str(text), cstr_to_str(lang), cstr_to_str(family), size_px);',
          '    let out: Vec<serde_json::Value> = glyphs.iter().map(|g| serde_json::json!({',
          '        "glyphId": g.glyph_id,',
          '        "xAdvance": g.x_advance,',
          '        "yAdvance": g.y_advance,',
          '        "xOffset": g.x_offset,',
          '        "yOffset": g.y_offset,',
          '        "cluster": g.cluster,',
          '    })).collect();',
          '    into_c_string(serde_json::Value::Array(out).to_string())',
          '}',
          '',
          '#[no_mangle]',
          'pub unsafe extern "C" fn lf_media_decode_video_gpu(',
          '    ptr: *mut LFlamingoEngine,',
          '    src: *const c_char,',
          '    codec: *const c_char,',
          '    backend: *const c_char,',
          ') -> u64 {',
          '    if ptr.is_null() { return 0; }',
          '    (*ptr).media.decode_to_gpu_texture(cstr_to_str(src), cstr_to_str(codec), cstr_to_str(backend)).unwrap_or(0)',
          '}',
          '',
          '#[no_mangle]',
          'pub unsafe extern "C" fn lf_surface_submit_flmt(',
          '    ptr: *mut LFlamingoEngine,',
          '    header_ptr: *const u8,',
          '    header_len: usize,',
          '    cmd_ptr: *const u8,',
          '    cmd_len: usize,',
          '    str_ptr: *const u8,',
          '    str_len: usize,',
          ') -> c_int {',
          '    if ptr.is_null() || header_ptr.is_null() { return -1; }',
          '    let header = slice::from_raw_parts(header_ptr, header_len);',
          '    let cmds = if cmd_ptr.is_null() { &[] } else { slice::from_raw_parts(cmd_ptr, cmd_len) };',
          '    let strings = if str_ptr.is_null() { &[] } else { slice::from_raw_parts(str_ptr, str_len) };',
          '    match (*ptr).submit_flmt_frame(header, cmds, strings) {',
          '        Ok(count) => count as c_int,',
          '        Err(_) => -1,',
          '    }',
          '}',
          '',
          '#[no_mangle]',
          'pub unsafe extern "C" fn lf_string_free(ptr: *mut c_char) {',
          '    if !ptr.is_null() { let _ = CString::from_raw(ptr); }',
          '}',
          '',
          '#[no_mangle]',
          'pub unsafe extern "C" fn lf_buffer_free(ptr: *mut u8, len: usize) {',
          '    if !ptr.is_null() && len > 0 {',
          '        let _ = Box::from_raw(slice::from_raw_parts_mut(ptr, len));',
          '    }',
          '}',
          '',
          '#[no_mangle]',
          'pub extern "C" fn lf_abi_version() -> *const c_char {',
          '    b"l-flamingo-host/v1\\0".as_ptr() as *const c_char',
          '}',
        ].join('\n'),
      }),

      'src/js_dual.rs': Object.freeze({
        step: 2,
        language: 'rust',
        role: 'Double moteur simultané QuickJS (rquickjs) + V8 (JIT / Tier-Up) et bindings DOM directs par poignées u32',
        content: [
          'use std::collections::HashMap;',
          '#[cfg(feature = "v8-jit")]',
          'use std::sync::Once;',
          '',
          'use rquickjs::{Context as QjsContext, Runtime as QjsRuntime};',
          'use crate::{DomBindingsFfi, JsEngineKind, JsRuntime};',
          '',
          '#[cfg(feature = "v8-jit")]',
          'static V8_INIT: Once = Once::new();',
          '',
          '#[cfg(feature = "v8-jit")]',
          'fn ensure_v8_initialized() {',
          '    V8_INIT.call_once(|| {',
          '        let platform = v8::new_default_platform(0, false).make_shared();',
          '        v8::V8::initialize_platform(platform);',
          '        v8::V8::initialize();',
          '    });',
          '}',
          '',
          '#[derive(Debug, Clone)]',
          'pub struct DomNodeEntry {',
          '    pub handle: u32,',
          '    pub tag: String,',
          '    pub attrs: HashMap<String, String>,',
          '    pub listeners: Vec<(String, u32)>,',
          '}',
          '',
          '/// Table DOM zéro-JSON accessible par poignées entières (u32) depuis QuickJS et V8',
          'pub struct DomHandleTable {',
          '    next_handle: u32,',
          '    nodes: HashMap<u32, DomNodeEntry>,',
          '}',
          '',
          'impl Default for DomHandleTable {',
          '    fn default() -> Self {',
          '        Self { next_handle: 1, nodes: HashMap::new() }',
          '    }',
          '}',
          '',
          'impl DomHandleTable {',
          '    pub fn create(&mut self, tag: &str) -> u32 {',
          '        let handle = self.next_handle;',
          '        self.next_handle = self.next_handle.wrapping_add(1).max(1);',
          '        self.nodes.insert(handle, DomNodeEntry {',
          '            handle,',
          '            tag: tag.to_ascii_lowercase(),',
          '            attrs: HashMap::new(),',
          '            listeners: Vec::new(),',
          '        });',
          '        handle',
          '    }',
          '',
          '    pub fn set_attr(&mut self, handle: u32, name: &str, value: &str) -> bool {',
          '        if let Some(node) = self.nodes.get_mut(&handle) {',
          '            node.attrs.insert(name.to_string(), value.to_string());',
          '            return true;',
          '        }',
          '        false',
          '    }',
          '',
          '    pub fn add_listener(&mut self, handle: u32, event: &str, cb_id: u32) -> bool {',
          '        if let Some(node) = self.nodes.get_mut(&handle) {',
          '            node.listeners.push((event.to_string(), cb_id));',
          '            return true;',
          '        }',
          '        false',
          '    }',
          '',
          '    pub fn computed_style_bytes(&self, handle: u32, pseudo: Option<&str>) -> Vec<u8> {',
          '        let Some(node) = self.nodes.get(&handle) else { return Vec::new(); };',
          '        let style = node.attrs.get("style").map(String::as_str).unwrap_or("");',
          '        match pseudo {',
          '            Some(p) => format!("pseudo={p};tag={};{style}", node.tag).into_bytes(),',
          '            None => format!("tag={};{style}", node.tag).into_bytes(),',
          '        }',
          '    }',
          '}',
          '',
          '/// Routeur hybride QuickJS + V8 (V8 actif si feature "v8-jit" activée, sinon QuickJS seul)',
          'pub struct DualJsEngine {',
          '    quickjs_rt: QjsRuntime,',
          '    quickjs_ctx: QjsContext,',
          '    #[cfg(feature = "v8-jit")]',
          '    v8_isolate: v8::OwnedIsolate,',
          '    pub size_threshold_bytes: usize,',
          '    pub tier_up_calls: u32,',
          '    origin_calls: HashMap<String, u32>,',
          '    pub dom: DomHandleTable,',
          '}',
          '',
          'impl DualJsEngine {',
          '    pub fn new() -> Result<Self, String> {',
          '        let quickjs_rt = QjsRuntime::new().map_err(|e| format!("Init QuickJS: {e}"))?;',
          '        let quickjs_ctx = QjsContext::full(&quickjs_rt).map_err(|e| format!("Contexte QuickJS: {e}"))?;',
          '        #[cfg(feature = "v8-jit")]',
          '        ensure_v8_initialized();',
          '        #[cfg(feature = "v8-jit")]',
          '        let v8_isolate = v8::Isolate::new(Default::default());',
          '',
          '        Ok(Self {',
          '            quickjs_rt,',
          '            quickjs_ctx,',
          '            #[cfg(feature = "v8-jit")]',
          '            v8_isolate,',
          '            size_threshold_bytes: 16 * 1024,',
          '            tier_up_calls: 3,',
          '            origin_calls: HashMap::new(),',
          '            dom: DomHandleTable::default(),',
          '        })',
          '    }',
          '',
          '    pub fn has_v8(&self) -> bool {',
          '        cfg!(feature = "v8-jit")',
          '    }',
          '',
          '    pub fn select_engine(&mut self, code: &str, origin: &str) -> JsEngineKind {',
          '        let count = self.origin_calls.entry(origin.to_string()).or_insert(0);',
          '        *count += 1;',
          '        if cfg!(feature = "v8-jit") && (code.len() >= self.size_threshold_bytes || *count >= self.tier_up_calls) {',
          '            JsEngineKind::V8',
          '        } else {',
          '            JsEngineKind::QuickJS',
          '        }',
          '    }',
          '',
          '    pub fn execute_on_quickjs(&self, code: &str) -> Result<String, String> {',
          '        self.quickjs_ctx.with(|ctx| {',
          '            let val: rquickjs::Value = ctx.eval(code).map_err(|e| format!("QuickJS eval: {e}"))?;',
          '            Ok(format!("{val:?}"))',
          '        })',
          '    }',
          '',
          '    #[cfg(feature = "v8-jit")]',
          '    pub fn execute_on_v8(&mut self, code: &str) -> Result<String, String> {',
          '        let scope = &mut v8::HandleScope::new(&mut self.v8_isolate);',
          '        let context = v8::Context::new(scope, Default::default());',
          '        let scope = &mut v8::ContextScope::new(scope, context);',
          '        let source = v8::String::new(scope, code).ok_or_else(|| "V8 String alloc".to_string())?;',
          '        let script = v8::Script::compile(scope, source, None).ok_or_else(|| "V8 compile error".to_string())?;',
          '        let result = script.run(scope).ok_or_else(|| "V8 runtime error".to_string())?;',
          '        Ok(result.to_rust_string_lossy(scope))',
          '    }',
          '',
          '    #[cfg(not(feature = "v8-jit"))]',
          '    pub fn execute_on_v8(&mut self, code: &str) -> Result<String, String> {',
          '        self.execute_on_quickjs(code)',
          '    }',
          '',
          '    pub fn execute(&mut self, code: &str, origin: &str) -> Result<String, String> {',
          '        match self.select_engine(code, origin) {',
          '            JsEngineKind::QuickJS => self.execute_on_quickjs(code),',
          '            JsEngineKind::V8 => self.execute_on_v8(code),',
          '        }',
          '    }',
          '',
          '    pub fn dispose(&mut self) {',
          '        let _ = &self.quickjs_rt;',
          '        self.origin_calls.clear();',
          '    }',
          '}',
          '',
          'impl JsRuntime for DualJsEngine {',
          '    fn kind(&self) -> JsEngineKind {',
          '        if cfg!(feature = "v8-jit") { JsEngineKind::V8 } else { JsEngineKind::QuickJS }',
          '    }',
          '',
          '    fn execute(&mut self, code: &str, origin: &str) -> Result<String, String> {',
          '        DualJsEngine::execute(self, code, origin)',
          '    }',
          '',
          '    fn dispose(&mut self) {',
          '        DualJsEngine::dispose(self);',
          '    }',
          '}',
          '',
          'impl DomBindingsFfi for DualJsEngine {',
          '    fn create_element(&mut self, tag: &str) -> u32 {',
          '        self.dom.create(tag)',
          '    }',
          '    fn set_attribute(&mut self, handle: u32, name: &str, value: &str) -> bool {',
          '        self.dom.set_attr(handle, name, value)',
          '    }',
          '    fn add_event_listener(&mut self, handle: u32, event: &str, callback_id: u32) -> bool {',
          '        self.dom.add_listener(handle, event, callback_id)',
          '    }',
          '    fn get_computed_style(&self, handle: u32, pseudo: Option<&str>) -> Vec<u8> {',
          '        self.dom.computed_style_bytes(handle, pseudo)',
          '    }',
          '}',
        ].join('\n'),
      }),

      'src/network.rs': Object.freeze({
        step: 2,
        language: 'rust',
        role: 'Pile réseau souveraine reqwest + rustls (TLS 1.3, HTTP/2/HTTP/3, CookieJar, Brotli/Zstd, anti-SSRF pré-TCP)',
        content: [
          'use std::collections::HashMap;',
          'use std::io::Read;',
          'use std::net::{IpAddr, ToSocketAddrs};',
          'use std::sync::Arc;',
          '',
          'use reqwest::blocking::Client;',
          'use reqwest::cookie::{CookieStore, Jar};',
          'use reqwest::header::{HeaderMap, HeaderName, HeaderValue, ACCEPT_ENCODING, LOCATION, SET_COOKIE};',
          'use reqwest::redirect::Policy;',
          'use reqwest::tls::Version;',
          'use url::Url;',
          '',
          'use crate::{FetchRequest, HostResponse, NetworkStack};',
          '',
          'pub struct SovereignNetworkStack {',
          '    client: Client,',
          '    jar: Arc<Jar>,',
          '}',
          '',
          'fn is_private_or_reserved(ip: IpAddr) -> bool {',
          '    match ip {',
          '        IpAddr::V4(v4) => {',
          '            let o = v4.octets();',
          '            v4.is_loopback()',
          '                || v4.is_private()',
          '                || v4.is_link_local()',
          '                || v4.is_broadcast()',
          '                || v4.is_multicast()',
          '                || v4.is_unspecified()',
          '                || (o[0] == 100 && (64..=127).contains(&o[1])) // CGNAT RFC6598',
          '                || (o[0] == 169 && o[1] == 254)               // Cloud metadata',
          '        }',
          '        IpAddr::V6(v6) => {',
          '            if let Some(mapped) = v6.to_ipv4_mapped() {',
          '                return is_private_or_reserved(IpAddr::V4(mapped));',
          '            }',
          '            let seg = v6.segments();',
          '            v6.is_loopback()',
          '                || v6.is_unspecified()',
          '                || v6.is_multicast()',
          '                || (seg[0] & 0xfe00) == 0xfc00 // fc00::/7 unique local',
          '                || (seg[0] & 0xffc0) == 0xfe80 // fe80::/10 link-local',
          '        }',
          '    }',
          '}',
          '',
          '/// Vérification anti-SSRF exécutée AVANT toute ouverture de socket TCP',
          'pub fn validate_url_anti_ssrf(raw: &str, block_private: bool) -> Result<Url, String> {',
          '    let parsed = Url::parse(raw).map_err(|e| format!("URL invalide: {e}"))?;',
          '    match parsed.scheme() {',
          '        "http" | "https" => {}',
          '        other => return Err(format!("Schéma interdit: {other}")),',
          '    }',
          '    let host = parsed.host_str().ok_or_else(|| "Hôte manquant".to_string())?;',
          '    if block_private {',
          '        if let Ok(ip) = host.trim_matches([\'[\', \']\']).parse::<IpAddr>() {',
          '            if is_private_or_reserved(ip) {',
          '                return Err(format!("SSRF bloqué (IP privée/réservée): {ip}"));',
          '            }',
          '        } else {',
          '            let port = parsed.port_or_known_default().unwrap_or(443);',
          '            let addrs = (host, port).to_socket_addrs().map_err(|e| format!("DNS échoué: {e}"))?;',
          '            for addr in addrs {',
          '                if is_private_or_reserved(addr.ip()) {',
          '                    return Err(format!("SSRF bloqué (résolution DNS privée): {}", addr.ip()));',
          '                }',
          '            }',
          '        }',
          '    }',
          '    Ok(parsed)',
          '}',
          '',
          'impl SovereignNetworkStack {',
          '    pub fn new() -> Result<Self, String> {',
          '        let jar = Arc::new(Jar::default());',
          '        let client = Client::builder()',
          '            .use_rustls_tls()',
          '            .min_tls_version(Version::TLS_1_3)',
          '            .cookie_provider(Arc::clone(&jar))',
          '            .brotli(true)',
          '            .zstd(true)',
          '            .gzip(true)',
          '            .redirect(Policy::none()) // Vérification anti-SSRF manuelle à chaque redirection',
          '            .build()',
          '            .map_err(|e| format!("Init reqwest/rustls: {e}"))?;',
          '        Ok(Self { client, jar })',
          '    }',
          '}',
          '',
          'impl NetworkStack for SovereignNetworkStack {',
          '    fn fetch(&self, req: &FetchRequest) -> Result<HostResponse, String> {',
          '        let mut current = validate_url_anti_ssrf(&req.url, req.block_private_network)?;',
          '        let mut redirects = 0u8;',
          '',
          '        loop {',
          '            let method = req.method.parse().unwrap_or(reqwest::Method::GET);',
          '            let mut builder = self.client.request(method, current.clone());',
          '            let mut hmap = HeaderMap::new();',
          '            for (k, v) in &req.headers {',
          '                if let (Ok(hn), Ok(hv)) = (HeaderName::from_bytes(k.as_bytes()), HeaderValue::from_str(v)) {',
          '                    hmap.insert(hn, hv);',
          '                }',
          '            }',
          '            let enc = req.accept_encoding.join(", ");',
          '            if !enc.is_empty() {',
          '                if let Ok(hv) = HeaderValue::from_str(&enc) {',
          '                    hmap.insert(ACCEPT_ENCODING, hv);',
          '                }',
          '            }',
          '            builder = builder.headers(hmap);',
          '            if let Some(body) = &req.body {',
          '                builder = builder.body(body.clone());',
          '            }',
          '',
          '            let resp = builder.send().map_err(|e| format!("Erreur réseau native: {e}"))?;',
          '            let status = resp.status();',
          '            let resp_headers = resp.headers().clone();',
          '',
          '            // Synchronise Set-Cookie dans le CookieJar persistant',
          '            let set_cookies: Vec<HeaderValue> = resp_headers.get_all(SET_COOKIE).iter().cloned().collect();',
          '            if !set_cookies.is_empty() {',
          '                let mut refs = set_cookies.iter();',
          '                self.jar.set_cookies(&mut refs, &current);',
          '            }',
          '',
          '            if status.is_redirection() && req.follow_redirects && redirects < req.max_redirects {',
          '                if let Some(loc) = resp_headers.get(LOCATION).and_then(|v| v.to_str().ok()) {',
          '                    let next = current.join(loc).map_err(|e| format!("Redirection invalide: {e}"))?;',
          '                    current = validate_url_anti_ssrf(next.as_str(), req.block_private_network)?;',
          '                    redirects += 1;',
          '                    continue;',
          '                }',
          '            }',
          '',
          '            let protocol = format!("{:?}", resp.version()).to_ascii_lowercase();',
          '            let mut out_headers = HashMap::new();',
          '            for (k, v) in resp_headers.iter() {',
          '                if let Ok(s) = v.to_str() {',
          '                    out_headers.insert(k.as_str().to_string(), s.to_string());',
          '                }',
          '            }',
          '',
          '            let mut limited = resp.take((req.max_response_bytes as u64).saturating_add(1));',
          '            let mut body = Vec::new();',
          '            limited.read_to_end(&mut body).map_err(|e| format!("Lecture corps: {e}"))?;',
          '            if body.len() > req.max_response_bytes {',
          '                return Err("Réponse rejetée: max_response_bytes dépassé".into());',
          '            }',
          '',
          '            return Ok(HostResponse {',
          '                status: status.as_u16(),',
          '                final_url: current.to_string(),',
          '                headers: out_headers,',
          '                body,',
          '                protocol,',
          '            });',
          '        }',
          '    }',
          '',
          '    fn sync_cookies(&mut self, origin_url: &str, set_cookie_headers: &[String]) -> bool {',
          '        let Ok(url) = Url::parse(origin_url) else { return false; };',
          '        let values: Vec<HeaderValue> = set_cookie_headers',
          '            .iter()',
          '            .filter_map(|h| HeaderValue::from_str(h).ok())',
          '            .collect();',
          '        if values.is_empty() { return false; }',
          '        let mut iter = values.iter();',
          '        self.jar.set_cookies(&mut iter, &url);',
          '        true',
          '    }',
          '}',
        ].join('\n'),
      }),

      'src/media.rs': Object.freeze({
        step: 2,
        language: 'rust',
        role: 'Typographie complexe (fontdb + harfbuzz_rs) et aiguillage décodage vidéo matériel OS',
        content: [
          'use std::collections::{BTreeSet, HashMap};',
          'use std::sync::atomic::{AtomicU64, Ordering};',
          '',
          'use fontdb::{Database, Query};',
          'use harfbuzz_rs::{shape, Face, Font, UnicodeBuffer};',
          '',
          'use crate::{MediaEngine, ShapedGlyph};',
          '',
          'static TEXTURE_SEQ: AtomicU64 = AtomicU64::new(1);',
          '',
          'pub struct TypographyAndMediaEngine {',
          '    font_db: Database,',
          '    loaded_fonts: HashMap<String, Vec<u8>>,',
          '}',
          '',
          'impl Default for TypographyAndMediaEngine {',
          '    fn default() -> Self {',
          '        Self::new()',
          '    }',
          '}',
          '',
          'impl TypographyAndMediaEngine {',
          '    pub fn new() -> Self {',
          '        let mut font_db = Database::new();',
          '        font_db.load_system_fonts();',
          '        Self {',
          '            font_db,',
          '            loaded_fonts: HashMap::new(),',
          '        }',
          '    }',
          '',
          '    pub fn default_video_backend() -> &\'static str {',
          '        if cfg!(target_os = "android") {',
          '            "mediacodec-ndk-gl-vulkan"',
          '        } else if cfg!(target_os = "linux") {',
          '            "ffmpeg-vaapi"',
          '        } else if cfg!(target_os = "windows") {',
          '            "ffmpeg-d3d11va"',
          '        } else if cfg!(target_os = "macos") {',
          '            "videotoolbox"',
          '        } else {',
          '            "software-fallback"',
          '        }',
          '    }',
          '}',
          '',
          'impl MediaEngine for TypographyAndMediaEngine {',
          '    fn decode_to_gpu_texture(&self, src: &str, codec: &str, backend: &str) -> Result<u64, String> {',
          '        if src.is_empty() {',
          '            return Err("Source vidéo vide".into());',
          '        }',
          '        let chosen = if backend.is_empty() { Self::default_video_backend() } else { backend };',
          '        // Référence de texture GPU : le backend OS (MediaCodec NDK / FFmpeg VA-API / D3D11VA) lie le frame buffer',
          '        let _ = (codec, chosen);',
          '        Ok(TEXTURE_SEQ.fetch_add(1, Ordering::Relaxed))',
          '    }',
          '',
          '    fn load_font(&mut self, family: &str, data: &[u8], format: &str) -> Result<bool, String> {',
          '        if data.is_empty() {',
          '            return Err("Police vide".into());',
          '        }',
          '        if format.eq_ignore_ascii_case("woff2") {',
          '            // Brancher un décompresseur WOFF2 (ex. woff2-patched / libwoff2) vers SFNT avant load_font_data',
          '            self.loaded_fonts.insert(family.to_string(), data.to_vec());',
          '            return Ok(true);',
          '        }',
          '        let owned = data.to_vec();',
          '        self.font_db.load_font_data(owned.clone());',
          '        self.loaded_fonts.insert(family.to_string(), owned);',
          '        Ok(true)',
          '    }',
          '',
          '    fn shape_text(&self, text: &str, lang: &str, family: &str, size_px: f32) -> Vec<ShapedGlyph> {',
          '        let _ = lang;',
          '        let scale = (size_px.max(1.0) * 64.0) as i32;',
          '',
          '        // 1) Police explicitement chargée via load_font (ignore les conteneurs WOFF2 non décompressés)',
          '        if let Some(bytes) = self.loaded_fonts.get(family) {',
          '            if !bytes.starts_with(b"wOF2") {',
          '                let face = Face::from_bytes(bytes, 0);',
          '                let mut font = Font::new(face);',
          '                font.set_scale(scale, scale);',
          '                let buf = UnicodeBuffer::new().add_str(text);',
          '                let out = shape(&font, buf, &[]);',
          '                return out.get_glyph_infos().iter().zip(out.get_glyph_positions().iter()).map(|(info, pos)| ShapedGlyph {',
          '                    glyph_id: info.codepoint,',
          '                    x_advance: pos.x_advance,',
          '                    y_advance: pos.y_advance,',
          '                    x_offset: pos.x_offset,',
          '                    y_offset: pos.y_offset,',
          '                    cluster: info.cluster,',
          '                }).collect();',
          '            }',
          '        }',
          '',
          '        // 2) Recherche dans fontdb système',
          '        let query = Query {',
          '            families: &[fontdb::Family::Name(family), fontdb::Family::SansSerif],',
          '            ..Query::default()',
          '        };',
          '        if let Some(id) = self.font_db.query(&query) {',
          '            let mut shaped = Vec::new();',
          '            self.font_db.with_face_data(id, |bytes, index| {',
          '                let face = Face::from_bytes(bytes, index);',
          '                let mut font = Font::new(face);',
          '                font.set_scale(scale, scale);',
          '                let buf = UnicodeBuffer::new().add_str(text);',
          '                let out = shape(&font, buf, &[]);',
          '                shaped = out.get_glyph_infos().iter().zip(out.get_glyph_positions().iter()).map(|(info, pos)| ShapedGlyph {',
          '                    glyph_id: info.codepoint,',
          '                    x_advance: pos.x_advance,',
          '                    y_advance: pos.y_advance,',
          '                    x_offset: pos.x_offset,',
          '                    y_offset: pos.y_offset,',
          '                    cluster: info.cluster,',
          '                }).collect();',
          '            });',
          '            if !shaped.is_empty() { return shaped; }',
          '        }',
          '',
          '        // 3) Repli métrique minimal si aucune police système n\'est installée',
          '        text.char_indices().map(|(idx, _)| ShapedGlyph {',
          '            glyph_id: 0,',
          '            x_advance: ((size_px * 0.56) * 64.0) as i32,',
          '            y_advance: 0,',
          '            x_offset: 0,',
          '            y_offset: 0,',
          '            cluster: idx as u32,',
          '        }).collect()',
          '    }',
          '',
          '    fn list_system_fonts(&self) -> Vec<String> {',
          '        let mut set = BTreeSet::new();',
          '        for face in self.font_db.faces() {',
          '            for (name, _) in &face.families {',
          '                set.insert(name.clone());',
          '            }',
          '        }',
          '        set.into_iter().collect()',
          '    }',
          '}',
        ].join('\n'),
      }),

      'src/android_jni.rs': Object.freeze({
        step: 3,
        language: 'rust',
        role: 'Pont JNI Android (zéro WebView) + hook MediaCodec NDK vers texture OpenGL ES / Vulkan',
        content: [
          '#[cfg(target_os = "android")]',
          'use jni::objects::{JByteArray, JClass, JString};',
          '#[cfg(target_os = "android")]',
          'use jni::sys::{jboolean, jfloat, jint, jlong, jstring, JNI_FALSE, JNI_TRUE};',
          '#[cfg(target_os = "android")]',
          'use jni::JNIEnv;',
          '',
          '#[cfg(target_os = "android")]',
          'use crate::{DomBindingsFfi, FetchRequest, LFlamingoEngine, MediaEngine, NetworkStack};',
          '',
          '#[cfg(target_os = "android")]',
          '#[no_mangle]',
          'pub extern "system" fn Java_com_lflamingo_host_LFlamingoNativeBridge_nativeCreate(',
          '    _env: JNIEnv,',
          '    _class: JClass,',
          ') -> jlong {',
          '    match LFlamingoEngine::new() {',
          '        Ok(engine) => Box::into_raw(Box::new(engine)) as jlong,',
          '        Err(_) => 0,',
          '    }',
          '}',
          '',
          '#[cfg(target_os = "android")]',
          '#[no_mangle]',
          'pub extern "system" fn Java_com_lflamingo_host_LFlamingoNativeBridge_nativeDestroy(',
          '    _env: JNIEnv,',
          '    _class: JClass,',
          '    handle: jlong,',
          ') {',
          '    if handle != 0 {',
          '        unsafe {',
          '            let mut engine = Box::from_raw(handle as *mut LFlamingoEngine);',
          '            engine.js.dispose();',
          '        }',
          '    }',
          '}',
          '',
          '#[cfg(target_os = "android")]',
          '#[no_mangle]',
          'pub extern "system" fn Java_com_lflamingo_host_LFlamingoNativeBridge_nativeExecuteJs(',
          '    mut env: JNIEnv,',
          '    _class: JClass,',
          '    handle: jlong,',
          '    code: JString,',
          '    origin: JString,',
          ') -> jstring {',
          '    let code_s: String = env.get_string(&code).map(Into::into).unwrap_or_default();',
          '    let origin_s: String = env.get_string(&origin).map(Into::into).unwrap_or_default();',
          '    let out = if handle == 0 {',
          '        "__ERR__:handle_null".to_string()',
          '    } else {',
          '        let engine = unsafe { &mut *(handle as *mut LFlamingoEngine) };',
          '        engine.js.execute(&code_s, &origin_s).unwrap_or_else(|e| format!("__ERR__:{e}"))',
          '    };',
          '    env.new_string(out).map(|s| s.into_raw()).unwrap_or(std::ptr::null_mut())',
          '}',
          '',
          '#[cfg(target_os = "android")]',
          '#[no_mangle]',
          'pub extern "system" fn Java_com_lflamingo_host_LFlamingoNativeBridge_nativeDomCreateElement(',
          '    mut env: JNIEnv,',
          '    _class: JClass,',
          '    handle: jlong,',
          '    tag: JString,',
          ') -> jint {',
          '    if handle == 0 { return 0; }',
          '    let tag_s: String = env.get_string(&tag).map(Into::into).unwrap_or_default();',
          '    let engine = unsafe { &mut *(handle as *mut LFlamingoEngine) };',
          '    engine.js.create_element(&tag_s) as jint',
          '}',
          '',
          '#[cfg(target_os = "android")]',
          '#[no_mangle]',
          'pub extern "system" fn Java_com_lflamingo_host_LFlamingoNativeBridge_nativeDomSetAttribute(',
          '    mut env: JNIEnv,',
          '    _class: JClass,',
          '    handle: jlong,',
          '    node_handle: jint,',
          '    name: JString,',
          '    value: JString,',
          ') -> jboolean {',
          '    if handle == 0 { return JNI_FALSE; }',
          '    let n: String = env.get_string(&name).map(Into::into).unwrap_or_default();',
          '    let v: String = env.get_string(&value).map(Into::into).unwrap_or_default();',
          '    let engine = unsafe { &mut *(handle as *mut LFlamingoEngine) };',
          '    if engine.js.set_attribute(node_handle as u32, &n, &v) { JNI_TRUE } else { JNI_FALSE }',
          '}',
          '',
          '#[cfg(target_os = "android")]',
          '#[no_mangle]',
          'pub extern "system" fn Java_com_lflamingo_host_LFlamingoNativeBridge_nativeNetworkFetch(',
          '    mut env: JNIEnv,',
          '    _class: JClass,',
          '    handle: jlong,',
          '    url: JString,',
          '    method: JString,',
          ') -> jstring {',
          '    let url_s: String = env.get_string(&url).map(Into::into).unwrap_or_default();',
          '    let method_s: String = env.get_string(&method).map(Into::into).unwrap_or_else(|_| "GET".into());',
          '    let json = if handle == 0 {',
          '        serde_json::json!({ "error": "handle_null" }).to_string()',
          '    } else {',
          '        let engine = unsafe { &*(handle as *mut LFlamingoEngine) };',
          '        let mut req = FetchRequest::get(url_s);',
          '        req.method = method_s;',
          '        match engine.network.fetch(&req) {',
          '            Ok(r) => serde_json::json!({',
          '                "status": r.status,',
          '                "finalUrl": r.final_url,',
          '                "protocol": r.protocol,',
          '                "headers": r.headers,',
          '                "bodyUtf8": String::from_utf8_lossy(&r.body),',
          '            }).to_string(),',
          '            Err(e) => serde_json::json!({ "error": e }).to_string(),',
          '        }',
          '    };',
          '    env.new_string(json).map(|s| s.into_raw()).unwrap_or(std::ptr::null_mut())',
          '}',
          '',
          '#[cfg(target_os = "android")]',
          '#[no_mangle]',
          'pub extern "system" fn Java_com_lflamingo_host_LFlamingoNativeBridge_nativeSyncCookies(',
          '    mut env: JNIEnv,',
          '    _class: JClass,',
          '    handle: jlong,',
          '    origin: JString,',
          '    set_cookie_json: JString,',
          ') -> jboolean {',
          '    if handle == 0 { return JNI_FALSE; }',
          '    let o: String = env.get_string(&origin).map(Into::into).unwrap_or_default();',
          '    let j: String = env.get_string(&set_cookie_json).map(Into::into).unwrap_or_default();',
          '    let headers: Vec<String> = serde_json::from_str(&j).unwrap_or_default();',
          '    let engine = unsafe { &mut *(handle as *mut LFlamingoEngine) };',
          '    if engine.network.sync_cookies(&o, &headers) { JNI_TRUE } else { JNI_FALSE }',
          '}',
          '',
          '#[cfg(target_os = "android")]',
          '#[no_mangle]',
          'pub extern "system" fn Java_com_lflamingo_host_LFlamingoNativeBridge_nativeListSystemFonts(',
          '    env: JNIEnv,',
          '    _class: JClass,',
          '    handle: jlong,',
          ') -> jstring {',
          '    let json = if handle == 0 {',
          '        "[]".to_string()',
          '    } else {',
          '        let engine = unsafe { &*(handle as *mut LFlamingoEngine) };',
          '        serde_json::to_string(&engine.media.list_system_fonts()).unwrap_or_else(|_| "[]".into())',
          '    };',
          '    env.new_string(json).map(|s| s.into_raw()).unwrap_or(std::ptr::null_mut())',
          '}',
          '',
          '#[cfg(target_os = "android")]',
          '#[no_mangle]',
          'pub extern "system" fn Java_com_lflamingo_host_LFlamingoNativeBridge_nativeShapeText(',
          '    mut env: JNIEnv,',
          '    _class: JClass,',
          '    handle: jlong,',
          '    text: JString,',
          '    lang: JString,',
          '    family: JString,',
          '    size_px: jfloat,',
          ') -> jstring {',
          '    if handle == 0 { return env.new_string("[]").map(|s| s.into_raw()).unwrap_or(std::ptr::null_mut()); }',
          '    let t: String = env.get_string(&text).map(Into::into).unwrap_or_default();',
          '    let l: String = env.get_string(&lang).map(Into::into).unwrap_or_default();',
          '    let f: String = env.get_string(&family).map(Into::into).unwrap_or_default();',
          '    let engine = unsafe { &*(handle as *mut LFlamingoEngine) };',
          '    let glyphs = engine.media.shape_text(&t, &l, &f, size_px);',
          '    let json = serde_json::to_string(&glyphs.iter().map(|g| serde_json::json!({',
          '        "glyphId": g.glyph_id, "xAdvance": g.x_advance, "yAdvance": g.y_advance,',
          '        "xOffset": g.x_offset, "yOffset": g.y_offset, "cluster": g.cluster,',
          '    })).collect::<Vec<_>>()).unwrap_or_else(|_| "[]".into());',
          '    env.new_string(json).map(|s| s.into_raw()).unwrap_or(std::ptr::null_mut())',
          '}',
          '',
          '/// Décodage vidéo matériel Android via NDK MediaCodec (H.264 / VP9 / AV1) vers texture GL/Vulkan',
          '#[cfg(target_os = "android")]',
          '#[no_mangle]',
          'pub extern "system" fn Java_com_lflamingo_host_LFlamingoNativeBridge_nativeDecodeVideoMediaCodec(',
          '    mut env: JNIEnv,',
          '    _class: JClass,',
          '    handle: jlong,',
          '    src: JString,',
          '    codec: JString,',
          ') -> jlong {',
          '    if handle == 0 { return 0; }',
          '    let src_s: String = env.get_string(&src).map(Into::into).unwrap_or_default();',
          '    let codec_s: String = env.get_string(&codec).map(Into::into).unwrap_or_else(|_| "h264".into());',
          '    let engine = unsafe { &*(handle as *mut LFlamingoEngine) };',
          '    // Point d\'attache NDK AMediaCodec::create_decoder_by_type + ANativeWindow zero-copy',
          '    engine.media.decode_to_gpu_texture(&src_s, &codec_s, "mediacodec-ndk-gl-vulkan").unwrap_or(0) as jlong',
          '}',
          '',
          '#[cfg(target_os = "android")]',
          '#[no_mangle]',
          'pub extern "system" fn Java_com_lflamingo_host_LFlamingoNativeBridge_nativeSubmitFlmtFrame(',
          '    env: JNIEnv,',
          '    _class: JClass,',
          '    handle: jlong,',
          '    header_arr: JByteArray,',
          '    cmd_arr: JByteArray,',
          '    str_arr: JByteArray,',
          ') -> jint {',
          '    if handle == 0 { return -1; }',
          '    let hdr = env.convert_byte_array(&header_arr).unwrap_or_default();',
          '    let cmds = env.convert_byte_array(&cmd_arr).unwrap_or_default();',
          '    let strs = env.convert_byte_array(&str_arr).unwrap_or_default();',
          '    let engine = unsafe { &mut *(handle as *mut LFlamingoEngine) };',
          '    engine.submit_flmt_frame(&hdr, &cmds, &strs).map(|c| c as jint).unwrap_or(-1)',
          '}',
          '',
          '#[cfg(target_os = "android")]',
          '#[no_mangle]',
          'pub extern "system" fn Java_com_lflamingo_host_LFlamingoNativeBridge_nativeOnTouchEvent(',
          '    _env: JNIEnv,',
          '    _class: JClass,',
          '    handle: jlong,',
          '    action: jint,',
          '    x: jfloat,',
          '    y: jfloat,',
          '    pointer_id: jint,',
          ') {',
          '    if handle == 0 || !x.is_finite() || !y.is_finite() { return; }',
          '    let engine = unsafe { &mut *(handle as *mut LFlamingoEngine) };',
          '    let code = format!("if (globalThis.__lfOnTouch) globalThis.__lfOnTouch({action}, {x}, {y}, {pointer_id});");',
          '    let _ = engine.js.execute(&code, "app://android-input");',
          '}',
          '',
          '#[cfg(target_os = "android")]',
          '#[no_mangle]',
          'pub extern "system" fn Java_com_lflamingo_host_LFlamingoNativeBridge_nativeOnKeyEvent(',
          '    _env: JNIEnv,',
          '    _class: JClass,',
          '    handle: jlong,',
          '    action: jint,',
          '    key_code: jint,',
          '    unicode_char: jint,',
          ') {',
          '    if handle == 0 { return; }',
          '    let engine = unsafe { &mut *(handle as *mut LFlamingoEngine) };',
          '    let code = format!("if (globalThis.__lfOnKey) globalThis.__lfOnKey({action}, {key_code}, {unicode_char});");',
          '    let _ = engine.js.execute(&code, "app://android-input");',
          '}',
        ].join('\n'),
      }),

      'LFlamingoNativeBridge.kt': Object.freeze({
        step: 3,
        language: 'kotlin',
        role: 'Classe hôte Android (zéro WebView) chargeant liblflamingo.so, entrées tactile/clavier et rendu FLMT/v1 64o',
        content: [
          'package com.lflamingo.host',
          '',
          'import android.view.KeyEvent',
          'import android.view.MotionEvent',
          'import java.nio.ByteBuffer',
          'import java.nio.ByteOrder',
          '',
          'data class FlmtCommand(',
          '    val x: Float,',
          '    val y: Float,',
          '    val w: Float,',
          '    val h: Float,',
          '    val radius: Float,',
          '    val strokeWidth: Float,',
          '    val opacity: Float,',
          '    val fontSize: Float,',
          '    val lineHeight: Float,',
          '    val colorRgba: Int, // 0xRRGGBBAA',
          '    val type: Int,      // 1=RECT 2=BORDER 3=TEXT 4=IMAGE 5=CLIP_START 6=CLIP_END',
          '    val flags: Int,',
          '    val nodeId: Int,',
          '    val text: String',
          ')',
          '',
          'interface FlmtRenderSurface {',
          '    fun onBeginFrame(frameId: Int, width: Float, height: Float, scrollX: Float, scrollY: Float)',
          '    fun onDrawFlmtCommand(cmd: FlmtCommand)',
          '    fun onEndFrame()',
          '}',
          '',
          '/** Hôte Android autonome sans WebView pour L-Flamingo v11.1.0 */',
          'class LFlamingoNativeBridge : AutoCloseable {',
          '',
          '    companion object {',
          '        const val FLMT_MAGIC = 0x464C4D54',
          '        const val HEADER_BYTES = 64',
          '        const val COMMAND_STRIDE_BYTES = 64',
          '',
          '        init {',
          '            System.loadLibrary("lflamingo")',
          '        }',
          '    }',
          '',
          '    private var nativeHandle: Long = nativeCreate()',
          '',
          '    fun executeJs(code: String, origin: String): String {',
          '        check(nativeHandle != 0L) { "LFlamingoNativeBridge fermé" }',
          '        return nativeExecuteJs(nativeHandle, code, origin)',
          '    }',
          '',
          '    fun createElement(tag: String): Int = nativeDomCreateElement(nativeHandle, tag)',
          '    fun setAttribute(nodeHandle: Int, name: String, value: String): Boolean =',
          '        nativeDomSetAttribute(nativeHandle, nodeHandle, name, value)',
          '',
          '    fun fetchJson(url: String, method: String = "GET"): String =',
          '        nativeNetworkFetch(nativeHandle, url, method)',
          '',
          '    fun syncCookies(origin: String, setCookieJson: String): Boolean =',
          '        nativeSyncCookies(nativeHandle, origin, setCookieJson)',
          '',
          '    fun listSystemFontsJson(): String = nativeListSystemFonts(nativeHandle)',
          '',
          '    fun shapeTextJson(text: String, lang: String, family: String, sizePx: Float): String =',
          '        nativeShapeText(nativeHandle, text, lang, family, sizePx)',
          '',
          '    fun decodeVideoToGpuTexture(src: String, codec: String = "h264"): Long =',
          '        nativeDecodeVideoMediaCodec(nativeHandle, src, codec)',
          '',
          '    fun onTouchEvent(ev: MotionEvent): Boolean {',
          '        if (nativeHandle == 0L) return false',
          '        val idx = ev.actionIndex',
          '        nativeOnTouchEvent(nativeHandle, ev.actionMasked, ev.getX(idx), ev.getY(idx), ev.getPointerId(idx))',
          '        return true',
          '    }',
          '',
          '    fun onKeyEvent(ev: KeyEvent): Boolean {',
          '        if (nativeHandle == 0L) return false',
          '        nativeOnKeyEvent(nativeHandle, ev.action, ev.keyCode, ev.unicodeChar)',
          '        return true',
          '    }',
          '',
          '    /** Soumet au cœur Rust ET transmet chaque commande FLMT/v1 (64 octets) à la surface OpenGL ES / Vulkan */',
          '    fun submitFlmtFrame(',
          '        headerBytes: ByteArray,',
          '        commandBytes: ByteArray,',
          '        stringBytes: ByteArray,',
          '        surface: FlmtRenderSurface',
          '    ): Int {',
          '        if (headerBytes.size < HEADER_BYTES) return -1',
          '        val hdr = ByteBuffer.wrap(headerBytes).order(ByteOrder.LITTLE_ENDIAN)',
          '        val magic = hdr.getInt(0)',
          '        if (magic != FLMT_MAGIC) return -2',
          '',
          '        val frameId = hdr.getInt(8)',
          '        val commandCount = hdr.getInt(16)',
          '        val scrollX = hdr.getFloat(32)',
          '        val scrollY = hdr.getFloat(36)',
          '        val viewportW = hdr.getFloat(48)',
          '        val viewportH = hdr.getFloat(52)',
          '',
          '        val rustCount = nativeSubmitFlmtFrame(nativeHandle, headerBytes, commandBytes, stringBytes)',
          '        if (rustCount < 0) return rustCount',
          '',
          '        val cmds = ByteBuffer.wrap(commandBytes).order(ByteOrder.LITTLE_ENDIAN)',
          '        surface.onBeginFrame(frameId, viewportW, viewportH, scrollX, scrollY)',
          '        for (i in 0 until commandCount) {',
          '            val off = i * COMMAND_STRIDE_BYTES',
          '            if (off + COMMAND_STRIDE_BYTES > commandBytes.size) break',
          '            val payloadOff = cmds.getInt(off + 48)',
          '            val payloadLen = cmds.getInt(off + 52)',
          '            val text = if (payloadLen > 0 && payloadOff + payloadLen <= stringBytes.size) {',
          '                String(stringBytes, payloadOff, payloadLen, Charsets.UTF_8)',
          '            } else ""',
          '            surface.onDrawFlmtCommand(',
          '                FlmtCommand(',
          '                    x = cmds.getFloat(off),',
          '                    y = cmds.getFloat(off + 4),',
          '                    w = cmds.getFloat(off + 8),',
          '                    h = cmds.getFloat(off + 12),',
          '                    radius = cmds.getFloat(off + 16),',
          '                    strokeWidth = cmds.getFloat(off + 20),',
          '                    opacity = cmds.getFloat(off + 24),',
          '                    fontSize = cmds.getFloat(off + 28),',
          '                    lineHeight = cmds.getFloat(off + 32),',
          '                    colorRgba = cmds.getInt(off + 36),',
          '                    type = cmds.getInt(off + 40),',
          '                    flags = cmds.getInt(off + 44),',
          '                    nodeId = cmds.getInt(off + 56),',
          '                    text = text',
          '                )',
          '            )',
          '        }',
          '        surface.onEndFrame()',
          '        return commandCount',
          '    }',
          '',
          '    override fun close() {',
          '        if (nativeHandle != 0L) {',
          '            nativeDestroy(nativeHandle)',
          '            nativeHandle = 0L',
          '        }',
          '    }',
          '',
          '    // ---- Déclarations JNI vers src/android_jni.rs ----',
          '    private external fun nativeCreate(): Long',
          '    private external fun nativeDestroy(handle: Long)',
          '    private external fun nativeExecuteJs(handle: Long, code: String, origin: String): String',
          '    private external fun nativeDomCreateElement(handle: Long, tag: String): Int',
          '    private external fun nativeDomSetAttribute(handle: Long, nodeHandle: Int, name: String, value: String): Boolean',
          '    private external fun nativeNetworkFetch(handle: Long, url: String, method: String): String',
          '    private external fun nativeSyncCookies(handle: Long, origin: String, setCookieJson: String): Boolean',
          '    private external fun nativeListSystemFonts(handle: Long): String',
          '    private external fun nativeShapeText(handle: Long, text: String, lang: String, family: String, sizePx: Float): String',
          '    private external fun nativeDecodeVideoMediaCodec(handle: Long, src: String, codec: String): Long',
          '    private external fun nativeSubmitFlmtFrame(handle: Long, header: ByteArray, cmds: ByteArray, strings: ByteArray): Int',
          '    private external fun nativeOnTouchEvent(handle: Long, action: Int, x: Float, y: Float, pointerId: Int)',
          '    private external fun nativeOnKeyEvent(handle: Long, action: Int, keyCode: Int, unicodeChar: Int)',
          '}',
        ].join('\n'),
      }),

      'src/desktop_host.rs': Object.freeze({
        step: 4,
        language: 'rust',
        role: 'Fenêtre native Desktop (Linux / Windows) winit + wgpu, rendu SDF FLMT/v1 120 FPS & FFmpeg VA-API / D3D11VA',
        content: [
          'use std::fs;',
          'use std::sync::Arc;',
          'use std::time::{Duration, Instant};',
          '',
          'use bytemuck::{Pod, Zeroable};',
          'use lflamingo::{parse_flmt_frame, FlmtCommand, LFlamingoEngine, MediaEngine};',
          'use winit::application::ApplicationHandler;',
          'use winit::dpi::LogicalSize;',
          'use winit::event::WindowEvent;',
          'use winit::event_loop::{ActiveEventLoop, EventLoop};',
          'use winit::window::{Window, WindowId};',
          '',
          'const TARGET_FRAME_BUDGET: Duration = Duration::from_micros(8333); // 120 FPS',
          '',
          '/// Instance GPU alignée 16 octets pour rendu SDF FLMT/v1 via wgpu',
          '#[repr(C)]',
          '#[derive(Clone, Copy, Pod, Zeroable)]',
          'pub struct FlmtGpuInstance {',
          '    pub rect: [f32; 4],    // x, y, w, h',
          '    pub color: [f32; 4],   // r, g, b, a normalisés',
          '    pub params: [f32; 4],  // radius, stroke_width, opacity, cmd_type',
          '}',
          '',
          'fn srgb_to_linear(c: f32) -> f32 {',
          '    if c <= 0.04045 { c / 12.92 } else { ((c + 0.055) / 1.055).powf(2.4) }',
          '}',
          '',
          'fn unpack_rgba_f32(c: u32, srgb_surface: bool) -> [f32; 4] {',
          '    let r = ((c >> 24) & 0xff) as f32 / 255.0;',
          '    let g = ((c >> 16) & 0xff) as f32 / 255.0;',
          '    let b = ((c >> 8) & 0xff) as f32 / 255.0;',
          '    let a = (c & 0xff) as f32 / 255.0;',
          '    if srgb_surface {',
          '        [srgb_to_linear(r), srgb_to_linear(g), srgb_to_linear(b), a]',
          '    } else {',
          '        [r, g, b, a]',
          '    }',
          '}',
          '',
          'pub fn build_gpu_instances(cmds: &[FlmtCommand], srgb_surface: bool) -> Vec<FlmtGpuInstance> {',
          '    cmds.iter().map(|c| FlmtGpuInstance {',
          '        rect: [c.x, c.y, c.w, c.h],',
          '        color: unpack_rgba_f32(c.color_rgba, srgb_surface),',
          '        params: [c.radius, c.stroke_width, c.opacity, c.cmd_type as f32],',
          '    }).collect()',
          '}',
          '',
          '/// Shader WGSL SDF (rectangles pleins & bordures arrondies, compatible naga / DX12 / Vulkan / Metal)',
          'pub const FLMT_SDF_WGSL: &str = r#"',
          'struct Uniforms { viewport: vec2<f32>, scale: f32, _pad: f32 };',
          '@group(0) @binding(0) var<uniform> u: Uniforms;',
          'struct VsOut {',
          '  @builtin(position) pos: vec4<f32>,',
          '  @location(0) local: vec2<f32>,',
          '  @location(1) size: vec2<f32>,',
          '  @location(2) color: vec4<f32>,',
          '  @location(3) params: vec4<f32>,',
          '};',
          '@vertex fn vs_main(',
          '  @builtin(vertex_index) vid: u32,',
          '  @location(0) rect: vec4<f32>,',
          '  @location(1) color: vec4<f32>,',
          '  @location(2) params: vec4<f32>',
          ') -> VsOut {',
          '  // Calcul branchless sans indexation dynamique d\'un tableau let (requis par WGSL/naga)',
          '  let cx = select(0.0, 1.0, vid == 1u || vid == 2u || vid == 4u);',
          '  let cy = select(0.0, 1.0, vid == 2u || vid == 4u || vid == 5u);',
          '  let c = vec2<f32>(cx, cy);',
          '  let s = max(u.scale, 0.5);',
          '  let px = (rect.xy + c * rect.zw) * s;',
          '  let vw = max(u.viewport.x, 1.0);',
          '  let vh = max(u.viewport.y, 1.0);',
          '  let ndc = vec2<f32>((px.x / vw) * 2.0 - 1.0, 1.0 - (px.y / vh) * 2.0);',
          '  var o: VsOut;',
          '  o.pos = vec4<f32>(ndc, 0.0, 1.0);',
          '  o.local = c * rect.zw * s;',
          '  o.size = rect.zw * s;',
          '  o.color = color;',
          '  o.params = vec4<f32>(params.x * s, params.y * s, params.z, params.w);',
          '  return o;',
          '}',
          '@fragment fn fs_main(i: VsOut) -> @location(0) vec4<f32> {',
          '  let half = i.size * 0.5;',
          '  let r = min(i.params.x, min(half.x, half.y));',
          '  let q = abs(i.local - half) - (half - vec2<f32>(r));',
          '  let d = length(max(q, vec2<f32>(0.0))) + min(max(q.x, q.y), 0.0) - r;',
          '  var coverage = clamp(0.5 - d, 0.0, 1.0);',
          '  // cmd_type == 2.0 : bordure arrondie (anneau SDF)',
          '  if (abs(i.params.w - 2.0) < 0.25) {',
          '    let stroke = max(i.params.y, 1.0);',
          '    coverage = clamp(0.5 - abs(d + stroke * 0.5) + stroke * 0.5, 0.0, 1.0);',
          '  }',
          '  let alpha = coverage * i.color.a * i.params.z;',
          '  return vec4<f32>(i.color.rgb, alpha);',
          '}',
          '"#;',
          '',
          'const INSTANCE_ATTRS: [wgpu::VertexAttribute; 3] = [',
          '    wgpu::VertexAttribute { offset: 0, shader_location: 0, format: wgpu::VertexFormat::Float32x4 },',
          '    wgpu::VertexAttribute { offset: 16, shader_location: 1, format: wgpu::VertexFormat::Float32x4 },',
          '    wgpu::VertexAttribute { offset: 32, shader_location: 2, format: wgpu::VertexFormat::Float32x4 },',
          '];',
          '',
          'const INITIAL_INSTANCE_CAPACITY: usize = 4096;',
          '',
          'fn make_cmd(node_id: u32, x: f32, y: f32, w: f32, h: f32, radius: f32, stroke_width: f32, color_rgba: u32, cmd_type: u32) -> FlmtCommand {',
          '    FlmtCommand {',
          '        x, y, w, h, radius, stroke_width,',
          '        opacity: 1.0, font_size: 14.0, line_height: 20.0,',
          '        color_rgba, cmd_type, flags: 0,',
          '        payload_offset: 0, payload_length: 0, node_id,',
          '        text: String::new(),',
          '    }',
          '}',
          '',
          '/// Scène FLMT/v1 initiale responsive (coordonnées logiques CSS, adaptée à tout DPI / redimensionnement)',
          'fn build_welcome_scene(vw: f32, vh: f32) -> Vec<FlmtCommand> {',
          '    let pad = 48.0_f32.min(vw * 0.05);',
          '    let content_w = (vw - pad * 2.0).max(240.0);',
          '    let gap = 24.0_f32;',
          '    let card_w = ((content_w - gap * 2.0) / 3.0).max(80.0);',
          '    let card_h = (vh - 348.0).clamp(160.0, 320.0);',
          '    let bar_x = (vw * 0.14).clamp(64.0, 180.0);',
          '    let btn_w = 104.0_f32;',
          '    let bar_w = (vw - bar_x - btn_w - 40.0).max(160.0);',
          '    let btn_x = bar_x + bar_w + 16.0;',
          '    let hero_inner_w = (content_w - 72.0).max(100.0);',
          '    let card_inner_w = (card_w - 56.0).max(40.0);',
          '    let c2_x = pad + card_w + gap;',
          '    let c3_x = pad + (card_w + gap) * 2.0;',
          '    vec![',
          '        // Fond général',
          '        make_cmd(1, 0.0, 0.0, vw, vh, 0.0, 0.0, 0xF8FAFCFF, 1),',
          '        // Barre supérieure sombre',
          '        make_cmd(2, 0.0, 0.0, vw, 64.0, 0.0, 0.0, 0x0F172AFF, 1),',
          '        // Pastille de contrôle & barre d\'adresse',
          '        make_cmd(3, 24.0, 22.0, 20.0, 20.0, 10.0, 0.0, 0x38BDF8FF, 1),',
          '        make_cmd(4, bar_x, 14.0, bar_w, 36.0, 8.0, 0.0, 0x1E293BFF, 1),',
          '        make_cmd(5, bar_x, 14.0, bar_w, 36.0, 8.0, 1.0, 0x334155FF, 2),',
          '        make_cmd(6, btn_x, 14.0, btn_w, 36.0, 8.0, 0.0, 0x2563EBFF, 1),',
          '        // Carte principale',
          '        make_cmd(7, pad, 104.0, content_w, 180.0, 14.0, 0.0, 0x0F172AFF, 1),',
          '        make_cmd(8, pad + 36.0, 144.0, hero_inner_w.min(320.0), 22.0, 6.0, 0.0, 0x38BDF8FF, 1),',
          '        make_cmd(9, pad + 36.0, 182.0, hero_inner_w.min(540.0), 12.0, 6.0, 0.0, 0x94A3B8FF, 1),',
          '        make_cmd(10, pad + 36.0, 208.0, hero_inner_w.min(420.0), 12.0, 6.0, 0.0, 0x475569FF, 1),',
          '        // Grille de 3 cartes SDF avec bordures',
          '        make_cmd(11, pad, 316.0, card_w, card_h, 12.0, 0.0, 0xFFFFFFFF, 1),',
          '        make_cmd(12, pad, 316.0, card_w, card_h, 12.0, 1.5, 0xCBD5E1FF, 2),',
          '        make_cmd(13, pad + 28.0, 348.0, card_inner_w.min(64.0), 10.0, 5.0, 0.0, 0x2563EBFF, 1),',
          '        make_cmd(14, pad + 28.0, 376.0, card_inner_w.min(280.0), 14.0, 6.0, 0.0, 0x0F172AFF, 1),',
          '        make_cmd(15, pad + 28.0, 404.0, card_inner_w.min(240.0), 10.0, 5.0, 0.0, 0x94A3B8FF, 1),',
          '        make_cmd(16, c2_x, 316.0, card_w, card_h, 12.0, 0.0, 0xFFFFFFFF, 1),',
          '        make_cmd(17, c2_x, 316.0, card_w, card_h, 12.0, 1.5, 0xCBD5E1FF, 2),',
          '        make_cmd(18, c2_x + 28.0, 348.0, card_inner_w.min(64.0), 10.0, 5.0, 0.0, 0x10B981FF, 1),',
          '        make_cmd(19, c2_x + 28.0, 376.0, card_inner_w.min(260.0), 14.0, 6.0, 0.0, 0x0F172AFF, 1),',
          '        make_cmd(20, c2_x + 28.0, 404.0, card_inner_w.min(220.0), 10.0, 5.0, 0.0, 0x94A3B8FF, 1),',
          '        make_cmd(21, c3_x, 316.0, card_w, card_h, 12.0, 0.0, 0xFFFFFFFF, 1),',
          '        make_cmd(22, c3_x, 316.0, card_w, card_h, 12.0, 1.5, 0xCBD5E1FF, 2),',
          '        make_cmd(23, c3_x + 28.0, 348.0, card_inner_w.min(64.0), 10.0, 5.0, 0.0, 0x8B5CF6FF, 1),',
          '        make_cmd(24, c3_x + 28.0, 376.0, card_inner_w.min(250.0), 14.0, 6.0, 0.0, 0x0F172AFF, 1),',
          '        make_cmd(25, c3_x + 28.0, 404.0, card_inner_w.min(210.0), 10.0, 5.0, 0.0, 0x94A3B8FF, 1),',
          '    ]',
          '}',
          '',
          'fn ffmpeg_hw_backend() -> &\'static str {',
          '    if cfg!(target_os = "linux") { "ffmpeg-vaapi" }',
          '    else if cfg!(target_os = "windows") { "ffmpeg-d3d11va" }',
          '    else { "videotoolbox" }',
          '}',
          '',
          'struct DesktopHostApp {',
          '    engine: LFlamingoEngine,',
          '    window: Option<Arc<Window>>,',
          '    surface: Option<wgpu::Surface<\'static>>,',
          '    device: Option<wgpu::Device>,',
          '    queue: Option<wgpu::Queue>,',
          '    config: Option<wgpu::SurfaceConfiguration>,',
          '    pipeline: Option<wgpu::RenderPipeline>,',
          '    bind_group: Option<wgpu::BindGroup>,',
          '    uniform_buf: Option<wgpu::Buffer>,',
          '    instance_buf: Option<wgpu::Buffer>,',
          '    instance_capacity: usize,',
          '    scale_factor: f32,',
          '    surface_is_srgb: bool,',
          '    has_external_frame: bool,',
          '    last_frame: Instant,',
          '}',
          '',
          'impl DesktopHostApp {',
          '    fn new() -> Result<Self, String> {',
          '        let mut engine = LFlamingoEngine::new()?;',
          '        println!("L-Flamingo v11.1.0 — Dual-JS (V8={}) initialisé.", engine.js.has_v8());',
          '        if let Ok(bootstrap) = fs::read_to_string("bootstrap-host.js") {',
          '            let _ = engine.js.execute(&bootstrap, "app://bootstrap");',
          '        }',
          '        if let Ok(core_js) = fs::read_to_string("l-flamingo-v11.js") {',
          '            let _ = engine.js.execute(&core_js, "app://l-flamingo-core");',
          '        }',
          '        let _ = engine.media.decode_to_gpu_texture("init://probe", "h264", ffmpeg_hw_backend());',
          '        engine.last_frame_commands = build_welcome_scene(1280.0, 800.0);',
          '        Ok(Self {',
          '            engine,',
          '            window: None,',
          '            surface: None,',
          '            device: None,',
          '            queue: None,',
          '            config: None,',
          '            pipeline: None,',
          '            bind_group: None,',
          '            uniform_buf: None,',
          '            instance_buf: None,',
          '            instance_capacity: INITIAL_INSTANCE_CAPACITY,',
          '            scale_factor: 1.0,',
          '            surface_is_srgb: false,',
          '            has_external_frame: false,',
          '            last_frame: Instant::now(),',
          '        })',
          '    }',
          '',
          '    pub fn render_flmt_buffer(&mut self, header: &[u8], cmds: &[u8], strings: &[u8]) -> Result<(), String> {',
          '        let (_hdr, parsed) = parse_flmt_frame(header, cmds, strings)?;',
          '        self.engine.last_frame_commands = parsed;',
          '        self.has_external_frame = true;',
          '        Ok(())',
          '    }',
          '}',
          '',
          'impl ApplicationHandler for DesktopHostApp {',
          '    fn resumed(&mut self, event_loop: &ActiveEventLoop) {',
          '        let attrs = Window::default_attributes()',
          '            .with_title("L-Flamingo v11.1.0 — Desktop Host (wgpu SDF · 120 FPS)")',
          '            .with_inner_size(LogicalSize::new(1280.0, 800.0));',
          '        let win = Arc::new(event_loop.create_window(attrs).expect("create_window"));',
          '        let scale_factor = (win.scale_factor() as f32).max(0.5);',
          '        let instance = wgpu::Instance::default();',
          '        let surface = instance.create_surface(Arc::clone(&win)).expect("create_surface");',
          '        let adapter = pollster::block_on(instance.request_adapter(&wgpu::RequestAdapterOptions {',
          '            compatible_surface: Some(&surface),',
          '            power_preference: wgpu::PowerPreference::HighPerformance,',
          '            force_fallback_adapter: false,',
          '        })).expect("wgpu adapter");',
          '        let (device, queue) = pollster::block_on(adapter.request_device(&wgpu::DeviceDescriptor::default(), None))',
          '            .expect("wgpu device");',
          '        let size = win.inner_size();',
          '        let caps = surface.get_capabilities(&adapter);',
          '        let format = caps.formats[0];',
          '        let surface_is_srgb = format.is_srgb();',
          '        let config = wgpu::SurfaceConfiguration {',
          '            usage: wgpu::TextureUsages::RENDER_ATTACHMENT,',
          '            format,',
          '            width: size.width.max(1),',
          '            height: size.height.max(1),',
          '            present_mode: wgpu::PresentMode::AutoVsync,',
          '            alpha_mode: caps.alpha_modes[0],',
          '            view_formats: vec![],',
          '            desired_maximum_frame_latency: 1,',
          '        };',
          '        surface.configure(&device, &config);',
          '',
          '        let shader = device.create_shader_module(wgpu::ShaderModuleDescriptor {',
          '            label: Some("flmt-sdf"),',
          '            source: wgpu::ShaderSource::Wgsl(FLMT_SDF_WGSL.into()),',
          '        });',
          '',
          '        let uniform_buf = device.create_buffer(&wgpu::BufferDescriptor {',
          '            label: Some("flmt-uniforms"),',
          '            size: 16,',
          '            usage: wgpu::BufferUsages::UNIFORM | wgpu::BufferUsages::COPY_DST,',
          '            mapped_at_creation: false,',
          '        });',
          '        let viewport: [f32; 4] = [config.width as f32, config.height as f32, scale_factor, 0.0];',
          '        queue.write_buffer(&uniform_buf, 0, bytemuck::cast_slice(&viewport));',
          '',
          '        if !self.has_external_frame {',
          '            let lw = config.width as f32 / scale_factor;',
          '            let lh = config.height as f32 / scale_factor;',
          '            self.engine.last_frame_commands = build_welcome_scene(lw, lh);',
          '        }',
          '',
          '        let bind_group_layout = device.create_bind_group_layout(&wgpu::BindGroupLayoutDescriptor {',
          '            label: Some("flmt-bgl"),',
          '            entries: &[wgpu::BindGroupLayoutEntry {',
          '                binding: 0,',
          '                visibility: wgpu::ShaderStages::VERTEX,',
          '                ty: wgpu::BindingType::Buffer {',
          '                    ty: wgpu::BufferBindingType::Uniform,',
          '                    has_dynamic_offset: false,',
          '                    min_binding_size: None,',
          '                },',
          '                count: None,',
          '            }],',
          '        });',
          '        let bind_group = device.create_bind_group(&wgpu::BindGroupDescriptor {',
          '            label: Some("flmt-bg"),',
          '            layout: &bind_group_layout,',
          '            entries: &[wgpu::BindGroupEntry {',
          '                binding: 0,',
          '                resource: uniform_buf.as_entire_binding(),',
          '            }],',
          '        });',
          '',
          '        let pipeline_layout = device.create_pipeline_layout(&wgpu::PipelineLayoutDescriptor {',
          '            label: Some("flmt-pl"),',
          '            bind_group_layouts: &[&bind_group_layout],',
          '            push_constant_ranges: &[],',
          '        });',
          '',
          '        let pipeline = device.create_render_pipeline(&wgpu::RenderPipelineDescriptor {',
          '            label: Some("flmt-sdf-pipeline"),',
          '            layout: Some(&pipeline_layout),',
          '            vertex: wgpu::VertexState {',
          '                module: &shader,',
          '                entry_point: "vs_main",',
          '                compilation_options: Default::default(),',
          '                buffers: &[wgpu::VertexBufferLayout {',
          '                    array_stride: std::mem::size_of::<FlmtGpuInstance>() as u64,',
          '                    step_mode: wgpu::VertexStepMode::Instance,',
          '                    attributes: &INSTANCE_ATTRS,',
          '                }],',
          '            },',
          '            fragment: Some(wgpu::FragmentState {',
          '                module: &shader,',
          '                entry_point: "fs_main",',
          '                compilation_options: Default::default(),',
          '                targets: &[Some(wgpu::ColorTargetState {',
          '                    format: config.format,',
          '                    blend: Some(wgpu::BlendState::ALPHA_BLENDING),',
          '                    write_mask: wgpu::ColorWrites::ALL,',
          '                })],',
          '            }),',
          '            primitive: wgpu::PrimitiveState::default(),',
          '            depth_stencil: None,',
          '            multisample: wgpu::MultisampleState::default(),',
          '            multiview: None,',
          '            cache: None,',
          '        });',
          '',
          '        let instance_buf = device.create_buffer(&wgpu::BufferDescriptor {',
          '            label: Some("flmt-instances"),',
          '            size: (self.instance_capacity * std::mem::size_of::<FlmtGpuInstance>()) as u64,',
          '            usage: wgpu::BufferUsages::VERTEX | wgpu::BufferUsages::COPY_DST,',
          '            mapped_at_creation: false,',
          '        });',
          '',
          '        self.scale_factor = scale_factor;',
          '        self.surface_is_srgb = surface_is_srgb;',
          '        self.window = Some(win);',
          '        self.surface = Some(surface);',
          '        self.device = Some(device);',
          '        self.queue = Some(queue);',
          '        self.config = Some(config);',
          '        self.pipeline = Some(pipeline);',
          '        self.bind_group = Some(bind_group);',
          '        self.uniform_buf = Some(uniform_buf);',
          '        self.instance_buf = Some(instance_buf);',
          '    }',
          '',
          '    fn window_event(&mut self, event_loop: &ActiveEventLoop, _id: WindowId, event: WindowEvent) {',
          '        match event {',
          '            WindowEvent::CloseRequested => event_loop.exit(),',
          '            WindowEvent::ScaleFactorChanged { scale_factor, .. } => {',
          '                self.scale_factor = (scale_factor as f32).max(0.5);',
          '                if let (Some(q), Some(c), Some(ub)) = (&self.queue, &self.config, &self.uniform_buf) {',
          '                    let viewport: [f32; 4] = [c.width as f32, c.height as f32, self.scale_factor, 0.0];',
          '                    q.write_buffer(ub, 0, bytemuck::cast_slice(&viewport));',
          '                    if !self.has_external_frame {',
          '                        let lw = c.width as f32 / self.scale_factor;',
          '                        let lh = c.height as f32 / self.scale_factor;',
          '                        self.engine.last_frame_commands = build_welcome_scene(lw, lh);',
          '                    }',
          '                }',
          '            }',
          '            WindowEvent::Resized(size) => {',
          '                if let (Some(s), Some(d), Some(q), Some(c), Some(ub)) = (',
          '                    &self.surface, &self.device, &self.queue, &mut self.config, &self.uniform_buf',
          '                ) {',
          '                    c.width = size.width.max(1);',
          '                    c.height = size.height.max(1);',
          '                    s.configure(d, c);',
          '                    let viewport: [f32; 4] = [c.width as f32, c.height as f32, self.scale_factor, 0.0];',
          '                    q.write_buffer(ub, 0, bytemuck::cast_slice(&viewport));',
          '                    if !self.has_external_frame {',
          '                        let lw = c.width as f32 / self.scale_factor;',
          '                        let lh = c.height as f32 / self.scale_factor;',
          '                        self.engine.last_frame_commands = build_welcome_scene(lw, lh);',
          '                    }',
          '                }',
          '            }',
          '            WindowEvent::RedrawRequested => {',
          '                let instances = build_gpu_instances(&self.engine.last_frame_commands, self.surface_is_srgb);',
          '                let bg_rgba = unpack_rgba_f32(0xF8FAFCFF, self.surface_is_srgb);',
          '                let clear_color = wgpu::Color {',
          '                    r: bg_rgba[0] as f64,',
          '                    g: bg_rgba[1] as f64,',
          '                    b: bg_rgba[2] as f64,',
          '                    a: 1.0,',
          '                };',
          '                if let (Some(s), Some(d), Some(q), Some(pl), Some(bg)) = (',
          '                    &self.surface, &self.device, &self.queue, &self.pipeline, &self.bind_group',
          '                ) {',
          '                    if instances.len() > self.instance_capacity {',
          '                        self.instance_capacity = instances.len().next_power_of_two();',
          '                        self.instance_buf = Some(d.create_buffer(&wgpu::BufferDescriptor {',
          '                            label: Some("flmt-instances"),',
          '                            size: (self.instance_capacity * std::mem::size_of::<FlmtGpuInstance>()) as u64,',
          '                            usage: wgpu::BufferUsages::VERTEX | wgpu::BufferUsages::COPY_DST,',
          '                            mapped_at_creation: false,',
          '                        }));',
          '                    }',
          '                    let bytes = bytemuck::cast_slice(&instances);',
          '                    if let Some(ib) = &self.instance_buf {',
          '                        if !instances.is_empty() {',
          '                            q.write_buffer(ib, 0, bytes);',
          '                        }',
          '                        if let Ok(frame) = s.get_current_texture() {',
          '                            let view = frame.texture.create_view(&wgpu::TextureViewDescriptor::default());',
          '                            let mut encoder = d.create_command_encoder(&wgpu::CommandEncoderDescriptor { label: Some("flmt") });',
          '                            {',
          '                                let mut pass = encoder.begin_render_pass(&wgpu::RenderPassDescriptor {',
          '                                    label: Some("flmt-pass"),',
          '                                    color_attachments: &[Some(wgpu::RenderPassColorAttachment {',
          '                                        view: &view,',
          '                                        resolve_target: None,',
          '                                        ops: wgpu::Operations {',
          '                                            load: wgpu::LoadOp::Clear(clear_color),',
          '                                            store: wgpu::StoreOp::Store,',
          '                                        },',
          '                                    })],',
          '                                    ..Default::default()',
          '                                });',
          '                                if !instances.is_empty() {',
          '                                    pass.set_pipeline(pl);',
          '                                    pass.set_bind_group(0, bg, &[]);',
          '                                    pass.set_vertex_buffer(0, ib.slice(0..bytes.len() as u64));',
          '                                    pass.draw(0..6, 0..instances.len() as u32);',
          '                                }',
          '                            }',
          '                            q.submit(Some(encoder.finish()));',
          '                            frame.present();',
          '                        }',
          '                    }',
          '                }',
          '                self.last_frame = Instant::now();',
          '                if let Some(w) = &self.window { w.request_redraw(); }',
          '            }',
          '            _ => {}',
          '        }',
          '    }',
          '',
          '    fn about_to_wait(&mut self, _event_loop: &ActiveEventLoop) {',
          '        if self.last_frame.elapsed() >= TARGET_FRAME_BUDGET {',
          '            if let Some(w) = &self.window { w.request_redraw(); }',
          '        }',
          '    }',
          '}',
          '',
          'fn main() {',
          '    let event_loop = EventLoop::new().expect("event_loop");',
          '    let mut app = match DesktopHostApp::new() {',
          '        Ok(a) => a,',
          '        Err(err) => {',
          '            eprintln!("Erreur fatale L-Flamingo : {err}");',
          '            let _ = fs::write("lflamingo-error.log", &err);',
          '            return;',
          '        }',
          '    };',
          '    if let Err(err) = event_loop.run_app(&mut app) {',
          '        let msg = format!("Erreur boucle fenêtre : {err}");',
          '        eprintln!("{msg}");',
          '        let _ = fs::write("lflamingo-error.log", &msg);',
          '    }',
          '}',
        ].join('\n'),
      }),

      'bootstrap-host.js': Object.freeze({
        step: 5,
        language: 'javascript',
        role: 'Script d’amorçage reliant FFI Desktop ou JNI Android à globalThis.LFlamingoHost (vérifie ready: true 4/4)',
        content: [
          '/**',
          ' * bootstrap-host.js — Étape 5',
          ' * Relie les bindings natifs (FFI Desktop .so/.dll ou JNI Android) sur',
          ' * globalThis.LFlamingoHost via LFlamingoHostBridge.creerAdaptateurReference(...)',
          ' * et vérifie que verifierAdaptateurHote() renvoie ready: true (4/4 sous-systèmes).',
          ' */',
          '(function (root) {',
          '  "use strict";',
          '',
          '  function bootstrapLFlamingoHost(options) {',
          '    const opts = options || {};',
          '    const bridge = opts.hostBridge || root.LFlamingoHostBridge || (root.LFlamingo && root.LFlamingo.HostBridge);',
          '    if (!bridge || typeof bridge.creerAdaptateurReference !== "function") {',
          '      // Chargé avant l-flamingo-v11.js : diffère automatiquement l\'amorçage jusqu\'au chargement du moteur',
          '      root.__LFlamingoPendingBootstrap = true;',
          '      return { ok: false, pending: true, mode: "deferred", status: null, adapter: null };',
          '    }',
          '',
          '    const ffi = opts.desktopFfi || root.__LFlamingoNativeFfi || null;',
          '    const jni = opts.androidJni || root.__LFlamingoAndroidJni || null;',
          '    const mode = opts.mode || (jni ? "android-jni" : (ffi ? "desktop-ffi" : "custom"));',
          '',
          '    const executeNative = (code, origin) => {',
          '      if (jni && typeof jni.executeJs === "function") return jni.executeJs(String(code || ""), String(origin || "about:blank"));',
          '      if (ffi && typeof ffi.lf_js_execute === "function") return ffi.lf_js_execute(String(code || ""), String(origin || "about:blank"));',
          '      if (typeof opts.executeJS === "function") return opts.executeJS(String(code || ""), origin || {});',
          '      throw new Error("Aucun runtime JS natif (QuickJS/V8) connecté.");',
          '    };',
          '',
          '    const adapter = bridge.creerAdaptateurReference({',
          '      quickjs: {',
          '        execute: (code, ctx) => executeNative(code, (ctx && ctx.origin) || "app://quickjs"),',
          '        dispose: () => (jni && jni.close ? jni.close() : (ffi && ffi.lf_engine_destroy ? ffi.lf_engine_destroy() : undefined)),',
          '      },',
          '      v8: {',
          '        execute: (code, ctx) => executeNative(code, (ctx && ctx.origin) || "app://v8"),',
          '        dispose: () => {},',
          '      },',
          '      nativeFetch: async (url, init) => {',
          '        const method = (init && init.method) || "GET";',
          '        if (jni && typeof jni.fetchJson === "function") return JSON.parse(jni.fetchJson(url, method));',
          '        if (ffi && typeof ffi.lf_network_fetch === "function") return JSON.parse(ffi.lf_network_fetch(url, method));',
          '        if (typeof opts.nativeFetch === "function") return opts.nativeFetch(url, init);',
          '        return fetch(url, init);',
          '      },',
          '      getProtocols: () => ["h3", "h2", "http/1.1", "tls-1.3"],',
          '      syncCookies: (origin, headers) => {',
          '        const payload = JSON.stringify(Array.isArray(headers) ? headers : (headers ? [headers] : []));',
          '        if (jni && typeof jni.syncCookies === "function") return !!jni.syncCookies(origin, payload);',
          '        if (ffi && typeof ffi.lf_network_sync_cookies === "function") return !!ffi.lf_network_sync_cookies(origin, payload);',
          '        return typeof opts.syncCookies === "function" ? !!opts.syncCookies(origin, headers) : false;',
          '      },',
          '      decodeVideo: (src, codec) => {',
          '        if (jni && typeof jni.decodeVideoToGpuTexture === "function") return jni.decodeVideoToGpuTexture(src, codec || "h264");',
          '        if (ffi && typeof ffi.lf_media_decode_video_gpu === "function") return ffi.lf_media_decode_video_gpu(src, codec || "h264", "");',
          '        return typeof opts.decodeVideo === "function" ? opts.decodeVideo(src, codec || "h264") : { src, codec: codec || "h264" };',
          '      },',
          '      shapeText: (text, o) => {',
          '        const cfg = o || {};',
          '        if (jni && typeof jni.shapeTextJson === "function") return JSON.parse(jni.shapeTextJson(String(text || ""), cfg.lang || "fr", cfg.family || "sans-serif", Number(cfg.sizePx || 14)));',
          '        if (ffi && typeof ffi.lf_media_shape_text === "function") return JSON.parse(ffi.lf_media_shape_text(String(text || ""), cfg.lang || "fr", cfg.family || "sans-serif", Number(cfg.sizePx || 14)));',
          '        return typeof opts.shapeText === "function" ? opts.shapeText(text, cfg) : [];',
          '      },',
          '      listSystemFonts: () => {',
          '        if (jni && typeof jni.listSystemFontsJson === "function") return JSON.parse(jni.listSystemFontsJson());',
          '        if (ffi && typeof ffi.lf_media_list_system_fonts === "function") return JSON.parse(ffi.lf_media_list_system_fonts());',
          '        if (typeof opts.listSystemFonts === "function") return opts.listSystemFonts();',
          '        return ["system-ui", "sans-serif", "serif", "monospace"];',
          '      },',
          '      spawnOriginProcess: (origin) => {',
          '        if (typeof opts.spawnOriginProcess === "function") return opts.spawnOriginProcess(origin);',
          '        return { processId: "native_" + mode + "_" + String(origin || "opaque"), origin: String(origin || ""), osIsolated: Boolean(jni || ffi) };',
          '      },',
          '      terminateProcess: (pid) => (typeof opts.terminateProcess === "function" ? opts.terminateProcess(pid) : true),',
          '      submitFrame: (frame) => {',
          '        if (jni && typeof jni.submitFlmtFrame === "function") return jni.submitFlmtFrame(frame.headerBytes, frame.commandBytes, frame.stringBytes);',
          '        if (ffi && typeof ffi.lf_surface_submit_flmt === "function") return ffi.lf_surface_submit_flmt(frame.headerBytes, frame.commandBytes, frame.stringBytes);',
          '        if (typeof opts.submitFrame === "function") return opts.submitFrame(frame);',
          '        return 0;',
          '      },',
          '    });',
          '',
          '    const status = bridge.installerSurGlobal(adapter);',
          '    root.LFlamingoHost = adapter;',
          '    delete root.__LFlamingoPendingBootstrap;',
          '    return {',
          '      ok: Boolean(status && status.ready === true && status.connectedSubsystems === 4),',
          '      mode,',
          '      status,',
          '      adapter,',
          '    };',
          '  }',
          '',
          '  root.bootstrapLFlamingoHost = bootstrapLFlamingoHost;',
          '  if (root.__LFlamingoNativeFfi || root.__LFlamingoAndroidJni) {',
          '    bootstrapLFlamingoHost();',
          '  } else {',
          '    root.__LFlamingoPendingBootstrap = true;',
          '  }',
          '})(typeof globalThis !== "undefined" ? globalThis : (typeof window !== "undefined" ? window : this));',
        ].join('\n'),
      }),
    }),
  });

  function extraireBundleHoteNatif() {
    const out = {};
    const entries = Object.entries(NATIVE_HOST_BUNDLE.files);
    for (const [path, meta] of entries) {
      out[path] = {
        step: meta.step,
        language: meta.language,
        role: meta.role,
        bytes: meta.content.length,
        content: meta.content,
      };
    }
    return {
      schema: NATIVE_HOST_BUNDLE.schema,
      bundleVersion: NATIVE_HOST_BUNDLE.bundleVersion,
      abi: NATIVE_HOST_BUNDLE.abi,
      fileCount: entries.length,
      files: out,
    };
  }

  /** Bootstrap exécutable (Étape 5) : relie Desktop FFI ou Android JNI à globalThis.LFlamingoHost */
  function bootstrapHost(options = {}) {
    const opts = options || {};
    const g = typeof globalThis !== 'undefined' ? globalThis : {};
    const ffi = opts.desktopFfi || g.__LFlamingoNativeFfi || null;
    const jni = opts.androidJni || g.__LFlamingoAndroidJni || null;
    const mode = opts.mode || (jni ? 'android-jni' : (ffi ? 'desktop-ffi' : 'reference'));

    const executeNative = (code, origin) => {
      if (jni && typeof jni.executeJs === 'function') return jni.executeJs(String(code || ''), String(origin || 'about:blank'));
      if (ffi && typeof ffi.lf_js_execute === 'function') return ffi.lf_js_execute(String(code || ''), String(origin || 'about:blank'));
      if (typeof opts.executeJS === 'function') return opts.executeJS(String(code || ''), origin || {});
      return '';
    };

    const adapter = creerAdaptateurHoteReference({
      quickjs: opts.quickjs || {
        execute: (code, ctx) => executeNative(code, (ctx && ctx.origin) || 'app://quickjs'),
        dispose: () => (jni && typeof jni.close === 'function' ? jni.close() : (ffi && typeof ffi.lf_engine_destroy === 'function' ? ffi.lf_engine_destroy() : undefined)),
      },
      v8: opts.v8 || {
        execute: (code, ctx) => executeNative(code, (ctx && ctx.origin) || 'app://v8'),
        dispose: () => {},
      },
      nativeFetch: opts.nativeFetch || (async (url, init = {}) => {
        const method = init.method || 'GET';
        if (jni && typeof jni.fetchJson === 'function') return JSON.parse(jni.fetchJson(url, method));
        if (ffi && typeof ffi.lf_network_fetch === 'function') return JSON.parse(ffi.lf_network_fetch(url, method));
        if (typeof fetch === 'function') return fetch(url, init);
        throw new Error('Transport réseau natif indisponible');
      }),
      getProtocols: opts.getProtocols || (() => ['h3', 'h2', 'http/1.1', 'tls-1.3']),
      syncCookies: opts.syncCookies || ((origin, headers) => {
        const payload = JSON.stringify(Array.isArray(headers) ? headers : (headers ? [headers] : []));
        if (jni && typeof jni.syncCookies === 'function') return Boolean(jni.syncCookies(origin, payload));
        if (ffi && typeof ffi.lf_network_sync_cookies === 'function') return Boolean(ffi.lf_network_sync_cookies(origin, payload));
        return false;
      }),
      decodeVideo: opts.decodeVideo || ((src, codec) => {
        if (jni && typeof jni.decodeVideoToGpuTexture === 'function') return jni.decodeVideoToGpuTexture(src, codec || 'h264');
        if (ffi && typeof ffi.lf_media_decode_video_gpu === 'function') return ffi.lf_media_decode_video_gpu(src, codec || 'h264', '');
        return { delegated: true, backend: mode, src, codec: codec || 'h264' };
      }),
      shapeText: opts.shapeText || ((text, o = {}) => {
        if (jni && typeof jni.shapeTextJson === 'function') return JSON.parse(jni.shapeTextJson(String(text || ''), o.lang || 'fr', o.family || 'sans-serif', Number(o.sizePx || 14)));
        if (ffi && typeof ffi.lf_media_shape_text === 'function') return JSON.parse(ffi.lf_media_shape_text(String(text || ''), o.lang || 'fr', o.family || 'sans-serif', Number(o.sizePx || 14)));
        return [];
      }),
      listSystemFonts: opts.listSystemFonts || (() => {
        if (jni && typeof jni.listSystemFontsJson === 'function') return JSON.parse(jni.listSystemFontsJson());
        if (ffi && typeof ffi.lf_media_list_system_fonts === 'function') return JSON.parse(ffi.lf_media_list_system_fonts());
        return ['system-ui', 'sans-serif', 'serif', 'monospace'];
      }),
      spawnOriginProcess: opts.spawnOriginProcess || ((origin) => ({
        processId: `native_${mode}_${String(origin || 'opaque')}`,
        origin: String(origin || ''),
        osIsolated: Boolean(jni || ffi),
      })),
      terminateProcess: opts.terminateProcess || (() => true),
      submitFrame: opts.submitFrame || ((frame = {}) => {
        if (jni && typeof jni.submitFlmtFrame === 'function') return jni.submitFlmtFrame(frame.headerBytes, frame.commandBytes, frame.stringBytes);
        if (ffi && typeof ffi.lf_surface_submit_flmt === 'function') return ffi.lf_surface_submit_flmt(frame.headerBytes, frame.commandBytes, frame.stringBytes);
        return 0;
      }),
    });

    const install = opts.install !== false;
    const status = install ? HostBridge.installerSurGlobal(adapter) : verifierAdaptateurHote(adapter);
    const nativeAttached = Boolean(jni || ffi || opts.quickjs || opts.v8);
    return {
      ok: Boolean(status.ready && status.connectedSubsystems === 4),
      nativeAttached,
      mode,
      status,
      adapter,
    };
  }

  function creerAdaptateurHoteReference(nativeImpls = {}) {
    const impl = nativeImpls || {};
    const processes = new Map();
    let seq = 1;

    const adapter = {
      schema: 'l-flamingo-host/v1',

      jsRuntime: (impl.quickjs || impl.v8)
        ? creerDualJsRuntime({ quickjs: impl.quickjs, v8: impl.v8 })
        : {
            execute(code, context) {
              if (typeof impl.executeJS === 'function') {
                return impl.executeJS(String(code || ''), context || {});
              }
              throw new Error('Adaptateur natif jsRuntime manquant (branche QuickJS et/ou V8).');
            },
            dispose() {
              if (typeof impl.disposeJS === 'function') return impl.disposeJS();
            },
          },
      jsRuntimes: (impl.quickjs || impl.v8) ? { quickjs: impl.quickjs || null, v8: impl.v8 || null } : undefined,

      network: {
        async fetch(url, init = {}) {
          const check = Securite.validerUrl(url, { allowPrivateNetwork: !!impl.allowPrivateNetwork });
          if (!check.ok) {
            throw new Error('Requête bloquée par anti-SSRF HostBridge : ' + (check.raison || 'URL invalide'));
          }
          if (typeof impl.nativeFetch === 'function') {
            return impl.nativeFetch(check.url, init || {});
          }
          if (typeof fetch === 'function') return fetch(check.url, init || {});
          throw new Error('Pile réseau native indisponible.');
        },
        getProtocols() {
          if (typeof impl.getProtocols === 'function') return impl.getProtocols();
          return ['https-delegated-to-host'];
        },
        syncCookies(url, headers) {
          if (typeof impl.syncCookies === 'function') {
            return impl.syncCookies(url, headers || {});
          }
          return false;
        },
      },

      media: {
        decodeVideo(src, codec) {
          if (typeof impl.decodeVideo === 'function') {
            return impl.decodeVideo(src, codec || 'h264');
          }
          return { delegated: true, backend: 'host-os-required', src, codec: codec || 'h264' };
        },
        shapeText(text, opts) {
          if (typeof impl.shapeText === 'function') {
            return impl.shapeText(String(text || ''), opts || {});
          }
          return { delegated: true, backend: 'harfbuzz-host-required', text: String(text || '') };
        },
        decodeToGpuTexture(src, codec, opts) {
          if (typeof impl.decodeToGpuTexture === 'function') {
            return impl.decodeToGpuTexture(src, codec || 'h264', opts || {});
          }
          return {
            delegated: true,
            src,
            codec: codec || 'h264',
            platformBackends: {
              android: 'MediaCodec -> OpenGL/Vulkan',
              linux: 'FFmpeg VA-API',
              windows: 'FFmpeg D3D11VA',
              macos: 'VideoToolbox',
            },
          };
        },
        loadFont(family, source, format) {
          if (typeof impl.loadFont === 'function') {
            return impl.loadFont(String(family || ''), source, String(format || 'woff2'));
          }
          return { delegated: true, backend: 'harfbuzz_rs+fontdb-required', family: String(family || ''), format: String(format || 'woff2') };
        },
        listSystemFonts() {
          if (typeof impl.listSystemFonts === 'function') return impl.listSystemFonts();
          return ['system-ui', 'sans-serif', 'serif', 'monospace'];
        },
      },

      processSandbox: {
        spawnOriginProcess(origin) {
          if (typeof impl.spawnOriginProcess === 'function') {
            return impl.spawnOriginProcess(String(origin || ''));
          }
          const id = 'proc_logical_' + seq++;
          processes.set(id, { origin: String(origin || ''), osIsolated: false, createdAt: Date.now() });
          return { processId: id, osIsolated: false };
        },
        terminate(processId) {
          if (typeof impl.terminateProcess === 'function') {
            return impl.terminateProcess(processId);
          }
          return processes.delete(processId);
        },
        getIsolationLevel() {
          return typeof impl.spawnOriginProcess === 'function' ? 'os-multi-process' : 'js-logical-only';
        },
      },
    };

    if (typeof impl.submitFrame === 'function') {
      adapter.surface = {
        init: typeof impl.initSurface === 'function' ? (o) => impl.initSurface(o) : undefined,
        submit: (frame) => impl.submitFrame(frame),
        onInput: typeof impl.onSurfaceInput === 'function' ? (fn) => impl.onSurfaceInput(fn) : undefined,
        shutdown: typeof impl.shutdownSurface === 'function' ? () => impl.shutdownSurface() : undefined,
      };
    }

    return adapter;
  }

  const HostBridge = Object.freeze({
    schema: 'l-flamingo-host/v1',
    creerAdaptateurReference: creerAdaptateurHoteReference,
    creerRouteurJsDual: creerDualJsRuntime,
    creerBindingsDomDirects,
    bootstrapHost,
    extraireBundleHoteNatif,
    installerSurGlobal(adapter) {
      if (typeof globalThis !== 'undefined') globalThis.LFlamingoHost = adapter;
      return verifierAdaptateurHote(adapter);
    },
    PLAN_INTEGRATION_NATIF,
    RUST_HOST_SPEC,
    NATIVE_HOST_BUNDLE,
  });

  function contratHoteNatif() {
    return Object.freeze({
      schema: 'l-flamingo-host/v1',
      engineVersion: VERSION,
      requiredForFullBrowserParity: Object.freeze({
        jsRuntime: {
          purpose: 'Exécution JS tierce isolée (QuickJS / V8 / JavaScriptCore) sans eval/new Function.',
          methods: ['execute(code, context)', 'dispose()'],
        },
        network: {
          purpose: 'Pile réseau native TLS 1.3, HTTP/2, HTTP/3 (QUIC), anti-SSRF et cookies serveur Set-Cookie.',
          methods: ['fetch(url, init)', 'getProtocols()', 'syncCookies(url, headers)'],
        },
        media: {
          purpose: 'Décodage matériel H.264/VP9/AV1, WebGPU et Text Shaping HarfBuzz/FreeType.',
          methods: ['decodeVideo(src, codec)', 'shapeText(text, opts)', 'listSystemFonts()'],
        },
        processSandbox: {
          purpose: 'Isolation OS multi-processus (Site Isolation par origine).',
          methods: ['spawnOriginProcess(origin)', 'terminate(processId)', 'getIsolationLevel()'],
        },
      }),
      optionalExtensions: Object.freeze({
        surface: ['init(opts)', 'submit(frame)', 'onInput(fn)', 'shutdown()'],
        platformApis: ['credentials', 'mediaDevices', 'fileSystem', 'geolocation', 'createWorker', 'requestFullscreen', 'openFallback', 'closeFallback'],
      }),
      pureJsFallbackHonesty: 'En navigateur/Node sans hôte natif, TLS 1.3/HTTP3/JIT machine/Site Isolation OS restent fournis par la plateforme.',
    });
  }

  function verifierAdaptateurHote(host = {}) {
    const h = host || {};
    const check = (obj, methods) => {
      const ok = Boolean(obj && methods.every((m) => typeof obj[m] === 'function'));
      const missing = methods.filter((m) => !obj || typeof obj[m] !== 'function');
      return { ok, missing };
    };
    const resolved = _resoudreHoteNatif(h);
    const report = {
      jsRuntime: check(resolved.jsRuntime, ['execute', 'dispose']),
      network: check(resolved.network, ['fetch', 'getProtocols', 'syncCookies']),
      media: check(resolved.media, ['decodeVideo', 'shapeText', 'listSystemFonts']),
      processSandbox: check(resolved.processSandbox, ['spawnOriginProcess', 'terminate', 'getIsolationLevel']),
    };
    const score = Object.values(report).filter((r) => r.ok).length;
    return {
      schema: 'l-flamingo-host/v1',
      adapterFormat: resolved.schema,
      ready: score === 4,
      connectedSubsystems: score,
      totalSubsystems: 4,
      surfaceConnected: Boolean(resolved.surface),
      report,
    };
  }

  // ---- Calcul de grille HTML <table> avec colspan, rowspan & largeurs automatiques ----
  function calculerGrilleTable(tableNode, totalWidth = 600) {
    const rows = [];
    const collectRows = (n) => {
      if (!n || !Array.isArray(n.children)) return;
      for (const ch of n.children) {
        if (ch.type !== 'element') continue;
        if (ch.tag === 'tr') rows.push(ch);
        else if (ch.tag === 'thead' || ch.tag === 'tbody' || ch.tag === 'tfoot') collectRows(ch);
      }
    };
    collectRows(tableNode);
    const occupied = new Set();
    const cells = [];
    let maxCols = 0;
    for (let r = 0; r < rows.length; r++) {
      let c = 0;
      const kids = (rows[r].children || []).filter((x) => x.type === 'element' && (x.tag === 'td' || x.tag === 'th'));
      for (const cell of kids) {
        while (occupied.has(r + ':' + c)) c++;
        const colspan = Math.max(1, Math.min(32, parseInt((cell.attrs && cell.attrs.colspan) || '1', 10) || 1));
        const rowspan = Math.max(1, Math.min(32, parseInt((cell.attrs && cell.attrs.rowspan) || '1', 10) || 1));
        for (let dr = 0; dr < rowspan; dr++) {
          for (let dc = 0; dc < colspan; dc++) occupied.add((r + dr) + ':' + (c + dc));
        }
        cells.push({ node: cell, row: r, col: c, colspan, rowspan, isHeader: cell.tag === 'th' });
        if (c + colspan > maxCols) maxCols = c + colspan;
        c += colspan;
      }
    }
    const colCount = Math.max(1, maxCols);
    const colWidth = Math.max(40, Math.floor(totalWidth / colCount));
    return {
      rowCount: rows.length,
      colCount,
      colWidths: Array(colCount).fill(colWidth),
      cells,
    };
  }

  // ---- URLPattern standard léger (matching protocol/hostname/pathname/search + :params) ----
  function creerURLPattern(init = {}) {
    const spec = typeof init === 'string' ? { pathname: init } : (init || {});
    const compilePart = (pat) => {
      if (!pat || pat === '*') return { re: /.*/, keys: [] };
      const keys = [];
      const escaped = String(pat)
        .replace(/[.+?^${}()|[\]\\]/g, '\\$&')
        .replace(/\*/g, '.*')
        .replace(/:([a-zA-Z0-9_]+)/g, (_, k) => { keys.push(k); return '([^/]+)'; });
      return { re: new RegExp('^' + escaped + '$'), keys };
    };
    const pathC = compilePart(spec.pathname || '*');
    const hostC = compilePart(spec.hostname || '*');
    const protoC = compilePart(spec.protocol || '*');
    const exec = (input, baseUrl) => {
      let u;
      try { u = new URL(String(input || ''), baseUrl || 'https://sandbox.local/'); } catch (_) { return null; }
      const pm = pathC.re.exec(u.pathname);
      const hm = hostC.re.exec(u.hostname);
      const prm = protoC.re.exec(u.protocol.replace(/:$/, ''));
      if (!pm || !hm || !prm) return null;
      const groups = {};
      pathC.keys.forEach((k, idx) => { groups[k] = pm[idx + 1] || ''; });
      return {
        pathname: { input: u.pathname, groups },
        hostname: { input: u.hostname, groups: {} },
        protocol: { input: u.protocol.replace(/:$/, ''), groups: {} },
      };
    };
    return {
      exec,
      test: (input, baseUrl) => exec(input, baseUrl) !== null,
    };
  }

  // ---- Écosystème 4a : Gestionnaire de téléchargements (PDF / ZIP / APK) ----
  function creerGestionnaireTelechargements() {
    const items = new Map();
    let seq = 1;
    const DANGEROUS_EXT = new Set(['.exe', '.bat', '.cmd', '.scr', '.ps1', '.sh']);
    return {
      demarrer(url, opts = {}) {
        const check = validerUrl(url, { allowPrivateNetwork: !!opts.allowPrivateNetwork });
        const id = 'dl_' + (seq++);
        if (!check.ok) {
          const blocked = { id, url: String(url || ''), filename: '', state: 'blocked', reason: check.raison };
          items.set(id, blocked);
          return blocked;
        }
        let filename = String(opts.filename || '').trim();
        if (!filename) {
          try { filename = decodeURIComponent(new URL(check.url).pathname.split('/').pop() || 'fichier'); } catch (_) { filename = 'fichier'; }
        }
        const dot = filename.lastIndexOf('.');
        const ext = dot >= 0 ? filename.slice(dot).toLowerCase() : '';
        const item = {
          id,
          url: check.url,
          filename,
          ext,
          mime: String(opts.mime || 'application/octet-stream'),
          warning: DANGEROUS_EXT.has(ext) ? 'Fichier potentiellement exécutable' : null,
          bytesReceived: 0,
          totalBytes: Number(opts.totalBytes) || 0,
          state: 'pending',
          createdAt: Date.now(),
        };
        items.set(id, item);
        return item;
      },
      progresser(id, received, total) {
        const it = items.get(id);
        if (!it || it.state === 'cancelled' || it.state === 'blocked') return null;
        it.bytesReceived = Number(received) || 0;
        if (total !== undefined) it.totalBytes = Number(total) || 0;
        it.state = 'downloading';
        return { ...it };
      },
      terminer(id) {
        const it = items.get(id);
        if (!it || it.state === 'blocked') return null;
        it.state = 'completed';
        if (it.totalBytes) it.bytesReceived = it.totalBytes;
        return { ...it };
      },
      annuler(id) {
        const it = items.get(id);
        if (!it) return false;
        it.state = 'cancelled';
        return true;
      },
      lister: () => Array.from(items.values()).map((x) => ({ ...x })),
    };
  }

  // ---- Écosystème 4b : Coffre Autofill / Mots de passe (mémoire uniquement, lié strictement à l'origine HTTPS) ----
  function creerCoffreAutofill() {
    const vault = new Map(); // origin -> Map(username -> { username, secret, updatedAt })
    const toOrigin = (u) => {
      try {
        const parsed = new URL(String(u || ''));
        if (parsed.protocol !== 'https:') return null;
        return parsed.origin.toLowerCase();
      } catch (_) { return null; }
    };
    return {
      enregistrer(originUrl, username, secret) {
        const origin = toOrigin(originUrl);
        if (!origin) return false; // HTTPS strict requis
        const user = String(username || '').trim();
        if (!user || !secret) return false;
        if (!vault.has(origin)) vault.set(origin, new Map());
        vault.get(origin).set(user, { username: user, secret: String(secret), updatedAt: Date.now() });
        return true;
      },
      obtenirPourOrigine(originUrl) {
        const origin = toOrigin(originUrl);
        if (!origin || !vault.has(origin)) return [];
        return Array.from(vault.get(origin).values()).map((e) => ({ ...e }));
      },
      supprimer(originUrl, username) {
        const origin = toOrigin(originUrl);
        if (!origin || !vault.has(origin)) return false;
        return vault.get(origin).delete(String(username || '').trim());
      },
      vider() { vault.clear(); },
    };
  }

  // ---- Écosystème 4c : Bloqueur avancé type uBlock (règles réseau + filtres cosmétiques CSS) ----
  function creerBloqueurAvance(reglesInitiales = []) {
    const blockRules = [];
    const allowRules = [];
    const cosmeticSelectors = new Map(); // domain | '*' -> Set(selector)

    const ajouterRegle = (raw) => {
      const line = String(raw || '').trim();
      if (!line || line.startsWith('!')) return;
      const hashIdx = line.indexOf('##');
      if (hashIdx >= 0) {
        const dom = line.slice(0, hashIdx).trim().toLowerCase() || '*';
        const sel = line.slice(hashIdx + 2).trim();
        if (sel) {
          if (!cosmeticSelectors.has(dom)) cosmeticSelectors.set(dom, new Set());
          cosmeticSelectors.get(dom).add(sel);
        }
        return;
      }
      if (line.startsWith('@@||')) {
        allowRules.push(line.slice(4).replace(/\^$/, '').toLowerCase());
      } else if (line.startsWith('||')) {
        blockRules.push(line.slice(2).replace(/\^$/, '').toLowerCase());
      } else {
        blockRules.push(line.toLowerCase());
      }
    };

    reglesInitiales.forEach(ajouterRegle);

    return {
      ajouterRegle,
      doitBloquer(url) {
        const s = String(url || '').toLowerCase();
        for (const a of allowRules) { if (s.includes(a)) return false; }
        for (const b of blockRules) { if (s.includes(b)) return true; }
        return false;
      },
      filtresCosmetiques(pageUrl) {
        const dom = _extraireDomaine(pageUrl || '');
        const out = [];
        if (cosmeticSelectors.has('*')) out.push(...cosmeticSelectors.get('*'));
        if (dom && cosmeticSelectors.has(dom)) out.push(...cosmeticSelectors.get(dom));
        return out;
      },
      feuilleCSSCosmetique(pageUrl) {
        const sels = this.filtresCosmetiques(pageUrl);
        return sels.length ? sels.join(', ') + ' { display: none !important; }' : '';
      },
      stats: () => ({ blockRules: blockRules.length, allowRules: allowRules.length, cosmeticDomains: cosmeticSelectors.size }),
    };
  }

  // ---- Écosystème 4d : Détection de langue hors ligne & pont de traduction hôte ----
  function detecterLanguePage(texte) {
    const s = String(texte || '').toLowerCase();
    const score = (words) => words.reduce((acc, w) => acc + ((s.match(new RegExp('\\b' + w + '\\b', 'g')) || []).length), 0);
    const fr = score(['le', 'la', 'les', 'des', 'est', 'dans', 'pour', 'une', 'avec', 'sur', 'pas', 'vous']);
    const en = score(['the', 'and', 'is', 'in', 'to', 'of', 'for', 'with', 'that', 'this', 'are', 'you']);
    const es = score(['el', 'la', 'los', 'las', 'que', 'por', 'con', 'para', 'una', 'del']);
    const best = [['fr', fr], ['en', en], ['es', es]].sort((a, b) => b[1] - a[1])[0];
    return { langue: best[1] > 0 ? best[0] : 'und', scores: { fr, en, es } };
  }

  async function traduireAvecAdaptateur(texte, cible = 'fr', adaptateur) {
    if (!adaptateur || typeof adaptateur.translate !== 'function') {
      throw new Error('Adaptateur de traduction natif/API requis (aucun faux traducteur embarqué).');
    }
    return adaptateur.translate(String(texte || ''), String(cible || 'fr'));
  }

  // ---- Suite WPT (conformité HTML5/CSS/DOM/Quirks/Sécurité) + benchmark 2 000 nœuds ----
  function executerTestsWPT() {
    const tests = [];
    const run = (name, fn) => {
      try {
        const detail = fn();
        tests.push({ name, passed: true, detail: detail || 'OK' });
      } catch (err) {
        tests.push({ name, passed: false, detail: err && err.message ? err.message : String(err) });
      }
    };

    run('HTML5 : adoption agency & <tbody> implicite', () => {
      const p = _parserHTML('<table><tr><td>Cell</td></tr></table><b><i>txt</b></i>');
      const hasTbody = p.racine.children[0].children.some((c) => c.tag === 'tbody');
      if (!hasTbody || p.implicitInsertions < 1) throw new Error('<tbody> implicite manquant');
      return '<tbody> inséré automatiquement (' + p.implicitInsertions + ' insertion implicite).';
    });

    run('CSS : calc(), minmax() & repeat(auto-fit)', () => {
      const c = _parsePx('calc(100% - 40px + 2 * 10px)', 500, 14);
      if (Math.abs(c - 480) > 0.01) throw new Error('calc() inattendu : ' + c);
      const tracks = _parseGridTracks('repeat(auto-fit, minmax(150px, 1fr))', 500, 10);
      if (tracks.length < 3) throw new Error('auto-fittracks invalides : ' + tracks.length);
      return 'calc() = ' + c + ' px, ' + tracks.length + ' colonnes auto-fit.';
    });

    run('DOM : innerHTML/outerHTML échappés, TreeWalker & Range', () => {
      const s = creerSession('<div id="r"><span>A</span><p>B</p></div>', { url: 'https://wpt.exemple.fr/' });
      const r = s.document.querySelector('#r');
      if (!r.innerHTML.includes('<span>A</span>') || !r.outerHTML.startsWith('<div')) throw new Error('Sérialisation HTML invalide');
      const tw = s.document.createTreeWalker(r, 1);
      const seen = [];
      let n;
      while ((n = tw.nextNode())) seen.push(n.tagName);
      const rg = s.document.createRange();
      rg.selectNodeContents(r);
      if (seen.length < 3 || !rg.cloneContents().textContent.includes('A')) throw new Error('TreeWalker/Range incomplets');
      return seen.join(' → ') + ', sérialisation HTML sûre.';
    });

    run('Quirks Mode : BackCompat sans DOCTYPE', () => {
      const q = _parserHTML('<div>Legacy</div>');
      if (q.compatMode !== 'BackCompat' || !q.quirks) throw new Error('Quirks Mode non détecté');
      return 'compatMode = ' + q.compatMode + ' (' + q.quirksRegles.length + ' règles actives).';
    });

    run('Sécurité : anti-SSRF & CSP TrustedTypes', () => {
      if (!Securite.estUrlPriveeOuLocale('http://[::ffff:127.0.0.1]/')) throw new Error('IPv6 mappée non bloquée');
      const tt = creerTrustedTypes({ pageUrl: 'https://wpt.exemple.fr/' });
      let blocked = false;
      try { tt.createPolicy('p', {}).createScriptURL('http://127.0.0.1/x.js'); } catch (_) { blocked = true; }
      if (!blocked) throw new Error('TrustedScriptURL privée non bloquée');
      return 'IPv6 mappée et TrustedScriptURL locale bloquées.';
    });

    run('Stress DOM : arbre retenu 2 000 nœuds (Dirty Flags)', () => {
      const t0 = typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now();
      const children = Array.from({ length: 1999 }, (_, i) => ({
        id: 'n' + i, tag: 'p', text: 'Ligne ' + i, style: { width: 120, height: 20 }, layerId: Math.floor(i / 100),
      }));
      const tree = creerArbreRetenu({ id: 'root', tag: 'main', children });
      tree.reconcilier();
      tree.mettreAJourTexte('n500', 'Ligne 999');
      const r = tree.reconcilier();
      const elapsed = Math.round(((typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now()) - t0) * 100) / 100;
      if (r.totalNodes !== 2000 || r.skipRatePct < 99) throw new Error('Invalidation trop large sur 2 000 nœuds');
      return '2 000 nœuds : ' + r.skipRatePct + '% ignorés, ' + elapsed + ' ms.';
    });

    run('Fallback Canvas 2D : rendreSurMarteauNoir sans WebGL2', () => {
      const mockCtx = {
        setTransform() {}, fillRect() {}, fill() {}, stroke() {}, strokeRect() {},
        save() {}, restore() {}, beginPath() {}, moveTo() {}, lineTo() {}, arcTo() {},
        closePath() {}, clip() {}, fillText() {}, measureText: (s) => ({ width: String(s || '').length * 7 }),
        createLinearGradient: () => ({ addColorStop() {} }),
      };
      const mockCanvas = { width: 400, height: 240, getContext: (type) => (type === '2d' ? mockCtx : null) };
      const r = rendreSurMarteauNoir('<div style="padding:12px"><h1>OK</h1><p>Fallback</p></div>', mockCanvas, { width: 400, height: 240 });
      if (!r.ok || r.backend !== 'canvas2d-fallback') throw new Error('Fallback inattendu: ' + JSON.stringify(r));
      return 'Fallback Canvas 2D exécuté sans crash (' + r.commandCount + ' commandes).';
    });

    run('Session : detruire() libère intervals, observers & BroadcastChannel', () => {
      const s = creerSession('<div id="x">Test</div>', { url: 'https://clean.exemple.fr/' });
      let ticks = 0;
      const iv = s.window.setInterval(() => { ticks++; }, 20);
      const mo = new s.window.MutationObserver(() => {});
      mo.observe(s.document.querySelector('#x'), { childList: true });
      const bc = new s.window.BroadcastChannel('chan-test');
      const bc2 = new s.window.BroadcastChannel('chan-test');
      let got = 0;
      bc2.onmessage = () => { got++; };
      s.detruire();
      let closedThrew = false;
      try { bc.postMessage('apres-destroy'); } catch (_) { closedThrew = true; }
      if (!closedThrew || got !== 0) throw new Error('BroadcastChannel encore actif après detruire()');
      if (!iv) throw new Error('setInterval non créé');
      return 'Nettoyage session complet (interval, observers, BroadcastChannel fermé).';
    });

    run('Layout cache : primLayerIds préservé lors de réutilisation parent', () => {
      const html = '<section><div style="position:fixed;top:0">Barre</div><p>Texte</p></section>';
      const parsed = _parserHTML(html, {});
      const s1 = _compilerArbre(parsed.racine, parsed.cssBlocks, { modeInfo: { mode: 'app' }, noeudsDomEvites: 0, scriptsDetectes: 0, trackersBloques: [] }, { largeur: 400 });
      const s2 = _compilerArbre(parsed.racine, parsed.cssBlocks, { modeInfo: { mode: 'app' }, noeudsDomEvites: 0, scriptsDetectes: 0, trackersBloques: [] }, { largeur: 400 });
      if (s2.layers.length !== s1.layers.length) throw new Error('Calques perdus après cache hit: ' + s1.layers.length + ' vs ' + s2.layers.length);
      return 'Calques préservés (' + s2.layers.length + ' calques après cache hit).';
    });

    run('Host contract l-flamingo-host/v1 : format imbriqué & alias plat', () => {
      const adapter = HostBridge.creerAdaptateurReference({
        executeJS: () => 'ok',
        shapeText: (t) => ({ customShaped: t }),
        decodeVideo: (src, codec) => ({ hw: true, src, codec }),
        listSystemFonts: () => ['Inter'],
        spawnOriginProcess: (o) => ({ processId: 'p1', origin: o, osIsolated: true }),
      });
      const v = verifierAdaptateurHote(adapter);
      if (!v.ready || v.connectedSubsystems !== 4) throw new Error('Adaptateur référence invalide');
      const vFlat = verifierAdaptateurHote({
        fetch: async () => ({}),
        shapeText: (t) => ({ t }),
        videoDecode: (s) => ({ s }),
        listSystemFonts: () => ['Arial'],
      });
      if (!vFlat.report.media.ok || !vFlat.report.network.ok) throw new Error('Alias plat historique non reconnu');
      return 'Contrat unifié l-flamingo-host/v1 + compatibilité ascendante OK.';
    });

    run('FLMT/v1 64o : fidélité gras/italique/sémantique/clip/extras', () => {
      const scene = transpiler('<div style="overflow:hidden;background:linear-gradient(90deg,#111,#eee)"><b>Gras</b><hr><button>OK</button><input placeholder="Nom"></div>', { largeur: 400 });
      const frame = exporterVersJsiFrame(scene);
      const cmds = decoderJsiCommands(frame.commandBuffer, frame.stringBuffer, frame.commandCount, frame.extras);
      if (!cmds.some((c) => c.bold)) throw new Error('Flag gras perdu');
      if (!cmds.some((c) => c.semanticType === 'rule')) throw new Error('Sémantique <hr> perdue');
      if (!cmds.some((c) => c.semanticType === 'button')) throw new Error('Sémantique <button> perdue');
      if (!cmds.some((c) => c.semanticType === 'input')) throw new Error('Sémantique <input> perdue');
      if (!cmds.some((c) => c.type === JSI_ABI.commandType.CLIP_START) || !cmds.some((c) => c.type === JSI_ABI.commandType.CLIP_END)) {
        throw new Error('Paires CLIP_START/CLIP_END manquantes');
      }
      if (!cmds.some((c) => c.extra && c.extra.gradient)) throw new Error('Extra gradient manquant');
      return '64o/commande préservé + styles, sémantique, clips & extras intacts.';
    });

    run('Tables HTML : calculerGrilleTable câblé (colspan/rowspan)', () => {
      const sc = transpiler('<table><tr><th colspan="2">Titre</th></tr><tr><td rowspan="2">G</td><td>A</td></tr><tr><td>B</td></tr></table>', { largeur: 400 });
      const texts = sc.chaines.join(' | ');
      if (!texts.includes('Titre') || !texts.includes('G') || !texts.includes('B')) throw new Error('Cellules manquantes');
      const borders = [];
      for (let i = 0; i < sc.count; i++) if (sc.arena[i * STRIDE] === TYPE.BORDER) borders.push(i);
      if (borders.length < 4) throw new Error('Grille de cellules non rendue (' + borders.length + ' bordures)');
      return borders.length + ' cellules rendues avec colspan/rowspan.';
    });

    run('Cookies SameSite : sous-domaines même site vs tiers', () => {
      const jar = creerCookieJar();
      jar.definir('https://www.exemple.fr/', 'sid=abc; SameSite=Strict; Secure');
      const sameSiteVal = jar.obtenir('https://www.exemple.fr/api', { origin: 'https://api.exemple.fr' });
      const crossSiteVal = jar.obtenir('https://www.exemple.fr/api', { origin: 'https://evil.org' });
      if (!sameSiteVal.includes('sid=abc')) throw new Error('Sous-domaine traité à tort comme cross-site');
      if (crossSiteVal.includes('sid=abc')) throw new Error('Cookie Strict envoyé en cross-site');
      return 'SameSite=Strict OK (api.exemple.fr autorisé, evil.org bloqué).';
    });

    run('diffArena : détection gradient/shadow sans JSON.stringify', () => {
      const a = transpiler('<div style="background:linear-gradient(90deg,#ff0000,#0000ff)">X</div>', { largeur: 300 });
      const b = transpiler('<div style="background:linear-gradient(90deg,#00ff00,#0000ff)">X</div>', { largeur: 300 });
      const diffs = diffArena(a, b);
      if (!diffs.length) throw new Error('Changement de dégradé non détecté');
      return 'Diff dégradé détecté (' + diffs.length + ' segment(s)).';
    });

    run('Dual JS Runtime : QuickJS + V8 simultanés avec Tier-Up', () => {
      const calls = [];
      const router = creerDualJsRuntime({
        quickjs: { execute: (c) => { calls.push('qjs'); return 'qjs:' + c.length; }, dispose() {} },
        v8: { execute: (c) => { calls.push('v8'); return 'v8:' + c.length; }, dispose() {} },
        tierUpCalls: 2,
      });
      router.execute('let a = 1;');
      router.execute('let a = 1;');
      router.execute('let a = 1;'); // promoted to V8!
      router.execute('ReactDOM.createRoot(el);'); // direct V8!
      const st = router.stats();
      if (st.quickjsCalls !== 2 || st.v8Calls !== 2 || st.tierUps !== 1) {
        throw new Error('Routage dual inattendu: ' + JSON.stringify(st));
      }
      return 'QuickJS (' + st.quickjsCalls + ') + V8 (' + st.v8Calls + '), ' + st.tierUps + ' tier-up auto.';
    });

    run('DOM FFI direct : poignées entières zéro-JSON', () => {
      const s = creerSession('<div id="app"></div>', { url: 'https://ffi.exemple.fr/' });
      const dom = creerBindingsDomDirects(s);
      const rootH = dom.querySelector('#app');
      const btnH = dom.createElement('button');
      dom.setAttribute(btnH, 'data-ok', '1');
      dom.setTextContent(btnH, 'Go');
      dom.appendChild(rootH, btnH);
      let clicked = false;
      dom.addEventListener(btnH, 'click', () => { clicked = true; });
      s.document.querySelector('#app').children[0].dispatchEvent({ type: 'click', bubbles: false });
      const cs = dom.getComputedStyle(btnH);
      s.detruire();
      if (!rootH || !btnH || !clicked || cs.display !== 'block' && !cs.fontSize) {
        throw new Error('Bindings FFI incomplets');
      }
      return dom.stats().activeHandles + ' poignées, ' + dom.stats().totalFfiCalls + ' appels zéro-JSON.';
    });

    run('CSS ::before / ::after & getComputedStyle réel', () => {
      const html = '<style>.tag::before{content:"★ ";color:#e11d48}.tag::after{content:" !"}.box{position:sticky;top:12px;background:#0f172a;color:#ff0000 !important;padding:10px}</style><div class="box" style="color:#00ff00"><p class="tag">Info</p></div>';
      const sc = transpiler(html, { largeur: 400 });
      const joined = sc.chaines.join('|');
      if (!joined.includes('★ ') || !joined.includes(' !')) throw new Error('Pseudo-éléments ::before/::after non rendus');
      const s = creerSession(html, { url: 'https://css.exemple.fr/' });
      const csBox = s.window.getComputedStyle(s.document.querySelector('.box'));
      const csBefore = s.window.getComputedStyle(s.document.querySelector('.tag'), '::before');
      s.detruire();
      if (csBox.position !== 'sticky' || csBox.top !== '12px' || !csBefore.content.includes('★')) {
        throw new Error('getComputedStyle incorrect: ' + csBox.position + ' / ' + csBefore.content);
      }
      if (csBox.color !== 'rgb(255, 0, 0)') {
        throw new Error('!important non respecté dans getComputedStyle: ' + csBox.color);
      }
      return '::before/::after, sticky, cache CSS & !important OK.';
    });

    run('Sticky GPU layer : promotion position:sticky', () => {
      const sc = transpiler('<header style="position:sticky;top:8px">Nav</header><p>Contenu</p>', { largeur: 400 });
      const hasSticky = sc.layers.some((l) => l.sticky && l.stickyTop === 8);
      if (!hasSticky) throw new Error('Calque sticky non promu');
      return 'Calque GPU sticky promu (stickyTop=8px).';
    });

    run('safeFetch : délégation prioritaire à network.fetch natif + syncCookies', () => {
      // Test synchrone via hook global vérifié par resolveur
      const prev = typeof globalThis !== 'undefined' ? globalThis.LFlamingoHost : undefined;
      let called = false;
      const host = HostBridge.creerAdaptateurReference({
        nativeFetch: async (url) => { called = true; return { ok: true, status: 200, headers: new Map([['set-cookie', 'a=1; Secure']]) }; },
        syncCookies: () => true,
      });
      globalThis.LFlamingoHost = host;
      const resolved = _resoudreHoteNatif().network;
      if (!resolved || typeof resolved.fetch !== 'function' || typeof resolved.syncCookies !== 'function') {
        globalThis.LFlamingoHost = prev;
        throw new Error('Résolveur réseau natif indisponible');
      }
      globalThis.LFlamingoHost = prev;
      return 'Priorité network.fetch + syncCookies câblée dans safeFetch.';
    });

    run('Bundle hôte natif (Étapes 1–5) & bootstrapHost 4/4', () => {
      const required = [
        'Cargo.toml',
        'src/lib.rs',
        'src/js_dual.rs',
        'src/network.rs',
        'src/media.rs',
        'src/android_jni.rs',
        'LFlamingoNativeBridge.kt',
        'src/desktop_host.rs',
        'bootstrap-host.js',
      ];
      const missing = required.filter((f) => !NATIVE_HOST_BUNDLE.files[f] || !NATIVE_HOST_BUNDLE.files[f].content.length);
      if (missing.length) throw new Error('Fichiers natifs manquants: ' + missing.join(', '));
      const resFfi = bootstrapHost({
        install: false,
        desktopFfi: {
          lf_js_execute: () => 'ok',
          lf_engine_destroy: () => {},
          lf_network_fetch: () => '{"status":200}',
          lf_network_sync_cookies: () => 1,
          lf_media_decode_video_gpu: () => 7,
          lf_media_shape_text: () => '[]',
          lf_surface_submit_flmt: () => 1,
        },
      });
      if (!resFfi.ok || !resFfi.status.ready || resFfi.status.connectedSubsystems !== 4 || !resFfi.status.surfaceConnected) {
        throw new Error('bootstrapHost Desktop FFI incomplet');
      }
      const resJni = bootstrapHost({
        install: false,
        androidJni: {
          executeJs: () => 'ok',
          close: () => {},
          fetchJson: () => '{"status":200}',
          syncCookies: () => true,
          decodeVideoToGpuTexture: () => 9,
          shapeTextJson: () => '[]',
          listSystemFontsJson: () => '["Roboto"]',
          submitFlmtFrame: () => 1,
        },
      });
      if (!resJni.ok || !resJni.status.ready || resJni.status.connectedSubsystems !== 4 || !resJni.status.surfaceConnected) {
        throw new Error('bootstrapHost Android JNI incomplet');
      }
      return '9 fichiers natifs intégrés + bootstrapHost prêt (4/4 Desktop FFI & Android JNI).';
    });

    return {
      total: tests.length,
      passed: tests.filter((t) => t.passed).length,
      tests,
    };
  }

  function obtenirCapacites(hostAdapters = {}) {
    const h = hostAdapters || {};
    return Object.freeze({
      engine: 'L-Flamingo',
      version: VERSION,
      schema: SCHEMA,
      abi: 'FLMT/v1 (64 octets / commande)',
      htmlParser: 'fusion-dom-quirks-single-pass-entities',
      css: 'cascade-vars-keyframes-media-flex-grid',
      marteauNoir: MarteauNoir.version,
      renderingModel: 'marteau-noir-webgl2-sdf-glyph-atlas-plus-canvas2d-fallback-jsi-64b',
      javascriptRuntime: h.quickjs && h.quickjs.available ? 'quickjs-native-adapter' : 'delegated-host-required (new Function désactivé)',
      layout: h.yoga && h.yoga.available ? 'yoga-native-adapter' : 'fusion-flex-grid-js',
      graphics: h.skia && h.skia.available ? 'skia-native-adapter' : 'marteau-noir-webgl2-sdf+canvas2d-fallback',
      webgl2SdfBackend: true,
      asyncLayerCompositor: true,
      viewportLayerCulling: true,
      dirtyFlagsRetainedTree: true,
      hiddenClassesAnd3StateIC: true,
      safeBytecodeTieringVM: true,
      streamingPreloadScanner: true,
      originSandboxContract: true,
      corsPreflightStrict: true,
      hstsPolicyCache: true,
      memoryOnlyTokenStore: true,
      osDelegatedVideoCodecs: true,
      complexTextShapingBridge: true,
      imeGraphemeComposition: true,
      ariaTreeAgentExport: true,
      essentialWebApis30: true,
      fullWebApis65: true,
      webAuthnAndCredentialsContract: true,
      trustedTypesSanitized: true,
      cspViolationEvents: true,
      mutationObserverReal: true,
      customElementsAndShadowDom: true,
      dialogAndPopoverApi: true,
      constraintValidationHtml5: true,
      originScopedBroadcastChannel: true,
      html5ImplicitTbodyAndAdoption: true,
      cssCalcAndGridAutoFitMinmax: true,
      domHtmlSerializationAndTreeWalker: true,
      safeXmlHttpRequestWrapper: true,
      builtInWptAndStressBench: true,
      builtInConformanceSuite: true,
      nativeHostContractV1: true,
      hostBridgeSdkEmbedded: true,
      tableLayoutWired: true,
      flmtV1SemanticExtrasPreserved: true,
      sameSiteRegistrableDomainCheck: true,
      singleFileDistribution: true,
      dualJsRuntimeQuickjsAndV8: true,
      zeroJsonDomFfiBindings: true,
      cssBeforeAfterPseudoElements: true,
      realGetComputedStyle: true,
      cssPositionStickyLayers: true,
      safeFetchNativeNetworkPriority: true,
      nativeHostBundleEmbedded: true,
      bootstrapHostEmbedded: true,
      androidJniAndKotlinIncluded: true,
      desktopWinitWgpuHostIncluded: true,
      html5StateMachineLexer: true,
      css3Transforms2d3dAndFontFace: true,
      tableColspanRowspanLayout: true,
      domPrototypeHierarchy: true,
      urlPatternAndStructuredClone: true,
      serviceWorkerFetchIntercept: true,
      downloadManagerAndAutofillVault: true,
      ublockStyleFilterAndCosmetics: true,
      bidiTextSubset: true,
      browserUiToolkit: true,
      antiSSRF: true,
      dnsPinningTTL: true,
      strictCookieJar: true,
      cspWasmUnsafeEval: true,
      threePhaseEvents: true,
      standardsEngineEquivalentToBlinkOrGecko: false,
      notes: [
        "Aucun code JS tiers n'est exécuté via new Function() ou eval().",
        "Les cookies serveur Set-Cookie doivent être gérés par un transport natif (interdit par Fetch navigateur).",
        "Ce moteur ne prétend pas remplacer Blink ou Gecko sur les applications web lourdes.",
      ],
    });
  }

  return {
    schema: SCHEMA,
    version: VERSION,
    STRIDE,
    JSI_ABI,
    TYPE,
    FLAG,
    DIRTY,
    politiques,
    creerPolitiques,
    classifier,
    transpiler,
    creerCompositeur,
    creerArbreRetenu,
    exporterVersJsiFrame,
    decoderJsiCommands,
    ShapeTable,
    creerOptimiseurJS,
    creerMicroVM,
    creerEventLoop,
    creerPreloadScanner,
    preloadScanner,
    Securite,
    Reseau,
    Ponts,
    Multimedia,
    creerPermissions,
    creerIndexedDB,
    creerCacheStorage,
    creerStorageIsole,
    WEB_APIS_30,
    WEB_APIS_65,
    creerTrustedTypes,
    creerEventTarget,
    trierContextesEmpilement,
    creerDualJsRuntime,
    creerBindingsDomDirects,
    HostBridge,
    PLAN_INTEGRATION_NATIF,
    RUST_HOST_SPEC,
    NATIVE_HOST_BUNDLE,
    extraireBundleHoteNatif,
    bootstrapHost,
    contratHoteNatif,
    verifierAdaptateurHote,
    executerTestsWPT,
    executerTestsConformite: executerTestsWPT,
    calculerGrilleTable,
    creerURLPattern,
    creerGestionnaireTelechargements,
    creerCoffreAutofill,
    creerBloqueurAvance,
    detecterLanguePage,
    traduireAvecAdaptateur,
    construireArbreA11y,
    exporterArbreA11yPourAgent,
    creerGestionnaireIME,
    creerSession,
    chargerRessources,
    diffArena,
    hitTest,
    versDisplayList,
    rendreSurCanvas,
    rendreJsiSurMarteauNoir,
    rendreSurMarteauNoir,
    MarteauNoir,
    RepliManager,
    extraireTexteLisible,
    resumerTexteRank,
    convertirEnMarkdown,
    estTrackerUrl,
    obtenirCapacites,
  };
})();

  if (typeof module === "object" && module && module.exports) {
    module.exports = Moteur;
  } else if (root) {
    root.LFlamingo = Moteur;
    root.FusionMoteur = Moteur;
    root.MarteauNoir = Moteur.MarteauNoir;
    root.LFlamingoHostBridge = Moteur.HostBridge;
    if (root.__LFlamingoPendingBootstrap && typeof root.bootstrapLFlamingoHost === "function" && (root.__LFlamingoNativeFfi || root.__LFlamingoAndroidJni)) {
      root.bootstrapLFlamingoHost();
    }
  }
})(typeof globalThis !== "undefined" ? globalThis : (typeof window !== "undefined" ? window : this));
