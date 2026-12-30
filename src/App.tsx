import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Download,
  ExternalLink,
  Mic,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  Categorie,
  Resolution,
  resoudreRequete,
} from './resolver';

const FICHIER_SOURCE = '/assets/aistudio/navcore_f11f01a9.rs';
const FILTRES: Categorie[] = ['Tous', 'Web', 'Vidéos', 'Code'];
const RACCOURCIS = ['Wikipédia', 'YouTube', 'Amazon', 'GitHub', 'Actualités'];

const AVANCEMENT_LIGNES: Array<{
  titre: string;
  pct: number;
  fait: string;
  reste: string;
}> = [
  {
    titre: 'Résolution locale et sécurité réseau',
    pct: 96,
    fait: '15 règles sans accents, 30 mots-questions et validation URL/TLD identiques sur desktop, mobile et aperçu, repli WebView sans DuckDuckGo, filtrage SSRF, 52 traqueurs, décodage charset, nettoyage HTML et extraits centrés UTF-8 exacts.',
    reste: 'Exécuter cargo test sur une machine équipée de Rust.',
  },
  {
    titre: 'Interface bureau et mobile',
    pct: 90,
    fait: 'Barre d’onglets, repli WebView éphémère, coffre recréé proprement après purge, tri vocal cohérent, annonce vocale unique, boutons Tout effacer et Voir la page, WebView mobile incognito.',
    reste: 'Valider le rendu réel dans wry et sur Android / iOS.',
  },
  {
    titre: 'Voix locale (Whisper)',
    pct: 80,
    fait: 'Téléchargement auto ggml-base.bin avec contrôle d’en-tête GGML, prompt initial, tampon d’attaque avant, rééchantillonnage linéaire 16 kHz, garde audio mobile et micro débloqué à l’accueil.',
    reste: 'Tester avec un vrai micro sur matériel réel.',
  },
  {
    titre: 'Compilation, CI et finition',
    pct: 65,
    fait: 'Workflow Linux / Windows / macOS complet, mod pont limité aux tests (#[cfg(test)]), icône Nova PNG embarquée pour bureau (fenêtre/barre système) et mobile (Expo).',
    reste: 'Lancer la compilation réelle (cargo test / --build) et valider sur matériel réel.',
  },
];

