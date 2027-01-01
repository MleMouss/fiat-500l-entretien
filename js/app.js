import {
  calculateKmPerMonth,
  evaluateItemStatus,
  formatCurrency,
  formatDateFr,
  formatKm,
  sortEvaluatedItems,
  STATUS_META,
  toISODate
} from './maintenance-engine.js';
import {
  exportDataAsJson,
  loadAppData,
  resetAppData,
  saveAppData,
  validateAndImportJson
} from './storage.js';

let appData = loadAppData();
let activeCategory = 'all';
let activeStatusFilter = 'all';
let deferredInstallPrompt = null;

const CATEGORY_LABELS = {
  periodique: 'Entretien périodique',
  usure: "Pièce d'usure",
  ct: 'Contrôle technique'
};

const els = {
  headerVehicleName: document.getElementById('header-vehicle-name'),
  headerPlate: document.getElementById('header-plate'),
  headerDateToday: document.getElementById('header-date-today'),
  btnInstallPwa: document.getElementById('btn-install-pwa'),
  btnQuickAddAny: document.getElementById('btn-quick-add-any'),
  navTabs: document.querySelectorAll('.nav-tab'),
  tabPanels: document.querySelectorAll('.tab-panel'),

  displayCurrentKm: document.getElementById('display-current-km'),
  displayLastReadingDate: document.getElementById('display-last-reading-date'),
  displayKmPerMonth: document.getElementById('display-km-per-month'),
  badgeRateSource: document.getElementById('badge-rate-source'),
  formQuickKm: document.getElementById('form-quick-km'),
  inputQuickKm: document.getElementById('input-quick-km'),
  inputQuickKmDate: document.getElementById('input-quick-km-date'),

  ctAlertBanner: document.getElementById('ct-alert-banner'),
  statusSummaryGrid: document.getElementById('status-summary-grid'),
  categoryFilters: document.getElementById('category-filters'),
  activeStatusFilterBar: document.getElementById('active-status-filter-bar'),
  maintenanceList: document.getElementById('maintenance-list'),

  historyStats: document.getElementById('history-stats'),
  filterHistoryItem: document.getElementById('filter-history-item'),
  filterHistoryMode: document.getElementById('filter-history-mode'),
  historyList: document.getElementById('history-list'),
  readingsList: document.getElementById('readings-list'),

  vehicleSpecs: document.getElementById('vehicle-specs'),
  btnToggleEditVehicle: document.getElementById('btn-toggle-edit-vehicle'),
  formEditVehicle: document.getElementById('form-edit-vehicle'),
  btnCancelEditVehicle: document.getElementById('btn-cancel-edit-vehicle'),
  vehMarque: document.getElementById('veh-marque'),
  vehModele: document.getElementById('veh-modele'),
  vehPlate: document.getElementById('veh-plate'),
  vehVin: document.getElementById('veh-vin'),
  vehMec: document.getElementById('veh-mec'),
  vehCt: document.getElementById('veh-ct'),
  vehCarburant: document.getElementById('veh-carburant'),
  btnExportJson: document.getElementById('btn-export-json'),
  inputImportJson: document.getElementById('input-import-json'),
  btnResetData: document.getElementById('btn-reset-data'),
  dataFeedback: document.getElementById('data-feedback'),

  modal: document.getElementById('modal-intervention'),
  btnCloseModal: document.getElementById('btn-close-modal'),
  btnCancelModal: document.getElementById('btn-cancel-modal'),
  formIntervention: document.getElementById('form-intervention'),
  interItem: document.getElementById('inter-item'),
  interDate: document.getElementById('inter-date'),
  interKm: document.getElementById('inter-km'),
  interCost: document.getElementById('inter-cost'),
  interMode: document.getElementById('inter-mode'),
  interNote: document.getElementById('inter-note'),
  toast: document.getElementById('toast')
};

function showToast(msg) {
  els.toast.textContent = msg;
  els.toast.classList.remove('hidden');
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => els.toast.classList.add('hidden'), 3200);
}

function getToday() {
  return new Date();
}

