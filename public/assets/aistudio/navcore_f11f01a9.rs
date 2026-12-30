#!/bin/sh
//bin/true; D="$(dirname "$0")/.novacore"; mkdir -p "$D" && sed -n 's/^\/\/| \{0,1\}//p' "$0" > "$D/Cargo.toml" && { cmp -s "$0" "$D/main.rs" || cp "$0" "$D/main.rs"; } || exit 1; if [ "$1" = --mobile ]; then sed -n 's/^\/\/N| \{0,1\}//p' "$0" > "$D/mobile.mjs" && exec node "$D/mobile.mjs" "$0"; fi; if [ "$1" = --ci ]; then mkdir -p .github/workflows && sed -n 's/^\/\/C| \{0,1\}//p' "$0" > .github/workflows/novacore.yml; exit; fi; if [ "$1" = --test ]; then exec cargo test --manifest-path "$D/Cargo.toml"; fi; if [ "$1" = --build ]; then exec cargo build --release --manifest-path "$D/Cargo.toml"; fi; exec cargo run --release --manifest-path "$D/Cargo.toml"
//| [package]
//| name = "novacore"
//| version = "0.1.0"
//| edition = "2021"
//| rust-version = "1.85"
//|
//| [[bin]]
//| name = "novacore"
//| path = "main.rs"
//|
//| [features]
//| default = ["webview"]
//| webview = ["dep:wry"]
//|
//| [dependencies]
//| # navcore (wreq 6 n'existe qu'en version candidate : versions figées)
//| wreq = { version = "=6.0.0-rc.31", features = ["stream", "gzip", "brotli", "deflate", "zstd"] }
//| wreq-util = "=3.0.0-rc.14"
//| tokio = { version = "1", features = ["rt-multi-thread", "macros", "time", "sync", "net"] }
//| futures-util = "0.3"
//| url = "2"
//| cpal = "0.15"
//| whisper-rs = "0.16"
//| psl = "2"
//| scraper = "0.29"
//| ego-tree = "0.11"
//| rquickjs = { version = "0.15", features = ["array-buffer"] }
//| aes-gcm = "0.10"
//| getrandom = "0.3"
//| serde = { version = "1", features = ["derive"] }
//| serde_json = "1"
//| # fenêtre et rendu (L-Crow)
//| winit = "0.30"
//| glutin = "0.32"
//| glutin-winit = "0.5"
//| raw-window-handle = "0.6"
//| glow = "0.14"
//| rfd = { version = "0.15", default-features = false, features = ["gtk3"] }
//| arboard = "3"
//| open = "5"
//| dirs = "6"
//| image = { version = "0.25", default-features = false, features = ["png", "ico", "jpeg"] }
//| tray-icon = "0.21"
//| notify-rust = "4"
//| ureq = "3"
//| fontdue = "0.9"
//| wry = { version = "0.53", optional = true }
//| # clé du coffre dans le trousseau du système
//| keyring = { version = "3", features = ["apple-native", "windows-native", "sync-secret-service", "crypto-rust"] }
//|
//| [target.'cfg(target_os = "linux")'.dependencies]
//| gtk = "0.18"
//|
//| [dev-dependencies]
//| flate2 = "1"
//|
//| [profile.release]
//| opt-level = "z"
//| lto = true
//| codegen-units = 1
//| strip = true
// ---- Fichiers écrits par --mobile (N, A) et --ci (C)
//N| // Écrit par « sh marteau.rs --mobile » : crée le projet Android / iOS dans marteau-mobile/
//N| import { execSync } from 'node:child_process';
//N| import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
//N|
//N| const dir = 'marteau-mobile';
//N| const source = process.argv[2];
//N| const run = (cmd, cwd) => execSync(cmd, { cwd, stdio: 'inherit' });
//N| run(`npx --yes create-expo-app@latest ${dir} --template blank`);
//N|
//N| run('npx expo install react-native-webview react-native-safe-area-context expo-speech expo-speech-recognition @preeternal/react-native-cookie-manager whisper.rn @fugood/react-native-audio-pcm-stream expo-file-system', dir);
//N|
//N| const rs = readFileSync(source, 'utf8').replace(/\r\n/g, '\n');
//N|   const bloc = (nom) => {
//N|     const a = rs.indexOf('r####"', rs.indexOf(`const ${nom}: &str`)) + 6;
//N|     return rs.slice(a, rs.indexOf('"####;', a)).replace(/<\/script/gi, '<\\/script');
//N|   };
//N|   // Pont : ipc vers React Native, et synthèse vocale via expo-speech (absente de la WebView Android)
//N|   const pont = `(() => {
//N|     const envoyer = (m) => window.ReactNativeWebView.postMessage(m);
//N|     window.ipc = { postMessage: envoyer };
//N|     let n = 0; const file = new Map();
//N|     window.SpeechSynthesisUtterance = function (t) { this.text = t; };
//N|     Object.defineProperty(window, 'speechSynthesis', { value: {
//N|       getVoices: () => [],
//N|       cancel: () => { file.clear(); envoyer(JSON.stringify({ event: 'tts-stop' })); },
//N|       speak: (u) => { file.set(++n, u); envoyer(JSON.stringify({ event: 'tts', payload: { id: n, text: u.text } })); }
//N|     } });
//N|     window.__ttsFini = (id) => { const u = file.get(id); file.delete(id); u?.onend?.(); };
//N|     window.__ttsErreur = (id) => { const u = file.get(id); file.delete(id); (u?.onerror || u?.onend)?.(); };
//N|     })();`;
//N|   const html = '<!doctype html><meta charset="utf-8">'
//N|     + '<meta name="viewport" content="width=device-width,initial-scale=1,user-scalable=no"><body>'
//N|     + [pont, bloc('MARTEAU_NOIR'), bloc('APP_JS')].map((js) => `<script>${js}</script>`).join('');
//N|   writeFileSync(`${dir}/web.js`, `export default ${JSON.stringify(html)};\n`);
//N|   const app = rs.split('\n').filter((l) => l.startsWith('//A|')).map((l) => l.slice(5)).join('\n');
//N|   writeFileSync(`${dir}/App.js`, app);
//N|
//N| const iconeMatch = rs.match(/const NOVA_ICON_B64: &str = "([A-Za-z0-9+/=]+)";/);
//N| if (iconeMatch) {
//N|   mkdirSync(`${dir}/assets`, { recursive: true });
//N|   writeFileSync(`${dir}/assets/icon.png`, Buffer.from(iconeMatch[1], 'base64'));
//N| }
//N| const conf = JSON.parse(readFileSync(`${dir}/app.json`, 'utf8'));
//N| conf.expo.name = 'Nova';
//N| if (iconeMatch) conf.expo.icon = './assets/icon.png';
//N| conf.expo.plugins = [...new Set([...(conf.expo.plugins || []), 'expo-speech-recognition'])];
//N| conf.expo.android = {
//N|   ...conf.expo.android,
//N|   package: 'com.exemple.marteaunoir',
//N|   ...(iconeMatch ? { adaptiveIcon: { foregroundImage: './assets/icon.png', backgroundColor: '#070B14' } } : {}),
//N| };
//N| conf.expo.ios = { ...conf.expo.ios, bundleIdentifier: 'com.exemple.marteaunoir', infoPlist: {
//N|   NSMicrophoneUsageDescription: 'Écouter les commandes vocales.',
//N|   NSSpeechRecognitionUsageDescription: 'Comprendre les commandes sur l’appareil.'
//N| } };
//N| writeFileSync(`${dir}/app.json`, JSON.stringify(conf, null, 2));
//N| console.log(`\nPrêt. Ensuite : cd ${dir} && npx expo run:android (ou run:ios sur un Mac)`);
//A| // Hôte Android / iOS de Nova.
//A| import React, { useRef, useState } from 'react';
//A| import { Platform, StyleSheet, View } from 'react-native';
//A| import { WebView } from 'react-native-webview';
//A| import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
//A| import * as Speech from 'expo-speech';
//A| import { ExpoSpeechRecognitionModule as Reco, useSpeechRecognitionEvent } from 'expo-speech-recognition';
//A| import CookieManager from '@preeternal/react-native-cookie-manager';
//A| import HTML from './web';
//A| import { initWhisper } from 'whisper.rn';
//A| import LiveAudioStream from '@fugood/react-native-audio-pcm-stream';
//A| import { File, Paths } from 'expo-file-system';
//A|
//A| const SEUIL = 70;
//A| const REGLES_MOBILE = [
//A|   { cles: ['amazon'], score: 92, modele: 'https://www.amazon.fr/s?k={q}' },
//A|   { cles: ['wiki', 'wikipedia'], score: 92, modele: 'https://fr.wikipedia.org/w/index.php?search={q}' },
//A|   { cles: ['youtube', 'yt'], score: 92, modele: 'https://www.youtube.com/results?search_query={q}' },
//A|   { cles: ['github'], score: 92, modele: 'https://github.com/search?q={q}' },
//A|   { cles: ['gitlab'], score: 90, modele: 'https://gitlab.com/search?search={q}' },
//A|   { cles: ['crate', 'crates'], score: 88, modele: 'https://crates.io/search?q={q}' },
//A|   { cles: ['docs', 'docsrs'], score: 88, modele: 'https://docs.rs/releases/search?query={q}' },
//A|   { cles: ['mdn'], score: 90, modele: 'https://developer.mozilla.org/fr/search?q={q}' },
//A|   { cles: ['stackoverflow'], score: 90, modele: 'https://stackoverflow.com/search?q={q}' },
//A|   { cles: ['pypi'], score: 88, modele: 'https://pypi.org/search/?q={q}' },
//A|   { cles: ['npm'], score: 88, modele: 'https://www.npmjs.com/search?q={q}' },
//A|   { cles: ['reddit'], score: 88, modele: 'https://www.reddit.com/search/?q={q}' },
//A|   { cles: ['ebay'], score: 90, modele: 'https://www.ebay.fr/sch/i.html?_nkw={q}' },
//A|   { cles: ['maps', 'carte', 'itineraire'], score: 78, modele: 'https://www.openstreetmap.org/search?query={q}' },
//A|   { cles: ['definition', 'dico'], score: 80, modele: 'https://fr.wiktionary.org/w/index.php?search={q}' },
//A| ];
//A| const MOTS_QUESTION = new Set([
//A|   'comment', 'pourquoi', 'quel', 'quelle', 'quels', 'quelles', 'combien', 'quand',
//A|   'meilleur', 'meilleure', 'comparatif', 'avis', 'qui', 'ou', 'est-ce', 'peut-on',
//A|   'difference', 'tutoriel', 'explique', 'guide', 'how', 'why', 'what', 'which',
//A|   'when', 'where', 'who', 'best', 'vs', 'versus',
//A| ]);
//A| const web = (u) => /^https?:\/\//i.test(u);
//A| const sansAccents = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
//A| const racine = (modele) => {
//A|   const i = modele.indexOf('/', 'https://'.length);
//A|   return i >= 0 ? modele.slice(0, i + 1) : modele;
//A| };
//A| const TLD_LONGS = new Set([
//A|   'com', 'org', 'net', 'edu', 'gov', 'int', 'info', 'biz', 'app', 'dev', 'xyz', 'online',
//A|   'site', 'shop', 'store', 'tech', 'blog', 'cloud', 'africa', 'paris',
//A| ]);
//A| function hoteValide(hote, avecSchema) {
//A|   const h = hote.toLowerCase();
//A|   if (h === 'localhost' || /^\d{1,3}(\.\d{1,3}){3}$/.test(h)) {
//A|     if (h === 'localhost') return true;
//A|     return h.split('.').every((n) => Number(n) <= 255);
//A|   }
//A|   const parts = h.split('.');
//A|   if (parts.length < 2 || parts.some((p) => !p || p.startsWith('-') || p.endsWith('-') || !/^[a-z0-9-]+$/.test(p))) {
//A|     return false;
//A|   }
//A|   const tld = parts[parts.length - 1];
//A|   if (avecSchema) return /^[a-z]+$/.test(tld) && tld.length >= 2;
//A|   return (/^[a-z]{2}$/.test(tld)) || TLD_LONGS.has(tld);
//A| }
//A| function urlDirecte(s) {
//A|   const t = s.trim();
//A|   if (!t || /[\s\\]/.test(t)) return null;
//A|   const bas = t.toLowerCase();
//A|   let schema = '', reste = t;
//A|   if (bas.startsWith('https://')) { schema = 'https://'; reste = t.slice(8); }
//A|   else if (bas.startsWith('http://')) { schema = 'http://'; reste = t.slice(7); }
//A|   const fin = reste.search(/[/?#]/);
//A|   const autorite = fin >= 0 ? reste.slice(0, fin) : reste;
//A|   if (!autorite || autorite.includes('@')) return null;
//A|   const colon = autorite.lastIndexOf(':');
//A|   const hote = colon >= 0 ? autorite.slice(0, colon) : autorite;
//A|   const port = colon >= 0 ? autorite.slice(colon + 1) : null;
//A|   if (port !== null && (!/^\d+$/.test(port) || Number(port) > 65535)) return null;
//A|   if (!hoteValide(hote, !!schema)) return null;
//A|   const finalSchema = schema || (hote.toLowerCase() === 'localhost' || /^\d{1,3}(\.\d{1,3}){3}$/.test(hote) ? 'http://' : 'https://');
//A|   return `${finalSchema}${reste}`;
//A| }
//A| function resoudreMobile(saisie) {
//A|   const s = saisie.trim().slice(0, 512);
//A|   if (!s) return { cibles: [], repliUrl: null };
//A|   const directe = urlDirecte(s);
//A|   if (directe) return { cibles: [directe], repliUrl: null };
//A|   const mots = s.split(/\s+/);
//A|   const bas = mots.map((m) => sansAccents(m).replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''));
//A|   const question = s.endsWith('?') || bas.some((m) => MOTS_QUESTION.has(m));
//A|   const trouves = [];
//A|   for (const r of REGLES_MOBILE) {
//A|     const pos = bas.findIndex((m) => r.cles.includes(m));
//A|     if (pos < 0) continue;
//A|     const reste = mots.filter((_, i) => i !== pos);
//A|     let score = r.score;
//A|     if (pos !== 0) score -= pos === mots.length - 1 ? 8 : 35;
//A|     if (question) score -= 30;
//A|     score -= 5 * Math.max(0, reste.length - 4);
//A|     const url = reste.length ? r.modele.replace('{q}', encodeURIComponent(reste.join(' '))) : racine(r.modele);
//A|     trouves.push({ url, score: Math.max(0, Math.min(100, score)) });
//A|   }
//A|   trouves.sort((a, b) => b.score - a.score);
//A|   const cibles = trouves.slice(0, 5).map((c) => c.url);
//A|   const rechercheNative = !trouves.length || trouves[0].score < SEUIL;
//A|   return { cibles, repliUrl: null, rechercheNative };
//A| }
//A| const net = (h) => h
//A|   .replace(/<(script|style|noscript|template|svg|nav|header|footer|aside|form)\b[\s\S]*?<\/\1>/gi, ' ')
//A|   .replace(/<[^>]+>/g, ' ')
//A|   .replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
//A|   .replace(/&lt;/g, '<').replace(/&gt;/g, '>')
//A|   .replace(/\s+/g, ' ').trim();
//A| function extraitPertinent(texte, requete, max = 220) {
//A|   if (texte.length <= max) return texte;
//A|   const termes = sansAccents(requete || '').split(/\s+/).filter((m) => m.length >= 2);
//A|   const bas = sansAccents(texte);
//A|   let pos = -1;
//A|   for (const t of termes) {
//A|     const i = bas.indexOf(t);
//A|     if (i >= 0 && (pos < 0 || i < pos)) pos = i;
//A|   }
//A|   if (pos < 0) return texte.slice(0, max);
//A|   const debut = Math.max(0, pos - Math.floor(max / 3));
//A|   const fin = Math.min(texte.length, debut + max);
//A|   return (debut > 0 ? '… ' : '') + texte.slice(debut, fin).trim() + (fin < texte.length ? ' …' : '');
//A| }
//A| function scorePertinence(titre, texte, requete) {
//A|   const termes = sansAccents(requete || '').split(/\s+/).filter((m) => m.length >= 2);
//A|   if (!termes.length) return 0;
//A|   const tb = sansAccents(titre || '');
//A|   const xb = sansAccents(texte || '');
//A|   return termes.reduce((s, t) => s + (tb.includes(t) ? 10 : 0) + (xb.includes(t) ? 2 : 0), 0);
//A| }
//A| const estDefi = (h) => /cf-challenge|just a moment|id="challenge-form"|anomaly\.js/i.test(h.slice(0, 2000));
//A| const estHotePrive = (u) => {
//A|   try {
//A|     const h = new URL(u).hostname.toLowerCase();
//A|     return h === 'localhost' || h.endsWith('.local') || h === '::1'
//A|       || /^(127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)/.test(h);
//A|   } catch (e) { return true; }
//A| };
//A|
//A| async function lire(url, requete) {
//A|   if (!web(url) || estHotePrive(url)) return { etat: 'indisponible', raison: 'Adresse non publique.' };
//A|   const stop = new AbortController();
//A|   const minuterie = setTimeout(() => stop.abort(), 8000);
//A|   try {
//A|     const r = await fetch(url, { signal: stop.signal, credentials: 'omit' });
//A|     if (r.status === 202 || r.status === 401 || r.status === 403 || r.status === 429 || r.headers.get('cf-mitigated')) {
//A|       return { etat: 'acces_direct' };
//A|     }
//A|     if (!r.ok || !(r.headers.get('content-type') || '').toLowerCase().includes('text/html')) {
//A|       return { etat: 'indisponible' };
//A|     }
//A|     const h = await r.text();
//A|     if (estDefi(h)) return { etat: 'acces_direct' };
//A|     const texte = net(h.replace(/<head[\s\S]*?<\/head>/i, ' ')).slice(0, 6000);
//A|     const metaMatch = h.match(/<meta[^>]+(?:name|property)=["'](?:description|og:description)["'][^>]*content=["']([^"']*)["']/i)
//A|       || h.match(/<meta[^>]+content=["']([^"']*)["'][^>]*(?:name|property)=["'](?:description|og:description)["']/i);
//A|     const meta = metaMatch ? metaMatch[1] : '';
//A|     const finalTexte = texte.length >= 40 ? texte : net(meta);
//A|     const titre = net((h.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '');
//A|     return {
//A|       etat: 'recu',
//A|       titre,
//A|       texte: finalTexte,
//A|       apercu: extraitPertinent(finalTexte, requete, 220),
//A|       score: scorePertinence(titre, finalTexte, requete),
//A|       incomplet: finalTexte.split(/\s+/).filter(Boolean).length < 50,
//A|     };
//A|   } catch (e) {
//A|     return { etat: 'indisponible' };
//A|   } finally {
//A|     clearTimeout(minuterie);
//A|   }
//A| }
//A|
//A| // ---- Secours : Whisper, seulement si le téléphone ne reconnaît pas le français hors ligne
//A| const MODELE = 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-tiny-q5_1.bin';
//A| const TAILLE_MIN_MODELE = 25_000_000;
//A| const SEUIL_VOLUME = 0.015; // volume à partir duquel on considère que quelqu'un parle
//A| const SECONDE = 32000;      // octets : 16 kHz, 16 bits, mono
//A|
//A| async function choisirMoteur() {
//A|   if (Platform.OS === 'android' && Platform.Version < 33) return 'whisper';  // pas d'écoute continue
//A|   if (!Reco.supportsOnDeviceRecognition()) return 'whisper';
//A|   if (Platform.OS === 'ios') return 'tel';
//A|   try {
//A|     const { installedLocales } = await Reco.getSupportedLocales({ androidRecognitionServicePackage: 'com.google.android.as' });
//A|     return installedLocales.some((l) => /^fr/i.test(l)) ? 'tel' : 'whisper';
//A|   } catch (e) {
//A|     return 'whisper';
//A|   }
//A| }
//A|
//A| async function chargerWhisper(annoncer) {
//A|   const fichier = new File(Paths.document, 'ggml-tiny-q5_1.bin');
//A|   const neuf = !fichier.exists;
//A|   if (neuf) {
//A|     annoncer('Nova télécharge son module vocal, environ 30 mégaoctets. Patientez.');
//A|     const partiel = new File(Paths.document, 'modele.partiel');   // un téléchargement coupé ne compte pas
//A|     if (partiel.exists) partiel.delete();
//A|     await File.downloadFileAsync(MODELE, partiel);
//A|     if ((partiel.size || 0) < TAILLE_MIN_MODELE) {
//A|       if (partiel.exists) partiel.delete();
//A|       throw new Error('Téléchargement du modèle incomplet.');
//A|     }
//A|     await partiel.move(fichier);
//A|   }
//A|   try {
//A|     const ctx = await initWhisper({ filePath: fichier.uri });
//A|     if (neuf) annoncer('Voix prête. À l’accueil, dites « oui » ou « manuel ». En mode vocal, dites « aide ».');
//A|     return ctx;
//A|   } catch (e) {
//A|     fichier.delete();     // fichier abîmé : il sera retéléchargé au prochain lancement
//A|     throw e;
//A|   }
//A| }
//A|
//A| function creerSecours(micro, surTexte) {
//A|   let ctx = null, ouvert = false, parle = false, phrase = [], silence = 0, avant = null;
//A|   let file = Promise.resolve();
//A|   const vider = () => { phrase = []; silence = 0; };
//A|
//A|   async function transcrire(blocs) {
//A|     const debut = Date.now();
//A|     const taille = blocs.reduce((n, b) => n + b.length, 0);
//A|     const son = new Uint8Array(Math.max(taille, SECONDE * 1.1));   // Whisper veut au moins une seconde
//A|     blocs.reduce((n, b) => { son.set(b, n); return n + b.length; }, 0);
//A|     const { result } = await ctx.transcribeData(son.buffer, {
//A|       language: 'fr', maxThreads: 4,
//A|       prompt: 'Aide. Cherche. Lis. Suivant. Précédent. Répète. Retour. Stop.',
//A|     }).promise;
//A|     if (/^\s*[\[(*]/.test(result)) return;     // bruits annotés par Whisper
//A|     const texte = result
//A|       .replace(/^[\s.,!?…:;«»"-]+|[\s.,!?…:;«»"-]+$/g, '')
//A|       .replace(/^((?:re)?cherche)\s*[,:.…]+/i, '$1');
//A|     console.log(`[voix] « ${texte} » : ${Date.now() - debut} ms de calcul, après 600 ms de silence`);
//A|     if (texte && ouvert) surTexte(texte);
//A|   }
//A|
//A|   function bloc(base64) {
//A|     if (!ouvert) return;
//A|     let brut;
//A|     try { brut = atob(base64); } catch (e) { return; }
//A|     const o = new Uint8Array(brut.length);
//A|     for (let i = 0; i < o.length; i++) o[i] = brut.charCodeAt(i);
//A|     const ech = new Int16Array(o.buffer, 0, o.length >> 1);
//A|     if (!ech.length) return;
//A|     let somme = 0;
//A|     for (const x of ech) somme += x * x;
//A|     if (micro.current.parle !== parle) { parle = micro.current.parle; vider(); }
//A|     if (Math.sqrt(somme / ech.length) / 32768 > SEUIL_VOLUME) {
//A|       if (!phrase.length && avant) phrase.push(avant);   // garde l'attaque du mot
//A|       silence = 0;
//A|     } else if (!phrase.length) { avant = o; return; }
//A|     else silence += o.length;
//A|     phrase.push(o);
//A|     const taille = phrase.reduce((n, b) => n + b.length, 0);
//A|     if (silence < SECONDE * 0.6 && taille < SECONDE * 10) return;
//A|     const son = phrase;
//A|     vider();
//A|     if (parle && taille > SECONDE * 2) return;   // pendant que Nova parle : mots courts seulement
//A|     file = file.then(() => transcrire(son)).catch((e) => console.warn('[voix]', e));
//A|   }
//A|
//A|   return {
//A|     async demarrer(annoncer) {
//A|       ctx = ctx || await chargerWhisper(annoncer);
//A|       if (ouvert || !micro.current.actif) return;
//A|       await LiveAudioStream.init({ sampleRate: 16000, channels: 1, bitsPerSample: 16, audioSource: 6, bufferSize: 4096 });
//A|       LiveAudioStream.on('data', bloc);
//A|       LiveAudioStream.start();
//A|       ouvert = true;
//A|     },
//A|     arreter() {
//A|       if (ouvert) LiveAudioStream.stop();
//A|       ouvert = false; avant = null; vider();
//A|     },
//A|   };
//A| }
//A|
//A| export default function App() {
//A|   const ui = useRef(null);
//A|   const [page, setPage] = useState(null);
//A|   const js = (code) => ui.current?.injectJavaScript(`${code};true;`);
//A|   const emettre = (event, payload) =>
//A|     js(`window.__lcrowEvent(${JSON.stringify(event)},${JSON.stringify(payload)})`);
//A|
//A|   // Reconnaissance sur l'appareil uniquement : l'audio ne part pas sur internet
//A|   const micro = useRef({ actif: false, parle: false });
//A|   const enCours = useRef(false);
//A|   const moteur = useRef(null);      // 'tel', 'whisper' ou 'aucun'
//A|   const secours = useRef(null);
//A|   function entendu(texte) {
//A|     if (micro.current.parle && !/^(stop|tais-toi)\.?$/i.test(texte)) return;
//A|     emettre('voix', { texte });
//A|   }
//A|   const annoncer = (message) => { if (micro.current.actif) emettre('voix-etat', { message, dire: true }); };
//A|   const echecVoix = useRef(0);
//A|   async function ecouter() {
//A|     if (!micro.current.actif || enCours.current) return;
//A|     if (moteur.current === 'aucun' && Date.now() < echecVoix.current) return;
//A|     if (moteur.current === 'aucun') moteur.current = null;
//A|     enCours.current = true;
//A|     try {
//A|       const droit = await Reco.requestPermissionsAsync();
//A|       if (!droit.granted || !micro.current.actif) { enCours.current = false; return; }
//A|       moteur.current = moteur.current || await choisirMoteur();
//A|       if (moteur.current === 'tel') {
//A|         Reco.start({
//A|           lang: 'fr-FR', continuous: true, interimResults: false,
//A|           requiresOnDeviceRecognition: true, iosVoiceProcessingEnabled: true,
//A|         });
//A|         return;      // enCours repasse à false sur l'événement « end »
//A|       }
//A|       secours.current = secours.current || creerSecours(micro, entendu);
//A|       await secours.current.demarrer(annoncer);
//A|     } catch (e) {
//A|       console.warn('[voix]', e);
//A|       moteur.current = 'aucun';
//A|       echecVoix.current = Date.now() + 15000;   // nouvelle tentative possible après 15 s
//A|       annoncer('La voix n’a pas pu démarrer. Vérifiez la connexion, puis réessayez.');
//A|     }
//A|     enCours.current = false;
//A|   }
//A|   useSpeechRecognitionEvent('result', (e) => {
//A|     const texte = e.isFinal && e.results[0]?.transcript?.trim();
//A|     if (texte) entendu(texte);
//A|   });
//A|   useSpeechRecognitionEvent('end', () => { enCours.current = false; setTimeout(ecouter, 300); });
//A|   useSpeechRecognitionEvent('error', (e) => {
//A|     if (e.error === 'language-not-supported' || e.error === 'service-not-allowed') moteur.current = 'whisper';
//A|     else if (e.error === 'not-allowed') {
//A|       micro.current.actif = false;
//A|       emettre('voix-etat', { message: 'Micro refusé.' });
//A|     }
//A|   });
//A|
//A|   async function chercherNativeMobile(query) {
//A|     const q = encodeURIComponent(query.trim());
//A|     const reqNorm = sansAccents(query.trim());
//A|     const termes = reqNorm.split(/\s+/).filter((m) => m.length >= 2);
//A|     const bonusTitre = (titre) => {
//A|       const t = sansAccents(String(titre || '').trim());
//A|       if (reqNorm && t === reqNorm) return 45;
//A|       if (reqNorm && t.startsWith(reqNorm)) return 28;
//A|       if (termes.length && termes.every((m) => t.includes(m))) return 22;
//A|       return 0;
//A|     };
//A|     const sources = [
//A|       { api: `https://fr.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${q}&gsrlimit=5&prop=extracts|pageimages|info&exintro=1&explaintext=1&exchars=300&piprop=thumbnail&pithumbsize=320&inprop=url&format=json&origin=*`, base: 'https://fr.wikipedia.org/wiki/', scoreBase: 56 },
//A|       { api: `https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${q}&gsrlimit=4&prop=extracts|pageimages|info&exintro=1&explaintext=1&exchars=300&piprop=thumbnail&pithumbsize=320&inprop=url&format=json&origin=*`, base: 'https://en.wikipedia.org/wiki/', scoreBase: 50 },
//A|       { api: `https://fr.wiktionary.org/w/api.php?action=query&generator=search&gsrsearch=${q}&gsrlimit=3&prop=extracts|info&exintro=1&explaintext=1&exchars=260&inprop=url&format=json&origin=*`, base: 'https://fr.wiktionary.org/wiki/', scoreBase: 48 },
//A|       { api: `https://www.wikidata.org/w/api.php?action=wbsearchentities&search=${q}&language=fr&limit=3&format=json&origin=*`, base: 'https://www.wikidata.org/entity/', scoreBase: 42 },
//A|     ];
//A|     const bruts = [];
//A|     const vus = new Set();
//A|     for (let i = 0; i < sources.length; i++) {
//A|       if (i >= 2 && bruts.length >= 6) break;
//A|       const src = sources[i];
//A|       const ctrl = new AbortController();
//A|       const t = setTimeout(() => ctrl.abort(), 8000);
//A|       try {
//A|         const r = await fetch(src.api, { signal: ctrl.signal });
//A|         if (!r.ok) continue;
//A|         const data = await r.json();
//A|         if (data?.query?.pages) {
//A|           const pages = Object.values(data.query.pages).sort((a, b) => (a.index || 99) - (b.index || 99));
//A|           pages.forEach((p, idx) => {
//A|             const titre = String(p?.title || '').trim();
//A|             if (!titre) return;
//A|             const url = p.canonicalurl || p.fullurl || (src.base + encodeURIComponent(titre.replace(/ /g, '_')));
//A|             if (vus.has(url)) return;
//A|             vus.add(url);
//A|             const apercu = net(String(p.extract || '')) || `Consulter « ${titre} ».`;
//A|             const image = p?.thumbnail?.source || '';
//A|             const score = Math.min(99, Math.max(10, src.scoreBase - idx * 3) + bonusTitre(titre));
//A|             bruts.push({ etat: 'recu', url, titre, apercu, texte: apercu, image, score, incomplet: false });
//A|           });
//A|         } else if (Array.isArray(data?.search)) {
//A|           data.search.forEach((it, idx) => {
//A|             const titre = String(it?.label || '').trim();
//A|             const rawUrl = String(it?.concepturi || it?.url || '');
//A|             const url = rawUrl.startsWith('//') ? 'https:' + rawUrl : rawUrl.replace(/^http:\/\//, 'https://');
//A|             if (!titre || !url || vus.has(url)) return;
//A|             vus.add(url);
//A|             const apercu = net(String(it?.description || '')) || `Fiche d’information sur « ${titre} ».`;
//A|             const score = Math.min(99, Math.max(10, src.scoreBase - idx * 3) + bonusTitre(titre));
//A|             bruts.push({ etat: 'recu', url, titre, apercu, texte: apercu, image: '', score, incomplet: false });
//A|           });
//A|         }
//A|       } catch (e) {
//A|       } finally {
//A|         clearTimeout(t);
//A|       }
//A|     }
//A|     bruts.sort((a, b) => (b.score || 0) - (a.score || 0));
//A|     return bruts.slice(0, 8);
//A|   }
//A|
//A|   async function chercher({ tabId, query, seq }) {
//A|     const envoyer = (m) => emettre('search-result', { tabId, seq, ...m });
//A|     try {
//A|       const { cibles, rechercheNative } = resoudreMobile(query);
//A|       if (rechercheNative) {
//A|         const cartes = await chercherNativeMobile(query);
//A|         const urls = cartes.map((c) => c.url);
//A|         envoyer({ type: 'cibles', urls });
//A|         cartes.forEach((c, id) => envoyer({ type: 'carte', id, ...c }));
//A|         envoyer({ type: 'fin', erreur: cartes.length ? null : 'Aucun résultat.' });
//A|         return;
//A|       }
//A|       envoyer({ type: 'cibles', urls: cibles });
//A|       await Promise.all(cibles.map(async (url, id) => envoyer({ type: 'carte', id, url, ...(await lire(url, query)) })));
//A|       envoyer({ type: 'fin' });
//A|     } catch (e) {
//A|       envoyer({ type: 'fin', erreur: 'Aucun résultat.' });
//A|     }
//A|   }
//A|
//A|   async function oublier() {
//A|     setPage(null);
//A|     try {
//A|       ui.current?.clearCache?.(true);
//A|       await CookieManager.clearAll();
//A|       if (Platform.OS === 'ios') await CookieManager.clearAll(true);
//A|       emettre('voix-etat', { message: 'Onglets, résultats et cookies effacés.', dire: true });
//A|     } catch (e) {
//A|       emettre('voix-etat', { message: 'Onglets effacés, mais pas les cookies.', dire: true });
//A|     }
//A|   }
//A|
//A|   function recevoir({ nativeEvent }) {
//A|     let m;
//A|     try { m = JSON.parse(nativeEvent.data); } catch (e) { return; }
//A|     const p = m.payload || {};
//A|     if (m.event === 'micro') {
//A|       micro.current = p;
//A|       if (p.actif) ecouter(); else { Reco.abort(); secours.current?.arreter(); }
//A|     } else if (m.event === 'search') chercher(p);
//A|     else if ((m.event === 'open-url' || m.event === 'open-search') && web(p.url)) setPage(p);
//A|     else if (m.event === 'close-page') setPage(null);
//A|     else if (m.event === 'close-tab') return;
//A|     else if (m.event === 'purge-all') oublier();
//A|     else if (m.event === 'tts') Speech.speak(p.text, {
//A|       language: 'fr-FR',
//A|       onDone: () => js(`window.__ttsFini(${p.id})`),
//A|       onStopped: () => js(`window.__ttsErreur(${p.id})`),
//A|       onError: () => js(`window.__ttsErreur(${p.id})`),
//A|     });
//A|     else if (m.event === 'tts-stop') Speech.stop();
//A|   }
//A|
//A|   return (
//A|     <SafeAreaProvider>
//A|       <SafeAreaView style={styles.fond}>
//A|         <View style={styles.fond}>
//A|           <WebView ref={ui} originWhitelist={['*']} domStorageEnabled
//A|             source={{ html: HTML, baseUrl: 'https://marteau.local/' }} onMessage={recevoir} />
//A|           {page && (
//A|             <View style={[styles.page, { top: page.top }]}>
//A|               <WebView key={page.url} source={{ uri: page.url }} incognito cacheEnabled={false} />
//A|             </View>
//A|           )}
//A|         </View>
//A|       </SafeAreaView>
//A|     </SafeAreaProvider>
//A|   );
//A| }
//A|
//A| const styles = StyleSheet.create({
//A|   fond: { flex: 1, backgroundColor: '#070B14' },
//A|   page: { position: 'absolute', left: 0, right: 0, bottom: 0 },
//A| });
//C| # À placer dans .github/workflows/ d'un dépôt qui contient novacore.rs à la racine.
//C| name: Novacore bureau
//C| on: [push, workflow_dispatch]
//C| jobs:
//C|   build:
//C|     strategy:
//C|       fail-fast: false
//C|       matrix:
//C|         os: [ubuntu-latest, windows-latest, macos-latest]
//C|     runs-on: ${{ matrix.os }}
//C|     steps:
//C|       - run: git config --global core.autocrlf false
//C|       - uses: actions/checkout@v4
//C|       - if: runner.os == 'Linux'
//C|         run: sudo apt-get update && sudo apt-get install -y libwebkit2gtk-4.1-dev libgtk-3-dev libxdo-dev libayatana-appindicator3-dev libdbus-1-dev libasound2-dev cmake clang libclang-dev nasm
//C|       - if: runner.os == 'Windows'
//C|         uses: ilammy/setup-nasm@v1
//C|       - if: runner.os == 'Windows'
//C|         run: choco install cmake llvm -y --no-progress
//C|       - if: runner.os == 'macOS'
//C|         run: brew install cmake nasm
//C|       - if: runner.os == 'Linux'
//C|         run: bash novacore.rs --test
//C|         shell: bash
//C|       - run: bash novacore.rs --build
//C|         shell: bash
//C|       - uses: actions/upload-artifact@v4
//C|         with:
//C|           name: novacore-${{ runner.os }}
//C|           path: .novacore/target/release/novacore*
//C|           include-hidden-files: true
//C|   mobile-check:
//C|     runs-on: ubuntu-latest
//C|     steps:
//C|       - uses: actions/checkout@v4
//C|       - uses: actions/setup-node@v4
//C|         with:
//C|           node-version: 20
//C|       - run: |
//C|           sed -n 's/^\/\/N| \{0,1\}//p' novacore.rs > mobile.mjs
//C|           node --check mobile.mjs
#![cfg_attr(all(windows, not(debug_assertions)), windows_subsystem = "windows")]
//! Marteau Noir + L-Crow + novacore, en un seul fichier.
//!
//!   sh novacore.rs           lancer l'application
//!   sh novacore.rs --test    tests de novacore
//!   sh novacore.rs --mobile  projet Android / iOS (Node.js requis)
//!   sh novacore.rs --ci      compilation Windows / macOS / Linux sur GitHub
//!   sh novacore.rs --build   binaire : .novacore/target/release/novacore
//!
//! Sommaire : 1 interface   2 dolphin (recherche, onglets)   2 bis page web   3 moteur L-Crow
//!            4 navcore     5 bibliothèques JavaScript (en fin de fichier)


// ============================================================================
// 1. INTERFACE
// ============================================================================

/// Configuration de la fenêtre.
const CONFIG: &str = r####"{ "identifier": "com.exemple.marteaunoir", "title": "Nova", "icon": "assets/nova.png", "width": 960, "height": 640, "webview": "app/index.html", "scripts": [] }"####;

/// Page de la WebView (moteur de rendu HTML/CSS natif de Nova).
const INDEX_HTML: &str = r####"<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; img-src data: https://upload.wikimedia.org https://thumb.wikimedia.org; connect-src https://fr.wikipedia.org https://en.wikipedia.org https://fr.wiktionary.org https://www.wikidata.org">
<title>Nova</title>
<style>
  :root {
    --fond: #070B14;
    --barre: #111827;
    --carte: #161E31;
    --survol: #1E2942;
    --bord: #24304A;
    --cyan: #38BDF8;
    --cyan-clair: #7DD3FC;
    --texte: #F8FAFC;
    --corps: #CBD5E1;
    --discret: #94A3B8;
    --ambre: #F59E0B;
  }
  * { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    height: 100%;
    background: var(--fond);
    color: var(--texte);
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, Arial, sans-serif;
    -webkit-font-smoothing: antialiased;
  }
  button, input { font-family: inherit; }
  .app { display: flex; flex-direction: column; min-height: 100vh; }

  .tabs {
    height: 40px;
    background: #0B1120;
    border-bottom: 1px solid var(--bord);
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 0 12px;
    overflow-x: auto;
    scrollbar-width: none;
    flex-shrink: 0;
  }
  .tabs::-webkit-scrollbar { display: none; }
  .tab {
    display: inline-flex;
    align-items: center;
    height: 28px;
    border-radius: 8px;
    background: var(--barre);
    border: 1px solid var(--bord);
    color: var(--discret);
    font-size: 12px;
    white-space: nowrap;
    flex-shrink: 0;
    overflow: hidden;
  }
  .tab.actif {
    background: var(--carte);
    border-color: var(--cyan);
    color: var(--texte);
  }
  .tab-titre {
    background: none;
    border: 0;
    color: inherit;
    padding: 0 10px;
    height: 100%;
    cursor: pointer;
    max-width: 170px;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .tab-fermer {
    background: none;
    border: 0;
    border-left: 1px solid rgba(255,255,255,0.06);
    color: var(--discret);
    width: 24px;
    height: 100%;
    cursor: pointer;
    font-size: 14px;
    line-height: 1;
  }
  .tab-fermer:hover { color: var(--texte); background: rgba(255,255,255,0.06); }
  .tabs-spacer { flex: 1; }
  .tab-action {
    height: 28px;
    padding: 0 10px;
    border-radius: 8px;
    background: var(--barre);
    border: 1px solid var(--bord);
    color: var(--discret);
    font-size: 12px;
    cursor: pointer;
    white-space: nowrap;
    flex-shrink: 0;
  }
  .tab-action:hover { border-color: var(--cyan); color: var(--texte); }

  .page-bar {
    height: 48px;
    background: var(--barre);
    border-bottom: 1px solid var(--bord);
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 0 14px;
    flex-shrink: 0;
  }
  .btn-retour {
    height: 32px;
    padding: 0 12px;
    border-radius: 8px;
    border: 1px solid rgba(56,189,248,0.55);
    background: var(--carte);
    color: var(--texte);
    font-size: 13px;
    font-weight: 500;
    cursor: pointer;
    white-space: nowrap;
  }
  .btn-retour:hover { background: var(--survol); border-color: var(--cyan); }
  .page-url {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 12px;
    color: var(--cyan);
  }
  .page-url.msg { font-family: inherit; color: var(--ambre); }

  .header-recherche {
    position: sticky;
    top: 0;
    z-index: 20;
    background: rgba(7, 11, 20, 0.96);
    backdrop-filter: blur(8px);
    border-bottom: 1px solid var(--bord);
    padding: 14px 24px 0;
  }
  .header-ligne {
    max-width: 1120px;
    margin: 0 auto;
    display: flex;
    align-items: center;
    gap: 16px;
  }
  .brand-mini {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    background: none;
    border: 0;
    color: var(--texte);
    font-size: 19px;
    font-weight: 700;
    cursor: pointer;
    flex-shrink: 0;
    padding: 0;
  }
  .search-form {
    flex: 1;
    max-width: 680px;
    display: flex;
    align-items: center;
    height: 44px;
    background: var(--barre);
    border: 1px solid var(--bord);
    border-radius: 999px;
    padding: 0 6px 0 18px;
    transition: border-color 0.15s, box-shadow 0.15s;
  }
  .search-form:focus-within {
    border-color: var(--cyan);
    box-shadow: 0 0 0 3px rgba(56,189,248,0.14);
  }
  .search-input {
    flex: 1;
    min-width: 0;
    background: transparent;
    border: 0;
    outline: none;
    color: var(--texte);
    font-size: 15px;
  }
  .search-input::placeholder { color: rgba(148,163,184,0.72); }
  .search-icon-btn {
    width: 34px;
    height: 34px;
    border: 0;
    background: transparent;
    color: var(--discret);
    border-radius: 999px;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }
  .search-icon-btn:hover { color: var(--texte); background: var(--survol); }
  .search-submit {
    height: 34px;
    padding: 0 16px;
    margin-left: 4px;
    border: 0;
    border-radius: 999px;
    background: var(--cyan);
    color: var(--fond);
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
    white-space: nowrap;
    flex-shrink: 0;
  }
  .search-submit:hover { background: var(--cyan-clair); }

  .filtres-ligne {
    max-width: 1120px;
    margin: 10px auto 0;
    display: flex;
    align-items: center;
    gap: 20px;
    flex-wrap: wrap;
  }
  .filtres { display: flex; align-items: center; gap: 4px; }
  .filtre {
    background: none;
    border: 0;
    border-bottom: 3px solid transparent;
    color: var(--discret);
    padding: 8px 12px 10px;
    font-size: 13px;
    font-weight: 500;
    cursor: pointer;
    white-space: nowrap;
  }
  .filtre:hover { color: var(--texte); }
  .filtre.actif { color: var(--cyan); border-bottom-color: var(--cyan); }
  .url-locale {
    margin-left: auto;
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 12px;
    color: var(--cyan);
    max-width: 400px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    padding-bottom: 8px;
  }

  .accueil {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 40px 20px 80px;
    text-align: center;
  }
  .accueil h1 {
    margin: 18px 0 6px;
    font-size: 46px;
    font-weight: 700;
    letter-spacing: -0.03em;
  }
  .accueil .sous {
    margin: 0 0 28px;
    color: var(--discret);
    font-size: 15px;
  }
  .accueil .search-form {
    width: 100%;
    max-width: 620px;
    height: 52px;
    padding: 0 8px 0 22px;
  }
  .accueil .search-submit { height: 38px; padding: 0 20px; font-size: 14px; }
  .raccourcis {
    margin-top: 22px;
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 10px;
  }
  .raccourci {
    height: 36px;
    padding: 0 16px;
    border-radius: 999px;
    border: 1px solid var(--bord);
    background: var(--barre);
    color: var(--corps);
    font-size: 13px;
    cursor: pointer;
    transition: border-color 0.15s, color 0.15s, background 0.15s;
  }
  .raccourci:hover {
    border-color: var(--cyan);
    background: var(--carte);
    color: var(--texte);
  }

  .resultats-wrap {
    flex: 1;
    width: 100%;
    max-width: 1120px;
    margin: 0 auto;
    padding: 22px 24px 60px;
  }
  .msg-haut {
    margin: 0 0 14px;
    font-size: 13px;
    color: var(--ambre);
  }
  .grille {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 320px;
    gap: 28px;
    align-items: start;
  }
  .grille.seule { grid-template-columns: minmax(0, 740px); }
  @media (max-width: 900px) {
    .grille { grid-template-columns: minmax(0, 1fr); }
    .panel-droit { order: -1; }
    .url-locale { display: none; }
  }

  .apercu-card {
    background: linear-gradient(180deg, rgba(22,30,49,0.98) 0%, rgba(17,24,39,0.96) 100%);
    border: 1px solid rgba(56,189,248,0.42);
    border-left: 3px solid var(--cyan);
    border-radius: 16px;
    padding: 20px 22px;
    margin-bottom: 24px;
    cursor: pointer;
    transition: border-color 0.15s, background 0.15s;
  }
  .apercu-card:hover { border-color: var(--cyan); background: var(--survol); }
  .apercu-label {
    font-size: 12px;
    font-weight: 600;
    color: var(--cyan);
    margin: 0 0 8px;
  }
  .apercu-texte {
    margin: 0 0 12px;
    font-size: 15px;
    line-height: 1.62;
    color: var(--texte);
    user-select: text;
  }
  .apercu-texte strong, .res-extrait strong { color: #FFFFFF; font-weight: 600; }
  .apercu-source {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 12px;
    color: var(--discret);
  }
  .apercu-lien {
    color: var(--cyan);
    font-weight: 500;
    margin-left: auto;
  }

  .liste { display: flex; flex-direction: column; gap: 22px; }
  .res { cursor: pointer; padding: 2px 0; }
  .res-head {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-bottom: 4px;
  }
  .badge-dom {
    width: 26px;
    height: 26px;
    border-radius: 999px;
    background: var(--carte);
    border: 1px solid var(--bord);
    color: var(--cyan);
    font-size: 12px;
    font-weight: 700;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    text-transform: uppercase;
    flex-shrink: 0;
  }
  .res-meta { min-width: 0; }
  .res-dom { font-size: 13px; color: var(--corps); line-height: 1.25; }
  .res-chemin {
    font-size: 12px;
    color: var(--discret);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    max-width: 560px;
  }
  .res-titre {
    margin: 4px 0 4px;
    font-size: 19px;
    font-weight: 600;
    line-height: 1.3;
    color: var(--cyan);
  }
  .res:hover .res-titre { color: var(--cyan-clair); text-decoration: underline; }
  .res-extrait {
    margin: 0;
    font-size: 14px;
    line-height: 1.55;
    color: var(--corps);
    max-width: 680px;
    user-select: text;
  }

  .panel-droit {
    position: sticky;
    top: 120px;
    background: var(--barre);
    border: 1px solid var(--bord);
    border-radius: 16px;
    overflow: hidden;
    cursor: pointer;
    transition: border-color 0.15s;
  }
  .panel-droit:hover { border-color: var(--cyan); }
  .panel-img {
    display: block;
    width: 100%;
    max-height: 220px;
    object-fit: cover;
    background: var(--carte);
    border-bottom: 1px solid var(--bord);
  }
  .panel-body { padding: 16px 18px 18px; }
  .panel-dom { font-size: 12px; color: var(--discret); margin: 0 0 6px; }
  .panel-titre { font-size: 18px; font-weight: 700; color: var(--texte); margin: 0 0 8px; line-height: 1.25; }
  .panel-texte { font-size: 13px; line-height: 1.55; color: var(--corps); margin: 0 0 14px; }
  .panel-btn {
    width: 100%;
    height: 38px;
    border-radius: 10px;
    border: 1px solid rgba(56,189,248,0.45);
    background: var(--carte);
    color: var(--cyan);
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
  }
  .panel-droit:hover .panel-btn { background: var(--survol); color: var(--texte); border-color: var(--cyan); }

  .skel-card { padding: 10px 0; }
  .skel {
    height: 12px;
    border-radius: 6px;
    margin-bottom: 10px;
    background: linear-gradient(90deg, var(--carte) 25%, #23304d 50%, var(--carte) 75%);
    background-size: 200% 100%;
    animation: shimmer 1.2s infinite;
  }
  @keyframes shimmer {
    0% { background-position: 200% 0; }
    100% { background-position: -200% 0; }
  }
  .vide {
    padding: 40px 24px;
    background: var(--barre);
    border: 1px solid var(--bord);
    border-radius: 16px;
    text-align: center;
    color: var(--discret);
    font-size: 15px;
  }

  .vocal-full {
    flex: 1;
    min-height: 100vh;
    background: #000000;
    color: #FFFFFF;
    padding: 28px;
    display: flex;
    flex-direction: column;
    gap: 18px;
  }
  .vocal-center { align-items: center; justify-content: center; text-align: center; }
  .vocal-full h1 { margin: 0; font-size: 38px; }
  .vocal-full p { margin: 0; font-size: 22px; line-height: 1.45; }
  .vocal-input {
    width: 100%;
    height: 52px;
    border-radius: 10px;
    border: 2px solid #FFFFFF;
    background: #111111;
    color: #FFFFFF;
    padding: 0 16px;
    font-size: 18px;
  }
  .vocal-grid { display: flex; flex-wrap: wrap; gap: 12px; }
  .btn-jaune {
    min-width: 190px;
    height: 68px;
    padding: 0 22px;
    border: 0;
    border-radius: 12px;
    background: #FFD600;
    color: #000000;
    font-size: 20px;
    font-weight: 700;
    cursor: pointer;
  }
  .btn-jaune:active { transform: scale(0.98); }
  .vocal-dit {
    flex: 1;
    font-size: 22px;
    line-height: 1.5;
    overflow-y: auto;
    white-space: pre-wrap;
  }
</style>
</head>
<body>
<div id="root" class="app"></div>
<script src="app.js"></script>
</body>
</html>
"####;

/// Interface Nova native HTML/CSS/JS : recherche multi-source, résultats façon moteur moderne, WebView et voix.
const APP_JS: &str = r####"'use strict';

const LCrow = (() => {
    const ecouteurs = new Map();
    window.__lcrowEvent = (event, payload) => ecouteurs.get(event)?.({ event, payload });
    return {
        emit: (event, payload) => window.ipc.postMessage(JSON.stringify({ event, payload })),
        listen: (event, fn) => ecouteurs.set(event, fn)
    };
})();

const BARRE = 88;
const FILTRES = ['Tous', 'Web', 'Vidéos', 'Code'];
const RACCOURCIS = ['Wikipédia', 'YouTube', 'Amazon', 'GitHub', 'Actualités'];
const VIDEOS = ['youtube.com', 'youtu.be', 'vimeo.com', 'dailymotion.com', 'twitch.tv', 'tiktok.com'];
const CODE = ['github.com', 'gitlab.com', 'stackoverflow.com', 'stackexchange.com', 'npmjs.com',
              'crates.io', 'docs.rs', 'pypi.org', 'developer.mozilla.org'];

let prochainId = 1;
let seq = 0;
const nouvelOnglet = () => ({
    id: prochainId++,
    title: 'Nouvel onglet',
    saisie: '',
    seq: 0,
    cartes: [],
    message: '',
    page: null,
    pageEphemere: false,
    filtre: 'Tous',
    fallbackLance: false,
    chargement: false
});
let tabs = [nouvelOnglet()];
let courant = tabs[0];

const root = document.getElementById('root');
const squelette = (url = '') => ({ url, etat: 'squelette' });

const domaine = (url) => {
    try { return new URL(url).hostname.replace(/^www\./, ''); } catch (e) { return ''; }
};
const cheminPropre = (url) => {
    try {
        const u = new URL(url);
        const h = u.hostname.replace(/^www\./, '');
        const p = decodeURIComponent(u.pathname).replace(/_/g, ' ').split('/').filter(Boolean).slice(0, 3);
        return p.length ? h + ' › ' + p.join(' › ') : h;
    } catch (e) { return url || ''; }
};
const court = (t, n) => (t && t.length > n ? t.slice(0, n - 1) + '…' : (t || ''));
const urlLocale = (q) => (q ? 'nova://recherche?q=' + encodeURIComponent(q) : '');
const genre = (url) => {
    const h = domaine(url);
    const dans = (liste) => liste.some((d) => h === d || h.endsWith('.' + d));
    return dans(VIDEOS) ? 'Vidéos' : dans(CODE) ? 'Code' : 'Web';
};
const sansAccents = (s) =>
    String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const imageValide = (u) =>
    typeof u === 'string' &&
    (u.startsWith('https://upload.wikimedia.org/') || u.startsWith('https://thumb.wikimedia.org/'));

function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
}

function logoSvg(taille) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('width', String(taille));
    svg.setAttribute('height', String(taille));
    svg.setAttribute('viewBox', '0 0 100 100');
    svg.setAttribute('aria-hidden', 'true');
    const defs = document.createElementNS(ns, 'defs');
    const grad = document.createElementNS(ns, 'radialGradient');
    grad.setAttribute('id', 'nova-p-' + taille);
    grad.setAttribute('cx', '40%');
    grad.setAttribute('cy', '40%');
    grad.setAttribute('r', '60%');
    [['0%', '#38BDF8'], ['55%', '#0284C7'], ['100%', '#1E3A8A']].forEach(([off, col]) => {
        const s = document.createElementNS(ns, 'stop');
        s.setAttribute('offset', off);
        s.setAttribute('stop-color', col);
        grad.appendChild(s);
    });
    defs.appendChild(grad);
    svg.appendChild(defs);
    const back = document.createElementNS(ns, 'path');
    back.setAttribute('d', 'M 5 50 A 45 15 0 0 1 95 50');
    back.setAttribute('fill', 'none');
    back.setAttribute('stroke', '#0284C7');
    back.setAttribute('stroke-width', '4');
    back.setAttribute('stroke-linecap', 'round');
    back.setAttribute('transform', 'rotate(-23 50 50)');
    svg.appendChild(back);
    const circle = document.createElementNS(ns, 'circle');
    circle.setAttribute('cx', '50');
    circle.setAttribute('cy', '50');
    circle.setAttribute('r', '28');
    circle.setAttribute('fill', 'url(#nova-p-' + taille + ')');
    svg.appendChild(circle);
    const cut = document.createElementNS(ns, 'path');
    cut.setAttribute('d', 'M 5 50 A 45 15 0 0 0 95 50');
    cut.setAttribute('fill', 'none');
    cut.setAttribute('stroke', '#070B14');
    cut.setAttribute('stroke-width', '9');
    cut.setAttribute('stroke-linecap', 'round');
    cut.setAttribute('transform', 'rotate(-23 50 50)');
    svg.appendChild(cut);
    const front = document.createElementNS(ns, 'path');
    front.setAttribute('d', 'M 5 50 A 45 15 0 0 0 95 50');
    front.setAttribute('fill', 'none');
    front.setAttribute('stroke', '#38BDF8');
    front.setAttribute('stroke-width', '4');
    front.setAttribute('stroke-linecap', 'round');
    front.setAttribute('transform', 'rotate(-23 50 50)');
    svg.appendChild(front);
    return svg;
}

function texteSurligne(parent, texte, requete) {
    const brut = String(texte || '');
    const termes = sansAccents(requete)
        .split(/\s+/)
        .map((m) => m.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''))
        .filter((m) => m.length >= 2);
    if (!termes.length || !brut) {
        parent.textContent = brut;
        return;
    }
    const echappes = Array.from(new Set(termes)).map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    let regex;
    try { regex = new RegExp('(' + echappes.join('|') + ')', 'gi'); } catch (e) { parent.textContent = brut; return; }
    const norm = sansAccents(brut);
    if (norm.length !== brut.length) {
        parent.textContent = brut;
        return;
    }
    let idx = 0;
    let m;
    while ((m = regex.exec(norm)) !== null) {
        if (m.index > idx) parent.appendChild(document.createTextNode(brut.slice(idx, m.index)));
        const strong = document.createElement('strong');
        strong.textContent = brut.slice(m.index, m.index + m[0].length);
        parent.appendChild(strong);
        idx = m.index + m[0].length;
    }
    if (idx < brut.length) parent.appendChild(document.createTextNode(brut.slice(idx)));
}

function ouvrirPage(tab, url, ephemere = false) {
    tab.page = url;
    tab.pageEphemere = ephemere;
    tab.message = '';
    LCrow.emit(ephemere ? 'open-search' : 'open-url', { tabId: tab.id, url, top: BARRE });
    render();
}
function masquerPage() {
    if (courant.page) LCrow.emit('close-page', { tabId: courant.id });
}
function retour() {
    masquerPage();
    courant.page = null;
    courant.pageEphemere = false;
    render();
}

function choisir(tab) {
    if (tab === courant) return;
    masquerPage();
    courant = tab;
    if (tab.page) ouvrirPage(tab, tab.page, !!tab.pageEphemere);
    render();
}
function creer() {
    const tab = nouvelOnglet();
    tabs.push(tab);
    choisir(tab);
}
function fermer(tab) {
    const actif = tab === courant;
    if (actif) masquerPage();
    LCrow.emit('close-tab', { tabId: tab.id });
    const i = tabs.indexOf(tab);
    tabs.splice(i, 1);
    if (!tabs.length) tabs.push(nouvelOnglet());
    if (actif) {
        courant = tabs[Math.min(i, tabs.length - 1)];
        if (courant.page) ouvrirPage(courant, courant.page, !!courant.pageEphemere);
    }
    render();
}

async function chercherDirectWebView(tab, query, mySeq) {
    const q = encodeURIComponent(query.trim());
    const reqNorm = sansAccents(query.trim());
    const termes = reqNorm.split(/\s+/).filter((m) => m.length >= 2);
    const bonusTitre = (titre) => {
        const t = sansAccents(titre.trim());
        if (reqNorm && t === reqNorm) return 45;
        if (reqNorm && t.startsWith(reqNorm)) return 28;
        if (termes.length && termes.every((m) => t.includes(m))) return 22;
        return 0;
    };
    const sources = [
        { api: `https://fr.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${q}&gsrlimit=5&prop=extracts|pageimages|info&exintro=1&explaintext=1&exchars=300&piprop=thumbnail&pithumbsize=320&inprop=url&format=json&origin=*`, base: 'https://fr.wikipedia.org/wiki/', scoreBase: 56 },
        { api: `https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${q}&gsrlimit=4&prop=extracts|pageimages|info&exintro=1&explaintext=1&exchars=300&piprop=thumbnail&pithumbsize=320&inprop=url&format=json&origin=*`, base: 'https://en.wikipedia.org/wiki/', scoreBase: 50 },
        { api: `https://fr.wiktionary.org/w/api.php?action=query&generator=search&gsrsearch=${q}&gsrlimit=3&prop=extracts|info&exintro=1&explaintext=1&exchars=260&inprop=url&format=json&origin=*`, base: 'https://fr.wiktionary.org/wiki/', scoreBase: 48 },
        { api: `https://www.wikidata.org/w/api.php?action=wbsearchentities&search=${q}&language=fr&limit=3&format=json&origin=*`, base: 'https://www.wikidata.org/entity/', scoreBase: 42 }
    ];
    const bruts = [];
    const vus = new Set();
    for (let i = 0; i < sources.length; i++) {
        if (tab.seq !== mySeq) return;
        if (i >= 2 && bruts.length >= 6) break;
        const src = sources[i];
        try {
            const r = await fetch(src.api);
            if (!r.ok) continue;
            const data = await r.json();
            if (data?.query?.pages) {
                const pages = Object.values(data.query.pages).sort((a, b) => (a.index || 99) - (b.index || 99));
                pages.forEach((p, idx) => {
                    const titre = String(p?.title || '').trim();
                    if (!titre) return;
                    const url = p.canonicalurl || p.fullurl || (src.base + encodeURIComponent(titre.replace(/ /g, '_')));
                    if (vus.has(url)) return;
                    vus.add(url);
                    const apercu = String(p.extract || '').replace(/\s+/g, ' ').trim() || `Consulter « ${titre} ».`;
                    const image = p?.thumbnail?.source || '';
                    const score = Math.min(99, Math.max(10, src.scoreBase - idx * 3) + bonusTitre(titre));
                    bruts.push({ etat: 'recu', url, titre, apercu, texte: apercu, image, score, incomplet: false });
                });
            } else if (Array.isArray(data?.search)) {
                data.search.forEach((it, idx) => {
                    const titre = String(it?.label || '').trim();
                    const rawUrl = String(it?.concepturi || it?.url || '');
                    const url = rawUrl.startsWith('//') ? 'https:' + rawUrl : rawUrl.replace(/^http:\/\//, 'https://');
                    if (!titre || !url || vus.has(url)) return;
                    vus.add(url);
                    const apercu = String(it?.description || '').trim() || `Fiche d’information sur « ${titre} ».`;
                    const score = Math.min(99, Math.max(10, src.scoreBase - idx * 3) + bonusTitre(titre));
                    bruts.push({ etat: 'recu', url, titre, apercu, texte: apercu, image: '', score, incomplet: false });
                });
            }
        } catch (e) {}
    }
    if (tab.seq !== mySeq) return;
    bruts.sort((a, b) => (b.score || 0) - (a.score || 0));
    tab.cartes = bruts.slice(0, 8).map((c, id) => ({ ...c, id }));
    tab.chargement = false;
    tab.message = tab.cartes.length ? '' : 'Aucun résultat.';
    annoncer(tab);
    render();
}

function chercher(texte) {
    const query = String(texte || '').trim();
    if (!query) return;
    masquerPage();
    courant.page = null;
    courant.pageEphemere = false;
    courant.seq = ++seq;
    courant.title = query;
    courant.saisie = query;
    courant.filtre = 'Tous';
    courant.message = '';
    courant.fallbackLance = false;
    courant.chargement = true;
    courant.cartes = [squelette(), squelette(), squelette(), squelette()];
    LCrow.emit('search', { tabId: courant.id, query, seq: courant.seq });
    if (mode === 'vocal') { bip(440); dire('Recherche de ' + query + '.'); }
    render();
}

LCrow.listen('search-result', ({ payload: m }) => {
    const tab = tabs.find((t) => t.id === m.tabId);
    if (!tab || m.seq !== tab.seq) return;
    if (m.type === 'cibles') {
        tab.cartes = (m.urls || []).map(squelette);
    } else if (m.type === 'carte') {
        tab.cartes[m.id] = m;
    } else if (m.type === 'fin') {
        tab.cartes = tab.cartes.map((c) => (c.etat === 'squelette' ? { ...c, etat: 'indisponible' } : c));
        const valides = tab.cartes.filter((c) => c.etat === 'recu' || c.etat === 'acces_direct');
        if (!valides.length && !tab.fallbackLance) {
            tab.fallbackLance = true;
            tab.chargement = true;
            chercherDirectWebView(tab, tab.saisie, m.seq);
            render();
            return;
        }
        tab.chargement = false;
        tab.message = !tab.cartes.length ? (m.erreur || 'Aucun résultat.') : (m.erreur || '');
        annoncer(tab);
    }
    render();
});

LCrow.listen('page-state', ({ payload: m }) => {
    const tab = tabs.find((t) => t.id === m.tabId);
    if (!tab) return;
    if (m.etat === 'erreur') tab.page = null;
    tab.message = m.message || '';
    render();
});

function filtrees() {
    return courant.cartes
        .filter((c) => c && (courant.filtre === 'Tous' || (!c.url ? c.etat === 'squelette' : genre(c.url) === courant.filtre)))
        .slice()
        .sort((a, b) => (b.score || 0) - (a.score || 0));
}

const QUESTION = 'Bienvenue. Souhaitez-vous activer la navigation vocale complète, ou préférez-vous continuer manuellement ?';
let mode = null;
try { mode = localStorage.getItem('nova_mode'); } catch (e) {}
let lu = -1, dernier = '', tour = 0, parle = false, audio;
const synth = window.speechSynthesis;
const micro = (actif, enParole = false) => LCrow.emit('micro', { actif, parle: enParole });
function taire() { tour++; synth?.cancel(); parle = false; micro(mode !== 'manuel'); }

function dire(t) {
    taire();
    dernier = t;
    render();
    if (!synth || !window.SpeechSynthesisUtterance) {
        micro(mode !== 'manuel', false);
        return;
    }
    const moi = tour;
    const morceaux = String(t).replace(/\s+/g, ' ').match(/.{1,180}(?: |$)|.{1,180}/g) || [];
    const voix = synth.getVoices().find((v) => v.lang.startsWith('fr') && v.localService);
    parle = true; micro(true, true);
    const fini = () => { if (moi === tour) { parle = false; micro(mode !== 'manuel'); } };
    setTimeout(fini, 3000 + String(t).length * 90);
    morceaux.forEach((m, i) => {
        const u = new SpeechSynthesisUtterance(m);
        u.lang = 'fr-FR'; if (voix) u.voice = voix;
        u.onerror = fini; if (i === morceaux.length - 1) u.onend = fini;
        synth.speak(u);
    });
}
function bip(...notes) {
    try {
        audio = audio || new AudioContext();
        notes.forEach((f, i) => {
            const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * 0.12;
            o.frequency.value = f; g.gain.value = 0.08;
            o.connect(g).connect(audio.destination); o.start(t); o.stop(t + 0.09);
        });
    } catch (e) {}
}
function choisirMode(m) {
    mode = m; lu = -1; taire();
    try { localStorage.setItem('nova_mode', m); } catch (e) {}
    if (m === 'vocal') {
        masquerPage(); courant.page = null;
        dire('Mode vocal activé. Dites « cherche », suivi de votre demande, ou « aide ».');
    }
    render();
}
function cartesTriees() {
    return courant.cartes.filter((c) => c && c.url).slice().sort((a, b) => (b.score || 0) - (a.score || 0));
}
function lireCarte(i, complet = false) {
    const liste = cartesTriees();
    if (!liste.length) return dire('Aucun résultat à lire pour le moment.');
    lu = Math.max(0, Math.min(i, liste.length - 1));
    const c = liste[lu];
    const debut = `Résultat ${lu + 1} sur ${liste.length}, ${domaine(c.url)}. `;
    if (c.etat === 'squelette') return dire(debut + 'Il charge encore.');
    if (c.etat !== 'recu') return dire(debut + 'Dites « voir » pour ouvrir la page.');
    const suite = c.incomplet ? ' Dites « voir » pour ouvrir la page.' : '';
    dire(debut + (c.titre || '') + '. ' + (complet ? c.texte || c.apercu : c.apercu) + suite);
}
function voirCourant() {
    const liste = cartesTriees();
    const cible = lu >= 0 && liste[lu] ? liste[lu].url : liste[0]?.url;
    if (!cible) return dire('Aucune page à ouvrir.');
    choisirMode('manuel');
    ouvrirPage(courant, cible, false);
}
function toutEffacer() {
    masquerPage();
    tabs.forEach((t) => LCrow.emit('close-tab', { tabId: t.id }));
    tabs = [nouvelOnglet()]; courant = tabs[0]; lu = -1;
    taire(); dernier = '';
    LCrow.emit('purge-all', {});
    render();
}
function annoncer(tab) {
    if (mode !== 'vocal' || tab !== courant) return;
    bip(660, 880); lu = -1;
    const n = tab.cartes.filter((c) => c && c.etat === 'recu').length;
    if (n) dire(`${n} résultats prêts. Dites « lis le premier résultat ».`);
    else dire(tab.message || 'Aucun résultat.');
}
function commande(brut) {
    const t = String(brut).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[.!?,]/g, '').trim();
    if (mode === null) {
        if (/\b(manuel|manuellement|non)\b/.test(t)) choisirMode('manuel');
        else if (/\b(oui|vocale?)\b/.test(t)) choisirMode('vocal');
        return;
    }
    if (mode !== 'vocal') return;
    const r = String(brut).trim().match(/^(?:re)?chercher?[\s,:.;…-]+(.+)/i);
    if (r) return chercher(r[1]);
    if (/efface tout|ferme et efface/.test(t)) return toutEffacer();
    if (/onglet/.test(t)) { creer(); lu = -1; return dire('Nouvel onglet ouvert.'); }
    if (/retour/.test(t)) { retour(); return dire('Retour aux résultats.'); }
    if (/^(voir|ouvre|ouvrir)\b/.test(t)) return voirCourant();
    if (/premier/.test(t)) return lireCarte(0, true);
    if (/suivant/.test(t)) return lireCarte(lu + 1);
    if (/precedent/.test(t)) return lireCarte(lu - 1);
    if (/^(lis|lire)\b/.test(t)) return lireCarte(Math.max(lu, 0), true);
    if (/repete/.test(t)) return dire(dernier);
    if (/stop|tais/.test(t)) return taire();
    if (/manuel/.test(t)) return choisirMode('manuel');
    dire((t === 'aide' ? '' : 'Je n’ai pas compris. ') + 'Vous pouvez dire : cherche, lis, suivant, précédent, voir, répète, nouvel onglet, retour, ferme et efface tout, ou manuel.');
}
LCrow.listen('voix', ({ payload }) => {
    const t = String(payload?.texte || '');
    if (!parle || /^(stop|tais-toi)\.?$/i.test(t.trim())) commande(t);
});
LCrow.listen('voix-etat', ({ payload }) => {
    if (payload?.dire) return dire(payload.message);
    dernier = courant.message = payload?.message || '';
    render();
});
window.addEventListener?.('keydown', (e) => {
    if (mode === null && e.key.toLowerCase() === 'v') choisirMode('vocal');
    else if (e.key === 'Escape') { if (mode === null) choisirMode('manuel'); else taire(); }
});

function buildSearchForm(placeholder, withSubmit = true) {
    const form = el('form', 'search-form');
    form.setAttribute('role', 'search');
    const input = el('input', 'search-input');
    input.type = 'search';
    input.value = courant.saisie;
    input.placeholder = placeholder;
    input.setAttribute('aria-label', 'Recherche Nova');
    input.addEventListener('input', () => { courant.saisie = input.value; });
    form.appendChild(input);

    const clearBtn = el('button', 'search-icon-btn', '×');
    clearBtn.type = 'button';
    clearBtn.title = 'Effacer';
    clearBtn.style.fontSize = '18px';
    clearBtn.style.display = courant.saisie ? 'inline-flex' : 'none';
    input.addEventListener('input', () => {
        clearBtn.style.display = input.value ? 'inline-flex' : 'none';
    });
    clearBtn.addEventListener('click', () => {
        courant.saisie = '';
        input.value = '';
        clearBtn.style.display = 'none';
        input.focus();
    });
    form.appendChild(clearBtn);

    const micBtn = el('button', 'search-icon-btn', '🎙');
    micBtn.type = 'button';
    micBtn.title = 'Mode vocal';
    micBtn.addEventListener('click', () => choisirMode('vocal'));
    form.appendChild(micBtn);

    if (withSubmit) {
        const sub = el('button', 'search-submit', 'Rechercher');
        sub.type = 'submit';
        form.appendChild(sub);
    }
    form.addEventListener('submit', (e) => {
        e.preventDefault();
        chercher(input.value);
    });
    return { form, input };
}

function buildTabsBar() {
    const bar = el('div', 'tabs');
    tabs.forEach((t) => {
        const item = el('div', 'tab' + (t === courant ? ' actif' : ''));
        const titre = el('button', 'tab-titre', court(t.title, 22));
        titre.type = 'button';
        titre.addEventListener('click', () => choisir(t));
        const x = el('button', 'tab-fermer', '×');
        x.type = 'button';
        x.title = 'Fermer';
        x.addEventListener('click', () => fermer(t));
        item.append(titre, x);
        bar.appendChild(item);
    });
    const plus = el('button', 'tab-action', '+');
    plus.type = 'button';
    plus.title = 'Nouvel onglet';
    plus.addEventListener('click', creer);
    bar.appendChild(plus);
    bar.appendChild(el('div', 'tabs-spacer'));
    const vocal = el('button', 'tab-action', 'Mode vocal');
    vocal.type = 'button';
    vocal.addEventListener('click', () => choisirMode('vocal'));
    const effacer = el('button', 'tab-action', 'Tout effacer');
    effacer.type = 'button';
    effacer.addEventListener('click', toutEffacer);
    bar.append(vocal, effacer);
    return bar;
}

function buildResultItem(c) {
    const dom = domaine(c.url) || 'web';
    const card = el('article', 'res');
    const head = el('div', 'res-head');
    head.appendChild(el('span', 'badge-dom', dom[0] || 'N'));
    const meta = el('div', 'res-meta');
    meta.appendChild(el('div', 'res-dom', dom));
    meta.appendChild(el('div', 'res-chemin', cheminPropre(c.url)));
    head.appendChild(meta);
    card.appendChild(head);
    card.appendChild(el('h3', 'res-titre', c.titre || dom));
    if (c.apercu) {
        const p = el('p', 'res-extrait');
        texteSurligne(p, court(c.apercu, 260), courant.saisie);
        card.appendChild(p);
    } else if (c.raison) {
        card.appendChild(el('p', 'res-extrait', c.raison));
    }
    card.addEventListener('click', () => ouvrirPage(courant, c.url));
    return card;
}

function renderBienvenue() {
    const wrap = el('div', 'vocal-full vocal-center');
    wrap.appendChild(el('h1', '', 'Bienvenue'));
    wrap.appendChild(el('p', '', 'Voulez-vous la navigation vocale complète ?'));
    const btn = el('button', 'btn-jaune', 'Activer la voix');
    btn.type = 'button';
    btn.addEventListener('click', (e) => { e.stopPropagation(); choisirMode('vocal'); });
    wrap.appendChild(btn);
    wrap.appendChild(el('p', '', 'Touchez ailleurs pour continuer manuellement.'));
    wrap.addEventListener('click', () => choisirMode('manuel'));
    root.replaceChildren(wrap);
}

function renderVocal() {
    const wrap = el('div', 'vocal-full');
    wrap.appendChild(el('h1', '', 'Mode vocal'));
    const input = el('input', 'vocal-input');
    input.type = 'search';
    input.value = courant.saisie;
    input.placeholder = 'Ou tapez votre recherche, puis Entrée';
    input.addEventListener('input', () => { courant.saisie = input.value; });
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') chercher(input.value); });
    wrap.appendChild(input);
    const grid = el('div', 'vocal-grid');
    [
        ['Lire', () => lireCarte(Math.max(lu, 0), true)],
        ['Suivant', () => lireCarte(lu + 1)],
        ['Précédent', () => lireCarte(lu - 1)],
        ['Voir la page', voirCourant],
        ['Nouvel onglet', () => { creer(); lu = -1; dire('Nouvel onglet ouvert.'); }],
        ['Retour', () => { retour(); dire('Retour aux résultats.'); }],
        ['Tout effacer', toutEffacer],
        ['Stop', taire],
        ['Mode manuel', () => choisirMode('manuel')]
    ].forEach(([label, fn]) => {
        const b = el('button', 'btn-jaune', label);
        b.type = 'button';
        b.addEventListener('click', fn);
        grid.appendChild(b);
    });
    wrap.appendChild(grid);
    wrap.appendChild(el('div', 'vocal-dit', dernier));
    root.replaceChildren(wrap);
}

function renderClassique() {
    const actif = document.activeElement;
    const garderFocus = actif && actif.classList && actif.classList.contains('search-input');
    const pos = garderFocus ? actif.selectionStart : null;

    const nodes = [buildTabsBar()];

    if (courant.page) {
        const pb = el('div', 'page-bar');
        const ret = el('button', 'btn-retour', '← Résultats');
        ret.type = 'button';
        ret.addEventListener('click', retour);
        const urlSpan = el('span', 'page-url' + (courant.message ? ' msg' : ''), courant.message || courant.page);
        const clear = el('button', 'tab-action', 'Tout effacer');
        clear.type = 'button';
        clear.addEventListener('click', toutEffacer);
        pb.append(ret, urlSpan, clear);
        nodes.push(pb);
        root.replaceChildren(...nodes);
        return;
    }

    if (!courant.cartes.length && !courant.message) {
        const acc = el('main', 'accueil');
        acc.appendChild(logoSvg(88));
        acc.appendChild(el('h1', '', 'Nova'));
        acc.appendChild(el('p', 'sous', 'Recherche web rapide et locale'));
        const { form, input } = buildSearchForm('Rechercher ou saisir une adresse…', true);
        acc.appendChild(form);
        const r = el('div', 'raccourcis');
        RACCOURCIS.forEach((nom) => {
            const b = el('button', 'raccourci', nom);
            b.type = 'button';
            b.addEventListener('click', () => chercher(nom));
            r.appendChild(b);
        });
        acc.appendChild(r);
        nodes.push(acc);
        root.replaceChildren(...nodes);
        if (garderFocus) {
            input.focus();
            if (pos !== null) try { input.setSelectionRange(pos, pos); } catch (e) {}
        }
        return;
    }

    const header = el('header', 'header-recherche');
    const hl = el('div', 'header-ligne');
    const brand = el('button', 'brand-mini');
    brand.type = 'button';
    brand.append(logoSvg(30), document.createTextNode('Nova'));
    brand.addEventListener('click', () => {
        courant.cartes = [];
        courant.message = '';
        courant.saisie = '';
        courant.title = 'Nouvel onglet';
        render();
    });
    const { form, input } = buildSearchForm('Rechercher…', true);
    hl.append(brand, form);
    header.appendChild(hl);

    const fl = el('div', 'filtres-ligne');
    const filtres = el('div', 'filtres');
    FILTRES.forEach((f) => {
        const b = el('button', 'filtre' + (courant.filtre === f ? ' actif' : ''), f);
        b.type = 'button';
        b.addEventListener('click', () => { courant.filtre = f; render(); });
        filtres.appendChild(b);
    });
    fl.appendChild(filtres);
    if (courant.saisie) fl.appendChild(el('span', 'url-locale', urlLocale(courant.saisie)));
    header.appendChild(fl);
    nodes.push(header);

    const wrap = el('main', 'resultats-wrap');
    if (courant.message) wrap.appendChild(el('p', 'msg-haut', courant.message));

    const liste = filtrees();
    const recues = liste.filter((c) => c.etat === 'recu');
    const squelettes = liste.some((c) => c.etat === 'squelette');
    const vedette = recues[0] || null;
    const panelSource = recues.find((c) => imageValide(c.image)) || vedette;

    if (!liste.length) {
        wrap.appendChild(el('div', 'vide', courant.cartes.length ? `Aucun résultat dans « ${courant.filtre} ».` : 'Aucun résultat.'));
    } else if (squelettes && !recues.length && !liste.some((c) => c.etat === 'acces_direct')) {
        const col = el('div', 'grille seule');
        const box = el('div', 'liste');
        for (let i = 0; i < 4; i++) {
            const sk = el('div', 'skel-card');
            [160, 320, 480, 390].forEach((w) => {
                const line = el('div', 'skel');
                line.style.width = w + 'px';
                line.style.maxWidth = '100%';
                sk.appendChild(line);
            });
            box.appendChild(sk);
        }
        col.appendChild(box);
        wrap.appendChild(col);
    } else {
        const afficherPanel = !!panelSource && liste.length >= 2;
        const grille = el('div', 'grille' + (afficherPanel ? '' : ' seule'));
        const colG = el('div');

        if (vedette && vedette.apercu) {
            const ap = el('section', 'apercu-card');
            ap.appendChild(el('p', 'apercu-label', 'Aperçu'));
            const p = el('p', 'apercu-texte');
            texteSurligne(p, court(vedette.apercu, 320), courant.saisie);
            ap.appendChild(p);
            const src = el('div', 'apercu-source');
            src.appendChild(el('span', 'badge-dom', (domaine(vedette.url)[0] || 'N')));
            src.appendChild(el('span', '', vedette.titre + ' · ' + domaine(vedette.url)));
            src.appendChild(el('span', 'apercu-lien', 'Ouvrir →'));
            ap.appendChild(src);
            ap.addEventListener('click', () => ouvrirPage(courant, vedette.url));
            colG.appendChild(ap);
        }

        const listEl = el('div', 'liste');
        const restantes = liste.filter((c) => c.etat !== 'squelette');
        restantes.forEach((c) => {
            if (!c.url) return;
            listEl.appendChild(buildResultItem(c));
        });
        colG.appendChild(listEl);
        grille.appendChild(colG);

        if (afficherPanel && panelSource) {
            const aside = el('aside', 'panel-droit');
            if (imageValide(panelSource.image)) {
                const img = document.createElement('img');
                img.className = 'panel-img';
                img.src = panelSource.image;
                img.alt = panelSource.titre || '';
                img.setAttribute('referrerpolicy', 'no-referrer');
                img.addEventListener('error', () => img.remove());
                aside.appendChild(img);
            }
            const body = el('div', 'panel-body');
            body.appendChild(el('p', 'panel-dom', domaine(panelSource.url)));
            body.appendChild(el('h2', 'panel-titre', panelSource.titre || domaine(panelSource.url)));
            if (panelSource.apercu) {
                body.appendChild(el('p', 'panel-texte', court(panelSource.apercu, 280)));
            }
            const btn = el('button', 'panel-btn', 'Ouvrir la page');
            btn.type = 'button';
            body.appendChild(btn);
            aside.appendChild(body);
            aside.addEventListener('click', () => ouvrirPage(courant, panelSource.url));
            grille.appendChild(aside);
        }

        wrap.appendChild(grille);
    }

    nodes.push(wrap);
    root.replaceChildren(...nodes);
    if (garderFocus) {
        input.focus();
        if (pos !== null) try { input.setSelectionRange(pos, pos); } catch (e) {}
    }
}

function render() {
    if (mode === null) renderBienvenue();
    else if (mode === 'vocal') renderVocal();
    else renderClassique();
}

render();
if (mode === null) dire(QUESTION);
else if (mode === 'vocal') dire('Mode vocal actif.');
"####;

/// Fichiers servis à la WebView.
const FICHIERS: &[(&str, &[u8])] = &[
    ("app/index.html", INDEX_HTML.as_bytes()),
    ("app/app.js", APP_JS.as_bytes()),
    ("app/marteau_noir_v8.js", MARTEAU_NOIR.as_bytes()),
];

// ============================================================================
// 2 ter. VOIX : micro (cpal) et reconnaissance locale (whisper.cpp), rien sur disque ni sur le réseau
// ============================================================================

mod voix {
use crate::UserEvent;
use cpal::traits::{DeviceTrait, HostTrait, StreamTrait};
use serde_json::{json, Value};
use std::sync::mpsc::{self, Receiver, Sender};
use std::sync::OnceLock;
use std::time::Duration;
use whisper_rs::{FullParams, SamplingStrategy, WhisperContext, WhisperContextParameters};
use winit::event_loop::EventLoopProxy;

const SEUIL: f32 = 0.015; // volume à partir duquel on considère que quelqu'un parle
const MODELE_URL: &str = "https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-base.bin";
const TAILLE_MIN_MODELE: u64 = 100_000_000;

pub fn micro(proxy: &EventLoopProxy<UserEvent>, p: &Value) {
    static FIL: OnceLock<Sender<(bool, bool)>> = OnceLock::new();
    let actif = p["actif"].as_bool().unwrap_or(false);
    let parle = p["parle"].as_bool().unwrap_or(false);
    if !actif && FIL.get().is_none() {
        return; // mode manuel : le modèle n'est même pas chargé
    }
    let fil = FIL.get_or_init(|| {
        let (tx, rx) = mpsc::channel();
        let proxy = proxy.clone();
        std::thread::spawn(move || {
            if let Err(e) = ecouter(&proxy, rx) {
                eprintln!("[Nova] voix : {e}");
                let _ = proxy.send_event(UserEvent::Message("voix-etat".into(), json!({ "message": e })));
            }
        });
        tx
    });
    let _ = fil.send((actif, parle));
}

fn telecharger_modele(proxy: &EventLoopProxy<UserEvent>, dest: &std::path::Path) -> Result<(), String> {
    let _ = proxy.send_event(UserEvent::Message(
        "voix-etat".into(),
        json!({ "message": "Nova télécharge son module vocal local (ggml-base.bin). Patientez.", "dire": true }),
    ));
    if let Some(parent) = dest.parent() {
        std::fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    let partiel = dest.with_extension("partiel");
    let agent: ureq::Agent = ureq::Agent::config_builder()
        .timeout_global(Some(Duration::from_secs(300)))
        .build()
        .into();
    let req = ureq::http::Request::builder()
        .method("GET")
        .uri(MODELE_URL)
        .body(())
        .map_err(|e| e.to_string())?;
    let mut res = agent.run(req).map_err(|e| format!("Téléchargement impossible : {e}"))?;
    if !res.status().is_success() {
        return Err(format!("Téléchargement refusé (HTTP {}).", res.status().as_u16()));
    }
    let octets = res
        .body_mut()
        .with_config()
        .limit(250 * 1024 * 1024)
        .read_to_vec()
        .map_err(|e| format!("Téléchargement interrompu : {e}"))?;
    if (octets.len() as u64) < TAILLE_MIN_MODELE || !octets.starts_with(b"lmgg") {
        return Err("Modèle vocal téléchargé invalide ou incomplet.".into());
    }
    if let Err(e) = std::fs::write(&partiel, &octets) {
        let _ = std::fs::remove_file(&partiel);
        return Err(e.to_string());
    }
    if let Err(e) = std::fs::rename(&partiel, dest) {
        let _ = std::fs::remove_file(&partiel);
        return Err(e.to_string());
    }
    let _ = proxy.send_event(UserEvent::Message(
        "voix-etat".into(),
        json!({ "message": "Voix prête. Dites « oui » ou « manuel ».", "dire": true }),
    ));
    Ok(())
}

fn reechantillonner_16k(son: &[f32], taux: usize) -> Vec<f32> {
    if son.is_empty() || taux == 0 {
        return vec![0.0; 17_600];
    }
    if taux == 16_000 {
        let mut sortie = son.to_vec();
        sortie.resize(sortie.len().max(17_600), 0.0);
        return sortie;
    }
    let cible = (son.len() as u64 * 16_000 / taux as u64) as usize;
    let dernier = son.len() - 1;
    let mut sortie: Vec<f32> = (0..cible)
        .map(|i| {
            let pos = i as f64 * taux as f64 / 16_000.0;
            let idx = (pos.floor() as usize).min(dernier);
            let frac = (pos - idx as f64) as f32;
            let a = son[idx];
            let b = son[(idx + 1).min(dernier)];
            a + (b - a) * frac
        })
        .collect();
    sortie.resize(sortie.len().max(17_600), 0.0); // whisper veut au moins une seconde
    sortie
}

fn ouvrir(tx: Sender<Vec<f32>>) -> Result<(cpal::Stream, usize), String> {
    let micro = cpal::default_host().default_input_device().ok_or("Aucun micro détecté.")?;
    let conf = micro.default_input_config().map_err(|e| e.to_string())?;
    let (format, canaux, taux) = (conf.sample_format(), conf.channels() as usize, conf.sample_rate().0 as usize);
    let conf: cpal::StreamConfig = conf.into();
    let erreur = |e| eprintln!("[Nova] micro : {e}");
    macro_rules! flux {
        ($t:ty, $f:expr) => {
            micro.build_input_stream(&conf, move |d: &[$t], _: &_| {
                let _ = tx.send(d.chunks(canaux).map(|c| $f(c[0])).collect());
            }, erreur, None)
        };
    }
    let flux = match format {
        cpal::SampleFormat::F32 => flux!(f32, |x: f32| x),
        cpal::SampleFormat::I16 => flux!(i16, |x: i16| x as f32 / 32768.0),
        cpal::SampleFormat::U16 => flux!(u16, |x: u16| (x as f32 - 32768.0) / 32768.0),
        f => return Err(format!("Format de micro non géré : {f:?}")),
    }
    .map_err(|e| e.to_string())?;
    flux.play().map_err(|e| e.to_string())?;
    Ok((flux, taux))
}

fn ecouter(proxy: &EventLoopProxy<UserEvent>, ordres: Receiver<(bool, bool)>) -> Result<(), String> {
    let env_modele = std::env::var_os("NOVA_MODELE").map(std::path::PathBuf::from);
    let personnalise = env_modele.is_some();
    let modele = env_modele
        .unwrap_or_else(|| dirs::data_dir().unwrap_or_default().join("nova").join("ggml-base.bin"));
    if !modele.is_file() {
        if personnalise {
            return Err(format!("Modèle vocal absent : {}", modele.display()));
        }
        telecharger_modele(proxy, &modele)?;
    }
    let chemin = modele.to_str().ok_or("Chemin du modèle illisible.")?;
    let ctx = WhisperContext::new_with_params(chemin, WhisperContextParameters::default()).map_err(|e| e.to_string())?;
    let mut etat = ctx.create_state().map_err(|e| e.to_string())?;
    let (tx, rx) = mpsc::channel::<Vec<f32>>();
    let mut flux: Option<(cpal::Stream, usize)> = None;
    let (mut parle, mut phrase, mut avant, mut silence) = (false, Vec::<f32>::new(), None::<Vec<f32>>, 0);
    loop {
        while let Ok((actif, p)) = ordres.try_recv() {
            if p != parle {
                phrase.clear();
                silence = 0;
            }
            parle = p;
            if !actif {
                flux = None; // le micro est réellement fermé
                phrase.clear();
                avant = None;
                while rx.try_recv().is_ok() {}
            } else if flux.is_none() {
                flux = Some(ouvrir(tx.clone())?);
            }
        }
        let Ok(bloc) = rx.recv_timeout(Duration::from_millis(50)) else { continue };
        let Some(taux) = flux.as_ref().map(|f| f.1) else { continue };
        let force = (bloc.iter().map(|x| x * x).sum::<f32>() / bloc.len().max(1) as f32).sqrt();
        if force > SEUIL {
            if phrase.is_empty() {
                if let Some(prev) = avant.take() {
                    phrase.extend_from_slice(&prev); // préserve l'attaque du premier mot
                }
            }
            silence = 0;
        } else if phrase.is_empty() {
            avant = Some(bloc);
            continue;
        } else {
            silence += bloc.len();
        }
        phrase.extend_from_slice(&bloc);
        if silence < taux * 6 / 10 && phrase.len() < taux * 10 {
            continue;
        }
        let son = std::mem::take(&mut phrase);
        silence = 0;
        if parle && son.len() > taux * 2 {
            continue; // pendant que Nova parle, seuls les mots courts comptent
        }
        let court = reechantillonner_16k(&son, taux);
        let mut params = FullParams::new(SamplingStrategy::Greedy { best_of: 1 });
        params.set_language(Some("fr"));
        params.set_initial_prompt("Aide. Cherche. Lis. Suivant. Précédent. Voir. Répète. Retour. Stop. Ferme et efface tout.");
        params.set_no_context(true);
        params.set_print_progress(false);
        params.set_print_realtime(false);
        params.set_print_special(false);
        params.set_print_timestamps(false);
        etat.full(params, &court).map_err(|e| e.to_string())?;
        let mut texte = String::new();
        for i in 0..etat.full_n_segments() {
            if let Some(Ok(t)) = etat.get_segment(i).map(|s| s.to_str_lossy()) {
                texte.push_str(&t);
            }
        }
        let texte = texte.trim();
        if texte.starts_with(['[', '(', '*']) {
            continue; // bruits annotés par whisper
        }
        let texte = texte.trim_matches(|c: char| !c.is_alphanumeric());
        if texte.is_empty() || (parle && !["stop", "tais-toi"].contains(&texte.to_lowercase().as_str())) {
            continue;
        }
        let _ = proxy.send_event(UserEvent::Message("voix".into(), json!({ "texte": texte })));
    }
}
}

// ============================================================================
// 2. RECHERCHE : interface <-> navcore
// ============================================================================

mod dolphin {
//! Recherche : reçoit « search » de l'interface et renvoie les résultats à Nova.
use crate::engine_bridge;
use crate::net_guard;
use crate::recherche::{self, Evenement, Issue};
use crate::robot1_resolver;
use crate::tab_session::{AutorisationVisuelle, Onglet};
use crate::UserEvent;
use serde_json::{json, Value};
use std::collections::HashMap;
use std::sync::{Arc, Mutex, MutexGuard, OnceLock};
use tokio::runtime::Runtime;
use winit::event_loop::EventLoopProxy;

/// Reçoit chaque emit() du JS et les messages autorisés de la page.
pub fn on_event(proxy: &EventLoopProxy<UserEvent>, name: &str, payload: &Value) {
    match name {
        "search" => chercher(proxy.clone(), payload),
        "open-url" => ouvrir_url(proxy, payload, false),
        "open-search" => ouvrir_url(proxy, payload, true),
        "close-page" => {
            let _ = proxy.send_event(UserEvent::Page(Commande::Fermer));
        }
        "close-tab" => fermer_onglet(payload),
        "micro" => crate::voix::micro(proxy, payload),
        "purge-all" => {
            onglets().clear();
            cache().clear();
            let _ = proxy.send_event(UserEvent::Page(Commande::Purger));
        }
        "ping-backend" => {
            let _ = proxy.send_event(UserEvent::Message("pong-backend".into(), payload.clone()));
        }
        _ => {}
    }
}

/// Un seul fil asynchrone : les recherches démarrent dans l'ordre où elles sont
/// lancées, donc une ancienne ne peut pas annuler la suivante.
fn runtime() -> &'static Runtime {
    static RUNTIME: OnceLock<Runtime> = OnceLock::new();
    RUNTIME.get_or_init(|| {
        tokio::runtime::Builder::new_multi_thread()
            .worker_threads(1)
            .enable_all()
            .build()
            .expect("runtime Tokio")
    })
}

/// Ce que dolphin demande à la boucle principale, seule à pouvoir créer une WebView.
pub enum Commande {
    Ouvrir { onglet: u64, acces: AutorisationVisuelle, haut: f64, ephemere: bool },
    /// Lien qui demande une nouvelle fenêtre : ouvert dans la page en cours.
    Naviguer(String),
    Fermer,
    /// Ferme la page sans réécrire de cookies, puis détruit le coffre et la clé.
    Purger,
}

type Onglets = HashMap<u64, Arc<Mutex<Onglet>>>;
/// Un `Onglet` navcore par `tabId`. Seules références fortes : la tâche de
/// recherche n'en garde qu'une faible.
static ONGLETS: OnceLock<Mutex<Onglets>> = OnceLock::new();

fn onglets() -> MutexGuard<'static, Onglets> {
    ONGLETS.get_or_init(Default::default).lock().unwrap_or_else(|e| e.into_inner())
}

fn onglet(tab: u64) -> Arc<Mutex<Onglet>> {
    onglets().entry(tab).or_default().clone()
}

type CacheTab = HashMap<String, Vec<Value>>;
static CACHE: OnceLock<Mutex<HashMap<u64, CacheTab>>> = OnceLock::new();
const MAX_CACHE_PAR_ONGLET: usize = 8;

fn cache() -> MutexGuard<'static, HashMap<u64, CacheTab>> {
    CACHE.get_or_init(Default::default).lock().unwrap_or_else(|e| e.into_inner())
}

/// Le `Drop` de `Onglet` coupe ses requêtes et libère ses résultats.
fn fermer_onglet(demande: &Value) {
    if let Some(tab) = demande["tabId"].as_u64() {
        onglets().remove(&tab);
        cache().remove(&tab);
    }
}

/// Clic sur une carte ou repli WebView pour une recherche.
fn ouvrir_url(proxy: &EventLoopProxy<UserEvent>, demande: &Value, ephemere: bool) {
    let (Some(tab), Some(url)) = (demande["tabId"].as_u64(), demande["url"].as_str()) else {
        return;
    };
    let onglet = onglet(tab);
    let acces = if ephemere {
        onglet.lock().unwrap_or_else(|e| e.into_inner()).repli_recherche(url)
    } else {
        onglet.lock().unwrap_or_else(|e| e.into_inner()).clic_utilisateur(url)
    };
    let _ = proxy.send_event(match acces {
        Some(acces) => UserEvent::Page(Commande::Ouvrir {
            onglet: tab,
            acces,
            haut: demande["top"].as_f64().unwrap_or(96.0).clamp(0.0, 400.0),
            ephemere,
        }),
        None => UserEvent::Message(
            "page-state".into(),
            json!({ "tabId": tab, "etat": "erreur", "message": "Adresse refusée." }),
        ),
    });
}

fn nettoyer_extrait_api(html: &str) -> String {
    let mut sans_balises = String::with_capacity(html.len());
    let mut dans = false;
    for ch in html.chars() {
        match ch {
            '<' => {
                dans = true;
                sans_balises.push(' ');
            }
            '>' => dans = false,
            _ if !dans => sans_balises.push(ch),
            _ => {}
        }
    }
    let decode = sans_balises
        .replace("&quot;", "\"")
        .replace("&#039;", "'")
        .replace("&#39;", "'")
        .replace("&#x27;", "'")
        .replace("&nbsp;", " ")
        .replace("&lt;", "<")
        .replace("&gt;", ">")
        .replace("&amp;", "&");
    decode.split_whitespace().collect::<Vec<_>>().join(" ")
}

fn extraire_pages_mediawiki(
    val: &Value,
    base_url: &str,
    score_base: u8,
    requete: &str,
    vus: &mut Vec<String>,
    sortie: &mut Vec<(u8, Value)>,
) {
    let req_norm = robot1_resolver::normaliser_mot(requete.trim());
    let termes: Vec<String> = req_norm
        .split_whitespace()
        .filter(|m| m.chars().count() >= 2)
        .map(String::from)
        .collect();

    let bonus_titre = |titre: &str| -> u8 {
        let t = robot1_resolver::normaliser_mot(titre.trim());
        if !req_norm.is_empty() && t == req_norm {
            45
        } else if !req_norm.is_empty() && t.starts_with(&req_norm) {
            28
        } else if !termes.is_empty() && termes.iter().all(|m| t.contains(m.as_str())) {
            22
        } else {
            0
        }
    };

    if let Some(pages_obj) = val["query"]["pages"].as_object() {
        let mut pages: Vec<&Value> = pages_obj.values().collect();
        pages.sort_by_key(|p| p["index"].as_u64().unwrap_or(99));
        for (idx, p) in pages.iter().enumerate() {
            let titre = p["title"].as_str().unwrap_or("").trim();
            if titre.is_empty() {
                continue;
            }
            let url = p["canonicalurl"]
                .as_str()
                .or_else(|| p["fullurl"].as_str())
                .map(String::from)
                .unwrap_or_else(|| {
                    format!("{base_url}{}", robot1_resolver::encoder(&titre.replace(' ', "_")))
                });
            if vus.contains(&url) {
                continue;
            }
            vus.push(url.clone());
            let extrait = nettoyer_extrait_api(p["extract"].as_str().unwrap_or(""));
            let apercu = if extrait.is_empty() {
                format!("Consulter « {titre} ».")
            } else {
                engine_bridge::extrait_pertinent(&extrait, requete, 260)
            };
            let image = p["thumbnail"]["source"].as_str().unwrap_or("");
            let score = score_base
                .saturating_sub((idx as u8) * 3)
                .saturating_add(bonus_titre(titre))
                .min(99);
            sortie.push((
                score,
                json!({
                    "type": "carte",
                    "etat": "recu",
                    "url": url,
                    "titre": titre,
                    "apercu": apercu,
                    "texte": extrait,
                    "image": image,
                    "score": score,
                    "incomplet": false,
                }),
            ));
        }
        return;
    }

    if let Some(items) = val["query"]["search"].as_array() {
        for (idx, it) in items.iter().enumerate() {
            let titre = it["title"].as_str().unwrap_or("").trim();
            if titre.is_empty() {
                continue;
            }
            let slug = robot1_resolver::encoder(&titre.replace(' ', "_"));
            let url = format!("{base_url}{slug}");
            if vus.contains(&url) {
                continue;
            }
            vus.push(url.clone());
            let extrait = nettoyer_extrait_api(it["snippet"].as_str().unwrap_or(""));
            let apercu = if extrait.is_empty() {
                format!("Consulter « {titre} ».")
            } else {
                engine_bridge::extrait_pertinent(&extrait, requete, 260)
            };
            let score = score_base
                .saturating_sub((idx as u8) * 3)
                .saturating_add(bonus_titre(titre))
                .min(99);
            sortie.push((
                score,
                json!({
                    "type": "carte",
                    "etat": "recu",
                    "url": url,
                    "titre": titre,
                    "apercu": apercu,
                    "texte": extrait,
                    "image": "",
                    "score": score,
                    "incomplet": false,
                }),
            ));
        }
        return;
    }

    // Format Wikidata wbsearchentities
    if let Some(items) = val["search"].as_array() {
        for (idx, it) in items.iter().enumerate() {
            let titre = it["label"].as_str().unwrap_or("").trim();
            let desc = it["description"].as_str().unwrap_or("").trim();
            let url = it["concepturi"]
                .as_str()
                .or_else(|| it["url"].as_str())
                .map(|u| {
                    if u.starts_with("//") {
                        format!("https:{u}")
                    } else {
                        u.replace("http://", "https://")
                    }
                })
                .unwrap_or_default();
            if titre.is_empty() || url.is_empty() || vus.contains(&url) {
                continue;
            }
            vus.push(url.clone());
            let apercu = if desc.is_empty() {
                format!("Fiche d’information sur « {titre} ».")
            } else {
                desc.to_string()
            };
            let score = score_base
                .saturating_sub((idx as u8) * 3)
                .saturating_add(bonus_titre(titre))
                .min(99);
            sortie.push((
                score,
                json!({
                    "type": "carte",
                    "etat": "recu",
                    "url": url,
                    "titre": titre,
                    "apercu": apercu,
                    "texte": apercu,
                    "image": "",
                    "score": score,
                    "incomplet": false,
                }),
            ));
        }
    }
}

async fn chercher_natif(
    onglet_faible: std::sync::Weak<Mutex<Onglet>>,
    requete: &str,
) -> Vec<Value> {
    let (jeton, reseau, budget) = {
        let Some(o) = onglet_faible.upgrade() else {
            return Vec::new();
        };
        let mut garde = o.lock().unwrap_or_else(|e| e.into_inner());
        let Ok(reseau) = garde.reseau() else {
            eprintln!("[Nova] Impossible d'initialiser le client réseau");
            return Vec::new();
        };
        (garde.nouvelle_recherche(), reseau, garde.budget())
    };
    let sources = robot1_resolver::sources_natives(requete);
    let mut bruts: Vec<(u8, Value)> = Vec::new();
    let mut vus: Vec<String> = Vec::new();

    for (idx_src, (api_url, base_url, score_base)) in sources.into_iter().enumerate() {
        if jeton.est_annulee() {
            break;
        }
        // Toujours consulter Wikipedia FR + EN pour éviter les absences de fiches (ex. « Satoru Gojo »).
        if idx_src >= 2 && bruts.len() >= 6 {
            break;
        }
        let doc = match reseau
            .recuperer(&api_url, net_guard::Genre::Json, &jeton, &budget)
            .await
        {
            net_guard::Statut::Recu(d) => d,
            net_guard::Statut::DirectLinkOnly(u) => {
                eprintln!("[Nova] Source refusée : {u}");
                continue;
            }
            net_guard::Statut::Filtree(r) => {
                eprintln!("[Nova] Source filtrée ({r}) : {api_url}");
                continue;
            }
            net_guard::Statut::Echec(e) => {
                eprintln!("[Nova] Source en échec ({e}) : {api_url}");
                continue;
            }
            net_guard::Statut::Annulee => break,
        };
        let Ok(val) = serde_json::from_str::<Value>(&doc.texte) else {
            continue;
        };
        extraire_pages_mediawiki(&val, base_url, score_base, requete, &mut vus, &mut bruts);
    }

    bruts.sort_by(|a, b| b.0.cmp(&a.0));
    bruts.truncate(8);
    bruts
        .into_iter()
        .enumerate()
        .map(|(id, (_, mut v))| {
            v["id"] = id.into();
            v
        })
        .collect()
}

fn chercher(proxy: EventLoopProxy<UserEvent>, demande: &Value) {
    let (Some(tab), Some(query)) = (demande["tabId"].as_u64(), demande["query"].as_str()) else {
        return;
    };
    let seq = demande["seq"].clone();
    let envoyer = move |mut message: Value| {
        message["tabId"] = tab.into();
        message["seq"] = seq.clone();
        let _ = proxy.send_event(UserEvent::Message("search-result".into(), message));
    };

    let resolution = robot1_resolver::resoudre(query);
    let cibles: Vec<String> = resolution.cibles.iter().map(|c| c.url.clone()).collect();

    let cle_cache = query.trim().to_lowercase();
    if let Some(sauvegardes) = cache().get(&tab).and_then(|m| m.get(&cle_cache)).cloned() {
        let urls_cache: Vec<String> = sauvegardes
            .iter()
            .filter_map(|c| c["url"].as_str().map(String::from))
            .collect();
        if !urls_cache.is_empty() {
            envoyer(json!({ "type": "cibles", "urls": urls_cache }));
            for c in sauvegardes {
                envoyer(c);
            }
            envoyer(json!({ "type": "fin", "erreur": Value::Null }));
            return;
        }
    }

    // Référence faible AVANT la tâche : « close-tab » détruit l'onglet tout de suite.
    let onglet_faible = Arc::downgrade(&onglet(tab));
    let requete = query.to_string();
    let cle_ecriture = cle_cache;

    if resolution.repli_webview {
        envoyer(json!({ "type": "cibles", "urls": ["", "", ""] }));
        runtime().spawn(async move {
            let mut recoltees = chercher_natif(onglet_faible, &requete).await;
            if recoltees.len() < 8 {
                for u in cibles {
                    if recoltees.len() >= 8 {
                        break;
                    }
                    if recoltees.iter().any(|c| c["url"].as_str() == Some(u.as_str())) {
                        continue;
                    }
                    let id = recoltees.len();
                    recoltees.push(json!({
                        "type": "carte",
                        "id": id,
                        "etat": "acces_direct",
                        "url": u,
                        "score": 40,
                    }));
                }
            }
            let urls: Vec<String> = recoltees
                .iter()
                .filter_map(|c| c["url"].as_str().map(String::from))
                .collect();
            envoyer(json!({ "type": "cibles", "urls": urls }));
            let a_cacher: Vec<Value> = recoltees
                .iter()
                .filter(|c| c["etat"] == "recu")
                .cloned()
                .collect();
            for c in recoltees {
                envoyer(c);
            }
            if !a_cacher.is_empty() {
                let mut tous = cache();
                let entree = tous.entry(tab).or_default();
                if entree.len() >= MAX_CACHE_PAR_ONGLET {
                    if let Some(k) = entree.keys().next().cloned() {
                        entree.remove(&k);
                    }
                }
                entree.insert(cle_ecriture, a_cacher);
            }
            let erreur = if urls.is_empty() {
                json!("Aucun résultat.")
            } else {
                Value::Null
            };
            envoyer(json!({ "type": "fin", "erreur": erreur }));
        });
        return;
    }

    envoyer(json!({ "type": "cibles", "urls": cibles }));
    if cibles.is_empty() {
        envoyer(json!({ "type": "fin", "erreur": "Aucun résultat." }));
        return;
    }

    runtime().spawn(async move {
        let mut recoltees: Vec<Value> = Vec::new();
        let fin = recherche::rechercher(onglet_faible, resolution, |e| {
            if let Some(id) = cibles.iter().position(|u| *u == e.url) {
                let c = carte(id, e, &requete);
                if c["etat"] == "recu" {
                    recoltees.push(c.clone());
                }
                envoyer(c);
            }
        })
        .await;
        if fin.is_ok() && !recoltees.is_empty() {
            let mut tous = cache();
            let entree = tous.entry(tab).or_default();
            if entree.len() >= MAX_CACHE_PAR_ONGLET {
                if let Some(k) = entree.keys().next().cloned() {
                    entree.remove(&k);
                }
            }
            entree.insert(cle_ecriture, recoltees);
        }
        envoyer(json!({ "type": "fin", "erreur": fin.err().map(|e| e.to_string()) }));
    });
}

fn carte(id: usize, e: Evenement, requete: &str) -> Value {
    let mut carte = match e.issue {
        Issue::Page(url, page) => {
            let apercu = engine_bridge::extrait_pertinent(&page.texte, requete, 220);
            let score = engine_bridge::score_pertinence(&page.titre, &page.texte, requete);
            json!({
                "etat": "recu",
                "url": url.as_str(),
                "titre": page.titre,
                "apercu": apercu,
                "texte": page.texte.chars().take(6000).collect::<String>(),
                "score": score,
                "incomplet": page.incomplet,
            })
        }
        Issue::DirectLinkOnly(url) => json!({ "etat": "acces_direct", "url": url.as_str() }),
        Issue::Filtree(raison) => json!({ "etat": "indisponible", "url": e.url, "raison": raison }),
        Issue::Echec(raison) => json!({ "etat": "indisponible", "url": e.url, "raison": raison }),
        Issue::Annulee => json!({ "etat": "indisponible", "url": e.url }),
    };
    carte["type"] = "carte".into();
    carte["id"] = id.into();
    carte
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn close_tab_detruit_l_onglet_et_coupe_sa_recherche() {
        let faible = Arc::downgrade(&onglet(7));
        let jeton = onglet(7).lock().unwrap().nouvelle_recherche();
        fermer_onglet(&json!({ "tabId": 7 }));
        assert!(faible.upgrade().is_none());
        assert!(jeton.est_annulee());
    }
}
}

// ============================================================================
// 2 bis. PAGE WEB : seconde WebView et coffre à cookies
// ============================================================================

#[cfg(feature = "webview")]
mod page {
    use crate::session_vault::{Coffre, Cookie, Releve, Trousseau};
    use crate::tab_session::AutorisationVisuelle;
    use crate::{dolphin, UserEvent};
    use std::collections::HashMap;
    use std::sync::{Arc, OnceLock};
    use winit::event_loop::EventLoopProxy;
    use winit::window::Window;
    use wry::cookie::{self, time::OffsetDateTime};

    /// La clé du coffre vit dans le trousseau du système (Secret Service,
    /// Gestionnaire d'identifiants Windows, Trousseau macOS), jamais sur le disque.
    struct TrousseauSysteme(String);

    impl TrousseauSysteme {
        fn entree(&self) -> keyring::Result<keyring::Entry> {
            keyring::Entry::new(&self.0, "coffre")
        }
        fn effacer(&self) -> Result<(), String> {
            match self.entree().and_then(|e| e.delete_credential()) {
                Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
                Err(e) => Err(e.to_string()),
            }
        }
    }

    impl Trousseau for TrousseauSysteme {
        fn proteger(&self, cle: &[u8]) -> Result<Vec<u8>, String> {
            self.entree().and_then(|e| e.set_secret(cle)).map_err(|e| e.to_string())?;
            Ok(b"trousseau-systeme".to_vec())
        }
        fn reveler(&self, _: &[u8]) -> Result<Vec<u8>, String> {
            self.entree().and_then(|e| e.get_secret()).map_err(|e| e.to_string())
        }
    }

    fn identifiant_app() -> String {
        serde_json::from_str::<serde_json::Value>(crate::CONFIG)
            .ok()
            .and_then(|v| v["identifier"].as_str().map(String::from))
            .unwrap_or_else(|| "com.lcrow.app".into())
    }

    fn cache_coffre() -> &'static std::sync::Mutex<Option<Arc<Coffre>>> {
        static COFFRE: OnceLock<std::sync::Mutex<Option<Arc<Coffre>>>> = OnceLock::new();
        COFFRE.get_or_init(|| std::sync::Mutex::new(None))
    }

    fn dossier_coffre(id: &str) -> Result<std::path::PathBuf, String> {
        dirs::data_dir()
            .map(|d| d.join(id))
            .ok_or_else(|| "dossier de données introuvable".into())
    }

    /// « Ferme et efface tout » : vide le coffre en mémoire, supprime coffre.bin, cle.bin et le trousseau.
    pub fn oublier() -> Result<(), String> {
        let id = identifiant_app();
        let mut erreurs = Vec::new();
        let precedent = cache_coffre().lock().unwrap_or_else(|e| e.into_inner()).take();
        if let Some(c) = precedent {
            if let Err(e) = c.detruire() {
                erreurs.push(format!("{e:?}"));
            }
        } else if let Ok(dossier) = dossier_coffre(&id) {
            if let Err(e) = Coffre::reinitialiser(&dossier) {
                erreurs.push(format!("{e:?}"));
            }
        }
        if let Err(e) = TrousseauSysteme(id).effacer() {
            erreurs.push(e);
        }
        if erreurs.is_empty() { Ok(()) } else { Err(erreurs.join(" ; ")) }
    }

    /// Un seul `Coffre` actif ; recréé proprement après une purge. Sans trousseau : pas de repli en clair.
    fn coffre() -> Result<Arc<Coffre>, String> {
        let mut garde = cache_coffre().lock().unwrap_or_else(|e| e.into_inner());
        if let Some(c) = garde.as_ref() {
            return Ok(c.clone());
        }
        let id = identifiant_app();
        let dossier = dossier_coffre(&id)?;
        let c = Coffre::ouvrir(&dossier, &TrousseauSysteme(id))
            .map(Arc::new)
            .map_err(|e| format!("{e:?}"))?;
        *garde = Some(c.clone());
        Ok(c)
    }

    fn vers_wry(c: &Cookie) -> cookie::Cookie<'static> {
        // `domain()` retire UN point : on en met deux pour que le moteur en reçoive
        // un (cookie de domaine). Sans point, il serait limité à l'hôte exact.
        let domaine = if c.hote_seul { c.domaine.clone() } else { format!("..{}", c.domaine) };
        let mut w = cookie::Cookie::build((c.nom.clone(), c.valeur.clone()))
            .domain(domaine)
            .path(c.chemin.clone())
            .secure(c.securise)
            .http_only(c.http_only);
        let date = c.expire.and_then(|e| i64::try_from(e).ok());
        if let Some(d) = date.and_then(|e| OffsetDateTime::from_unix_timestamp(e).ok()) {
            w = w.expires(d);
        }
        w.build()
    }

    /// Les cookies de la WebView qui concernent l'hôte cliqué.
    fn relever(vue: &wry::WebView, url: &url::Url) -> Result<Vec<Cookie>, String> {
        let hote = url.host_str().unwrap_or("");
        let mut sondes = HashMap::new();
        let mut sortie = Vec::new();
        for c in vue.cookies().map_err(|e| e.to_string())? {
            let domaine = c.domain().unwrap_or("").trim_start_matches('.').to_ascii_lowercase();
            let couvre = hote == domaine || hote.ends_with(&format!(".{domaine}"));
            if domaine.is_empty() || !couvre {
                continue;
            }
            let chemin = c.path().unwrap_or("/").to_string();
            // wry ne dit pas si un cookie vaut pour les sous-domaines : on demande
            // ce que recevrait un sous-domaine inventé (aucune requête réseau).
            let est_ip = domaine.starts_with('[') || domaine.parse::<std::net::IpAddr>().is_ok();
            let hote_seul = est_ip || {
                let sonde = format!("https://navcore-sonde.{domaine}{chemin}");
                if !sondes.contains_key(&sonde) {
                    let recus = vue.cookies_for_url(&sonde).map_err(|e| e.to_string())?;
                    sondes.insert(sonde.clone(), recus);
                }
                !sondes[&sonde].iter().any(|s| s.name() == c.name() && s.value() == c.value())
            };
            sortie.push(Cookie {
                nom: c.name().into(),
                valeur: c.value().into(),
                domaine,
                hote_seul,
                chemin,
                securise: c.secure().unwrap_or(false),
                http_only: c.http_only().unwrap_or(false),
                expire: c.expires_datetime().map(|d| d.unix_timestamp().max(0) as u64),
            });
        }
        Ok(sortie)
    }

    /// Tout l'écran sous les barres d'onglets et de retour.
    fn sous_la_barre(window: &Window, haut: f64) -> wry::Rect {
        let taille = window.inner_size().to_logical::<f64>(window.scale_factor());
        wry::Rect {
            position: winit::dpi::LogicalPosition::new(0.0, haut).into(),
            size: winit::dpi::LogicalSize::new(taille.width, (taille.height - haut).max(1.0)).into(),
        }
    }

    pub struct Page {
        vue: wry::WebView,
        pub onglet: u64,
        acces: AutorisationVisuelle,
        injectes: Vec<Cookie>,
        coffre: Option<Arc<Coffre>>,
        haut: f64,
    }

    impl Page {
        /// Rend aussi un avertissement si la page s'ouvre sans le coffre.
        pub fn ouvrir(
            window: &Window,
            proxy: &EventLoopProxy<UserEvent>,
            onglet: u64,
            acces: AutorisationVisuelle,
            haut: f64,
            ephemere: bool,
        ) -> Result<(Self, Option<String>), String> {
            let proxy = proxy.clone();
            // Aucun gestionnaire IPC ni protocole lcrow:// : le site ne peut rien demander à Rust.
            let vue = wry::WebViewBuilder::new()
                .with_incognito(true) // cookies en mémoire seulement
                .with_bounds(sous_la_barre(window, haut))
                .with_navigation_handler(|u| {
                    ["https://", "http://", "about:", "blob:", "data:"].iter().any(|p| u.starts_with(p))
                })
                .with_new_window_req_handler(move |u, _| {
                    let _ = proxy.send_event(UserEvent::Page(dolphin::Commande::Naviguer(u)));
                    wry::NewWindowResponse::Deny
                })
                .build_as_child(window)
                .map_err(|e| e.to_string())?;

            let (coffre, connus, avertissement) = if ephemere {
                // Repli recherche en WebView : 100 % éphémère, aucun accès au coffre.
                (None, Vec::new(), None)
            } else {
                let lu = coffre().and_then(|c| {
                    let cookies = c.lire(&acces).map_err(|e| format!("{e:?}"))?;
                    Ok((c, cookies))
                });
                match lu {
                    Ok((c, cookies)) => (Some(c), cookies, None),
                    Err(e) => (None, Vec::new(), Some(format!("Sessions non conservées : {e}"))),
                }
            };
            let poses: Vec<Cookie> = connus
                .into_iter()
                .filter(|c| vue.set_cookie(&vers_wry(c)).is_ok())
                .collect();
            // Seul un cookie que la WebView confirme détenir pourra être jugé « disparu ».
            let presents = if ephemere { Vec::new() } else { relever(&vue, acces.url()).unwrap_or_default() };
            let injectes = poses
                .into_iter()
                .filter(|c| {
                    presents.iter().any(|p| {
                        (&p.nom, &p.domaine, &p.chemin) == (&c.nom, &c.domaine, &c.chemin)
                    })
                })
                .collect();
            vue.load_url(acces.url().as_str()).map_err(|e| e.to_string())?;
            Ok((Self { vue, onglet, acces, injectes, coffre, haut }, avertissement))
        }

        pub fn cadrer(&self, window: &Window) {
            let _ = self.vue.set_bounds(sous_la_barre(window, self.haut));
        }

        pub fn naviguer(&self, url: &str) {
            if url.starts_with("https://") || url.starts_with("http://") {
                let _ = self.vue.load_url(url);
            }
        }

        /// Enregistre les cookies puis détruit la WebView (et son magasin en mémoire).
        pub fn fermer(self) -> Option<String> {
            let coffre = self.coffre.as_ref()?;
            relever(&self.vue, self.acces.url())
                .and_then(|r| {
                    coffre
                        .synchroniser(&self.acces, &self.injectes, Releve::Complets(r))
                        .map_err(|e| format!("{e:?}"))
                })
                .err()
                .map(|e| format!("Session non enregistrée : {e}"))
        }

        /// Détruit la WebView immédiatement sans sauvegarder ni relire les cookies.
        pub fn fermer_sans_sauver(self) {
            drop(self.vue);
        }
    }

    #[cfg(test)]
    mod tests {
        use super::*;

        #[test]
        fn le_domaine_garde_son_point() {
            let mut c = Cookie {
                nom: "a".into(),
                valeur: "1".into(),
                domaine: "amazon.fr".into(),
                hote_seul: false,
                chemin: "/".into(),
                securise: true,
                http_only: true,
                expire: None,
            };
            assert_eq!(vers_wry(&c).domain(), Some(".amazon.fr"));
            c.hote_seul = true;
            assert_eq!(vers_wry(&c).domain(), Some("amazon.fr"));
        }
    }
}

// ============================================================================
// 3. MOTEUR L-CROW
// ============================================================================

use glutin::config::{Config, ConfigTemplateBuilder};
use glutin::context::{ContextApi, ContextAttributesBuilder, PossiblyCurrentContext, Version};
use glutin::display::GetGlDisplay;
use glutin::prelude::*;
use glutin::surface::{Surface, SurfaceAttributesBuilder, SwapInterval, WindowSurface};
use glutin_winit::{DisplayBuilder, GlWindow};
use raw_window_handle::HasWindowHandle;
use rquickjs::{ArrayBuffer, Context, Ctx, Exception, Function, Object, Runtime};
use serde_json::{json, Value};
use std::borrow::Cow;
use std::cell::{Cell, RefCell};
use std::collections::{HashMap, VecDeque};
use std::ffi::CString;
use std::num::NonZeroU32;
use std::path::{Component, Path, PathBuf};
use std::rc::Rc;
use std::sync::Arc;
use std::time::{Duration, Instant};
use tray_icon::menu::{Menu, MenuEvent, MenuItem};
use tray_icon::{TrayIcon, TrayIconBuilder};
use winit::application::ApplicationHandler;
use winit::event::{ElementState, Ime, MouseButton, MouseScrollDelta, WindowEvent};
use winit::event_loop::{ActiveEventLoop, ControlFlow, EventLoop, EventLoopProxy};
use winit::keyboard::{Key, ModifiersState, NamedKey, PhysicalKey};
use winit::window::{Fullscreen, Icon, Window, WindowId, WindowLevel};


/// Événements qu'une page embarquée peut envoyer à dolphin.rs, et recevoir en retour.
const DE_LA_PAGE: &[&str] = &["search", "open-url", "open-search", "close-page", "close-tab", "micro", "purge-all"];
#[cfg(feature = "webview")]
const VERS_LA_PAGE: &[&str] = &["search-result", "page-state", "voix", "voix-etat"];

/// Page servie par l'application elle-même (la forme http est celle de Windows).
#[cfg(feature = "webview")]
fn page_locale(url: &str) -> bool {
    ["lcrow://localhost/", "http://lcrow.localhost/"].iter().any(|p| url.starts_with(p))
}

#[cfg(feature = "webview")]
fn plein_cadre(window: &Window) -> wry::Rect {
    wry::Rect {
        position: winit::dpi::PhysicalPosition::new(0, 0).into(),
        size: window.inner_size().into(),
    }
}

/// Messages envoyés à la boucle principale depuis n'importe quel thread.
pub enum UserEvent {
    Message(String, Value),
    Page(dolphin::Commande),
    Http(u32, String, Result<net::Response, String>), // id, fenêtre, résultat
}

/// Dossier du projet en mode dev (uniquement dans les builds de debug).
fn dev_dir() -> Option<PathBuf> {
    if cfg!(debug_assertions) { std::env::var_os("LCROW_DEV").map(PathBuf::from) } else { None }
}

const NOVA_ICON_B64: &str = "iVBORw0KGgoAAAANSUhEUgAAAQAAAAEACAIAAADTED8xAAAY20lEQVR42u2da5Ac1XmGT8/uzOzsol1pJWzdAkhCEmCpEBHhahLbIQYH7KQqcZEYJzYpbIyTHymcSrmcCtiAAFcqNtiplKFsx1X5wQ8FBHIqDhdbFi5KIGNMEEISuu1VWt1Ae5vLzkx3Tt9On9N9uqfn3j3zvlqGmd2VNOp9n+9833curaQHlhEI6lYpAAACABAEACAIAEAQAIAgAABBAACCAAAEAQAIAgAQBAAgCABAEACAIAAAQQAAggAABAEACAIAEAQAIAgAQBAAgCAAAEEAAIIAAAQBAAgCABAEACAIAEAQAIAgAABBAACCAAAEAQAIAgAQBAAgCABAEACAIAAAQQAAggAABAEACAIAEAQAIAgAQBAAgCAAAEEAAIIAAAQBAAgCABAEACAIAEAAAABAAACCAAAEAQAIAgAQBAAgCABAEACAIAAAQQAAggAABAEACAIAEAQAIAgAQBAAgCAAAEEAAIIAAAQBAAgCABAEACAIAHSZLth0/QWbrzefLDKehNHsvj1z7+yhT+bsJxAAiJnpq3J8GB5aA8Pyv7zP9W8J86+Y5d5bvKAFAA32/QrRQA3Xyae/0yiHMa83kFXXW6WPU8YjAOhkUSc12/dSe1XlrdqSsQaOYNEkAQDUFfKp9VtsJq+3qLH8BgQzxrfe8Y2CFgDA+lVjYJq+9SNSTDEAAK2w/sye/yVEo79m9vyMaJr+KfFRM75qfI82+NHbjd+kDd30mU69jMEDFwDohFx/5rUXqJ9nX7OsT2ynE+Z1CwDH+vZX+S9pgzoG2tDv/0nnXc/D3/hs2xkAAGED//pHtofz/YuFiSMLE0eJ7Xpq4kRPj5JImEbv6e3VVCPk00dNNXxPX+kviEpVNl5yHxYZWvqijX0Xbxz6gz8FAwCgpbp02/aKOU9h4ujs69T6R9lnqOnpR28yZcV4K8/ReMdr7LnqMKB/yngkBh7mbxy66dPpiykAl2EcAADRyvhnX3+JWt/xfW9vT09PMt1nJTROFCe2+1X9maqZj/YgoJoDgjUO2C8Hb7wtfdEGGvjbWLCGvFA1twRoPXDknz4LAOKX9tB4f27Hk+xlsi+TSvdZhS2X61thnrDYzz+qPAP2OKBecN2t6dXr0xetb1lJymJwnf0ZNttQVRuqjX0hAFBL2lOYPDq79+WFyWPmy1Rfhrrf/qJd8rLAb1tfdL/KBgTGwMDv3ZxavS61+tLWxPVmr1moqmP228+sBgDxcP/ZHU8a1ld062cy9MN8Lrifb/iII4DG3G/7vnfFJckVawauublTs+0wRVS7BgEAUMVPqzB57NyOp0y3p/r60/399lU0/9O4xo/dymQ9fqP1w2pfM/ZnrvpY/9aPt+yf1sZsO0wbrS2DAAAI636a88z++mV6xXqSyXSmvzeZ1E2vOFeS63sSuxLQWE9T42qA3g9dlN5yU3LFJQ1//+d/8YzJ4eI//PPYMdCWQQAAhHL/2R1PLZzQ0x4a9dOZAd35imL53gr/3hRILIKNx/TmG/uu/Ghj33Z+5EB+5OD0rmcIB1vfJVcsv/v+qDEQPJMIAKLs/uPU5AOLFvekkob1dQKIwoYADgCWAnFt0MSFq1Kbbuj98O808A1P736eWr8wcpBNLwgTZ5rWt+by5Xc/EDUGrto5EaksCAAEuV9P+p97il6l3mSKxv7eVMq0vs0AIYoQ//n0xwz5ySuuTX3kukb6/lc7CyOH8qMHmd35REt4aTynDPSt/Uh0GAgeBABAhHJT3v39Q0OKkrCsr9gJkJkFKYpQARjuTyxdmbhwZfLyaxvyDgvjhwtj7+VHDxVs3/MW57tMRCw5zI/lX/qmlIG2NIUAQBzdv9j0Pf9IFIcD4YIuXdF72dWJZasa07d57YWFsfcK4++pqqqvklBVqeP9siD2MjoMAIB4JD8n/u3r1N5i7E+QhJH4JywOiF0HWyPB0hU9G7Ymlq2s/13N//rlwsTRhfHDxlQx96EvkVC9/vbNgriXax77rygkQgAgBu43ez66+wcX66s4mfstJay0x2JA6dnwu/Sj/vdTPHE8+5tfFCeP6avh7JBv+t5moOyskPNmQf4v6Ud6zRUr7nmw7QwAgKgnP/pE74njPcnUgO5+anHd+CRh2j8hZEENsn5parR0cjT75i5nOZBofWOJaNk/C1IlSZG3KtA0mgVJGWhlIhQ8KwwA2tyPm9370uzen1Nz9w8O9aZSuuPtEcAwvz0aKI2xfuHtV6n7iydHiBHyzQyHpTqqytzPJ0Jlad7vLgOMZaXeb1h88x1L/uiONjovoA3alsZUlwIgHYj11Z208KXuX0Tdn7bCf8IaARK2+3s2bq3T+uXTE+XT44V9r9pe14Q8R7NM78mCymrJToFcZYCs8PW8tHhYfs9DmXWbXG+pNZNQmAiLdPJz4vv/SC2eygyk+/sN3xvhP2FmPvrz3o1XU/fXZf0zk8V3Xy+fHtPsjS/uAG/mPLLat1wsMhOHLHz9eFjzLzvakggFz4K1pS3bjQBI09Czz/5gYZKm/snM4JAR7hPE8r0e/pOXXdN72dV1JfqH3igd2GuufGYWV42EXrMyezvn8fCg6e5fIGy3ZHDhG4IHvRi49+EWZyAVd1RjMVzbwr+1tUVRMosG9eTH9j19krzi2uTl19T816nnTmrnTpYPvWFvdLSqWMHfduovlAG8+xcK1u/yFr618rD8KzQR2tzKGBwc/rEcuu3h/1gq008/lISZ9ydSm66n7q/5L9Len1KPvKWeO0G4qK+aewBE9xuJkFgGGG0fsw4uFQpO4Stp9ajCy9AAGIPAtpYNAhXDf7v2KnQXAL7h/9kf0PA/sGTYtH7vhy9Kbbqh50M1jsjasX3aB1OExn4n6lu+Vy3305dl50uqiATX/Vwo5LRy2a/VU8+AoA8C9z7cmkGg4kLoNi7O6y4ApOH/xPf+gV6HpBH+e5dfnN58Y+3LNkf2k+P7nB3uvMX5l053n2v1aO6qdyGfU8ulgF6nOCCokvEhEACqtf+6swVerLgjrI0HQ3QXAN40dOa1F+f2vkivw8Di4YFb7qSxv8brOPquMrqfhXwOAKfGtS0eCoCFXFYrlzRNayoASz75F0tu+VxTi9GK7sepEC2SNA2dfOJriqIM3fDHA1d/otao/05i9IC5Ik4GADcChAZgITevlkreZn/DAaCPa7/z0+bVo2F2QuJcoLaF/8LEEToCDF53S3r1uppy/bdpzqOwlRFs3yOrdINqAH1iS1oDFLJzuvtDTPfWWQOYn1nx1Ucyl25uxiAQxv1tPyi3WwAIf7ZhqObmkbdork/4pUE2FJp93IPriKuQXaD8PHV/MVzIr6sLxD7Tt27Tyr99tBlRObjv2fbkp7sAaNQ9LMqH39SO/J+1PoJbGWptCmCHoFinP6iy0cB3HiA/N1cuF/0M3dh5AD65Wvvd/254YA5zFAoOx21n/lOtSofeUA//1l4XnVC4nTHE2h9p7QIWzv9RhSPfAmaC83MzZTPz8V3SrDbK8Vx1ob8BWgcvufXOBmZBUT4IqBsBqDP/KZ+dLB98Q3t/ynC8MUnMlkY7uwLsDIiwgyDsIM2Hf+ul6loLlJudpZlP2KU+da8FIkQVVkas27zy7x5rVHgO4/4oJD9dBEDN+U/5zETxwF7t7Al+Nai5M8beEsm536kChFOA7FUMdvh3Lf/U3T+jFoshlnP6v6xmNai0ulj7+P80JEKHcT9p30GIXQpAyJ+KS7ld29Uzk9x+ACHvt/Mf7mwUYh4LJByGztbwOOHfPvrcyH9095eLRXnGH9wCqrwfwDlgveL30xTIlQXVEKRDXucopP7dAkBtyU/h7VcX9u+xlsQF7Ajjz4ZgVbD1SzgFmq8HiJMOqbmZGX2ZpxOwifRoE/8WUOAkQOUOEg8ALQM+X0+cjqP7OxyAGgJ/aWp0/qWnbceLu8CsujfB9kMq1rlAimt6gL/ZkSY2hViHlDKQm5ku2x1Pt18D8plwm4BD8SN+/7onflazWWPq/o4FoIbAXzw5kn/rlfLpceZ+au6EsCPeyXykp0IQz6lY/LmIhLvvC/2VnT1vZj7C7TNC5j+kjoLYv2XkBSBkGRDS/dEpfDscgBoCf/Y3u3Jv7TYMnyBc5iNkQVb2T8xH97lAingsouUz/U5g+lQVMWO/dSh0lsZ+PfNxRgnf8M/1VYPCOamjILbfA02Bhj/1+aoACH8HgGi6v9MAqOEepsXJY9k3d9Hwz/ZAcr1O66Ws9lW4c0EVrgJgI4CkEuDcX3Ts67iTOOGZVJ//1FExmy+9AAS7NvwwG1n3dxQANaQ9H+x4snRyxCpwrdjPntvpvsCA4pwNap+LaKc/CmF3P+Xv/quan7B6QTL3i8lPRR48eNRYAHheLrn1zuFP/VXIOrgz3N85AFSb9hTGDp975t97kkmn0jXzfjbLy4YCFvKdRIhwR+Ta7uf8TzynQ5skZGdd7ieaaH3TzKRC+CdV5D/BBYDn5brvvRAGgPDzKhF3fycAUEPac+bpxwsTh3tTfWbUT9jZDrF87xwEZAd7oftptf5Z/yfc/QFylvuJzP2yYE9IFfHed4gggfWA6iJk3fdfrGjf8LEm+u6PPQC1tfknvv1V/WQr/eQfFuyd40/4ho+dCzHfO4mQswLIrgM0uwrw3iFGn+3SO56E3Qjeca2DhMOMTywnlSrmcPmPf0LFA+CtgKuKNbFwf7wBqG1+l2r82/dS//YkhaOv7HNQ3E1PewSglyphz/sqztmgjv+tuO+kQLazc3OzVr+fuG8dKbrfXQy4sx3f8E+qzn988GAAeBv2VcWaCPb7Ow2Amt1vAWDc6ov1+xXZtBfL+7mZL2v5A3E1QF23yNCcOoC6X2WZj4OGzP3EE+xJYPZfRTpEKk8gEAuAOtOeeLk/lgDUkPS7AXjsK3oK1JtUKnf9nf6PMAFMFG4bgHiDDJYF0dg/P2vt7RKszz963U8qFwOO3QkJ0zANPb+mLlrsDfxVXe14uT9+AFQ1ENNgRrNY7/frABCS0AEwXe5lQNr1tzFgN8ZTCLcXRhwCNJI33c8lRELg96ZDAhLuYiAo2yEh4n2lCYRSbi57atR7DcPvozCvdrzcHzMAqnW/OZR7f4Tjj96ju7mnRzLzxd0BQP8McQoAV/dT4dfAee6Rp+9sLJdYLcwqY7tVyvozEvcLod2ZUZalLqF48L50L7mbnzpWzmellzEkAHEpeWMMQM1FmAyAL+sGTvQQ3fbmDIDNAFG42V9XC4g4lQAhzkYwz1q4fHbecD/ne75E5qfJXPWAuJjUpxggdYV/8ftL2bns1PGAKxkGgPi6PzYAVNV7dg3EEgAe+bLh5h67yuUYUITev4WEnf077X+W+ivu/KeQy7LMhxsWNFkdHOx+0crcSzGTISHCP5HyMHfiaDk/H3w9KwIQu6Q/fgDUOfMiAWDbl6xWprXYwXX/C9cEMGv8s9TfkwLZWshn1XLZ1RLlre/smCGC74nd4hHc7011iKf2dS+nI77hn2Mj//5U4YNTYS5p8P0s4pj0xwyA8O73W7ooA+Bu4tzsmmNA5n4HA8IaoK67w1tZUFE/ybAs6YfyUd+TCAWmQ5JiQBLs2coLud0JP2iUcrP5c1Pl/FzI6+8HQKzTntgAEN79AQOx90c4/crOmV/t5BgQ9ru4b4dKZPdFFScB6MNCIa8J7ndqX+5/fFXg9EPDud+b6vgkP/48zE0cLufmqvoRSAGIe9oTDwAa4n7pnzP9yvPTr/zU2c+lSNb8KE6OxNe+ClGc26KyNmjRPMHc1QryrQG8GZEsHfJzP/G0ccTPuItd47flz54ovH+y/sZDZ6Q9MQAg/Cajij8P79JFA4Cddh5vT2mZy37M2wAzHhzHOysgeACoSsUFfee7J/QTIq8BJMUA/1X3WgkxhxGLAU/LyFVIGDlPdoa6v1Rl4Jdeuo5Je6IOQGO32EnX7o499Decm7nqVsj7EwrvfiLugjcey9T9fLErMOAFwK8OFsK/Jh8QhOxIVgy4P1OaN60/W/MPgr90nZT2RBqAkP3+8NFI+geOPXQXt5yB2dp2Nst8nPJX8XwbUUsluftlRTDhNoq5uqJiMVCD+4k3+ZkbO1jKzjYkEnVk4I8oAA13v28dvPu56d3Pc7FcrG5d5z44SyGc71HNG7cEuF9WCftZ3zlWkf+kaxIgsBhgraT8mYn82cmG/DjodevUwB9FAJrkfnkdrAPwHD8IeJJ7bnzgyl/zm7SyftinZxJYHvwlk8GSYiBcOuQzL2ZVuqfHG2X97lGEAGjerLu8DPjWF4i4ss3IbVyHvbGkyJn8cjr6hNsP7K57xcFBrAGEfTPySbHq3J+j1j8zATfHGICmnqgqHVtO/eTRwuhBb7wnYouT+K77J0RR/DMgzWdI8C8GnMGB3zJG3Hm/WAzkTo/B+rEHIMwm6zpLMe/wcv6XO6Z/uUORDAKcsxXu8H8XAIor+HsKAE36GRbx/YuBUOmQpkf90+NwcOwBCJP619+IkDI2+s2/lqX+HgyERZ+uLQBKUAVMuGMigooBjTtRJSAdsp7nTo3B+p0DQJjkp/7TtKWYTf3HtsLIQffiNtk44Ep7XJmQHwCabxHsKgZc1ieutaLM/blTo7B+RwEQJvlpVCfOmwXljx849ZNtsuXNPqm/IrW74hv+JT0hVzEgZEXewM96REbUH4NfOwqAFt9DU54F3X+npwJ2YeBKexSZ/xX/8tdVEggTApom2ysjBH4j6p+C9TsRgNbfQllSCu96ZnrXs/KQzx97KE36Fe84oMlGAveqOI3IF8bxw0Jx9jy1fml+Gh7tTAAqhv9mzMBLkRv9589VSP2FfV+Kb+lLwtQC/sWAbf3c1Ghx7jys3+EAVAz/zZiEl1KXP/7uqR8/HJj6835XFKWKv1FzrYrzTAi4rJ+THc3QyqjU2QsfogJAxfDfvHtoSsGb+tFDFAP/1D+4CA4xEEiLYHtQoPGeWr/tIZ9eGfrYweveIgRAxeZP8+4i6DcITP3oQc8+93BFcMhMSFYERyTbYT+Ojl/6FhUAgpf9NPsWyvJB4IcPUgxYwqMQ90SYtPL1xUGTvWAFbjRCviscdPay5wgBUDH/afZNZP3ewMg37pDWAJ6sP3Qd7Nka1vYsn78IrjMPuzD8tweA4Pyn2eE/4D3kj+2f+uG3gmoA98gQqgqm9s+fGotOY0d63GdrLjsAqNz/adk9xKVp2PmXt5//+XYHAG/eX00dTE1PrR+phubQ1o+vfeA/23jZAUCFs5Zalob6JUJTTz1gFQNeAMLVwcX5aWr6qE3fphYtWbz1E6vue8L7pe5MfqIIQIsHYr+xSGfg2H6fIpj4rIag8X5a34cevRU7qUXD6UVLMhu2SN3fnbUvAKjAwPGv/xm/Nkjid/v/udPjJT3kz0Twp2tYf9icfLj0yd1wPwAImwjljr5DxwFX0s84KGZnqOP1j+xMNH+uqcGluvXt5aWr7ns8s/EqJD8AoFoG7uedb245j/gWRN36g0v549ThfgBQYyJEGZj47t+XsrOxOG3BsT4hFd2P5CeKAJD29eN4Bk4aEMaoL25Yf5nreN3M+i2rvvaE9Pvh/nYCEIWJML9cKHYpQWpwWXpoqXcHPdwfVwCQm4ZRT7qffhjWJ97tlMO3fXH403fB/REFgHTBjXeaav300DL6SHzOk/NL+uH+CAHQgoOA6kmE6GME8TN9b1tfEvgD0h64P1oAkGruv9nsOzJQx19glL88k5Eagqj16UfATZYyG64cvv2LmQ1Xwf2xASDMIOAqjvXAvG9Pnb5cbv+l1Pct3pJfW7bT29ev+R6iqD/qOY+/9ZFPRhQAUs1NkKTuDPlDrQqz1o8//iH/QvHoXC8DGo36w7ffFcH3DwDC5h7h733dRrUsgtohf0ByV0nO+pkNW4yEZ0s0iygA0IEMNNtMLOTz99JwWT+z/krT+pGCFgB0CwOkCZN0ZmOHZvmi7wUAhm/7gv4Yzveki/d2xRUA4rNJL7JDQf1ZtWl6u7Hj9r3peOr+8KZHxh9vAFh/pp6CtQXhn9S3QMjstzbj3wjrdwIAUcOANZrqzCia53tYvwMBYBhU7NM3z/H1zzY02/fI9TscAJ4EUl8vv6LdSUNXPrfA9w3hE4oHAF5vsech7ybv8koLoqb5Phs4gpn/Cvi+2wGIoxi0VfHQ2GQMAgAQBAAgCABAEACAIAAAQQAAAgAAAAIAEAQAIAgAQBAAgCAAAEEAAIIAAAQBAAgCABAEACAIAEAQAIAgAABBAACCAAAEAQAIAgAQBAAgCABAEACAIAAAQQAAggAABAEACAIAEAQAIAgAQBAAgCAAAEEAAIIAAAQBAAgCABAEACAIAEAQAIAgAABBAACCAAAEAQAIAgAQBAAgCABAEACAIAAAQQAAggAABAEACAIAEAQAIAgAQAAAggAABAEACAIAEAQAIAgAQBAAgCAAAEEAAIIAAAQBAAgCABAEACAIAEAQAIAgAABBAACC4qL/B/t3SsN8wqwoAAAAAElFTkSuQmCC";

fn decoder_b64(s: &str) -> Vec<u8> {
    let mut out = Vec::with_capacity(s.len() * 3 / 4);
    let (mut buf, mut bits) = (0u32, 0u8);
    for b in s.bytes() {
        let v = match b {
            b'A'..=b'Z' => b - b'A',
            b'a'..=b'z' => b - b'a' + 26,
            b'0'..=b'9' => b - b'0' + 52,
            b'+' => 62,
            b'/' => 63,
            _ => continue,
        };
        buf = (buf << 6) | u32::from(v);
        bits += 6;
        if bits >= 8 {
            bits -= 8;
            out.push((buf >> bits) as u8);
        }
    }
    out
}

fn resource(path: &str) -> Option<Cow<'static, [u8]>> {
    if let Some(dir) = dev_dir() {
        let inside = (path.starts_with("app/") || path.starts_with("assets/")) && !path.contains("..");
        if inside {
            if let Ok(bytes) = std::fs::read(dir.join(path)) {
                return Some(Cow::Owned(bytes));
            }
        }
        if path != "assets/nova.png" {
            return None;
        }
    }
    if path == "assets/nova.png" {
        return Some(Cow::Owned(decoder_b64(NOVA_ICON_B64)));
    }
    FICHIERS.iter().find(|(p, _)| *p == path).map(|(_, b)| Cow::Borrowed(*b))
}

/// Empreinte de app/ et assets/ pour le rechargement à chaud.
fn stamp(dir: &Path) -> (usize, u64, u128) {
    let mut out = (0, 0, 0);
    let mut todo = vec![dir.join("app"), dir.join("assets")];
    while let Some(d) = todo.pop() {
        for e in std::fs::read_dir(d).into_iter().flatten().flatten() {
            let Ok(m) = e.metadata() else { continue };
            if m.is_dir() { todo.push(e.path()); continue; }
            let t = m.modified().ok().and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok());
            out = (out.0 + 1, out.1 + m.len(), out.2.max(t.map_or(0, |d| d.as_nanos())));
        }
    }
    out
}

fn rgba(path: &str) -> Result<(Vec<u8>, u32, u32), String> {
    let bytes = resource(path).ok_or(format!("ressource absente : {path}"))?;
    let img = image::load_from_memory(&bytes).map_err(|e| e.to_string())?.into_rgba8();
    let (w, h) = img.dimensions();
    Ok((img.into_raw(), w, h))
}

fn window_icon(path: &str) -> Result<Icon, String> {
    let (data, w, h) = rgba(path)?;
    Icon::from_rgba(data, w, h).map_err(|e| e.to_string())
}

fn arg_str(a: &Value, i: usize) -> Result<&str, String> {
    a[i].as_str().ok_or(format!("argument {i} : texte attendu"))
}

// ---------------------------------------------------------------- Services OS
struct Host {
    config: Value,
    app_data: PathBuf,
    roots: Vec<PathBuf>,
    granted: RefCell<Vec<PathBuf>>, // chemins choisis par l'utilisateur dans un dialogue
    queue: RefCell<VecDeque<(String, u32, Value)>>, // opérations fenêtre différées
    proxy: EventLoopProxy<UserEvent>,
    next_request: Cell<u32>,
    clipboard: RefCell<Option<arboard::Clipboard>>,
}

impl Host {
    fn new(config: Value, proxy: EventLoopProxy<UserEvent>) -> Self {
        let id = config["identifier"].as_str().unwrap_or("com.lcrow.app");
        let app_data = dirs::data_dir().unwrap_or_else(std::env::temp_dir).join(id);
        let _ = std::fs::create_dir_all(&app_data);
        let roots = [Some(app_data.clone()), dirs::desktop_dir(), dirs::document_dir()]
            .into_iter()
            .flatten()
            .filter_map(|p| p.canonicalize().ok())
            .collect();
        Host {
            config, app_data, roots, proxy,
            granted: Default::default(),
            queue: Default::default(),
            clipboard: RefCell::new(None),
            next_request: Cell::new(0),
        }
    }

    /// Refuse tout chemin hors AppData / Bureau / Documents / chemins choisis.
    fn scoped(&self, p: &str) -> Result<PathBuf, String> {
        let full = self.app_data.join(p); // un chemin absolu remplace la base
        if full.components().any(|c| c == Component::ParentDir) {
            return Err("'..' est interdit dans un chemin".into());
        }
        let mut base: &Path = &full;
        while !base.exists() {
            if base.symlink_metadata().is_ok() {
                return Err("lien symbolique cassé refusé".into());
            }
            base = base.parent().ok_or("chemin invalide")?;
        }
        let mut real = base.canonicalize().map_err(|e| e.to_string())?;
        let rest = full.strip_prefix(base).map_err(|e| e.to_string())?;
        if !rest.as_os_str().is_empty() {
            real.push(rest);
        }
        let ok = self.roots.iter().chain(self.granted.borrow().iter()).any(|r| real.starts_with(r));
        if ok { Ok(real) } else { Err(format!("accès refusé : {p}")) }
    }

    fn grant(&self, p: Option<PathBuf>) -> Value {
        match p {
            Some(p) => {
                if let Some(parent) = p.parent().and_then(|d| d.canonicalize().ok()) {
                    let real = p.canonicalize().unwrap_or_else(|_| parent.join(p.file_name().unwrap_or_default()));
                    self.granted.borrow_mut().push(real);
                }
                json!(p.to_string_lossy())
            }
            None => Value::Null,
        }
    }

    fn file_dialog(&self, o: &Value) -> rfd::FileDialog {
        let mut d = rfd::FileDialog::new();
        if let Some(t) = o["title"].as_str() { d = d.set_title(t); }
        if let Some(n) = o["defaultName"].as_str() { d = d.set_file_name(n); }
        for f in o["filters"].as_array().into_iter().flatten() {
            let ext: Vec<&str> = f["extensions"].as_array().into_iter().flatten().filter_map(Value::as_str).collect();
            d = d.add_filter(f["name"].as_str().unwrap_or("Fichiers"), &ext);
        }
        d
    }

    fn call(&self, label: &str, op: u32, a: Value) -> Result<Value, String> {
        let err = |e: std::io::Error| e.to_string();
        Ok(match op {
            0x01 => json!("L-CROW_OK"),
            0x02 => json!({ "os": std::env::consts::OS, "arch": std::env::consts::ARCH }),
            0x10 => json!(std::fs::read_to_string(self.scoped(arg_str(&a, 0)?)?).map_err(err)?),
            0x11 => {
                std::fs::write(self.scoped(arg_str(&a, 0)?)?, arg_str(&a, 1)?).map_err(err)?;
                Value::Null
            }
            0x12 => {
                let mut out = vec![];
                for e in std::fs::read_dir(self.scoped(arg_str(&a, 0)?)?).map_err(err)? {
                    let e = e.map_err(err)?;
                    out.push(json!({ "name": e.file_name().to_string_lossy(), "isDirectory": e.path().is_dir() }));
                }
                json!(out)
            }
            0x13 => json!(self.scoped(arg_str(&a, 0)?)?.exists()),
            0x14 => {
                let dir = match arg_str(&a, 0)? {
                    "appData" => Some(self.app_data.clone()),
                    "desktop" => dirs::desktop_dir(),
                    "documents" => dirs::document_dir(),
                    other => return Err(format!("dossier inconnu : {other}")),
                };
                json!(dir.ok_or("dossier indisponible")?.to_string_lossy())
            }
            0x30 => {
                notify_rust::Notification::new()
                    .summary(arg_str(&a, 0)?).body(arg_str(&a, 1)?)
                    .show().map_err(|e| e.to_string())?;
                Value::Null
            }
            0x31 => {
                let o = &a[0];
                let d = self.file_dialog(o);
                let multiple = o["multiple"].as_bool().unwrap_or(false);
                match (o["directory"].as_bool().unwrap_or(false), multiple) {
                    (true, false) => self.grant(d.pick_folder()),
                    (true, true) => d.pick_folders().map_or(Value::Null, |v| v.into_iter().map(|p| self.grant(Some(p))).collect()),
                    (false, false) => self.grant(d.pick_file()),
                    (false, true) => d.pick_files().map_or(Value::Null, |v| v.into_iter().map(|p| self.grant(Some(p))).collect()),
                }
            }
            0x32 => self.grant(self.file_dialog(&a[0]).save_file()),
            0x33 | 0x34 => {
                let mut d = rfd::MessageDialog::new()
                    .set_description(arg_str(&a, 0)?)
                    .set_title(a[1].as_str().unwrap_or("L-Crow"));
                if op == 0x34 { d = d.set_buttons(rfd::MessageButtons::YesNo); }
                let r = d.show();
                if op == 0x34 { json!(r == rfd::MessageDialogResult::Yes) } else { Value::Null }
            }
            0x40 | 0x41 => {
                let mut slot = self.clipboard.borrow_mut();
                if slot.is_none() { *slot = Some(arboard::Clipboard::new().map_err(|e| e.to_string())?); }
                let cb = slot.as_mut().ok_or("presse-papiers indisponible")?;
                if op == 0x40 {
                    json!(cb.get_text().map_err(|e| e.to_string())?)
                } else {
                    cb.set_text(arg_str(&a, 0)?.to_string()).map_err(|e| e.to_string())?;
                    Value::Null
                }
            }
            0x50 => {
                let url = arg_str(&a, 0)?;
                if !["https://", "http://", "mailto:"].iter().any(|s| url.starts_with(s)) {
                    return Err("shell.open accepte seulement http, https et mailto".into());
                }
                open::that_detached(url).map_err(err)?;
                Value::Null
            }
            0x51 => {
                let prog = arg_str(&a, 0)?;
                let allowed = self.config["allowedPrograms"].as_array().is_some_and(|l| l.iter().any(|v| v == prog));
                if !allowed { return Err(format!("programme non autorisé dans lcrow.json : {prog}")); }
                let args = a[1].as_array().into_iter().flatten().filter_map(Value::as_str);
                std::process::Command::new(prog).args(args).spawn().map_err(err)?;
                Value::Null
            }
            0x20..=0x2F | 0x60 => {
                self.queue.borrow_mut().push_back((label.to_string(), op, a));
                Value::Null
            }
            _ => return Err(format!("opcode inconnu : 0x{op:x}")),
        })
    }
}

// ---------------------------------------------------------------- Fonctions natives
fn throw(c: &Ctx<'_>, msg: impl std::fmt::Display) -> rquickjs::Error {
    Exception::throw_message(c, &msg.to_string())
}

fn slice<'a>(c: &Ctx<'_>, ab: &'a ArrayBuffer<'_>, off: usize, len: usize) -> rquickjs::Result<&'a [u8]> {
    // Sûr : aucun JS ne s'exécute tant que l'appel natif tient cette tranche.
    unsafe { ab.as_bytes() }
        .and_then(|b| b.get(off..off.checked_add(len)?))
        .ok_or_else(|| throw(c, "tampon invalide"))
}

fn returns_buffer<F>(f: F) -> F
where F: for<'js> Fn(Ctx<'js>, String) -> rquickjs::Result<ArrayBuffer<'js>> { f }

fn load_resource<'js>(c: Ctx<'js>, p: String) -> rquickjs::Result<Option<ArrayBuffer<'js>>> {
    resource(&p).map(|b| ArrayBuffer::new(c, b.into_owned())).transpose()
}

fn encode_utf8<'js>(c: Ctx<'js>, s: String) -> rquickjs::Result<ArrayBuffer<'js>> {
    ArrayBuffer::new(c, s.into_bytes())
}

fn decode_image<'js>(c: Ctx<'js>, ab: ArrayBuffer<'js>, off: usize, len: usize) -> rquickjs::Result<Object<'js>> {
    let img = image::load_from_memory(slice(&c, &ab, off, len)?).map_err(|e| throw(&c, e))?.into_rgba8();
    let out = Object::new(c.clone())?;
    out.set("width", img.width())?;
    out.set("height", img.height())?;
    out.set("buffer", ArrayBuffer::new(c, img.into_raw())?)?;
    Ok(out)
}

fn read_pixels<'js>(c: Ctx<'js>, gl: &gl::Gl, a: Vec<f64>) -> rquickjs::Result<ArrayBuffer<'js>> {
    let data = gl.read_pixels(&a).map_err(|e| throw(&c, e))?;
    ArrayBuffer::new(c, data)
}

fn returns_pixels<F>(f: F) -> F
where F: for<'js> Fn(Ctx<'js>, Vec<f64>) -> rquickjs::Result<ArrayBuffer<'js>> { f }

fn returns_object<F>(f: F) -> F
where F: for<'js> Fn(Ctx<'js>, u32, String, f64, f64) -> rquickjs::Result<Object<'js>> { f }

fn bind(ctx: &Ctx<'_>, host: Rc<Host>, gl: Rc<gl::Gl>, label: String) -> rquickjs::Result<()> {
    let g = ctx.globals();
    let started = Instant::now();
    g.set("__LCROW_LABEL__", label.clone())?;
    macro_rules! native {
        ($name:literal, $f:expr) => { g.set($name, Function::new(ctx.clone(), $f)?)?; };
    }
    native!("__lcrow_log", |m: String| println!("[L-Crow] {m}"));
    native!("__lcrow_now", move || started.elapsed().as_secs_f64() * 1000.0);
    native!("__lcrow_resource", load_resource);
    native!("__lcrow_utf8_encode", encode_utf8);
    native!("__lcrow_utf8_decode", |c: Ctx<'_>, ab: ArrayBuffer<'_>, off: usize, len: usize| -> rquickjs::Result<String> {
        Ok(String::from_utf8_lossy(slice(&c, &ab, off, len)?).into_owned())
    });
    native!("__lcrow_decode_image", decode_image);

    let fonts = Rc::new(RefCell::new(Vec::new()));
    let list = fonts.clone();
    native!("__lcrow_font_load", move |c: Ctx<'_>, ab: ArrayBuffer<'_>, off: usize, len: usize| -> rquickjs::Result<u32> {
        let font = text::load(slice(&c, &ab, off, len)?).map_err(|e| throw(&c, e))?;
        list.borrow_mut().push(font);
        Ok(list.borrow().len() as u32)
    });
    native!("__lcrow_text", returns_object(move |c, id, s, size, max_width| {
        let list = fonts.borrow();
        let font = list.get((id as usize).wrapping_sub(1)).ok_or_else(|| throw(&c, "police inconnue"))?;
        let img = text::render(font, &s, size as f32, max_width as f32).map_err(|e| throw(&c, e))?;
        let out = Object::new(c.clone())?;
        out.set("width", img.width)?;
        out.set("height", img.height)?;
        out.set("buffer", ArrayBuffer::new(c, img.data)?)?;
        Ok(out)
    }));

    let (h, me) = (host.clone(), label.clone());
    native!("__lcrow_syscall", move |op: u32, args: String| -> String {
        let args = serde_json::from_str(&args).unwrap_or(Value::Null);
        match h.call(&me, op, args) {
            Ok(v) => json!({ "ok": v }).to_string(),
            Err(e) => json!({ "err": e }).to_string(),
        }
    });

    let h = host.clone();
    native!("__lcrow_read_binary", returns_buffer(move |c, p| {
        let path = h.scoped(&p).map_err(|e| throw(&c, e))?;
        let data = std::fs::read(path).map_err(|e| throw(&c, e))?;
        ArrayBuffer::new(c, data)
    }));
    let h = host.clone();
    native!("__lcrow_write_binary", move |c: Ctx<'_>, p: String, ab: ArrayBuffer<'_>, off: usize, len: usize| -> rquickjs::Result<()> {
        let path = h.scoped(&p).map_err(|e| throw(&c, e))?;
        std::fs::write(path, slice(&c, &ab, off, len)?).map_err(|e| throw(&c, e))
    });

    let (h, me) = (host.clone(), label);
    native!("__lcrow_fetch", move |c: Ctx<'_>, url: String, method: String, headers: String, ab: ArrayBuffer<'_>, off: usize, len: usize| -> rquickjs::Result<u32> {
        let body = slice(&c, &ab, off, len)?.to_vec();
        let headers: Vec<(String, String)> = serde_json::from_str::<HashMap<String, String>>(&headers)
            .map_err(|e| throw(&c, e))?.into_iter().collect();
        let rules: Vec<String> = h.config["http"]["allow"].as_array().into_iter().flatten()
            .filter_map(|v| v.as_str().map(String::from)).collect();
        let id = h.next_request.get() + 1;
        h.next_request.set(id);
        let (proxy, label) = (h.proxy.clone(), me.clone());
        std::thread::spawn(move || {
            let result = net::request(method, &url, headers, body, &rules);
            let _ = proxy.send_event(UserEvent::Http(id, label, result));
        });
        Ok(id)
    });

    let x = gl.clone();
    native!("__gl", move |c: Ctx<'_>, op: String, a: Vec<f64>| -> rquickjs::Result<f64> {
        x.call(&op, &a).map_err(|e| throw(&c, e))
    });
    let x = gl.clone();
    native!("__gl_data", move |c: Ctx<'_>, op: String, a: Vec<f64>, ab: ArrayBuffer<'_>, off: usize, len: usize| -> rquickjs::Result<()> {
        x.data(&op, &a, slice(&c, &ab, off, len)?).map_err(|e| throw(&c, e))
    });
    let x = gl.clone();
    native!("__gl_name", move |c: Ctx<'_>, op: String, h: f64, text: String, index: u32| -> rquickjs::Result<f64> {
        x.name(&op, h, &text, index).map_err(|e| throw(&c, e))
    });
    let x = gl.clone();
    native!("__gl_log", move |program: bool, h: f64| x.log(program, h));
    native!("__gl_read", returns_pixels(move |c, a| read_pixels(c, &gl, a)));
    ctx.eval::<(), _>(SDK)
}

// ---------------------------------------------------------------- Fenêtres
struct Win {
    #[cfg(feature = "webview")]
    webview: Option<wry::WebView>,
    js: Context,
    gl: Rc<gl::Gl>,
    scripts: Vec<String>,
    composing: bool,
    surface: Surface<WindowSurface>,
    gl_ctx: PossiblyCurrentContext,
    window: Window,
}

impl Win {
    /// Active le contexte GL de la fenêtre, exécute du JS puis vide les promesses.
    fn js(&self, f: impl FnOnce(&Ctx<'_>) -> rquickjs::Result<()>) {
        let _ = self.gl_ctx.make_current(&self.surface);
        self.js.with(|ctx| {
            if f(&ctx).is_err() {
                let e = ctx.catch();
                let msg = e.as_exception().map(|x| format!("{}\n{}", x.message().unwrap_or_default(), x.stack().unwrap_or_default()));
                eprintln!("[L-Crow] Erreur JS : {}", msg.unwrap_or_else(|| format!("{e:?}")));
            }
            // Promesses en attente ; une tâche qui échoue n'arrête pas les suivantes.
            while ctx.drain_jobs().is_err() {
                drop(ctx.catch());
            }
        });
    }

    fn hook<A>(&self, name: &str, args: A)
    where A: for<'js> rquickjs::function::IntoArgs<'js> {
        self.js(|ctx| ctx.globals().get::<_, Function>(name)?.call::<_, ()>(args));
    }

    fn resized(&self) {
        let s = self.window.inner_size();
        self.hook("__onResize", (s.width, s.height, self.window.scale_factor()));
    }

    /// false si un gestionnaire close-requested a appelé preventDefault().
    fn allows_close(&self) -> bool {
        let mut prevented = false;
        self.js(|ctx| {
            prevented = ctx.globals().get::<_, Function>("__onCloseRequested")?.call(())?;
            Ok(())
        });
        !prevented
    }

    /// Exécute les timers échus ; renvoie le délai avant le prochain.
    fn tick(&self) -> Option<Duration> {
        let mut ms = -1.0f64;
        self.js(|ctx| {
            ms = ctx.globals().get::<_, Function>("__onTick")?.call(())?;
            Ok(())
        });
        (ms >= 0.0).then(|| Duration::from_secs_f64(ms.min(60_000.0) / 1000.0))
    }

    fn run_scripts(&self, host: &Rc<Host>, label: &str) {
        let (h, gl, me) = (host.clone(), self.gl.clone(), label.to_string());
        self.js(|ctx| bind(ctx, h, gl, me));
        self.resized();
        for s in &self.scripts {
            match resource(s) {
                Some(code) => self.js(|ctx| ctx.eval::<(), _>(code.into_owned())),
                None => eprintln!("[L-Crow] script introuvable : {s}"),
            }
        }
    }
}

struct App {
    #[cfg(feature = "webview")]
    page: Option<page::Page>,
    host: Rc<Host>,
    rt: Runtime,
    gl_config: Option<Config>,
    windows: HashMap<String, Win>,
    ids: HashMap<WindowId, String>,
    tray: Option<TrayIcon>,
    mods: ModifiersState,
    next_frame: Instant,
    dev: Option<(PathBuf, (usize, u64, u128), Instant)>,
}

impl App {
    fn create(&mut self, el: &ActiveEventLoop, label: &str, opts: Value) -> Result<(), String> {
        if let Some(w) = self.windows.get(label) {
            w.window.set_minimized(false);
            w.window.focus_window();
            return Ok(());
        }
        let cfg = &self.host.config;
        let mut o = if label == "main" { cfg.clone() } else { cfg["windows"][label].clone() };
        if !o.is_object() { o = json!({}); }
        if let (Some(dst), Some(src)) = (o.as_object_mut(), opts.as_object()) {
            dst.extend(src.clone());
        }
        let attrs = Window::default_attributes()
            .with_title(o["title"].as_str().unwrap_or("L-Crow"))
            .with_decorations(o["decorations"].as_bool().unwrap_or(true))
            .with_window_icon(cfg["icon"].as_str().and_then(|p| window_icon(p).ok()))
            .with_inner_size(winit::dpi::LogicalSize::new(
                o["width"].as_f64().unwrap_or(960.0), o["height"].as_f64().unwrap_or(640.0)));

        let (window, config) = match &self.gl_config {
            Some(c) => (glutin_winit::finalize_window(el, attrs, c).map_err(|e| e.to_string())?, c.clone()),
            None => {
                let (w, c) = DisplayBuilder::new()
                    .with_window_attributes(Some(attrs))
                    .build(el, ConfigTemplateBuilder::new(), |mut it| it.next().expect("aucune config GL"))
                    .map_err(|e| e.to_string())?;
                self.gl_config = Some(c.clone());
                (w.ok_or("fenêtre non créée")?, c)
            }
        };
        let raw = window.window_handle().map_err(|e| e.to_string())?.as_raw();
        let display = config.display();
        let ctx_attrs = ContextAttributesBuilder::new()
            .with_context_api(ContextApi::OpenGl(Some(Version::new(3, 3))))
            .build(Some(raw));
        let surf_attrs = window.build_surface_attributes(SurfaceAttributesBuilder::default()).map_err(|e| e.to_string())?;
        let not_current = unsafe { display.create_context(&config, &ctx_attrs) }.map_err(|e| e.to_string())?;
        let surface = unsafe { display.create_window_surface(&config, &surf_attrs) }.map_err(|e| e.to_string())?;
        let gl_ctx = not_current.make_current(&surface).map_err(|e| e.to_string())?;
        // Pas d'attente vsync : la cadence est gérée par la boucle (évite N fenêtres = FPS / N).
        let _ = surface.set_swap_interval(&gl_ctx, SwapInterval::DontWait);
        let gl = Arc::new(unsafe {
            glow::Context::from_loader_function(|s| {
                display.get_proc_address(&CString::new(s).unwrap_or_default()) as *const _
            })
        });
        let gl = Rc::new(gl::Gl::new(gl));

        #[cfg(feature = "webview")]
        let webview = match o["webview"].as_str() {
            Some(page) => Some(self.webview(&window, page)?),
            None => None,
        };

        let js = Context::full(&self.rt).map_err(|e| e.to_string())?;
        let scripts: Vec<String> = o["scripts"].as_array()
            .map(|a| a.iter().filter_map(|v| v.as_str().map(String::from)).collect())
            .unwrap_or_else(|| vec![format!("app/{label}.js")]);
        let win = Win {
            #[cfg(feature = "webview")]
            webview,
            js, gl, scripts, composing: false, surface, gl_ctx, window,
        };
        win.run_scripts(&self.host, label);
        self.ids.insert(win.window.id(), label.to_string());
        self.windows.insert(label.to_string(), win);
        Ok(())
    }

    /// Mode dev : nouveau contexte JS dans les mêmes fenêtres.
    fn reload(&mut self) {
        println!("[L-Crow] rechargement...");
        #[cfg(feature = "webview")]
        self.fermer_page();
        for (label, w) in self.windows.iter_mut() {
            let _ = w.gl_ctx.make_current(&w.surface);
            w.gl.reset();
            w.window.set_ime_allowed(false);
            match Context::full(&self.rt) {
                Ok(js) => w.js = js,
                Err(e) => { eprintln!("[L-Crow] {e}"); continue; }
            }
            w.run_scripts(&self.host, label);
            #[cfg(feature = "webview")]
            if let Some(v) = &w.webview {
                let _ = v.evaluate_script("location.reload()");
            }
        }
    }

    #[cfg(feature = "webview")]
    fn webview(&self, window: &Window, page: &str) -> Result<wry::WebView, String> {
        let proxy = self.host.proxy.clone();
        let url = if page.starts_with("https://") { page.to_string() } else { format!("lcrow://localhost/{page}") };
        let locale = page_locale(&url);
        wry::WebViewBuilder::new()
            .with_custom_protocol("lcrow".into(), |_, req| {
                let path = req.uri().path().trim_start_matches('/').to_string();
                let mime = match path.rsplit('.').next() {
                    Some("html") => "text/html", Some("css") => "text/css", Some("js") => "text/javascript",
                    Some("png") => "image/png", Some("svg") => "image/svg+xml", _ => "application/octet-stream",
                };
                let body = resource(&path);
                wry::http::Response::builder()
                    .status(if body.is_some() { 200 } else { 404 })
                    .header("Content-Type", mime)
                    .body(body.unwrap_or_default())
                    .expect("réponse HTTP")
            })
            // La page web ne peut qu'envoyer des messages, jamais appeler l'OS.
            .with_ipc_handler(move |req| {
                // Seule une page embarquée peut parler à dolphin.rs.
                let nom = if page_locale(&req.uri().to_string()) { "webview-locale" } else { "webview" };
                let _ = proxy.send_event(UserEvent::Message(nom.into(), json!(req.body())));
            })
            // Une page embarquée ne navigue jamais vers le Web.
            .with_navigation_handler(move |u| !locale || page_locale(&u))
            .with_bounds(plein_cadre(window))
            .with_url(url)
            .build_as_child(window)
            .map_err(|e| e.to_string())
    }

    fn broadcast(&self, name: &str, payload: &Value) {
        for w in self.windows.values() {
            w.hook("__onEvent", (name, payload.to_string()));
            #[cfg(feature = "webview")]
            if let Some(v) = w.webview.as_ref().filter(|_| VERS_LA_PAGE.contains(&name)) {
                // Une valeur JSON est un littéral JavaScript : rien du contenu reçu n'est exécuté.
                let js = format!("if(location.protocol!=='https:')window.__lcrowEvent?.({},{payload})", json!(name));
                if let Err(e) = v.evaluate_script(&js) {
                    eprintln!("[L-Crow] WebView : {e}");
                }
            }
        }
    }

    /// Message { event, payload } venant d'une page embarquée.
    fn depuis_la_page(&self, corps: &Value) {
        let Some(m) = corps.as_str().and_then(|s| serde_json::from_str::<Value>(s).ok()) else { return };
        if let Some(name) = m["event"].as_str().filter(|n| DE_LA_PAGE.contains(n)) {
            dolphin::on_event(&self.host.proxy, name, &m["payload"]);
        }
    }

    fn destroy(&mut self, el: &ActiveEventLoop, label: &str) {
        if label == "main" {
            el.exit();
        } else if let Some(w) = self.windows.remove(label) {
            self.ids.remove(&w.window.id());
        }
    }

    /// Fermer "main" quitte l'application : toutes les fenêtres sont consultées.
    fn close(&mut self, el: &ActiveEventLoop, label: &str) {
        let allowed = self.windows.iter()
            .filter(|(l, _)| label == "main" || l.as_str() == label)
            .all(|(_, w)| w.allows_close());
        if allowed {
            // Les cookies de la page ouverte sont enregistrés avant de quitter.
            #[cfg(feature = "webview")]
            if label == "main" {
                self.fermer_page();
            }
            self.destroy(el, label);
        }
    }

    #[cfg(feature = "webview")]
    fn commande_page(&mut self, commande: dolphin::Commande) {
        match commande {
            dolphin::Commande::Ouvrir { onglet, acces, haut, ephemere } => {
                // D'abord enregistrer la page précédente, ensuite ouvrir la nouvelle.
                self.fermer_page();
                let Some(w) = self.windows.get("main") else { return };
                match page::Page::ouvrir(&w.window, &self.host.proxy, onglet, acces, haut, ephemere) {
                    Ok((p, avertissement)) => {
                        self.page = Some(p);
                        if let Some(m) = avertissement {
                            self.etat_page(onglet, "ouverte", &m);
                        }
                    }
                    Err(e) => self.etat_page(onglet, "erreur", &e),
                }
            }
            dolphin::Commande::Naviguer(url) => {
                if let Some(p) = &self.page {
                    p.naviguer(&url);
                }
            }
            dolphin::Commande::Fermer => self.fermer_page(),
            dolphin::Commande::Purger => {
                if let Some(p) = self.page.take() {
                    p.fermer_sans_sauver(); // ne jamais réécrire les cookies avant de détruire le coffre
                }
                if let Some(v) = self.windows.get("main").and_then(|w| w.webview.as_ref()) {
                    let _ = v.focus();
                }
                let message = match page::oublier() {
                    Ok(()) => "Onglets, résultats et sessions effacés.".to_string(),
                    Err(e) => format!("Onglets effacés, mais pas les sessions : {e}"),
                };
                self.broadcast("voix-etat", &json!({ "message": message, "dire": true }));
            }
        }
    }

    #[cfg(feature = "webview")]
    fn fermer_page(&mut self) {
        let Some(p) = self.page.take() else { return };
        let onglet = p.onglet;
        if let Some(m) = p.fermer() {
            eprintln!("[coffre] {m}");
            self.etat_page(onglet, "fermee", &m);
        }
        if let Some(v) = self.windows.get("main").and_then(|w| w.webview.as_ref()) {
            let _ = v.focus();
        }
    }

    #[cfg(feature = "webview")]
    fn etat_page(&self, onglet: u64, etat: &str, message: &str) {
        self.broadcast("page-state", &json!({ "tabId": onglet, "etat": etat, "message": message }));
    }

    fn flush(&mut self, el: &ActiveEventLoop) {
        loop {
            let next = self.host.queue.borrow_mut().pop_front();
            let Some((label, op, a)) = next else { break };
            let on = a[0].as_bool().unwrap_or(true);
            match op {
                0x60 => {
                    if let Ok(name) = arg_str(&a, 0) {
                        dolphin::on_event(&self.host.proxy, name, &a[1]);
                        self.broadcast(name, &a[1]);
                    }
                }
                0x22 => self.close(el, &label),
                0x2C => self.destroy(el, &label),
                0x2B => {
                    let r = arg_str(&a, 0).map(String::from).and_then(|l| self.create(el, &l, a[1].clone()));
                    if let Err(e) = r { eprintln!("[L-Crow] fenêtre : {e}"); }
                }
                _ => {
                    let Some(w) = self.windows.get(&label).map(|w| &w.window) else { continue };
                    match op {
                        0x20 => w.set_title(a[0].as_str().unwrap_or("")),
                        0x21 => { let _ = w.request_inner_size(winit::dpi::LogicalSize::new(a[0].as_f64().unwrap_or(960.0), a[1].as_f64().unwrap_or(640.0))); }
                        0x23 => w.set_decorations(on),
                        0x24 => w.set_window_level(if on { WindowLevel::AlwaysOnTop } else { WindowLevel::Normal }),
                        0x25 => w.set_minimized(true),
                        0x26 => w.set_maximized(on),
                        0x27 => w.set_fullscreen(on.then(|| Fullscreen::Borderless(None))),
                        0x28 => if let Some(m) = w.current_monitor() {
                            let (ms, ws, mp) = (m.size(), w.outer_size(), m.position());
                            w.set_outer_position(winit::dpi::PhysicalPosition::new(
                                mp.x + (ms.width as i32 - ws.width as i32) / 2,
                                mp.y + (ms.height as i32 - ws.height as i32) / 2));
                        },
                        0x29 => match arg_str(&a, 0).and_then(window_icon) {
                            Ok(i) => w.set_window_icon(Some(i)),
                            Err(e) => eprintln!("[L-Crow] icône : {e}"),
                        },
                        0x2A => { let _ = w.drag_window(); }
                        0x2D => {
                            w.set_ime_allowed(true);
                            let v = |i: usize| a[i].as_f64().unwrap_or(0.0);
                            w.set_ime_cursor_area(winit::dpi::LogicalPosition::new(v(0), v(1)), winit::dpi::LogicalSize::new(v(2), v(3)));
                        }
                        0x2E => w.set_ime_allowed(false),
                        _ => {}
                    }
                }
            }
        }
    }

    fn build_tray(&self) -> Result<Option<TrayIcon>, String> {
        let t = &self.host.config["tray"];
        if !t.is_object() { return Ok(None); }
        let menu = Menu::new();
        let custom = t["items"].as_array().into_iter().flatten()
            .filter_map(|i| Some((i["id"].as_str()?, i["label"].as_str()?)));
        for (id, label) in [("show", "Afficher")].into_iter().chain(custom).chain([("quit", "Quitter")]) {
            menu.append(&MenuItem::with_id(id, label, true, None)).map_err(|e| e.to_string())?;
        }
        let (data, w, h) = self.host.config["icon"].as_str().and_then(|p| rgba(p).ok())
            .unwrap_or_else(|| ([90u8, 60, 160, 255].repeat(32 * 32), 32, 32));
        TrayIconBuilder::new()
            .with_menu(Box::new(menu))
            .with_tooltip(t["tooltip"].as_str().unwrap_or("Nova"))
            .with_icon(tray_icon::Icon::from_rgba(data, w, h).map_err(|e| e.to_string())?)
            .build().map(Some).map_err(|e| e.to_string())
    }
}

impl App {
    fn keyboard(&self, w: &Win, event: winit::event::KeyEvent) {
        let pressed = event.state == ElementState::Pressed;
        let key = match &event.logical_key {
            Key::Named(NamedKey::Space) => " ".into(),
            Key::Named(NamedKey::Super) => "Meta".into(),
            Key::Named(k) => format!("{k:?}"),
            Key::Character(c) => c.to_string(),
            Key::Dead(_) => "Dead".into(),
            _ => "Unidentified".into(),
        };
        let code = match event.physical_key { PhysicalKey::Code(c) => format!("{c:?}"), _ => String::new() };
        let m = self.mods;
        let bits = m.control_key() as u8 | (m.shift_key() as u8) << 1 | (m.alt_key() as u8) << 2 | (m.super_key() as u8) << 3;
        w.hook("__onKey", (pressed, key, code, event.repeat, bits));
        // AltGr (Ctrl+Alt sous Windows) doit pouvoir taper @ # € en AZERTY.
        let shortcut = m.super_key() || (m.control_key() && !m.alt_key());
        if let Some(text) = event.text.filter(|_| pressed && !shortcut && !w.composing) {
            if !text.chars().any(char::is_control) { w.hook("__onText", (text.to_string(),)); }
        }
    }
}

impl ApplicationHandler<UserEvent> for App {
    fn resumed(&mut self, el: &ActiveEventLoop) {
        if !self.windows.is_empty() { return; }
        if let Err(e) = self.create(el, "main", json!({})) {
            eprintln!("[L-Crow] démarrage impossible : {e}");
            return el.exit();
        }
        match self.build_tray() {
            Ok(t) => self.tray = t,
            Err(e) => eprintln!("[L-Crow] zone de notification : {e}"),
        }
        self.flush(el);
    }

    fn user_event(&mut self, el: &ActiveEventLoop, event: UserEvent) {
        match event {
            UserEvent::Message(name, payload) if name == "webview-locale" => {
                self.depuis_la_page(&payload);
                self.broadcast("webview", &payload);
            }
            UserEvent::Message(name, payload) => self.broadcast(&name, &payload),
            #[cfg(feature = "webview")]
            UserEvent::Page(commande) => self.commande_page(commande),
            #[cfg(not(feature = "webview"))]
            UserEvent::Page(_) => {}
            UserEvent::Http(id, label, result) => if let Some(w) = self.windows.get(&label) {
                let (error, status, headers, body, url) = match result {
                    Ok(r) => (String::new(), r.status, r.headers, r.body, r.url),
                    Err(e) => (e, 0, vec![], vec![], String::new()),
                };
                let headers = json!(headers.into_iter().collect::<HashMap<_, _>>()).to_string();
                w.js(|ctx| {
                    let body = ArrayBuffer::new(ctx.clone(), body)?;
                    ctx.globals().get::<_, Function>("__onHttp")?.call::<_, ()>((id, error, status, headers, body, url))
                });
            },
        }
        self.flush(el);
    }

    fn window_event(&mut self, el: &ActiveEventLoop, id: WindowId, event: WindowEvent) {
        let Some(label) = self.ids.get(&id).cloned() else { return };
        if matches!(event, WindowEvent::CloseRequested) {
            self.close(el, &label);
            return self.flush(el);
        }
        if let WindowEvent::ModifiersChanged(m) = &event { self.mods = m.state(); }
        if let WindowEvent::Ime(ime) = &event {
            if let Some(w) = self.windows.get_mut(&label) {
                w.composing = matches!(ime, Ime::Preedit(t, _) if !t.is_empty());
            }
        }
        let Some(w) = self.windows.get(&label) else { return };
        match event {
            WindowEvent::Resized(s) => {
                if let (Some(x), Some(y)) = (NonZeroU32::new(s.width), NonZeroU32::new(s.height)) {
                    w.surface.resize(&w.gl_ctx, x, y);
                    w.resized();
                    #[cfg(feature = "webview")]
                    if let Some(v) = &w.webview {
                        let _ = v.set_bounds(plein_cadre(&w.window));
                    }
                    #[cfg(feature = "webview")]
                    if let Some(p) = self.page.as_ref().filter(|_| label == "main") {
                        p.cadrer(&w.window);
                    }
                }
            }
            WindowEvent::ScaleFactorChanged { .. } => w.resized(),
            WindowEvent::CursorMoved { position, .. } => {
                let p = position.to_logical::<f64>(w.window.scale_factor());
                w.hook("__onMouseMove", (p.x, p.y));
            }
            WindowEvent::MouseInput { state, button, .. } => {
                let b = match button { MouseButton::Left => 0, MouseButton::Middle => 1, MouseButton::Right => 2, _ => 3 };
                w.hook("__onMouseBtn", (b, state == ElementState::Pressed));
            }
            WindowEvent::MouseWheel { delta, .. } => {
                // Convention du DOM : deltaY positif = vers le bas.
                let (x, y) = match delta {
                    MouseScrollDelta::LineDelta(x, y) => (-x as f64 * 40.0, -y as f64 * 40.0),
                    MouseScrollDelta::PixelDelta(p) => {
                        let p = p.to_logical::<f64>(w.window.scale_factor());
                        (-p.x, -p.y)
                    }
                };
                w.hook("__onWheel", (x, y));
            }
            WindowEvent::KeyboardInput { event, is_synthetic: false, .. } => self.keyboard(w, event),
            WindowEvent::Ime(Ime::Commit(t)) => w.hook("__onText", (t,)),
            WindowEvent::Ime(Ime::Preedit(t, _)) => w.hook("__onComposition", (t,)),
            WindowEvent::HoveredFile(p) => w.hook("__onFile", ("file-hover", p.to_string_lossy().into_owned())),
            WindowEvent::HoveredFileCancelled => w.hook("__onFile", ("file-hover-cancel", "")),
            WindowEvent::DroppedFile(p) => {
                self.host.grant(Some(p.clone())); // l'utilisateur a choisi ce fichier
                w.hook("__onFile", ("file-drop", p.to_string_lossy().into_owned()));
            }
            WindowEvent::RedrawRequested => {
                w.hook("__onFrame", ());
                if w.gl.dirty.replace(false) {
                    let _ = w.surface.swap_buffers(&w.gl_ctx);
                }
            }
            _ => {}
        }
        self.flush(el);
    }

    fn about_to_wait(&mut self, el: &ActiveEventLoop) {
        #[cfg(target_os = "linux")]
        while gtk::events_pending() { gtk::main_iteration_do(false); }

        while let Ok(e) = MenuEvent::receiver().try_recv() {
            match e.id.0.as_str() {
                "quit" => self.close(el, "main"),
                "show" => if let Some(w) = self.windows.get("main") {
                    w.window.set_minimized(false);
                    w.window.focus_window();
                },
                id => self.broadcast("tray", &json!(id)),
            }
        }

        let now = Instant::now();
        let mut changed = false;
        if let Some((dir, last, next)) = &mut self.dev {
            if now >= *next {
                *next = now + Duration::from_millis(400);
                let current = stamp(dir);
                changed = current != *last;
                *last = current;
            }
        }
        if changed { self.reload(); }

        // ~60 images/s ; un timer plus proche réveille la boucle plus tôt.
        if now >= self.next_frame {
            for w in self.windows.values() { w.window.request_redraw(); }
            self.next_frame = now + Duration::from_millis(16);
        }
        let mut wake = self.next_frame;
        for w in self.windows.values() {
            if let Some(d) = w.tick() { wake = wake.min(now + d); }
        }
        self.flush(el);
        el.set_control_flow(ControlFlow::WaitUntil(wake.max(now + Duration::from_millis(1))));
    }
}

fn main() {
    let config: Value = serde_json::from_str(CONFIG).expect("lcrow.json invalide");
    #[cfg(target_os = "linux")]
    if let Err(e) = gtk::init() { eprintln!("[L-Crow] GTK indisponible : {e}"); }

    let mut builder = EventLoop::<UserEvent>::with_user_event();
    #[cfg(all(target_os = "linux", feature = "webview"))]
    {
        // wry en fenêtre enfant exige X11
        use winit::platform::x11::EventLoopBuilderExtX11;
        builder.with_x11();
    }
    let event_loop = builder.build().expect("boucle d'événements");
    let host = Rc::new(Host::new(config, event_loop.create_proxy()));
    let mut app = App {
        #[cfg(feature = "webview")]
        page: None,
        host,
        rt: Runtime::new().expect("QuickJS"),
        gl_config: None,
        windows: HashMap::new(),
        ids: HashMap::new(),
        tray: None,
        mods: ModifiersState::empty(),
        next_frame: Instant::now(),
        dev: dev_dir().map(|d| { let s = stamp(&d); (d, s, Instant::now()) }),
    };
    event_loop.run_app(&mut app).expect("boucle d'événements");
}

mod gl {
//! Pont OpenGL (sous-ensemble WebGL2) : les objets GL sont vus du JS comme des entiers.
use glow::HasContext;
use std::cell::{Cell, RefCell};
use std::collections::HashMap;
use std::sync::Arc;

struct Table<T> { map: HashMap<u32, T>, next: u32 }
impl<T: Copy> Table<T> {
    fn add(&mut self, v: T) -> f64 { self.next += 1; self.map.insert(self.next, v); self.next as f64 }
    fn get(&self, h: f64) -> Option<T> { self.map.get(&(h as u32)).copied() }
    fn take(&mut self, h: f64) -> Option<T> { self.map.remove(&(h as u32)) }
}
impl<T> Default for Table<T> { fn default() -> Self { Table { map: HashMap::new(), next: 0 } } }

#[derive(Default)]
struct State {
    buffers: Table<glow::Buffer>,
    vaos: Table<glow::VertexArray>,
    shaders: Table<glow::Shader>,
    programs: Table<glow::Program>,
    textures: Table<glow::Texture>,
    fbos: Table<glow::Framebuffer>,
    rbos: Table<glow::Renderbuffer>,
    locs: HashMap<u32, glow::UniformLocation>,
    loc_names: HashMap<(u32, String), u32>,
    stages: HashMap<u32, u32>, // shader -> type
    flip_y: bool,
    premultiply: bool,
    align: usize,
}

pub struct Gl {
    gl: Arc<glow::Context>,
    s: RefCell<State>,
    default_vao: Option<glow::VertexArray>,
    pub dirty: Cell<bool>, // on n'échange les tampons que si quelque chose a été dessiné
}

/// Traduit un shader WebGL1/WebGL2 en GLSL 330 (profil core).
fn translate(src: &str, stage: u32) -> String {
    let src = src.trim_start();
    if let Some(body) = src.strip_prefix("#version 300 es") {
        return format!("#version 330 core{body}");
    }
    if src.starts_with("#version") { return src.to_string(); }
    let vertex = stage == glow::VERTEX_SHADER;
    let body = src
        .replace("attribute ", "in ")
        .replace("varying ", if vertex { "out " } else { "in " })
        .replace("texture2D", "texture")
        .replace("gl_FragColor", "lc_FragColor");
    let out = if vertex { "" } else { "out vec4 lc_FragColor;\n" };
    format!("#version 330 core\n{out}{body}")
}

/// Octets par pixel pour un couple format / type.
fn pixel_size(format: u32, ty: u32) -> Result<usize, String> {
    if matches!(ty, 0x8363 | 0x8033 | 0x8034) { return Ok(2); }
    let comps = match format {
        0x1903 | 0x1902 | 0x1906 | 0x1909 => 1,
        0x8227 | 0x190A => 2,
        0x1907 => 3,
        0x1908 => 4,
        _ => return Err(format!("format de texture non géré : 0x{format:x}")),
    };
    let bytes = match ty {
        0x1401 => 1,
        0x1403 | 0x140B | 0x8D61 => 2,
        0x1405 | 0x1406 => 4,
        _ => return Err(format!("type de texture non géré : 0x{ty:x}")),
    };
    Ok(comps * bytes)
}

fn floats(d: &[u8]) -> Vec<f32> { d.chunks_exact(4).map(|c| f32::from_ne_bytes([c[0], c[1], c[2], c[3]])).collect() }
fn ints(d: &[u8]) -> Vec<i32> { d.chunks_exact(4).map(|c| i32::from_ne_bytes([c[0], c[1], c[2], c[3]])).collect() }

impl Gl {
    pub fn new(gl: Arc<glow::Context>) -> Self {
        // Le profil core exige un VAO ; WebGL en fournit un par défaut.
        let default_vao = unsafe { gl.create_vertex_array().ok() };
        unsafe { gl.bind_vertex_array(default_vao) };
        let s = State { align: 4, ..Default::default() };
        Gl { gl, s: RefCell::new(s), default_vao, dirty: Cell::new(false) }
    }

    /// Libère tous les objets et remet l'état par défaut (rechargement à chaud).
    pub fn reset(&self) {
        let g = &self.gl;
        let s = std::mem::replace(&mut *self.s.borrow_mut(), State { align: 4, ..Default::default() });
        unsafe {
            for v in s.buffers.map.values() { g.delete_buffer(*v) }
            for v in s.vaos.map.values() { g.delete_vertex_array(*v) }
            for v in s.shaders.map.values() { g.delete_shader(*v) }
            for v in s.programs.map.values() { g.delete_program(*v) }
            for v in s.textures.map.values() { g.delete_texture(*v) }
            for v in s.fbos.map.values() { g.delete_framebuffer(*v) }
            for v in s.rbos.map.values() { g.delete_renderbuffer(*v) }
            for cap in [glow::BLEND, glow::DEPTH_TEST, glow::SCISSOR_TEST, glow::CULL_FACE, glow::STENCIL_TEST] { g.disable(cap) }
            g.use_program(None);
            g.bind_framebuffer(glow::FRAMEBUFFER, None);
            g.bind_vertex_array(self.default_vao);
        }
    }

    pub fn call(&self, op: &str, a: &[f64]) -> Result<f64, String> {
        let g = &self.gl;
        let mut s = self.s.borrow_mut();
        let n = |i: usize| a.get(i).copied().unwrap_or(0.0);
        let u = |i: usize| n(i) as i64 as u32;
        let i = |k: usize| n(k) as i32;
        let f = |k: usize| n(k) as f32;
        let b = |k: usize| n(k) != 0.0;
        if op == "clear" || op.starts_with("draw") { self.dirty.set(true); }
        unsafe {
            match op {
                "viewport" => g.viewport(i(0), i(1), i(2), i(3)),
                "scissor" => g.scissor(i(0), i(1), i(2), i(3)),
                "clearColor" => g.clear_color(f(0), f(1), f(2), f(3)),
                "clearDepth" => g.clear_depth_f32(f(0)),
                "clearStencil" => g.clear_stencil(i(0)),
                "clear" => g.clear(u(0)),
                "colorMask" => g.color_mask(b(0), b(1), b(2), b(3)),
                "depthMask" => g.depth_mask(b(0)),
                "depthFunc" => g.depth_func(u(0)),
                "cullFace" => g.cull_face(u(0)),
                "frontFace" => g.front_face(u(0)),
                "lineWidth" => g.line_width(f(0)),
                "enable" => g.enable(u(0)),
                "disable" => g.disable(u(0)),
                "blendFunc" => g.blend_func(u(0), u(1)),
                "blendFuncSeparate" => g.blend_func_separate(u(0), u(1), u(2), u(3)),
                "blendEquation" => g.blend_equation(u(0)),
                "blendEquationSeparate" => g.blend_equation_separate(u(0), u(1)),
                "blendColor" => g.blend_color(f(0), f(1), f(2), f(3)),
                "stencilFunc" => g.stencil_func(u(0), i(1), u(2)),
                "stencilOp" => g.stencil_op(u(0), u(1), u(2)),
                "stencilMask" => g.stencil_mask(u(0)),
                "flush" => g.flush(),
                "getError" => return Ok(g.get_error() as f64),
                "getParameter" => return Ok(g.get_parameter_i32(u(0)) as f64),

                "createBuffer" => return Ok(s.buffers.add(g.create_buffer()?)),
                "bindBuffer" => g.bind_buffer(u(0), s.buffers.get(n(1))),
                "deleteBuffer" => if let Some(v) = s.buffers.take(n(0)) { g.delete_buffer(v) },
                "createVertexArray" => return Ok(s.vaos.add(g.create_vertex_array()?)),
                "bindVertexArray" => g.bind_vertex_array(s.vaos.get(n(0)).or(self.default_vao)),
                "deleteVertexArray" => if let Some(v) = s.vaos.take(n(0)) { g.delete_vertex_array(v) },
                "enableVertexAttribArray" => g.enable_vertex_attrib_array(u(0)),
                "disableVertexAttribArray" => g.disable_vertex_attrib_array(u(0)),
                "vertexAttribPointer" => g.vertex_attrib_pointer_f32(u(0), i(1), u(2), b(3), i(4), i(5)),
                "vertexAttribIPointer" => g.vertex_attrib_pointer_i32(u(0), i(1), u(2), i(3), i(4)),
                "vertexAttribDivisor" => g.vertex_attrib_divisor(u(0), u(1)),

                "createShader" => {
                    let h = s.shaders.add(g.create_shader(u(0))?);
                    s.stages.insert(h as u32, u(0));
                    return Ok(h);
                }
                "compileShader" => if let Some(v) = s.shaders.get(n(0)) { g.compile_shader(v) },
                "deleteShader" => if let Some(v) = s.shaders.take(n(0)) { g.delete_shader(v) },
                "getShaderParameter" => return Ok(s.shaders.get(n(0)).map_or(false, |v| g.get_shader_compile_status(v)) as u8 as f64),
                "createProgram" => return Ok(s.programs.add(g.create_program()?)),
                "attachShader" => if let (Some(p), Some(v)) = (s.programs.get(n(0)), s.shaders.get(n(1))) { g.attach_shader(p, v) },
                "linkProgram" => if let Some(p) = s.programs.get(n(0)) { g.link_program(p) },
                "useProgram" => g.use_program(s.programs.get(n(0))),
                "deleteProgram" => if let Some(p) = s.programs.take(n(0)) { g.delete_program(p) },
                "getProgramParameter" => return Ok(s.programs.get(n(0)).map_or(false, |p| g.get_program_link_status(p)) as u8 as f64),

                "uniform1f" => g.uniform_1_f32(s.locs.get(&u(0)), f(1)),
                "uniform2f" => g.uniform_2_f32(s.locs.get(&u(0)), f(1), f(2)),
                "uniform3f" => g.uniform_3_f32(s.locs.get(&u(0)), f(1), f(2), f(3)),
                "uniform4f" => g.uniform_4_f32(s.locs.get(&u(0)), f(1), f(2), f(3), f(4)),
                "uniform1i" => g.uniform_1_i32(s.locs.get(&u(0)), i(1)),
                "uniform2i" => g.uniform_2_i32(s.locs.get(&u(0)), i(1), i(2)),
                "uniform3i" => g.uniform_3_i32(s.locs.get(&u(0)), i(1), i(2), i(3)),
                "uniform4i" => g.uniform_4_i32(s.locs.get(&u(0)), i(1), i(2), i(3), i(4)),

                "createTexture" => return Ok(s.textures.add(g.create_texture()?)),
                "activeTexture" => g.active_texture(u(0)),
                "bindTexture" => g.bind_texture(u(0), s.textures.get(n(1))),
                "deleteTexture" => if let Some(v) = s.textures.take(n(0)) { g.delete_texture(v) },
                "texParameteri" => g.tex_parameter_i32(u(0), u(1), i(2)),
                "texParameterf" => g.tex_parameter_f32(u(0), u(1), f(2)),
                "generateMipmap" => g.generate_mipmap(u(0)),
                "pixelStorei" => match u(0) {
                    0x9240 => s.flip_y = b(1),
                    0x9241 => s.premultiply = b(1),
                    p => {
                        if p == glow::UNPACK_ALIGNMENT { s.align = (i(1).max(1)) as usize; }
                        g.pixel_store_i32(p, i(1));
                    }
                },

                "createFramebuffer" => return Ok(s.fbos.add(g.create_framebuffer()?)),
                "bindFramebuffer" => g.bind_framebuffer(u(0), s.fbos.get(n(1))),
                "framebufferTexture2D" => g.framebuffer_texture_2d(u(0), u(1), u(2), s.textures.get(n(3)), i(4)),
                "deleteFramebuffer" => if let Some(v) = s.fbos.take(n(0)) { g.delete_framebuffer(v) },
                "createRenderbuffer" => return Ok(s.rbos.add(g.create_renderbuffer()?)),
                "bindRenderbuffer" => g.bind_renderbuffer(u(0), s.rbos.get(n(1))),
                "renderbufferStorage" => {
                    let fmt = if u(1) == 0x84F9 { glow::DEPTH24_STENCIL8 } else { u(1) };
                    g.renderbuffer_storage(u(0), fmt, i(2), i(3));
                }
                "framebufferRenderbuffer" => g.framebuffer_renderbuffer(u(0), u(1), u(2), s.rbos.get(n(3))),
                "deleteRenderbuffer" => if let Some(v) = s.rbos.take(n(0)) { g.delete_renderbuffer(v) },
                "checkFramebufferStatus" => return Ok(g.check_framebuffer_status(u(0)) as f64),

                "drawArrays" => g.draw_arrays(u(0), i(1), i(2)),
                "drawElements" => g.draw_elements(u(0), i(1), u(2), i(3)),
                "drawArraysInstanced" => g.draw_arrays_instanced(u(0), i(1), i(2), i(3)),
                "drawElementsInstanced" => g.draw_elements_instanced(u(0), i(1), u(2), i(3), i(4)),
                _ => return Err(format!("fonction GL non gérée : {op}")),
            }
        }
        Ok(0.0)
    }

    /// Appels qui reçoivent des octets (tampons, uniforms, textures).
    pub fn data(&self, op: &str, a: &[f64], d: &[u8]) -> Result<(), String> {
        let g = &self.gl;
        let s = self.s.borrow_mut();
        let n = |i: usize| a.get(i).copied().unwrap_or(0.0);
        let u = |i: usize| n(i) as i64 as u32;
        let i = |k: usize| n(k) as i32;
        unsafe {
            if op.starts_with("uniform") {
                let loc = s.locs.get(&u(0));
                let t = n(1) != 0.0;
                match op {
                    "uniform1fv" => g.uniform_1_f32_slice(loc, &floats(d)),
                    "uniform2fv" => g.uniform_2_f32_slice(loc, &floats(d)),
                    "uniform3fv" => g.uniform_3_f32_slice(loc, &floats(d)),
                    "uniform4fv" => g.uniform_4_f32_slice(loc, &floats(d)),
                    "uniform1iv" => g.uniform_1_i32_slice(loc, &ints(d)),
                    "uniform2iv" => g.uniform_2_i32_slice(loc, &ints(d)),
                    "uniform3iv" => g.uniform_3_i32_slice(loc, &ints(d)),
                    "uniform4iv" => g.uniform_4_i32_slice(loc, &ints(d)),
                    "uniformMatrix2fv" => g.uniform_matrix_2_f32_slice(loc, t, &floats(d)),
                    "uniformMatrix3fv" => g.uniform_matrix_3_f32_slice(loc, t, &floats(d)),
                    "uniformMatrix4fv" => g.uniform_matrix_4_f32_slice(loc, t, &floats(d)),
                    _ => return Err(format!("fonction GL non gérée : {op}")),
                }
                return Ok(());
            }
            match op {
                "bufferData" => g.buffer_data_u8_slice(u(0), d, u(1)),
                "bufferSubData" => g.buffer_sub_data_u8_slice(u(0), i(1), d),
                // a = [cible, niveau, formatInterne, largeur, hauteur, format, type, x, y, aDesDonnées]
                "texImage2D" | "texSubImage2D" => {
                    let (target, level, w, h) = (u(0), i(1), i(3), i(4));
                    let (mut internal, mut format, ty) = (u(2), u(5), u(6));
                    let bpp = pixel_size(format, ty)?;
                    let row = w.max(0) as usize * bpp;
                    let stride = row.div_ceil(s.align) * s.align;
                    let has = n(9) != 0.0;
                    let mut px = d.to_vec();
                    if has {
                        let need = if h > 0 { stride * (h as usize - 1) + row } else { 0 };
                        if px.len() < need { return Err(format!("texture : {} octets reçus, {need} attendus", px.len())); }
                        if s.premultiply && format == glow::RGBA && ty == glow::UNSIGNED_BYTE {
                            for p in px.chunks_exact_mut(4) {
                                for c in 0..3 { p[c] = ((p[c] as u16 * p[3] as u16 + 127) / 255) as u8; }
                            }
                        }
                        if s.flip_y && h > 1 {
                            let src = px.clone();
                            for y in 0..h as usize {
                                let from = (h as usize - 1 - y) * stride;
                                px[y * stride..y * stride + row].copy_from_slice(&src[from..from + row]);
                            }
                        }
                    }
                    // ALPHA / LUMINANCE n'existent plus en profil core : on les émule.
                    let swizzle = match format {
                        0x1906 => Some([glow::ZERO, glow::ZERO, glow::ZERO, glow::RED]),
                        0x1909 => Some([glow::RED, glow::RED, glow::RED, glow::ONE]),
                        0x190A => Some([glow::RED, glow::RED, glow::RED, glow::GREEN]),
                        _ => None,
                    };
                    if swizzle.is_some() {
                        let two = format == 0x190A;
                        internal = if two { glow::RG8 } else { glow::R8 };
                        format = if two { glow::RG } else { glow::RED };
                    }
                    if op == "texImage2D" {
                        g.tex_image_2d(target, level, internal as i32, w, h, 0, format, ty, has.then_some(&px[..]));
                        if let Some(sw) = swizzle {
                            for (k, v) in sw.iter().enumerate() {
                                g.tex_parameter_i32(target, glow::TEXTURE_SWIZZLE_R + k as u32, *v as i32);
                            }
                        }
                    } else {
                        g.tex_sub_image_2d(target, level, i(7), i(8), w, h, format, ty, glow::PixelUnpackData::Slice(&px));
                    }
                }
                _ => return Err(format!("fonction GL non gérée : {op}")),
            }
        }
        Ok(())
    }

    /// Appels texte : sources, noms d'attributs et d'uniforms.
    pub fn name(&self, op: &str, h: f64, text: &str, index: u32) -> Result<f64, String> {
        let g = &self.gl;
        let mut s = self.s.borrow_mut();
        unsafe {
            match op {
                "shaderSource" => if let Some(v) = s.shaders.get(h) {
                    let stage = s.stages.get(&(h as u32)).copied().unwrap_or(0);
                    g.shader_source(v, &translate(text, stage));
                },
                "getAttribLocation" => {
                    let p = s.programs.get(h).ok_or("programme inconnu")?;
                    return Ok(g.get_attrib_location(p, text).map_or(-1.0, |v| v as f64));
                }
                "bindAttribLocation" => if let Some(p) = s.programs.get(h) { g.bind_attrib_location(p, index, text) },
                "getUniformLocation" => {
                    let key = (h as u32, text.to_string());
                    if let Some(id) = s.loc_names.get(&key) { return Ok(*id as f64); }
                    let p = s.programs.get(h).ok_or("programme inconnu")?;
                    let Some(loc) = g.get_uniform_location(p, text) else { return Ok(0.0) };
                    let id = s.locs.len() as u32 + 1;
                    s.locs.insert(id, loc);
                    s.loc_names.insert(key, id);
                    return Ok(id as f64);
                }
                _ => return Err(format!("fonction GL non gérée : {op}")),
            }
        }
        Ok(0.0)
    }

    pub fn log(&self, program: bool, h: f64) -> String {
        let s = self.s.borrow();
        unsafe {
            if program { s.programs.get(h).map(|p| self.gl.get_program_info_log(p)) }
            else { s.shaders.get(h).map(|v| self.gl.get_shader_info_log(v)) }
        }.unwrap_or_default()
    }

    pub fn read_pixels(&self, a: &[f64]) -> Result<Vec<u8>, String> {
        let n = |i: usize| a.get(i).copied().unwrap_or(0.0) as i32;
        let (w, h) = (n(2).clamp(0, 16384), n(3).clamp(0, 16384));
        let mut out = vec![0u8; w as usize * h as usize * 4];
        unsafe {
            self.gl.read_pixels(n(0), n(1), w, h, glow::RGBA, glow::UNSIGNED_BYTE, glow::PixelPackData::Slice(&mut out));
        }
        Ok(out)
    }
}
}

mod net {
//! Client HTTP (dans un thread), limité aux adresses autorisées par lcrow.json.
use std::time::Duration;
use url::Url;

pub struct Response { pub status: u16, pub headers: Vec<(String, String)>, pub body: Vec<u8>, pub url: String }

pub fn check(url: &str, rules: &[String]) -> Result<Url, String> {
    let u = Url::parse(url).map_err(|e| format!("URL invalide : {e}"))?;
    let ok = matches!(u.scheme(), "http" | "https") && rules.iter().any(|r| {
        if r == "https://" || r == "http://" { return u.as_str().starts_with(r.as_str()); }
        // La barre finale empêche api.exemple.com.pirate.net de passer.
        let r = if r.ends_with('/') { r.clone() } else { format!("{r}/") };
        u.as_str().starts_with(&r)
    });
    if ok { Ok(u) } else { Err(format!("adresse non autorisée (voir http.allow) : {url}")) }
}

pub fn request(mut method: String, url: &str, mut headers: Vec<(String, String)>, mut body: Vec<u8>, rules: &[String]) -> Result<Response, String> {
    let agent: ureq::Agent = ureq::Agent::config_builder()
        .timeout_global(Some(Duration::from_secs(30)))
        .max_redirects(0)
        .max_redirects_will_error(false)
        .http_status_as_error(false)
        .build()
        .into();
    let mut url = check(url, rules)?;
    for _ in 0..6 {
        let mut b = ureq::http::Request::builder().method(method.as_str()).uri(url.as_str());
        for (k, v) in &headers { b = b.header(k.as_str(), v.as_str()); }
        let res = if body.is_empty() {
            agent.run(b.body(()).map_err(|e| e.to_string())?)
        } else {
            agent.run(b.body(body.clone()).map_err(|e| e.to_string())?)
        };
        let mut res = res.map_err(|e| e.to_string())?;
        let status = res.status().as_u16();
        let location = res.headers().get("location").and_then(|v| v.to_str().ok()).map(String::from);
        if let (301 | 302 | 303 | 307 | 308, Some(loc)) = (status, location) {
            let next = url.join(&loc).map_err(|e| e.to_string())?;
            let next = check(next.as_str(), rules)?;
            if next.origin() != url.origin() {
                headers.retain(|(k, _)| !k.eq_ignore_ascii_case("authorization") && !k.eq_ignore_ascii_case("cookie"));
            }
            if status <= 303 && method != "HEAD" { method = "GET".into(); body.clear(); }
            url = next;
            continue;
        }
        let headers = res.headers().iter()
            .map(|(k, v)| (k.to_string(), String::from_utf8_lossy(v.as_bytes()).into_owned()))
            .collect();
        let body = res.body_mut().with_config().limit(50 * 1024 * 1024).read_to_vec().map_err(|e| e.to_string())?;
        return Ok(Response { status, headers, body, url: url.to_string() });
    }
    Err("trop de redirections".into())
}
}

mod text {
//! Rendu de texte : police TTF/OTF -> image RGBA (blanc, alpha = couverture) pour texImage2D.
use fontdue::layout::{CoordinateSystem, Layout, LayoutSettings, TextStyle};
use fontdue::{Font, FontSettings};

pub struct Image { pub width: u32, pub height: u32, pub data: Vec<u8> }

pub fn load(bytes: &[u8]) -> Result<Font, String> {
    Font::from_bytes(bytes, FontSettings::default()).map_err(|e| format!("police invalide : {e}"))
}

/// max_width <= 0 : pas de retour à la ligne automatique.
pub fn render(font: &Font, text: &str, size: f32, max_width: f32) -> Result<Image, String> {
    let size = size.clamp(4.0, 512.0);
    let mut layout = Layout::new(CoordinateSystem::PositiveYDown);
    layout.reset(&LayoutSettings { max_width: (max_width > 0.0).then_some(max_width), ..Default::default() });
    layout.append(&[font], &TextStyle::new(text, size, 0));

    let right = layout.glyphs().iter().fold(1.0f32, |m, g| {
        let advance = font.metrics_indexed(g.key.glyph_index, size).advance_width;
        m.max(g.x + advance.max(g.width as f32))
    });
    let (w, h) = (right.ceil() as usize, layout.height().ceil().max(1.0) as usize);
    if w > 4096 || h > 4096 { return Err(format!("texte trop grand : {w} x {h}")); }

    let mut data = [255u8, 255, 255, 0].repeat(w * h);
    for g in layout.glyphs() {
        if g.width == 0 { continue; }
        let (_, bitmap) = font.rasterize_config(g.key);
        for (i, cover) in bitmap.iter().enumerate() {
            let x = g.x.round() as i64 + (i % g.width) as i64;
            let y = g.y.round() as i64 + (i / g.width) as i64;
            if x >= 0 && y >= 0 && (x as usize) < w && (y as usize) < h {
                let alpha = &mut data[(y as usize * w + x as usize) * 4 + 3];
                *alpha = (*alpha).max(*cover);
            }
        }
    }
    Ok(Image { width: w as u32, height: h as u32, data })
}
}

// ============================================================================
// 4. NAVCORE
// ============================================================================

#[allow(dead_code)]
pub mod robot1_resolver {
    pub const SEUIL: u8 = 70;
    const MAX_URLS: usize = 5;
    const MAX_SAISIE: usize = 512;

    #[derive(Debug, Clone, PartialEq)]
    pub struct Cible {
        pub url: String,
        pub score: u8,
    }

    #[derive(Debug, Default)]
    pub struct Resolution {
        /// URLs directes ou issues des règles, meilleur score d'abord (5 au plus).
        pub cibles: Vec<Cible>,
        /// Pages de recherche personnalisées (passées via `resoudre_avec`), si besoin.
        pub replis: Vec<String>,
        /// Vrai quand aucune cible sûre ne suffit et qu'il faut se replier sur la WebView.
        pub repli_webview: bool,
    }

    pub const REPLIS_DEFAUT: &[&str] = &[];

    // Une règle par ligne : mots déclencheurs (sans accents) | score | URL.
    const REGLES: &str = "\
amazon|92|https://www.amazon.fr/s?k={q}
wiki,wikipedia|92|https://fr.wikipedia.org/w/index.php?search={q}
youtube,yt|92|https://www.youtube.com/results?search_query={q}
github|92|https://github.com/search?q={q}
gitlab|90|https://gitlab.com/search?search={q}
crate,crates|88|https://crates.io/search?q={q}
docs,docsrs|88|https://docs.rs/releases/search?query={q}
mdn|90|https://developer.mozilla.org/fr/search?q={q}
stackoverflow|90|https://stackoverflow.com/search?q={q}
pypi|88|https://pypi.org/search/?q={q}
npm|88|https://www.npmjs.com/search?q={q}
reddit|88|https://www.reddit.com/search/?q={q}
ebay|90|https://www.ebay.fr/sch/i.html?_nkw={q}
maps,carte,itineraire|78|https://www.openstreetmap.org/search?query={q}
definition,dico|80|https://fr.wiktionary.org/w/index.php?search={q}";

    // Indices d'une vraie question (sans accents) : une règle ne suffit probablement pas.
    const MOTS_QUESTION: &[&str] = &[
        "comment", "pourquoi", "quel", "quelle", "quels", "quelles", "combien", "quand",
        "meilleur", "meilleure", "comparatif", "avis", "qui", "ou", "est-ce", "peut-on",
        "difference", "tutoriel", "explique", "guide", "how", "why", "what", "which",
        "when", "where", "who", "best", "vs", "versus",
    ];

    const TLD_LONGS: &[&str] = &[
        "com", "org", "net", "edu", "gov", "int", "info", "biz", "app", "dev", "xyz", "online",
        "site", "shop", "store", "tech", "blog", "cloud", "africa", "paris",
    ];

    /// Normalise en minuscules ASCII sans accents pour des correspondances souples.
    pub fn normaliser_mot(s: &str) -> String {
        let mut out = String::with_capacity(s.len());
        for c in s.chars().flat_map(|ch| ch.to_lowercase()) {
            match c {
                'à' | 'á' | 'â' | 'ã' | 'ä' | 'å' => out.push('a'),
                'ç' => out.push('c'),
                'è' | 'é' | 'ê' | 'ë' => out.push('e'),
                'ì' | 'í' | 'î' | 'ï' => out.push('i'),
                'ñ' => out.push('n'),
                'ò' | 'ó' | 'ô' | 'õ' | 'ö' => out.push('o'),
                'ù' | 'ú' | 'û' | 'ü' => out.push('u'),
                'ý' | 'ÿ' => out.push('y'),
                'œ' => out.push_str("oe"),
                'æ' => out.push_str("ae"),
                'ß' => out.push_str("ss"),
                _ => out.push(c),
            }
        }
        out
    }

    /// Sources publiques interrogées directement par Nova (extraits + vignettes).
    pub fn sources_natives(saisie: &str) -> Vec<(String, &'static str, u8)> {
        let saisie = saisie.trim();
        if saisie.is_empty() {
            return Vec::new();
        }
        let q = encoder(saisie);
        vec![
            (
                format!("https://fr.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch={q}&gsrlimit=5&prop=extracts|pageimages|info&exintro=1&explaintext=1&exchars=300&piprop=thumbnail&pithumbsize=320&inprop=url&format=json"),
                "https://fr.wikipedia.org/wiki/",
                56,
            ),
            (
                format!("https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch={q}&gsrlimit=4&prop=extracts|pageimages|info&exintro=1&explaintext=1&exchars=300&piprop=thumbnail&pithumbsize=320&inprop=url&format=json"),
                "https://en.wikipedia.org/wiki/",
                50,
            ),
            (
                format!("https://fr.wiktionary.org/w/api.php?action=query&generator=search&gsrsearch={q}&gsrlimit=3&prop=extracts|info&exintro=1&explaintext=1&exchars=260&inprop=url&format=json"),
                "https://fr.wiktionary.org/wiki/",
                48,
            ),
            (
                format!("https://www.wikidata.org/w/api.php?action=wbsearchentities&search={q}&language=fr&limit=3&format=json"),
                "https://www.wikidata.org/entity/",
                42,
            ),
        ]
    }

    pub fn resoudre(saisie: &str) -> Resolution {
        resoudre_avec(saisie, REPLIS_DEFAUT)
    }

    pub fn resoudre_avec(saisie: &str, replis: &[&str]) -> Resolution {
        let saisie: String = saisie.trim().chars().take(MAX_SAISIE).collect();
        if saisie.is_empty() {
            return Resolution::default();
        }
        if let Some(url) = url_directe(&saisie) {
            return Resolution {
                cibles: vec![Cible { url, score: 100 }],
                replis: Vec::new(),
                repli_webview: false,
            };
        }

        let mots: Vec<&str> = saisie.split_whitespace().collect();
        let bas: Vec<String> = mots
            .iter()
            .map(|m| normaliser_mot(m.trim_matches(|c: char| !c.is_alphanumeric())))
            .collect();
        let question = saisie.ends_with('?')
            || bas.iter().any(|m| MOTS_QUESTION.contains(&m.as_str()));

        let mut cibles: Vec<Cible> = Vec::new();
        for ligne in REGLES.lines() {
            let mut champs = ligne.splitn(3, '|');
            let (Some(cles), Some(base), Some(modele)) =
                (champs.next(), champs.next(), champs.next())
            else {
                continue;
            };
            let Some(pos) = bas.iter().position(|m| cles.split(',').any(|c| c == m)) else {
                continue;
            };

            let reste: Vec<&str> = mots
                .iter()
                .enumerate()
                .filter(|(i, _)| *i != pos)
                .map(|(_, m)| *m)
                .collect();

            let mut score: i32 = base.parse().unwrap_or(0);
            if pos != 0 {
                // « chaussures amazon » reste clair ; au milieu d'une phrase, beaucoup moins.
                score -= if pos == mots.len() - 1 { 8 } else { 35 };
            }
            if question {
                score -= 30;
            }
            score -= 5 * reste.len().saturating_sub(4) as i32;

            let url = if reste.is_empty() {
                racine(modele)
            } else {
                modele.replace("{q}", &encoder(&reste.join(" ")))
            };
            cibles.push(Cible { url, score: score.clamp(0, 100) as u8 });
        }

        cibles.sort_by_key(|c| std::cmp::Reverse(c.score));
        cibles.truncate(MAX_URLS);

        let insuffisant = cibles.first().is_none_or(|c| c.score < SEUIL);
        let replis: Vec<String> = if insuffisant {
            let q = encoder(&saisie);
            replis.iter().map(|m| m.replace("{q}", &q)).collect()
        } else {
            Vec::new()
        };
        let repli_webview = insuffisant && replis.is_empty();
        Resolution { cibles, replis, repli_webview }
    }

    /// Indique si la réponse d'un repli est un blocage. L'appelant passe alors au
    /// repli suivant ou affiche une carte « Accès Direct » ; il n'insiste pas.
    pub fn est_bloque(statut: u16, corps: &str) -> bool {
        matches!(statut, 202 | 403 | 429)
            || corps.contains("id=\"challenge-form\"")
            || corps.contains("anomaly.js")
    }

    fn racine(modele: &str) -> String {
        let debut = "https://".len();
        match modele[debut..].find('/') {
            Some(i) => modele[..debut + i + 1].to_string(),
            None => modele.to_string(),
        }
    }

    /// Seuls http et https passent : `javascript:`, `data:` ou `file:` partent en recherche.
    fn url_directe(s: &str) -> Option<String> {
        if s.chars().any(|c| c.is_whitespace() || c.is_control() || c == '\\') {
            return None;
        }
        let bas = s.to_ascii_lowercase();
        let (schema, reste) = if bas.starts_with("https://") {
            ("https://", &s[8..])
        } else if bas.starts_with("http://") {
            ("http://", &s[7..])
        } else {
            ("", s)
        };
        let fin = reste.find(['/', '?', '#']).unwrap_or(reste.len());
        let autorite = &reste[..fin];
        // « banque.com@pirate.example » n'est jamais traité comme une adresse.
        if autorite.contains('@') {
            return None;
        }
        let (hote, port) = match autorite.rsplit_once(':') {
            Some((h, p)) => (h, Some(p)),
            None => (autorite, None),
        };
        if port.is_some_and(|p| p.parse::<u16>().is_err()) || !hote_valide(hote, !schema.is_empty()) {
            return None;
        }
        let schema = if !schema.is_empty() {
            schema
        } else if hote.eq_ignore_ascii_case("localhost") || hote.parse::<std::net::Ipv4Addr>().is_ok() {
            "http://"
        } else {
            "https://"
        };
        Some(format!("{schema}{reste}"))
    }

    fn hote_valide(hote: &str, avec_schema: bool) -> bool {
        if hote.eq_ignore_ascii_case("localhost") || hote.parse::<std::net::Ipv4Addr>().is_ok() {
            return true;
        }
        let parties: Vec<&str> = hote.split('.').collect();
        let bien_forme = parties.iter().all(|p| {
            !p.is_empty()
                && !p.starts_with('-')
                && !p.ends_with('-')
                && p.chars().all(|c| c.is_alphanumeric() || c == '-')
        });
        if !bien_forme {
            return false;
        }
        if avec_schema {
            return true;
        }
        if parties.len() < 2 {
            return false;
        }
        let tld = parties[parties.len() - 1].to_ascii_lowercase();
        (tld.len() == 2 && tld.chars().all(|c| c.is_ascii_alphabetic()))
            || TLD_LONGS.contains(&tld.as_str())
    }

    pub fn encoder(s: &str) -> String {
        let mut sortie = String::with_capacity(s.len());
        for o in s.bytes() {
            match o {
                b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => {
                    sortie.push(o as char)
                }
                b' ' => sortie.push('+'),
                _ => sortie.push_str(&format!("%{o:02X}")),
            }
        }
        sortie
    }
}

#[allow(dead_code)]
pub mod tab_session {
    use crate::net_guard::GardeReseau;
    use std::sync::atomic::{AtomicBool, AtomicUsize, Ordering};
    use std::sync::{Arc, Mutex, MutexGuard};

    pub const PLAFOND: usize = 40 * 1024 * 1024;
    pub const MAX_PAR_RESULTAT: usize = 3 * 1024;
    const MAX_TITRE: usize = 256;
    const MAX_URL: usize = 2048;

    type Action = Box<dyn FnOnce() + Send>;

    #[derive(Default)]
    struct Etat {
        annule: AtomicBool,
        actions: Mutex<(u64, Vec<(u64, Action)>)>,
    }

    /// Signal d'arrêt partagé entre l'onglet et ses requêtes.
    #[derive(Clone, Default)]
    pub struct Annulation(Arc<Etat>);

    fn verrou<T>(m: &Mutex<T>) -> MutexGuard<'_, T> {
        m.lock().unwrap_or_else(|e| e.into_inner())
    }

    impl Annulation {
        pub fn est_annulee(&self) -> bool {
            self.0.annule.load(Ordering::SeqCst)
        }

        /// Enregistre de quoi interrompre une requête (ex. fermer sa socket).
        /// Garder la garde tant que la requête vit ; la lâcher retire l'action.
        #[must_use]
        pub fn a_l_annulation(&self, action: impl FnOnce() + Send + 'static) -> Garde {
            let mut actions = verrou(&self.0.actions);
            if self.est_annulee() {
                drop(actions);
                action();
                return Garde { jeton: self.clone(), id: None };
            }
            actions.0 += 1;
            let id = actions.0;
            actions.1.push((id, Box::new(action)));
            Garde { jeton: self.clone(), id: Some(id) }
        }

        pub fn annuler(&self) {
            let a_executer = {
                let mut actions = verrou(&self.0.actions);
                self.0.annule.store(true, Ordering::SeqCst);
                std::mem::take(&mut actions.1)
            };
            for (_, action) in a_executer {
                action();
            }
        }
    }

    pub struct Garde {
        jeton: Annulation,
        id: Option<u64>,
    }

    impl Drop for Garde {
        fn drop(&mut self) {
            if let Some(id) = self.id {
                verrou(&self.jeton.0.actions).1.retain(|(i, _)| *i != id);
            }
        }
    }

    /// Compteur d'octets d'un onglet, partageable avec les threads du robot.
    #[derive(Clone, Default)]
    pub struct Budget(Arc<AtomicUsize>);

    impl Budget {
        pub fn utilise(&self) -> usize {
            self.0.load(Ordering::SeqCst)
        }

        /// Réserve AVANT d'allouer (page en cours de lecture, etc.).
        /// `None` si le plafond serait dépassé. La place est rendue au `drop`.
        pub fn reserver(&self, octets: usize) -> Option<Reservation> {
            let mut utilise = self.utilise();
            loop {
                let total = utilise.checked_add(octets).filter(|t| *t <= PLAFOND)?;
                match self.0.compare_exchange(utilise, total, Ordering::SeqCst, Ordering::SeqCst) {
                    Ok(_) => break,
                    Err(actuel) => utilise = actuel,
                }
            }
            Some(Reservation { budget: self.clone(), octets })
        }
    }

    pub struct Reservation {
        budget: Budget,
        octets: usize,
    }

    impl Drop for Reservation {
        fn drop(&mut self) {
            self.budget.0.fetch_sub(self.octets, Ordering::SeqCst);
        }
    }

    pub struct Resultat {
        pub titre: Box<str>,
        pub url: Box<str>,
        pub resume: Box<str>,
        _place: Reservation,
    }

    #[derive(Debug, PartialEq)]
    pub enum Refus {
        /// Réponse d'une recherche abandonnée, ou d'un autre onglet.
        Perime,
        UrlTropLongue,
        PlafondAtteint,
    }

    /// Preuve qu'un clic a fait passer l'onglet en Mode Visuel. Le champ est privé :
    /// seul `Onglet::clic_utilisateur` peut la créer, et le coffre l'exige.
    pub struct AutorisationVisuelle {
        url: url::Url,
    }

    impl AutorisationVisuelle {
        pub fn url(&self) -> &url::Url {
            &self.url
        }
    }

    #[derive(Default)]
    pub struct Onglet {
        resultats: Vec<Resultat>,
        budget: Budget,
        jeton: Annulation,
        reseau: Option<Arc<GardeReseau>>,
    }

    impl Onglet {
        pub fn new() -> Self {
            Self::default()
        }

        /// Créé à la première recherche, puis gardé jusqu'à la fermeture de l'onglet :
        /// le rythme par domaine survit d'une recherche à l'autre.
        pub fn reseau(&mut self) -> Result<Arc<GardeReseau>, wreq::Error> {
            if self.reseau.is_none() {
                self.reseau = Some(Arc::new(GardeReseau::new()?));
            }
            Ok(self.reseau.clone().expect("créé juste au-dessus"))
        }

        #[cfg(test)]
        pub fn avec_reseau(reseau: GardeReseau) -> Self {
            let mut onglet = Self::default();
            onglet.reseau = Some(Arc::new(reseau));
            onglet
        }

        pub fn resultats(&self) -> &[Resultat] {
            &self.resultats
        }

        pub fn budget(&self) -> Budget {
            self.budget.clone()
        }

        /// Coupe la recherche précédente, libère ses résultats, rend le nouveau jeton.
        pub fn nouvelle_recherche(&mut self) -> Annulation {
            self.jeton.annuler();
            self.resultats = Vec::new(); // `clear()` garderait la capacité allouée
            self.jeton = Annulation::default();
            self.jeton.clone()
        }

        /// Clic sur un lien : le réseau est coupé, la liste reste pour le retour arrière.
        pub fn ouvrir_lien(&mut self) {
            self.jeton.annuler();
        }

        /// À appeler depuis le gestionnaire de clic de l'interface, et nulle part ailleurs.
        pub fn clic_utilisateur(&mut self, url: &str) -> Option<AutorisationVisuelle> {
            let url = url::Url::parse(url).ok()?;
            if !matches!(url.scheme(), "http" | "https") || url.host_str().is_none() {
                return None;
            }
            self.ouvrir_lien();
            Some(AutorisationVisuelle { url })
        }

        /// Autorise l'ouverture de la WebView éphémère en repli de recherche.
        pub fn repli_recherche(&mut self, url: &str) -> Option<AutorisationVisuelle> {
            let url = url::Url::parse(url).ok()?;
            if !matches!(url.scheme(), "http" | "https") || url.host_str().is_none() {
                return None;
            }
            Some(AutorisationVisuelle { url })
        }

        pub fn ajouter(
            &mut self,
            jeton: &Annulation,
            titre: &str,
            url: &str,
            resume: &str,
        ) -> Result<(), Refus> {
            // Un thread en retard ne doit pas polluer la recherche suivante.
            if !Arc::ptr_eq(&jeton.0, &self.jeton.0) || jeton.est_annulee() {
                return Err(Refus::Perime);
            }
            if url.len() > MAX_URL {
                return Err(Refus::UrlTropLongue); // une URL tronquée serait fausse
            }
            let fixe = std::mem::size_of::<Resultat>();
            let titre = couper(titre, MAX_TITRE);
            let resume = couper(resume, MAX_PAR_RESULTAT - fixe - titre.len() - url.len());
            let taille = fixe + titre.len() + url.len() + resume.len();
            let place = self.budget.reserver(taille).ok_or(Refus::PlafondAtteint)?;
            self.resultats.push(Resultat {
                titre: titre.into(),
                url: url.into(),
                resume: resume.into(),
                _place: place,
            });
            Ok(())
        }
    }

    impl Drop for Onglet {
        /// Rust libère les résultats tout seul ; il reste à arrêter les requêtes,
        /// dont les threads rendent leurs tampons en se terminant.
        fn drop(&mut self) {
            self.jeton.annuler();
        }
    }

    /// Coupe à `max` octets sans casser un caractère UTF-8.
    fn couper(s: &str, max: usize) -> &str {
        let mut fin = max.min(s.len());
        while !s.is_char_boundary(fin) {
            fin -= 1;
        }
        &s[..fin]
    }
}

#[allow(dead_code)]
pub mod net_guard {
    use crate::robot1_resolver::est_bloque;
    use crate::tab_session::{Annulation, Budget, Reservation};
    use futures_util::StreamExt;
    use std::collections::HashMap;
    use std::net::{IpAddr, Ipv4Addr};
    use std::sync::{Arc, Mutex};
    use std::time::{Duration, Instant};
    use tokio::sync::{Notify, Semaphore};
    use url::{Host, Url};
    use wreq::dns::{Addrs, Name, Resolve, Resolving};
    use wreq::header::{CONTENT_TYPE, LOCATION};

    pub const MAX_CORPS: usize = 2 * 1024 * 1024;
    const DEBUT_INSPECTE: usize = 500;
    const MAX_REDIRECTIONS: usize = 5;
    const PARALLELES: usize = 4;
    const SIGNATURES: &[&str] = &["cf-challenge", "just a moment"];

    const EXTENSIONS_BLOQUEES: &[&str] = &[
        "png", "jpg", "jpeg", "gif", "webp", "avif", "svg", "ico", "bmp", "mp4", "webm", "m3u8",
        "mov", "mp3", "ogg", "wav", "woff", "woff2", "ttf", "otf", "eot", "css", "pdf", "zip",
        "apk", "exe", "dmg",
    ];

    // Liste élargie de traqueurs publicitaires, analytiques et télémétrie.
    const TRAQUEURS: &[&str] = &[
        "doubleclick.net", "google-analytics.com", "googletagmanager.com",
        "googlesyndication.com", "googleadservices.com", "connect.facebook.net",
        "pixel.facebook.com", "graph.facebook.com",
        "hotjar.com", "scorecardresearch.com", "criteo.com", "criteo.net", "taboola.com",
        "outbrain.com", "adnxs.com", "amazon-adsystem.com", "segment.io", "segment.com",
        "mixpanel.com", "clarity.ms", "amplitude.com", "heapanalytics.com", "fullstory.com",
        "mouseflow.com", "crazyegg.com", "quantserve.com", "pubmatic.com", "rubiconproject.com",
        "openx.net", "casalemedia.com", "adsrvr.org", "adform.net", "smartadserver.com",
        "teads.tv", "moatads.com", "doubleverify.com", "newrelic.com", "nr-data.net",
        "sentry.io", "bugsnag.com", "datadoghq.com", "analytics.tiktok.com", "ads.tiktok.com",
        "snap.licdn.com", "ads.linkedin.com", "bat.bing.com", "analytics.yahoo.com",
        "matomo.cloud", "plausible.io", "posthog.com", "intercom.io", "drift.com",
    ];

    #[derive(Clone, Copy, PartialEq, Debug)]
    pub enum Genre {
        Page,
        Script,
        Json,
    }

    /// Corps reçu ; sa place reste comptée dans le budget de l'onglet tant qu'il vit.
    pub struct Document {
        pub url: Url,
        pub texte: String,
        _place: Vec<Reservation>,
    }

    pub enum Statut {
        Recu(Document),
        /// `DIRECT_LINK_ONLY` : le site refuse le robot ; afficher la carte « Accès Direct ».
        DirectLinkOnly(Url),
        Filtree(&'static str),
        Echec(String),
        Annulee,
    }

    pub fn ip_publique(ip: IpAddr) -> bool {
        fn v4(ip: Ipv4Addr) -> bool {
            let [a, b, c, _] = ip.octets();
            !(ip.is_private()
                || ip.is_loopback()
                || ip.is_link_local()
                || ip.is_documentation()
                || a == 0
                || a >= 224
                || (a == 100 && (64..128).contains(&b))
                || (a == 192 && b == 0 && c == 0)
                || (a == 198 && (b == 18 || b == 19)))
        }
        match ip {
            IpAddr::V4(ip) => v4(ip),
            IpAddr::V6(ip) => {
                let s = ip.segments();
                let o = ip.octets();
                let fin = Ipv4Addr::new(o[12], o[13], o[14], o[15]);
                if let Some(mappee) = ip.to_ipv4_mapped() {
                    v4(mappee)
                } else if s[..6] == [0x64, 0xff9b, 0, 0, 0, 0] {
                    v4(fin) // NAT64, courant sur les réseaux mobiles en IPv6 seul
                } else {
                    (s[0] & 0xe000) == 0x2000 && s[0] != 0x2002 && !(s[0] == 0x2001 && s[1] == 0x0db8)
                }
            }
        }
    }

    fn sous_domaine(hote: &str, domaine: &str) -> bool {
        hote.strip_suffix(domaine)
            .is_some_and(|reste| reste.is_empty() || reste.ends_with('.'))
    }

    /// Filtre appliqué AVANT chaque requête, redirections comprises.
    pub fn filtrer(url: &Url, local_permis: bool) -> Result<(), &'static str> {
        if !matches!(url.scheme(), "http" | "https") {
            return Err("schéma");
        }
        if !url.username().is_empty() || url.password().is_some() {
            return Err("identifiants dans l'URL");
        }
        let ip = match url.host() {
            Some(Host::Ipv4(ip)) => Some(IpAddr::V4(ip)),
            Some(Host::Ipv6(ip)) => Some(IpAddr::V6(ip)),
            Some(Host::Domain(d)) => {
                let d = d.trim_end_matches('.');
                if !local_permis && (sous_domaine(d, "localhost") || sous_domaine(d, "local")) {
                    return Err("réseau local");
                }
                if TRAQUEURS.iter().any(|t| sous_domaine(d, t)) {
                    return Err("traqueur");
                }
                None
            }
            None => return Err("hôte absent"),
        };
        if !local_permis && ip.is_some_and(|ip| !ip_publique(ip)) {
            return Err("réseau local");
        }
        let chemin = url.path().to_ascii_lowercase();
        let fichier = chemin.rsplit('/').next().unwrap_or("");
        if let Some((_, ext)) = fichier.rsplit_once('.') {
            if EXTENSIONS_BLOQUEES.contains(&ext) {
                return Err("type de ressource");
            }
        }
        Ok(())
    }

    /// Refuse les noms qui pointent vers le réseau local (box, routeur, NAS...).
    struct DnsPublic {
        local_permis: bool,
    }

    impl Resolve for DnsPublic {
        fn resolve(&self, nom: Name) -> Resolving {
            let local_permis = self.local_permis;
            Box::pin(async move {
                let adresses: Vec<_> = tokio::net::lookup_host((nom.as_str(), 0))
                    .await?
                    .filter(|a| local_permis || ip_publique(a.ip()))
                    .collect();
                if adresses.is_empty() {
                    return Err("adresse non publique".into());
                }
                Ok(Box::new(adresses.into_iter()) as Addrs)
            })
        }
    }

    type Rythme = Arc<tokio::sync::Mutex<Option<Instant>>>;

    /// Un par onglet : connexions, sessions TLS et hôtes visités disparaissent avec lui.
    pub struct GardeReseau {
        client: wreq::Client,
        places: Semaphore,
        domaines: Mutex<HashMap<String, Rythme>>,
        local_permis: bool,
    }

    impl GardeReseau {
        pub fn new() -> Result<Self, wreq::Error> {
            Self::construire(false)
        }

        #[cfg(test)]
        pub fn pour_tests() -> Self {
            Self::construire(true).unwrap()
        }

        fn construire(local_permis: bool) -> Result<Self, wreq::Error> {
            // La fonction « cookies » de wreq n'est pas compilée : aucun stockage possible.
            let client = wreq::Client::builder()
                .emulation(wreq_util::Profile::Chrome149)
                .redirect(wreq::redirect::Policy::none())
                .referer(false)
                .no_proxy()
                .dns_resolver(DnsPublic { local_permis })
                .connect_timeout(Duration::from_secs(5))
                .timeout(Duration::from_secs(10))
                .build()?;
            Ok(Self {
                client,
                places: Semaphore::new(PARALLELES),
                domaines: Mutex::default(),
                local_permis,
            })
        }

        /// L'annulation abandonne la requête à n'importe quel stade, connexion comprise.
        pub async fn recuperer(
            &self,
            url: &str,
            genre: Genre,
            jeton: &Annulation,
            budget: &Budget,
        ) -> Statut {
            let signal = Arc::new(Notify::new());
            let reveil = signal.clone();
            let _garde = jeton.a_l_annulation(move || reveil.notify_one());
            tokio::select! {
                biased;
                _ = signal.notified() => Statut::Annulee,
                s = self.suivre(url, genre, budget) => s,
            }
        }

        async fn suivre(&self, url: &str, genre: Genre, budget: &Budget) -> Statut {
            let Ok(mut url) = Url::parse(url) else {
                return Statut::Filtree("URL illisible");
            };
            for _ in 0..=MAX_REDIRECTIONS {
                if let Err(raison) = filtrer(&url, self.local_permis) {
                    return Statut::Filtree(raison);
                }
                // Une requête à la fois par domaine, espacée d'un délai aléatoire.
                let rythme = {
                    let mut d = self.domaines.lock().unwrap_or_else(|e| e.into_inner());
                    d.entry(domaine_racine(&url)).or_default().clone()
                };
                let mut dernier = rythme.lock().await;
                if let Some(t) = *dernier {
                    let attente = Duration::from_millis(250 + alea() % 500);
                    tokio::time::sleep(attente.saturating_sub(t.elapsed())).await;
                }
                let Ok(_place) = self.places.acquire().await else {
                    return Statut::Annulee;
                };
                *dernier = Some(Instant::now());

                let mut requete = self.client.get(url.as_str());
                if genre == Genre::Json {
                    requete = requete
                        .header("User-Agent", "NovaBrowser/1.0 (local search; zero-server)")
                        .header("Accept", "application/json");
                }
                let reponse = match requete.send().await {
                    Ok(r) => r,
                    Err(e) => return Statut::Echec(e.to_string()),
                };
                let code = reponse.status().as_u16();
                if reponse.status().is_redirection() {
                    let suite = reponse
                        .headers()
                        .get(LOCATION)
                        .and_then(|v| v.to_str().ok())
                        .and_then(|v| url.join(v).ok());
                    match suite {
                        Some(s) => url = s,
                        None => return Statut::Echec(format!("redirection {code} sans cible")),
                    }
                    continue;
                }
                if matches!(code, 202 | 403 | 429)
                    || reponse.headers().contains_key("cf-mitigated")
                {
                    return Statut::DirectLinkOnly(url);
                }
                let genre_recu = reponse
                    .headers()
                    .get(CONTENT_TYPE)
                    .and_then(|v| v.to_str().ok())
                    .unwrap_or("")
                    .to_ascii_lowercase();
                let attendu: &[&str] = match genre {
                    Genre::Page => &["text/html", "application/xhtml"],
                    Genre::Script => &["javascript", "ecmascript"],
                    Genre::Json => &["application/json", "text/json"],
                };
                let bon_genre = attendu.iter().any(|a| genre_recu.contains(a));
                // Un 503 peut être une page de défi : on lit son début avant de conclure.
                if !(200..300).contains(&code) && code != 503 {
                    return Statut::Echec(format!("HTTP {code}"));
                }
                if !bon_genre {
                    return Statut::Filtree("type de contenu");
                }

                let mut flux = reponse.bytes_stream();
                let mut corps: Vec<u8> = Vec::new();
                let mut places = Vec::new();
                let mut inspecte = false;
                while let Some(morceau) = flux.next().await {
                    let morceau = match morceau {
                        Ok(m) => m,
                        Err(e) => return Statut::Echec(e.to_string()),
                    };
                    // La taille est comptée après décompression.
                    if corps.len() + morceau.len() > MAX_CORPS {
                        return Statut::Filtree("trop volumineux");
                    }
                    let Some(place) = budget.reserver(morceau.len()) else {
                        return Statut::Filtree("plafond de l'onglet");
                    };
                    places.push(place);
                    corps.extend_from_slice(&morceau);
                    if !inspecte && genre == Genre::Page && corps.len() >= DEBUT_INSPECTE {
                        inspecte = true;
                        if est_un_defi(&corps) {
                            return Statut::DirectLinkOnly(url);
                        }
                    }
                }
                if !inspecte && genre == Genre::Page && est_un_defi(&corps) {
                    return Statut::DirectLinkOnly(url);
                }
                if code == 503 {
                    return Statut::Echec("HTTP 503".into());
                }
                let texte = decoder_texte(&corps, &genre_recu);
                if est_bloque(code, &texte) {
                    return Statut::DirectLinkOnly(url);
                }
                return Statut::Recu(Document { url, texte, _place: places });
            }
            Statut::Echec("trop de redirections".into())
        }
    }

    fn detecter_charset(corps: &[u8], content_type: &str) -> String {
        fn extraire(s: &str) -> Option<String> {
            let bas = s.to_ascii_lowercase();
            let pos = bas.find("charset=")?;
            let suite = bas[pos + 8..].trim_start_matches(|c: char| c == ' ' || c == '"' || c == '\'');
            let nom: String = suite
                .chars()
                .take_while(|c| c.is_ascii_alphanumeric() || *c == '-' || *c == '_')
                .collect();
            if nom.is_empty() { None } else { Some(nom) }
        }
        if let Some(cs) = extraire(content_type) {
            return cs;
        }
        let entete = String::from_utf8_lossy(&corps[..corps.len().min(1024)]);
        extraire(&entete).unwrap_or_else(|| "utf-8".into())
    }

    fn decoder_win1252(octets: &[u8]) -> String {
        const HAUT: [char; 32] = [
            '\u{20AC}', '\u{FFFD}', '\u{201A}', '\u{0192}', '\u{201E}', '\u{2026}', '\u{2020}', '\u{2021}',
            '\u{02C6}', '\u{2030}', '\u{0160}', '\u{2039}', '\u{0152}', '\u{FFFD}', '\u{017D}', '\u{FFFD}',
            '\u{FFFD}', '\u{2018}', '\u{2019}', '\u{201C}', '\u{201D}', '\u{2022}', '\u{2013}', '\u{2014}',
            '\u{02DC}', '\u{2122}', '\u{0161}', '\u{203A}', '\u{0153}', '\u{FFFD}', '\u{017E}', '\u{0178}',
        ];
        octets
            .iter()
            .map(|&b| match b {
                0x80..=0x9F => HAUT[(b - 0x80) as usize],
                _ => b as char,
            })
            .collect()
    }

    fn decoder_texte(corps: &[u8], content_type: &str) -> String {
        let cs = detecter_charset(corps, content_type);
        if matches!(cs.as_str(), "iso-8859-1" | "latin1" | "latin-1" | "windows-1252" | "cp1252") {
            decoder_win1252(corps)
        } else {
            String::from_utf8_lossy(corps).into_owned()
        }
    }

    fn est_un_defi(corps: &[u8]) -> bool {
        let debut = corps[..corps.len().min(DEBUT_INSPECTE)].to_ascii_lowercase();
        SIGNATURES
            .iter()
            .any(|s| debut.windows(s.len()).any(|f| f == s.as_bytes()))
    }

    /// eTLD+1 d'après la liste des suffixes publics ; l'hôte entier pour une adresse IP.
    pub fn domaine_racine(url: &Url) -> String {
        match url.host() {
            Some(Host::Domain(d)) => {
                let d = d.trim_end_matches('.');
                psl::domain_str(d).unwrap_or(d).to_string()
            }
            Some(h) => h.to_string(),
            None => String::new(),
        }
    }

    fn alea() -> u64 {
        let mut o = [0u8; 8];
        let _ = getrandom::fill(&mut o);
        u64::from_le_bytes(o)
    }
}

#[allow(dead_code)]
pub mod engine_bridge {
    use crate::net_guard::{domaine_racine, GardeReseau, Genre, Statut};
    use crate::tab_session::{Annulation, Budget};
    use scraper::{node::Node, Html, Selector};
    use std::time::{Duration, Instant};
    use url::Url;

    const MOTS_SUFFISANTS: usize = 300;
    const MAX_SCRIPTS: usize = 8;
    const MAX_CODE: usize = 1024 * 1024;
    const MEMOIRE_JS: usize = 8 * 1024 * 1024;
    const TEMPS_JS: Duration = Duration::from_millis(500);
    const MAX_TEXTE: usize = 64 * 1024;
    const MAX_BALISES: usize = 20_000;
    const CDN: &[&str] = &[
        "cdnjs.cloudflare.com",
        "cdn.jsdelivr.net",
        "unpkg.com",
        "ajax.googleapis.com",
        "code.jquery.com",
    ];

    pub enum Script {
        Integre(String),
        Externe(String),
    }

    #[derive(Default)]
    pub struct Lecture {
        pub titre: String,
        pub texte: String,
        /// Contenu présent dans le HTML sans exécuter de code (description, JSON-LD, Next.js).
        pub donnees: String,
        pub scripts: Vec<Script>,
    }

    /// La prise pour ton moteur : lire du HTML sans dessiner. Il ne doit rien garder
    /// de l'arbre après le retour.
    pub trait MoteurHeadless {
        fn lire(&self, html: &str) -> Lecture;
    }

    /// Moteur par défaut (html5ever, via `scraper`).
    #[derive(Clone, Copy)]
    pub struct MoteurParDefaut;

    impl MoteurHeadless for MoteurParDefaut {
        fn lire(&self, html: &str) -> Lecture {
            let arbre = Html::parse_document(html);
            let mut l = Lecture::default();
            if let Ok(s) = Selector::parse("title") {
                if let Some(t) = arbre.select(&s).next() {
                    l.titre = normaliser(&t.text().collect::<String>());
                }
            }
            if let Ok(s) = Selector::parse("meta[name=description], meta[property=\"og:description\"]") {
                if let Some(c) = arbre.select(&s).next().and_then(|m| m.value().attr("content")) {
                    ajouter(&mut l.donnees, c);
                }
            }
            if let Ok(s) = Selector::parse("script") {
                for e in arbre.select(&s) {
                    let genre = e.value().attr("type").unwrap_or("").to_ascii_lowercase();
                    let code: String = e.text().collect();
                    if genre == "application/ld+json" || e.value().id() == Some("__NEXT_DATA__") {
                        if let Ok(v) = serde_json::from_str(&code) {
                            textes_json(&v, &mut l.donnees, 0);
                        }
                    } else if matches!(
                        genre.as_str(),
                        "" | "text/javascript" | "application/javascript"
                    ) {
                        match e.value().attr("src") {
                            Some(src) => l.scripts.push(Script::Externe(src.to_string())),
                            None => l.scripts.push(Script::Integre(code)),
                        }
                    }
                }
            }
            // Parcours en une passe : reste linéaire et exclut les zones de bruit (menus, pieds de page...).
            let mut ignore = 0usize;
            for bord in arbre.tree.root().traverse() {
                use ego_tree::iter::Edge;
                let (noeud, entree) = match bord {
                    Edge::Open(n) => (n, true),
                    Edge::Close(n) => (n, false),
                };
                match noeud.value() {
                    Node::Element(e)
                        if matches!(
                            e.name(),
                            "script" | "style" | "noscript" | "template" | "svg" | "head"
                                | "nav" | "header" | "footer" | "aside" | "form"
                        ) =>
                    {
                        if entree {
                            ignore += 1;
                        } else {
                            ignore = ignore.saturating_sub(1);
                        }
                    }
                    Node::Text(t) if entree && ignore == 0 => ajouter(&mut l.texte, &t.text),
                    _ => {}
                }
            }
            l // `arbre` est détruit ici
        }
    }

    fn normaliser(s: &str) -> String {
        s.split_whitespace().collect::<Vec<_>>().join(" ")
    }

    fn ajouter(cible: &mut String, morceau: &str) {
        for mot in morceau.split_whitespace() {
            if cible.len() + mot.len() >= MAX_TEXTE {
                return;
            }
            if !cible.is_empty() {
                cible.push(' ');
            }
            cible.push_str(mot);
        }
    }

    /// Ne garde que les chaînes qui ressemblent à une phrase.
    fn textes_json(v: &serde_json::Value, sortie: &mut String, profondeur: u8) {
        use serde_json::Value;
        if profondeur > 32 {
            return;
        }
        match v {
            Value::String(s) if s.contains(' ') && !s.starts_with("http") => ajouter(sortie, s),
            Value::Array(a) => a.iter().for_each(|v| textes_json(v, sortie, profondeur + 1)),
            Value::Object(o) => o.values().for_each(|v| textes_json(v, sortie, profondeur + 1)),
            _ => {}
        }
    }

    /// Même eTLD+1 que la page, ou CDN de la liste ; jamais de http depuis une page https.
    pub fn script_autorise(page: &Url, script: &Url) -> bool {
        if page.scheme() == "https" && script.scheme() != "https" {
            return false;
        }
        domaine_racine(script) == domaine_racine(page)
            || script.host_str().is_some_and(|h| CDN.contains(&h))
    }

    #[derive(Debug, PartialEq, Clone, Copy)]
    pub enum Origine {
        Html,
        Donnees,
        Scripts,
    }

    pub struct Extrait {
        pub titre: String,
        pub texte: String,
        pub origine: Origine,
        /// Contenu pauvre alors que la page compte sur JavaScript : proposer le Mode Visuel.
        pub incomplet: bool,
    }

    fn mots(s: &str) -> usize {
        s.split_whitespace().count()
    }

    /// Extrait centré autour du premier mot-clé de la requête, avec indices UTF-8 exacts.
    pub fn extrait_pertinent(texte: &str, requete: &str, max_chars: usize) -> String {
        let total = texte.chars().count();
        if total <= max_chars {
            return texte.to_string();
        }
        let norm_req = crate::robot1_resolver::normaliser_mot(requete);
        let termes: Vec<&str> = norm_req
            .split_whitespace()
            .filter(|m| m.chars().count() >= 2)
            .collect();
        // Table octet normalisé -> index de caractère d'origine (immune aux expansions œ/æ/ß).
        let mut norm_texte = String::with_capacity(texte.len());
        let mut orig_par_octet: Vec<usize> = Vec::with_capacity(texte.len());
        for (idx, ch) in texte.chars().enumerate() {
            let mut buf = [0u8; 4];
            let morceau = crate::robot1_resolver::normaliser_mot(ch.encode_utf8(&mut buf));
            for _ in 0..morceau.len() {
                orig_par_octet.push(idx);
            }
            norm_texte.push_str(&morceau);
        }
        let mut meilleur: Option<usize> = None;
        for t in &termes {
            if let Some(byte_pos) = norm_texte.find(t) {
                let char_pos = orig_par_octet.get(byte_pos).copied().unwrap_or(0);
                if meilleur.is_none_or(|m| char_pos < m) {
                    meilleur = Some(char_pos);
                }
            }
        }
        let debut = meilleur
            .map(|p| p.saturating_sub(max_chars / 3))
            .unwrap_or(0);
        let fin = (debut + max_chars).min(total);
        let tranche: String = texte.chars().skip(debut).take(fin - debut).collect();
        let mut sortie = String::new();
        if debut > 0 {
            sortie.push_str("… ");
        }
        sortie.push_str(tranche.trim());
        if fin < total {
            sortie.push_str(" …");
        }
        sortie
    }

    /// Score de pertinence simple (titre pondéré + occurrences dans le texte, sans accents).
    pub fn score_pertinence(titre: &str, texte: &str, requete: &str) -> u32 {
        let norm_req = crate::robot1_resolver::normaliser_mot(requete);
        let norm_titre = crate::robot1_resolver::normaliser_mot(titre);
        let norm_texte = crate::robot1_resolver::normaliser_mot(texte);
        let mut score = 0u32;
        for t in norm_req.split_whitespace().filter(|m| m.chars().count() >= 2) {
            if norm_titre.contains(t) {
                score += 10;
            }
            let occ = norm_texte.matches(t).count().min(3) as u32;
            score += occ * 2;
        }
        score
    }

    /// L'analyse HTML devient quadratique sur des balises très imbriquées, et elle
    /// n'est pas interruptible : on coupe la page avant.
    fn borner(html: &str) -> &str {
        let octets = html.as_bytes();
        let mut ouvertes = 0;
        for i in 0..octets.len().saturating_sub(1) {
            if octets[i] == b'<' && octets[i + 1].is_ascii_alphabetic() {
                ouvertes += 1;
                if ouvertes > MAX_BALISES {
                    return &html[..i];
                }
            }
        }
        html
    }

    pub async fn extraire<M>(
        moteur: &M,
        reseau: &GardeReseau,
        url: &Url,
        html: String,
        jeton: &Annulation,
        budget: &Budget,
    ) -> Extrait
    where
        M: MoteurHeadless + Clone + Send + 'static,
    {
        // L'analyse peut durer : elle ne doit pas retenir les autres pages.
        let moteur = moteur.clone();
        let l = tokio::task::spawn_blocking(move || moteur.lire(borner(&html)))
            .await
            .unwrap_or_default();
        let mut e = Extrait {
            titre: l.titre,
            texte: l.texte,
            origine: Origine::Html,
            incomplet: false,
        };
        if mots(&e.texte) > MOTS_SUFFISANTS {
            return e;
        }
        if mots(&l.donnees) > mots(&e.texte) {
            e.texte = l.donnees;
            e.origine = Origine::Donnees;
        }
        if mots(&e.texte) > MOTS_SUFFISANTS || l.scripts.is_empty() {
            return e;
        }

        let mut codes = Vec::new();
        let mut total = 0;
        for script in l.scripts.into_iter().take(MAX_SCRIPTS) {
            let code = match script {
                Script::Integre(c) => c,
                Script::Externe(src) => {
                    let Some(cible) = url.join(&src).ok().filter(|c| script_autorise(url, c)) else {
                        continue;
                    };
                    match reseau.recuperer(cible.as_str(), Genre::Script, jeton, budget).await {
                        // Revérifié après redirection.
                        Statut::Recu(d) if script_autorise(url, &d.url) => d.texte,
                        _ => continue,
                    }
                }
            };
            total += code.len();
            if total > MAX_CODE {
                break;
            }
            codes.push(code);
        }

        let rendu = match budget.reserver(MEMOIRE_JS) {
            Some(place) if !jeton.est_annulee() => {
                let (adresse, arret) = (url.to_string(), jeton.clone());
                tokio::task::spawn_blocking(move || {
                    let _place = place;
                    executer(&adresse, &codes, &arret)
                })
                .await
                .unwrap_or_default()
            }
            _ => String::new(),
        };
        if mots(&rendu) > mots(&e.texte) {
            e.texte = rendu;
            e.origine = Origine::Scripts;
        }
        e.incomplet = mots(&e.texte) < 50;
        e
    }

    // Un DOM minimal, pas un navigateur : React, Vue et les modules ES n'y tourneront pas.
    const DOM: &str = r#"
var window = globalThis, self = globalThis;
var console = { log(){}, warn(){}, error(){}, info(){}, debug(){} };
var __taches = [], __ids = new Map();
function setTimeout(f) { if (typeof f === 'function' && __taches.length < 100) __taches.push(f); return 0; }
function setInterval() { return 0; }
function clearTimeout() {}
function addEventListener(t, f) { if (t === 'load' || t === 'DOMContentLoaded') setTimeout(f); }
class El {
  constructor(tag) { this.tagName = String(tag).toUpperCase(); this.children = []; this._t = ''; this.style = {}; this.attrs = {}; }
  appendChild(c) { this.children.push(c); return c; }
  append(...c) { c.forEach(x => this.children.push(typeof x === 'string' ? document.createTextNode(x) : x)); }
  setAttribute(k, v) { this.attrs[k] = String(v); if (k === 'id') __ids.set(String(v), this); }
  getAttribute(k) { return this.attrs[k] ?? null; }
  set id(v) { this.setAttribute('id', v); }
  get id() { return this.attrs.id ?? ''; }
  set textContent(v) { this._t = String(v); this.children = []; }
  get textContent() { return this._t; }
  set innerText(v) { this.textContent = v; }
  set innerHTML(v) { this.textContent = String(v).replace(/<[^>]*>/g, ' '); }
  get innerHTML() { return this._t; }
  addEventListener() {}
}
var document = {
  body: new El('body'), head: new El('head'), title: '',
  createElement: t => new El(t),
  createTextNode: v => { const e = new El('#text'); e.textContent = v; return e; },
  getElementById(id) {
    id = String(id);
    if (!__ids.has(id)) { const e = new El('div'); e.id = id; this.body.appendChild(e); }
    return __ids.get(id);
  },
  querySelector(s) { return s === 'body' ? this.body : s[0] === '#' ? this.getElementById(s.slice(1)) : null; },
  querySelectorAll() { return []; },
  write(v) { const e = new El('div'); e.innerHTML = v; this.body.appendChild(e); },
  addEventListener: (t, f) => addEventListener(t, f),
};
var navigator = { userAgent: 'navcore', language: 'fr' };
"#;

    const RECOLTE: &str = r#"
for (let i = 0; i < __taches.length && i < 100; i++) { try { __taches[i](); } catch (_) {} }
(() => {
  const vus = new Set(), pile = [document.body], sortie = [];
  let taille = 0;
  while (pile.length && taille < 65536) {
    const e = pile.pop();
    if (!e || vus.has(e)) continue;
    vus.add(e);
    if (e._t) { sortie.push(e._t); taille += e._t.length; }
    for (let i = (e.children?.length ?? 0) - 1; i >= 0 && pile.length < 10000; i--) pile.push(e.children[i]);
  }
  return sortie.join(' ').slice(0, 65536);
})()
"#;

    /// Aucun accès au réseau, aux fichiers ni au coffre ; mémoire et durée bornées.
    pub fn executer(url: &str, codes: &[String], jeton: &Annulation) -> String {
        let Ok(moteur) = rquickjs::Runtime::new() else {
            return String::new();
        };
        moteur.set_memory_limit(MEMOIRE_JS);
        moteur.set_max_stack_size(256 * 1024);
        let fin = Instant::now() + TEMPS_JS;
        let arret = jeton.clone();
        moteur.set_interrupt_handler(Some(Box::new(move || {
            Instant::now() > fin || arret.est_annulee()
        })));
        let Ok(contexte) = rquickjs::Context::full(&moteur) else {
            return String::new();
        };
        contexte.with(|c| {
            let _ = c.globals().set("__url", url);
            let _ = c.eval::<(), _>(DOM);
            let _ = c.eval::<(), _>("var location = { href: __url };");
            for code in codes {
                if c.eval::<(), _>(code.as_str()).is_err() {
                    let _ = c.catch(); // un script en erreur n'arrête pas les suivants
                }
            }
            let _ = c.drain_jobs(); // promesses en attente
        });
        let brut = contexte.with(|c| c.eval::<String, _>(RECOLTE).unwrap_or_default());
        let mut texte = String::new();
        ajouter(&mut texte, &brut);
        texte
    }
}

#[allow(dead_code)]
pub mod session_vault {
    use crate::tab_session::AutorisationVisuelle;
    use aes_gcm::aead::{Aead, Payload};
    use aes_gcm::{Aes256Gcm, KeyInit, Nonce};
    use serde::{Deserialize, Serialize};
    use std::io::{self, Read, Write};
    use std::path::{Path, PathBuf};
    use std::sync::atomic::AtomicBool;
    use std::sync::Mutex;
    use std::time::{SystemTime, UNIX_EPOCH};

    const ENTETE: &[u8] = b"NVC1";
    const TAILLE_NONCE: usize = 12;
    const MAX_FICHIER: u64 = 2 * 1024 * 1024;
    const MAX_COOKIES: usize = 1000;

    #[derive(Serialize, Deserialize, Clone, PartialEq)]
    pub struct Cookie {
        pub nom: String,
        pub valeur: String,
        pub domaine: String,
        /// Vrai si le cookie n'a pas d'attribut `Domain` : un seul hôte exact.
        pub hote_seul: bool,
        pub chemin: String,
        pub securise: bool,
        pub http_only: bool,
        /// Secondes Unix ; `None` = cookie de session.
        pub expire: Option<u64>,
    }

    #[derive(Debug)]
    pub enum Erreur {
        Fichier(io::Error),
        /// Mauvaise clé ou fichier altéré. Le fichier n'est alors jamais réécrit.
        Dechiffrement,
        Plein,
        /// Clé du coffre perdue ou refusée par le trousseau. Rien n'est écrasé.
        Cle(String),
    }

    impl From<io::Error> for Erreur {
        fn from(e: io::Error) -> Self {
            Erreur::Fichier(e)
        }
    }

    pub struct Coffre {
        chemin: PathBuf,
        chiffre: Aes256Gcm,
        verrou: Mutex<()>,
        /// Une seule visite à la fois : le magasin de la WebView est commun à l'application.
        pub(crate) visite: AtomicBool,
    }

    /// Protège la clé du coffre avec le trousseau du système.
    /// Android : chiffrer/déchiffrer avec une clé du Keystore (non exportable).
    /// iOS : ranger dans le Keychain et rendre un simple identifiant.
    pub trait Trousseau {
        fn proteger(&self, cle: &[u8]) -> Result<Vec<u8>, String>;
        fn reveler(&self, protege: &[u8]) -> Result<Vec<u8>, String>;
    }

    /// Ce que la WebView sait rendre de ses cookies pour une adresse.
    pub enum Releve {
        /// Tous les attributs connus (iOS `WKHTTPCookieStore`).
        Complets(Vec<Cookie>),
        /// Lignes `Set-Cookie` (Android `CookieManagerCompat.getCookieInfo`).
        SetCookie(Vec<String>),
        /// `nom=valeur; nom=valeur` (Android `CookieManager.getCookie`, anciens appareils).
        /// Les attributs déjà connus du coffre sont conservés.
        EnTete(String),
    }

    impl Cookie {
        /// Forme attendue par `CookieManager.setCookie(url, ...)`.
        pub fn en_set_cookie(&self) -> String {
            let mut s = format!("{}={}; Path={}", self.nom, self.valeur, self.chemin);
            if !self.hote_seul {
                s.push_str(&format!("; Domain={}", self.domaine));
            }
            if self.securise {
                s.push_str("; Secure");
            }
            if self.http_only {
                s.push_str("; HttpOnly");
            }
            if let Some(e) = self.expire {
                s.push_str(&format!("; Max-Age={}", e.saturating_sub(maintenant())));
            }
            s
        }
    }

    /// Date d'un attribut `Expires` (RFC 6265, 5.1.1), en secondes Unix.
    fn date_cookie(s: &str) -> Option<u64> {
        const MOIS: [&str; 12] = [
            "jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec",
        ];
        let (mut heure, mut jour, mut mois, mut an) = (None, None, None, None);
        for mot in s
            .split(|c: char| !(c.is_ascii_alphanumeric() || c == ':'))
            .filter(|m| !m.is_empty())
        {
            if heure.is_none() && mot.contains(':') {
                let v: Vec<u64> = mot.split(':').filter_map(|x| x.parse().ok()).collect();
                if let [h @ 0..=23, m @ 0..=59, sec @ 0..=59] = v[..] {
                    heure = Some(h * 3600 + m * 60 + sec);
                    continue;
                }
            }
            if jour.is_none() && mot.len() <= 2 {
                if let Ok(j @ 1..=31) = mot.parse::<u64>() {
                    jour = Some(j);
                    continue;
                }
            }
            if mois.is_none() {
                if let Some(i) = mot
                    .get(..3)
                    .and_then(|d| MOIS.iter().position(|m| d.eq_ignore_ascii_case(m)))
                {
                    mois = Some(i as u64 + 1);
                    continue;
                }
            }
            if an.is_none() && matches!(mot.len(), 2 | 4) {
                an = mot.parse::<u64>().ok().map(|a| match a {
                    0..=69 => a + 2000,
                    70..=99 => a + 1900,
                    _ => a,
                });
            }
        }
        let (heure, jour, mois, an) = (heure?, jour?, mois?, an?);
        if an < 1970 {
            return Some(0);
        }
        let y = if mois <= 2 { an - 1 } else { an };
        let (ere, a) = (y / 400, y % 400);
        let j = (153 * ((mois + 9) % 12) + 2) / 5 + jour - 1;
        let jours = ere * 146_097 + a * 365 + a / 4 - a / 100 + j - 719_468;
        Some(jours * 86_400 + heure)
    }

    fn lire_set_cookie(ligne: &str, url: &url::Url) -> Option<Cookie> {
        let mut parties = ligne.split(';');
        let (nom, valeur) = parties.next()?.split_once('=')?;
        let chemin = match url.path().rfind('/') {
            Some(i) if i > 0 => &url.path()[..i],
            _ => "/",
        };
        let mut c = Cookie {
            nom: nom.trim().into(),
            valeur: valeur.trim().into(),
            domaine: url.host_str()?.into(),
            hote_seul: true,
            chemin: chemin.into(),
            securise: false,
            http_only: false,
            expire: None,
        };
        let mut age = None;
        for partie in parties {
            let (cle, v) = partie.split_once('=').unwrap_or((partie, ""));
            let v = v.trim();
            match cle.trim().to_ascii_lowercase().as_str() {
                "domain" if !v.is_empty() => {
                    c.domaine = v.trim_start_matches('.').to_ascii_lowercase();
                    c.hote_seul = false;
                }
                "path" if v.starts_with('/') => c.chemin = v.into(),
                "secure" => c.securise = true,
                "httponly" => c.http_only = true,
                "max-age" => age = v.parse::<i64>().ok(),
                "expires" => c.expire = date_cookie(v),
                _ => {}
            }
        }
        // `Max-Age` l'emporte sur `Expires`.
        if let Some(a) = age {
            c.expire = Some(u64::try_from(a).ok().filter(|a| *a > 0).map_or(0, |a| {
                maintenant().saturating_add(a)
            }));
        }
        (!c.nom.is_empty()).then_some(c)
    }

    /// Sans attributs : on reprend ceux du cookie injecté du même nom. Un cookie
    /// nouveau reçoit les plus stricts (hôte exact, `HttpOnly`, `Secure` en https).
    fn depuis_en_tete(entete: &str, url: &url::Url, injectes: &[Cookie]) -> Vec<Cookie> {
        let mut libres: Vec<&Cookie> = injectes.iter().collect();
        libres.sort_by_key(|c| std::cmp::Reverse(c.chemin.len())); // ordre des navigateurs
        let mut sortie = Vec::new();
        for paire in entete.split(';') {
            let Some((nom, valeur)) = paire.split_once('=') else {
                continue;
            };
            let (nom, valeur) = (nom.trim(), valeur.trim());
            let mut c = match libres.iter().position(|c| c.nom == nom) {
                Some(i) => libres.remove(i).clone(),
                None => Cookie {
                    nom: nom.into(),
                    valeur: String::new(),
                    domaine: url.host_str().unwrap_or("").into(),
                    hote_seul: true,
                    chemin: "/".into(),
                    securise: url.scheme() == "https",
                    http_only: true,
                    expire: None,
                },
            };
            c.valeur = valeur.into();
            sortie.push(c);
        }
        sortie
    }

    fn fusionner(tous: &mut Vec<Cookie>, hote: &str, recus: Vec<Cookie>) {
        let t = maintenant();
        for mut c in recus {
            // Les WebView rendent souvent « .amazon.fr ».
            c.domaine = c.domaine.trim_start_matches('.').to_ascii_lowercase();
            if !couvre(&c, hote) || !domaine_acceptable(&c) {
                continue;
            }
            tous.retain(|a| identite(a) != identite(&c));
            if c.expire.is_none_or(|e| e > t) {
                tous.push(c);
            }
        }
        tous.retain(|c| c.expire.is_none_or(|e| e > t));
    }

    fn identite(c: &Cookie) -> (String, String, String) {
        let domaine = c.domaine.trim_start_matches('.').to_ascii_lowercase();
        (c.nom.clone(), domaine, c.chemin.clone())
    }

    /// Écriture puis renommage : une coupure ne laisse pas un fichier à moitié écrit.
    fn ecrire_prive(chemin: &Path, parties: &[&[u8]]) -> io::Result<()> {
        let provisoire = chemin.with_extension("tmp");
        let _ = std::fs::remove_file(&provisoire);
        let mut options = std::fs::OpenOptions::new();
        options.write(true).create_new(true);
        #[cfg(unix)]
        std::os::unix::fs::OpenOptionsExt::mode(&mut options, 0o600);
        let mut f = options.open(&provisoire)?;
        for partie in parties {
            f.write_all(partie)?;
        }
        f.sync_all()?;
        std::fs::rename(&provisoire, chemin)
    }

    fn couvre(c: &Cookie, hote: &str) -> bool {
        if c.hote_seul {
            return hote == c.domaine;
        }
        hote == c.domaine
            || (hote.parse::<std::net::IpAddr>().is_err()
                && hote.strip_suffix(&c.domaine).is_some_and(|r| r.ends_with('.')))
    }

    /// Un `Domain=com` ou `Domain=co.uk` s'appliquerait à des sites sans rapport.
    fn domaine_acceptable(c: &Cookie) -> bool {
        c.hote_seul || psl::domain_str(&c.domaine).is_some()
    }

    fn chemin_couvre(cookie: &str, demande: &str) -> bool {
        demande == cookie
            || (demande.starts_with(cookie)
                && (cookie.ends_with('/') || demande[cookie.len()..].starts_with('/')))
    }

    fn maintenant() -> u64 {
        SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map_or(0, |d| d.as_secs())
    }

    impl Coffre {
        /// La clé vient du trousseau du système (Android Keystore, Keychain iOS) ;
        /// le coffre ne l'écrit nulle part.
        pub fn new(chemin: PathBuf, cle: &[u8; 32]) -> Self {
            Self {
                chemin,
                chiffre: Aes256Gcm::new(cle.into()),
                verrou: Mutex::new(()),
                visite: AtomicBool::new(false),
            }
        }

        /// Ouvre le coffre de l'application ; crée la clé au premier lancement et ne
        /// la range que protégée par le trousseau.
        pub fn ouvrir(dossier: &Path, trousseau: &dyn Trousseau) -> Result<Self, Erreur> {
            std::fs::create_dir_all(dossier)?;
            let (chemin, fichier_cle) = (dossier.join("coffre.bin"), dossier.join("cle.bin"));
            let cle: [u8; 32] = match std::fs::read(&fichier_cle) {
                Ok(protege) => trousseau
                    .reveler(&protege)
                    .map_err(Erreur::Cle)?
                    .try_into()
                    .map_err(|_| Erreur::Cle("longueur de clé".into()))?,
                Err(e) if e.kind() == io::ErrorKind::NotFound => {
                    if chemin.exists() {
                        return Err(Erreur::Cle("clé perdue".into()));
                    }
                    let mut cle = [0u8; 32];
                    getrandom::fill(&mut cle).map_err(|_| io::Error::other("aléa indisponible"))?;
                    let protege = trousseau.proteger(&cle).map_err(Erreur::Cle)?;
                    ecrire_prive(&fichier_cle, &[&protege])?;
                    cle
                }
                Err(e) => return Err(e.into()),
            };
            Ok(Self::new(chemin, &cle))
        }

        /// Après `Erreur::Cle`, avec l'accord de l'utilisateur : efface coffre et clé.
        pub fn reinitialiser(dossier: &Path) -> Result<(), Erreur> {
            for nom in ["coffre.bin", "cle.bin"] {
                match std::fs::remove_file(dossier.join(nom)) {
                    Err(e) if e.kind() != io::ErrorKind::NotFound => return Err(e.into()),
                    _ => {}
                }
            }
            Ok(())
        }

        fn charger(&self) -> Result<Vec<Cookie>, Erreur> {
            let fichier = match std::fs::File::open(&self.chemin) {
                Ok(f) => f,
                Err(e) if e.kind() == io::ErrorKind::NotFound => return Ok(Vec::new()),
                Err(e) => return Err(e.into()),
            };
            let mut brut = Vec::new();
            fichier.take(MAX_FICHIER + 1).read_to_end(&mut brut)?;
            if brut.len() as u64 > MAX_FICHIER
                || brut.len() < ENTETE.len() + TAILLE_NONCE
                || !brut.starts_with(ENTETE)
            {
                return Err(Erreur::Dechiffrement);
            }
            let (nonce, secret) = brut[ENTETE.len()..].split_at(TAILLE_NONCE);
            let clair = self
                .chiffre
                .decrypt(Nonce::from_slice(nonce), Payload { msg: secret, aad: ENTETE })
                .map_err(|_| Erreur::Dechiffrement)?;
            serde_json::from_slice(&clair).map_err(|_| Erreur::Dechiffrement)
        }

        fn enregistrer(&self, cookies: &[Cookie]) -> Result<(), Erreur> {
            let clair = serde_json::to_vec(cookies).map_err(io::Error::from)?;
            let mut nonce = [0u8; TAILLE_NONCE];
            getrandom::fill(&mut nonce).map_err(|_| io::Error::other("aléa indisponible"))?;
            let secret = self
                .chiffre
                .encrypt(Nonce::from_slice(&nonce), Payload { msg: &clair, aad: ENTETE })
                .map_err(|_| Erreur::Plein)?;
            if (ENTETE.len() + TAILLE_NONCE + secret.len()) as u64 > MAX_FICHIER {
                return Err(Erreur::Plein);
            }
            ecrire_prive(&self.chemin, &[ENTETE, &nonce, &secret])?;
            Ok(())
        }

        /// Cookies à injecter dans la WebView pour la page cliquée, et elle seule.
        pub fn lire(&self, acces: &AutorisationVisuelle) -> Result<Vec<Cookie>, Erreur> {
            let _v = self.verrou.lock().unwrap_or_else(|e| e.into_inner());
            let url = acces.url();
            let hote = url.host_str().unwrap_or("");
            let t = maintenant();
            Ok(self
                .charger()?
                .into_iter()
                .filter(|c| {
                    couvre(c, hote)
                        && chemin_couvre(&c.chemin, url.path())
                        && (!c.securise || url.scheme() == "https")
                        && c.expire.is_none_or(|e| e > t)
                })
                .collect())
        }

        /// Enregistre les cookies relevés dans la WebView ; ceux d'un autre site sont
        /// ignorés. Un cookie déjà expiré supprime l'ancien (déconnexion).
        pub fn ecrire(
            &self,
            acces: &AutorisationVisuelle,
            recus: Vec<Cookie>,
        ) -> Result<(), Erreur> {
            self.appliquer(acces, &[], recus)
        }

        /// Range l'état de la WebView à la fin d'une visite : un cookie injecté et
        /// disparu (déconnexion) est aussi retiré du coffre.
        pub fn synchroniser(
            &self,
            acces: &AutorisationVisuelle,
            injectes: &[Cookie],
            releve: Releve,
        ) -> Result<(), Erreur> {
            let url = acces.url();
            let recus = match releve {
                Releve::Complets(c) => c,
                Releve::SetCookie(l) => l.iter().filter_map(|l| lire_set_cookie(l, url)).collect(),
                Releve::EnTete(e) => depuis_en_tete(&e, url, injectes),
            };
            self.appliquer(acces, injectes, recus)
        }

        fn appliquer(
            &self,
            acces: &AutorisationVisuelle,
            injectes: &[Cookie],
            recus: Vec<Cookie>,
        ) -> Result<(), Erreur> {
            let _v = self.verrou.lock().unwrap_or_else(|e| e.into_inner());
            let mut tous = self.charger()?;
            let presents: Vec<_> = recus.iter().map(identite).collect();
            tous.retain(|c| {
                let id = identite(c);
                presents.contains(&id) || !injectes.iter().any(|i| identite(i) == id)
            });
            fusionner(&mut tous, acces.url().host_str().unwrap_or(""), recus);
            if tous.len() > MAX_COOKIES {
                return Err(Erreur::Plein);
            }
            self.enregistrer(&tous)
        }

        /// « Tout oublier » : supprime coffre.bin et cle.bin.
        pub fn detruire(&self) -> Result<(), Erreur> {
            let _v = self.verrou.lock().unwrap_or_else(|e| e.into_inner());
            let mut premier_err = None;
            for cible in [self.chemin.clone(), self.chemin.with_file_name("cle.bin")] {
                if let Err(e) = std::fs::remove_file(cible) {
                    if e.kind() != io::ErrorKind::NotFound && premier_err.is_none() {
                        premier_err = Some(e);
                    }
                }
            }
            match premier_err {
                Some(e) => Err(e.into()),
                None => Ok(()),
            }
        }
    }
}

#[allow(dead_code)]
pub mod recherche {
    use crate::engine_bridge::{extraire, Extrait, MoteurParDefaut};
    use crate::net_guard::{GardeReseau, Genre, Statut};
    use crate::robot1_resolver::Resolution;
    use crate::tab_session::{Annulation, Budget, Onglet};
    use futures_util::stream::{FuturesUnordered, StreamExt};
    use std::sync::{Mutex, MutexGuard, Weak};
    use std::time::Instant;
    use tokio::sync::Semaphore;
    use url::Url;

    /// Analyses simultanées : au-delà, la mémoire et le processeur d'un téléphone saturent.
    const EXTRACTIONS: usize = 2;

    pub enum Issue {
        Page(Url, Extrait),
        DirectLinkOnly(Url),
        Filtree(&'static str),
        Echec(String),
        Annulee,
    }

    pub struct Evenement {
        pub url: String,
        pub ms: u128,
        pub issue: Issue,
    }

    pub fn verrou(onglet: &Mutex<Onglet>) -> MutexGuard<'_, Onglet> {
        onglet.lock().unwrap_or_else(|e| e.into_inner())
    }

    async fn traiter(
        reseau: &GardeReseau,
        analyses: &Semaphore,
        url: String,
        repli: bool,
        jeton: &Annulation,
        budget: &Budget,
    ) -> (bool, Evenement) {
        let debut = Instant::now();
        let issue = match reseau.recuperer(&url, Genre::Page, jeton, budget).await {
            Statut::Recu(d) => match analyses.acquire().await {
                Ok(_place) => {
                    let e = extraire(&MoteurParDefaut, reseau, &d.url, d.texte, jeton, budget).await;
                    Issue::Page(d.url, e)
                }
                Err(_) => Issue::Annulee,
            },
            Statut::DirectLinkOnly(u) => Issue::DirectLinkOnly(u),
            Statut::Filtree(r) => Issue::Filtree(r),
            Statut::Echec(e) => Issue::Echec(e),
            Statut::Annulee => Issue::Annulee,
        };
        let ms = debut.elapsed().as_millis();
        (repli, Evenement { url, ms, issue })
    }

    /// Lance toutes les cibles en même temps et appelle `afficher` dès qu'une répond.
    /// Les replis sont essayés un par un, à côté des cibles, jusqu'au premier qui répond.
    ///
    /// L'onglet est passé en `Weak`, verrouillé brièvement et jamais pendant une attente :
    /// l'interface peut relancer, ouvrir un lien ou fermer l'onglet à tout moment.
    pub async fn rechercher(
        onglet: Weak<Mutex<Onglet>>,
        r: Resolution,
        mut afficher: impl FnMut(Evenement),
    ) -> Result<(), wreq::Error> {
        let (jeton, reseau, budget) = {
            let Some(onglet) = onglet.upgrade() else {
                return Ok(());
            };
            let mut o = verrou(&onglet);
            (o.nouvelle_recherche(), o.reseau()?, o.budget())
        };
        let analyses = Semaphore::new(EXTRACTIONS);
        let lancer = |url: String, repli: bool| {
            traiter(&reseau, &analyses, url, repli, &jeton, &budget)
        };

        let mut replis = r.replis.into_iter();
        let mut en_cours: FuturesUnordered<_> =
            r.cibles.into_iter().map(|c| lancer(c.url, false)).collect();
        if let Some(u) = replis.next() {
            en_cours.push(lancer(u, true));
        }

        while let Some((repli, evenement)) = en_cours.next().await {
            // Nouvelle recherche, clic ou fermeture : le reste est abandonné.
            if jeton.est_annulee() {
                break;
            }
            match &evenement.issue {
                Issue::Page(url, e) => {
                    let Some(onglet) = onglet.upgrade() else {
                        break;
                    };
                    let ajout = verrou(&onglet).ajouter(&jeton, &e.titre, url.as_str(), &e.texte);
                    if let Err(refus) = ajout {
                        eprintln!("non gardé : {refus:?}");
                    }
                }
                _ if repli => {
                    if let Some(u) = replis.next() {
                        en_cours.push(lancer(u, true));
                    }
                }
                _ => {}
            }
            afficher(evenement);
        }
        Ok(())
    }
}

/// Pont entre le cœur et l'interface, indépendant du framework d'affichage.
/// `Session::rechercher` envoie les squelettes puis leurs mises à jour ;
/// `Session::visiter` puis `Visite::fermer` encadrent la WebView système.
#[cfg(test)]
#[allow(dead_code)]
mod pont {
    use crate::recherche::{self, verrou, Evenement, Issue};
    use crate::robot1_resolver::{resoudre, Resolution};
    use crate::session_vault::{Coffre, Cookie, Erreur, Releve};
    use crate::tab_session::{AutorisationVisuelle, Onglet};
    use serde::Serialize;
    use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
    use std::sync::{Arc, Mutex};

    const APERCU: usize = 200;

    #[derive(Debug, Clone, PartialEq, Serialize)]
    #[serde(tag = "etat", rename_all = "snake_case")]
    pub enum Etat {
        Squelette,
        Recu { titre: String, apercu: String, incomplet: bool },
        AccesDirect,
        /// Rien à afficher (échec, filtre, abandon) ; la carte garde son lien.
        Indisponible,
    }

    /// Une carte à créer ou à remplacer, identifiée par `(recherche, id)`.
    #[derive(Debug, Clone, PartialEq, Serialize)]
    pub struct Carte {
        /// Numéro croissant : un nouveau numéro signifie « vider l'écran ».
        pub recherche: u64,
        pub id: usize,
        pub url: String,
        #[serde(flatten)]
        pub etat: Etat,
    }

    /// Les quatre gestes que le code natif fournit. Chaque méthode ne rend la main
    /// qu'une fois l'opération faite ; appeler `visiter` et `fermer` hors du fil
    /// de l'interface si elle doit y repasser.
    pub trait WebViewSysteme {
        /// Vide le magasin de cookies (iOS : `WKWebsiteDataStore.nonPersistent()` ;
        /// Android : `removeAllCookies` puis `flush`).
        fn effacer_cookies(&mut self) -> Result<(), String>;
        /// Par l'API native de cookies, jamais en JavaScript.
        fn injecter(&mut self, url: &str, cookie: &Cookie) -> Result<(), String>;
        fn ouvrir(&mut self, url: &str) -> Result<(), String>;
        /// Cookies applicables à `url`, l'adresse cliquée (pas la dernière page vue).
        fn relever(&mut self, url: &str) -> Result<Releve, String>;
    }

    #[derive(Debug)]
    pub enum ErreurVisite {
        AdresseRefusee,
        DejaOuverte,
        WebView(String),
        Coffre(Erreur),
    }

    struct Place(Arc<Coffre>);

    impl Drop for Place {
        fn drop(&mut self) {
            self.0.visite.store(false, Ordering::SeqCst);
        }
    }

    fn prendre(drapeau: &AtomicBool) -> bool {
        drapeau.compare_exchange(false, true, Ordering::SeqCst, Ordering::SeqCst).is_ok()
    }

    /// Une WebView ouverte. Appeler `fermer` quand l'utilisateur la quitte.
    #[must_use]
    pub struct Visite {
        acces: AutorisationVisuelle,
        injectes: Vec<Cookie>,
        place: Place,
        /// Coffre illisible : la page est ouverte sans cookies, à signaler.
        pub avertissement: Option<Erreur>,
    }

    impl Visite {
        pub fn url(&self) -> &str {
            self.acces.url().as_str()
        }

        /// Relève, range, puis efface la WebView, même si le rangement échoue.
        pub fn fermer(self, vue: &mut dyn WebViewSysteme) -> Result<(), ErreurVisite> {
            let range = vue
                .relever(self.url())
                .map_err(ErreurVisite::WebView)
                .and_then(|r| {
                    self.place
                        .0
                        .synchroniser(&self.acces, &self.injectes, r)
                        .map_err(ErreurVisite::Coffre)
                });
            let efface = vue.effacer_cookies().map_err(ErreurVisite::WebView);
            range.and(efface)
        }
    }

    /// Un par onglet. Le `Coffre` est unique pour l'application (son verrou protège le fichier).
    pub struct Session {
        onglet: Arc<Mutex<Onglet>>,
        coffre: Arc<Coffre>,
        numero: AtomicU64,
    }

    impl Session {
        pub fn new(coffre: Arc<Coffre>) -> Self {
            Self::avec_onglet(coffre, Onglet::new())
        }

        fn avec_onglet(coffre: Arc<Coffre>, onglet: Onglet) -> Self {
            Self { onglet: Arc::new(Mutex::new(onglet)), coffre, numero: AtomicU64::new(0) }
        }

        /// À lancer dans un runtime Tokio. `afficher` est appelé hors du fil de
        /// l'interface : à elle de repasser sur son propre fil.
        pub async fn rechercher(
            &self,
            saisie: &str,
            afficher: impl FnMut(Carte),
        ) -> Result<(), wreq::Error> {
            self.suivre(resoudre(saisie), afficher).await
        }

        async fn suivre(
            &self,
            r: Resolution,
            mut afficher: impl FnMut(Carte),
        ) -> Result<(), wreq::Error> {
            let numero = self.numero.fetch_add(1, Ordering::SeqCst) + 1;
            let actuelle = || self.numero.load(Ordering::SeqCst) == numero;

            // Une carte par cible, plus UNE pour toute la chaîne des replis.
            let mut cartes: Vec<Carte> = r
                .cibles
                .iter()
                .map(|c| c.url.clone())
                .chain(r.replis.first().cloned())
                .enumerate()
                .map(|(id, url)| Carte { recherche: numero, id, url, etat: Etat::Squelette })
                .collect();
            cartes.iter().for_each(|c| afficher(c.clone()));

            let cibles: Vec<String> = r.cibles.iter().map(|c| c.url.clone()).collect();
            let replis = r.replis.clone();

            let fin = recherche::rechercher(Arc::downgrade(&self.onglet), r, |e: Evenement| {
                if !actuelle() {
                    return;
                }
                let id = match cibles.iter().position(|u| *u == e.url) {
                    Some(id) => id,
                    // Un repli raté n'est montré que s'il n'en reste aucun à essayer.
                    None if matches!(e.issue, Issue::Page(..)) || replis.last() == Some(&e.url) => {
                        cibles.len()
                    }
                    None => return,
                };
                let Some(carte) = cartes.get_mut(id) else {
                    return;
                };
                carte.url = e.url;
                carte.etat = match e.issue {
                    Issue::Page(finale, p) => {
                        carte.url = finale.into();
                        Etat::Recu {
                            titre: p.titre,
                            apercu: p.texte.chars().take(APERCU).collect(),
                            incomplet: p.incomplet,
                        }
                    }
                    Issue::DirectLinkOnly(u) => {
                        carte.url = u.into();
                        Etat::AccesDirect
                    }
                    Issue::Filtree(_) | Issue::Echec(_) | Issue::Annulee => Etat::Indisponible,
                };
                afficher(carte.clone());
            })
            .await;

            // Après un clic, le cœur abandonne le reste sans événement : aucun squelette
            // ne doit tourner indéfiniment.
            if actuelle() {
                for mut carte in cartes {
                    if carte.etat == Etat::Squelette {
                        carte.etat = Etat::Indisponible;
                        afficher(carte);
                    }
                }
            }
            fin
        }

        /// À appeler depuis le gestionnaire de clic : efface, injecte, ouvre.
        pub fn visiter(
            &self,
            url: &str,
            vue: &mut dyn WebViewSysteme,
        ) -> Result<Visite, ErreurVisite> {
            if !prendre(&self.coffre.visite) {
                return Err(ErreurVisite::DejaOuverte);
            }
            let place = Place(self.coffre.clone());
            let acces = verrou(&self.onglet)
                .clic_utilisateur(url)
                .ok_or(ErreurVisite::AdresseRefusee)?;
            vue.effacer_cookies().map_err(ErreurVisite::WebView)?;
            let (cookies, avertissement) = match self.coffre.lire(&acces) {
                Ok(c) => (c, None),
                Err(e) => (Vec::new(), Some(e)),
            };
            // Seuls les cookies réellement injectés pourront être jugés « disparus ».
            let injectes = cookies
                .into_iter()
                .filter(|c| vue.injecter(acces.url().as_str(), c).is_ok())
                .collect();
            if let Err(e) = vue.ouvrir(acces.url().as_str()) {
                let _ = vue.effacer_cookies();
                return Err(ErreurVisite::WebView(e));
            }
            Ok(Visite { acces, injectes, place, avertissement })
        }

        /// Fermeture de l'onglet : coupe aussitôt les requêtes en cours.
        pub fn fermer(&self) {
            verrou(&self.onglet).ouvrir_lien();
        }
    }

    #[cfg(test)]
    mod tests {
        use super::*;
        use crate::net_guard::GardeReseau;
        use crate::robot1_resolver::Cible;
        use crate::session_vault::Trousseau;
        use std::io::{Read, Write};
        use std::net::TcpListener;
        use std::time::Duration;

        fn serveur() -> String {
            let ecoute = TcpListener::bind("127.0.0.1:0").unwrap();
            let base = format!("http://{}", ecoute.local_addr().unwrap());
            std::thread::spawn(move || {
                for flux in ecoute.incoming() {
                    let mut flux = flux.unwrap();
                    std::thread::spawn(move || {
                        let mut tampon = [0u8; 8192];
                        let n = flux.read(&mut tampon).unwrap_or(0);
                        let requete = String::from_utf8_lossy(&tampon[..n]).into_owned();
                        let (statut, corps) = match requete.split(' ').nth(1) {
                            Some("/ok") => ("200 OK", "<title>Ok</title><p>bonjour</p>"),
                            Some("/muet") => return std::thread::sleep(Duration::from_secs(20)),
                            _ => ("403 Forbidden", ""),
                        };
                        let _ = write!(
                            flux,
                            "HTTP/1.1 {statut}\r\nContent-Type: text/html\r\nConnection: close\r\n\
                             Content-Length: {}\r\n\r\n{corps}",
                            corps.len()
                        );
                    });
                }
            });
            base
        }

        fn session() -> Arc<Session> {
            let coffre = Coffre::new(std::env::temp_dir().join("navcore-pont-absent.bin"), &[1; 32]);
            let onglet = Onglet::avec_reseau(GardeReseau::pour_tests());
            Arc::new(Session::avec_onglet(Arc::new(coffre), onglet))
        }

        fn resolution(cibles: &[String], replis: &[String]) -> Resolution {
            Resolution {
                cibles: cibles.iter().map(|u| Cible { url: u.clone(), score: 50 }).collect(),
                replis: replis.to_vec(),
                repli_webview: false,
            }
        }

        #[tokio::test]
        async fn squelettes_puis_mises_a_jour() {
            let base = serveur();
            let replis = [format!("{base}/non"), format!("{base}/ok")];
            let mut vues = Vec::new();
            session()
                .suivre(resolution(&[format!("{base}/interdit")], &replis), |c| vues.push(c))
                .await
                .unwrap();
            assert_eq!(vues.len(), 4, "2 squelettes, 2 mises à jour : {vues:?}");
            let derniere = |id| vues.iter().rev().find(|c| c.id == id).unwrap();
            assert_eq!(derniere(0).etat, Etat::AccesDirect);
            assert!(matches!(derniere(1).etat, Etat::Recu { .. }));
            assert!(derniere(1).url.ends_with("/ok"));
            let json = serde_json::to_value(derniere(1)).unwrap();
            assert_eq!((json["etat"].as_str(), json["titre"].as_str()), (Some("recu"), Some("Ok")));
        }

        #[tokio::test]
        async fn un_clic_ne_laisse_aucun_squelette() {
            let url = format!("{}/muet", serveur());
            let (s, vues) = (session(), Arc::new(Mutex::new(Vec::new())));
            let (s2, v2, r) = (s.clone(), vues.clone(), resolution(&[url.clone()], &[]));
            let tache = tokio::spawn(async move {
                s2.suivre(r, move |c| v2.lock().unwrap().push(c.etat)).await
            });
            tokio::time::sleep(Duration::from_millis(100)).await;
            let _visite = s.visiter(&url, &mut Fausse::default()).unwrap();
            tache.await.unwrap().unwrap();
            assert_eq!(*vues.lock().unwrap(), [Etat::Squelette, Etat::Indisponible]);
        }

        #[tokio::test]
        async fn une_recherche_remplacee_se_tait() {
            let base = serveur();
            let (s, vues) = (session(), Arc::new(Mutex::new(Vec::new())));
            let (s2, v2) = (s.clone(), vues.clone());
            let r = resolution(&[format!("{base}/muet")], &[]);
            let tache = tokio::spawn(async move {
                s2.suivre(r, move |c| v2.lock().unwrap().push(c.etat)).await
            });
            tokio::time::sleep(Duration::from_millis(100)).await;
            s.suivre(resolution(&[], &[]), |_| {}).await.unwrap();
            tache.await.unwrap().unwrap();
            assert_eq!(*vues.lock().unwrap(), [Etat::Squelette]);
        }

        /// WebView factice : `magasin` joue le rôle de ses cookies.
        #[derive(Default)]
        struct Fausse {
            magasin: Vec<Cookie>,
            /// Forme du relevé : 0 complet, 1 Set-Cookie, 2 en-tête.
            forme: u8,
            panne: bool,
        }

        impl WebViewSysteme for Fausse {
            fn effacer_cookies(&mut self) -> Result<(), String> {
                self.magasin.clear();
                Ok(())
            }
            fn injecter(&mut self, _: &str, c: &Cookie) -> Result<(), String> {
                self.magasin.push(c.clone());
                Ok(())
            }
            fn ouvrir(&mut self, _: &str) -> Result<(), String> {
                Ok(())
            }
            fn relever(&mut self, _: &str) -> Result<Releve, String> {
                if self.panne {
                    return Err("WebView tuée".into());
                }
                let m = &self.magasin;
                Ok(match self.forme {
                    0 => Releve::Complets(m.clone()),
                    1 => Releve::SetCookie(m.iter().map(Cookie::en_set_cookie).collect()),
                    _ => Releve::EnTete(
                        m.iter().map(|c| format!("{}={}", c.nom, c.valeur)).collect::<Vec<_>>().join("; "),
                    ),
                })
            }
        }

        struct Masque;

        impl Trousseau for Masque {
            fn proteger(&self, cle: &[u8]) -> Result<Vec<u8>, String> {
                Ok(cle.iter().map(|o| o ^ 0x5a).collect())
            }
            fn reveler(&self, protege: &[u8]) -> Result<Vec<u8>, String> {
                self.proteger(protege)
            }
        }

        struct Refus;

        impl Trousseau for Refus {
            fn proteger(&self, _: &[u8]) -> Result<Vec<u8>, String> {
                Err("refus".into())
            }
            fn reveler(&self, _: &[u8]) -> Result<Vec<u8>, String> {
                Err("refus".into())
            }
        }

        fn dossier(nom: &str) -> std::path::PathBuf {
            let d = std::env::temp_dir().join(format!("navcore-{nom}-{}", std::process::id()));
            let _ = std::fs::remove_dir_all(&d);
            d
        }

        fn cookie(nom: &str, valeur: &str) -> Cookie {
            Cookie {
                nom: nom.into(),
                valeur: valeur.into(),
                domaine: ".amazon.fr".into(),
                hote_seul: false,
                chemin: "/".into(),
                securise: true,
                http_only: true,
                expire: Some(4_000_000_000),
            }
        }

        #[test]
        fn connexion_puis_deconnexion_dans_les_trois_formes() {
            const URL: &str = "https://www.amazon.fr/panier";
            for forme in 0..3 {
                let d = dossier(&format!("visite{forme}"));
                let coffre = Arc::new(Coffre::ouvrir(&d, &Masque).unwrap());
                let s = Session::new(coffre.clone());
                let mut vue = Fausse { forme, ..Default::default() };

                let v = s.visiter(URL, &mut vue).unwrap();
                assert!(matches!(s.visiter(URL, &mut vue), Err(ErreurVisite::DejaOuverte)));
                vue.magasin.push(cookie("session", "A"));
                vue.magasin.push(cookie("langue", "fr"));
                v.fermer(&mut vue).unwrap();
                assert!(vue.magasin.is_empty(), "rien ne reste dans la WebView");

                let v = s.visiter(URL, &mut vue).unwrap();
                assert_eq!(vue.magasin.len(), 2, "forme {forme}");
                vue.magasin.retain(|c| c.nom != "session"); // déconnexion
                vue.magasin[0].valeur = "en".into();
                v.fermer(&mut vue).unwrap();

                let v = s.visiter(URL, &mut vue).unwrap();
                assert_eq!(vue.magasin.len(), 1, "forme {forme}");
                assert_eq!((vue.magasin[0].nom.as_str(), vue.magasin[0].valeur.as_str()), ("langue", "en"));
                // Relevé impossible : le coffre reste intact.
                vue.panne = true;
                assert!(v.fermer(&mut vue).is_err());
                vue.panne = false;
                let v = s.visiter(URL, &mut vue).unwrap();
                assert_eq!(vue.magasin.len(), 1);
                v.fermer(&mut vue).unwrap();
                std::fs::remove_dir_all(d).unwrap();
            }
        }

        #[test]
        fn set_cookie_et_dates() {
            let d = dossier("dates");
            let s = Session::new(Arc::new(Coffre::ouvrir(&d, &Masque).unwrap()));
            let mut vue = Fausse::default();
            let v = s.visiter("https://a.example/x/y", &mut vue).unwrap();
            let acces = verrou(&s.onglet).clic_utilisateur("https://a.example/x/y").unwrap();
            let lignes = [
                "futur=1; path=/; expires=Fri, 01-Jan-2100 00:00:00 GMT",
                "passe=1; path=/; Expires=Thu, 01 Jan 1970 00:00:01 GMT",
                "nul=1; path=/; Max-Age=0",
                "defaut=1",
            ];
            s.coffre
                .synchroniser(&acces, &[], Releve::SetCookie(lignes.map(String::from).to_vec()))
                .unwrap();
            let lus = s.coffre.lire(&acces).unwrap();
            let noms: Vec<_> = lus.iter().map(|c| (c.nom.as_str(), c.chemin.as_str(), c.expire)).collect();
            assert_eq!(noms, [("futur", "/", Some(4_102_444_800)), ("defaut", "/x", None)]);
            drop(v);
            std::fs::remove_dir_all(d).unwrap();
        }

        #[test]
        fn cle_protegee_et_jamais_ecrasee() {
            let d = dossier("cle");
            let mut vue = Fausse::default();
            let s = Session::new(Arc::new(Coffre::ouvrir(&d, &Masque).unwrap()));
            let v = s.visiter("https://www.amazon.fr/", &mut vue).unwrap();
            vue.magasin.push(cookie("session", "A"));
            v.fermer(&mut vue).unwrap();
            let protege = std::fs::read(d.join("cle.bin")).unwrap();

            assert!(matches!(Coffre::ouvrir(&d, &Refus), Err(Erreur::Cle(_))));
            assert_eq!(std::fs::read(d.join("cle.bin")).unwrap(), protege);
            assert!(Coffre::ouvrir(&d, &Masque).is_ok());
            std::fs::remove_file(d.join("cle.bin")).unwrap();
            assert!(matches!(Coffre::ouvrir(&d, &Masque), Err(Erreur::Cle(_))));
            Coffre::reinitialiser(&d).unwrap();
            assert!(Coffre::ouvrir(&d, &Masque).is_ok());
            std::fs::remove_dir_all(d).unwrap();
        }
    }
}

#[cfg(test)]
mod tests {
    use super::robot1_resolver::*;
    use super::tab_session::*;
    use std::io::Read;
    use std::net::{Shutdown, TcpListener, TcpStream};
    use std::time::{Duration, Instant};

    #[test]
    fn adresses_directes() {
        for (saisie, url) in [
            ("exemple.ga", "https://exemple.ga"),
            ("https://rust-lang.org/learn", "https://rust-lang.org/learn"),
            ("HTTP://Exemple.com", "http://Exemple.com"),
            ("localhost:8080/a", "http://localhost:8080/a"),
            ("192.168.1.1", "http://192.168.1.1"),
        ] {
            let r = resoudre(saisie);
            assert_eq!(r.cibles, vec![Cible { url: url.into(), score: 100 }], "{saisie}");
            assert!(r.replis.is_empty());
        }
    }

    #[test]
    fn fausses_adresses() {
        for s in [
            "javascript:alert(1)",
            "file:///etc/passwd",
            "banque.com@pirate.example",
            "rapport.final",
            "3.14",
            "exemple.com:99999",
            "bonjour",
        ] {
            assert!(resoudre(s).cibles.iter().all(|c| c.score < 100), "{s}");
        }
    }

    #[test]
    fn regles_et_seuil() {
        let r = resoudre("amazon chaussures de course");
        assert_eq!(r.cibles[0].url, "https://www.amazon.fr/s?k=chaussures+de+course");
        assert!(r.cibles[0].score >= SEUIL && r.replis.is_empty());

        let r = resoudre("Wiki Gabon");
        assert_eq!(r.cibles[0].url, "https://fr.wikipedia.org/w/index.php?search=Gabon");

        assert_eq!(resoudre("youtube").cibles[0].url, "https://www.youtube.com/");

        let r = resoudre("comment vendre sur amazon depuis Libreville ?");
        assert!(r.cibles[0].score < SEUIL);
        assert!(r.replis.is_empty() && r.repli_webview);

        let r = resoudre("météo & marées");
        assert!(r.cibles.is_empty() && r.repli_webview);
        assert_eq!(resoudre("amazon, casque").cibles[0].url, "https://www.amazon.fr/s?k=casque");
        assert_eq!(resoudre("Wikipédia?").cibles[0].url, "https://fr.wikipedia.org/");
    }

    #[test]
    fn limites_du_resolveur() {
        let r = resoudre("amazon wiki youtube github mdn reddit ebay");
        assert_eq!(r.cibles.len(), 5);
        assert!(resoudre("   ").cibles.is_empty() && resoudre("   ").replis.is_empty() && !resoudre("   ").repli_webview);
        let srcs = sources_natives("test");
        assert!(!srcs.is_empty());
        assert!(srcs.iter().all(|(u, _, _)| !u.contains("duck") && !u.contains("brave")));
    }

    #[test]
    fn blocages() {
        assert!(est_bloque(202, ""));
        assert!(est_bloque(429, ""));
        assert!(est_bloque(200, "<form id=\"challenge-form\">"));
        assert!(!est_bloque(200, "<a>Créer un captcha en Rust</a>"));
    }

    #[test]
    fn resultats_bornes_et_comptes() {
        let mut o = Onglet::new();
        let j = o.nouvelle_recherche();
        o.ajouter(&j, &"é".repeat(1000), "https://a.example", &"€".repeat(5000)).unwrap();
        let taille = o.budget().utilise();
        assert!(taille <= MAX_PAR_RESULTAT && taille > MAX_PAR_RESULTAT - 4);
        let long = format!("https://a.example/{}", "x".repeat(3000));
        assert_eq!(o.ajouter(&j, "t", &long, "r"), Err(Refus::UrlTropLongue));
        o.nouvelle_recherche();
        assert_eq!(o.budget().utilise(), 0);
    }

    #[test]
    fn plafond_40_mo() {
        let mut o = Onglet::new();
        let j = o.nouvelle_recherche();
        let page = o.budget().reserver(PLAFOND - 10).unwrap();
        assert!(o.budget().reserver(11).is_none());
        assert!(o.budget().reserver(usize::MAX).is_none());
        assert_eq!(o.ajouter(&j, "t", "https://a.example", "r"), Err(Refus::PlafondAtteint));
        drop(page);
        assert!(o.ajouter(&j, "t", "https://a.example", "r").is_ok());
    }

    #[test]
    fn reponses_perimees_et_isolation() {
        let (mut a, mut b) = (Onglet::new(), Onglet::new());
        let ancien = a.nouvelle_recherche();
        let neuf = a.nouvelle_recherche();
        let autre = b.nouvelle_recherche();
        assert!(ancien.est_annulee());
        assert_eq!(a.ajouter(&ancien, "t", "u", "r"), Err(Refus::Perime));
        assert_eq!(a.ajouter(&autre, "t", "u", "r"), Err(Refus::Perime));
        a.ajouter(&neuf, "t", "u", "r").unwrap();
        a.ouvrir_lien();
        assert_eq!(a.resultats().len(), 1);
        assert_eq!(a.ajouter(&neuf, "t", "u", "r"), Err(Refus::Perime));
        assert!(!autre.est_annulee());
    }

    #[test]
    fn fermer_l_onglet_coupe_une_lecture_reseau() {
        let serveur = TcpListener::bind("127.0.0.1:0").unwrap();
        let mut client = TcpStream::connect(serveur.local_addr().unwrap()).unwrap();
        let (_muet, _) = serveur.accept().unwrap(); // ne répondra jamais
        client.set_read_timeout(Some(Duration::from_secs(10))).unwrap();

        let mut onglet = Onglet::new();
        let jeton = onglet.nouvelle_recherche();
        let budget = onglet.budget();
        let socket = client.try_clone().unwrap();
        let garde = jeton.a_l_annulation(move || {
            let _ = socket.shutdown(Shutdown::Both);
        });
        let robot = std::thread::spawn(move || {
            let _tampon = budget.reserver(64 * 1024).unwrap();
            let _garde = garde;
            let _ = client.read(&mut [0u8; 64]);
        });

        std::thread::sleep(Duration::from_millis(50));
        let compteur = onglet.budget();
        let debut = Instant::now();
        drop(onglet);
        robot.join().unwrap();
        assert!(debut.elapsed() < Duration::from_secs(2));
        assert_eq!(compteur.utilise(), 0);
    }
}

#[cfg(test)]
mod tests_modules_3_a_5 {
    use super::engine_bridge::*;
    use super::net_guard::*;
    use super::recherche::*;
    use super::robot1_resolver::{Cible, Resolution};
    use super::session_vault::*;
    use super::tab_session::*;
    use std::io::{Read, Write};
    use std::net::TcpListener;
    use std::sync::{Arc, Mutex};
    use std::time::{Duration, Instant};
    use url::Url;

    type Reponse = (&'static str, Vec<(&'static str, String)>, Vec<u8>);

    /// Petit serveur local ; garde les requêtes reçues pour les vérifier.
    fn serveur(route: fn(&str) -> Reponse) -> (String, Arc<Mutex<Vec<String>>>) {
        let ecoute = TcpListener::bind("127.0.0.1:0").unwrap();
        let base = format!("http://{}", ecoute.local_addr().unwrap());
        let recues = Arc::new(Mutex::new(Vec::new()));
        let journal = recues.clone();
        std::thread::spawn(move || {
            for flux in ecoute.incoming() {
                let mut flux = flux.unwrap();
                let journal = journal.clone();
                std::thread::spawn(move || {
                    let mut tampon = [0u8; 8192];
                    let n = flux.read(&mut tampon).unwrap_or(0);
                    let requete = String::from_utf8_lossy(&tampon[..n]).into_owned();
                    let chemin = requete.split(' ').nth(1).unwrap_or("/").to_string();
                    journal.lock().unwrap().push(requete);
                    if chemin == "/muet" {
                        std::thread::sleep(Duration::from_secs(20));
                        return;
                    }
                    let (statut, entetes, corps) = route(&chemin);
                    let mut tete = format!(
                        "HTTP/1.1 {statut}\r\nConnection: close\r\nContent-Length: {}\r\n",
                        corps.len()
                    );
                    for (k, v) in entetes {
                        tete.push_str(&format!("{k}: {v}\r\n"));
                    }
                    let _ = flux.write_all(format!("{tete}\r\n").as_bytes());
                    let _ = flux.write_all(&corps);
                });
            }
        });
        (base, recues)
    }

    fn html(corps: impl Into<Vec<u8>>) -> Reponse {
        ("200 OK", vec![("Content-Type", "text/html".into())], corps.into())
    }

    fn routes(chemin: &str) -> Reponse {
        match chemin {
            "/ok" => {
                let mut r = html("<title>Ok</title><p>bonjour</p>");
                r.1.push(("Set-Cookie", "suivi=1; Path=/".into()));
                r
            }
            "/defi" => html(format!("<title>Just a moment...</title>{}", "x".repeat(900))),
            "/interdit" => ("403 Forbidden", vec![], vec![]),
            "/vers-traqueur" => (
                "302 Found",
                vec![("Location", "https://www.google-analytics.com/c".into())],
                vec![],
            ),
            "/vers-image" => ("302 Found", vec![("Location", "/photo.PNG".into())], vec![]),
            "/binaire" => ("200 OK", vec![("Content-Type", "image/png".into())], vec![1, 2, 3]),
            "/enorme" => html(vec![b'a'; MAX_CORPS + 1]),
            "/gzip" => {
                let mut z = flate2::write::GzEncoder::new(Vec::new(), Default::default());
                z.write_all(b"<p>texte compresse</p>").unwrap();
                let mut r = html(z.finish().unwrap());
                r.1.push(("Content-Encoding", "gzip".into()));
                r
            }
            "/lent" => {
                std::thread::sleep(Duration::from_secs(1));
                html("<p>lent</p>")
            }
            "/app.js" => (
                "200 OK",
                vec![("Content-Type", "application/javascript".into())],
                b"document.getElementById('root').textContent = 'mot '.repeat(80)".to_vec(),
            ),
            _ => ("404 Not Found", vec![], vec![]),
        }
    }

    #[test]
    fn filtre_avant_requete() {
        for u in [
            "file:///etc/passwd",
            "https://a.example/photo.jpg?x=1",
            "https://a.example/style.css",
            "https://stats.doubleclick.net/x",
            "http://moi:secret@a.example/",
            "http://localhost/admin",
            "http://127.0.0.1/",
            "http://2130706433/",
            "http://0x7f.1/",
            "http://192.168.1.1/",
            "http://169.254.169.254/latest",
            "http://[::1]/",
            "http://[::ffff:10.0.0.1]/",
            "http://[64:ff9b::c0a8:101]/",
            "http://box.local/",
        ] {
            assert!(filtrer(&Url::parse(u).unwrap(), false).is_err(), "{u}");
        }
        for u in ["https://rust-lang.org/learn", "http://8.8.8.8/", "https://pasdoubleclick.net/"] {
            assert!(filtrer(&Url::parse(u).unwrap(), false).is_ok(), "{u}");
        }
    }

    async fn obtenir(reseau: &GardeReseau, url: String) -> Statut {
        let mut o = Onglet::new();
        let j = o.nouvelle_recherche();
        reseau.recuperer(&url, Genre::Page, &j, &o.budget()).await
    }

    #[tokio::test]
    async fn reponses_du_reseau() {
        let (base, recues) = serveur(routes);
        let g = GardeReseau::pour_tests();
        assert!(matches!(obtenir(&g, format!("{base}/ok")).await, Statut::Recu(_)));
        assert!(matches!(obtenir(&g, format!("{base}/ok")).await, Statut::Recu(_)));
        assert!(matches!(obtenir(&g, format!("{base}/defi")).await, Statut::DirectLinkOnly(_)));
        assert!(matches!(obtenir(&g, format!("{base}/interdit")).await, Statut::DirectLinkOnly(_)));
        assert!(matches!(obtenir(&g, format!("{base}/vers-traqueur")).await, Statut::Filtree("traqueur")));
        assert!(matches!(obtenir(&g, format!("{base}/vers-image")).await, Statut::Filtree(_)));
        assert!(matches!(obtenir(&g, format!("{base}/binaire")).await, Statut::Filtree(_)));
        assert!(matches!(obtenir(&g, format!("{base}/enorme")).await, Statut::Filtree(_)));
        match obtenir(&g, format!("{base}/gzip")).await {
            Statut::Recu(d) => assert!(d.texte.contains("texte compresse")),
            _ => panic!("gzip"),
        }
        let recues = recues.lock().unwrap();
        assert!(recues.iter().all(|r| !r.to_ascii_lowercase().contains("\r\ncookie:")));
        assert!(!recues.iter().any(|r| r.contains("photo.PNG")));
    }

    #[tokio::test]
    async fn fermeture_pendant_une_requete() {
        let (base, _) = serveur(routes);
        let g = Arc::new(GardeReseau::pour_tests());
        let mut o = Onglet::new();
        let j = o.nouvelle_recherche();
        let (budget, url) = (o.budget(), format!("{base}/muet"));
        let robot = tokio::spawn(async move { g.recuperer(&url, Genre::Page, &j, &budget).await });
        tokio::time::sleep(Duration::from_millis(100)).await;
        let debut = Instant::now();
        drop(o);
        assert!(matches!(robot.await.unwrap(), Statut::Annulee));
        assert!(debut.elapsed() < Duration::from_secs(1));
    }

    async fn lire(base: &str, page: &str) -> Extrait {
        let g = GardeReseau::pour_tests();
        let mut o = Onglet::new();
        let j = o.nouvelle_recherche();
        let url = Url::parse(base).unwrap();
        let e = extraire(&MoteurParDefaut, &g, &url, page.to_string(), &j, &o.budget()).await;
        assert_eq!(o.budget().utilise(), 0);
        e
    }

    #[tokio::test]
    async fn extraction() {
        let (base, recues) = serveur(routes);
        let long = format!(
            "<style>p{{}}</style><p>{}</p><script src=/app.js></script>",
            "texte ".repeat(301)
        );
        let e = lire(&base, &long).await;
        assert_eq!((e.origine, e.texte.split(' ').count()), (Origine::Html, 301));
        assert!(recues.lock().unwrap().is_empty(), "aucun script demandé");

        let e = lire(&base, "<div id=root></div><script src=/app.js></script>").await;
        assert_eq!(e.origine, Origine::Scripts);
        assert!(!e.incomplet && e.texte.starts_with("mot mot"));

        let next = r#"<div id=__next></div><script id="__NEXT_DATA__" type="application/json">
            {"props":{"titre":"Des chaussures de course legeres","u":"https://a b"}}</script>"#;
        let e = lire(&base, next).await;
        assert_eq!(e.origine, Origine::Donnees);
        assert_eq!(e.texte, "Des chaussures de course legeres");
    }

    #[tokio::test]
    async fn page_piegee() {
        let debut = Instant::now();
        lire("https://a.example/", &"<div>".repeat(400_000)).await;
        println!("page piégée : {:?}", debut.elapsed());
        assert!(debut.elapsed() < Duration::from_secs(30));
    }

    fn resolution(cibles: &[String], replis: &[String]) -> Resolution {
        Resolution {
            cibles: cibles.iter().map(|u| Cible { url: u.clone(), score: 90 }).collect(),
            replis: replis.to_vec(),
            repli_webview: false,
        }
    }

    fn onglet_de_test() -> Arc<Mutex<Onglet>> {
        Arc::new(Mutex::new(Onglet::avec_reseau(GardeReseau::pour_tests())))
    }

    /// Lance une recherche et rend les adresses dans l'ordre d'arrivée.
    async fn chercher(o: &Arc<Mutex<Onglet>>, r: Resolution) -> Vec<String> {
        let mut ordre = Vec::new();
        rechercher(Arc::downgrade(o), r, |e| ordre.push(e.url)).await.unwrap();
        ordre
    }

    #[tokio::test]
    async fn cibles_en_parallele_et_au_fil_de_l_eau() {
        let (base, _) = serveur(routes);
        // Deux noms pour le même serveur : deux domaines, donc deux files distinctes.
        let autre = base.replace("127.0.0.1", "localhost");
        let cibles = [format!("{base}/lent"), format!("{autre}/lent"), format!("{autre}/x")];
        let o = onglet_de_test();
        let debut = Instant::now();
        let ordre = chercher(&o, resolution(&cibles[..2], &[])).await;
        assert_eq!(ordre.len(), 2);
        assert!(debut.elapsed() < Duration::from_millis(1800), "{:?}", debut.elapsed());

        let ordre = chercher(&o, resolution(&[cibles[0].clone(), cibles[2].clone()], &[])).await;
        assert_eq!(ordre, [cibles[2].clone(), cibles[0].clone()], "la rapide d'abord");
        assert_eq!(verrou(&o).resultats().len(), 1);
    }

    #[tokio::test]
    async fn replis_un_par_un() {
        let (base, recues) = serveur(routes);
        let replis = [format!("{base}/interdit"), format!("{base}/ok"), format!("{base}/jamais")];
        let ordre = chercher(&onglet_de_test(), resolution(&[], &replis)).await;
        assert_eq!(ordre, replis[..2]);
        assert!(!recues.lock().unwrap().iter().any(|r| r.contains("/jamais")));
    }

    #[tokio::test]
    async fn rythme_garde_entre_deux_recherches() {
        let (base, _) = serveur(routes);
        let page = [format!("{base}/ok")];
        let o = onglet_de_test();
        chercher(&o, resolution(&page, &[])).await;
        let debut = Instant::now();
        chercher(&o, resolution(&page, &[])).await;
        assert!(debut.elapsed() >= Duration::from_millis(200), "{:?}", debut.elapsed());
    }

    #[tokio::test]
    async fn fermer_ou_relancer_pendant_une_recherche() {
        let (base, _) = serveur(routes);
        let muet = [format!("{base}/muet")];
        let o = onglet_de_test();
        // `tokio::spawn` : vérifie aussi que l'interface peut lancer la recherche à part.
        let premiere = tokio::spawn(rechercher(
            Arc::downgrade(&o),
            resolution(&muet, &[]),
            |_| panic!("une recherche abandonnée n'affiche rien"),
        ));
        tokio::time::sleep(Duration::from_millis(100)).await;
        let debut = Instant::now();
        let autre = base.replace("127.0.0.1", "localhost");
        assert_eq!(chercher(&o, resolution(&[format!("{autre}/ok")], &[])).await.len(), 1);
        premiere.await.unwrap().unwrap();

        let derniere = tokio::spawn(rechercher(
            Arc::downgrade(&o),
            resolution(&muet, &[]),
            |_| panic!("onglet fermé"),
        ));
        tokio::time::sleep(Duration::from_millis(100)).await;
        drop(o);
        derniere.await.unwrap().unwrap();
        assert!(debut.elapsed() < Duration::from_secs(3), "{:?}", debut.elapsed());
    }

    #[test]
    fn scripts_autorises() {
        let u = |s| Url::parse(s).unwrap();
        let page = u("https://www.boutique.co.uk/");
        assert!(script_autorise(&page, &u("https://static.boutique.co.uk/a.js")));
        assert!(script_autorise(&page, &u("https://cdn.jsdelivr.net/npm/x.js")));
        assert!(!script_autorise(&page, &u("https://pirate.co.uk/a.js")));
        assert!(!script_autorise(&page, &u("http://www.boutique.co.uk/a.js")));
        assert!(!script_autorise(&u("https://a.github.io/"), &u("https://b.github.io/x.js")));
        assert!(!script_autorise(&u("https://10.0.0.1/"), &u("https://11.0.0.1/x.js")));
    }

    #[test]
    fn javascript_borne() {
        let jeton = Annulation::default();
        for code in [
            "for(;;){}",
            "let a=[]; for(;;) a.push('x'.repeat(100000))",
            "function f(){ f() } f()",
            "function f(){ Promise.resolve().then(f) } f()",
            "setTimeout(function(){ for(;;){} })",
            "document.body.appendChild(document.body)",
            "Array(4294967295).indexOf(1)",
        ] {
            let debut = Instant::now();
            executer("https://a.example/", &[code.into()], &jeton);
            println!("{code} : {:?}", debut.elapsed());
            assert!(debut.elapsed() < Duration::from_secs(3), "{code}");
        }
        let suite = ["throw 1".into(), "document.write(typeof fetch + ' ' + location.href)".into()];
        assert_eq!(executer("https://a.example/", &suite, &jeton), "undefined https://a.example/");
    }

    fn cookie(domaine: &str, hote_seul: bool) -> Cookie {
        Cookie {
            nom: "session".into(),
            valeur: "JETON-SECRET".into(),
            domaine: domaine.into(),
            hote_seul,
            chemin: "/".into(),
            securise: true,
            http_only: true,
            expire: None,
        }
    }

    #[test]
    fn coffre() {
        let dossier = std::env::temp_dir().join(format!("navcore-test-{}", std::process::id()));
        std::fs::create_dir_all(&dossier).unwrap();
        let chemin = dossier.join("coffre.bin");
        let coffre = Coffre::new(chemin.clone(), &[7; 32]);
        let mut o = Onglet::new();
        let amazon = o.clic_utilisateur("https://www.amazon.fr/panier").unwrap();
        coffre
            .ecrire(&amazon, vec![cookie(".Amazon.fr", false), cookie("pirate.example", true), cookie("fr", false)])
            .unwrap();
        assert_eq!(coffre.lire(&amazon).unwrap().len(), 1);
        for u in ["https://pirateamazon.fr/", "https://amazon.fr.pirate.example/", "http://www.amazon.fr/"] {
            assert!(coffre.lire(&o.clic_utilisateur(u).unwrap()).unwrap().is_empty(), "{u}");
        }
        assert!(o.clic_utilisateur("javascript:alert(1)").is_none());

        let brut = std::fs::read(&chemin).unwrap();
        assert!(!brut.windows(12).any(|f| f == b"JETON-SECRET"));
        #[cfg(unix)]
        {
            use std::os::unix::fs::PermissionsExt;
            assert_eq!(std::fs::metadata(&chemin).unwrap().permissions().mode() & 0o777, 0o600);
        }

        let faux = Coffre::new(chemin.clone(), &[8; 32]);
        assert!(matches!(faux.lire(&amazon), Err(Erreur::Dechiffrement)));
        assert!(faux.ecrire(&amazon, vec![cookie("amazon.fr", false)]).is_err());
        assert_eq!(std::fs::read(&chemin).unwrap(), brut, "fichier intact");

        let mut altere = brut.clone();
        *altere.last_mut().unwrap() ^= 1;
        std::fs::write(&chemin, altere).unwrap();
        assert!(coffre.lire(&amazon).is_err());
        std::fs::write(&chemin, brut).unwrap();

        let mut fin = cookie("amazon.fr", false);
        fin.expire = Some(1);
        coffre.ecrire(&amazon, vec![fin]).unwrap();
        assert!(coffre.lire(&amazon).unwrap().is_empty());
        coffre.detruire().unwrap();
        assert!(!chemin.exists());
        std::fs::remove_dir_all(dossier).unwrap();
    }
}

// ============================================================================
// 5. BIBLIOTHÈQUES JAVASCRIPT EMBARQUÉES
// ============================================================================

/// Runtime JavaScript de L-Crow.
const SDK: &str = r####"/**
 * L-Crow v0.3.1 — Runtime & Bundler SDK (Tauri-like natif, rendu GPU sans WebView par défaut)
 * Écosystème : Marteau Noir (GPU) + L-Dolphin (HAL) + L-hawk / L-Shark
 *
 * Fichier tout-en-un :
 * 1. Runtime JS L-Crow (WebGL2 natif, timers, entrées, texte, fichiers, fetch, fenêtres, événements).
 * 2. CLI : node l-crow.js init | update | dev | build
 */

(function (global) {
    'use strict';

    const LCROW_VERSION = '0.3.1';

    // ---------------------------------------------------------------- Opcodes
    const Opcodes = {
        PING: 0x01, SYS_INFO: 0x02,
        FS_READ: 0x10, FS_WRITE: 0x11, FS_READ_DIR: 0x12, FS_EXISTS: 0x13, PATH_DIR: 0x14,
        WIN_TITLE: 0x20, WIN_RESIZE: 0x21, WIN_CLOSE: 0x22, WIN_DECORATIONS: 0x23,
        WIN_ALWAYS_ON_TOP: 0x24, WIN_MINIMIZE: 0x25, WIN_MAXIMIZE: 0x26, WIN_FULLSCREEN: 0x27,
        WIN_CENTER: 0x28, WIN_ICON: 0x29, WIN_DRAG: 0x2A, WIN_CREATE: 0x2B, WIN_DESTROY: 0x2C,
        TEXT_INPUT_START: 0x2D, TEXT_INPUT_STOP: 0x2E,
        NOTIFY: 0x30, DIALOG_OPEN: 0x31, DIALOG_SAVE: 0x32, DIALOG_MESSAGE: 0x33, DIALOG_CONFIRM: 0x34,
        CLIPBOARD_GET: 0x40, CLIPBOARD_SET: 0x41, SHELL_OPEN: 0x50, SHELL_EXEC: 0x51, EMIT: 0x60
    };

    const native = typeof global.__lcrow_syscall === 'function';
    const needNative = (what) => { if (!native) throw new Error(`[L-Crow] ${what} : disponible seulement en natif`); };

    class LCrowBridge {
        constructor() { this.isNative = native; }
        syscall(opcode, ...args) {
            if (!native) {
                if (opcode === Opcodes.PING) return 'L-CROW_WEB_FALLBACK_OK';
                if (opcode === Opcodes.SYS_INFO) return { os: 'web', arch: 'js' };
                if (opcode === Opcodes.WIN_TITLE && typeof document !== 'undefined') { document.title = args[0]; return null; }
                needNative(`opcode 0x${opcode.toString(16)}`);
            }
            const res = JSON.parse(global.__lcrow_syscall(opcode, JSON.stringify(args)));
            if ('err' in res) throw new Error(`[L-Crow] 0x${opcode.toString(16)} : ${res.err}`);
            return res.ok;
        }
    }

    // [buffer, offset, longueur] à partir d'un ArrayBuffer ou d'une vue typée
    const bytesOf = (d) => {
        if (ArrayBuffer.isView(d)) return [d.buffer, d.byteOffset, d.byteLength];
        if (d instanceof ArrayBuffer) return [d, 0, d.byteLength];
        throw new TypeError('ArrayBuffer ou vue typée attendu');
    };
    const num = (v) => (v === null || v === undefined ? 0 : +v);

    // ---------------------------------------------------------------- GPU (sous-ensemble WebGL2)
    const GL = {};
    ('POINTS:0 LINES:1 LINE_LOOP:2 LINE_STRIP:3 TRIANGLES:4 TRIANGLE_STRIP:5 TRIANGLE_FAN:6 ' +
     'DEPTH_BUFFER_BIT:256 STENCIL_BUFFER_BIT:1024 COLOR_BUFFER_BIT:16384 ZERO:0 ONE:1 SRC_COLOR:768 ' +
     'ONE_MINUS_SRC_COLOR:769 SRC_ALPHA:770 ONE_MINUS_SRC_ALPHA:771 DST_ALPHA:772 ONE_MINUS_DST_ALPHA:773 ' +
     'DST_COLOR:774 ONE_MINUS_DST_COLOR:775 FUNC_ADD:32774 FUNC_SUBTRACT:32778 NEVER:512 LESS:513 EQUAL:514 ' +
     'LEQUAL:515 GREATER:516 NOTEQUAL:517 GEQUAL:518 ALWAYS:519 KEEP:7680 REPLACE:7681 INCR:7682 DECR:7683 ' +
     'FRONT:1028 BACK:1029 FRONT_AND_BACK:1032 CW:2304 CCW:2305 CULL_FACE:2884 DEPTH_TEST:2929 STENCIL_TEST:2960 ' +
     'BLEND:3042 SCISSOR_TEST:3089 UNPACK_ALIGNMENT:3317 PACK_ALIGNMENT:3333 MAX_TEXTURE_SIZE:3379 TEXTURE_2D:3553 ' +
     'BYTE:5120 UNSIGNED_BYTE:5121 SHORT:5122 UNSIGNED_SHORT:5123 INT:5124 UNSIGNED_INT:5125 FLOAT:5126 HALF_FLOAT:5131 ' +
     'DEPTH_COMPONENT:6402 RED:6403 ALPHA:6406 RGB:6407 RGBA:6408 LUMINANCE:6409 LUMINANCE_ALPHA:6410 ' +
     'NEAREST:9728 LINEAR:9729 NEAREST_MIPMAP_NEAREST:9984 LINEAR_MIPMAP_NEAREST:9985 NEAREST_MIPMAP_LINEAR:9986 ' +
     'LINEAR_MIPMAP_LINEAR:9987 TEXTURE_MAG_FILTER:10240 TEXTURE_MIN_FILTER:10241 TEXTURE_WRAP_S:10242 ' +
     'TEXTURE_WRAP_T:10243 REPEAT:10497 CLAMP_TO_EDGE:33071 MIRRORED_REPEAT:33648 RGB8:32849 RGBA8:32856 ' +
     'RGBA4:32854 RGB5_A1:32855 DEPTH_COMPONENT16:33189 DEPTH_COMPONENT24:33190 RG:33319 R8:33321 RG8:33323 ' +
     'DEPTH_STENCIL:34041 RGBA32F:34836 RGBA16F:34842 DEPTH24_STENCIL8:35056 TEXTURE0:33984 ' +
     'ARRAY_BUFFER:34962 ELEMENT_ARRAY_BUFFER:34963 STREAM_DRAW:35040 STATIC_DRAW:35044 DYNAMIC_DRAW:35048 ' +
     'FRAGMENT_SHADER:35632 VERTEX_SHADER:35633 COMPILE_STATUS:35713 LINK_STATUS:35714 FRAMEBUFFER:36160 ' +
     'RENDERBUFFER:36161 COLOR_ATTACHMENT0:36064 DEPTH_ATTACHMENT:36096 DEPTH_STENCIL_ATTACHMENT:33306 ' +
     'FRAMEBUFFER_COMPLETE:36053 UNPACK_FLIP_Y_WEBGL:37440 UNPACK_PREMULTIPLY_ALPHA_WEBGL:37441 NO_ERROR:0')
        .split(' ').forEach((p) => { const [k, v] = p.split(':'); GL[k] = Number(v); });
    for (let i = 1; i < 32; i++) GL['TEXTURE' + i] = GL.TEXTURE0 + i;

    class LCrowNativeGL {
        constructor() {
            this.isNative = typeof global.__gl === 'function';
            Object.assign(this, GL);
        }
        _call(op, args) { return this.isNative ? global.__gl(op, args.map(num)) : 0; }
        _data(op, args, data) { if (this.isNative) global.__gl_data(op, args.map(num), ...bytesOf(data)); }
        _name(op, handle, text = '', index = 0) { return this.isNative ? global.__gl_name(op, num(handle), text, index) : 0; }

        shaderSource(s, src) { this._name('shaderSource', s, String(src)); }
        getShaderInfoLog(s) { return this.isNative ? global.__gl_log(false, num(s)) : ''; }
        getProgramInfoLog(p) { return this.isNative ? global.__gl_log(true, num(p)) : ''; }
        getShaderParameter(s) { return !!this._call('getShaderParameter', [s]); }
        getProgramParameter(p) { return !!this._call('getProgramParameter', [p]); }
        getAttribLocation(p, name) { return this._name('getAttribLocation', p, name); }
        bindAttribLocation(p, index, name) { this._name('bindAttribLocation', p, name, index); }
        getUniformLocation(p, name) { return this._name('getUniformLocation', p, name) || null; }

        bufferData(target, data, usage) {
            const d = typeof data === 'number' ? new Uint8Array(data) : data;
            this._data('bufferData', [target, usage], d);
        }
        bufferSubData(target, offset, data) { this._data('bufferSubData', [target, offset], data); }

        _texture(op, target, level, internal, w, h, format, type, pixels, x = 0, y = 0) {
            this._data(op, [target, level, internal, w, h, format, type, x, y, pixels ? 1 : 0], pixels || new Uint8Array(0));
        }
        // texImage2D(t, niveau, interne, l, h, bordure, format, type, pixels) ou (t, niveau, interne, format, type, image)
        texImage2D(target, level, internal, ...r) {
            if (r.length === 3) {
                const [format, type, img] = r;
                return this._texture('texImage2D', target, level, internal, img.width, img.height, format, type, img.data);
            }
            const [w, h, , format, type, pixels] = r;
            this._texture('texImage2D', target, level, internal, w, h, format, type, pixels);
        }
        texSubImage2D(target, level, x, y, ...r) {
            if (r.length === 3) {
                const [format, type, img] = r;
                return this._texture('texSubImage2D', target, level, 0, img.width, img.height, format, type, img.data, x, y);
            }
            const [w, h, format, type, pixels] = r;
            this._texture('texSubImage2D', target, level, 0, w, h, format, type, pixels, x, y);
        }
        readPixels(x, y, w, h, format, type, out) {
            if (format !== GL.RGBA || type !== GL.UNSIGNED_BYTE) throw new Error('readPixels : RGBA / UNSIGNED_BYTE seulement');
            if (this.isNative) out.set(new Uint8Array(global.__gl_read([x, y, w, h])).subarray(0, out.length));
        }
    }

    const proto = LCrowNativeGL.prototype;
    ('viewport scissor clearColor clearDepth clearStencil clear colorMask depthMask depthFunc cullFace frontFace ' +
     'lineWidth enable disable blendFunc blendFuncSeparate blendEquation blendEquationSeparate blendColor ' +
     'stencilFunc stencilOp stencilMask flush getError getParameter createBuffer bindBuffer deleteBuffer ' +
     'createVertexArray bindVertexArray deleteVertexArray enableVertexAttribArray disableVertexAttribArray ' +
     'vertexAttribPointer vertexAttribIPointer vertexAttribDivisor createShader compileShader deleteShader ' +
     'createProgram attachShader linkProgram useProgram deleteProgram uniform1f uniform2f uniform3f uniform4f ' +
     'uniform1i uniform2i uniform3i uniform4i createTexture activeTexture bindTexture deleteTexture texParameteri ' +
     'texParameterf generateMipmap pixelStorei createFramebuffer bindFramebuffer framebufferTexture2D ' +
     'deleteFramebuffer createRenderbuffer bindRenderbuffer renderbufferStorage framebufferRenderbuffer ' +
     'deleteRenderbuffer checkFramebufferStatus drawArrays drawElements drawArraysInstanced drawElementsInstanced')
        .split(' ').forEach((op) => { proto[op] = function (...a) { return this._call(op, a); }; });
    proto.clear = function (mask = GL.COLOR_BUFFER_BIT) { this._call('clear', [mask]); };
    for (const n of [1, 2, 3, 4]) {
        proto[`uniform${n}fv`] = function (loc, v) { this._data(`uniform${n}fv`, [loc, 0], new Float32Array(v)); };
        proto[`uniform${n}iv`] = function (loc, v) { this._data(`uniform${n}iv`, [loc, 0], new Int32Array(v)); };
        if (n > 1) proto[`uniformMatrix${n}fv`] = function (loc, transpose, v) {
            this._data(`uniformMatrix${n}fv`, [loc, transpose], new Float32Array(v));
        };
    }

    // ---------------------------------------------------------------- API publique
    const EVENTS = ['frame', 'resize', 'scale', 'mousemove', 'mousedown', 'mouseup', 'wheel', 'keydown', 'keyup',
        'textinput', 'composition', 'paste', 'close-requested', 'file-hover', 'file-hover-cancel', 'file-drop'];

    class LCrowApp {
        constructor() {
            this.version = LCROW_VERSION;
            this.label = global.__LCROW_LABEL__ || 'main';
            this.bridge = new LCrowBridge();
            this.gl = new LCrowNativeGL();
            this.listeners = Object.fromEntries(EVENTS.map((e) => [e, []]));
            this.events = new Map();
            this.devicePixelRatio = 1;
            this.innerWidth = 0;
            this.innerHeight = 0;
            const app = this;
            this.canvas = {
                width: 0, height: 0,
                get clientWidth() { return app.innerWidth; },
                get clientHeight() { return app.innerHeight; },
                getContext: () => app.gl,
                addEventListener: (e, fn) => app.on(e, fn),
                removeEventListener: (e, fn) => app.off(e, fn)
            };
            const call = (op, ...a) => this.bridge.syscall(op, ...a);
            const O = Opcodes;
            this.dialog = {
                openDialog: (opts = {}) => call(O.DIALOG_OPEN, opts),
                saveDialog: (opts = {}) => call(O.DIALOG_SAVE, opts),
                message: (text, title) => call(O.DIALOG_MESSAGE, String(text), title),
                confirm: (text, title) => call(O.DIALOG_CONFIRM, String(text), title)
            };
            this.fs = {
                readTextFile: (p) => call(O.FS_READ, p),
                writeTextFile: (p, content) => call(O.FS_WRITE, p, String(content)),
                readBinaryFile: (p) => { needNative('readBinaryFile'); return global.__lcrow_read_binary(p); },
                writeBinaryFile: (p, data) => { needNative('writeBinaryFile'); global.__lcrow_write_binary(p, ...bytesOf(data)); },
                readDir: (p) => call(O.FS_READ_DIR, p),
                exists: (p) => call(O.FS_EXISTS, p)
            };
            this.path = {
                appDataDir: () => call(O.PATH_DIR, 'appData'),
                desktopDir: () => call(O.PATH_DIR, 'desktop'),
                documentDir: () => call(O.PATH_DIR, 'documents')
            };
            this.clipboard = {
                readText: () => call(O.CLIPBOARD_GET),
                writeText: (t) => call(O.CLIPBOARD_SET, String(t))
            };
            this.shell = {
                open: (url) => call(O.SHELL_OPEN, url),
                execute: (program, args = []) => call(O.SHELL_EXEC, program, args)
            };
        }

        on(event, fn) { if (this.listeners[event]) this.listeners[event].push(fn); return this; }
        off(event, fn) {
            if (this.listeners[event]) this.listeners[event] = this.listeners[event].filter((f) => f !== fn);
            return this;
        }
        _safe(fn, arg) {
            try { fn(arg); } catch (e) { this.log('Erreur dans un gestionnaire :', String(e), e && e.stack); }
        }
        _fire(name, data) { for (const fn of [...this.listeners[name]]) this._safe(fn, data); }

        emit(event, payload = null) { return this.invoke(Opcodes.EMIT, event, payload); }
        listen(event, handler) {
            if (!this.events.has(event)) this.events.set(event, new Set());
            this.events.get(event).add(handler);
            return () => this.events.get(event).delete(handler);
        }
        invoke(opcode, ...args) { return this.bridge.syscall(opcode, ...args); }

        setTitle(t) { return this.invoke(Opcodes.WIN_TITLE, String(t)); }
        setSize(w, h) { return this.invoke(Opcodes.WIN_RESIZE, w, h); }
        close() { if (!this._closing) this.invoke(Opcodes.WIN_CLOSE); } // passe par close-requested
        destroy() { this.invoke(Opcodes.WIN_DESTROY); }                 // ferme sans demander
        setDecorations(v) { return this.invoke(Opcodes.WIN_DECORATIONS, !!v); }
        setAlwaysOnTop(v) { return this.invoke(Opcodes.WIN_ALWAYS_ON_TOP, !!v); }
        minimize() { return this.invoke(Opcodes.WIN_MINIMIZE); }
        maximize() { return this.invoke(Opcodes.WIN_MAXIMIZE, true); }
        unmaximize() { return this.invoke(Opcodes.WIN_MAXIMIZE, false); }
        setFullscreen(v) { return this.invoke(Opcodes.WIN_FULLSCREEN, !!v); }
        center() { return this.invoke(Opcodes.WIN_CENTER); }
        setIcon(path) { return this.invoke(Opcodes.WIN_ICON, path); }
        startDragging() { return this.invoke(Opcodes.WIN_DRAG); }
        startTextInput(x = 0, y = 0, w = 1, h = 20) { return this.invoke(Opcodes.TEXT_INPUT_START, x, y, w, h); }
        stopTextInput() { return this.invoke(Opcodes.TEXT_INPUT_STOP); }

        getSystemInfo() { return this.invoke(Opcodes.SYS_INFO); }
        readFile(path) { return this.fs.readTextFile(path); }
        writeFile(path, content) { return this.fs.writeTextFile(path, content); }
        notify(title, body) { return this.invoke(Opcodes.NOTIFY, String(title), String(body)); }
        readResource(path) { return native ? global.__lcrow_resource(path) || null : null; }

        // PNG / ICO / JPEG (ressource ou octets) -> { width, height, data } pour texImage2D
        loadImage(source) {
            needNative('loadImage');
            const bytes = typeof source === 'string' ? this.readResource(source) : source;
            if (!bytes) throw new Error(`[L-Crow] image introuvable : ${source}`);
            const img = global.__lcrow_decode_image(...bytesOf(bytes));
            return { width: img.width, height: img.height, data: new Uint8Array(img.buffer) };
        }

        // Police TTF / OTF. render() donne une image blanche à passer à texImage2D ;
        // la couleur se choisit dans le shader. size et maxWidth sont en pixels logiques.
        loadFont(source) {
            needNative('loadFont');
            const bytes = typeof source === 'string' ? this.readResource(source) : source;
            if (!bytes) throw new Error(`[L-Crow] police introuvable : ${source}`);
            const id = global.__lcrow_font_load(...bytesOf(bytes));
            return {
                render: (text, size = 16, maxWidth = 0) => {
                    const dpr = this.devicePixelRatio;
                    const img = global.__lcrow_text(id, String(text), size * dpr, maxWidth * dpr);
                    return { width: img.width, height: img.height, data: new Uint8Array(img.buffer) };
                }
            };
        }

        log(...args) {
            const msg = args.map((a) => (a && typeof a === 'object' ? JSON.stringify(a) : String(a))).join(' ');
            if (typeof global.__lcrow_log === 'function') global.__lcrow_log(msg);
            else if (typeof console !== 'undefined') console.log('[L-Crow]', msg);
        }
    }

    class LCrowWindow {
        constructor(label, options = {}) {
            this.label = label;
            global.LCrow.invoke(Opcodes.WIN_CREATE, label, options);
        }
    }

    const instance = new LCrowApp();
    Object.assign(instance, { Opcodes, LCrowBridge, LCrowNativeGL, LCrowWindow });
    global.LCrow = instance;
    global.LCrowWindow = LCrowWindow;
    if (typeof module !== 'undefined' && module.exports) module.exports = instance;

    // ---------------------------------------------------------------- Runtime natif (absent de QuickJS)
    if (native) {
        const log = (...a) => instance.log(...a);
        global.console = { log, info: log, warn: log, error: log, debug: log };
        const now = () => global.__lcrow_now();
        global.performance = { now };

        const timers = new Map();
        let nextId = 0;
        const addTimer = (fn, delay, args, repeat) => {
            const ms = Math.max(Number(delay) || 0, repeat ? 4 : 0);
            timers.set(++nextId, { fn, args, at: now() + ms, every: repeat ? ms : 0 });
            return nextId;
        };
        global.setTimeout = (fn, ms, ...args) => addTimer(fn, ms, args, false);
        global.setInterval = (fn, ms, ...args) => addTimer(fn, ms, args, true);
        global.clearTimeout = global.clearInterval = (id) => { timers.delete(id); };
        global.__onTick = () => {
            const t = now();
            const due = [...timers].filter(([, x]) => x.at <= t).sort((a, b) => a[1].at - b[1].at || a[0] - b[0]);
            for (const [id, x] of due) {
                if (!timers.has(id)) continue; // annulé par un timer précédent
                if (x.every) x.at = t + x.every; else timers.delete(id);
                instance._safe(() => x.fn(...x.args));
            }
            let next = Infinity;
            for (const x of timers.values()) next = Math.min(next, x.at);
            return next === Infinity ? -1 : Math.max(next - now(), 0);
        };

        let frames = new Map();
        let frameId = 0;
        global.requestAnimationFrame = (fn) => { frames.set(++frameId, fn); return frameId; };
        global.cancelAnimationFrame = (id) => { frames.delete(id); };
        global.__onFrame = () => {
            const current = frames;
            frames = new Map();
            const t = now();
            for (const fn of current.values()) instance._safe(fn, t);
            instance._fire('frame', t);
        };

        // Fenêtre, souris, clavier. Coordonnées en pixels logiques (comme dans le DOM).
        const mouse = { x: 0, y: 0 };
        global.__onResize = (pw, ph, scale) => {
            const changed = scale !== instance.devicePixelRatio;
            instance.devicePixelRatio = scale;
            instance.innerWidth = pw / scale;
            instance.innerHeight = ph / scale;
            instance.canvas.width = pw;
            instance.canvas.height = ph;
            instance.gl.viewport(0, 0, pw, ph);
            if (changed) instance._fire('scale', { scale });
            instance._fire('resize', { width: pw / scale, height: ph / scale, physicalWidth: pw, physicalHeight: ph, scale });
        };
        global.__onMouseMove = (x, y) => { mouse.x = x; mouse.y = y; instance._fire('mousemove', { x, y }); };
        global.__onMouseBtn = (button, pressed) => instance._fire(pressed ? 'mousedown' : 'mouseup', { ...mouse, button, pressed });
        global.__onWheel = (deltaX, deltaY) => instance._fire('wheel', { ...mouse, deltaX, deltaY });
        global.__onKey = (pressed, key, code, repeat, m) => {
            const e = { key, code, repeat, ctrlKey: !!(m & 1), shiftKey: !!(m & 2), altKey: !!(m & 4), metaKey: !!(m & 8) };
            instance._fire(pressed ? 'keydown' : 'keyup', e);
            if (pressed && !repeat && code === 'KeyV' && (e.ctrlKey || e.metaKey) && !e.altKey && instance.listeners.paste.length) {
                let text = '';
                try { text = instance.clipboard.readText(); } catch (_) { /* presse-papiers sans texte */ }
                if (text) instance._fire('paste', { text });
            }
        };
        global.__onText = (text) => instance._fire('textinput', { text });
        global.__onComposition = (text) => instance._fire('composition', { text });
        global.__onFile = (name, path) => instance._fire(name, { path });
        global.__onEvent = (name, json) => {
            const payload = JSON.parse(json);
            for (const fn of [...(instance.events.get(name) || [])]) instance._safe(fn, { event: name, payload });
        };
        global.__onCloseRequested = () => {
            const e = { defaultPrevented: false, preventDefault() { this.defaultPrevented = true; } };
            instance._closing = true;
            try { instance._fire('close-requested', e); } finally { instance._closing = false; }
            return e.defaultPrevented;
        };

        // Texte <-> octets
        global.TextEncoder = class { encode(s = '') { return new Uint8Array(global.__lcrow_utf8_encode(String(s))); } };
        global.TextDecoder = class { decode(d) { return d ? global.__lcrow_utf8_decode(...bytesOf(d)) : ''; } };

        // fetch (la requête part dans un thread Rust)
        const pending = new Map();
        global.fetch = (url, opts = {}) => new Promise((resolve, reject) => {
            const { method = 'GET', headers = {}, body } = opts;
            const data = body === undefined || body === null ? new Uint8Array(0)
                : typeof body === 'string' ? new TextEncoder().encode(body) : body;
            const id = global.__lcrow_fetch(String(url), String(method).toUpperCase(), JSON.stringify(headers), ...bytesOf(data));
            pending.set(id, { resolve, reject });
        });
        global.__onHttp = (id, error, status, headersJson, buffer, url) => {
            const p = pending.get(id);
            if (!p) return; // requête d'avant un rechargement
            pending.delete(id);
            if (error) return p.reject(new Error(`[L-Crow] fetch : ${error}`));
            const headers = JSON.parse(headersJson);
            const text = () => new TextDecoder().decode(buffer);
            p.resolve({
                ok: status >= 200 && status < 300,
                status, url,
                headers: { get: (n) => headers[String(n).toLowerCase()] ?? null },
                text: async () => text(),
                json: async () => JSON.parse(text()),
                arrayBuffer: async () => buffer
            });
        };
        instance.fetch = global.fetch;
    }

})(typeof globalThis !== 'undefined' ? globalThis : this);
"####;

/// Moteur d'interface Marteau Noir (inchangé).
const MARTEAU_NOIR: &str = r####"/**
 * ============================================================================
 * MARTEAU NOIR v8.0.0 — Moteur UI & Rendu 2D/3D Hybride Accéléré WebGL2
 * ============================================================================
 * Écosystème : Oggoué • Nebula • Nexus-IA • Néon • Nitro • Titan • Hyperion
 * Architecture : Single-File, Zéro Dépendance, Canvas HiDPI + WebGL2
 *
 * v8.0.0 — Texte : bidi RTL (hébreu/arabe) dans RichText, sélection multi-paragraphes (selectable), RichTextArea (gras/italique/souligné/barré/couleur) + Markdown
 *         3D : PBR Cook-Torrance GGX (normal / metal-rough / emissive / occlusion maps), IBL (environnement équirectangulaire LDR/HDR ou « studio »),
 *         GLB multi-matériaux (un groupe par matériau, textures multiples), squelettes jusqu'à 512 os (texture de joints)
 * v7.0.0 — Retained/Observer({retain}) (build+layout retenus), CustomScrollView + Slivers, Spring (SpringSimulation), multi-touch (pinch/rotation),
 *         InteractiveViewer, RichText/TextSpan (ellipsis, liens), Draggable/DragTarget, SplitView,
 *         3D : props.instances (drawArraysInstanced), props.postFX (bloom + FXAA), picking sur pose animée (skinning CPU)
 * v6.0.0 — Signal/Store persistants (localStorage/sessionStorage/IndexedDB), Observer, FutureBuilder/StreamBuilder, ApiClient,
 *         DevTools (inspecteur visuel, Ctrl/Cmd+Shift+D), NativeBridge (L-Shark / L-Hawk Synergie), AudioEngine, VideoPlayer, Chart*, export image/vidéo,
 *         picking 3D (onTap/onHover par objet)
 * v5.0.0 — Navigation : routes nommées/paramètres (pushNamed) + historique navigateur (hash/popstate), Hero
 *         Layout : MediaQuery, LayoutBuilder, ResponsiveBuilder, AspectRatio, FractionallySizedBox, IntrinsicWidth/Height
 *         Effets : BackdropFilter (flou/glassmorphism, barrierBlur, glass:true sur dialogues/menus, AppBar blur)
 *         I/O : SelectableText, Clipboard, arbre d'accessibilité DOM parallèle (Semantics, announce)
 *         3D : lumières multiples (props.lights), ombres portées (props.shadows), scène multi-objets hiérarchique (props.objects),
 *              glTF/GLB : skins + animations (props.animation / animationSpeed)
 *
 * v4.2.0 — UI : Wrap, GridView, TextArea (maxLines) + validation, Shortcuts/Focus/Tab, textures UV + matériaux simples (OBJ/MTL, GLB)
 *         3D : caméra orbit/pan/zoom, chargeur OBJ/GLB + buffers custom, calcul particules via HyperionBridge (SAB + Worker)
 *
 * v4.1.0 — widgets UI essentiels :
 *  - Theme / ThemeData / InheritedWidget (Theme.of()), widgets intégrés thémés
 *  - Image (src ou élément, fit, borderRadius), Icon (path SVG), CustomPaint (painter Canvas2D)
 *  - Scroll horizontal (axis: "horizontal") : SingleChildScrollView et ListViewBuilder
 *  - Checkbox, Switch, Slider, Dropdown ; TextField : sélection souris, double-clic, onKeyDown
 *  - Overlay (show/close), showDialog, showConfirm, showMenu, Tooltip, clic droit (onSecondaryTap)
 *  - GestureDetector : onPanStart/Update/End, onHover(isHover, info) multiple, onTap(info)
 *  - Rendu : ordre Z 2D/GPU correct, clipping SDF/glyphes par segment, GlyphAtlas shelf packing
 *    HiDPI, composition de l'overlay seulement si chevauchement, repli 2D sous transform/alpha,
 *    Navigator.pop() libère réellement les états de route
 *
 * Nouveautés v4.0.0 (historique) :
 *  - Isolation complète des contextes WebGL2 : OverlayGL dédié (SDF + Glyphes)
 *    séparé des instances 3D isolées par Scene3DWidget (fini la collision)
 *  - Synchronisation stricte des viewports & tailles de canvas (resize propre)
 *  - Scissor Test WebGL2 sur le batch SDF (clipping respecté dans ScrollView
 *    et RepaintBoundary)
 *  - Support des dégradés linéaires de base dans SDFBatchRenderer
 *  - LayerCacheManager avec éviction LRU + budget d'entrées + invalidatePrefix
 *  - Scroll inertiel (velocity + damping) sur ListViewBuilder & SingleChildScrollView
 *  - Métriques réelles de draw calls publiées vers HyperionBridge
 * ============================================================================
 */

(function (global) {
  "use strict";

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
            float borderMask = smoothstep(bw + aa, bw - aa, abs(d));
            col = mix(col, vec4(vBorder.rgb, 1.0), borderMask * 0.9);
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
      const rgba = parseColorRGBA(color ?? style.color ?? Colors.white);
      const startCount = this.count;
      let cursorX = x, maxH = 0;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === " ") { cursorX += Math.max(4, style.fontSize * 0.35); continue; }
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
        const r = await fetch(url);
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
      const res = await fetch(url);
      if (!res.ok) throw new Error(`MeshLoader: HTTP ${res.status} sur ${url}`);
      if (ext === "glb") return this._finish(name, this.parseGLB(await res.arrayBuffer(), { ...opts, baseUrl: abs }));
      if (ext !== "obj") throw new Error("MeshLoader: format non supporté (.obj / .glb): " + ext);
      const text = await res.text();
      let mat = null, mtlUrl = null;
      const lib = /^\s*mtllib\s+(.+)$/m.exec(text), use = /^\s*usemtl\s+(.+)$/m.exec(text);
      if (lib && !opts.ignoreMaterials) {
        try {
          mtlUrl = this._resolve(lib[1].trim(), abs);
          const r2 = await fetch(mtlUrl);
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
  const MN_MAX_LIGHTS = 4, MN_MAX_JOINTS = 48;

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
          const r = await fetch(url); if (!r.ok) throw new Error(`EnvLoader: HTTP ${r.status} sur ${url}`);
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
      try { if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) { await navigator.clipboard.writeText(text); return true; } } catch (_) {}
      try {
        const prev = document.activeElement, ta = document.createElement("textarea");
        ta.value = text; ta.style.cssText = "position:fixed;opacity:0;pointer-events:none";
        document.body.appendChild(ta); ta.select();
        const ok = document.execCommand("copy"); ta.remove(); prev?.focus?.({ preventScroll: true });
        return ok;
      } catch (_) { return false; }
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
        const r = await fetch(url);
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
  // 9g. v6 : Signal / Store persistants, FutureBuilder / StreamBuilder, ApiClient, DevTools, NativeBridge (L-Shark / L-Hawk)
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
    local: { read: (k) => { const s = localStorage.getItem(k); return s === null ? undefined : JSON.parse(s); }, write: (k, v) => localStorage.setItem(k, JSON.stringify(v)), remove: (k) => localStorage.removeItem(k) },
    session: { read: (k) => { const s = sessionStorage.getItem(k); return s === null ? undefined : JSON.parse(s); }, write: (k, v) => sessionStorage.setItem(k, JSON.stringify(v)), remove: (k) => sessionStorage.removeItem(k) },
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
          const res = await fetch(url, {
            method, signal: ac.signal,
            headers: { Accept: "application/json", ...(body !== undefined && !(body instanceof FormData) ? { "Content-Type": "application/json" } : {}), ...(this.token ? { Authorization: "Bearer " + this.token } : {}), ...this.headers, ...headers },
            body: body === undefined ? undefined : (body instanceof FormData || typeof body === "string") ? body : JSON.stringify(body)
          });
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

  // ---- NativeBridge : connecteurs L-Shark (rendu natif sans WebView) et L-Hawk Synergie (export packagé) ----
  // Les API de L-Shark / L-Hawk ne sont pas publiques : ce pont définit un contrat d'adaptateur minimal.
  //   adapter = { name, available(): bool, init?(opts), submit(frame), shutdown?(), onInput?: (fn)=>unsub }
  //   frame   = { v:1, seq, size:{w,h,dpr}, tree:<display list>, metrics }
  // L-Shark : cherche globalThis.LShark.{submit|present|render}(frame) ou window.chrome.webview / postMessage ; entrée via LShark.onInput(fn).
  // L-Hawk  : NativeBridge.hawk.exportPackage({...}) → Blob .zip (manifest.json + bundle + assets), sans dépendance.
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
    // NativeBridge.attach("lshark", { fps: 60, ... }) → true si l'adaptateur est disponible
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
    // ---- L-Hawk Synergie : export packagé ----
    hawk: {
      // exportPackage({ name, version, entry, source|sourceUrl, assets:{ "path": Blob|string|Uint8Array|url }, config })
      async exportPackage(o = {}) {
        const enc = new TextEncoder(), files = [];
        const bytes = async (v) => v instanceof Uint8Array ? v : typeof v === "string" && !/^(https?:|blob:|data:|\.{0,2}\/)/.test(v) ? enc.encode(v)
          : typeof v === "string" ? new Uint8Array(await (await fetch(v)).arrayBuffer()) : v && v.arrayBuffer ? new Uint8Array(await v.arrayBuffer()) : enc.encode(String(v));
        const entry = o.entry || "app.js";
        let src = o.source; if (src === undefined && o.sourceUrl) src = await (await fetch(o.sourceUrl)).text();
        const engineSrc = o.engineUrl ? await (await fetch(o.engineUrl)).text() : null;
        if (engineSrc) files.push({ name: "engine/marteau_noir.js", data: enc.encode(engineSrc) });
        if (src !== undefined) files.push({ name: entry, data: enc.encode(src) });
        const assetList = [];
        for (const [path, v] of Object.entries(o.assets || {})) { const d = await bytes(v); files.push({ name: "assets/" + path.replace(/^\/+/, ""), data: d }); assetList.push({ path: "assets/" + path, size: d.length }); }
        const manifest = {
          format: "lhawk-synergie-package", formatVersion: 1, name: o.name || "app", version: o.version || "1.0.0", entry,
          engine: { name: "MarteauNoir", version: MarteauNoir.version, file: engineSrc ? "engine/marteau_noir.js" : null },
          window: { width: o.width || MarteauNoir._logicalWidth || 1280, height: o.height || MarteauNoir._logicalHeight || 720, title: o.title || o.name || "app" },
          assets: assetList, config: o.config || {}, createdAt: new Date().toISOString()
        };
        files.unshift({ name: "manifest.json", data: enc.encode(JSON.stringify(manifest, null, 2)) });
        const zip = mnZip(files);
        return new Blob([zip], { type: "application/zip" });
      }
    }
  };
  NativeBridge.register("lshark", {
    _target() { const g = globalThis; return g.LShark || g.lshark || null; },
    available() { const t = this._target(); return Boolean(t && (t.submit || t.present || t.render)) || Boolean(globalThis.chrome?.webview?.postMessage); },
    init(o) { const t = this._target(); if (t?.init) t.init({ engine: "MarteauNoir", version: MarteauNoir.version, ...o }); },
    submit(frame) {
      const t = this._target(), f = t && (t.submit || t.present || t.render);
      if (f) f.call(t, frame); else globalThis.chrome?.webview?.postMessage({ type: "mn-frame", frame });
    },
    onInput(fn) { const t = this._target(); if (t?.onInput) { const u = t.onInput(fn); return typeof u === "function" ? u : undefined; } },
    shutdown() { this._target()?.shutdown?.(); }
  });
  NativeBridge.register("lhawk", {
    available() { return Boolean(globalThis.LHawk || globalThis.lhawk); },
    submit(frame) { const t = globalThis.LHawk || globalThis.lhawk; (t.submit || t.present || (() => {})).call(t, frame); }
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
  // 10. MOTEUR CENTRAL MARTEAU NOIR v8.0.0
  // ==========================================================================
  const MarteauNoir = {
    version: "8.0.0",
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

  if (typeof module !== "undefined" && module.exports) module.exports = MarteauNoir;
  else global.MarteauNoir = MarteauNoir;
})(typeof window !== "undefined" ? window : globalThis);
"####;
