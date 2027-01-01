const MS_PER_DAY = 86400000;
const DAYS_PER_MONTH = 30.4375;

export const STATUS_META = {
  a_verifier: {
    key: 'a_verifier',
    label: 'À vérifier',
    priority: 0,
    badgeClass: 'status-verify'
  },
  imperatif: {
    key: 'imperatif',
    label: 'Impératif / Dépassé',
    priority: 1,
    badgeClass: 'status-urgent'
  },
  bientot: {
    key: 'bientot',
    label: 'À prévoir bientôt',
    priority: 2,
    badgeClass: 'status-soon'
  },
  ok: {
    key: 'ok',
    label: 'OK',
    priority: 3,
    badgeClass: 'status-ok'
  }
};

export function parseISODate(dateStr) {
  if (!dateStr) return null;
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d, 12, 0, 0, 0);
}

export function toISODate(date) {
  const d = date instanceof Date ? date : new Date(date);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function addMonths(date, months) {
  const d = new Date(date.getTime());
  const targetMonth = d.getMonth() + months;
  d.setMonth(targetMonth);
  return d;
}

export function addDays(date, days) {
  const d = new Date(date.getTime());
  d.setDate(d.getDate() + days);
  return d;
}

export function daysBetween(dateA, dateB) {
  const a = new Date(dateA.getFullYear(), dateA.getMonth(), dateA.getDate(), 12, 0, 0, 0);
  const b = new Date(dateB.getFullYear(), dateB.getMonth(), dateB.getDate(), 12, 0, 0, 0);
  return Math.round((b.getTime() - a.getTime()) / MS_PER_DAY);
}

export function formatDateFr(dateInput) {
  if (!dateInput) return '—';
  const d = dateInput instanceof Date ? dateInput : parseISODate(dateInput);
  if (!d || Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  });
}

export function formatKm(km) {
  if (km === null || km === undefined || Number.isNaN(km)) return '—';
  return `${Math.round(km).toLocaleString('fr-FR')} km`;
}

export function formatCurrency(amount) {
  if (amount === null || amount === undefined || amount === '' || Number.isNaN(Number(amount))) {
    return '—';
  }
  return Number(amount).toLocaleString('fr-FR', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 2
  });
}

/**
 * Calcule la moyenne de km/mois à partir des relevés de kilométrage enregistrés.
 * Retombe sur le rythme estimé par défaut si moins de 2 relevés ou période < 7 jours.
 */
export function calculateKmPerMonth(readings, fallbackRate = 1120) {
  if (!Array.isArray(readings) || readings.length < 2) {
    return { kmPerMonth: fallbackRate, isCalculated: false, readingCount: readings?.length || 0 };
  }

  const sorted = [...readings]
    .filter((r) => r.date && typeof r.km === 'number')
    .sort((a, b) => {
      const diff = parseISODate(a.date) - parseISODate(b.date);
      return diff !== 0 ? diff : a.km - b.km;
    });

  if (sorted.length < 2) {
    return { kmPerMonth: fallbackRate, isCalculated: false, readingCount: sorted.length };
  }

  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  const days = daysBetween(parseISODate(first.date), parseISODate(last.date));
  const deltaKm = last.km - first.km;

  if (days < 7 || deltaKm <= 0) {
    return { kmPerMonth: fallbackRate, isCalculated: false, readingCount: sorted.length };
  }

  const months = days / DAYS_PER_MONTH;
  const kmPerMonth = Math.max(1, Math.round(deltaKm / months));

  return {
    kmPerMonth,
    isCalculated: true,
    readingCount: sorted.length,
    deltaKm,
    daysSpan: days
  };
}

export function getLatestIntervention(interventions, itemId) {
  const matching = (interventions || [])
    .filter((i) => i.itemId === itemId)
    .sort((a, b) => {
      const dateDiff = parseISODate(b.date) - parseISODate(a.date);
      return dateDiff !== 0 ? dateDiff : (b.km || 0) - (a.km || 0);
    });
  return matching[0] || null;
}

/**
 * Évalue le statut d'un élément du plan d'entretien selon le double critère (km ET temps).
 */