function formatRemainingDays(days) {
  if (days === null || days === undefined) return '—';
  if (days < 0) return `Dépassé de ${Math.abs(days)} j`;
  if (days === 0) return "Aujourd'hui";
  if (days < 60) return `Dans ${days} j`;
  const months = Math.round(days / 30.4375);
  return `Dans ~${months} mois`;
}

function formatRemainingKm(km) {
  if (km === null || km === undefined) return '—';
  if (km <= 0) return `Dépassé de ${formatKm(Math.abs(km))}`;
  return `Dans ${formatKm(km)}`;
}

function renderHeader() {
  const v = appData.vehicule;
  els.headerVehicleName.textContent = `${v.marque} ${v.modele}`;
  els.headerPlate.textContent = v.immatriculation;
  els.headerDateToday.textContent = `Aujourd'hui : ${formatDateFr(getToday())}`;
}

function renderMileageSection(rateInfo) {
  const v = appData.vehicule;
  els.displayCurrentKm.textContent = formatKm(v.kilometrage_actuel);
  els.displayLastReadingDate.textContent = formatDateFr(v.date_dernier_releve);
  els.displayKmPerMonth.textContent = `${rateInfo.kmPerMonth.toLocaleString('fr-FR')} km/mois`;
  els.badgeRateSource.textContent = rateInfo.isCalculated
    ? `calculé (${rateInfo.readingCount} relevés)`
    : 'estimé';
  els.inputQuickKm.value = v.kilometrage_actuel;
  els.inputQuickKmDate.value = toISODate(getToday());
}

function renderCTBanner(evaluatedCT) {
  if (!evaluatedCT) {
    els.ctAlertBanner.classList.add('hidden');
    return;
  }
  els.ctAlertBanner.classList.remove('hidden', 'status-urgent', 'status-soon', 'status-ok');
  els.ctAlertBanner.classList.add(evaluatedCT.status.badgeClass);

  const dueDateText = formatDateFr(evaluatedCT.dateEcheanceEstimee);
  const deltaText = formatRemainingDays(evaluatedCT.daysRemaining);

  els.ctAlertBanner.innerHTML = `
    <div>
      <div class="ct-banner-title">
        <span>Contrôle technique</span>
        <span class="status-badge ${evaluatedCT.status.badgeClass}">${evaluatedCT.status.label}</span>
      </div>
      <div class="ct-banner-sub">
        Échéance : <strong>${dueDateText}</strong> (${deltaText})
        ${evaluatedCT.lastIntervention ? `• Dernier CT : ${formatDateFr(evaluatedCT.lastIntervention.date)}` : ''}
      </div>
    </div>
    <button class="btn btn-primary btn-sm" data-open-modal="ct" type="button">
      + Enregistrer CT
    </button>
  `;
}

function renderStatusSummary(evaluatedAll) {
  const counts = {
    a_verifier: 0,
    imperatif: 0,
    bientot: 0,
    ok: 0
  };
  for (const ev of evaluatedAll) {
    counts[ev.status.key] = (counts[ev.status.key] || 0) + 1;
  }

  const order = ['a_verifier', 'imperatif', 'bientot', 'ok'];
  els.statusSummaryGrid.innerHTML = order
    .map((key) => {
      const meta = STATUS_META[key];
      const activeClass = activeStatusFilter === key ? 'active' : '';
      return `
        <button class="summary-chip ${meta.badgeClass} ${activeClass}" data-status-filter="${key}" type="button">
          <div class="summary-chip-count">${counts[key]}</div>
          <div class="summary-chip-label">${meta.label}</div>
        </button>
      `;
    })
    .join('');
}

