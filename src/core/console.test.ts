// Tests de la console : lecture des commandes tapées (durées, heures, lieux, plantes, erreurs en français).

import { describe, expect, it } from 'vitest';
import { COMMAND_DOCS, MAX_ADVANCE_MS, WEATHER_PRESETS, completeCommand, findPlace, findSpecies, helpLines, normalize, parseConsole, parseDuration, parseHours } from './console';

const DAY = 86400000; // un jour en ms
const ok = (line: string) => {
  const r = parseConsole(line);
  if (!r.ok) throw new Error(`« ${line} » refusée : ${r.error}`); // échec lisible
  return r.command;
};
const err = (line: string) => {
  const r = parseConsole(line);
  return r.ok ? null : r.error;
};

describe('normalize et durées', () => {
  it('enlève accents, majuscules et espaces', () => {
    expect(normalize('  /Chêne ')).toBe('/chene');
  });
  it('lit les unités', () => {
    expect(parseDuration(['30j'])).toBe(30 * DAY);
    expect(parseDuration(['2h'])).toBe(7200000);
    expect(parseDuration(['90min'])).toBe(5400000);
    expect(parseDuration(['1sem'])).toBe(7 * DAY);
    expect(parseDuration(['1an'])).toBe(365 * DAY);
    expect(parseDuration(['-1j'])).toBe(-DAY);
    expect(parseDuration(['1,5j'])).toBe(1.5 * DAY);
  });
  it('sans unité : des jours ; on peut cumuler', () => {
    expect(parseDuration(['3'])).toBe(3 * DAY);
    expect(parseDuration(['1j', '12h'])).toBe(1.5 * DAY);
  });
  it('refuse le n\'importe quoi', () => {
    expect(parseDuration([])).toBeNull();
    expect(parseDuration(['abc'])).toBeNull();
    expect(parseDuration(['3xyz'])).toBeNull();
  });
});

describe('heures', () => {
  it('lit 14, 14:30, 14h30, 14.5', () => {
    expect(parseHours('14')).toBe(14);
    expect(parseHours('14:30')).toBe(14.5);
    expect(parseHours('14h30')).toBe(14.5);
    expect(parseHours('14.5')).toBe(14.5);
    expect(parseHours('0')).toBe(0);
  });
  it('refuse hors limites', () => {
    expect(parseHours('25')).toBeNull();
    expect(parseHours('12:75')).toBeNull();
    expect(parseHours('x')).toBeNull();
    expect(parseHours(undefined)).toBeNull();
  });
});

describe('lieux et plantes', () => {
  it('trouve un lieu par identifiant ou par début de nom', () => {
    expect(findPlace('sahara')?.id).toBe('sahara');
    expect(findPlace('Saha')?.id).toBe('sahara');
    expect(findPlace('Sah')).toBeNull(); // Sahara ou Sahel : ambigu
    expect(findPlace('Antarctique')?.id).toBe('antarctique');
    expect(findPlace('zzz')).toBeNull();
  });
  it('refuse un nom ambigu', () => {
    expect(findPlace('a')).toBeNull(); // plusieurs lieux
  });
  it('trouve une plante par nom français sans accent ou par identifiant', () => {
    expect(findSpecies('chene')).toBe('oak');
    expect(findSpecies('oak')).toBe('oak');
    expect(findSpecies('noisetier')).toBe('hazel');
    expect(findSpecies('rose')).toBeNull();
  });
});

