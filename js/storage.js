import { DEFAULT_DATA } from './default-data.js';

const STORAGE_KEY = 'fiat_500l_entretien_data_v1';

function cloneDefaultData() {
  const copy = JSON.parse(JSON.stringify(DEFAULT_DATA));
  copy.vehicule.kilometrage_actuel_initial = DEFAULT_DATA.vehicule.kilometrage_actuel;
  copy.vehicule.date_dernier_releve_initial = DEFAULT_DATA.vehicule.date_dernier_releve;
  return copy;
}

export function loadAppData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = cloneDefaultData();
      saveAppData(initial);
      return initial;
    }
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.vehicule || !Array.isArray(parsed.plan_entretien)) {
      const initial = cloneDefaultData();
      saveAppData(initial);
      return initial;
    }
    if (parsed.vehicule.kilometrage_actuel_initial === undefined) {
      parsed.vehicule.kilometrage_actuel_initial = DEFAULT_DATA.vehicule.kilometrage_actuel;
    }
    if (parsed.vehicule.date_dernier_releve_initial === undefined) {
      parsed.vehicule.date_dernier_releve_initial = DEFAULT_DATA.vehicule.date_dernier_releve;
    }
    if (!Array.isArray(parsed.releves_kilometrage)) {
      parsed.releves_kilometrage = cloneDefaultData().releves_kilometrage;
    }
    if (!Array.isArray(parsed.interventions)) {
      parsed.interventions = [];
    }
    return parsed;
  } catch (err) {
    console.error('Erreur de lecture localStorage:', err);
    return cloneDefaultData();
  }
}

export function saveAppData(data) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

export function resetAppData() {
  const fresh = cloneDefaultData();
  saveAppData(fresh);
  return fresh;
}

export function exportDataAsJson(data) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const today = new Date().toISOString().slice(0, 10);
  const plate = (data.vehicule?.immatriculation || 'fiat-500l').toLowerCase().replace(/[^a-z0-9-]/g, '-');
  a.href = url;
  a.download = `entretien-${plate}-${today}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function validateAndImportJson(jsonText) {
  const parsed = JSON.parse(jsonText);
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Format JSON invalide.');
  }
  if (!parsed.vehicule || !Array.isArray(parsed.plan_entretien)) {
    throw new Error('Le fichier doit contenir les sections "vehicule" et "plan_entretien".');
  }
  if (!Array.isArray(parsed.interventions)) {
    parsed.interventions = [];
  }
  if (!Array.isArray(parsed.releves_kilometrage)) {
    parsed.releves_kilometrage = [
      {
        id: 'rel-import',
        date: parsed.vehicule.date_dernier_releve || new Date().toISOString().slice(0, 10),
        km: Number(parsed.vehicule.kilometrage_actuel) || 0,
        note: 'Relevé importé'
      }
    ];
  }
  saveAppData(parsed);
  return parsed;
}