function renderMaintenanceCards(sortedItems) {
  const filtered = sortedItems.filter((ev) => {
    const catOk = activeCategory === 'all' || ev.item.categorie === activeCategory;
    const statusOk = activeStatusFilter === 'all' || ev.status.key === activeStatusFilter;
    return catOk && statusOk;
  });

  if (activeStatusFilter !== 'all') {
    const label = STATUS_META[activeStatusFilter]?.label || activeStatusFilter;
    els.activeStatusFilterBar.innerHTML = `
      <button class="pill active" id="btn-clear-status-filter" type="button">
        Filtre : ${label} &times;
      </button>
    `;
  } else {
    els.activeStatusFilterBar.innerHTML = '';
  }

  if (filtered.length === 0) {
    els.maintenanceList.innerHTML = `
      <div class="card">
        <p class="muted" style="margin:0;">Aucune opération ne correspond à ce filtre.</p>
      </div>
    `;
    return;
  }

  els.maintenanceList.innerHTML = filtered
    .map((ev) => {
      const { item, status, lastIntervention } = ev;
      const catLabel = CATEGORY_LABELS[item.categorie] || 'Entretien';
      const freqParts = [];
      if (item.freq_km) freqParts.push(formatKm(item.freq_km));
      if (item.freq_mois) freqParts.push(`${item.freq_mois} mois`);

      const noteHtml =
        item.note_alerte && status.key === 'a_verifier'
          ? `<div class="alert-note">${item.note_alerte}</div>`
          : '';

      const kmMetric = item.freq_km
        ? `<div>
             <div class="metric-label">Kilométrage</div>
             <div class="metric-value">${status.key === 'a_verifier' ? 'À vérifier' : formatRemainingKm(ev.kmRemaining)}</div>
             <div class="metric-label">${ev.nextKm ? `Cible : ${formatKm(ev.nextKm)}` : ''}</div>
           </div>`
        : `<div>
             <div class="metric-label">Kilométrage</div>
             <div class="metric-value">Selon temps</div>
           </div>`;

      const dateMetric = `
        <div>
          <div class="metric-label">Prochaine échéance estimée</div>
          <div class="metric-value">${status.key === 'a_verifier' ? 'Inconnue' : formatDateFr(ev.dateEcheanceEstimee)}</div>
          <div class="metric-label">
            ${
              status.key === 'a_verifier'
                ? 'Aucune facture'
                : `${formatRemainingDays(ev.daysRemaining)}${ev.critereDeclencheur ? ` (${ev.critereDeclencheur})` : ''}`
            }
          </div>
        </div>
      `;

      const lastText = lastIntervention
        ? `Dernier : ${formatDateFr(lastIntervention.date)} (${formatKm(lastIntervention.km)})`
        : status.key === 'a_verifier'
          ? 'Aucun historique enregistré'
          : item.id === 'ct'
            ? 'Échéance initiale importée'
            : `Référence : ${formatDateFr(appData.vehicule.date_dernier_releve_initial || appData.vehicule.date_dernier_releve)}`;

      return `
        <article class="maint-card ${status.badgeClass}">
          <div>
            <div class="maint-top">
              <div>
                <h3 class="maint-title">${item.nom}</h3>
                <div class="maint-cat">${catLabel} • Tous les ${freqParts.join(' ou ')}</div>
              </div>
              <span class="status-badge ${status.badgeClass}">${status.label}</span>
            </div>
            ${noteHtml ? `<div style="margin-top:10px;">${noteHtml}</div>` : ''}
          </div>

          <div class="maint-metrics">
            ${kmMetric}
            ${dateMetric}
          </div>

          <div class="maint-footer">
            <span>${lastText}</span>
            <button class="btn btn-primary btn-sm" data-open-modal="${item.id}" type="button">
              + Enregistrer
            </button>
          </div>
        </article>
      `;
    })
    .join('');
}