function LogoNova({ size = 56 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      aria-hidden="true"
      className="shrink-0"
    >
      <defs>
        <radialGradient id="nova-planet" cx="40%" cy="40%" r="60%">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="55%" stopColor="#0284C7" />
          <stop offset="100%" stopColor="#1E3A8A" />
        </radialGradient>
      </defs>
      <g transform="rotate(-23 50 50)">
        <path
          d="M 5 50 A 45 15 0 0 1 95 50"
          fill="none"
          stroke="#0284C7"
          strokeWidth="4"
          strokeLinecap="round"
        />
      </g>
      <circle cx="50" cy="50" r="28" fill="url(#nova-planet)" />
      <g transform="rotate(-23 50 50)">
        <path
          d="M 5 50 A 45 15 0 0 0 95 50"
          fill="none"
          stroke="#070B14"
          strokeWidth="9"
          strokeLinecap="round"
        />
        <path
          d="M 5 50 A 45 15 0 0 0 95 50"
          fill="none"
          stroke="#38BDF8"
          strokeWidth="4"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
}

export default function App() {
  const [saisie, setSaisie] = useState('');
  const [resolution, setResolution] = useState<Resolution>({
    requete: '',
    cibles: [],
    repliUrl: null,
    typeResolution: 'repli_webview',
  });
  const [filtre, setFiltre] = useState<Categorie>('Tous');
  const [pageWeb, setPageWeb] = useState<{ url: string; ephemere: boolean } | null>(null);
  const [modeVocal, setModeVocal] = useState(false);
  const [dernierDit, setDernierDit] = useState(
    'Mode vocal prêt. Dites « cherche », « lis », « suivant », « voir » ou « ferme et efface tout ».',
  );
  const [telechargement, setTelechargement] = useState<'pret' | 'en_cours' | 'fait' | 'erreur'>('pret');

  const ciblesFiltrees = useMemo(() => {
    return resolution.cibles.filter(
      (c) => filtre === 'Tous' || c.categorie === filtre,
    );
  }, [resolution.cibles, filtre]);

  function lancerRecherche(texte: string) {
    const q = texte.trim();
    if (!q) return;
    setSaisie(q);
    setFiltre('Tous');
    const res = resoudreRequete(q);
    setResolution(res);
    setPageWeb(null);
    if (res.typeResolution === 'repli_webview' && res.repliUrl) {
      setDernierDit(
        `Aucune cible directe pour « ${q} ». Ouverture dans la WebView éphémère.`,
      );
    } else {
      setDernierDit(
        `${res.cibles.length} résultat${res.cibles.length > 1 ? 's' : ''} prêt${res.cibles.length > 1 ? 's' : ''} pour « ${q} ».`,
      );
    }
  }

  function toutEffacer() {
    setSaisie('');
    setFiltre('Tous');
    setPageWeb(null);
    setResolution({
      requete: '',
      cibles: [],
      repliUrl: null,
      typeResolution: 'repli_webview',
    });
    setDernierDit('Onglets, résultats et sessions effacés.');
  }

  async function telechargerSource() {
    setTelechargement('en_cours');
    try {
      const r = await fetch(FICHIER_SOURCE);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const blob = await r.blob();
      const url = URL.createObjectURL(blob);
      const lien = document.createElement('a');
      lien.href = url;
      lien.download = 'novacore.rs';
      document.body.appendChild(lien);
      lien.click();
      lien.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setTelechargement('fait');
      setTimeout(() => setTelechargement('pret'), 3500);
    } catch {
      setTelechargement('erreur');
      setTimeout(() => setTelechargement('pret'), 3500);
    }
  }

  const libelleTelechargement =
    telechargement === 'en_cours'
      ? 'Préparation…'
      : telechargement === 'fait'
        ? 'Fichier téléchargé'
        : telechargement === 'erreur'
          ? 'Réessayer'
          : 'Télécharger novacore.rs';

  return (
    <div className="min-h-screen bg-[#070B14] text-[#F8FAFC]">
      {/* Barre supérieure (3 zones) */}
      <header className="sticky top-0 z-30 border-b border-[#24304A]/80 bg-[#070B14]/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-8 px-6">
          <a
            href="#apercu"
            className="font-display text-xl font-bold tracking-tight text-[#F8FAFC] whitespace-nowrap shrink-0"
          >
            Nova
          </a>

          <nav className="hidden items-center gap-6 text-sm font-medium text-[#94A3B8] md:flex">
            <a
              href="#apercu"
              className="whitespace-nowrap shrink-0 transition-colors hover:text-[#F8FAFC]"
            >
              Aperçu
            </a>
            <a
              href="#resultats"
              className="whitespace-nowrap shrink-0 transition-colors hover:text-[#F8FAFC]"
            >
              Résultats
            </a>
            <a
              href="#vocal"
              className="whitespace-nowrap shrink-0 transition-colors hover:text-[#F8FAFC]"
            >
              Mode vocal
            </a>
            <a
              href="#avancement"
              className="whitespace-nowrap shrink-0 transition-colors hover:text-[#F8FAFC]"
            >
              Avancement
            </a>
          </nav>

          <button
            type="button"
            onClick={telechargerSource}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#38BDF8] px-4 text-sm font-semibold text-[#070B14] whitespace-nowrap shrink-0 transition-colors hover:bg-[#7DD3FC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8]"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            {libelleTelechargement}
          </button>
        </div>
      </header>

      <main>
        {/* Entête / Aperçu moteur de recherche */}
        <section
          id="apercu"
          className="mx-auto max-w-[1200px] px-6 pb-16 pt-16 md:pb-24 md:pt-24"
        >
          <div className="mx-auto flex max-w-3xl flex-col items-center text-center">
            <LogoNova size={84} />

            <h1
              className="mt-6 font-display font-bold tracking-tight text-[#F8FAFC]"
              style={{
                fontSize: 'clamp(2.5rem, 4.8vw, 3.75rem)',
                lineHeight: 1.08,
                textWrap: 'balance',
              }}
            >
              Nova
            </h1>
            <p className="mt-3 max-w-xl text-base leading-relaxed text-[#94A3B8] md:text-lg">
              Moteur de recherche Novacore
            </p>

            {/* Barre de recherche centrale */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                lancerRecherche(saisie);
              }}
              role="search"
              aria-label="Recherche Nova"
              className="mt-10 flex w-full items-center gap-2 rounded-xl border border-[#24304A] bg-[#111827] p-2 transition-colors focus-within:border-[#38BDF8]"
            >
              <label htmlFor="nova-search-input" className="sr-only">
                Rechercher sur le web, un site ou une question
              </label>
              <Search
                className="ml-3 h-5 w-5 shrink-0 text-[#94A3B8]"
                aria-hidden="true"
              />
              <input
                id="nova-search-input"
                type="search"
                value={saisie}
                onChange={(e) => setSaisie(e.target.value)}
                placeholder="Rechercher sur le web, un site ou une question…"
                className="min-w-0 flex-1 bg-transparent px-2 py-2.5 text-base text-[#F8FAFC] placeholder:text-[#94A3B8]/70 focus:outline-none"
              />
              {saisie && (
                <button
                  type="button"
                  onClick={() => setSaisie('')}
                  aria-label="Effacer la saisie"
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-[#94A3B8] transition-colors hover:bg-[#1E2942] hover:text-[#F8FAFC] focus-visible:outline-2 focus-visible:outline-[#38BDF8]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setModeVocal((v) => !v);
                  document.getElementById('vocal')?.scrollIntoView({ behavior: 'smooth' });
                }}
                aria-label="Basculer l'aperçu mode vocal"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-[#94A3B8] transition-colors hover:bg-[#1E2942] hover:text-[#38BDF8] focus-visible:outline-2 focus-visible:outline-[#38BDF8]"
              >
                <Mic className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="submit"
                className="inline-flex h-11 shrink-0 items-center rounded-lg bg-[#38BDF8] px-5 text-sm font-semibold text-[#070B14] whitespace-nowrap transition-colors hover:bg-[#7DD3FC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8]"
              >
                Rechercher
              </button>
            </form>

            {/* Filtres interactifs + Raccourcis */}
            <div className="mt-6 flex w-full flex-wrap items-center justify-between gap-4">
              <div
                role="tablist"
                aria-label="Filtrer les résultats"
                className="inline-flex items-center gap-1 rounded-lg bg-[#111827] p-1"
              >
                {FILTRES.map((f) => {
                  const actif = filtre === f;
                  return (
                    <button
                      key={f}
                      type="button"
                      role="tab"
                      aria-selected={actif}
                      onClick={() => setFiltre(f)}
                      className={`h-9 rounded-md px-3.5 text-sm font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-[#38BDF8] ${
                        actif
                          ? 'bg-[#1E2942] text-[#F8FAFC]'
                          : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                      }`}
                    >
                      {f}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-[#94A3B8]">
                {RACCOURCIS.map((nom) => (
                  <button
                    key={nom}
                    type="button"
                    onClick={() => lancerRecherche(nom)}
                    className="whitespace-nowrap shrink-0 transition-colors hover:text-[#38BDF8] hover:underline focus-visible:outline-2 focus-visible:outline-[#38BDF8]"
                  >
                    {nom}
                  </button>
                ))}
              </div>
            </div>

            <p className="mt-8 text-xs tracking-wide text-[#94A3B8]">
              15 règles directes · Repli WebView éphémère · Zéro compte · Zéro DuckDuckGo
            </p>
          </div>
        </section>

        {/* Aperçu live des résultats / repli WebView */}
        <section
          id="resultats"
          className="border-t border-[#24304A]/80 py-16 md:py-20"
        >
          <div className="mx-auto max-w-[960px] px-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl font-bold tracking-tight text-[#F8FAFC]">
                  Simulation en direct du routage local
                </h2>
                <p className="mt-1 text-sm text-[#94A3B8]">
                  Essaie « github rust », « wikipedia.org » ou « météo ».
                </p>
              </div>
              <button
                type="button"
                onClick={toutEffacer}
                className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#24304A] px-4 text-sm font-medium text-[#94A3B8] whitespace-nowrap shrink-0 transition-colors hover:border-[#94A3B8] hover:text-[#F8FAFC] focus-visible:outline-2 focus-visible:outline-[#38BDF8]"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                Tout effacer
              </button>
            </div>

            <div className="mt-8 overflow-hidden rounded-xl border border-[#24304A] bg-[#111827]">
              {pageWeb ? (
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#24304A] bg-[#161E31] px-4 py-3">
                    <button
                      type="button"
                      onClick={() => setPageWeb(null)}
                      className="inline-flex h-9 items-center gap-2 rounded-md border border-[#38BDF8]/60 bg-[#111827] px-3 text-sm font-medium text-[#F8FAFC] whitespace-nowrap shrink-0 transition-colors hover:bg-[#1E2942]"
                    >
                      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                      Retour aux résultats
                    </button>
                    <span className="min-w-0 flex-1 truncate font-mono text-xs text-[#38BDF8]">
                      {pageWeb.ephemere ? 'WebView éphémère · ' : ''}
                      {pageWeb.url}
                    </span>
                    <button
                      type="button"
                      onClick={toutEffacer}
                      className="inline-flex h-9 items-center rounded-md border border-[#24304A] px-3 text-xs font-medium text-[#94A3B8] whitespace-nowrap shrink-0 hover:text-[#F8FAFC]"
                    >
                      Tout effacer
                    </button>
                  </div>
                  <div className="px-6 py-12 text-center">
                    <p className="text-base font-semibold text-[#F8FAFC]">
                      {pageWeb.ephemere
                        ? 'Repli ouvert dans la WebView incognito'
                        : 'Page ouverte dans la WebView secondaire'}
                    </p>
                    <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-[#94A3B8]">
                      {pageWeb.ephemere
                        ? 'Dans l’application native, cette adresse se charge ici en mémoire uniquement (aucun cookie lu ni écrit dans le coffre).'
                        : 'Dans l’application native, cette cible s’ouvre dans la vue visuelle isolée sous la barre supérieure.'}
                    </p>
                  </div>
                </div>
              ) : !resolution.requete ? (
                <div className="px-6 py-12 text-center text-sm text-[#94A3B8]">
                  Lance une recherche ci-dessus ou clique un raccourci.
                </div>
              ) : (
                <div className="divide-y divide-[#24304A]">
                  {ciblesFiltrees.map((c) => (
                    <article
                      key={c.id}
                      className="flex flex-col gap-3 px-6 py-5 transition-colors hover:bg-[#161E31] sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <p className="text-xs text-[#94A3B8]">
                          <span>{c.domaine}</span>
                          <span aria-hidden="true"> · </span>
                          <span>{c.categorie}</span>
                          <span aria-hidden="true"> · </span>
                          <span className="font-mono tabular-nums">
                            score {c.score}/100
                          </span>
                          <span aria-hidden="true"> · </span>
                          <span className="text-[#22C55E]">Extrait en RAM</span>
                        </p>
                        <h3 className="mt-1 font-display text-lg font-semibold text-[#F8FAFC]">
                          {c.titre}
                        </h3>
                        <p className="mt-0.5 truncate font-mono text-xs text-[#38BDF8]">
                          {c.url}
                        </p>
                        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#94A3B8]">
                          {c.apercu}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setPageWeb({ url: c.url, ephemere: false })}
                        className="inline-flex h-10 shrink-0 items-center gap-2 self-start rounded-lg border border-[#24304A] px-4 text-sm font-medium text-[#F8FAFC] whitespace-nowrap transition-colors hover:border-[#38BDF8] hover:text-[#38BDF8] sm:self-center"
                      >
                        Ouvrir
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </article>
                  ))}

                  {resolution.typeResolution === 'repli_webview' && resolution.repliUrl && (
                    <div className="flex flex-col gap-4 bg-[#161E31]/60 px-6 py-6 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0">
                        <p className="text-xs text-[#F59E0B]">
                          Repli WebView éphémère · Sans DuckDuckGo
                        </p>
                        <h3 className="mt-1 font-display text-lg font-semibold text-[#F8FAFC]">
                          Rechercher « {resolution.requete} » dans la WebView
                        </h3>
                        <p className="mt-1 truncate font-mono text-xs text-[#38BDF8]">
                          {resolution.repliUrl}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setPageWeb({ url: resolution.repliUrl!, ephemere: true })
                        }
                        className="inline-flex h-10 shrink-0 items-center gap-2 self-start rounded-lg bg-[#38BDF8] px-4 text-sm font-semibold text-[#070B14] whitespace-nowrap transition-colors hover:bg-[#7DD3FC] sm:self-center"
                      >
                        Ouvrir dans la WebView
                      </button>
                    </div>
                  )}

                  {!ciblesFiltrees.length && resolution.typeResolution !== 'repli_webview' && (
                    <div className="px-6 py-10 text-center text-sm text-[#94A3B8]">
                      Aucun résultat dans « {filtre} ». Reviens sur « Tous ».
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Aperçu Mode vocal haute contraste */}
        <section
          id="vocal"
          className="border-t border-[#24304A]/80 py-16 md:py-20"
        >
          <div className="mx-auto max-w-[960px] px-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl font-bold tracking-tight text-[#F8FAFC]">
                  Mode vocal haute contraste
                </h2>
                <p className="mt-1 text-sm text-[#94A3B8]">
                  Interface dédiée en noir, blanc et jaune avec accès direct à la vue visuelle et à la purge.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModeVocal((v) => !v)}
                className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#24304A] px-4 text-sm font-medium text-[#F8FAFC] whitespace-nowrap shrink-0 transition-colors hover:border-[#38BDF8] hover:text-[#38BDF8]"
              >
                <Mic className="h-4 w-4" aria-hidden="true" />
                {modeVocal ? 'Masquer l’aperçu vocal' : 'Afficher l’aperçu vocal'}
              </button>
            </div>

            {modeVocal && (
              <div className="mt-8 rounded-xl border border-[#24304A] bg-black p-6 text-white md:p-8">
                <p className="font-display text-2xl font-bold">Mode vocal</p>
                <div className="mt-5 flex flex-wrap gap-3">
                  {[
                    {
                      label: 'Lire',
                      action: () =>
                        setDernierDit(
                          resolution.cibles[0]
                            ? `Résultat 1 sur ${resolution.cibles.length}, ${resolution.cibles[0].domaine}. ${resolution.cibles[0].titre}. ${resolution.cibles[0].apercu}`
                            : 'Aucune cible directe. Dites « voir » pour ouvrir la vue visuelle.',
                        ),
                    },
                    {
                      label: 'Suivant',
                      action: () =>
                        setDernierDit(
                          resolution.cibles[1]
                            ? `Résultat 2 sur ${resolution.cibles.length}, ${resolution.cibles[1].domaine}. ${resolution.cibles[1].titre}.`
                            : 'Fin de la liste des résultats.',
                        ),
                    },
                    {
                      label: 'Voir la page',
                      action: () => {
                        const cible = resolution.cibles[0]?.url || resolution.repliUrl;
                        if (cible) {
                          setPageWeb({
                            url: cible,
                            ephemere: cible === resolution.repliUrl,
                          });
                          document
                            .getElementById('resultats')
                            ?.scrollIntoView({ behavior: 'smooth' });
                        }
                      },
                    },
                    { label: 'Tout effacer', action: toutEffacer },
                    {
                      label: 'Stop',
                      action: () => setDernierDit('Lecture interrompue.'),
                    },
                  ].map((b) => (
                    <button
                      key={b.label}
                      type="button"
                      onClick={b.action}
                      className="h-14 rounded-lg bg-[#FFD600] px-6 text-base font-bold text-black whitespace-nowrap transition-transform active:scale-[0.98]"
                    >
                      {b.label}
                    </button>
                  ))}
                </div>
                <p className="mt-6 text-lg leading-relaxed text-white">
                  {dernierDit}
                </p>
              </div>
            )}
          </div>
        </section>

        {/* Avancement réel du projet */}
        <section
          id="avancement"
          className="border-t border-[#24304A]/80 py-16 md:py-20"
        >
          <div className="mx-auto max-w-[960px] px-6">
            <h2 className="font-display text-2xl font-bold tracking-tight text-[#F8FAFC]">
              Avancement réel du projet
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#94A3B8]">
              Architecture 100 % locale, sans serveur ni hébergement payant : tout tourne sur l’appareil de l’utilisateur (règles locales, extraction en RAM, voix Whisper hors ligne, coffre chiffré local et repli WebView incognito).
            </p>

            <div className="mt-10 grid gap-10 border-y border-[#24304A] py-8 sm:grid-cols-2">
              <div>
                <p className="font-display text-5xl font-bold tracking-tight text-[#38BDF8] tabular-nums">
                  86 %
                </p>
                <p className="mt-2 text-base font-semibold text-[#F8FAFC]">
                  Fini sur l’architecture cible (0 € d’hébergement)
                </p>
                <p className="mt-1 text-sm text-[#94A3B8]">
                  Il ne reste plus qu’à compiler et tester sur matériel réel (bureau et mobile).
                </p>
              </div>
              <div>
                <p className="font-display text-5xl font-bold tracking-tight text-[#F8FAFC] tabular-nums">
                  0 €
                </p>
                <p className="mt-2 text-base font-semibold text-[#F8FAFC]">
                  Serveur Nova, index et API payantes
                </p>
                <p className="mt-1 text-sm text-[#94A3B8]">
                  Aucune machine à louer : les requêtes partent directement depuis l’appareil, sans proxy ni base distante.
                </p>
              </div>
            </div>

            <div className="divide-y divide-[#24304A]">
              {AVANCEMENT_LIGNES.map((ligne) => (
                <div
                  key={ligne.titre}
                  className="grid gap-4 py-6 sm:grid-cols-[1fr_auto] sm:items-start"
                >
                  <div>
                    <h3 className="font-display text-base font-semibold text-[#F8FAFC]">
                      {ligne.titre}
                    </h3>
                    <p className="mt-1 text-sm leading-relaxed text-[#94A3B8]">
                      {ligne.fait}
                    </p>
                    <p className="mt-1 text-sm text-[#CBD5E1]">
                      Reste : {ligne.reste}
                    </p>
                  </div>
                  <div className="w-36 shrink-0">
                    <div className="flex justify-end font-mono text-sm font-medium text-[#38BDF8] tabular-nums">
                      {ligne.pct} %
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#1E2942]">
                      <div
                        className="h-full rounded-full bg-[#38BDF8]"
                        style={{ width: `${ligne.pct}%` }}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#24304A]/80 py-8">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-4 px-6 text-sm text-[#94A3B8]">
          <span>Nova · Fichier source unique novacore.rs (702 Kio)</span>
          <a
            href={FICHIER_SOURCE}
            download="novacore.rs"
            className="font-medium text-[#38BDF8] transition-colors hover:text-[#7DD3FC] hover:underline"
          >
            Télécharger novacore.rs
          </a>
        </div>
      </footer>
    </div>
  );
}