describe('parseConsole', () => {
  it('avance', () => {
    expect(ok('/avance 30j')).toEqual({ kind: 'advance', ms: 30 * DAY });
    expect(ok('AVANCE 1j 12h')).toEqual({ kind: 'advance', ms: 1.5 * DAY });
    expect(ok('avancer -2h')).toEqual({ kind: 'advance', ms: -7200000 });
  });
  it('refuse une avance démesurée', () => {
    expect(err(`avance ${Math.ceil(MAX_ADVANCE_MS / DAY) + 10}j`)).toContain('trop long');
  });
  it('heure, jour, réel, horloge', () => {
    expect(ok('heure 6h30')).toEqual({ kind: 'hours', hours: 6.5 });
    expect(ok('jour 200')).toEqual({ kind: 'day', day: 200 });
    expect(err('jour 400')).toContain('Jour illisible');
    expect(err('jour 12.5')).toContain('Jour illisible');
    expect(ok('reel').kind).toBe('realtime');
    expect(ok('reset').kind).toBe('realtime');
    expect(ok('horloge').kind).toBe('clock');
  });
  it('tp : lieu ou coordonnées', () => {
    expect(ok('tp sahara')).toMatchObject({ kind: 'tpPlace' });
    expect(ok('tp 48.7 -3,4')).toEqual({ kind: 'tpLatLon', lat: 48.7, lon: -3.4 });
    expect(err('tp 95 0')).toContain('Latitude');
    expect(err('tp')).toContain('Où aller');
    expect(err('tp nullepart')).toContain('Lieu inconnu');
  });
  it('plante, plantes, vol, position', () => {
    expect(ok('plante Chêne')).toEqual({ kind: 'plant', species: 'oak' });
    expect(err('plante rose')).toContain('Plante inconnue');
    expect(ok('plantes').kind).toBe('plants');
    expect(ok('vol').kind).toBe('fly');
    expect(ok('pos').kind).toBe('where');
  });
  it('météo, température, neige', () => {
    expect(ok('meteo pluie')).toEqual({ kind: 'weather', preset: 'pluie' });
    expect(err('meteo toString')).toContain('Temps inconnu'); // pas de piège avec les propriétés héritées
    expect(ok('temp -5')).toEqual({ kind: 'temperature', value: -5 });
    expect(ok('temperature auto')).toEqual({ kind: 'temperature', value: null });
    expect(err('temperature 500')).toContain('illisible');
    expect(ok('neige 0,5')).toEqual({ kind: 'snow', cover: 0.5 });
    expect(err('neige 3')).toContain('0 à 1');
  });
  it('erreurs claires pour une ligne vide ou une commande inconnue', () => {
    expect(err('')).toContain('Tape une commande');
    expect(err('/')).toContain('Tape une commande');
    expect(err('danse')).toContain('Commande inconnue');
  });
});

describe('aide et complétion', () => {
  it('une ligne d\'aide par commande', () => {
    expect(helpLines().length).toBe(COMMAND_DOCS.length);
  });
  it('Tab complète seulement quand il n\'y a qu\'un choix', () => {
    expect(completeCommand('ava')).toBe('avance');
    expect(completeCommand('/hor')).toBe('horloge');
    expect(completeCommand('pla')).toBeNull(); // plante ou plantes
    expect(completeCommand('')).toBeNull();
    expect(completeCommand('avance 3')).toBeNull();
  });
  it('chaque temps imposé reste dans les bornes', () => {
    for (const preset of Object.values(WEATHER_PRESETS)) {
      for (const v of Object.values(preset ?? {})) expect(Math.abs(v as number)).toBeLessThanOrEqual(1);
    }
  });
});

describe('donner (1.49, 1.50)', () => {
  it('lit l\'objet et la quantité', () => {
    expect(parseConsole('donner rondin 2')).toEqual({ ok: true, command: { kind: 'give', item: 'log', count: 2 } });
    expect(parseConsole('donner planche')).toEqual({ ok: true, command: { kind: 'give', item: 'plank', count: 1 } });
    expect(parseConsole('/Donner Hache')).toEqual({ ok: true, command: { kind: 'give', item: 'hatchet', count: 1 } });
  });
  it('refuse un objet inconnu ou une quantité absurde', () => {
    for (const line of ['donner banane', 'donner rondin 0', 'donner rondin 99', 'donner rondin 1.5', 'donner rondin x', 'donner']) {
      expect(parseConsole(line).ok).toBe(false);
    }
  });
});
