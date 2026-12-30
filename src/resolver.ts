export type Categorie = 'Tous' | 'Web' | 'Vidéos' | 'Code';

export interface CibleResolue {
  id: number;
  url: string;
  domaine: string;
  titre: string;
  apercu: string;
  score: number;
  categorie: Exclude<Categorie, 'Tous'>;
}

export interface Resolution {
  requete: string;
  cibles: CibleResolue[];
  repliUrl: string | null;
  typeResolution: 'directe' | 'regles' | 'repli_webview';
}

const MOTEUR_WEB_DEFAUT = 'https://search.brave.com/search?q={q}';
const SEUIL = 70;

const REGLES: Array<{
  cles: string[];
  score: number;
  modele: string;
  nom: string;
  apercu: string;
}> = [
  { cles: ['amazon'], score: 92, modele: 'https://www.amazon.fr/s?k={q}', nom: 'Amazon', apercu: 'Catalogue produits et recherche marchande directe.' },
  { cles: ['wiki', 'wikipedia'], score: 92, modele: 'https://fr.wikipedia.org/w/index.php?search={q}', nom: 'Wikipédia', apercu: 'Articles encyclopédiques en français extraits en mémoire vive.' },
  { cles: ['youtube', 'yt'], score: 92, modele: 'https://www.youtube.com/results?search_query={q}', nom: 'YouTube', apercu: 'Recherche directe de vidéos sans traqueurs.' },
  { cles: ['github'], score: 92, modele: 'https://github.com/search?q={q}', nom: 'GitHub', apercu: 'Dépôts open source, code et documentation technique.' },
  { cles: ['gitlab'], score: 90, modele: 'https://gitlab.com/search?search={q}', nom: 'GitLab', apercu: 'Projets et dépôts Git hébergés sur GitLab.' },
  { cles: ['crate', 'crates'], score: 88, modele: 'https://crates.io/search?q={q}', nom: 'crates.io', apercu: 'Bibliothèques et paquets de l’écosystème Rust.' },
  { cles: ['docs', 'docsrs'], score: 88, modele: 'https://docs.rs/releases/search?query={q}', nom: 'docs.rs', apercu: 'Documentation technique des crates Rust.' },
  { cles: ['mdn'], score: 90, modele: 'https://developer.mozilla.org/fr/search?q={q}', nom: 'MDN Web Docs', apercu: 'Référence HTML, CSS et JavaScript en français.' },
  { cles: ['stackoverflow'], score: 90, modele: 'https://stackoverflow.com/search?q={q}', nom: 'Stack Overflow', apercu: 'Questions et réponses de programmation.' },
  { cles: ['pypi'], score: 88, modele: 'https://pypi.org/search/?q={q}', nom: 'PyPI', apercu: 'Paquets et modules Python.' },
  { cles: ['npm'], score: 88, modele: 'https://www.npmjs.com/search?q={q}', nom: 'npm', apercu: 'Paquets JavaScript et TypeScript.' },
  { cles: ['reddit'], score: 88, modele: 'https://www.reddit.com/search/?q={q}', nom: 'Reddit', apercu: 'Discussions communautaires et retours d’expérience.' },
  { cles: ['ebay'], score: 90, modele: 'https://www.ebay.fr/sch/i.html?_nkw={q}', nom: 'eBay', apercu: 'Annonces et objets d’occasion.' },
  { cles: ['maps', 'carte', 'itineraire'], score: 78, modele: 'https://www.openstreetmap.org/search?query={q}', nom: 'OpenStreetMap', apercu: 'Cartographie libre et recherche d’itinéraires.' },
  { cles: ['definition', 'dico'], score: 80, modele: 'https://fr.wiktionary.org/w/index.php?search={q}', nom: 'Wiktionnaire', apercu: 'Définitions et étymologies en français.' },
];

const MOTS_QUESTION = new Set([
  'comment', 'pourquoi', 'quel', 'quelle', 'quels', 'quelles', 'combien', 'quand',
  'meilleur', 'meilleure', 'comparatif', 'avis', 'qui', 'ou', 'est-ce', 'peut-on',
  'difference', 'tutoriel', 'explique', 'guide', 'how', 'why', 'what', 'which',
  'when', 'where', 'who', 'best', 'vs', 'versus',
]);

const VIDEOS = ['youtube.com', 'youtu.be', 'vimeo.com', 'dailymotion.com', 'twitch.tv', 'tiktok.com'];
const CODE = [
  'github.com', 'gitlab.com', 'stackoverflow.com', 'stackexchange.com',
  'npmjs.com', 'crates.io', 'docs.rs', 'pypi.org', 'developer.mozilla.org',
];

export function sansAccents(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae')
    .replace(/ß/g, 'ss');
}

