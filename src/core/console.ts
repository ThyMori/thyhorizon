// La console du jeu (1.47) : on tape une commande (« /avance 30j »), elle est lue ici et exécutée par le jeu. Logique pure, sans DOM.
// Ce fichier ne fait que COMPRENDRE la ligne tapée : il rend une commande typée ou une phrase d'erreur en français ; `Game` l'exécute.

import { PLACES, Place } from './places'; // les lieux de téléportation
import { PLANTS, PLANT_SPECIES, PlantSpecies } from './plants'; // les espèces qu'on peut planter
import { WeatherState } from './weather'; // forme du temps qu'il fait

const SECOND_MS = 1000; // une seconde en millisecondes
const MINUTE_MS = 60 * SECOND_MS; // une minute
const HOUR_MS = 60 * MINUTE_MS; // une heure
const DAY_MS = 24 * HOUR_MS; // un jour
export const MAX_ADVANCE_MS = 20 * 365 * DAY_MS; // on n'avance pas de plus de 20 ans d'un coup (évite les nombres absurdes)

// Ce que le joueur peut demander. `kind` dit quoi faire, le reste donne les valeurs déjà vérifiées.
export type ConsoleCommand =
  | { kind: 'help' } // liste des commandes
  | { kind: 'advance'; ms: number } // avance (ou recule) l'horloge du monde
  | { kind: 'hours'; hours: number } // cale l'heure solaire
  | { kind: 'day'; day: number } // cale le jour de l'année
  | { kind: 'realtime' } // revient à l'heure réelle
  | { kind: 'clock' } // affiche l'heure et la date du monde
  | { kind: 'tpPlace'; place: Place } // va à un lieu de la liste
  | { kind: 'tpLatLon'; lat: number; lon: number } // va à des coordonnées réelles
  | { kind: 'fly' } // bascule le vol libre
  | { kind: 'plant'; species: PlantSpecies } // plante devant soi
  | { kind: 'plants' } // compte les plantes posées
  | { kind: 'give'; item: 'hatchet' | 'log' | 'plank'; count: number } // donne des objets (essais)
  | { kind: 'weather'; preset: WeatherPresetId } // impose un temps (ou 'auto' pour le rendre au jeu)
  | { kind: 'temperature'; value: number | null } // impose une température en °C (null = calculée)
  | { kind: 'snow'; cover: number } // impose la neige au sol (0 à 1)
  | { kind: 'where' }; // dit où l'on est

export type ParseResult = { ok: true; command: ConsoleCommand } | { ok: false; error: string }; // error = phrase prête à afficher

export type WeatherPresetId = 'auto' | 'clair' | 'nuageux' | 'pluie' | 'averse' | 'brouillard';

// Les temps qu'on peut imposer (null = rendre la main à la météo du jeu).
export const WEATHER_PRESETS: Record<WeatherPresetId, Partial<WeatherState> | null> = {
  auto: null,
  clair: { front: -0.3, cloud: 0.1, rain: 0, fog: 0 },
  nuageux: { front: 0.2, cloud: 0.85, rain: 0, fog: 0 },
  pluie: { front: 0.7, cloud: 0.95, rain: 0.5, fog: 0.1 },
  averse: { front: 1, cloud: 1, rain: 1, fog: 0.2 },
  brouillard: { front: -0.1, cloud: 0.6, rain: 0, fog: 0.9 },
};

// Une description par commande : sert à l'aide ET à la complétion par Tab.
interface CommandDoc {
  name: string; // nom principal
  aliases: string[]; // autres noms acceptés (sans accents, en minuscules)
  usage: string; // comment l'écrire
  help: string; // ce que ça fait
}

export const COMMAND_DOCS: readonly CommandDoc[] = [
  { name: 'aide', aliases: ['help', '?'], usage: 'aide', help: 'cette liste' },
  { name: 'avance', aliases: ['avancer'], usage: 'avance 30j', help: 'avance le monde (s, min, h, j, sem, mois, an ; négatif = recule ; on peut cumuler : avance 1j 12h)' },
  { name: 'heure', aliases: [], usage: 'heure 14:30', help: 'cale l\'heure solaire du lieu' },
  { name: 'jour', aliases: [], usage: 'jour 200', help: 'cale le jour de l\'année (1 à 365)' },
  { name: 'reel', aliases: ['tempsreel', 'reset'], usage: 'reel', help: 'revient à l\'heure réelle' },
  { name: 'horloge', aliases: ['date'], usage: 'horloge', help: 'affiche la date et l\'heure du monde' },
  { name: 'tp', aliases: ['aller', 'va'], usage: 'tp sahara  ou  tp 48.7 -3.4', help: 'te téléporte à un lieu (voir le menu Lieux) ou à une latitude / longitude' },
  { name: 'vol', aliases: ['fly'], usage: 'vol', help: 'active ou coupe le vol libre' },
  { name: 'plante', aliases: ['planter'], usage: 'plante chene', help: 'plante devant toi (carotte, tournesol, noisetier, chene)' },
  { name: 'plantes', aliases: [], usage: 'plantes', help: 'compte tes plantes' },
  { name: 'donner', aliases: ['give'], usage: 'donner planche 8', help: 'te donne des objets (hache, rondin, planche) dans la limite de la charge' },
  { name: 'meteo', aliases: [], usage: 'meteo pluie', help: 'impose le temps : clair, nuageux, pluie, averse, brouillard, auto' },
  { name: 'temperature', aliases: ['temp'], usage: 'temperature -5', help: 'impose la température en °C (auto = calculée)' },
  { name: 'neige', aliases: [], usage: 'neige 1', help: 'neige au sol, de 0 (aucune) à 1 (épaisse)' },
  { name: 'position', aliases: ['pos', 'ou'], usage: 'position', help: 'dit où tu es (coordonnées réelles et du monde)' },
];

