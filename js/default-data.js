export const DEFAULT_DATA = {
  version: 1,
  vehicule: {
    marque: 'FIAT',
    modele: '500L 1.4 16V 95',
    immatriculation: 'AA-000-AA',
    vin: 'NON-RENSEIGNE',
    premiere_mise_en_circulation: '2017-01-01',
    carburant: 'Essence (SP95 / E5 / E10)',
    kilometrage_actuel: 50000,
    date_dernier_releve: '2025-01-01',
    rythme_km_mois_estime: 1000,
    echeance_ct: '2027-01-01'
  },
  plan_entretien: [
    {
      id: 'vidange',
      nom: 'Vidange huile moteur + filtre',
      categorie: 'periodique',
      criticite: 'imperatif',
      freq_km: 15000,
      freq_mois: 12,
      statut_initial: 'suivi'
    },
    {
      id: 'filtre_habitacle',
      nom: 'Filtre habitacle / pollen',
      categorie: 'periodique',
      criticite: 'recommande',
      freq_km: 20000,
      freq_mois: 12,
      statut_initial: 'suivi'
    },
    {
      id: 'filtre_air',
      nom: 'Filtre à air moteur',
      categorie: 'periodique',
      criticite: 'recommande',
      freq_km: 30000,
      freq_mois: 24,
      statut_initial: 'suivi'
    },
    {
      id: 'filtre_carburant',
      nom: 'Filtre à carburant',
      categorie: 'periodique',
      criticite: 'recommande',
      freq_km: 60000,
      freq_mois: 48,
      statut_initial: 'suivi',
      note_alerte: 'Selon montage (crépine immergée ou filtre externe)'
    },
    {
      id: 'bougies',
      nom: "Bougies d'allumage",
      categorie: 'periodique',
      criticite: 'imperatif',
      freq_km: 30000,
      freq_mois: 48,
      statut_initial: 'inconnu',
      note_alerte: 'Aucune facture trouvée — à vérifier ou remplacer'
    },
    {
      id: 'liquide_frein',
      nom: 'Liquide de frein',
      categorie: 'periodique',
      criticite: 'imperatif',
      freq_km: 60000,
      freq_mois: 24,
      statut_initial: 'inconnu',
      note_alerte: 'Aucune facture trouvée — à vérifier (purge recommandée tous les 2 ans)'
    },
    {
      id: 'liquide_refroidissement',
      nom: 'Liquide de refroidissement',
      categorie: 'periodique',
      criticite: 'recommande',
      freq_km: 100000,
      freq_mois: 48,
      statut_initial: 'suivi'
    },
    {
      id: 'distribution',
      nom: 'Kit distribution + courroie',
      categorie: 'periodique',
      criticite: 'imperatif',
      freq_km: 120000,
      freq_mois: 60,
      statut_initial: 'suivi'
    },
    {
      id: 'pneus_av',
      nom: 'Pneus avant (AV)',
      categorie: 'usure',
      criticite: 'recommande',
      freq_km: 40000,
      freq_mois: 60,
      statut_initial: 'suivi'
    },
    {
      id: 'pneus_ar',
      nom: 'Pneus arrière (AR)',
      categorie: 'usure',
      criticite: 'recommande',
      freq_km: 55000,
      freq_mois: 60,
      statut_initial: 'suivi'
    },
    {
      id: 'plaquettes',
      nom: 'Plaquettes de frein',
      categorie: 'usure',
      criticite: 'imperatif',
      freq_km: 40000,
      freq_mois: 48,
      statut_initial: 'suivi'
    },
    {
      id: 'echappement',
      nom: 'Échappement',
      categorie: 'usure',
      criticite: 'recommande',
      freq_km: 100000,
      freq_mois: 72,
      statut_initial: 'suivi'
    },
    {
      id: 'recharge_clim',
      nom: 'Recharge climatisation',
      categorie: 'usure',
      criticite: 'recommande',
      freq_km: null,
      freq_mois: 24,
      statut_initial: 'suivi'
    },
    {
      id: 'ct',
      nom: 'Contrôle technique',
      categorie: 'ct',
      criticite: 'imperatif',
      freq_km: null,
      freq_mois: 24,
      echeance_forcee: '2027-01-01',
      statut_initial: 'suivi'
    }
  ],
  releves_kilometrage: [
    {
      id: 'rel-initial',
      date: '2025-01-01',
      km: 50000,
      note: 'Relevé initial du véhicule'
    }
  ],
  interventions: []
};
