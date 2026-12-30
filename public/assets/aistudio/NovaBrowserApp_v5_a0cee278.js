/**
 * Nova Browser v5 — Compatible @lflamingo/webview (L-Flamingo v11.1.0)
 * + Emplacement moteur de recherche personnalisé / privé (zero secret codé en dur)
 * + Entête réorganisée (barre de recherche intégrée + badge moteur + accès Téléchargements)
 * + Gestionnaire de téléchargements amélioré (ouvrir, enregistrer SAF Android, réessayer, supprimer)
 * + Correctif animation Nova 3D (previous vs prev)
 */
import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Image,
  StatusBar,
  Alert,
  Keyboard,
  BackHandler,
  ActivityIndicator,
  ScrollView,
  Switch,
  Modal,
  Platform,
  Share,
  AppState,
} from 'react-native';
import { WebView as SystemWebView } from 'react-native-webview';

// Pont optionnel vers le moteur autonome L-Flamingo v11.1.0 (@lflamingo/webview)
let LFlamingoWebViewComponent = null;
try {
  const lfPkg = require('@lflamingo/webview');
  LFlamingoWebViewComponent = lfPkg.LFlamingoWebView || lfPkg.WebView || lfPkg.default || null;
} catch (e) {}

const WebView = React.forwardRef(function NovaEngineWebView(props, ref) {
  if (LFlamingoWebViewComponent) {
    return (
      <LFlamingoWebViewComponent
        ref={ref}
        {...props}
        engineMode="auto"
        fallbackWebView={SystemWebView}
      />
    );
  }
  return <SystemWebView ref={ref} {...props} />;
});
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Svg, { Defs, RadialGradient, Stop, Path, Circle } from 'react-native-svg';

// Modules Expo optionnels (charges de facon sure pour eviter tout crash si non installes)
let LocalAuthentication = null;
let Speech = null;
let Print = null;
let Sharing = null;
let FileSystem = null;
let CameraView = null;
let useCameraPermissions = null;
let Voice = null;
let SecureStore = null;

try { LocalAuthentication = require('expo-local-authentication'); } catch (e) {}
try { Speech = require('expo-speech'); } catch (e) {}
try { Print = require('expo-print'); } catch (e) {}
try { Sharing = require('expo-sharing'); } catch (e) {}
try { FileSystem = require('expo-file-system'); } catch (e) {}
try {
  const cam = require('expo-camera');
  CameraView = cam.CameraView;
  useCameraPermissions = cam.useCameraPermissions;
} catch (e) {}
try { Voice = require('@react-native-voice/voice'); } catch (e) {}
try { SecureStore = require('expo-secure-store'); } catch (e) {}

// ---------------- Moteurs de recherche ----------------

const SEARCH_ENGINES = {
  google: {
    id: 'google',
    name: 'Google',
    domain: 'google.com',
    homeUrl: 'https://www.google.com',
    searchUrl: 'https://www.google.com/search?q=',
    color: '#4285F4',
  },
  duckduckgo: {
    id: 'duckduckgo',
    name: 'DuckDuckGo',
    domain: 'duckduckgo.com',
    homeUrl: 'https://duckduckgo.com',
    searchUrl: 'https://duckduckgo.com/?q=',
    color: '#DE5833',
  },
  perplexity: {
    id: 'perplexity',
    name: 'Perplexity',
    domain: 'perplexity.ai',
    homeUrl: 'https://www.perplexity.ai',
    searchUrl: 'https://www.perplexity.ai/search?q=',
    color: '#20B8CD',
  },
  qwant: {
    id: 'qwant',
    name: 'Qwant',
    domain: 'qwant.com',
    homeUrl: 'https://www.qwant.com',
    searchUrl: 'https://www.qwant.com/?q=',
    color: '#5C97FF',
  },
  brave: {
    id: 'brave',
    name: 'Brave',
    domain: 'search.brave.com',
    homeUrl: 'https://search.brave.com',
    searchUrl: 'https://search.brave.com/search?q=',
    color: '#FB542B',
  },
};

const CUSTOM_ENGINES_STORAGE_KEY = 'nova_custom_engines_v1';
const CUSTOM_ENGINE_COLORS = ['#38BDF8', '#22C55E', '#A855F7', '#F59E0B', '#EC4899', '#06B6D4'];

const buildSearchUrl = (engine, rawQuery) => {
  const encoded = encodeURIComponent(rawQuery || '');
  const template = (engine?.searchUrl || 'https://www.google.com/search?q=').trim();
  if (template.includes('%s')) {
    return template.replace(/%s/g, encoded);
  }
  return `${template}${encoded}`;
};

// ---------------- Raccourcis & Espaces de travail ----------------

const DEFAULT_SHORTCUTS = [
  { id: 'sc-reddit', name: 'Reddit', url: 'https://www.reddit.com', domain: 'reddit.com' },
  { id: 'sc-wiki', name: 'Wikipedia', url: 'https://fr.wikipedia.org', domain: 'wikipedia.org' },
  { id: 'sc-yt', name: 'YouTube', url: 'https://m.youtube.com', domain: 'youtube.com' },
  { id: 'sc-amazon', name: 'Amazon', url: 'https://www.amazon.fr', domain: 'amazon.fr' },
];

const WORKSPACES = [
  { id: 'perso', name: 'Perso', icon: 'person-outline', color: '#38BDF8', defaultEngine: 'google' },
  { id: 'travail', name: 'Travail', icon: 'briefcase-outline', color: '#22C55E', defaultEngine: 'perplexity' },
  { id: 'dev', name: 'Dev', icon: 'code-slash-outline', color: '#A855F7', defaultEngine: 'duckduckgo' },
];

// ---------------- Liste de trackers / pubs bloques ----------------

const TRACKER_DOMAINS = [
  'doubleclick.net',
  'googlesyndication.com',
  'googletagmanager.com',
  'google-analytics.com',
  'adservice.google.com',
  'pagead2.googlesyndication.com',
  'scorecardresearch.com',
  'hotjar.com',
  'mixpanel.com',
  'segment.com',
  'amplitude.com',
  'criteo.com',
  'taboola.com',
  'outbrain.com',
  'adnxs.com',
  'rubiconproject.com',
  'pubmatic.com',
  'quantserve.com',
];

// ---------------- Reglages & Themes ----------------

const DEFAULT_SETTINGS = {
  bottomBar: true,
  desktopMode: false,
  incognito: false,
  javaScript: true,
  darkMode: true,
  textSize: 'medium', // 'small' | 'medium' | 'large'
  trackingProtection: true,
  blockPopups: true,
  httpsOnly: false,
  dataSaverExtreme: false,
  chameleonTheme: true,
  biometricLock: false,
  autoOfflineCache: true,
  peekLinks: false,
  geolocationEnabled: true,
  mediaPermissionsEnabled: true,
  autoFillPasswords: true,
};

const TEXT_SCALE = {
  small: 0.9,
  medium: 1.0,
  large: 1.15,
};

const WEB_FONT_PERCENT = {
  small: '88%',
  medium: '100%',
  large: '118%',
};

const THEMES = {
  dark: {
    bg: '#070B14',
    surface: '#111827',
    sheet: '#0F172A',
    card: 'rgba(255, 255, 255, 0.045)',
    cardStrong: 'rgba(255, 255, 255, 0.08)',
    border: 'rgba(255, 255, 255, 0.09)',
    accent: '#38BDF8',
    accentDeep: '#0284C7',
    success: '#22C55E',
    text: '#F8FAFC',
    textSecondary: '#CBD5E1',
    textMuted: '#94A3B8',
    placeholder: '#64748B',
    statusBarStyle: 'light-content',
  },
  light: {
    bg: '#F1F5F9',
    surface: '#FFFFFF',
    sheet: '#FFFFFF',
    card: 'rgba(15, 23, 42, 0.04)',
    cardStrong: 'rgba(15, 23, 42, 0.08)',
    border: 'rgba(15, 23, 42, 0.1)',
    accent: '#0284C7',
    accentDeep: '#0369A1',
    success: '#16A34A',
    text: '#0F172A',
    textSecondary: '#1E293B',
    textMuted: '#475569',
    placeholder: '#64748B',
    statusBarStyle: 'dark-content',
  },
};

const createTab = (
  url = 'nova://home',
  title = 'Accueil Nova',
  incognito = false,
  workspaceId = 'perso'
) => ({
  id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  url,
  title,
  incognito,
  workspaceId,
  blockedCount: 0,
  canGoBack: false,
  canGoForward: false,
  splitUrl: null,
  themeColor: null,
});

// ---------------- Helpers ----------------

const favicon = (domain) => {
  const safeDomain = domain || 'google.com';
  return `https://icons.duckduckgo.com/ip3/${safeDomain}.ico`;
};

const extractDomain = (url) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch (e) {
    return '';
  }
};

const isTrackerUrl = (url) => {
  const host = extractDomain(url);
  if (!host) return false;
  return TRACKER_DOMAINS.some(
    (tracker) => host === tracker || host.endsWith(`.${tracker}`)
  );
};