export function extraireDomaine(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

export function classifierUrl(url: string): Exclude<Categorie, 'Tous'> {
  const h = extraireDomaine(url);
  const dans = (liste: string[]) => liste.some((d) => h === d || h.endsWith(`.${d}`));
  return dans(VIDEOS) ? 'Vidéos' : dans(CODE) ? 'Code' : 'Web';
}

function racine(modele: string): string {
  const debut = 'https://'.length;
  const i = modele.indexOf('/', debut);
  return i >= 0 ? modele.slice(0, i + 1) : modele;
}

const TLD_LONGS = new Set([
  'com', 'org', 'net', 'edu', 'gov', 'int', 'info', 'biz', 'app', 'dev', 'xyz', 'online',
  'site', 'shop', 'store', 'tech', 'blog', 'cloud', 'africa', 'paris',
]);

function estIpv4(hote: string): boolean {
  const parts = hote.split('.');
  return parts.length === 4 && parts.every((p) => /^\d{1,3}$/.test(p) && Number(p) <= 255);
}

function hoteValide(hote: string, avecSchema: boolean): boolean {
  const h = hote.toLowerCase();
  if (h === 'localhost' || estIpv4(h)) return true;
  const parts = h.split('.');
  if (
    parts.length < 2 ||
    parts.some((p) => !p || p.startsWith('-') || p.endsWith('-') || !/^[a-z0-9-]+$/.test(p))
  ) {
    return false;
  }
  const tld = parts[parts.length - 1];
  if (avecSchema) return /^[a-z]+$/.test(tld) && tld.length >= 2;
  return /^[a-z]{2}$/.test(tld) || TLD_LONGS.has(tld);
}

function urlDirecte(s: string): string | null {
  const t = s.trim();
  if (!t || /[\s\\]/.test(t)) return null;
  const bas = t.toLowerCase();
  let schema = '';
  let reste = t;
  if (bas.startsWith('https://')) {
    schema = 'https://';
    reste = t.slice(8);
  } else if (bas.startsWith('http://')) {
    schema = 'http://';
    reste = t.slice(7);
  }
  const fin = reste.search(/[/?#]/);
  const autorite = fin >= 0 ? reste.slice(0, fin) : reste;
  if (!autorite || autorite.includes('@')) return null;
  const colon = autorite.lastIndexOf(':');
  const hote = colon >= 0 ? autorite.slice(0, colon) : autorite;
  const port = colon >= 0 ? autorite.slice(colon + 1) : null;
  if (port !== null && (!/^\d+$/.test(port) || Number(port) > 65535)) return null;
  if (!hoteValide(hote, Boolean(schema))) return null;
  const finalSchema =
    schema || (hote.toLowerCase() === 'localhost' || estIpv4(hote) ? 'http://' : 'https://');
  return `${finalSchema}${reste}`;
}

export function resoudreRequete(saisie: string): Resolution {
  const propre = saisie.trim().slice(0, 512);
  if (!propre) {
    return { requete: '', cibles: [], repliUrl: null, typeResolution: 'repli_webview' };
  }

  const directe = urlDirecte(propre);
  if (directe) {
    const domaine = extraireDomaine(directe);
    return {
      requete: propre,
      typeResolution: 'directe',
      repliUrl: null,
      cibles: [
        {
          id: 0,
          url: directe,
          domaine: domaine || directe,
          titre: domaine || directe,
          apercu: 'Adresse web reconnue directement : Nova extrait son texte en mémoire vive sans passer par un tiers.',
          score: 100,
          categorie: classifierUrl(directe),
        },
      ],
    };
  }

  const mots = propre.split(/\s+/);
  const bas = mots.map(sansAccents);
  const estQuestion = propre.endsWith('?') || bas.some((m) => MOTS_QUESTION.has(m));

  const trouvees: Array<{
    url: string;
    score: number;
    nom: string;
    reste: string;
    apercu: string;
  }> = [];

  for (const r of REGLES) {
    const pos = bas.findIndex((m) => r.cles.includes(m));
    if (pos < 0) continue;
    const reste = mots.filter((_, i) => i !== pos).join(' ');
    let score = r.score;
    if (pos !== 0) score -= pos === mots.length - 1 ? 8 : 35;
    if (estQuestion) score -= 30;
    score -= 5 * Math.max(0, mots.length - 1 - 4);
    const url = reste ? r.modele.replace('{q}', encodeURIComponent(reste)) : racine(r.modele);
    trouvees.push({
      url,
      score: Math.max(0, Math.min(100, score)),
      nom: r.nom,
      reste,
      apercu: r.apercu,
    });
  }

  trouvees.sort((a, b) => b.score - a.score);
  const limite = trouvees.slice(0, 5);
  const repli = !limite.length || limite[0].score < SEUIL;

  return {
    requete: propre,
    typeResolution: repli ? 'repli_webview' : 'regles',
    repliUrl: repli ? MOTEUR_WEB_DEFAUT.replace('{q}', encodeURIComponent(propre)) : null,
    cibles: limite.map((c, id) => ({
      id,
      url: c.url,
      domaine: extraireDomaine(c.url),
      titre: c.reste ? `${c.nom} — ${c.reste}` : c.nom,
      apercu: c.apercu,
      score: c.score,
      categorie: classifierUrl(c.url),
    })),
  };
}