// Met en minuscules, sans accents, sans « / » initial ni espaces en trop : « /Chêne » → « chene ».
export function normalize(text: string): string {
  return text
    .normalize('NFD') // sépare les lettres de leurs accents
    .replace(/[̀-ͯ]/g, '') // retire les accents
    .toLowerCase() // minuscules
    .trim(); // espaces de bord
}

// Les mots d'une ligne (le « / » du début est ignoré).
export function tokens(line: string): string[] {
  return normalize(line.replace(/^\s*\//, '')).split(/\s+/).filter((w) => w.length > 0);
}

// Les lignes de l'aide, une par commande.
export const helpLines = (): string[] => COMMAND_DOCS.map((d) => `${d.usage} — ${d.help}`);

// Complète un début de commande avec Tab : renvoie le nom complet s'il est le seul à convenir, sinon null.
export function completeCommand(prefix: string): string | null {
  const p = normalize(prefix.replace(/^\s*\//, ''));
  if (p.length === 0 || /\s/.test(p)) return null; // rien à compléter (vide, ou déjà au 2e mot)
  const matches = COMMAND_DOCS.filter((d) => d.name.startsWith(p));
  return matches.length === 1 ? matches[0].name : null;
}

// Lit un nombre (virgule ou point). Renvoie null si ce n'est pas un nombre.
function toNumber(word: string | undefined): number | null {
  if (word === undefined || word === '') return null;
  const n = Number(word.replace(',', '.')); // « 1,5 » = 1.5
  return Number.isFinite(n) ? n : null;
}

const UNIT_MS: Record<string, number> = {
  s: SECOND_MS, sec: SECOND_MS, seconde: SECOND_MS, secondes: SECOND_MS,
  min: MINUTE_MS, minute: MINUTE_MS, minutes: MINUTE_MS,
  h: HOUR_MS, heure: HOUR_MS, heures: HOUR_MS,
  j: DAY_MS, jour: DAY_MS, jours: DAY_MS, d: DAY_MS,
  sem: 7 * DAY_MS, semaine: 7 * DAY_MS, semaines: 7 * DAY_MS,
  mois: 30 * DAY_MS,
  an: 365 * DAY_MS, ans: 365 * DAY_MS, a: 365 * DAY_MS,
};

// Lit une durée comme « 30j », « -2h », « 1,5sem » (sans unité : des jours). Renvoie des millisecondes, ou null si illisible.
export function parseDuration(words: string[]): number | null {
  if (words.length === 0) return null;
  let total = 0; // somme des morceaux (« 1j 12h » = 1 jour + 12 heures)
  for (const w of words) {
    const m = /^(-?\d+(?:[.,]\d+)?)([a-z]*)$/.exec(w); // un nombre suivi éventuellement d'une unité collée
    if (!m) return null;
    const unit = m[2] === '' ? 'j' : m[2]; // sans unité : des jours
    const factor = UNIT_MS[unit];
    const n = toNumber(m[1]);
    if (factor === undefined || n === null) return null;
    total += n * factor;
  }
  return total;
}

// Lit une heure : « 14 », « 14:30 », « 14h30 » → heures décimales (14.5). Renvoie null si hors de 0–24 ou illisible.
export function parseHours(word: string | undefined): number | null {
  if (!word) return null;
  const m = /^(\d{1,2})(?:[:h](\d{1,2})?)?$/.exec(word); // heures, puis minutes facultatives
  if (!m) {
    const n = toNumber(word); // « 14.5 » en décimal
    return n !== null && n >= 0 && n <= 24 ? n : null;
  }
  const h = Number(m[1]);
  const min = m[2] === undefined ? 0 : Number(m[2]);
  if (h > 24 || min > 59 || (h === 24 && min > 0)) return null;
  return h + min / 60;
}

// Trouve un lieu par son identifiant ou une partie de son nom (« sah » → Sahara). null s'il n'y en a aucun ou plusieurs.
export function findPlace(query: string): Place | null {
  const q = normalize(query);
  if (q.length === 0) return null;
  const exact = PLACES.find((p) => p.id === q);
  if (exact) return exact;
  const found = PLACES.filter((p) => p.id.startsWith(q) || normalize(p.name).includes(q));
  return found.length === 1 ? found[0] : null;
}

// Trouve une espèce par son nom français (« chene ») ou son identifiant (« oak »).
export function findSpecies(word: string | undefined): PlantSpecies | null {
  if (!word) return null;
  for (const id of PLANT_SPECIES) {
    if (id === word || normalize(PLANTS[id].name) === word) return id;
  }
  return null;
}

// Lit une ligne tapée. C'est le seul point d'entrée : tout le reste du fichier la sert.
export function parseConsole(line: string): ParseResult {
  const w = tokens(line);
  if (w.length === 0) return { ok: false, error: 'Tape une commande (aide pour la liste).' };
  const doc = COMMAND_DOCS.find((d) => d.name === w[0] || d.aliases.includes(w[0])); // la commande demandée
  if (!doc) return { ok: false, error: `Commande inconnue : « ${w[0].slice(0, 30)} ». Tape aide pour la liste.` };
  const args = w.slice(1); // le reste de la ligne
  const bad = (why: string): ParseResult => ({ ok: false, error: `${why} Exemple : ${doc.usage}` }); // erreur d'arguments, avec un exemple
  switch (doc.name) {
    case 'aide':
      return { ok: true, command: { kind: 'help' } };
    case 'avance': {
      const ms = parseDuration(args);
      if (ms === null) return bad('Durée illisible.');
      if (Math.abs(ms) > MAX_ADVANCE_MS) return bad('C\'est trop long (20 ans au plus).');
      return { ok: true, command: { kind: 'advance', ms } };
    }
    case 'heure': {
      const hours = parseHours(args[0]);
      return hours === null ? bad('Heure illisible (0 à 24).') : { ok: true, command: { kind: 'hours', hours } };
    }
    case 'jour': {
      const day = toNumber(args[0]);
      return day === null || !Number.isInteger(day) || day < 1 || day > 365 ? bad('Jour illisible (1 à 365).') : { ok: true, command: { kind: 'day', day } };
    }
    case 'reel':
      return { ok: true, command: { kind: 'realtime' } };
    case 'horloge':
      return { ok: true, command: { kind: 'clock' } };
    case 'tp': {
      if (args.length === 0) return bad('Où aller ?');
      const lat = toNumber(args[0]);
      const lon = toNumber(args[1]);
      if (args.length === 2 && lat !== null && lon !== null) {
        if (Math.abs(lat) > 85 || Math.abs(lon) > 180) return bad('Latitude entre −85 et 85, longitude entre −180 et 180.');
        return { ok: true, command: { kind: 'tpLatLon', lat, lon } };
      }
      const place = findPlace(args.join(' '));
      return place ? { ok: true, command: { kind: 'tpPlace', place } } : bad('Lieu inconnu ou ambigu (voir le menu Lieux).');
    }
    case 'vol':
      return { ok: true, command: { kind: 'fly' } };
    case 'plante': {
      const species = findSpecies(args[0]);
      return species ? { ok: true, command: { kind: 'plant', species } } : bad('Plante inconnue (carotte, tournesol, noisetier, chene).');
    }
    case 'plantes':
      return { ok: true, command: { kind: 'plants' } };
    case 'donner': {
      const word = args[0] ?? '';
      const item = word === 'hache' || word === 'haches' ? 'hatchet' : word === 'rondin' || word === 'rondins' ? 'log' : word === 'planche' || word === 'planches' ? 'plank' : null; // objet demandé
      if (!item) return bad('Objet inconnu (hache, rondin, planche).');
      const count = args[1] === undefined ? 1 : toNumber(args[1]); // quantité, 1 par défaut
      if (count === null || !Number.isInteger(count) || count < 1 || count > 10) return bad('Quantité : un entier de 1 à 10.');
      return { ok: true, command: { kind: 'give', item, count } };
    }
    case 'meteo': {
      const id = args[0] as WeatherPresetId | undefined;
      return id !== undefined && Object.prototype.hasOwnProperty.call(WEATHER_PRESETS, id) ? { ok: true, command: { kind: 'weather', preset: id } } : bad('Temps inconnu (clair, nuageux, pluie, averse, brouillard, auto).');
    }
    case 'temperature': {
      if (args[0] === 'auto') return { ok: true, command: { kind: 'temperature', value: null } };
      const value = toNumber(args[0]);
      return value === null || value < -90 || value > 60 ? bad('Température illisible (−90 à 60 °C, ou auto).') : { ok: true, command: { kind: 'temperature', value } };
    }
    case 'neige': {
      const cover = toNumber(args[0]);
      return cover === null || cover < 0 || cover > 1 ? bad('Valeur de 0 à 1.') : { ok: true, command: { kind: 'snow', cover } };
    }
    default:
      return { ok: true, command: { kind: 'where' } }; // 'position'
  }
}
