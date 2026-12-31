import { fr as frUi } from './fr';
import { en as enUi } from './en';
import siteContent from '../content/site.json';

export type Lang = 'fr' | 'en';
// Le français sert de référence : l'anglais doit avoir exactement les mêmes clés.
export type UiDict = typeof frUi;

// src/content/site.json (éditeur Pages CMS) est bilingue : chaque texte a une clé
// `nom_fr` et une clé `nom_en`, et les listes simples ont des objets { fr, en }.
// Pick<T> donne la forme d'une seule langue : `nom_fr` devient `nom`.
type Pick<T> = T extends { fr: infer F; en: unknown }
  ? F
  : T extends (infer U)[]
    ? Pick<U>[]
    : T extends object
      ? { [K in keyof T as K extends `${infer B}_fr` ? B : K extends `${string}_en` ? never : K]: Pick<T[K]> }
      : T;
export type Content = Pick<typeof siteContent>;

const pick = (value: unknown, lang: Lang): unknown => {
  if (Array.isArray(value)) return value.map((v) => pick(v, lang));
  if (value === null || typeof value !== 'object') return value;
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj);
  if (keys.length === 2 && 'fr' in obj && 'en' in obj) return obj[lang];
  const out: Record<string, unknown> = {};
  for (const k of keys) {
    const m = k.match(/^(.*)_(fr|en)$/);
    if (m) {
      if (m[2] === lang) out[m[1]] = obj[k];
    } else out[k] = pick(obj[k], lang);
  }
  return out;
};

// Dictionnaire complet d'une langue : textes d'interface (fr.ts, en.ts)
// et textes modifiables dans l'éditeur Pages CMS (src/content/site.json).
export type Dict = {
  [K in keyof UiDict | keyof Content]: (K extends keyof UiDict ? UiDict[K] : {}) &
    (K extends keyof Content ? Content[K] : {});
};

// Fin de paragraphe : les deux derniers mots restent ensemble (espace insécable),
// pour ne jamais laisser un mot seul sur la dernière ligne. Un signe isolé ($, %) ne compte pas comme un mot.
// Le grand titre est en trois morceaux : sa taille sur mobile (site.css) règle ses fins de lignes.
const PARTS = ['titleStart', 'titleHl', 'titleEnd'];
const NBSP = '\u00a0';
const keepEnd = (text: string): string => {
  const words = text.split(' ');
  if (words.length < 3 || text.includes('<')) return text;
  let from = words.length - 2;
  while (from > 1 && words.slice(from).filter((w) => /[\p{L}\d]/u.test(w)).length < 2) from--;
  const end = words.slice(from).join(NBSP);
  return end.length > 28 ? text : [...words.slice(0, from), end].join(' ');
};
const keepEnds = (value: unknown): unknown => {
  if (typeof value === 'string') return keepEnd(value);
  if (Array.isArray(value)) return value.map(keepEnds);
  if (value === null || typeof value !== 'object') return value;
  return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, PARTS.includes(k) ? v : keepEnds(v)]));
};

const merge = (ui: UiDict, lang: Lang): Dict => {
  const content = pick(siteContent, lang) as Content;
  const out: Record<string, unknown> = { ...ui };
  for (const [k, v] of Object.entries(content)) out[k] = { ...(out[k] as object), ...v };
  // Le référencement (seo) garde ses espaces ordinaires.
  for (const k of Object.keys(out)) if (k !== 'seo') out[k] = keepEnds(out[k]);
  return out as Dict;
};

export const dictionaries: Record<Lang, Dict> = {
  fr: merge(frUi, 'fr'),
  en: merge(enUi, 'en'),
};
export const paths: Record<Lang, string> = { fr: '/', en: '/en/' };
export const otherLang = (lang: Lang): Lang => (lang === 'fr' ? 'en' : 'fr');