function renderHistory() {
  const interventions = [...(appData.interventions || [])].sort(
    (a, b) => new Date(b.date) - new Date(a.date)
  );
  const totalCost = interventions.reduce((sum, i) => sum + (Number(i.cost) || 0), 0);
  const diyCount = interventions.filter((i) => i.mode === 'diy').length;
  const garageCount = interventions.filter((i) => i.mode === 'garage').length;

  els.historyStats.innerHTML = `
    <div class="stat-box">
      <div class="metric-label">Interventions</div>
      <div class="stat-box-value">${interventions.length}</div>
    </div>
    <div class="stat-box">
      <div class="metric-label">Coût total cumulé</div>
      <div class="stat-box-value">${formatCurrency(totalCost)}</div>
    </div>
    <div class="stat-box">
      <div class="metric-label">Garage / DIY</div>
      <div class="stat-box-value">${garageCount} / ${diyCount}</div>
    </div>
  `;

  const selectedItem = els.filterHistoryItem.value;
  const selectedMode = els.filterHistoryMode.value;
  const filtered = interventions.filter((i) => {
    const itemOk = selectedItem === 'all' || i.itemId === selectedItem;
    const modeOk = selectedMode === 'all' || i.mode === selectedMode;
    return itemOk && modeOk;
  });

  if (filtered.length === 0) {
    els.historyList.innerHTML = `<p class="muted" style="margin:0;">Aucune intervention enregistrée pour le moment.</p>`;
  } else {
    els.historyList.innerHTML = filtered
      .map((i) => {
        const planItem = appData.plan_entretien.find((p) => p.id === i.itemId);
        const title = planItem ? planItem.nom : i.itemId;
        return `
          <div class="history-row">
            <div class="history-row-main">
              <strong>${title}</strong>
              <span class="history-row-meta">
                ${formatDateFr(i.date)} • ${formatKm(i.km)}
                ${i.note ? `• ${i.note}` : ''}
              </span>
            </div>
            <div class="history-row-right">
              <span class="mode-chip ${i.mode === 'diy' ? 'diy' : ''}">
                ${i.mode === 'diy' ? 'DIY' : 'Garage'}
              </span>
              <strong>${formatCurrency(i.cost)}</strong>
              <button class="btn btn-secondary btn-sm" data-delete-inter="${i.id}" type="button" title="Supprimer">
                Suppr.
              </button>
            </div>
          </div>
        `;
      })
      .join('');
  }

  const readings = [...(appData.releves_kilometrage || [])].sort(
    (a, b) => new Date(b.date) - new Date(a.date)
  );
  els.readingsList.innerHTML = readings
    .map(
      (r, idx) => `
      <div class="reading-row">
        <div>
          <strong>${formatKm(r.km)}</strong>
          <span class="history-row-meta"> — ${formatDateFr(r.date)}${r.note ? ` (${r.note})` : ''}</span>
        </div>
        ${
          readings.length > 1 && idx < readings.length
            ? `<button class="btn btn-secondary btn-sm" data-delete-reading="${r.id}" type="button">Suppr.</button>`
            : ''
        }
      </div>
    `
    )
    .join('');
}

function renderVehicleSpecs() {
  const v = appData.vehicule;
  const specs = [
    ['Marque', v.marque],
    ['Modèle', v.modele],
    ['Immatriculation', v.immatriculation],
    ['VIN', v.vin],
    ['1re mise en circulation', formatDateFr(v.premiere_mise_en_circulation)],
    ['Carburant', v.carburant],
    ['Kilométrage actuel', formatKm(v.kilometrage_actuel)],
    ['Échéance Contrôle Technique', formatDateFr(v.echeance_ct)]
  ];

  els.vehicleSpecs.innerHTML = specs
    .map(
      ([label, val]) => `
      <div>
        <dt>${label}</dt>
        <dd>${val || '—'}</dd>
      </div>
    `
    )
    .join('');
}

function populateItemSelects() {
  const optionsHtml = appData.plan_entretien
    .map((item) => `<option value="${item.id}">${item.nom}</option>`)
    .join('');
  els.interItem.innerHTML = optionsHtml;

  const currentVal = els.filterHistoryItem.value || 'all';
  els.filterHistoryItem.innerHTML = `<option value="all">Toutes les opérations</option>${optionsHtml}`;
  els.filterHistoryItem.value = currentVal;
}

function renderAll() {
  const today = getToday();
  const rateInfo = calculateKmPerMonth(
    appData.releves_kilometrage,
    appData.vehicule.rythme_km_mois_estime || 1120
  );

  const evaluatedAll = appData.plan_entretien.map((item) =>
    evaluateItemStatus(item, appData.vehicule, appData.interventions, rateInfo.kmPerMonth, today)
  );
  const sorted = sortEvaluatedItems(evaluatedAll);
  const ctEvaluated = evaluatedAll.find((e) => e.item.id === 'ct');

  renderHeader();
  renderMileageSection(rateInfo);
  renderCTBanner(ctEvaluated);
  renderStatusSummary(evaluatedAll);
  renderMaintenanceCards(sorted);
  populateItemSelects();
  renderHistory();
  renderVehicleSpecs();
}