const isLikelyUrl = (text) => {
  const value = text.trim();
  if (!value || value.includes(' ')) return false;
  if (/^(https?:\/\/|www\.)/i.test(value)) return true;
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+([/?#].*)?$/i.test(value);
};

const formatRelativeTime = (isoDate) => {
  if (!isoDate) return '';
  const diffSec = Math.max(1, Math.floor((Date.now() - new Date(isoDate).getTime()) / 1000));
  if (diffSec < 60) return "A l'instant";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `Il y a ${diffMin} min`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `Il y a ${diffHour} h`;
  const diffDay = Math.floor(diffHour / 24);
  return `Il y a ${diffDay} j`;
};

const sanitizeCssColor = (raw) => {
  if (!raw || typeof raw !== 'string') return null;
  const val = raw.trim();
  if (/^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(val)) return val;
  if (/^rgba?\(\s*\d+\s*,\s*\d+\s*,\s*\d+(?:\s*,\s*[\d.]+)?\s*\)$/i.test(val)) return val;
  return null;
};

// Calcul de luminance relative pour contraste adaptatif du Mode Cameleon
const getContrastColorForBg = (rawColor, fallbackDark = '#F8FAFC', fallbackLight = '#0F172A') => {
  if (!rawColor || typeof rawColor !== 'string') return fallbackDark;
  let r = 0, g = 0, b = 0, parsed = false;

  const hexMatch = rawColor.trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i);
  if (hexMatch) {
    let hex = hexMatch[1];
    if (hex.length === 3) {
      hex = hex.split('').map((c) => c + c).join('');
    }
    r = parseInt(hex.slice(0, 2), 16);
    g = parseInt(hex.slice(2, 4), 16);
    b = parseInt(hex.slice(4, 6), 16);
    parsed = true;
  } else {
    const rgbMatch = rawColor.trim().match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
    if (rgbMatch) {
      r = Number(rgbMatch[1]);
      g = Number(rgbMatch[2]);
      b = Number(rgbMatch[3]);
      parsed = true;
    }
  }

  if (!parsed) return fallbackDark;
  const toLin = (c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  const luminance = 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
  return luminance > 0.45 ? fallbackLight : fallbackDark;
};

const isLightBackground = (rawColor) => {
  const contrast = getContrastColorForBg(rawColor, '#DARK', '#LIGHT');
  return contrast === '#LIGHT';
};

const escapeHtml = (str = '') =>
  String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const guessFilenameFromUrl = (url, fallbackExt = 'bin') => {
  try {
    const u = new URL(url);
    const last = decodeURIComponent(u.pathname.split('/').pop() || '');
    if (last && last.includes('.')) return last.replace(/[^a-zA-Z0-9._-]/g, '_');
    return `nova_download_${Date.now()}.${fallbackExt}`;
  } catch (e) {
    return `nova_download_${Date.now()}.${fallbackExt}`;
  }
};

// ---------------- Logo Nova ----------------

const NovaPlanetLogo = ({ size = 34, ringCutColor = '#070B14' }) => (
  <Svg width={size} height={size} viewBox="0 0 100 100" fill="none">
    <Defs>
      <RadialGradient id="novaBlue" cx="35%" cy="35%" r="65%">
        <Stop offset="0%" stopColor="#38BDF8" />
        <Stop offset="55%" stopColor="#0284C7" />
        <Stop offset="100%" stopColor="#1E3A8A" />
      </RadialGradient>
    </Defs>
    <Path
      d="M 12 62 C 8 50, 35 32, 65 25 C 85 20, 95 25, 92 34"
      stroke={ringCutColor}
      strokeWidth="7"
      strokeLinecap="round"
    />
    <Circle cx="50" cy="50" r="28" fill="url(#novaBlue)" />
    <Path
      d="M 92 34 C 95 45, 68 65, 38 72 C 18 77, 14 70, 12 62"
      stroke={ringCutColor}
      strokeWidth="7"
      strokeLinecap="round"
    />
  </Svg>
);

// ---------------- Scenes 3D ----------------

const NOVA_NOEL_HTML = "<!doctype html><html lang=\"fr\"><head><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><style>html,body{margin:0;width:100%;height:100%;overflow:hidden;background:#08172b;color:white;font-family:system-ui}canvas{display:block;touch-action:none}#status{position:absolute;inset:0;display:grid;place-items:center;text-align:center;padding:20px;pointer-events:none}#hint{position:absolute;bottom:12px;text-align:center;width:100%;font-size:12px;color:#dbeafe;pointer-events:none}</style></head><body><div id=\"status\">Chargement du Noel 3D...</div><div id=\"hint\">Glisse pour tourner le decor</div><script>\n(function(){\nvar status=document.getElementById('status');function fail(){status.style.display='grid';status.textContent='Noel 3D indisponible. Verifiez Internet et WebGL.';}\nvar timer=setTimeout(fail,15000),script=document.createElement('script');script.src='https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js';script.onerror=fail;\nscript.onload=function(){try{clearTimeout(timer);var T=window.THREE,scene=new T.Scene();scene.background=new T.Color(0x08172b);scene.fog=new T.FogExp2(0x08172b,0.035);var camera=new T.PerspectiveCamera(42,1,0.1,100);camera.position.set(0,2.2,8);camera.lookAt(0,1.4,0);var renderer=new T.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));document.body.appendChild(renderer.domElement);\nvar world=new T.Group();scene.add(world);var mat=function(c){return new T.MeshStandardMaterial({color:c,roughness:0.65});};var green=mat(0x147c50),snow=mat(0xe5f3ff),gold=mat(0xffc44d),red=mat(0xe83d50),blue=mat(0x398cff),purple=mat(0xa855f7),trunk=mat(0x74432c);function mesh(g,m,x,y,z,parent){var o=new T.Mesh(g,m);o.position.set(x,y,z);(parent||world).add(o);return o;}\nmesh(new T.CylinderGeometry(2.5,2.65,0.18,48),snow,0,-0.13,0);mesh(new T.CylinderGeometry(.19,.25,.65,12),trunk,0,.3,0);\nfor(var i=0;i<4;i++){var r=1.28-i*.23,y=.82+i*.57;mesh(new T.ConeGeometry(r,1.12,24),green,0,y,0);mesh(new T.ConeGeometry(r*.68,.37,24),snow,0,y+.39,0);}\nvar starShape=new T.Shape();for(var j=0;j<10;j++){var a=Math.PI/2+j*Math.PI/5,r=j%2?.14:.34;var x=Math.cos(a)*r,y=Math.sin(a)*r;if(j===0)starShape.moveTo(x,y);else starShape.lineTo(x,y);}starShape.closePath();var star=mesh(new T.ExtrudeGeometry(starShape,{depth:.07,bevelEnabled:true,bevelSize:.025,bevelThickness:.025,bevelSegments:2}),new T.MeshStandardMaterial({color:0xffda62,emissive:0x6a3800}),0,3.1,0);\nvar bulbs=[],colors=[0xff5267,0xffda60,0x66eaff,0xb983ff];for(var k=0;k<60;k++){var f=k/60,yy=.48+f*2.18,rr=1.23*(1-f*.78),a=k*.62;var m=new T.MeshStandardMaterial({color:colors[k%4],emissive:colors[k%4],emissiveIntensity:.65});bulbs.push(mesh(new T.SphereGeometry(.065,10,8),m,Math.cos(a)*rr,yy,Math.sin(a)*rr));}\nfor(var n=0;n<5;n++){var a=n*1.25+.25,x=Math.cos(a)*1.65,z=Math.sin(a)*1.65;var gift=new T.Group();gift.position.set(x,.18,z);world.add(gift);mesh(new T.BoxGeometry(.48,.42,.48),[red,blue,purple][n%3],0,0,0,gift);mesh(new T.BoxGeometry(.09,.44,.49),gold,0,0,0,gift);mesh(new T.BoxGeometry(.49,.44,.09),gold,0,0,0,gift);}\nvar count=180,positions=new Float32Array(count*3),vel=[];for(var p=0;p<count;p++){positions[p*3]=(Math.random()-.5)*7;positions[p*3+1]=Math.random()*5;positions[p*3+2]=(Math.random()-.5)*6;vel[p]=.25+Math.random()*.5;}var geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(positions,3));var flakes=new T.Points(geo,new T.PointsMaterial({color:0xffffff,size:.045,transparent:true,opacity:.85}));scene.add(flakes);\nscene.add(new T.AmbientLight(0xbcd7ff,1.6));var light=new T.DirectionalLight(0xffffff,2);light.position.set(3,6,5);scene.add(light);var warm=new T.PointLight(0xffc45e,1.8,8);warm.position.set(0,3,2);scene.add(warm);\nfunction resize(){var w=innerWidth,h=innerHeight;renderer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix();}addEventListener('resize',resize);resize();var drag=false,last=0;renderer.domElement.addEventListener('pointerdown',function(e){drag=true;last=e.clientX;renderer.domElement.setPointerCapture(e.pointerId);});renderer.domElement.addEventListener('pointermove',function(e){if(drag){world.rotation.y+=(e.clientX-last)*.012;last=e.clientX;}});['pointerup','pointercancel'].forEach(function(ev){renderer.domElement.addEventListener(ev,function(){drag=false;});});status.style.display='none';var prev=0;function frame(t){requestAnimationFrame(frame);if(document.hidden){prev=t;return;}var dt=Math.min((t-prev)/1000,.05);prev=t;if(!drag)world.rotation.y+=dt*.16;for(var p=0;p<count;p++){positions[p*3+1]-=vel[p]*dt;if(positions[p*3+1]<-.1)positions[p*3+1]=5;}geo.attributes.position.needsUpdate=true;bulbs.forEach(function(b,i){b.material.emissiveIntensity=.45+.4*Math.sin(t*.003+i);});star.rotation.y=Math.sin(t*.001)*.15;renderer.render(scene,camera);}requestAnimationFrame(frame);\n}catch(e){fail();}};document.head.appendChild(script);})();</script></body></html>\n";

const NOVA_3D_HTML = `<!doctype html><html lang="fr"><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1"><style>html,body{margin:0;width:100%;height:100%;overflow:hidden;background:#070b14;color:#e2e8f0;font-family:system-ui}canvas{display:block;touch-action:none}#status{position:absolute;inset:0;display:grid;place-items:center;text-align:center;padding:20px;pointer-events:none}#hint{position:absolute;bottom:12px;left:0;right:0;text-align:center;font-size:12px;color:#a5b4fc;pointer-events:none}</style></head><body><div id="status">Chargement de Nova 3D...</div><div id="hint">Glisser pour tourner le globe</div><script>
(function(){
var status=document.getElementById('status');
function fail(){status.style.display='grid';status.textContent='Vue 3D indisponible. Verifiez la connexion Internet et la prise en charge WebGL.';}
var timer=setTimeout(fail,15000);
var script=document.createElement('script');script.src='https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js';script.onerror=fail;
script.onload=function(){try{
clearTimeout(timer);var T=window.THREE;if(!T)throw Error('Three.js');
var scene=new T.Scene(), camera=new T.PerspectiveCamera(42,1,0.1,100);camera.position.set(0,0,4.6);
var renderer=new T.WebGLRenderer({antialias:true,alpha:true});renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));document.body.appendChild(renderer.domElement);
var globe=new T.Group();scene.add(globe);var sphere=new T.Mesh(new T.SphereGeometry(1,48,32),new T.MeshPhongMaterial({color:0x17447a,emissive:0x06182e,shininess:45}));globe.add(sphere);
var grid=new T.Mesh(new T.SphereGeometry(1.006,32,20),new T.MeshBasicMaterial({color:0x60a5fa,wireframe:true,transparent:true,opacity:0.22}));globe.add(grid);
var ring=new T.Mesh(new T.TorusGeometry(1.28,0.018,8,100),new T.MeshBasicMaterial({color:0x8b5cf6}));ring.rotation.set(1.05,0.25,-0.25);scene.add(ring);
scene.add(new T.AmbientLight(0x9bbcff,1.2));var light=new T.DirectionalLight(0xffffff,2);light.position.set(3,3,4);scene.add(light);
var stars=new T.BufferGeometry(), pts=[];for(var i=0;i<220;i++){pts.push((Math.random()-.5)*12,(Math.random()-.5)*12,-2-Math.random()*4);}stars.setAttribute('position',new T.Float32BufferAttribute(pts,3));scene.add(new T.Points(stars,new T.PointsMaterial({color:0xbacbff,size:0.025})));
function resize(){var w=innerWidth,h=innerHeight;renderer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix();}window.addEventListener('resize',resize);resize();
var drag=false,lastX=0,lastY=0;renderer.domElement.addEventListener('pointerdown',function(e){drag=true;lastX=e.clientX;lastY=e.clientY;renderer.domElement.setPointerCapture(e.pointerId);});renderer.domElement.addEventListener('pointermove',function(e){if(!drag)return;globe.rotation.y+=(e.clientX-lastX)*0.012;globe.rotation.x+=(e.clientY-lastY)*0.012;lastX=e.clientX;lastY=e.clientY;});renderer.domElement.addEventListener('pointerup',function(){drag=false;});renderer.domElement.addEventListener('pointercancel',function(){drag=false;});
status.style.display='none';var previous=0;function frame(t){requestAnimationFrame(frame);if(document.hidden){previous=t;return;}var dt=Math.min((t-previous)/1000,0.05);previous=t;if(!drag)globe.rotation.y+=dt*0.22;renderer.render(scene,camera);}requestAnimationFrame(frame);
}catch(e){fail();}};document.head.appendChild(script);
})();</script></body></html>`;

// ---------------- App principale ----------------


const CREDENTIALS_STORAGE_KEY = 'nova_credentials_v1';
const VAULT_IDLE_TIMEOUT_MS = 2 * 60 * 1000; // 2 minutes

const readStoredCredentials = async () => {
  try {
    if (SecureStore && typeof SecureStore.getItemAsync === 'function') {
      const raw = await SecureStore.getItemAsync(CREDENTIALS_STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    }
  } catch (e) {}
  try {
    const legacy = await AsyncStorage.getItem('nova_credentials');
    if (legacy) {
      const parsed = JSON.parse(legacy);
      if (SecureStore && typeof SecureStore.setItemAsync === 'function') {
        await SecureStore.setItemAsync(CREDENTIALS_STORAGE_KEY, JSON.stringify(parsed)).catch(() => {});
        await AsyncStorage.removeItem('nova_credentials').catch(() => {});
      }
      return parsed;
    }
  } catch (e) {}
  return [];
};

const writeStoredCredentials = async (creds) => {
  const serialized = JSON.stringify(creds || []);
  try {
    if (SecureStore && typeof SecureStore.setItemAsync === 'function') {
      await SecureStore.setItemAsync(CREDENTIALS_STORAGE_KEY, serialized);
      await AsyncStorage.removeItem('nova_credentials').catch(() => {});
      return;
    }
  } catch (e) {}
  await AsyncStorage.setItem('nova_credentials', serialized).catch(() => {});
};

function NovaBrowserApp() {
  const webViewRef = useRef(null);
  const splitWebViewRef = useRef(null);
  const [nova3DVisible, setNova3DVisible] = useState(false);
  const [noelVisible, setNoelVisible] = useState(false);
  const pendingEngineModalRef = useRef(false);

  // Espaces de travail (Workspaces)
  const [activeWorkspaceId, setActiveWorkspaceId] = useState('perso');
  const activeWorkspace = useMemo(
    () => WORKSPACES.find((w) => w.id === activeWorkspaceId) || WORKSPACES[0],
    [activeWorkspaceId]
  );

  const initialTab = useMemo(
    () => createTab('nova://home', 'Accueil Nova', false, 'perso'),
    []
  );
  const [tabs, setTabs] = useState(() => [initialTab]);
  const [activeTabByWorkspace, setActiveTabByWorkspace] = useState(() => ({
    perso: initialTab.id,
  }));

  const workspaceTabs = useMemo(() => {
    const list = tabs.filter((t) => (t.workspaceId || 'perso') === activeWorkspaceId);
    return list.length > 0 ? list : tabs;
  }, [tabs, activeWorkspaceId]);

  const activeTabId =
    activeTabByWorkspace[activeWorkspaceId] || workspaceTabs[0]?.id || tabs[0].id;

  const activeTab = useMemo(
    () => workspaceTabs.find((t) => t.id === activeTabId) || workspaceTabs[0] || tabs[0],
    [workspaceTabs, activeTabId, tabs]
  );

  const currentUrl = activeTab?.url || 'nova://home';
  const isHome = currentUrl === 'nova://home';
  const isPrivateActive = Boolean(activeTab?.incognito);

  const [inputText, setInputText] = useState('');
  const [customEngines, setCustomEngines] = useState([]);
  const [customEngineModalVisible, setCustomEngineModalVisible] = useState(false);
  const [customEngName, setCustomEngName] = useState('');
  const [customEngHome, setCustomEngHome] = useState('');
  const [customEngSearchUrl, setCustomEngSearchUrl] = useState('');
  const [customEngColor, setCustomEngColor] = useState(CUSTOM_ENGINE_COLORS[0]);

  const allSearchEngines = useMemo(() => {
    const merged = { ...SEARCH_ENGINES };
    customEngines.forEach((eng) => {
      if (eng && eng.id) merged[eng.id] = eng;
    });
    return merged;
  }, [customEngines]);

  const [workspaceEngines, setWorkspaceEngines] = useState({
    perso: 'google',
    travail: 'perplexity',
    dev: 'duckduckgo',
  });
  const selectedEngine =
    allSearchEngines[workspaceEngines[activeWorkspaceId]] || SEARCH_ENGINES.google;

  const setSelectedEngineForWorkspace = useCallback(
    (engineObj) => {
      setWorkspaceEngines((prev) => ({
        ...prev,
        [activeWorkspaceId]: engineObj.id,
      }));
    },
    [activeWorkspaceId]
  );

  const [loading, setLoading] = useState(false);
  const [loadProgress, setLoadProgress] = useState(0);

  // Ecran scinde (Split View) & Apercu instantane (Peek)
  const [splitModalVisible, setSplitModalVisible] = useState(false);
  const [splitInputUrl, setSplitInputUrl] = useState('');
  const [peekUrl, setPeekUrl] = useState(null);
  const [peekTitle, setPeekTitle] = useState('');

  // Gestionnaire de telechargements (100% reel via expo-file-system)
  const [downloads, setDownloads] = useState([]);

  // Hors-ligne automatique (10 dernieres pages) & Capture PDF / HTML
  const [offlinePages, setOfflinePages] = useState([]);
  const [viewingOfflinePage, setViewingOfflinePage] = useState(null);

  // QR Code Scanner & Recherche Vocale
  const [qrModalVisible, setQrModalVisible] = useState(false);
  const [qrScanned, setQrScanned] = useState(false);
  const [isListeningVoice, setIsListeningVoice] = useState(false);

  // Cookies & Gestionnaire de mots de passe / Auto-remplissage
  const [passwordsModalVisible, setPasswordsModalVisible] = useState(false);
  const [savedCredentials, setSavedCredentials] = useState([]);
  const [newCredDomain, setNewCredDomain] = useState('');
  const [newCredUsername, setNewCredUsername] = useState('');
  const [newCredPassword, setNewCredPassword] = useState('');
  const [cookieDomainInput, setCookieDomainInput] = useState('');

  // DevTools mobile (Gommeur d'elements, Source, Console) & Scripts utilisateurs
  const [devToolsVisible, setDevToolsVisible] = useState(false);
  const [eraserActive, setEraserActive] = useState(false);
  const [pageSourceText, setPageSourceText] = useState('');
  const [customJsInput, setCustomJsInput] = useState('');
  const [userScriptModalVisible, setUserScriptModalVisible] = useState(false);
  const [userScriptCode, setUserScriptCode] = useState('');
  const [userScriptEnabled, setUserScriptEnabled] = useState(false);

  // Verrouillage biometrique
  const [isVaultUnlocked, setIsVaultUnlocked] = useState(false);
  const vaultBackgroundAtRef = useRef(null);
  const navigateRef = useRef(null);

  // Multimedia & IA : Vitesse video, TTS, Traduction, Comparateur de prix, Menu "Page"
  const [pageMenuVisible, setPageMenuVisible] = useState(false);
  const [videoSpeed, setVideoSpeed] = useState(1);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [pageTranslated, setPageTranslated] = useState(false);
  const [priceModalVisible, setPriceModalVisible] = useState(false);
  const [priceAnalysis, setPriceAnalysis] = useState(null);

  // Mode lecture & recherche dans la page (avec compteur 1/12 et navigation haut/bas)
  const [readerMode, setReaderMode] = useState(false);
  const [readerArticle, setReaderArticle] = useState(null);
  const [findBarVisible, setFindBarVisible] = useState(false);
  const [findQuery, setFindQuery] = useState('');
  const [findMatchCount, setFindMatchCount] = useState(0);
  const [findCurrentIndex, setFindCurrentIndex] = useState(0);

  // Raccourcis par espace de travail & Notes rapides
  const [shortcutsByWorkspace, setShortcutsByWorkspace] = useState({
    perso: DEFAULT_SHORTCUTS,
    travail: [
      { id: 'sc-wiki-w', name: 'Wikipedia', url: 'https://fr.wikipedia.org', domain: 'wikipedia.org' },
      { id: 'sc-perp-w', name: 'Perplexity', url: 'https://www.perplexity.ai', domain: 'perplexity.ai' },
    ],
    dev: [
      { id: 'sc-gh-d', name: 'GitHub', url: 'https://github.com', domain: 'github.com' },
      { id: 'sc-mdn-d', name: 'MDN Docs', url: 'https://developer.mozilla.org', domain: 'developer.mozilla.org' },
    ],
  });
  const shortcuts = shortcutsByWorkspace[activeWorkspaceId] || DEFAULT_SHORTCUTS;

  const [shortcutModalVisible, setShortcutModalVisible] = useState(false);
  const [newShortcutName, setNewShortcutName] = useState('');
  const [newShortcutUrl, setNewShortcutUrl] = useState('');

  const [notesModalVisible, setNotesModalVisible] = useState(false);
  const [quickNotes, setQuickNotes] = useState('');

  // Modales & donnees persistantes
  const [menuVisible, setMenuVisible] = useState(false);
  const [powerMenuVisible, setPowerMenuVisible] = useState(false);
  const [engineModalVisible, setEngineModalVisible] = useState(false);
  const [tabsModalVisible, setTabsModalVisible] = useState(false);
  const [libraryModalVisible, setLibraryModalVisible] = useState(false);
  const [libraryTab, setLibraryTab] = useState('bookmarks'); // 'bookmarks' | 'history' | 'offline' | 'downloads'
  const [librarySearch, setLibrarySearch] = useState('');

  const [bookmarks, setBookmarks] = useState([]);
  const [history, setHistory] = useState([]);
  const [totalBlockedTrackers, setTotalBlockedTrackers] = useState(0);
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [dataLoaded, setDataLoaded] = useState(false);

  const theme = settings.darkMode ? THEMES.dark : THEMES.light;
  const scale = TEXT_SCALE[settings.textSize] || 1.0;

  // Theme dynamique Cameleon + contraste adaptatif
  const chameleonBarColor =
    settings.chameleonTheme && !isHome && !isPrivateActive && activeTab?.themeColor
      ? activeTab.themeColor
      : null;

  const navContentColor = chameleonBarColor
    ? getContrastColorForBg(chameleonBarColor, '#F8FAFC', '#0F172A')
    : theme.text;
  const navMutedColor = chameleonBarColor
    ? (isLightBackground(chameleonBarColor) ? '#334155' : '#CBD5E1')
    : theme.textMuted;
  const navSurfaceColor = chameleonBarColor
    ? (isLightBackground(chameleonBarColor) ? 'rgba(255,255,255,0.88)' : 'rgba(15,23,42,0.86)')
    : theme.surface;

  // Charger donnees persistantes (incluant les onglets ouverts hors incognito)
  useEffect(() => {
    const loadAll = async () => {
      try {
        const [
          savedSettings,
          savedEngines,
          savedBookmarks,
          savedHistory,
          savedShortcuts,
          savedNotes,
          savedBlockedCount,
          savedOffline,
          savedUserScript,
          savedTabsJson,
          savedActiveTabByWs,
          savedDownloadsJson,
          savedCredsJson,
          savedCustomEnginesJson,
        ] = await Promise.all([
          AsyncStorage.getItem('nova_settings'),
          AsyncStorage.getItem('nova_workspace_engines'),
          AsyncStorage.getItem('nova_bookmarks'),
          AsyncStorage.getItem('nova_history'),
          AsyncStorage.getItem('nova_workspace_shortcuts'),
          AsyncStorage.getItem('nova_notes'),
          AsyncStorage.getItem('nova_blocked_total'),
          AsyncStorage.getItem('nova_offline_pages'),
          AsyncStorage.getItem('nova_user_script'),
          AsyncStorage.getItem('nova_open_tabs'),
          AsyncStorage.getItem('nova_active_tab_by_ws'),
          AsyncStorage.getItem('nova_downloads'),
          readStoredCredentials(),
          AsyncStorage.getItem(CUSTOM_ENGINES_STORAGE_KEY),
        ]);

        if (savedSettings) setSettings({ ...DEFAULT_SETTINGS, ...JSON.parse(savedSettings) });
        if (savedEngines) setWorkspaceEngines((prev) => ({ ...prev, ...JSON.parse(savedEngines) }));
        if (savedCustomEnginesJson) {
          const parsedCustom = JSON.parse(savedCustomEnginesJson);
          if (Array.isArray(parsedCustom)) setCustomEngines(parsedCustom);
        }
        if (savedBookmarks) setBookmarks(JSON.parse(savedBookmarks));
        if (savedHistory) setHistory(JSON.parse(savedHistory));
        if (savedShortcuts) setShortcutsByWorkspace((prev) => ({ ...prev, ...JSON.parse(savedShortcuts) }));
        if (savedNotes !== null) setQuickNotes(savedNotes);
        if (savedBlockedCount) setTotalBlockedTrackers(Number(savedBlockedCount) || 0);
        if (savedOffline) setOfflinePages(JSON.parse(savedOffline));
        if (savedDownloadsJson) setDownloads(JSON.parse(savedDownloadsJson));
        if (Array.isArray(savedCredsJson)) setSavedCredentials(savedCredsJson);
        else if (savedCredsJson) setSavedCredentials(JSON.parse(savedCredsJson));
        if (savedUserScript) {
          const parsedScript = JSON.parse(savedUserScript);
          setUserScriptCode(parsedScript.code || '');
          setUserScriptEnabled(Boolean(parsedScript.enabled));
        }
        if (savedTabsJson) {
          const parsedTabs = JSON.parse(savedTabsJson).filter((t) => !t.incognito);
          if (parsedTabs.length > 0) {
            setTabs(parsedTabs);
            if (savedActiveTabByWs) {
              setActiveTabByWorkspace(JSON.parse(savedActiveTabByWs));
            } else {
              setActiveTabByWorkspace({ [parsedTabs[0].workspaceId || 'perso']: parsedTabs[0].id });
            }
          }
        }
      } catch (e) {
      } finally {
        setDataLoaded(true);
      }
    };
    loadAll();
  }, []);

  useEffect(() => {
    if (!dataLoaded) return;
    AsyncStorage.setItem('nova_settings', JSON.stringify(settings)).catch(() => {});
  }, [settings, dataLoaded]);

  useEffect(() => {
    if (!dataLoaded) return;
    AsyncStorage.setItem('nova_workspace_engines', JSON.stringify(workspaceEngines)).catch(() => {});
  }, [workspaceEngines, dataLoaded]);

  useEffect(() => {
    if (!dataLoaded) return;
    AsyncStorage.setItem(CUSTOM_ENGINES_STORAGE_KEY, JSON.stringify(customEngines)).catch(() => {});
  }, [customEngines, dataLoaded]);

  useEffect(() => {
    if (!dataLoaded) return;
    AsyncStorage.setItem('nova_bookmarks', JSON.stringify(bookmarks)).catch(() => {});
  }, [bookmarks, dataLoaded]);

  useEffect(() => {
    if (!dataLoaded || settings.incognito) return;
    AsyncStorage.setItem('nova_history', JSON.stringify(history)).catch(() => {});
  }, [history, dataLoaded, settings.incognito]);

  useEffect(() => {
    if (!dataLoaded) return;
    AsyncStorage.setItem('nova_workspace_shortcuts', JSON.stringify(shortcutsByWorkspace)).catch(() => {});
  }, [shortcutsByWorkspace, dataLoaded]);

  useEffect(() => {
    if (!dataLoaded) return;
    AsyncStorage.setItem('nova_notes', quickNotes).catch(() => {});
  }, [quickNotes, dataLoaded]);

  useEffect(() => {
    if (!dataLoaded) return;
    AsyncStorage.setItem('nova_blocked_total', String(totalBlockedTrackers)).catch(() => {});
  }, [totalBlockedTrackers, dataLoaded]);

  useEffect(() => {
    if (!dataLoaded) return;
    AsyncStorage.setItem('nova_offline_pages', JSON.stringify(offlinePages)).catch(() => {});
  }, [offlinePages, dataLoaded]);

  useEffect(() => {
    if (!dataLoaded) return;
    AsyncStorage.setItem('nova_downloads', JSON.stringify(downloads)).catch(() => {});
  }, [downloads, dataLoaded]);

  useEffect(() => {
    if (!dataLoaded) return;
    writeStoredCredentials(savedCredentials).catch(() => {});
  }, [savedCredentials, dataLoaded]);

  useEffect(() => {
    if (!dataLoaded) return;
    AsyncStorage.setItem(
      'nova_user_script',
      JSON.stringify({ code: userScriptCode, enabled: userScriptEnabled })
    ).catch(() => {});
  }, [userScriptCode, userScriptEnabled, dataLoaded]);

  // Persistance des onglets ouverts (hors incognito)
  useEffect(() => {
    if (!dataLoaded) return;
    const persistableTabs = tabs.filter((t) => !t.incognito);
    AsyncStorage.setItem('nova_open_tabs', JSON.stringify(persistableTabs)).catch(() => {});
    AsyncStorage.setItem('nova_active_tab_by_ws', JSON.stringify(activeTabByWorkspace)).catch(() => {});
  }, [tabs, activeTabByWorkspace, dataLoaded]);

  // Verrouillage automatique du coffre biometrique lors du passage en arriere-plan
  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'background' || nextState === 'inactive') {
        vaultBackgroundAtRef.current = Date.now();
        try { Speech?.stop?.(); } catch (e) {}
        setIsSpeaking(false);
      } else if (nextState === 'active') {
        const bgAt = vaultBackgroundAtRef.current;
        if (bgAt && Date.now() - bgAt >= VAULT_IDLE_TIMEOUT_MS) {
          setIsVaultUnlocked(false);
        }
        vaultBackgroundAtRef.current = null;
      }
    });
    return () => sub.remove();
  }, []);

  // Nettoyage des listeners vocaux au demontage
  useEffect(() => {
    return () => {
      try {
        Voice?.destroy?.().catch?.(() => {});
        Voice?.removeAllListeners?.();
      } catch (e) {}
    };
  }, []);

    // Arreter la synthese vocale si on quitte le mode lecture
  useEffect(() => {
    if (!readerMode && isSpeaking) {
      try { Speech?.stop?.(); } catch (e) {}
      setIsSpeaking(false);
    }
  }, [readerMode, isSpeaking]);

  // Verification biometrique (Empreinte / FaceID)
  const requestBiometricAccess = useCallback(
    async (reason, onSuccess) => {
      if (!settings.biometricLock || isVaultUnlocked) {
        onSuccess();
        return;
      }
      if (!LocalAuthentication) {
        Alert.alert(
          'Verrouillage Nova',
          'Module expo-local-authentication non detecte. Deverrouillage de secours ?',
          [
            { text: 'Annuler', style: 'cancel' },
            {
              text: 'Deverrouiller',
              onPress: () => {
                setIsVaultUnlocked(true);
                onSuccess();
              },
            },
          ]
        );
        return;
      }
      try {
        const hasHardware = await LocalAuthentication.hasHardwareAsync();
        const isEnrolled = hasHardware && (await LocalAuthentication.isEnrolledAsync());
        if (!hasHardware || !isEnrolled) {
          Alert.alert(
            'Biometrie indisponible',
            'Aucune empreinte ou reconnaissance faciale configuree sur cet appareil.'
          );
          return;
        }
        const res = await LocalAuthentication.authenticateAsync({
          promptMessage: reason || 'Deverrouiller Nova',
          cancelLabel: 'Annuler',
          fallbackLabel: 'Utiliser le code',
        });
        if (res.success) {
          setIsVaultUnlocked(true);
          onSuccess();
        }
      } catch (e) {
        Alert.alert('Nova', 'Authentification biometrique interrompue.');
      }
    },
    [settings.biometricLock, isVaultUnlocked]
  );

  const toggleIncognito = useCallback(() => {
    const nextIncognito = !settings.incognito;
    const applyToggle = () => {
      setSettings((prev) => ({ ...prev, incognito: nextIncognito }));
      setTabs((currentTabs) =>
        currentTabs.map((t) =>
          t.id === activeTabId ? { ...t, incognito: nextIncognito } : t
        )
      );
    };
    if (nextIncognito) {
      requestBiometricAccess('Acceder a la navigation privee Nova', applyToggle);
    } else {
      applyToggle();
    }
  }, [settings.incognito, activeTabId, requestBiometricAccess]);

  const updateActiveTab = useCallback(
    (patchOrFn) => {
      setTabs((prevTabs) =>
        prevTabs.map((t) => {
          if (t.id !== activeTabId) return t;
          return typeof patchOrFn === 'function' ? patchOrFn(t) : { ...t, ...patchOrFn };
        })
      );
    },
    [activeTabId]
  );

  const incrementBlocked = useCallback(() => {
    updateActiveTab((t) => ({
      ...t,
      blockedCount: (t.blockedCount || 0) + 1,
    }));
    setTotalBlockedTrackers((prev) => prev + 1);
  }, [updateActiveTab]);

  const recordHistory = useCallback(
    (url, title) => {
      if (!url || url === 'nova://home' || settings.incognito || isPrivateActive) {
        return;
      }
      const domain = extractDomain(url);
      if (!domain) return;
      const entry = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        url,
        title: title || domain,
        domain,
        visitedAt: new Date().toISOString(),
      };
      setHistory((prev) => {
        const filtered = prev.filter((item) => item.url !== url);
        return [entry, ...filtered].slice(0, 100);
      });
    },
    [settings.incognito, isPrivateActive]
  );

  const goHome = useCallback(() => {
    setReaderMode(false);
    setReaderArticle(null);
    setViewingOfflinePage(null);
    setFindBarVisible(false);
    setFindQuery('');
    setFindMatchCount(0);
    setFindCurrentIndex(0);
    setInputText('');
    setLoading(false);
    setLoadProgress(0);
    setEraserActive(false);
    setPageTranslated(false);
    updateActiveTab({
      url: 'nova://home',
      title: 'Accueil Nova',
      blockedCount: 0,
      canGoBack: false,
      canGoForward: false,
      splitUrl: null,
      themeColor: null,
    });
  }, [updateActiveTab]);

  // Changement d'espace de travail (Workspaces)
  const handleSwitchWorkspace = useCallback(
    (workspaceId) => {
      setActiveWorkspaceId(workspaceId);
      setReaderMode(false);
      setViewingOfflinePage(null);
      setFindBarVisible(false);
      setEraserActive(false);

      const existingTabs = tabs.filter((t) => (t.workspaceId || 'perso') === workspaceId);
      if (existingTabs.length === 0) {
        const freshTab = createTab('nova://home', 'Accueil Nova', settings.incognito, workspaceId);
        setTabs((prev) => [...prev, freshTab]);
        setActiveTabByWorkspace((prev) => ({ ...prev, [workspaceId]: freshTab.id }));
        setInputText('');
      } else {
        const targetId = activeTabByWorkspace[workspaceId] || existingTabs[0].id;
        const targetTab = existingTabs.find((t) => t.id === targetId) || existingTabs[0];
        setActiveTabByWorkspace((prev) => ({ ...prev, [workspaceId]: targetTab.id }));
        setInputText(targetTab.url === 'nova://home' ? '' : targetTab.url);
      }
    },
    [tabs, activeTabByWorkspace, settings.incognito]
  );

  // ---------------- Gestionnaire de telechargements ----------------

  const startFileDownload = useCallback(async (url, suggestedName = '') => {
    if (!url || !/^https?:\/\//i.test(url)) return;
    const filename = suggestedName || guessFilenameFromUrl(url);
    const id = `dl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

    const newItem = {
      id,
      filename,
      url,
      progress: 0,
      status: 'downloading', // 'downloading' | 'done' | 'error'
      localUri: null,
      createdAt: new Date().toISOString(),
    };
    setDownloads((prev) => [newItem, ...prev].slice(0, 30));

    if (!FileSystem || !FileSystem.documentDirectory) {
      setDownloads((prev) =>
        prev.map((d) => (d.id === id ? { ...d, status: 'error' } : d))
      );
      Alert.alert('Telechargements Nova', 'Installe expo-file-system pour telecharger des fichiers.');
      return;
    }

    try {
      const dir = `${FileSystem.documentDirectory}nova_downloads/`;
      await FileSystem.makeDirectoryAsync(dir, { intermediates: true }).catch(() => {});
      const destUri = `${dir}${filename}`;

      const resumable = FileSystem.createDownloadResumable(
        url,
        destUri,
        {},
        (dlProgress) => {
          const total = dlProgress.totalBytesExpectedToWrite || 0;
          const written = dlProgress.totalBytesWritten || 0;
          const pct = total > 0 ? Math.min(1, written / total) : 0.25;
          setDownloads((prev) =>
            prev.map((d) => (d.id === id ? { ...d, progress: pct } : d))
          );
        }
      );

      const res = await resumable.downloadAsync();
      if (res?.uri) {
        setDownloads((prev) =>
          prev.map((d) =>
            d.id === id ? { ...d, progress: 1, status: 'done', localUri: res.uri } : d
          )
        );
      } else {
        setDownloads((prev) =>
          prev.map((d) => (d.id === id ? { ...d, status: 'error' } : d))
        );
      }
    } catch (e) {
      setDownloads((prev) =>
        prev.map((d) => (d.id === id ? { ...d, status: 'error' } : d))
      );
    }
  }, []);

  const openDownloadedFile = useCallback(async (item) => {
    if (!item?.localUri) return;
    try {
      if (Sharing && (await Sharing.isAvailableAsync())) {
        await Sharing.shareAsync(item.localUri, {
          dialogTitle: item.filename,
        });
      } else {
        Alert.alert('Fichier telecharge', item.localUri);
      }
    } catch (e) {
      Alert.alert('Nova', "Impossible d'ouvrir ce fichier.");
    }
  }, []);

  const saveDownloadToDevice = useCallback(async (item) => {
    if (!item?.localUri || !FileSystem) return;
    if (Platform.OS === 'android' && FileSystem.StorageAccessFramework) {
      try {
        const perm = await FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync();
        if (!perm.granted) return;
        const base64 = await FileSystem.readAsStringAsync(item.localUri, {
          encoding: FileSystem.EncodingType.Base64,
        });
        const destUri = await FileSystem.StorageAccessFramework.createFileAsync(
          perm.directoryUri,
          item.filename,
          'application/octet-stream'
        );
        await FileSystem.writeAsStringAsync(destUri, base64, {
          encoding: FileSystem.EncodingType.Base64,
        });
        Alert.alert('Enregistre', `${item.filename} copie dans le dossier choisi.`);
        return;
      } catch (e) {
        Alert.alert('Nova', "Enregistrement impossible. Utilise le bouton Partager / Ouvrir.");
      }
    }
    await openDownloadedFile(item);
  }, [openDownloadedFile]);

  const removeDownloadItem = useCallback((id) => {
    setDownloads((prev) => prev.filter((d) => d.id !== id));
  }, []);

  const handleSaveCustomEngine = useCallback(() => {
    const name = customEngName.trim();
    const rawSearch = customEngSearchUrl.trim();
    const rawHome = customEngHome.trim();
    if (!name || !rawSearch) {
      Alert.alert('Moteur personnalise', 'Indique au moins un nom et une URL de recherche.');
      return;
    }
    const normalizedSearch = /^https?:\/\//i.test(rawSearch) ? rawSearch : `https://${rawSearch}`;
    const normalizedHome = rawHome
      ? (/^https?:\/\//i.test(rawHome) ? rawHome : `https://${rawHome}`)
      : normalizedSearch.split('?')[0];
    const domain = extractDomain(normalizedHome) || extractDomain(normalizedSearch) || 'custom.local';
    const id = `custom-${Date.now()}`;
    const entry = {
      id,
      name,
      domain,
      homeUrl: normalizedHome,
      searchUrl: normalizedSearch,
      color: customEngColor || '#38BDF8',
      isCustom: true,
    };
    setCustomEngines((prev) => [entry, ...prev]);
    setWorkspaceEngines((prev) => ({ ...prev, [activeWorkspaceId]: id }));
    setCustomEngName('');
    setCustomEngHome('');
    setCustomEngSearchUrl('');
    setCustomEngineModalVisible(false);
    setEngineModalVisible(false);
  }, [customEngName, customEngHome, customEngSearchUrl, customEngColor, activeWorkspaceId]);

  const handleDeleteCustomEngine = useCallback((id) => {
    setCustomEngines((prev) => prev.filter((e) => e.id !== id));
    setWorkspaceEngines((prev) => {
      const next = { ...prev };
      Object.keys(next).forEach((ws) => {
        if (next[ws] === id) next[ws] = 'google';
      });
      return next;
    });
  }, []);

  // ---------------- Recherche vocale & QR Code ----------------

  const handleVoiceSearch = useCallback(async () => {
    if (isListeningVoice) {
      try { await Voice?.stop?.(); } catch (e) {}
      setIsListeningVoice(false);
      return;
    }
    if (!Voice || !Voice.start) {
      Alert.alert(
        'Recherche vocale Nova',
        'Installe @react-native-voice/voice pour dicter tes recherches directement depuis la barre.'
      );
      return;
    }
    try {
      setIsListeningVoice(true);
      Voice.onSpeechResults = (e) => {
        const spoken = e?.value?.[0];
        if (spoken) {
          setInputText(spoken);
          navigateRef.current?.(spoken);
        }
        setIsListeningVoice(false);
      };
      Voice.onSpeechError = () => setIsListeningVoice(false);
      await Voice.start('fr-FR');
    } catch (e) {
      setIsListeningVoice(false);
    }
  }, [isListeningVoice]);

  const handleQrBarcodeScanned = useCallback(
    ({ data }) => {
      if (qrScanned || !data) return;
      setQrScanned(true);
      setQrModalVisible(false);
      const value = String(data).trim();
      setInputText(value);
      navigateRef.current?.(value);
    },
    [qrScanned]
  );

  // ---------------- Cookies & Mots de passe ----------------

  const clearCookiesForDomain = useCallback((domain) => {
    const clean = (domain || '').replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0].trim();
    if (!clean) {
      Alert.alert('Cookies Nova', 'Entre un domaine (ex: youtube.com).');
      return;
    }
    webViewRef.current?.injectJavaScript(`
      (function() {
        try {
          const cookies = document.cookie.split(';');
          for (let i = 0; i < cookies.length; i++) {
            const eq = cookies[i].indexOf('=');
            const name = (eq > -1 ? cookies[i].substr(0, eq) : cookies[i]).trim();
            if (name) {
              document.cookie = name + '=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/';
              document.cookie = name + '=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/;domain=.' + ${JSON.stringify(clean)};
            }
          }
          localStorage.clear();
          sessionStorage.clear();
        } catch (e) {}
      })();
      true;
    `);
    Alert.alert('Cookies effaces', `Cookies et stockage local nettoyes pour ${clean}.`);
  }, []);

  const handleAddCredential = useCallback(() => {
    const domain = newCredDomain.replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0].trim();
    const user = newCredUsername.trim();
    const pass = newCredPassword;
    if (!domain || !user || !pass) {
      Alert.alert('Coffre Nova', 'Remplis le domaine, identifiant et mot de passe.');
      return;
    }
    setSavedCredentials((prev) => [
      { id: `cred-${Date.now()}`, domain, username: user, password: pass },
      ...prev,
    ]);
    setNewCredDomain('');
    setNewCredUsername('');
    setNewCredPassword('');
  }, [newCredDomain, newCredUsername, newCredPassword]);

  const injectCredentialIntoPage = useCallback((cred) => {
    if (!cred || isHome) return;
    setPasswordsModalVisible(false);
    webViewRef.current?.injectJavaScript(`
      (function() {
        try {
          const userInputs = Array.from(document.querySelectorAll('input[type="email"], input[type="text"], input[name*="user"], input[name*="login"], input[autocomplete="username"]'));
          const passInputs = Array.from(document.querySelectorAll('input[type="password"]'));
          if (userInputs[0]) {
            userInputs[0].focus();
            userInputs[0].value = ${JSON.stringify(cred.username)};
            userInputs[0].dispatchEvent(new Event('input', { bubbles: true }));
          }
          if (passInputs[0]) {
            passInputs[0].focus();
            passInputs[0].value = ${JSON.stringify(cred.password)};
            passInputs[0].dispatchEvent(new Event('input', { bubbles: true }));
          }
        } catch (e) {}
      })();
      true;
    `);
  }, [isHome]);

  // Bouton retour Android
  useEffect(() => {
    const backAction = () => {
      if (qrModalVisible) { setQrModalVisible(false); return true; }
      if (passwordsModalVisible) { setPasswordsModalVisible(false); return true; }
      if (pageMenuVisible) { setPageMenuVisible(false); return true; }
      if (peekUrl) { setPeekUrl(null); return true; }
      if (priceModalVisible) { setPriceModalVisible(false); return true; }
      if (devToolsVisible) { setDevToolsVisible(false); return true; }
      if (userScriptModalVisible) { setUserScriptModalVisible(false); return true; }
      if (splitModalVisible) { setSplitModalVisible(false); return true; }
      if (powerMenuVisible) { setPowerMenuVisible(false); return true; }
      if (shortcutModalVisible) { setShortcutModalVisible(false); return true; }
      if (notesModalVisible) { setNotesModalVisible(false); return true; }
      if (noelVisible) { setNoelVisible(false); return true; }
      if (nova3DVisible) { setNova3DVisible(false); return true; }
      if (customEngineModalVisible) { setCustomEngineModalVisible(false); return true; }
      if (engineModalVisible) { setEngineModalVisible(false); return true; }
      if (tabsModalVisible) { setTabsModalVisible(false); return true; }
      if (libraryModalVisible) { setLibraryModalVisible(false); return true; }
      if (menuVisible) { setMenuVisible(false); return true; }
      if (viewingOfflinePage) { setViewingOfflinePage(null); return true; }
      if (readerMode) { setReaderMode(false); return true; }
      if (findBarVisible) { setFindBarVisible(false); return true; }
      if (!isHome && activeTab?.canGoBack) {
        webViewRef.current?.goBack();
        return true;
      }
      if (!isHome) {
        goHome();
        return true;
      }
      return false;
    };

    const backHandler = BackHandler.addEventListener('hardwareBackPress', backAction);
    return () => backHandler.remove();
  }, [
    qrModalVisible,
    passwordsModalVisible,
    pageMenuVisible,
    peekUrl,
    priceModalVisible,
    devToolsVisible,
    userScriptModalVisible,
    splitModalVisible,
    powerMenuVisible,
    shortcutModalVisible,
    notesModalVisible,
    noelVisible,
    nova3DVisible,
    isHome,
    activeTab?.canGoBack,
    menuVisible,
    customEngineModalVisible,
    engineModalVisible,
    tabsModalVisible,
    libraryModalVisible,
    viewingOfflinePage,
    readerMode,
    findBarVisible,
    goHome,
  ]);

  const normalizeUserUrl = useCallback(
    (rawInput) => {
      const query = (rawInput || '').trim();
      if (!query) return null;
      if (query === 'nova://home') return 'nova://home';
      let finalUrl;
      if (/^https?:\/\//i.test(query)) {
        finalUrl = query;
      } else if (isLikelyUrl(query)) {
        finalUrl = `https://${query}`;
      } else {
        finalUrl = buildSearchUrl(selectedEngine, query);
      }
      if (settings.httpsOnly && /^http:\/\//i.test(finalUrl)) {
        finalUrl = finalUrl.replace(/^http:\/\//i, 'https://');
      }
      return finalUrl;
    },
    [selectedEngine, settings.httpsOnly]
  );

  const handleNavigate = useCallback(
    (rawInput) => {
      const candidate = typeof rawInput === 'string' ? rawInput : inputText;
      const finalUrl = normalizeUserUrl(candidate);
      if (!finalUrl) return;

      Keyboard.dismiss();
      setReaderMode(false);
      setReaderArticle(null);
      setViewingOfflinePage(null);
      setPageTranslated(false);

      if (finalUrl === 'nova://home') {
        goHome();
        return;
      }

      const domain = extractDomain(finalUrl);
      updateActiveTab({
        url: finalUrl,
        title: domain || finalUrl,
        blockedCount: 0,
        themeColor: null,
      });
      setInputText(finalUrl);
      setLoadProgress(0.15);
    },
    [inputText, normalizeUserUrl, goHome, updateActiveTab]
  );

  useEffect(() => {
    navigateRef.current = handleNavigate;
  }, [handleNavigate]);

  // Ecran scinde (Split View mobile)
  const handleActivateSplitView = useCallback(() => {
    const resolved = normalizeUserUrl(splitInputUrl || 'https://fr.wikipedia.org');
    if (!resolved || resolved === 'nova://home') return;
    updateActiveTab({ splitUrl: resolved });
    setSplitInputUrl('');
    setSplitModalVisible(false);
  }, [splitInputUrl, normalizeUserUrl, updateActiveTab]);

  // Export PDF & Snapshot hors-ligne
  const handleExportPdf = useCallback(() => {
    if (isHome) return;
    webViewRef.current?.injectJavaScript(`
      (function() {
        try {
          const title = document.title || 'Page Nova';
          const url = window.location.href;
          const bodyHtml = (document.querySelector('article') || document.querySelector('main') || document.body).innerHTML;
          window.ReactNativeWebView.postMessage(JSON.stringify({
            type: 'EXPORT_PDF_DATA',
            title: title,
            url: url,
            html: bodyHtml.slice(0, 120000)
          }));
        } catch (e) {}
      })();
      true;
    `);
  }, [isHome]);

  const generateAndSharePdf = useCallback(async ({ title, url, html }) => {
    if (!Print) {
      Alert.alert(
        'Export PDF Nova',
        'Installe expo-print et expo-sharing dans ton projet Expo pour generer le fichier PDF directement sur le telephone.'
      );
      return;
    }
    try {
      const printableHtml = `
        <!doctype html>
        <html lang="fr">
          <head>
            <meta charset="utf-8" />
            <style>
              body { font-family: system-ui, -apple-system, sans-serif; padding: 28px; color: #0f172a; line-height: 1.6; }
              header { border-bottom: 2px solid #0284c7; padding-bottom: 12px; margin-bottom: 20px; }
              h1 { font-size: 22px; margin: 0 0 6px 0; }
              .meta { font-size: 12px; color: #475569; }
              img { max-width: 100%; height: auto; }
            </style>
          </head>
          <body>
            <header>
              <h1>${escapeHtml(title)}</h1>
              <div class="meta">Exporte avec Nova Browser • ${escapeHtml(url)}</div>
            </header>
            <main>${html}</main>
          </body>
        </html>
      `;
      const { uri } = await Print.printToFileAsync({ html: printableHtml });
      if (Sharing && (await Sharing.isAvailableAsync())) {
        await Sharing.shareAsync(uri, {
          mimeType: 'application/pdf',
          dialogTitle: `${title}.pdf`,
        });
      } else {
        Alert.alert('PDF cree', `Fichier enregistre : ${uri}`);
      }
    } catch (e) {
      Alert.alert('Nova', 'Impossible de generer le PDF pour cette page.');
    }
  }, []);

  // DevTools : Gommeur d'elements, Code source & Console JS
  const toggleElementEraser = useCallback(() => {
    const nextState = !eraserActive;
    setEraserActive(nextState);
    webViewRef.current?.injectJavaScript(`
      (function() {
        window.__novaEraser = ${nextState ? 'true' : 'false'};
        if (!window.__novaEraserBound) {
          window.__novaEraserBound = true;
          document.addEventListener('click', function(e) {
            if (!window.__novaEraser) return;
            e.preventDefault();
            e.stopPropagation();
            if (e.target && e.target !== document.body && e.target !== document.documentElement) {
              e.target.style.transition = 'opacity 0.15s';
              e.target.style.opacity = '0';
              setTimeout(() => { if (e.target) e.target.style.display = 'none'; }, 150);
            }
          }, true);
        }
      })();
      true;
    `);
  }, [eraserActive]);

  const handleInspectSource = useCallback(() => {
    if (isHome) return;
    webViewRef.current?.injectJavaScript(`
      (function() {
        try {
          window.ReactNativeWebView.postMessage(JSON.stringify({
            type: 'PAGE_SOURCE',
            source: document.documentElement.outerHTML.slice(0, 35000)
          }));
        } catch (e) {}
      })();
      true;
    `);
  }, [isHome]);

  const executeConsoleJsNow = useCallback((code) => {
    webViewRef.current?.injectJavaScript(`
      (function() {
        try {
          const res = (0, eval)(${JSON.stringify(code)});
          window.ReactNativeWebView.postMessage(JSON.stringify({
            type: 'CONSOLE_RESULT',
            output: String(res)
          }));
        } catch (err) {
          window.ReactNativeWebView.postMessage(JSON.stringify({
            type: 'CONSOLE_RESULT',
            output: 'Erreur: ' + err.message
          }));
        }
      })();
      true;
    `);
  }, []);

  const handleRunConsoleJs = useCallback(() => {
    const code = customJsInput.trim();
    if (!code || isHome) return;
    Alert.alert(
      'Executer du JS dans la page',
      'Ce code aura acces au DOM de la page courante. Continuer ?',
      [
        { text: 'Annuler', style: 'cancel' },
        { text: 'Executer', style: 'destructive', onPress: () => executeConsoleJsNow(code) },
      ]
    );
  }, [customJsInput, isHome, executeConsoleJsNow]);

  // Controleur de vitesse video universel (1x / 1.5x / 2x / 3x)
  const cycleVideoSpeed = useCallback(() => {
    const speeds = [1, 1.5, 2, 3];
    const nextSpeed = speeds[(speeds.indexOf(videoSpeed) + 1) % speeds.length];
    setVideoSpeed(nextSpeed);
    webViewRef.current?.injectJavaScript(`
      (function() {
        window.__novaVideoRate = ${nextSpeed};
        const applyRate = () => {
          document.querySelectorAll('video, audio').forEach(el => {
            try {
              el.playbackRate = ${nextSpeed};
              el.defaultPlaybackRate = ${nextSpeed};
            } catch (e) {}
          });
        };
        applyRate();
        if (!window.__novaVideoInterval) {
          window.__novaVideoInterval = setInterval(() => {
            if (window.__novaVideoRate && window.__novaVideoRate !== 1) {
              document.querySelectorAll('video, audio').forEach(el => {
                if (el.playbackRate !== window.__novaVideoRate) {
                  el.playbackRate = window.__novaVideoRate;
                }
              });
            }
          }, 1200);
        }
      })();
      true;
    `);
  }, [videoSpeed]);

  // Lecture vocale (Text-to-Speech) dans le Mode Lecture
  const toggleSpeakArticle = useCallback(() => {
    if (isSpeaking) {
      try { Speech?.stop?.(); } catch (e) {}
      setIsSpeaking(false);
      return;
    }
    const textToRead = [
      readerArticle?.title || activeTab?.title || '',
      ...(readerArticle?.paragraphs || []),
    ]
      .join('. ')
      .trim();

    if (!textToRead) {
      Alert.alert('Nova Audio', 'Aucun texte disponible a lire sur cette page.');
      return;
    }

    if (!Speech) {
      Alert.alert(
        'Lecture vocale Nova',
        'Installe expo-speech dans ton projet Expo pour ecouter les articles a voix haute.'
      );
      return;
    }

    setIsSpeaking(true);
    Speech.speak(textToRead.slice(0, 4000), {
      language: 'fr-FR',
      rate: 1.0,
      onDone: () => setIsSpeaking(false),
      onStopped: () => setIsSpeaking(false),
      onError: () => setIsSpeaking(false),
    });
  }, [isSpeaking, readerArticle, activeTab?.title]);

  // Traduction instantanee de la page en francais
  const handleTranslatePage = useCallback(() => {
    if (isHome) return;
    if (pageTranslated) {
      webViewRef.current?.reload();
      setPageTranslated(false);
      return;
    }
    setPageTranslated(true);
    webViewRef.current?.injectJavaScript(`
      (function() {
        try {
          const targetUrl = 'https://translate.google.com/translate?sl=auto&tl=fr&u=' + encodeURIComponent(window.location.href);
          window.location.href = targetUrl;
        } catch (e) {}
      })();
      true;
    `);
  }, [isHome, pageTranslated]);

  // Comparateur de prix / Detecteur de reductions
  const handleAnalyzePrices = useCallback(() => {
    if (isHome) return;
    webViewRef.current?.injectJavaScript(`
      (function() {
        try {
          const text = (document.body.innerText || '').slice(0, 40000);
          const priceRegex = /(?:€|\\$|£|FCFA|XAF|USD|EUR)\\s?\\d+[.,\\s]?\\d*|\\d+[.,]\\d{2}\\s?(?:€|\\$|£|EUR|USD|FCFA|XAF)/gi;
          const matches = Array.from(new Set(text.match(priceRegex) || [])).slice(0, 8);
          const discountRegex = /(-\\s?\\d{1,2}\\s?%|promo|reduction|remise|soldes|offre speciale|economie)/gi;
          const discounts = Array.from(new Set(text.match(discountRegex) || [])).slice(0, 5);
          window.ReactNativeWebView.postMessage(JSON.stringify({
            type: 'PRICE_SCAN',
            title: document.title || '',
            url: window.location.href,
            prices: matches,
            discounts: discounts
          }));
        } catch (e) {}
      })();
      true;
    `);
  }, [isHome]);

  // Gestion des raccourcis personnalises
  const handleAddShortcut = useCallback(() => {
    const rawUrl = newShortcutUrl.trim();
    if (!rawUrl) {
      Alert.alert('Nova', 'Entre une adresse web pour le raccourci.');
      return;
    }
    const normalizedUrl = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
    const domain = extractDomain(normalizedUrl);
    if (!domain) {
      Alert.alert('Nova', 'Adresse web invalide.');
      return;
    }
    const label = newShortcutName.trim() || domain.split('.')[0];
    setShortcutsByWorkspace((prev) => ({
      ...prev,
      [activeWorkspaceId]: [
        ...(prev[activeWorkspaceId] || []),
        {
          id: `sc-${Date.now()}`,
          name: label.charAt(0).toUpperCase() + label.slice(1),
          url: normalizedUrl,
          domain,
        },
      ],
    }));
    setNewShortcutName('');
    setNewShortcutUrl('');
    setShortcutModalVisible(false);
  }, [newShortcutName, newShortcutUrl, activeWorkspaceId]);

  const handleRemoveShortcut = useCallback(
    (id) => {
      Alert.alert('Supprimer ce raccourci ?', 'Il sera retire de cet espace de travail.', [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: () =>
            setShortcutsByWorkspace((prev) => ({
              ...prev,
              [activeWorkspaceId]: (prev[activeWorkspaceId] || []).filter(
                (item) => item.id !== id
              ),
            })),
        },
      ]);
    },
    [activeWorkspaceId]
  );

  // Gestion des onglets (filtres par Workspace)
  const handleNewTab = useCallback(
    (incognitoMode = settings.incognito) => {
      const openTab = () => {
        const newTab = createTab(
          'nova://home',
          'Accueil Nova',
          incognitoMode,
          activeWorkspaceId
        );
        setTabs((prev) => [...prev, newTab]);
        setActiveTabByWorkspace((prev) => ({ ...prev, [activeWorkspaceId]: newTab.id }));
        setInputText('');
        setReaderMode(false);
        setViewingOfflinePage(null);
        setFindBarVisible(false);
        setFindQuery('');
        setTabsModalVisible(false);
      };
      if (incognitoMode) {
        requestBiometricAccess('Ouvrir un onglet prive', openTab);
      } else {
        openTab();
      }
    },
    [settings.incognito, activeWorkspaceId, requestBiometricAccess]
  );

  const handleCloseTab = useCallback(
    (tabId) => {
      const currentWsTabs = tabs.filter(
        (t) => (t.workspaceId || 'perso') === activeWorkspaceId
      );
      if (currentWsTabs.length <= 1) {
        const reset = createTab(
          'nova://home',
          'Accueil Nova',
          settings.incognito,
          activeWorkspaceId
        );
        setTabs((prev) => [
          ...prev.filter((t) => (t.workspaceId || 'perso') !== activeWorkspaceId),
          reset,
        ]);
        setActiveTabByWorkspace((prev) => ({ ...prev, [activeWorkspaceId]: reset.id }));
        setInputText('');
        return;
      }

      const remainingInWs = currentWsTabs.filter((t) => t.id !== tabId);
      setTabs((prev) => prev.filter((t) => t.id !== tabId));

      if (tabId === activeTabId) {
        const nextTab = remainingInWs[remainingInWs.length - 1];
        setActiveTabByWorkspace((prev) => ({ ...prev, [activeWorkspaceId]: nextTab.id }));
        setInputText(nextTab.url === 'nova://home' ? '' : nextTab.url);
      }
    },
    [tabs, activeWorkspaceId, activeTabId, settings.incognito]
  );

  const handleCloseAllTabs = useCallback(() => {
    const reset = createTab(
      'nova://home',
      'Accueil Nova',
      settings.incognito,
      activeWorkspaceId
    );
    setTabs((prev) => [
      ...prev.filter((t) => (t.workspaceId || 'perso') !== activeWorkspaceId),
      reset,
    ]);
    setActiveTabByWorkspace((prev) => ({ ...prev, [activeWorkspaceId]: reset.id }));
    setInputText('');
    setReaderMode(false);
    setViewingOfflinePage(null);
    setFindBarVisible(false);
    setTabsModalVisible(false);
  }, [settings.incognito, activeWorkspaceId]);

  const handleSelectTab = useCallback(
    (tab) => {
      const select = () => {
        setActiveTabByWorkspace((prev) => ({ ...prev, [activeWorkspaceId]: tab.id }));
        setInputText(tab.url === 'nova://home' ? '' : tab.url);
        setReaderMode(false);
        setViewingOfflinePage(null);
        setFindBarVisible(false);
        setFindQuery('');
        setTabsModalVisible(false);
      };
      if (tab.incognito) {
        requestBiometricAccess('Acceder a cet onglet prive', select);
      } else {
        select();
      }
    },
    [activeWorkspaceId, requestBiometricAccess]
  );

  // Favoris & partage
  const isBookmarked = useMemo(
    () => !isHome && bookmarks.some((b) => b.url === currentUrl),
    [isHome, bookmarks, currentUrl]
  );

  const toggleBookmark = useCallback(() => {
    if (isHome || !currentUrl) return;
    const domain = extractDomain(currentUrl);
    setBookmarks((prev) => {
      const exists = prev.some((b) => b.url === currentUrl);
      if (exists) {
        return prev.filter((b) => b.url !== currentUrl);
      }
      return [
        {
          id: `${Date.now()}`,
          url: currentUrl,
          title: activeTab?.title || domain || currentUrl,
          domain: domain || 'web',
        },
        ...prev,
      ];
    });
  }, [isHome, currentUrl, activeTab?.title]);

  const handleSharePage = useCallback(async () => {
    if (isHome || !currentUrl) return;
    try {
      await Share.share({
        message: `${activeTab?.title || 'Lien Nova'} — ${currentUrl}`,
        url: currentUrl,
      });
    } catch (e) {}
  }, [isHome, currentUrl, activeTab?.title]);

  // Mode lecture
  const handleToggleReaderMode = useCallback(() => {
    if (readerMode) {
      setReaderMode(false);
      return;
    }
    if (isHome) return;
    const extractScript = `
      (function() {
        try {
          const title = document.title || '';
          const articleEl = document.querySelector('article') || document.querySelector('main') || document.body;
          const paragraphs = Array.from(articleEl ? articleEl.querySelectorAll('p, h2, h3') : [])
            .map(el => el.innerText ? el.innerText.trim() : '')
            .filter(txt => txt.length > 35);
          window.ReactNativeWebView.postMessage(JSON.stringify({
            type: 'READER_CONTENT',
            title: title,
            paragraphs: paragraphs.slice(0, 60)
          }));
        } catch (e) {}
      })();
      true;
    `;
    webViewRef.current?.injectJavaScript(extractScript);
  }, [readerMode, isHome]);

  // Recherche dans la page avec compteur (1/12) et navigation Suivant / Precedent
  const runFindScript = useCallback((needle, stepIndex) => {
    const escaped = JSON.stringify(needle);
    webViewRef.current?.injectJavaScript(`
      (function() {
        try {
          document.querySelectorAll('mark[data-nova-find]').forEach(mark => {
            const parent = mark.parentNode;
            if (parent) {
              parent.replaceChild(document.createTextNode(mark.textContent || ''), mark);
              parent.normalize();
            }
          });
          const raw = ${escaped};
          if (!raw) {
            window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'FIND_STATS', total: 0, index: 0 }));
            return;
          }
          const needle = raw.toLowerCase();
          const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
          const matches = [];
          let node;
          while ((node = walker.nextNode())) {
            const p = node.parentElement;
            if (!p || ['SCRIPT','STYLE','NOSCRIPT','TEXTAREA','INPUT'].includes(p.tagName)) continue;
            const txt = node.nodeValue || '';
            const idx = txt.toLowerCase().indexOf(needle);
            if (idx !== -1) matches.push({ node, idx, len: needle.length });
          }
          const limited = matches.slice(0, 80);
          const total = limited.length;
          const activeIdx = total > 0 ? ((${stepIndex} % total) + total) % total : 0;
          const marks = [];
          limited.forEach(({ node, idx, len }) => {
            try {
              const range = document.createRange();
              range.setStart(node, idx);
              range.setEnd(node, idx + len);
              const mark = document.createElement('mark');
              mark.setAttribute('data-nova-find', '1');
              mark.style.background = '#FACC15';
              mark.style.color = '#070B14';
              range.surroundContents(mark);
              marks.push(mark);
            } catch (e) {}
          });
          if (marks[activeIdx]) {
            marks[activeIdx].style.background = '#38BDF8';
            marks[activeIdx].scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
          window.ReactNativeWebView.postMessage(JSON.stringify({
            type: 'FIND_STATS',
            total: marks.length,
            index: marks.length > 0 ? activeIdx + 1 : 0
          }));
        } catch (e) {}
      })();
      true;
    `);
  }, []);

  const handleFindInPage = useCallback(
    (textToFind) => {
      setFindQuery(textToFind);
      const trimmed = textToFind.trim();
      if (!trimmed) {
        setFindMatchCount(0);
        setFindCurrentIndex(0);
        runFindScript('', 0);
        return;
      }
      runFindScript(trimmed, 0);
    },
    [runFindScript]
  );

  const handleFindStep = useCallback(
    (delta) => {
      const trimmed = findQuery.trim();
      if (!trimmed || findMatchCount <= 0) return;
      const currentZero = Math.max(0, findCurrentIndex - 1);
      const nextZero = (currentZero + delta + findMatchCount) % findMatchCount;
      runFindScript(trimmed, nextZero);
    },
    [findQuery, findMatchCount, findCurrentIndex, runFindScript]
  );

  const toggleSetting = useCallback((key) => {
    setSettings((prev) => ({ ...prev, [key]: !prev[key] }));
  }, []);

  const resetSettings = useCallback(() => {
    Alert.alert(
      'Reinitialiser les reglages',
      'Revenir aux reglages par defaut de Nova ?',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Reinitialiser',
          style: 'destructive',
          onPress: () => {
            setSettings(DEFAULT_SETTINGS);
            setWorkspaceEngines({ perso: 'google', travail: 'perplexity', dev: 'duckduckgo' });
          },
        },
      ]
    );
  }, []);

  const handleClearData = useCallback(() => {
    Alert.alert(
      'Effacer les donnees',
      'Vider le cache de navigation, l’historique et les pages hors-ligne Nova ?',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Effacer',
          style: 'destructive',
          onPress: () => {
            try {
              webViewRef.current?.clearCache?.(true);
            } catch (e) {}
            setHistory([]);
            setOfflinePages([]);
            AsyncStorage.multiRemove(['nova_history', 'nova_offline_pages']).catch(() => {});
            Alert.alert('Nova', 'Cache, historique et pages hors-ligne effaces.');
          },
        },
      ]
    );
  }, []);

  const activeEngine = useMemo(() => {
    if (isHome || !currentUrl) return null;
    const host = extractDomain(currentUrl);
    return (
      Object.values(allSearchEngines).find(
        (eng) => eng.domain && (host === eng.domain || host.endsWith(`.${eng.domain}`))
      ) || null
    );
  }, [isHome, currentUrl, allSearchEngines]);

  const filteredLibraryItems = useMemo(() => {
    const sourceList =
      libraryTab === 'bookmarks'
        ? bookmarks
        : libraryTab === 'offline'
        ? offlinePages
        : libraryTab === 'downloads'
        ? downloads
        : history;
    const q = librarySearch.trim().toLowerCase();
    if (!q) return sourceList;
    return sourceList.filter(
      (item) =>
        (item.title || item.filename || '').toLowerCase().includes(q) ||
        (item.url || '').toLowerCase().includes(q)
    );
  }, [libraryTab, bookmarks, history, offlinePages, downloads, librarySearch]);

  // Script injecte complet : Zoom + Popups + Bouclier (fetch + XHR + MutationObserver scripts) + Data Saver + Cameleon + Peek + Cache Offline (hors incognito) + UserScript
  const injectedNovaScript = useMemo(() => {
    const percent = WEB_FONT_PERCENT[settings.textSize] || '100%';
    const blockTrackersFlag = settings.trackingProtection ? 'true' : 'false';
    const blockPopupsFlag = settings.blockPopups ? 'true' : 'false';
    const dataSaverFlag = settings.dataSaverExtreme ? 'true' : 'false';
    const chameleonFlag = settings.chameleonTheme && !isPrivateActive ? 'true' : 'false';
    const peekFlag = settings.peekLinks ? 'true' : 'false';
    const offlineFlag = settings.autoOfflineCache && !isPrivateActive && !settings.incognito ? 'true' : 'false';
    const trackerListJson = JSON.stringify(TRACKER_DOMAINS);
    const customScriptFlag = userScriptEnabled && userScriptCode.trim() ? 'true' : 'false';
    const customScriptSerialized = JSON.stringify(userScriptCode || '');

    return `
      (function() {
        try {
          document.documentElement.style.fontSize = '${percent}';
        } catch (e) {}

        if (${blockPopupsFlag}) {
          try { window.open = function() { return null; }; } catch (e) {}
        }

        if (${dataSaverFlag}) {
          try {
            if (!document.getElementById('nova-data-saver')) {
              const style = document.createElement('style');
              style.id = 'nova-data-saver';
              style.textContent = \`
                img, picture, video, source, svg image, [style*="background-image"] {
                  display: none !important;
                  background-image: none !important;
                }
                * { font-family: system-ui, -apple-system, sans-serif !important; }
              \`;
              (document.head || document.documentElement).appendChild(style);
            }
            document.querySelectorAll('video, audio').forEach(m => {
              try { m.pause(); m.removeAttribute('src'); m.load(); } catch (e) {}
            });
          } catch (e) {}
        }

        if (${chameleonFlag}) {
          setTimeout(() => {
            try {
              const metaTheme = document.querySelector('meta[name="theme-color"]');
              let color = metaTheme ? metaTheme.getAttribute('content') : null;
              if (!color) {
                const headerEl = document.querySelector('header, nav, [role="banner"]');
                if (headerEl) {
                  const bg = getComputedStyle(headerEl).backgroundColor;
                  if (bg && bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent') {
                    color = bg;
                  }
                }
              }
              if (color) {
                window.ReactNativeWebView?.postMessage(JSON.stringify({
                  type: 'THEME_COLOR',
                  color: color
                }));
              }
            } catch (e) {}
          }, 500);
        }

        if (${peekFlag} && !window.__novaPeekBound) {
          window.__novaPeekBound = true;
          document.addEventListener('click', function(e) {
            if (window.__novaEraser) return;
            const anchor = e.target && e.target.closest ? e.target.closest('a[href]') : null;
            if (!anchor) return;
            const href = anchor.href;
            if (!href || href.startsWith('javascript:') || href.startsWith('#')) return;
            if (href === window.location.href) return;
            e.preventDefault();
            e.stopPropagation();
            window.ReactNativeWebView?.postMessage(JSON.stringify({
              type: 'PEEK_LINK',
              url: href,
              title: (anchor.innerText || anchor.title || href).trim().slice(0, 80)
            }));
          }, true);
        }

        if (${offlineFlag}) {
          setTimeout(() => {
            try {
              const title = document.title || window.location.hostname;
              const articleEl = document.querySelector('article') || document.querySelector('main') || document.body;
              const paragraphs = Array.from(articleEl ? articleEl.querySelectorAll('p, h1, h2, h3, li') : [])
                .map(el => el.innerText ? el.innerText.trim() : '')
                .filter(txt => txt.length > 20)
                .slice(0, 70);
              if (paragraphs.length > 0) {
                window.ReactNativeWebView?.postMessage(JSON.stringify({
                  type: 'OFFLINE_SNAPSHOT',
                  url: window.location.href,
                  title: title,
                  paragraphs: paragraphs
                }));
              }
            } catch (e) {}
          }, 1800);
        }

        if (${blockTrackersFlag}) {
          const blockedHosts = ${trackerListJson};
          const isBlocked = (u) => {
            if (!u || typeof u !== 'string') return false;
            try {
              const h = new URL(u, window.location.href).hostname.replace(/^www\\./, '');
              return blockedHosts.some(d => h === d || h.endsWith('.' + d));
            } catch (err) {
              return false;
            }
          };

          if (!window.__novaShieldPatched) {
            window.__novaShieldPatched = true;
            const origFetch = window.fetch;
            if (origFetch) {
              window.fetch = function(input, init) {
                const reqUrl = typeof input === 'string' ? input : input?.url;
                if (isBlocked(reqUrl)) {
                  window.ReactNativeWebView?.postMessage(JSON.stringify({ type: 'TRACKER_BLOCKED' }));
                  return Promise.reject(new Error('Blocked by Nova Shield'));
                }
                return origFetch.apply(this, arguments);
              };
            }

            const origOpen = XMLHttpRequest.prototype.open;
            XMLHttpRequest.prototype.open = function(method, url) {
              this.__novaBlocked = isBlocked(url);
              if (this.__novaBlocked) {
                window.ReactNativeWebView?.postMessage(JSON.stringify({ type: 'TRACKER_BLOCKED' }));
              }
              return origOpen.apply(this, arguments);
            };
            const origSend = XMLHttpRequest.prototype.send;
            XMLHttpRequest.prototype.send = function() {
              if (this.__novaBlocked) return;
              return origSend.apply(this, arguments);
            };

            try {
              const obs = new MutationObserver((mutations) => {
                mutations.forEach((m) => {
                  m.addedNodes.forEach((node) => {
                    if (node && node.tagName === 'SCRIPT' && node.src && isBlocked(node.src)) {
                      node.remove();
                      window.ReactNativeWebView?.postMessage(JSON.stringify({ type: 'TRACKER_BLOCKED' }));
                    }
                  });
                });
              });
              obs.observe(document.documentElement || document.body, { childList: true, subtree: true });
            } catch (e) {}
          }
        }

        if (${customScriptFlag}) {
          try {
            const fn = new Function(${customScriptSerialized});
            fn();
          } catch (e) {}
        }
      })();
      true;
    `;
  }, [
    settings.textSize,
    settings.trackingProtection,
    settings.blockPopups,
    settings.dataSaverExtreme,
    settings.chameleonTheme,
    settings.peekLinks,
    settings.autoOfflineCache,
    settings.incognito,
    isPrivateActive,
    userScriptEnabled,
    userScriptCode,
  ]);

  const isHttpsPage = !isHome && /^https:\/\//i.test(currentUrl);

  // ---------------- Barre de navigation / recherche (epuree) ----------------

  const renderNavigationBar = () => (
    <View
      style={[
        styles.bottomContainer,
        {
          backgroundColor: chameleonBarColor || theme.bg,
          borderColor: theme.border,
          borderTopWidth: settings.bottomBar ? 1 : 0,
          borderBottomWidth: !settings.bottomBar ? 1 : 0,
        },
      ]}
    >
      {!isHome && (
        <View style={styles.topUtilityStrip}>
          <TouchableOpacity
            style={[
              styles.shieldPill,
              {
                backgroundColor: navSurfaceColor,
                borderColor: settings.trackingProtection ? theme.success : theme.border,
              },
            ]}
            onPress={() => toggleSetting('trackingProtection')}
          >
            <Ionicons
              name={isHttpsPage ? 'lock-closed' : 'warning-outline'}
              size={12}
              color={isHttpsPage ? theme.success : '#F59E0B'}
            />
            <Ionicons
              name={settings.trackingProtection ? 'shield-checkmark' : 'shield-outline'}
              size={14}
              color={settings.trackingProtection ? theme.success : navMutedColor}
            />
            <Text style={[styles.shieldText, { color: navContentColor }]}>
              {activeTab?.blockedCount || 0}
            </Text>
          </TouchableOpacity>

          <View style={styles.pageActionsRow}>
            <TouchableOpacity
              style={[styles.miniActionBtn, { backgroundColor: theme.card, borderColor: theme.border }]}
              onPress={goHome}
              accessibilityLabel="Accueil"
            >
              <Ionicons name="home-outline" size={16} color={navMutedColor} />
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.miniActionBtn,
                {
                  backgroundColor: readerMode ? theme.accentDeep : theme.card,
                  borderColor: theme.border,
                },
              ]}
              onPress={handleToggleReaderMode}
              accessibilityLabel="Mode lecture"
            >
              <Ionicons name="book-outline" size={16} color={readerMode ? '#FFFFFF' : navMutedColor} />
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.miniActionBtn,
                {
                  backgroundColor: findBarVisible ? theme.accentDeep : theme.card,
                  borderColor: theme.border,
                },
              ]}
              onPress={() => {
                if (findBarVisible) {
                  handleFindInPage('');
                  setFindBarVisible(false);
                } else {
                  setFindBarVisible(true);
                }
              }}
              accessibilityLabel="Chercher dans la page"
            >
              <Ionicons name="search-outline" size={16} color={findBarVisible ? '#FFFFFF' : navMutedColor} />
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.miniActionBtn, { backgroundColor: theme.card, borderColor: theme.border }]}
              onPress={toggleBookmark}
              accessibilityLabel="Favoris"
            >
              <Ionicons
                name={isBookmarked ? 'bookmark' : 'bookmark-outline'}
                size={16}
                color={isBookmarked ? theme.accent : navMutedColor}
              />
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.miniActionBtn, { backgroundColor: theme.card, borderColor: theme.border }]}
              onPress={() => setPageMenuVisible(true)}
              accessibilityLabel="Menu Page"
            >
              <Ionicons name="ellipsis-horizontal" size={17} color={navContentColor} />
            </TouchableOpacity>
          </View>
        </View>
      )}

      {findBarVisible && !isHome && (
        <View
          style={[
            styles.findBar,
            { backgroundColor: navSurfaceColor, borderColor: theme.border },
          ]}
        >
          <Ionicons name="search" size={16} color={navMutedColor} />
          <TextInput
            style={[styles.findInput, { color: navContentColor }]}
            placeholder="Rechercher dans la page..."
            placeholderTextColor={theme.placeholder}
            value={findQuery}
            onChangeText={handleFindInPage}
            onSubmitEditing={() => handleFindStep(1)}
            autoFocus
          />
          <Text style={{ color: navMutedColor, fontSize: 12, fontWeight: '700', marginRight: 4 }}>
            {findCurrentIndex}/{findMatchCount}
          </Text>
          <TouchableOpacity onPress={() => handleFindStep(-1)} style={{ padding: 4 }}>
            <Ionicons name="chevron-up" size={18} color={navContentColor} />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => handleFindStep(1)} style={{ padding: 4 }}>
            <Ionicons name="chevron-down" size={18} color={navContentColor} />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => {
              handleFindInPage('');
              setFindBarVisible(false);
            }}
          >
            <Ionicons name="close-circle" size={18} color={navMutedColor} />
          </TouchableOpacity>
        </View>
      )}

      {activeEngine && !readerMode && (
        <TouchableOpacity
          style={[
            styles.novaBadge,
            {
              backgroundColor: navSurfaceColor,
              borderColor: activeEngine.color,
            },
          ]}
          onPress={() => setEngineModalVisible(true)}
        >
          <Image
            source={{ uri: favicon(activeEngine.domain) }}
            style={styles.badgeIcon}
          />
          <Text
            style={[
              styles.novaBadgeText,
              { color: navContentColor, fontSize: 12 * scale },
            ]}
          >
            {activeEngine.name} × Nova
          </Text>
        </TouchableOpacity>
      )}

      <View
        style={[
          styles.searchBar,
          {
            backgroundColor: navSurfaceColor,
            borderColor:
              settings.incognito || isPrivateActive
                ? '#A855F7'
                : activeWorkspace.color,
            borderWidth: 1.5,
          },
        ]}
      >
        {!isHome && activeTab?.canGoBack && (
          <TouchableOpacity
            onPress={() => webViewRef.current?.goBack()}
            style={styles.navIconBtn}
            accessibilityLabel="Page precedente"
          >
            <Ionicons name="arrow-back" size={20} color={navMutedColor} />
          </TouchableOpacity>
        )}

        <TouchableOpacity
          onPress={() => setEngineModalVisible(true)}
          style={[styles.engineSelector, { backgroundColor: theme.cardStrong }]}
          accessibilityLabel="Changer de moteur"
        >
          <Image
            source={{ uri: favicon(selectedEngine.domain) }}
            style={styles.smallEngineIcon}
          />
          <Ionicons name="chevron-down" size={12} color={navMutedColor} />
        </TouchableOpacity>

        <TextInput
          style={[styles.input, { color: navContentColor, fontSize: 15 * scale }]}
          placeholder={`Rechercher (${activeWorkspace.name}) ou URL`}
          placeholderTextColor={theme.placeholder}
          value={inputText}
          onChangeText={setInputText}
          onSubmitEditing={() => handleNavigate()}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          returnKeyType="search"
        />

        {inputText.length > 0 ? (
          <TouchableOpacity
            onPress={() => setInputText('')}
            style={styles.navIconBtn}
            accessibilityLabel="Effacer"
          >
            <Ionicons name="close-circle" size={17} color={navMutedColor} />
          </TouchableOpacity>
        ) : (
          <>
            <TouchableOpacity
              onPress={handleVoiceSearch}
              style={styles.navIconBtn}
              accessibilityLabel="Recherche vocale"
            >
              <Ionicons
                name={isListeningVoice ? 'mic' : 'mic-outline'}
                size={19}
                color={isListeningVoice ? '#EF4444' : navMutedColor}
              />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => {
                setQrScanned(false);
                setQrModalVisible(true);
              }}
              style={styles.navIconBtn}
              accessibilityLabel="Scanner QR Code"
            >
              <Ionicons name="qr-code-outline" size={18} color={navMutedColor} />
            </TouchableOpacity>
          </>
        )}

        {!isHome && (
          <TouchableOpacity
            onPress={() =>
              loading ? webViewRef.current?.stopLoading() : webViewRef.current?.reload()
            }
            style={styles.navIconBtn}
            accessibilityLabel={loading ? 'Arreter' : 'Actualiser'}
          >
            <Ionicons
              name={loading ? 'close' : 'refresh'}
              size={19}
              color={navMutedColor}
            />
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={[styles.tabsCounterBtn, { backgroundColor: theme.cardStrong }]}
          onPress={() => setTabsModalVisible(true)}
          accessibilityLabel="Onglets"
        >
          <Text style={[styles.tabsCounterText, { color: navContentColor }]}>
            {workspaceTabs.length}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => setMenuVisible(true)}
          style={styles.planetButton}
          accessibilityLabel="Menu Nova"
        >
          <NovaPlanetLogo size={32} ringCutColor={navSurfaceColor} />
        </TouchableOpacity>
      </View>
    </View>
  );

  // ---------------- Ecran d'accueil ----------------

  const renderHome = () => (
    <ScrollView
      style={[styles.homeContainer, { backgroundColor: theme.bg }]}
      contentContainerStyle={{ paddingBottom: 32 }}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      <View style={[styles.header, styles.headerV5]}>
        <View style={[styles.brandRow, { flex: 1, minWidth: 0 }]}>
          <NovaPlanetLogo size={40} ringCutColor={theme.bg} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text style={[styles.brandTitle, { color: theme.text, fontSize: 25 * scale }]}>
                Nova
              </Text>
              <View style={[styles.engineStatusPill, { backgroundColor: theme.cardStrong, borderColor: selectedEngine.color }]}>
                <View style={[styles.engineStatusDot, { backgroundColor: selectedEngine.color }]} />
                <Text numberOfLines={1} style={{ color: theme.textSecondary, fontSize: 10, fontWeight: '700' }}>
                  {LFlamingoWebViewComponent ? 'L-Flamingo' : 'WebView'}
                </Text>
              </View>
            </View>
            <Text numberOfLines={1} style={[styles.subtitleTag, { color: theme.textMuted }]}>
              {settings.incognito
                ? 'Navigation privee active'
                : settings.dataSaverExtreme
                ? 'Economie de Data extreme'
                : `${totalBlockedTrackers} trackers bloques`}
            </Text>
          </View>
        </View>

        <View style={styles.headerRightGroup}>
          <TouchableOpacity
            style={[styles.headerIconBtn, { backgroundColor: theme.cardStrong, position: 'relative' }]}
            onPress={() => {
              setLibrarySearch('');
              setLibraryTab('downloads');
              setLibraryModalVisible(true);
            }}
            accessibilityLabel="Telechargements"
          >
            <Ionicons name="download-outline" size={19} color={theme.accent} />
            {downloads.length > 0 && (
              <View style={[styles.headerBadge, { backgroundColor: theme.accentDeep }]}>
                <Text style={styles.headerBadgeText}>
                  {downloads.length > 9 ? '9+' : downloads.length}
                </Text>
              </View>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.headerIconBtn, { backgroundColor: theme.cardStrong }]}
            onPress={() =>
              requestBiometricAccess('Ouvrir le Bloc-notes Nova', () =>
                setNotesModalVisible(true)
              )
            }
            accessibilityLabel="Bloc-notes Nova"
          >
            <Ionicons name="document-text-outline" size={19} color={theme.accent} />
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.headerIconBtn, { backgroundColor: theme.cardStrong }]}
            onPress={() =>
              requestBiometricAccess('Ouvrir la bibliotheque Nova', () => {
                setLibrarySearch('');
                setLibraryTab('bookmarks');
                setLibraryModalVisible(true);
              })
            }
            accessibilityLabel="Bibliotheque Nova"
          >
            <Ionicons name="bookmarks-outline" size={19} color={theme.accent} />
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.headerIconBtn,
              { backgroundColor: settings.incognito ? '#6B21A8' : theme.cardStrong },
            ]}
            onPress={toggleIncognito}
            accessibilityLabel="Mode prive"
          >
            <Ionicons
              name="eye-off"
              size={19}
              color={settings.incognito ? '#F3E8FF' : theme.textMuted}
            />
          </TouchableOpacity>
        </View>
      </View>

      {/* Carte d'entete du moteur de recherche (prete pour moteur personnalise) */}
      <View
        style={[
          styles.heroSearchCard,
          { backgroundColor: theme.surface, borderColor: selectedEngine.color },
        ]}
      >
        <View style={styles.heroSearchHeader}>
          <TouchableOpacity
            style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}
            onPress={() => setEngineModalVisible(true)}
          >
            <Image source={{ uri: favicon(selectedEngine.domain) }} style={styles.engineCardIcon} />
            <View style={{ flex: 1 }}>
              <Text numberOfLines={1} style={{ color: theme.text, fontWeight: '800', fontSize: 15 * scale }}>
                {selectedEngine.name}
              </Text>
              <Text numberOfLines={1} style={{ color: theme.textMuted, fontSize: 11 }}>
                {selectedEngine.isCustom ? 'Moteur personnalise' : selectedEngine.domain} • {activeWorkspace.name}
              </Text>
            </View>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.smallPillBtn, { backgroundColor: theme.cardStrong }]}
            onPress={() => setCustomEngineModalVisible(true)}
          >
            <Ionicons name="add-circle-outline" size={15} color={theme.accent} />
            <Text style={[styles.smallPillText, { color: theme.accent }]}>Moteur</Text>
          </TouchableOpacity>
        </View>

        <View
          style={[
            styles.heroSearchInputRow,
            { backgroundColor: theme.bg, borderColor: theme.border },
          ]}
        >
          <Ionicons name="search" size={17} color={selectedEngine.color} />
          <TextInput
            style={[styles.input, { color: theme.text, fontSize: 15 * scale }]}
            placeholder={`Rechercher avec ${selectedEngine.name} ou URL...`}
            placeholderTextColor={theme.placeholder}
            value={inputText}
            onChangeText={setInputText}
            onSubmitEditing={() => handleNavigate()}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="search"
          />
          {inputText.length > 0 ? (
            <TouchableOpacity onPress={() => handleNavigate()} style={[styles.heroGoBtn, { backgroundColor: selectedEngine.color }]}>
              <Ionicons name="arrow-forward" size={16} color="#070B14" />
            </TouchableOpacity>
          ) : (
            <TouchableOpacity onPress={handleVoiceSearch} style={{ padding: 4 }}>
              <Ionicons name={isListeningVoice ? 'mic' : 'mic-outline'} size={18} color={isListeningVoice ? '#EF4444' : theme.textMuted} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Selecteur d'Espaces de travail */}
      <View style={styles.workspaceBar}>
        {WORKSPACES.map((ws) => {
          const isCurrent = ws.id === activeWorkspaceId;
          return (
            <TouchableOpacity
              key={ws.id}
              style={[
                styles.workspacePill,
                {
                  backgroundColor: isCurrent ? ws.color : theme.card,
                  borderColor: isCurrent ? ws.color : theme.border,
                },
              ]}
              onPress={() => handleSwitchWorkspace(ws.id)}
            >
              <Ionicons
                name={ws.icon}
                size={15}
                color={isCurrent ? '#070B14' : theme.textSecondary}
              />
              <Text
                style={{
                  color: isCurrent ? '#070B14' : theme.textSecondary,
                  fontWeight: '700',
                  fontSize: 13,
                }}
              >
                {ws.name}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel="Ouvrir Noel 3D"
        onPress={() => setNoelVisible(true)}
        style={{ backgroundColor: '#123d35', borderRadius: 18, padding: 18, marginBottom: 14, flexDirection: 'row', alignItems: 'center', gap: 12 }}
      >
        <Ionicons name="snow-outline" size={34} color="#d1fae5" />
        <View style={{ flex: 1 }}>
          <Text style={{ color: '#ffffff', fontSize: 18, fontWeight: '700' }}>Noel 3D</Text>
          <Text style={{ color: '#d1fae5', fontSize: 13 }}>Sapin, neige et cadeaux animes</Text>
        </View>
        <Ionicons name="chevron-forward" size={22} color="#d1fae5" />
      </TouchableOpacity>

      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel="Ouvrir Nova 3D"
        onPress={() => setNova3DVisible(true)}
        style={{ backgroundColor: '#21164a', borderRadius: 18, padding: 18, marginBottom: 22, flexDirection: 'row', alignItems: 'center', gap: 12 }}
      >
        <Ionicons name="planet-outline" size={34} color="#c4b5fd" />
        <View style={{ flex: 1 }}>
          <Text style={{ color: '#ffffff', fontSize: 18, fontWeight: '700' }}>Nova 3D</Text>
          <Text style={{ color: '#ddd6fe', fontSize: 13 }}>Explorer le globe interactif</Text>
        </View>
        <Ionicons name="chevron-forward" size={22} color="#c4b5fd" />
      </TouchableOpacity>

      <View style={styles.sectionHeaderRow}>
        <Text style={[styles.sectionTitle, { color: theme.textSecondary, fontSize: 16 * scale, marginBottom: 0 }]}>
          Raccourcis ({activeWorkspace.name})
        </Text>
        <Text style={{ color: theme.textMuted, fontSize: 11 }}>Appui long pour retirer</Text>
      </View>

      <View style={styles.shortcutsGrid}>
        {shortcuts.map((site) => (
          <TouchableOpacity
            key={site.id || site.name}
            style={styles.shortcutItem}
            onPress={() => handleNavigate(site.url || `https://${site.domain}`)}
            onLongPress={() => handleRemoveShortcut(site.id)}
          >
            <View style={[styles.shortcutBubble, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <Image source={{ uri: favicon(site.domain) }} style={styles.shortcutLogo} />
            </View>
            <Text numberOfLines={1} style={[styles.shortcutLabel, { color: theme.textMuted, fontSize: 12 * scale }]}>
              {site.name}
            </Text>
          </TouchableOpacity>
        ))}

        <TouchableOpacity
          style={styles.shortcutItem}
          onPress={() => setShortcutModalVisible(true)}
          accessibilityLabel="Ajouter un raccourci"
        >
          <View style={[styles.shortcutBubble, { backgroundColor: theme.cardStrong, borderColor: theme.border, borderStyle: 'dashed' }]}>
            <Ionicons name="add" size={28} color={theme.accent} />
          </View>
          <Text numberOfLines={1} style={[styles.shortcutLabel, { color: theme.accent, fontSize: 12 * scale }]}>
            Ajouter
          </Text>
        </TouchableOpacity>
      </View>

      <Text style={[styles.sectionTitle, { color: theme.textSecondary, fontSize: 16 * scale }]}>
        Moteur de recherche ({activeWorkspace.name})
      </Text>

      <TouchableOpacity
        style={[styles.engineCard, { backgroundColor: theme.card, borderColor: theme.border }]}
        onPress={() => setEngineModalVisible(true)}
      >
        <Image source={{ uri: favicon(selectedEngine.domain) }} style={styles.engineCardIcon} />
        <View style={{ flex: 1 }}>
          <Text style={[styles.engineCardName, { color: theme.text, fontSize: 16 * scale }]}>
            {selectedEngine.name}
          </Text>
          <Text style={[styles.engineCardSub, { color: theme.textMuted, fontSize: 12 * scale }]}>
            {selectedEngine.domain} • Appuyer pour changer
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={20} color={theme.accent} />
      </TouchableOpacity>

      {downloads.length > 0 && (
        <View style={{ marginTop: 22 }}>
          <View style={styles.sectionHeaderRow}>
            <Text style={[styles.sectionTitle, { color: theme.textSecondary, fontSize: 16 * scale, marginBottom: 0 }]}>
              Telechargements ({downloads.length})
            </Text>
            <TouchableOpacity
              onPress={() => {
                setLibrarySearch('');
                setLibraryTab('downloads');
                setLibraryModalVisible(true);
              }}
            >
              <Text style={{ color: theme.accent, fontSize: 13, fontWeight: '600' }}>Ouvrir</Text>
            </TouchableOpacity>
          </View>
          <TouchableOpacity
            style={[styles.compactListCard, { backgroundColor: theme.card, borderColor: theme.border }]}
            onPress={() => openDownloadedFile(downloads[0])}
          >
            <Ionicons name="download-outline" size={20} color={theme.accent} />
            <View style={{ flex: 1 }}>
              <Text numberOfLines={1} style={[styles.compactTitle, { color: theme.text, fontSize: 14 * scale }]}>
                {downloads[0].filename}
              </Text>
              <Text style={[styles.compactUrl, { color: theme.textMuted }]}>
                {downloads[0].status === 'done'
                  ? 'Pret • Appuyer pour ouvrir'
                  : `${Math.round((downloads[0].progress || 0) * 100)}%`}
              </Text>
            </View>
          </TouchableOpacity>
        </View>
      )}
    </ScrollView>
  );

  // ---------------- Mode Lecture & Lecture Hors-ligne ----------------

  const renderReaderView = (offlineSnapshot = null) => {
    const title = offlineSnapshot?.title || readerArticle?.title || activeTab?.title || 'Article';
    const sourceUrl = offlineSnapshot?.url || currentUrl;
    const paragraphs = offlineSnapshot?.paragraphs || readerArticle?.paragraphs || [];

    return (
      <ScrollView
        style={[styles.readerContainer, { backgroundColor: theme.bg }]}
        contentContainerStyle={{ padding: 22, paddingBottom: 40 }}
      >
        <View style={styles.readerHeader}>
          <View style={[styles.readerBadge, { backgroundColor: theme.cardStrong }]}>
            <Ionicons
              name={offlineSnapshot ? 'cloud-offline' : 'book'}
              size={14}
              color={offlineSnapshot ? theme.success : theme.accent}
            />
            <Text
              style={[
                styles.readerBadgeText,
                { color: offlineSnapshot ? theme.success : theme.accent },
              ]}
            >
              {offlineSnapshot ? 'CACHE HORS-LIGNE NOVA' : 'MODE LECTURE NOVA'}
            </Text>
          </View>

          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TouchableOpacity
              style={[styles.readerExitBtn, { backgroundColor: isSpeaking ? '#EF4444' : theme.cardStrong }]}
              onPress={toggleSpeakArticle}
            >
              <Text style={styles.readerExitText}>{isSpeaking ? 'Stop Audio' : 'Ecouter'}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.readerExitBtn, { backgroundColor: theme.accentDeep }]}
              onPress={() => {
                if (offlineSnapshot) setViewingOfflinePage(null);
                else setReaderMode(false);
              }}
            >
              <Text style={styles.readerExitText}>Fermer</Text>
            </TouchableOpacity>
          </View>
        </View>

        <Text style={[styles.readerTitle, { color: theme.text, fontSize: 22 * scale, lineHeight: 30 * scale }]}>
          {title}
        </Text>
        <Text style={[styles.readerSource, { color: theme.textMuted }]}>{extractDomain(sourceUrl)}</Text>

        {paragraphs.length === 0 ? (
          <Text style={[styles.readerParagraph, { color: theme.textSecondary }]}>
            Aucun bloc de texte long detecte sur cette page.
          </Text>
        ) : (
          paragraphs.map((p, idx) => (
            <Text
              key={idx}
              style={[styles.readerParagraph, { color: theme.textSecondary, fontSize: 16 * scale, lineHeight: 26 * scale }]}
            >
              {p}
            </Text>
          ))
        )}
      </ScrollView>
    );
  };

  // ---------------- WebView (avec support Ecran Scinde & Telechargements) ----------------

  const renderWebView = () => {
    if (viewingOfflinePage) return renderReaderView(viewingOfflinePage);
    if (readerMode) return renderReaderView();

    const effectiveIncognito = Boolean(settings.incognito || activeTab?.incognito);

    return (
      <View style={[styles.webviewContainer, { backgroundColor: theme.bg }]}>
        {loading && (
          <View style={[styles.progressTrack, { backgroundColor: theme.cardStrong }]}>
            <View
              style={[
                styles.progressFill,
                { width: `${Math.max(12, Math.round(loadProgress * 100))}%`, backgroundColor: theme.accent },
              ]}
            />
          </View>
        )}

        {eraserActive && (
          <View style={styles.eraserBanner}>
            <Ionicons name="bandage-outline" size={15} color="#FFFFFF" />
            <Text style={styles.eraserBannerText}>Mode Gommeur actif : touche un bloc pour le masquer</Text>
            <TouchableOpacity onPress={toggleElementEraser}>
              <Text style={styles.eraserBannerDone}>Terminer</Text>
            </TouchableOpacity>
          </View>
        )}

        <View style={{ flex: 1 }}>
          <WebView
            key={`${activeTabId}-${effectiveIncognito}`}
            ref={webViewRef}
            source={{ uri: currentUrl }}
            style={[styles.webview, { backgroundColor: theme.bg }]}
            javaScriptEnabled={settings.javaScript}
            domStorageEnabled={true}
            geolocationEnabled={settings.geolocationEnabled && !effectiveIncognito}
            incognito={effectiveIncognito}
            setSupportMultipleWindows={!settings.blockPopups}
            injectedJavaScript={settings.javaScript ? injectedNovaScript : undefined}
            userAgent={
              settings.desktopMode
                ? 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36'
                : undefined
            }
            onFileDownload={({ nativeEvent }) => {
              const dlUrl = nativeEvent?.downloadUrl;
              if (dlUrl) startFileDownload(dlUrl);
            }}
            onPermissionRequest={(event) => {
              const req = event?.nativeEvent;
              const resources = req?.resources || [];
              const wantsGeo = resources.some((r) => String(r).toLowerCase().includes('geo'));
              const wantsMedia = resources.some(
                (r) => String(r).toLowerCase().includes('audio') || String(r).toLowerCase().includes('video') || String(r).toLowerCase().includes('camera')
              );
              const allow =
                (wantsGeo && settings.geolocationEnabled && !effectiveIncognito) ||
                (wantsMedia && settings.mediaPermissionsEnabled);
              if (allow && req?.grant) {
                req.grant(resources);
              } else if (req?.deny) {
                req.deny();
              }
            }}
            onShouldStartLoadWithRequest={(req) => {
              const reqUrl = req?.url || '';
              if (
                reqUrl.startsWith('javascript:') ||
                reqUrl.startsWith('intent:') ||
                reqUrl.startsWith('market:')
              ) {
                return false;
              }
              if (settings.trackingProtection && isTrackerUrl(reqUrl)) {
                incrementBlocked();
                return false;
              }
              if (/\.(pdf|zip|apk|mp3|mp4|rar|7z|tar\.gz|docx?|xlsx?|pptx?|csv|dmg|exe|iso|webm|m4a|wav)(\?|#|$)/i.test(reqUrl)) {
                startFileDownload(reqUrl);
                return false;
              }
              return true;
            }}
            onMessage={(event) => {
              try {
                const payload = JSON.parse(event.nativeEvent.data);
                if (payload?.type === 'TRACKER_BLOCKED' && settings.trackingProtection) {
                  incrementBlocked();
                } else if (payload?.type === 'READER_CONTENT') {
                  setReaderArticle({ title: payload.title, paragraphs: payload.paragraphs || [] });
                  setReaderMode(true);
                } else if (payload?.type === 'THEME_COLOR' && !effectiveIncognito) {
                  const safeColor = sanitizeCssColor(payload.color);
                  if (safeColor) updateActiveTab({ themeColor: safeColor });
                } else if (payload?.type === 'PEEK_LINK' && payload.url) {
                  setPeekTitle(payload.title || extractDomain(payload.url));
                  setPeekUrl(payload.url);
                } else if (payload?.type === 'OFFLINE_SNAPSHOT' && payload.url && !effectiveIncognito) {
                  setOfflinePages((prev) => {
                    const filtered = prev.filter((p) => p.url !== payload.url);
                    const nextItem = {
                      id: `off-${Date.now()}`,
                      url: payload.url,
                      title: payload.title || extractDomain(payload.url),
                      paragraphs: payload.paragraphs || [],
                      savedAt: new Date().toISOString(),
                    };
                    return [nextItem, ...filtered].slice(0, 10);
                  });
                } else if (payload?.type === 'EXPORT_PDF_DATA') {
                  generateAndSharePdf(payload);
                } else if (payload?.type === 'PAGE_SOURCE') {
                  setPageSourceText(payload.source || '');
                } else if (payload?.type === 'CONSOLE_RESULT') {
                  Alert.alert('Console Nova JS', payload.output || 'undefined');
                } else if (payload?.type === 'PRICE_SCAN') {
                  setPriceAnalysis(payload);
                  setPriceModalVisible(true);
                } else if (payload?.type === 'FIND_STATS') {
                  setFindMatchCount(Number(payload.total) || 0);
                  setFindCurrentIndex(Number(payload.index) || 0);
                }
              } catch (e) {}
            }}
            onLoadStart={() => {
              setLoading(true);
              setLoadProgress(0.2);
            }}
            onLoadProgress={({ nativeEvent }) => {
              if (typeof nativeEvent?.progress === 'number') setLoadProgress(nativeEvent.progress);
            }}
            onLoadEnd={() => {
              setLoading(false);
              setLoadProgress(1);
            }}
            onNavigationStateChange={(navState) => {
              if (navState.url && navState.url !== 'about:blank') {
                const cleanUrl =
                  settings.httpsOnly && /^http:\/\//i.test(navState.url)
                    ? navState.url.replace(/^http:\/\//i, 'https://')
                    : navState.url;
                setInputText(cleanUrl);
                updateActiveTab({
                  url: cleanUrl,
                  title: navState.title || extractDomain(cleanUrl) || cleanUrl,
                  canGoBack: Boolean(navState.canGoBack),
                  canGoForward: Boolean(navState.canGoForward),
                });
                recordHistory(cleanUrl, navState.title);
              }
            }}
            renderError={(_domain, _code, desc) => {
              const cachedMatch = offlinePages.find((p) => p.url === currentUrl);
              return (
                <View style={[styles.errorContainer, { backgroundColor: theme.bg }]}>
                  <Ionicons name="cloud-offline-outline" size={48} color={theme.textMuted} />
                  <Text style={[styles.errorTitle, { color: theme.text }]}>Page inaccessible</Text>
                  <Text style={[styles.errorText, { color: theme.textMuted }]}>
                    {desc || 'Verifie ta connexion Internet ou l’adresse saisie.'}
                  </Text>
                  <View style={styles.errorActions}>
                    <TouchableOpacity
                      style={[styles.retryBtn, { backgroundColor: theme.accentDeep }]}
                      onPress={() => webViewRef.current?.reload()}
                    >
                      <Text style={styles.retryText}>Reessayer</Text>
                    </TouchableOpacity>
                    {cachedMatch && (
                      <TouchableOpacity
                        style={[styles.retryBtn, { backgroundColor: theme.success }]}
                        onPress={() => setViewingOfflinePage(cachedMatch)}
                      >
                        <Text style={styles.retryText}>Version hors-ligne</Text>
                      </TouchableOpacity>
                    )}
                    <TouchableOpacity
                      style={[styles.secondaryErrorBtn, { borderColor: theme.border }]}
                      onPress={goHome}
                    >
                      <Text style={[styles.secondaryErrorText, { color: theme.text }]}>Accueil</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            }}
          />
        </View>

        {activeTab?.splitUrl && (
          <View style={[styles.splitPaneContainer, { borderTopColor: theme.accent }]}>
            <View style={[styles.splitPaneHeader, { backgroundColor: theme.surface }]}>
              <Text numberOfLines={1} style={{ color: theme.textSecondary, fontSize: 12, fontWeight: '700', flex: 1 }}>
                Ecran scinde • {extractDomain(activeTab.splitUrl)}
              </Text>
              <TouchableOpacity onPress={() => handleNavigate(activeTab.splitUrl)} style={{ paddingHorizontal: 8 }}>
                <Text style={{ color: theme.accent, fontSize: 12, fontWeight: '700' }}>Plein ecran</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => updateActiveTab({ splitUrl: null })}>
                <Ionicons name="close-circle" size={20} color={theme.textMuted} />
              </TouchableOpacity>
            </View>
            <WebView
              ref={splitWebViewRef}
              source={{ uri: activeTab.splitUrl }}
              style={{ flex: 1, backgroundColor: theme.bg }}
              javaScriptEnabled={settings.javaScript}
              domStorageEnabled={true}
              geolocationEnabled={settings.geolocationEnabled && !effectiveIncognito}
              incognito={effectiveIncognito}
            />
          </View>
        )}

        {loading && loadProgress < 0.35 && (
          <View style={styles.loadingOverlay}>
            <ActivityIndicator size="large" color={theme.accent} />
          </View>
        )}
      </View>
    );
  };

  // ---------------- Rendu principal ----------------

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.bg }]} edges={['top', 'bottom']}>
      <StatusBar
        barStyle={chameleonBarColor ? (isLightBackground(chameleonBarColor) ? 'dark-content' : 'light-content') : theme.statusBarStyle}
        backgroundColor={chameleonBarColor || theme.bg}
      />

      {!settings.bottomBar && renderNavigationBar()}
      {isHome && !viewingOfflinePage ? renderHome() : renderWebView()}
      {settings.bottomBar && renderNavigationBar()}

      {/* Menu contextuel "Page" (regroupe Prix, PDF, Traduction, Vitesse video, Split, Power User) */}
      <Modal visible={pageMenuVisible} animationType="slide" transparent onRequestClose={() => setPageMenuVisible(false)}>
        <View style={styles.overlay}>
          <View style={[styles.sheet, { backgroundColor: theme.sheet, borderColor: theme.border }]}>
            <View style={styles.sheetHeader}>
              <Text style={[styles.sheetTitle, { color: theme.text, fontSize: 18 }]}>Options de la page</Text>
              <TouchableOpacity onPress={() => setPageMenuVisible(false)} style={[styles.closeBtn, { backgroundColor: theme.cardStrong }]}>
                <Ionicons name="close" size={20} color={theme.textMuted} />
              </TouchableOpacity>
            </View>

            <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <TouchableOpacity style={[styles.row, { borderBottomColor: theme.border }]} onPress={() => { setPageMenuVisible(false); handleTranslatePage(); }}>
                <Text style={[styles.rowText, { color: theme.text }]}>Traduire en francais</Text>
                <Ionicons name="language-outline" size={20} color={theme.accent} />
              </TouchableOpacity>
              <TouchableOpacity style={[styles.row, { borderBottomColor: theme.border }]} onPress={() => { setPageMenuVisible(false); handleAnalyzePrices(); }}>
                <Text style={[styles.rowText, { color: theme.text }]}>Scanner prix & promos</Text>
                <Ionicons name="pricetag-outline" size={20} color={theme.accent} />
              </TouchableOpacity>
              <TouchableOpacity style={[styles.row, { borderBottomColor: theme.border }]} onPress={() => { setPageMenuVisible(false); handleExportPdf(); }}>
                <Text style={[styles.rowText, { color: theme.text }]}>Exporter en PDF</Text>
                <Ionicons name="document-outline" size={20} color={theme.accent} />
              </TouchableOpacity>
              <TouchableOpacity style={[styles.row, { borderBottomColor: theme.border }]} onPress={() => { cycleVideoSpeed(); }}>
                <Text style={[styles.rowText, { color: theme.text }]}>Vitesse video / audio</Text>
                <Text style={{ color: theme.accent, fontWeight: '800' }}>{videoSpeed}x</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.row, { borderBottomColor: theme.border }]}
                onPress={() => {
                  setPageMenuVisible(false);
                  if (activeTab?.splitUrl) updateActiveTab({ splitUrl: null });
                  else setSplitModalVisible(true);
                }}
              >
                <Text style={[styles.rowText, { color: theme.text }]}>
                  {activeTab?.splitUrl ? 'Fermer l’ecran scinde' : 'Ecran scinde (Split View)'}
                </Text>
                <Ionicons name="albums-outline" size={20} color={theme.accent} />
              </TouchableOpacity>
              <TouchableOpacity style={[styles.row, { borderBottomColor: theme.border }]} onPress={() => { setPageMenuVisible(false); handleSharePage(); }}>
                <Text style={[styles.rowText, { color: theme.text }]}>Partager le lien</Text>
                <Ionicons name="share-outline" size={20} color={theme.accent} />
              </TouchableOpacity>
              <TouchableOpacity style={[styles.row, styles.lastRow]} onPress={() => { setPageMenuVisible(false); setPowerMenuVisible(true); }}>
                <Text style={[styles.rowText, { color: theme.text }]}>Outils Power User & DevTools</Text>
                <Ionicons name="construct-outline" size={20} color={theme.accent} />
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modale Scanner QR Code */}
      <Modal visible={qrModalVisible} animationType="slide" onRequestClose={() => setQrModalVisible(false)}>
        <View style={{ flex: 1, backgroundColor: '#070B14', padding: 18 }}>
          <View style={styles.sheetHeader}>
            <Text style={[styles.sheetTitle, { color: '#FFFFFF', fontSize: 18 }]}>Scanner un QR Code</Text>
            <TouchableOpacity onPress={() => setQrModalVisible(false)} style={[styles.closeBtn, { backgroundColor: theme.cardStrong }]}>
              <Ionicons name="close" size={22} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
          {CameraView ? (
            <CameraView
              style={{ flex: 1, borderRadius: 20, overflow: 'hidden' }}
              barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
              onBarcodeScanned={handleQrBarcodeScanned}
            />
          ) : (
            <View style={styles.errorContainer}>
              <Ionicons name="qr-code-outline" size={48} color={theme.accent} />
              <Text style={[styles.errorTitle, { color: '#FFFFFF' }]}>expo-camera requis</Text>
              <Text style={[styles.errorText, { color: theme.textMuted }]}>
                Installe expo-camera dans ton projet Expo pour activer le lecteur QR Code.
              </Text>
            </View>
          )}
        </View>
      </Modal>

      {/* Modale Gestionnaire de Mots de passe & Cookies par domaine */}
      <Modal visible={passwordsModalVisible} animationType="slide" transparent onRequestClose={() => setPasswordsModalVisible(false)}>
        <View style={styles.overlay}>
          <View style={[styles.sheet, { backgroundColor: theme.sheet, borderColor: theme.border }]}>
            <View style={styles.sheetHeader}>
              <Text style={[styles.sheetTitle, { color: theme.text, fontSize: 18 }]}>Mots de passe & Cookies</Text>
              <TouchableOpacity onPress={() => setPasswordsModalVisible(false)} style={[styles.closeBtn, { backgroundColor: theme.cardStrong }]}>
                <Ionicons name="close" size={20} color={theme.textMuted} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={[styles.sectionLabel, { color: theme.placeholder }]}>VIDER LES COOKIES D’UN SITE</Text>
              <View style={{ flexDirection: 'row', gap: 8, marginBottom: 14 }}>
                <TextInput
                  style={[styles.modalInput, { flex: 1, marginBottom: 0, backgroundColor: theme.card, borderColor: theme.border, color: theme.text }]}
                  placeholder={extractDomain(currentUrl) || 'exemple.com'}
                  placeholderTextColor={theme.placeholder}
                  value={cookieDomainInput}
                  onChangeText={setCookieDomainInput}
                  autoCapitalize="none"
                />
                <TouchableOpacity
                  style={[styles.smallPillBtn, { backgroundColor: '#EF4444' }]}
                  onPress={() => clearCookiesForDomain(cookieDomainInput || extractDomain(currentUrl))}
                >
                  <Text style={[styles.smallPillText, { color: '#FFFFFF' }]}>Vider</Text>
                </TouchableOpacity>
              </View>

              <Text style={[styles.sectionLabel, { color: theme.placeholder }]}>AJOUTER UN IDENTIFIANT</Text>
              <TextInput
                style={[styles.modalInput, { backgroundColor: theme.card, borderColor: theme.border, color: theme.text }]}
                placeholder="Domaine (ex: github.com)"
                placeholderTextColor={theme.placeholder}
                value={newCredDomain}
                onChangeText={setNewCredDomain}
                autoCapitalize="none"
              />
              <TextInput
                style={[styles.modalInput, { backgroundColor: theme.card, borderColor: theme.border, color: theme.text }]}
                placeholder="Identifiant / Email"
                placeholderTextColor={theme.placeholder}
                value={newCredUsername}
                onChangeText={setNewCredUsername}
                autoCapitalize="none"
              />
              <TextInput
                style={[styles.modalInput, { backgroundColor: theme.card, borderColor: theme.border, color: theme.text }]}
                placeholder="Mot de passe"
                placeholderTextColor={theme.placeholder}
                value={newCredPassword}
                onChangeText={setNewCredPassword}
                secureTextEntry
              />
              <TouchableOpacity style={[styles.primaryModalBtn, { backgroundColor: theme.accentDeep, marginBottom: 16 }]} onPress={handleAddCredential}>
                <Text style={styles.primaryModalBtnText}>Enregistrer dans le coffre</Text>
              </TouchableOpacity>

              {savedCredentials.map((cred) => (
                <View key={cred.id} style={[styles.compactListCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.compactTitle, { color: theme.text }]}>{cred.domain}</Text>
                    <Text style={[styles.compactUrl, { color: theme.textMuted }]}>{cred.username}</Text>
                  </View>
                  <TouchableOpacity style={[styles.smallPillBtn, { backgroundColor: theme.cardStrong }]} onPress={() => injectCredentialIntoPage(cred)}>
                    <Text style={[styles.smallPillText, { color: theme.accent }]}>Remplir</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => setSavedCredentials((prev) => prev.filter((c) => c.id !== cred.id))}>
                    <Ionicons name="trash-outline" size={18} color="#EF4444" />
                  </TouchableOpacity>
                </View>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Modales 3D */}
      <Modal visible={noelVisible} animationType="slide" onRequestClose={() => setNoelVisible(false)}>
        <View style={{ flex: 1, backgroundColor: '#08172b', paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 0) : 44 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 14 }}>
            <Text style={{ color: '#ffffff', fontSize: 20, fontWeight: '700' }}>Noel 3D</Text>
            <TouchableOpacity accessibilityRole="button" accessibilityLabel="Fermer Noel 3D" onPress={() => setNoelVisible(false)}>
              <Ionicons name="close-circle-outline" size={30} color="#ffffff" />
            </TouchableOpacity>
          </View>
          {noelVisible && (
            <WebView
              source={{ html: NOVA_NOEL_HTML, baseUrl: 'https://localhost/' }}
              originWhitelist={['https://localhost', 'about:blank']}
              javaScriptEnabled
              domStorageEnabled={false}
              sharedCookiesEnabled={false}
              thirdPartyCookiesEnabled={false}
              onShouldStartLoadWithRequest={(r) => r.url === 'about:blank' || r.url === 'https://localhost/' || r.url === 'https://localhost'}
              style={{ flex: 1, backgroundColor: '#08172b' }}
            />
          )}
        </View>
      </Modal>

      <Modal visible={nova3DVisible} animationType="slide" onRequestClose={() => setNova3DVisible(false)}>
        <View style={{ flex: 1, backgroundColor: '#070b14', paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 0) : 44 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 14 }}>
            <Text style={{ color: '#ffffff', fontSize: 20, fontWeight: '700' }}>Nova 3D</Text>
            <TouchableOpacity accessibilityRole="button" accessibilityLabel="Fermer Nova 3D" onPress={() => setNova3DVisible(false)}>
              <Ionicons name="close-circle-outline" size={30} color="#ffffff" />
            </TouchableOpacity>
          </View>
          {nova3DVisible && (
            <WebView
              source={{ html: NOVA_3D_HTML, baseUrl: 'https://localhost/' }}
              originWhitelist={['https://localhost', 'about:blank']}
              javaScriptEnabled
              domStorageEnabled={false}
              sharedCookiesEnabled={false}
              thirdPartyCookiesEnabled={false}
              onShouldStartLoadWithRequest={(request) => request.url === 'about:blank' || request.url === 'https://localhost/' || request.url === 'https://localhost'}
              style={{ flex: 1, backgroundColor: '#070b14' }}
            />
          )}
        </View>
      </Modal>

      {/* Modale Apercu instantane (Peek) */}
      <Modal visible={Boolean(peekUrl)} animationType="slide" transparent onRequestClose={() => setPeekUrl(null)}>
        <View style={styles.overlay}>
          <View style={[styles.peekSheet, { backgroundColor: theme.sheet, borderColor: theme.border }]}>
            <View style={styles.sheetHeader}>
              <View style={{ flex: 1, paddingRight: 10 }}>
                <Text numberOfLines={1} style={[styles.sheetTitle, { color: theme.text }]}>{peekTitle || 'Apercu Nova'}</Text>
                <Text numberOfLines={1} style={[styles.compactUrl, { color: theme.textMuted }]}>{peekUrl}</Text>
              </View>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <TouchableOpacity
                  style={[styles.smallPillBtn, { backgroundColor: theme.accentDeep }]}
                  onPress={() => { const target = peekUrl; setPeekUrl(null); handleNavigate(target); }}
                >
                  <Text style={[styles.smallPillText, { color: '#FFFFFF' }]}>Ouvrir</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setPeekUrl(null)} style={[styles.closeBtn, { backgroundColor: theme.cardStrong }]}>
                  <Ionicons name="close" size={20} color={theme.textMuted} />
                </TouchableOpacity>
              </View>
            </View>
            {peekUrl && <WebView source={{ uri: peekUrl }} style={{ flex: 1, borderRadius: 14 }} javaScriptEnabled={settings.javaScript} />}
          </View>
        </View>
      </Modal>

      {/* Modale Configuration Ecran Scinde */}
      <Modal visible={splitModalVisible} animationType="fade" transparent onRequestClose={() => setSplitModalVisible(false)}>
        <View style={styles.overlay}>
          <View style={[styles.engineSheet, { backgroundColor: theme.sheet, borderColor: theme.border }]}>
            <View style={styles.sheetHeader}>
              <Text style={[styles.sheetTitle, { color: theme.text, fontSize: 17 }]}>Ecran scinde (Split View)</Text>
              <TouchableOpacity onPress={() => setSplitModalVisible(false)} style={[styles.closeBtn, { backgroundColor: theme.cardStrong }]}>
                <Ionicons name="close" size={20} color={theme.textMuted} />
              </TouchableOpacity>
            </View>
            <TextInput
              style={[styles.modalInput, { backgroundColor: theme.card, borderColor: theme.border, color: theme.text }]}
              placeholder="URL ou recherche pour la moitie basse..."
              placeholderTextColor={theme.placeholder}
              value={splitInputUrl}
              onChangeText={setSplitInputUrl}
              autoCapitalize="none"
              autoCorrect={false}
              onSubmitEditing={handleActivateSplitView}
            />
            <TouchableOpacity style={[styles.primaryModalBtn, { backgroundColor: theme.accentDeep }]} onPress={handleActivateSplitView}>
              <Text style={styles.primaryModalBtnText}>Scinder l’ecran</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Modale Outils Power User / DevTools */}
      <Modal visible={powerMenuVisible} animationType="slide" transparent onRequestClose={() => setPowerMenuVisible(false)}>
        <View style={styles.overlay}>
          <View style={[styles.sheet, { backgroundColor: theme.sheet, borderColor: theme.border }]}>
            <View style={styles.sheetHeader}>
              <View style={styles.titleRow}>
                <Ionicons name="construct" size={20} color={theme.accent} />
                <Text style={[styles.sheetTitle, { color: theme.text, fontSize: 18 }]}>Power User & DevTools</Text>
              </View>
              <TouchableOpacity onPress={() => setPowerMenuVisible(false)} style={[styles.closeBtn, { backgroundColor: theme.cardStrong }]}>
                <Ionicons name="close" size={20} color={theme.textMuted} />
              </TouchableOpacity>
            </View>
            <View style={styles.quickActions}>
              <TouchableOpacity style={[styles.actionBox, { backgroundColor: eraserActive ? 'rgba(239,68,68,0.2)' : theme.card }]} onPress={() => { setPowerMenuVisible(false); toggleElementEraser(); }}>
                <Ionicons name="bandage-outline" size={22} color={eraserActive ? '#EF4444' : theme.accent} />
                <Text style={[styles.actionText, { color: theme.textSecondary }]}>Gommeur</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.actionBox, { backgroundColor: theme.card }]} onPress={() => { setPowerMenuVisible(false); setPageSourceText(''); setDevToolsVisible(true); handleInspectSource(); }}>
                <Ionicons name="code-slash-outline" size={22} color={theme.accent} />
                <Text style={[styles.actionText, { color: theme.textSecondary }]}>Inspecteur</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.actionBox, { backgroundColor: theme.card }]} onPress={() => { setPowerMenuVisible(false); setUserScriptModalVisible(true); }}>
                <Ionicons name="terminal-outline" size={22} color={theme.accent} />
                <Text style={[styles.actionText, { color: theme.textSecondary }]}>UserScript</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.actionBox, { backgroundColor: theme.card }]} onPress={() => { setPowerMenuVisible(false); setNotesModalVisible(true); }}>
                <Ionicons name="document-text-outline" size={22} color={theme.accent} />
                <Text style={[styles.actionText, { color: theme.textSecondary }]}>Notes</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modale Inspecteur & Console JS */}
      <Modal visible={devToolsVisible} animationType="slide" transparent onRequestClose={() => setDevToolsVisible(false)}>
        <View style={styles.overlay}>
          <View style={[styles.sheet, { backgroundColor: theme.sheet, borderColor: theme.border }]}>
            <View style={styles.sheetHeader}>
              <Text style={[styles.sheetTitle, { color: theme.text, fontSize: 17 }]}>Console JS & Code Source</Text>
              <TouchableOpacity onPress={() => setDevToolsVisible(false)} style={[styles.closeBtn, { backgroundColor: theme.cardStrong }]}>
                <Ionicons name="close" size={20} color={theme.textMuted} />
              </TouchableOpacity>
            </View>
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
              <TextInput
                style={[styles.modalInput, { flex: 1, marginBottom: 0, backgroundColor: theme.card, borderColor: theme.border, color: theme.text }]}
                placeholder="Ex: document.title"
                placeholderTextColor={theme.placeholder}
                value={customJsInput}
                onChangeText={setCustomJsInput}
                autoCapitalize="none"
              />
              <TouchableOpacity style={[styles.smallPillBtn, { backgroundColor: theme.accentDeep }]} onPress={handleRunConsoleJs}>
                <Text style={[styles.smallPillText, { color: '#FFFFFF' }]}>Executer</Text>
              </TouchableOpacity>
            </View>
            <ScrollView style={[styles.sourceBox, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <Text style={{ color: theme.textSecondary, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace', fontSize: 11 }}>
                {pageSourceText || 'Extraction du DOM en cours...'}
              </Text>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Modale UserScripts */}
      <Modal visible={userScriptModalVisible} animationType="slide" transparent onRequestClose={() => setUserScriptModalVisible(false)}>
        <View style={styles.overlay}>
          <View style={[styles.sheet, { backgroundColor: theme.sheet, borderColor: theme.border }]}>
            <View style={styles.sheetHeader}>
              <Text style={[styles.sheetTitle, { color: theme.text, fontSize: 17 }]}>UserScripts (Tampermonkey)</Text>
              <TouchableOpacity onPress={() => setUserScriptModalVisible(false)} style={[styles.closeBtn, { backgroundColor: theme.cardStrong }]}>
                <Ionicons name="close" size={20} color={theme.textMuted} />
              </TouchableOpacity>
            </View>
            <View style={[styles.row, { borderBottomColor: theme.border, marginBottom: 10 }]}>
              <Text style={[styles.rowText, { color: theme.text }]}>Activer l’injection automatique</Text>
              <Switch value={userScriptEnabled} onValueChange={setUserScriptEnabled} />
            </View>
            <TextInput
              style={[styles.notesArea, { backgroundColor: theme.card, borderColor: theme.border, color: theme.text, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace', fontSize: 13 }]}
              placeholder="// Exemple : masquer un element"
              placeholderTextColor={theme.placeholder}
              value={userScriptCode}
              onChangeText={setUserScriptCode}
              multiline
              autoCapitalize="none"
              textAlignVertical="top"
            />
          </View>
        </View>
      </Modal>

      {/* Modale Scanner Prix */}
      <Modal visible={priceModalVisible} animationType="fade" transparent onRequestClose={() => setPriceModalVisible(false)}>
        <View style={styles.overlay}>
          <View style={[styles.engineSheet, { backgroundColor: theme.sheet, borderColor: theme.border }]}>
            <View style={styles.sheetHeader}>
              <Text style={[styles.sheetTitle, { color: theme.text, fontSize: 17 }]}>Scanner Prix & Promos Nova</Text>
              <TouchableOpacity onPress={() => setPriceModalVisible(false)} style={[styles.closeBtn, { backgroundColor: theme.cardStrong }]}>
                <Ionicons name="close" size={20} color={theme.textMuted} />
              </TouchableOpacity>
            </View>
            <Text style={[styles.rowText, { color: theme.accent, fontWeight: '700', marginBottom: 12 }]}>
              {(priceAnalysis?.prices || []).length > 0 ? priceAnalysis.prices.join('  •  ') : 'Aucun tarif explicite detecte.'}
            </Text>
            <TouchableOpacity
              style={[styles.primaryModalBtn, { backgroundColor: theme.accentDeep }]}
              onPress={() => { const t = priceAnalysis?.title || activeTab?.title || ''; setPriceModalVisible(false); handleNavigate(`comparer prix ${t}`); }}
            >
              <Text style={styles.primaryModalBtnText}>Comparer ce produit sur le web</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Modale Ajouter raccourci */}
      <Modal visible={shortcutModalVisible} animationType="fade" transparent onRequestClose={() => setShortcutModalVisible(false)}>
        <View style={styles.overlay}>
          <View style={[styles.engineSheet, { backgroundColor: theme.sheet, borderColor: theme.border }]}>
            <View style={styles.sheetHeader}>
              <Text style={[styles.sheetTitle, { color: theme.text, fontSize: 17 }]}>Nouveau raccourci ({activeWorkspace.name})</Text>
              <TouchableOpacity onPress={() => setShortcutModalVisible(false)} style={[styles.closeBtn, { backgroundColor: theme.cardStrong }]}>
                <Ionicons name="close" size={20} color={theme.textMuted} />
              </TouchableOpacity>
            </View>
            <TextInput style={[styles.modalInput, { backgroundColor: theme.card, borderColor: theme.border, color: theme.text }]} placeholder="Nom (ex: GitHub)" placeholderTextColor={theme.placeholder} value={newShortcutName} onChangeText={setNewShortcutName} />
            <TextInput style={[styles.modalInput, { backgroundColor: theme.card, borderColor: theme.border, color: theme.text }]} placeholder="Adresse (ex: github.com)" placeholderTextColor={theme.placeholder} value={newShortcutUrl} onChangeText={setNewShortcutUrl} autoCapitalize="none" />
            <TouchableOpacity style={[styles.primaryModalBtn, { backgroundColor: theme.accentDeep }]} onPress={handleAddShortcut}>
              <Text style={styles.primaryModalBtnText}>Ajouter sur l’accueil</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Modale Bloc-notes */}
      <Modal visible={notesModalVisible} animationType="slide" transparent onRequestClose={() => setNotesModalVisible(false)}>
        <View style={styles.overlay}>
          <View style={[styles.sheet, { backgroundColor: theme.sheet, borderColor: theme.border }]}>
            <View style={styles.sheetHeader}>
              <Text style={[styles.sheetTitle, { color: theme.text, fontSize: 18 }]}>Bloc-notes Nova</Text>
              <TouchableOpacity onPress={() => setNotesModalVisible(false)} style={[styles.closeBtn, { backgroundColor: theme.cardStrong }]}>
                <Ionicons name="close" size={20} color={theme.textMuted} />
              </TouchableOpacity>
            </View>
            <TextInput style={[styles.notesArea, { backgroundColor: theme.card, borderColor: theme.border, color: theme.text, fontSize: 15 * scale }]} placeholder="Ecris tes idees ici..." placeholderTextColor={theme.placeholder} value={quickNotes} onChangeText={setQuickNotes} multiline textAlignVertical="top" />
          </View>
        </View>
      </Modal>

      {/* Modale Onglets */}
      <Modal visible={tabsModalVisible} animationType="slide" transparent onRequestClose={() => setTabsModalVisible(false)}>
        <View style={styles.overlay}>
          <View style={[styles.sheet, { backgroundColor: theme.sheet, borderColor: theme.border }]}>
            <View style={styles.sheetHeader}>
              <Text style={[styles.sheetTitle, { color: theme.text }]}>{activeWorkspace.name} ({workspaceTabs.length})</Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {workspaceTabs.length > 1 && (
                  <TouchableOpacity style={[styles.smallPillBtn, { backgroundColor: theme.cardStrong }]} onPress={handleCloseAllTabs}>
                    <Text style={[styles.smallPillText, { color: '#EF4444' }]}>Tout fermer</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity style={[styles.smallPillBtn, { backgroundColor: theme.cardStrong }]} onPress={() => handleNewTab(true)}>
                  <Ionicons name="eye-off" size={15} color="#A855F7" />
                  <Text style={[styles.smallPillText, { color: theme.text }]}>+ Prive</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.smallPillBtn, { backgroundColor: theme.accentDeep }]} onPress={() => handleNewTab(false)}>
                  <Ionicons name="add" size={16} color="#FFFFFF" />
                  <Text style={[styles.smallPillText, { color: '#FFFFFF' }]}>Nouvel</Text>
                </TouchableOpacity>
              </View>
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              {workspaceTabs.map((tab, index) => (
                <TouchableOpacity
                  key={tab.id}
                  style={[styles.tabRowCard, { backgroundColor: theme.card, borderColor: tab.id === activeTabId ? theme.accent : theme.border, borderWidth: tab.id === activeTabId ? 1.5 : 1 }]}
                  onPress={() => handleSelectTab(tab)}
                >
                  <View style={{ flex: 1 }}>
                    <Text numberOfLines={1} style={[styles.compactTitle, { color: theme.text }]}>{index + 1}. {tab.title || 'Onglet'}</Text>
                    <Text numberOfLines={1} style={[styles.compactUrl, { color: theme.textMuted }]}>{tab.url}</Text>
                  </View>
                  <TouchableOpacity onPress={() => handleCloseTab(tab.id)} style={{ padding: 6 }}>
                    <Ionicons name="close" size={18} color={theme.textMuted} />
                  </TouchableOpacity>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Bibliotheque : Favoris, Historique, Hors-ligne & Telechargements */}
      <Modal visible={libraryModalVisible} animationType="slide" transparent onRequestClose={() => setLibraryModalVisible(false)}>
        <View style={styles.overlay}>
          <View style={[styles.sheet, { backgroundColor: theme.sheet, borderColor: theme.border }]}>
            <View style={styles.sheetHeader}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                {[
                  { id: 'bookmarks', label: `Favoris (${bookmarks.length})` },
                  { id: 'history', label: `Historique (${history.length})` },
                  { id: 'offline', label: `Hors-ligne (${offlinePages.length})` },
                  { id: 'downloads', label: `Telechargements (${downloads.length})` },
                ].map((tabItem) => (
                  <TouchableOpacity
                    key={tabItem.id}
                    style={[styles.smallPillBtn, { backgroundColor: libraryTab === tabItem.id ? theme.accentDeep : theme.cardStrong }]}
                    onPress={() => setLibraryTab(tabItem.id)}
                  >
                    <Text style={[styles.smallPillText, { color: libraryTab === tabItem.id ? '#FFFFFF' : theme.text }]}>{tabItem.label}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
              <TouchableOpacity onPress={() => setLibraryModalVisible(false)} style={[styles.closeBtn, { backgroundColor: theme.cardStrong, marginLeft: 8 }]}>
                <Ionicons name="close" size={20} color={theme.textMuted} />
              </TouchableOpacity>
            </View>

            <View style={[styles.findBar, { backgroundColor: theme.card, borderColor: theme.border, marginBottom: 12 }]}>
              <Ionicons name="search" size={16} color={theme.textMuted} />
              <TextInput style={[styles.findInput, { color: theme.text }]} placeholder="Filtrer..." placeholderTextColor={theme.placeholder} value={librarySearch} onChangeText={setLibrarySearch} />
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {filteredLibraryItems.length === 0 ? (
                <Text style={[styles.emptyLibraryText, { color: theme.textMuted }]}>Aucun element.</Text>
              ) : (
                filteredLibraryItems.map((item) => (
                  <TouchableOpacity
                    key={item.id}
                    style={[styles.compactListCard, { backgroundColor: theme.card, borderColor: theme.border }]}
                    onPress={() => {
                      if (libraryTab === 'downloads') {
                        if (item.status === 'done') openDownloadedFile(item);
                        return;
                      }
                      setLibraryModalVisible(false);
                      if (libraryTab === 'offline') setViewingOfflinePage(item);
                      else handleNavigate(item.url);
                    }}
                  >
                    {libraryTab === 'downloads' ? (
                      <Ionicons name={item.status === 'done' ? 'checkmark-circle' : 'download-outline'} size={22} color={item.status === 'done' ? theme.success : theme.accent} />
                    ) : (
                      <Image source={{ uri: favicon(item.domain || extractDomain(item.url)) }} style={styles.compactFavicon} />
                    )}
                    <View style={{ flex: 1 }}>
                      <Text numberOfLines={1} style={[styles.compactTitle, { color: theme.text }]}>{item.filename || item.title}</Text>
                      {libraryTab === 'downloads' ? (
                        <View style={{ marginTop: 6 }}>
                          <View style={[styles.progressTrack, { backgroundColor: theme.cardStrong, borderRadius: 4 }]}>
                            <View style={[styles.progressFill, { width: `${Math.round((item.progress || 0) * 100)}%`, backgroundColor: item.status === 'error' ? '#EF4444' : theme.accent, borderRadius: 4 }]} />
                          </View>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 6 }}>
                            <Text style={{ color: theme.textMuted, fontSize: 11, fontWeight: '600' }}>
                              {item.status === 'done' ? 'Pret' : item.status === 'error' ? 'Erreur' : `${Math.round((item.progress || 0) * 100)}%`}
                            </Text>
                            {item.status === 'done' && (
                              <TouchableOpacity onPress={() => saveDownloadToDevice(item)}>
                                <Text style={{ color: theme.accent, fontSize: 11, fontWeight: '700' }}>Enregistrer</Text>
                              </TouchableOpacity>
                            )}
                            {item.status === 'error' && (
                              <TouchableOpacity onPress={() => startFileDownload(item.url, item.filename)}>
                                <Text style={{ color: '#F59E0B', fontSize: 11, fontWeight: '700' }}>Reessayer</Text>
                              </TouchableOpacity>
                            )}
                          </View>
                        </View>
                      ) : (
                        <Text numberOfLines={1} style={[styles.compactUrl, { color: theme.textMuted }]}>{item.url}</Text>
                      )}
                    </View>
                    {libraryTab === 'downloads' && (
                      <TouchableOpacity onPress={() => removeDownloadItem(item.id)} style={{ padding: 6 }}>
                        <Ionicons name="trash-outline" size={18} color="#EF4444" />
                      </TouchableOpacity>
                    )}
                  </TouchableOpacity>
                ))
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Menu Parametres */}
      <Modal
        visible={menuVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setMenuVisible(false)}
        onDismiss={() => {
          if (pendingEngineModalRef.current) {
            pendingEngineModalRef.current = false;
            setEngineModalVisible(true);
          }
        }}
      >
        <View style={styles.overlay}>
          <View style={[styles.sheet, { backgroundColor: theme.sheet, borderColor: theme.border }]}>
            <View style={styles.sheetHeader}>
              <View style={styles.titleRow}>
                <NovaPlanetLogo size={30} ringCutColor={theme.sheet} />
                <Text style={[styles.sheetTitle, { color: theme.text, fontSize: 18 * scale }]}>Parametres Nova</Text>
              </View>
              <TouchableOpacity onPress={() => setMenuVisible(false)} style={[styles.closeBtn, { backgroundColor: theme.cardStrong }]}>
                <Ionicons name="close" size={22} color={theme.textMuted} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              <View style={styles.quickActions}>
                <TouchableOpacity style={[styles.actionBox, { backgroundColor: theme.card }]} onPress={() => { goHome(); setMenuVisible(false); }}>
                  <Ionicons name="home-outline" size={22} color={theme.accent} />
                  <Text style={[styles.actionText, { color: theme.textSecondary }]}>Accueil</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.actionBox, { backgroundColor: theme.card }]}
                  onPress={() => {
                    setMenuVisible(false);
                    requestBiometricAccess('Ouvrir le coffre de mots de passe Nova', () => setPasswordsModalVisible(true));
                  }}
                >
                  <Ionicons name="key-outline" size={22} color={theme.accent} />
                  <Text style={[styles.actionText, { color: theme.textSecondary }]}>Mots de passe</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.actionBox, { backgroundColor: settings.desktopMode ? 'rgba(2, 132, 199, 0.16)' : theme.card }]} onPress={() => toggleSetting('desktopMode')}>
                  <Ionicons name="desktop-outline" size={22} color={settings.desktopMode ? theme.accent : theme.textMuted} />
                  <Text style={[styles.actionText, { color: theme.textSecondary }]}>Version PC</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.actionBox, { backgroundColor: settings.incognito ? 'rgba(168, 85, 247, 0.2)' : theme.card }]} onPress={toggleIncognito}>
                  <Ionicons name="eye-off-outline" size={22} color={settings.incognito ? '#A855F7' : theme.textMuted} />
                  <Text style={[styles.actionText, { color: theme.textSecondary }]}>Prive</Text>
                </TouchableOpacity>
              </View>

              <Text style={[styles.sectionLabel, { color: theme.placeholder }]}>PERMISSIONS MATERIELLES & SECURITE</Text>
              <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
                <View style={[styles.row, { borderBottomColor: theme.border }]}>
                  <Text style={[styles.rowText, { color: theme.text }]}>Geolocalisation WebView (GPS)</Text>
                  <Switch value={settings.geolocationEnabled} onValueChange={() => toggleSetting('geolocationEnabled')} />
                </View>
                <View style={[styles.row, { borderBottomColor: theme.border }]}>
                  <Text style={[styles.rowText, { color: theme.text }]}>Camera & Micro WebView</Text>
                  <Switch value={settings.mediaPermissionsEnabled} onValueChange={() => toggleSetting('mediaPermissionsEnabled')} />
                </View>
                <View style={[styles.row, { borderBottomColor: theme.border }]}>
                  <Text style={[styles.rowText, { color: theme.text }]}>Protection anti-pistage</Text>
                  <Switch value={settings.trackingProtection} onValueChange={() => toggleSetting('trackingProtection')} />
                </View>
                <View style={[styles.row, { borderBottomColor: theme.border }]}>
                  <Text style={[styles.rowText, { color: theme.text }]}>Economie de Data extreme</Text>
                  <Switch value={settings.dataSaverExtreme} onValueChange={() => toggleSetting('dataSaverExtreme')} />
                </View>
                <View style={[styles.row, styles.lastRow]}>
                  <Text style={[styles.rowText, { color: theme.text }]}>Verrouillage biometrique</Text>
                  <Switch
                    value={settings.biometricLock}
                    onValueChange={() => {
                      if (!settings.biometricLock) setIsVaultUnlocked(false);
                      toggleSetting('biometricLock');
                    }}
                  />
                </View>
              </View>

              <Text style={[styles.sectionLabel, { color: theme.placeholder }]}>APPARENCE & NAVIGATION</Text>
              <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
                <View style={[styles.row, { borderBottomColor: theme.border }]}>
                  <Text style={[styles.rowText, { color: theme.text }]}>Theme dynamique Cameleon</Text>
                  <Switch value={settings.chameleonTheme} onValueChange={() => toggleSetting('chameleonTheme')} />
                </View>
                <View style={[styles.row, { borderBottomColor: theme.border }]}>
                  <Text style={[styles.rowText, { color: theme.text }]}>Mode sombre</Text>
                  <Switch value={settings.darkMode} onValueChange={() => toggleSetting('darkMode')} />
                </View>
                <View style={[styles.row, { borderBottomColor: theme.border }]}>
                  <Text style={[styles.rowText, { color: theme.text }]}>Cache hors-ligne automatique</Text>
                  <Switch value={settings.autoOfflineCache} onValueChange={() => toggleSetting('autoOfflineCache')} />
                </View>
                <View style={[styles.row, styles.lastRow]}>
                  <Text style={[styles.rowText, { color: theme.text }]}>Barre de recherche en bas</Text>
                  <Switch value={settings.bottomBar} onValueChange={() => toggleSetting('bottomBar')} />
                </View>
              </View>

              <Text style={[styles.sectionLabel, { color: theme.placeholder }]}>DONNEES</Text>
              <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
                <TouchableOpacity style={[styles.row, { borderBottomColor: theme.border }]} onPress={handleClearData}>
                  <Text style={[styles.rowText, { color: '#EF4444' }]}>Effacer cache, historique et hors-ligne</Text>
                  <Ionicons name="trash-outline" size={20} color="#EF4444" />
                </TouchableOpacity>
                <TouchableOpacity style={[styles.row, styles.lastRow]} onPress={resetSettings}>
                  <Text style={[styles.rowText, { color: theme.textMuted }]}>Reinitialiser les reglages</Text>
                  <Ionicons name="refresh-circle-outline" size={20} color={theme.textMuted} />
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Modale Choix du moteur */}
      <Modal visible={engineModalVisible} animationType="fade" transparent onRequestClose={() => setEngineModalVisible(false)}>
        <TouchableOpacity style={styles.overlay} activeOpacity={1} onPress={() => setEngineModalVisible(false)}>
          <TouchableOpacity activeOpacity={1} style={[styles.engineSheet, { backgroundColor: theme.sheet, borderColor: theme.border }]}>
            <View style={styles.sheetHeader}>
              <Text style={[styles.sheetTitle, { color: theme.text }]}>Moteur pour {activeWorkspace.name}</Text>
              <TouchableOpacity
                style={[styles.smallPillBtn, { backgroundColor: theme.accentDeep }]}
                onPress={() => {
                  setEngineModalVisible(false);
                  setCustomEngineModalVisible(true);
                }}
              >
                <Ionicons name="add" size={15} color="#FFFFFF" />
                <Text style={[styles.smallPillText, { color: '#FFFFFF' }]}>Ajouter</Text>
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 360 }} showsVerticalScrollIndicator={false}>
              {Object.values(allSearchEngines).map((eng) => {
                const isSelected = selectedEngine.id === eng.id;
                return (
                  <TouchableOpacity
                    key={eng.id}
                    style={[styles.engineItem, { backgroundColor: theme.card, borderColor: isSelected ? eng.color : theme.border, borderWidth: isSelected ? 1.5 : 1 }]}
                    onPress={() => { setSelectedEngineForWorkspace(eng); setEngineModalVisible(false); }}
                  >
                    <Image source={{ uri: favicon(eng.domain) }} style={styles.engineIcon} />
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.engineName, { color: theme.text }]}>{eng.name}</Text>
                      <Text numberOfLines={1} style={[styles.engineDomainText, { color: theme.textMuted }]}>
                        {eng.isCustom ? `Personnalise • ${eng.domain}` : eng.domain}
                      </Text>
                    </View>
                    {eng.isCustom && (
                      <TouchableOpacity onPress={() => handleDeleteCustomEngine(eng.id)} style={{ padding: 6 }}>
                        <Ionicons name="trash-outline" size={17} color="#EF4444" />
                      </TouchableOpacity>
                    )}
                    {isSelected && <Ionicons name="checkmark-circle" size={22} color={eng.color} />}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      {/* Modale Ajout d'un moteur de recherche personnalise / prive */}
      <Modal visible={customEngineModalVisible} animationType="fade" transparent onRequestClose={() => setCustomEngineModalVisible(false)}>
        <View style={styles.overlay}>
          <View style={[styles.engineSheet, { backgroundColor: theme.sheet, borderColor: theme.border }]}>
            <View style={styles.sheetHeader}>
              <Text style={[styles.sheetTitle, { color: theme.text, fontSize: 17 }]}>Moteur personnalise</Text>
              <TouchableOpacity onPress={() => setCustomEngineModalVisible(false)} style={[styles.closeBtn, { backgroundColor: theme.cardStrong }]}>
                <Ionicons name="close" size={20} color={theme.textMuted} />
              </TouchableOpacity>
            </View>
            <Text style={{ color: theme.textMuted, fontSize: 12, marginBottom: 12, lineHeight: 17 }}>
              Branche ton propre moteur de recherche. Utilise %s dans l'URL pour placer la requete (ou termine par ?q=).
            </Text>
            <TextInput
              style={[styles.modalInput, { backgroundColor: theme.card, borderColor: theme.border, color: theme.text }]}
              placeholder="Nom du moteur"
              placeholderTextColor={theme.placeholder}
              value={customEngName}
              onChangeText={setCustomEngName}
            />
            <TextInput
              style={[styles.modalInput, { backgroundColor: theme.card, borderColor: theme.border, color: theme.text }]}
              placeholder="Page d'accueil (ex: https://mon-moteur.com)"
              placeholderTextColor={theme.placeholder}
              value={customEngHome}
              onChangeText={setCustomEngHome}
              autoCapitalize="none"
            />
            <TextInput
              style={[styles.modalInput, { backgroundColor: theme.card, borderColor: theme.border, color: theme.text }]}
              placeholder="URL de recherche (ex: https://.../search?q=%s)"
              placeholderTextColor={theme.placeholder}
              value={customEngSearchUrl}
              onChangeText={setCustomEngSearchUrl}
              autoCapitalize="none"
            />
            <View style={{ flexDirection: 'row', gap: 10, marginBottom: 14 }}>
              {CUSTOM_ENGINE_COLORS.map((hex) => (
                <TouchableOpacity
                  key={hex}
                  onPress={() => setCustomEngColor(hex)}
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: 14,
                    backgroundColor: hex,
                    borderWidth: customEngColor === hex ? 3 : 0,
                    borderColor: '#FFFFFF',
                  }}
                />
              ))}
            </View>
            <TouchableOpacity style={[styles.primaryModalBtn, { backgroundColor: theme.accentDeep }]} onPress={handleSaveCustomEngine}>
              <Text style={styles.primaryModalBtnText}>Enregistrer et activer</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <NovaBrowserApp />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  homeContainer: { flex: 1, paddingHorizontal: 22, paddingTop: 20 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 },
  headerRightGroup: { flexDirection: 'row', gap: 8 },
  headerIconBtn: { padding: 10, borderRadius: 20 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  brandTitle: { fontWeight: '800', letterSpacing: 0.5 },
  subtitleTag: { fontSize: 12, fontWeight: '600', marginTop: 2 },
  workspaceBar: { flexDirection: 'row', gap: 8, marginBottom: 18 },
  workspacePill: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 9, borderRadius: 14, borderWidth: 1, gap: 6 },
  sectionTitle: { fontWeight: '700', marginBottom: 14 },
  sectionHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  shortcutsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 24 },
  shortcutItem: { alignItems: 'center', width: 70 },
  shortcutBubble: { width: 62, height: 62, borderRadius: 22, borderWidth: 1, justifyContent: 'center', alignItems: 'center', marginBottom: 8 },
  shortcutLogo: { width: 32, height: 32, borderRadius: 8 },
  shortcutLabel: { fontWeight: '500' },
  engineCard: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 18, padding: 16, gap: 14 },
  engineCardIcon: { width: 32, height: 32, borderRadius: 8 },
  engineCardName: { fontWeight: '700' },
  engineCardSub: { marginTop: 2 },
  compactListCard: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 14, padding: 12, marginBottom: 10, gap: 12 },
  compactFavicon: { width: 22, height: 22, borderRadius: 6 },
  compactTitle: { fontWeight: '600' },
  compactUrl: { fontSize: 12, marginTop: 2 },
  webviewContainer: { flex: 1, position: 'relative' },
  webview: { flex: 1 },
  splitPaneContainer: { height: '46%', borderTopWidth: 2 },
  splitPaneHeader: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 6 },
  eraserBanner: { backgroundColor: '#EF4444', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 7, gap: 8 },
  eraserBannerText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700', flex: 1 },
  eraserBannerDone: { color: '#FFFFFF', fontSize: 12, fontWeight: '800', textDecorationLine: 'underline' },
  progressTrack: { height: 3, width: '100%' },
  progressFill: { height: '100%' },
  loadingOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(7,11,20,0.35)', justifyContent: 'center', alignItems: 'center' },
  readerContainer: { flex: 1 },
  readerHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 },
  readerBadge: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12, gap: 6 },
  readerBadgeText: { fontSize: 11, fontWeight: '800', letterSpacing: 0.6 },
  readerExitBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14 },
  readerExitText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  readerTitle: { fontWeight: '800' },
  readerSource: { fontSize: 13, marginTop: 8, marginBottom: 20 },
  readerParagraph: { marginBottom: 16 },
  errorContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 30 },
  errorTitle: { fontSize: 18, fontWeight: '700', marginTop: 16 },
  errorText: { fontSize: 14, textAlign: 'center', marginTop: 8, lineHeight: 20 },
  errorActions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10, marginTop: 20 },
  retryBtn: { paddingHorizontal: 20, paddingVertical: 10, borderRadius: 20 },
  retryText: { color: '#FFFFFF', fontWeight: '700' },
  secondaryErrorBtn: { paddingHorizontal: 18, paddingVertical: 10, borderRadius: 20, borderWidth: 1 },
  secondaryErrorText: { fontWeight: '700' },
  bottomContainer: { paddingHorizontal: 12, paddingTop: 6, paddingBottom: 8, alignItems: 'center' },
  topUtilityStrip: { width: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6, gap: 6 },
  shieldPill: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 9, paddingVertical: 5, borderRadius: 14, borderWidth: 1, gap: 4 },
  shieldText: { fontSize: 11, fontWeight: '700' },
  pageActionsRow: { flexDirection: 'row', gap: 6 },
  miniActionBtn: { width: 32, height: 32, borderRadius: 10, borderWidth: 1, justifyContent: 'center', alignItems: 'center' },
  findBar: { width: '100%', flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 14, paddingHorizontal: 10, height: 40, marginBottom: 6, gap: 6 },
  findInput: { flex: 1, fontSize: 14 },
  novaBadge: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 5, borderRadius: 20, borderWidth: 1, marginBottom: 6, gap: 8 },
  badgeIcon: { width: 16, height: 16, borderRadius: 4 },
  novaBadgeText: { fontWeight: '700' },
  searchBar: { flexDirection: 'row', alignItems: 'center', borderRadius: 28, paddingHorizontal: 10, height: 52, width: '100%' },
  navIconBtn: { paddingHorizontal: 4, marginRight: 2 },
  engineSelector: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingVertical: 6, borderRadius: 16, marginRight: 6, gap: 4 },
  smallEngineIcon: { width: 20, height: 20, borderRadius: 5 },
  input: { flex: 1 },
  tabsCounterBtn: { minWidth: 26, height: 26, paddingHorizontal: 6, borderRadius: 8, justifyContent: 'center', alignItems: 'center', marginLeft: 4 },
  tabsCounterText: { fontSize: 12, fontWeight: '800' },
  planetButton: { marginLeft: 6, padding: 2 },
  overlay: { flex: 1, backgroundColor: 'rgba(5, 8, 17, 0.78)', justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 20, maxHeight: '86%', borderTopWidth: 1 },
  peekSheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 16, height: '78%', borderTopWidth: 1 },
  engineSheet: { margin: 20, marginBottom: 40, borderRadius: 24, padding: 20, borderWidth: 1 },
  sheetHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  sheetTitle: { fontWeight: '700' },
  closeBtn: { padding: 6, borderRadius: 20 },
  smallPillBtn: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 7, borderRadius: 14, gap: 4 },
  smallPillText: { fontSize: 12, fontWeight: '700' },
  modalInput: { borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, height: 46, fontSize: 15, marginBottom: 12 },
  primaryModalBtn: { borderRadius: 16, paddingVertical: 13, alignItems: 'center', marginTop: 4 },
  primaryModalBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 15 },
  notesArea: { borderWidth: 1, borderRadius: 16, padding: 14, minHeight: 220, marginBottom: 12 },
  sourceBox: { borderWidth: 1, borderRadius: 14, padding: 12, maxHeight: 320 },
  tabRowCard: { flexDirection: 'row', alignItems: 'center', borderRadius: 14, padding: 12, marginBottom: 10, gap: 10 },
  emptyLibraryText: { textAlign: 'center', paddingVertical: 30, fontSize: 14 },
  quickActions: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 18, gap: 8 },
  actionBox: { flex: 1, paddingVertical: 12, borderRadius: 16, alignItems: 'center', gap: 6 },
  actionText: { fontSize: 11, fontWeight: '600' },
  sectionLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 1, marginBottom: 8, marginTop: 6 },
  card: { borderRadius: 18, borderWidth: 1, paddingHorizontal: 14, marginBottom: 16 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 13, borderBottomWidth: 1 },
  lastRow: { borderBottomWidth: 0 },
  rowText: { fontSize: 15 },
  engineItem: { flexDirection: 'row', alignItems: 'center', padding: 14, borderRadius: 16, marginTop: 10, gap: 12 },
  engineIcon: { width: 26, height: 26, borderRadius: 6 },
  engineName: { fontSize: 16, fontWeight: '600' },
  engineDomainText: { fontSize: 12, marginTop: 1 },
  headerV5: { marginBottom: 14, gap: 8 },
  engineStatusPill: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 12, borderWidth: 1 },
  engineStatusDot: { width: 6, height: 6, borderRadius: 3 },
  headerBadge: { position: 'absolute', top: -3, right: -3, minWidth: 16, height: 16, borderRadius: 8, paddingHorizontal: 3, alignItems: 'center', justifyContent: 'center' },
  headerBadgeText: { color: '#FFFFFF', fontSize: 9, fontWeight: '800' },
  heroSearchCard: { borderWidth: 1.5, borderRadius: 20, padding: 14, marginBottom: 14, gap: 12 },
  heroSearchHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  heroSearchInputRow: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 16, paddingHorizontal: 12, height: 48, gap: 8 },
  heroGoBtn: { width: 32, height: 32, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