export function evaluateItemStatus(item, vehicule, interventions, kmPerMonth, todayInput = new Date()) {
  const today = new Date(todayInput.getFullYear(), todayInput.getMonth(), todayInput.getDate(), 12, 0, 0, 0);
  const currentKm = Number(vehicule.kilometrage_actuel) || 0;
  const lastIntervention = getLatestIntervention(interventions, item.id);

  // 4e statut : "À vérifier" si statut initial inconnu et aucune intervention enregistrée
  if (item.statut_initial === 'inconnu' && !lastIntervention) {
    return {
      item,
      status: STATUS_META.a_verifier,
      lastIntervention: null,
      nextKm: null,
      kmRemaining: null,
      dateCalendaire: null,
      dateEstimeeKm: null,
      dateEcheanceEstimee: null,
      daysRemaining: null,
      critereDeclencheur: 'inconnu',
      isBaseline: false
    };
  }

  // Cas spécial Contrôle Technique (ou échéance forcée sans intervention postérieure)
  if (item.id === 'ct' || item.echeance_forcee) {
    let dateCalendaire = null;
    if (lastIntervention) {
      dateCalendaire = addMonths(parseISODate(lastIntervention.date), item.freq_mois || 24);
    } else {
      dateCalendaire = parseISODate(item.echeance_forcee || vehicule.echeance_ct);
    }

    const daysRemaining = dateCalendaire ? daysBetween(today, dateCalendaire) : null;
    let status = STATUS_META.ok;
    if (daysRemaining !== null) {
      if (daysRemaining <= 0) {
        status = STATUS_META.imperatif;
      } else if (daysRemaining < 60) {
        status = STATUS_META.bientot;
      }
    }

    return {
      item,
      status,
      lastIntervention,
      nextKm: null,
      kmRemaining: null,
      dateCalendaire,
      dateEstimeeKm: null,
      dateEcheanceEstimee: dateCalendaire,
      daysRemaining,
      critereDeclencheur: 'temps',
      isBaseline: !lastIntervention
    };
  }

  // Référence : dernière intervention ou relevé initial du véhicule
  const refDate = lastIntervention
    ? parseISODate(lastIntervention.date)
    : parseISODate(vehicule.date_dernier_releve_initial || vehicule.date_dernier_releve);
  const refKm = lastIntervention
    ? Number(lastIntervention.km)
    : Number(vehicule.kilometrage_actuel_initial ?? 0);

  // Critère kilométrique
  let nextKm = null;
  let kmRemaining = null;
  let dateEstimeeKm = null;

  if (item.freq_km) {
    nextKm = refKm + item.freq_km;
    kmRemaining = nextKm - currentKm;
    if (kmPerMonth > 0) {
      const daysToKm = Math.round((kmRemaining / kmPerMonth) * DAYS_PER_MONTH);
      dateEstimeeKm = addDays(today, daysToKm);
    }
  }

  // Critère calendaire
  let dateCalendaire = null;
  let daysCalendaire = null;
  if (item.freq_mois && refDate) {
    dateCalendaire = addMonths(refDate, item.freq_mois);
    daysCalendaire = daysBetween(today, dateCalendaire);
  }

  // Date estimée la plus proche entre date calendaire et date estimée par le kilométrage
  let dateEcheanceEstimee = null;
  let critereDeclencheur = null;

  if (dateCalendaire && dateEstimeeKm) {
    if (dateEstimeeKm.getTime() <= dateCalendaire.getTime()) {
      dateEcheanceEstimee = dateEstimeeKm;
      critereDeclencheur = 'km';
    } else {
      dateEcheanceEstimee = dateCalendaire;
      critereDeclencheur = 'temps';
    }
  } else if (dateCalendaire) {
    dateEcheanceEstimee = dateCalendaire;
    critereDeclencheur = 'temps';
  } else if (dateEstimeeKm) {
    dateEcheanceEstimee = dateEstimeeKm;
    critereDeclencheur = 'km';
  }

  const daysRemaining = dateEcheanceEstimee ? daysBetween(today, dateEcheanceEstimee) : null;

  // Détermination du statut (le premier terme atteint déclenche l'alerte)
  let status = STATUS_META.ok;
  const kmOverdue = kmRemaining !== null && kmRemaining <= 0;
  const timeOverdue = daysCalendaire !== null && daysCalendaire <= 0;
  const kmSoon = kmRemaining !== null && kmRemaining < 2000;
  const timeSoon = daysCalendaire !== null && daysCalendaire < 60;

  if (kmOverdue || timeOverdue) {
    status = STATUS_META.imperatif;
  } else if (kmSoon || timeSoon) {
    status = STATUS_META.bientot;
  }

  return {
    item,
    status,
    lastIntervention,
    nextKm,
    kmRemaining,
    dateCalendaire,
    dateEstimeeKm,
    dateEcheanceEstimee,
    daysRemaining,
    daysCalendaire,
    critereDeclencheur,
    isBaseline: !lastIntervention
  };
}

export function sortEvaluatedItems(evaluatedList) {
  return [...evaluatedList].sort((a, b) => {
    const pDiff = a.status.priority - b.status.priority;
    if (pDiff !== 0) return pDiff;

    const aDays = a.daysRemaining ?? Number.MAX_SAFE_INTEGER;
    const bDays = b.daysRemaining ?? Number.MAX_SAFE_INTEGER;
    if (aDays !== bDays) return aDays - bDays;

    const aKm = a.kmRemaining ?? Number.MAX_SAFE_INTEGER;
    const bKm = b.kmRemaining ?? Number.MAX_SAFE_INTEGER;
    return aKm - bKm;
  });
}