function openInterventionModal(itemId = null) {
  els.interDate.value = toISODate(getToday());
  els.interKm.value = appData.vehicule.kilometrage_actuel;
  els.interCost.value = '';
  els.interMode.value = 'garage';
  els.interNote.value = '';
  if (itemId) {
    els.interItem.value = itemId;
  }
  els.modal.classList.remove('hidden');
}

function closeInterventionModal() {
  els.modal.classList.add('hidden');
}

function addMileageReading(km, dateStr, note = 'Relevé saisi') {
  if (!Number.isFinite(km) || km < 0) return;
  appData.releves_kilometrage.push({
    id: `rel-${Date.now()}`,
    date: dateStr,
    km,
    note
  });

  if (km >= appData.vehicule.kilometrage_actuel) {
    appData.vehicule.kilometrage_actuel = km;
    appData.vehicule.date_dernier_releve = dateStr;
  }
}

// Event Listeners
els.navTabs.forEach((tab) => {
  tab.addEventListener('click', () => {
    const target = tab.dataset.tab;
    els.navTabs.forEach((t) => t.classList.toggle('active', t === tab));
    els.tabPanels.forEach((p) => p.classList.toggle('active', p.id === `tab-${target}`));
  });
});

els.formQuickKm.addEventListener('submit', (e) => {
  e.preventDefault();
  const km = Number(els.inputQuickKm.value);
  const dateStr = els.inputQuickKmDate.value || toISODate(getToday());
  if (!Number.isFinite(km) || km < 0) {
    showToast('Kilométrage invalide');
    return;
  }
  addMileageReading(km, dateStr, 'Mise à jour rapide');
  saveAppData(appData);
  renderAll();
  showToast(`Kilométrage mis à jour : ${formatKm(km)}`);
});

els.categoryFilters.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-category]');
  if (!btn) return;
  activeCategory = btn.dataset.category;
  els.categoryFilters.querySelectorAll('.pill').forEach((p) => p.classList.toggle('active', p === btn));
  renderAll();
});

els.statusSummaryGrid.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-status-filter]');
  if (!btn) return;
  const key = btn.dataset.statusFilter;
  activeStatusFilter = activeStatusFilter === key ? 'all' : key;
  renderAll();
});

els.activeStatusFilterBar.addEventListener('click', (e) => {
  if (e.target.id === 'btn-clear-status-filter') {
    activeStatusFilter = 'all';
    renderAll();
  }
});

document.addEventListener('click', (e) => {
  const openBtn = e.target.closest('[data-open-modal]');
  if (openBtn) {
    openInterventionModal(openBtn.dataset.openModal);
  }
});

els.btnQuickAddAny.addEventListener('click', () => openInterventionModal());
els.btnCloseModal.addEventListener('click', closeInterventionModal);
els.btnCancelModal.addEventListener('click', closeInterventionModal);
els.modal.addEventListener('click', (e) => {
  if (e.target === els.modal) closeInterventionModal();
});

els.formIntervention.addEventListener('submit', (e) => {
  e.preventDefault();
  const itemId = els.interItem.value;
  const dateStr = els.interDate.value;
  const km = Number(els.interKm.value);
  const cost = els.interCost.value === '' ? null : Number(els.interCost.value);
  const mode = els.interMode.value;
  const note = els.interNote.value.trim();

  appData.interventions.push({
    id: `int-${Date.now()}`,
    itemId,
    date: dateStr,
    km,
    cost,
    mode,
    note
  });

  if (km > appData.vehicule.kilometrage_actuel) {
    addMileageReading(km, dateStr, 'Intervention enregistrée');
  }

  if (itemId === 'ct') {
    const dt = new Date(`${dateStr}T12:00:00`);
    dt.setMonth(dt.getMonth() + 24);
    appData.vehicule.echeance_ct = toISODate(dt);
  }

  saveAppData(appData);
  closeInterventionModal();
  renderAll();
  showToast('Intervention enregistrée');
});

els.filterHistoryItem.addEventListener('change', renderHistory);
els.filterHistoryMode.addEventListener('change', renderHistory);

els.historyList.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-delete-inter]');
  if (!btn) return;
  const id = btn.dataset.deleteInter;
  appData.interventions = appData.interventions.filter((i) => i.id !== id);
  saveAppData(appData);
  renderAll();
  showToast('Intervention supprimée');
});

els.readingsList.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-delete-reading]');
  if (!btn) return;
  const id = btn.dataset.deleteReading;
  if (appData.releves_kilometrage.length <= 1) return;
  appData.releves_kilometrage = appData.releves_kilometrage.filter((r) => r.id !== id);
  const latest = [...appData.releves_kilometrage].sort((a, b) => new Date(b.date) - new Date(a.date))[0];
  if (latest) {
    appData.vehicule.kilometrage_actuel = latest.km;
    appData.vehicule.date_dernier_releve = latest.date;
  }
  saveAppData(appData);
  renderAll();
  showToast('Relevé supprimé');
});

els.btnExportJson.addEventListener('click', () => {
  exportDataAsJson(appData);
  els.dataFeedback.textContent = 'Export JSON téléchargé.';
});

els.inputImportJson.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    const text = await file.text();
    appData = validateAndImportJson(text);
    renderAll();
    els.dataFeedback.textContent = 'Données importées avec succès.';
    showToast('Données importées');
  } catch (err) {
    els.dataFeedback.textContent = `Erreur d'import : ${err.message}`;
  } finally {
    e.target.value = '';
  }
});

els.btnResetData.addEventListener('click', () => {
  if (!confirm('Réinitialiser toutes les données aux valeurs initiales du véhicule ?')) return;
  appData = resetAppData();
  renderAll();
  els.dataFeedback.textContent = 'Données réinitialisées.';
  showToast('Données réinitialisées');
});

els.btnToggleEditVehicle.addEventListener('click', () => {
  const v = appData.vehicule;
  els.vehMarque.value = v.marque || '';
  els.vehModele.value = v.modele || '';
  els.vehPlate.value = v.immatriculation || '';
  els.vehVin.value = v.vin || '';
  els.vehMec.value = v.premiere_mise_en_circulation || '';
  els.vehCt.value = v.echeance_ct || '';
  els.vehCarburant.value = v.carburant || '';
  els.formEditVehicle.classList.toggle('hidden');
});

els.btnCancelEditVehicle.addEventListener('click', () => {
  els.formEditVehicle.classList.add('hidden');
});

els.formEditVehicle.addEventListener('submit', (e) => {
  e.preventDefault();
  appData.vehicule.marque = els.vehMarque.value.trim() || 'FIAT';
  appData.vehicule.modele = els.vehModele.value.trim() || '500L';
  appData.vehicule.immatriculation = els.vehPlate.value.trim() || 'AA-000-AA';
  appData.vehicule.vin = els.vehVin.value.trim() || 'NON-RENSEIGNE';
  appData.vehicule.premiere_mise_en_circulation = els.vehMec.value;
  appData.vehicule.echeance_ct = els.vehCt.value;
  appData.vehicule.carburant = els.vehCarburant.value.trim();

  const ctPlan = appData.plan_entretien.find((p) => p.id === 'ct');
  if (ctPlan && els.vehCt.value) {
    ctPlan.echeance_forcee = els.vehCt.value;
  }

  saveAppData(appData);
  els.formEditVehicle.classList.add('hidden');
  renderAll();
  showToast('Informations du véhicule enregistrées localement');
});

// PWA Install & Service Worker
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
  els.btnInstallPwa.classList.remove('hidden');
});

els.btnInstallPwa.addEventListener('click', async () => {
  if (!deferredInstallPrompt) return;
  deferredInstallPrompt.prompt();
  await deferredInstallPrompt.userChoice;
  deferredInstallPrompt = null;
  els.btnInstallPwa.classList.add('hidden');
});

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch((err) => {
      console.warn('Service worker registration failed:', err);
    });
  });
}

renderAll();
