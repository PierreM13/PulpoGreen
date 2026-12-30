const SEASONS = ['Printemps', 'Été', 'Automne', 'Hiver'];

const state = {
  plants: [],
  works: [],
  paths: [],
  zones: [],
  view: 'plants',
  mode: null,
  pickedPosition: null,
  draftPath: [],
  draftZone: [],
  currentPlantId: null,
  editingPlantId: null,
  pendingPlantPhoto: null,
  pendingWorkPhoto: null,
  pickReturnToPlantDialog: false,
  drawReturnToList: false,
  mapInitialized: false,
};

const map = L.map('map').setView([46.6, 2.4], 6);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 19,
  attribution: '&copy; contributeurs OpenStreetMap',
}).addTo(map);

const zoneLayer = L.layerGroup().addTo(map);
const plantLayer = L.layerGroup().addTo(map);
const pathLayer = L.layerGroup().addTo(map);
const draftLayer = L.layerGroup().addTo(map);
const meLayer = L.layerGroup().addTo(map);

const $ = (id) => document.getElementById(id);

const LAST_ZONE_KEY = 'pulpogreen:lastZoneId';

function getLastZoneId() {
  return localStorage.getItem(LAST_ZONE_KEY);
}

function setLastZoneId(id) {
  localStorage.setItem(LAST_ZONE_KEY, id);
}

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[c]);
}

function formatDate(iso) {
  if (!iso) return '';
  return new Date(iso + (iso.length === 10 ? 'T00:00:00' : '')).toLocaleDateString('fr-FR');
}

function seasonOfDate(iso) {
  const month = new Date(`${iso}T00:00:00`).getMonth();
  if (month >= 2 && month <= 4) return 'Printemps';
  if (month >= 5 && month <= 7) return 'Été';
  if (month >= 8 && month <= 10) return 'Automne';
  return 'Hiver';
}

function readPhoto(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, 1024 / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = reject;
      img.src = reader.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function showView(view) {
  state.view = view;
  $('view-plants').hidden = view !== 'plants';
  $('view-manage').hidden = view !== 'manage';
  $('view-map').hidden = view !== 'map';
  $('main-menu').hidden = true;
  if (view === 'map') {
    map.invalidateSize();
    if (!state.mapInitialized) {
      state.mapInitialized = true;
      const zone = state.zones.find((z) => z.id === getLastZoneId());
      if (zone) {
        map.fitBounds(L.polygon(zone.points).getBounds(), { padding: [20, 20], maxZoom: 18 });
      }
    }
  }
}

function setMode(mode, hint) {
  state.mode = mode;
  $('btn-cancel-mode').hidden = !mode;
  $('btn-finish-draw').hidden = !(mode === 'path' || mode === 'zone');
  const hintEl = $('mode-hint');
  hintEl.hidden = !hint;
  $('mode-hint-text').textContent = hint || '';
  map.getContainer().style.cursor = mode ? 'crosshair' : '';
}

function renderMap() {
  zoneLayer.clearLayers();
  plantLayer.clearLayers();
  pathLayer.clearLayers();
  for (const zone of state.zones) {
    const polygon = L.polygon(zone.points, {
      color: '#2d5a27',
      weight: 2,
      fillColor: '#4a7c3f',
      fillOpacity: 0.15,
    }).addTo(zoneLayer);
    polygon.bindPopup(`<strong>${esc(zone.name)}</strong>`);
  }
  for (const plant of state.plants) {
    if (plant.lat == null || plant.lng == null) continue;
    const marker = L.marker([plant.lat, plant.lng]).addTo(plantLayer);
    marker.bindPopup(`<strong>${esc(plant.name)}</strong>${plant.species ? `<br>${esc(plant.species)}` : ''}`);
    marker.on('click', () => openPlantDetail(plant.id));
  }
  for (const path of state.paths) {
    const line = L.polyline(path.points, { color: '#8a5a2b', weight: 4 }).addTo(pathLayer);
    line.bindPopup(esc(path.name));
  }
}

function renderZoneList() {
  const list = $('zone-list');
  list.innerHTML = '';
  if (state.zones.length === 0) {
    const li = document.createElement('li');
    li.textContent = 'Aucune zone pour le moment.';
    list.appendChild(li);
    return;
  }
  for (const zone of state.zones) {
    const count = state.plants.filter((p) => p.zoneId === zone.id).length;
    const li = document.createElement('li');
    const label = document.createElement('span');
    label.textContent = `${zone.name} — ${count} plante${count > 1 ? 's' : ''}`;
    label.addEventListener('click', () => {
      setLastZoneId(zone.id);
      showView('map');
      map.fitBounds(L.polygon(zone.points).getBounds(), { padding: [20, 20], maxZoom: 18 });
    });
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'item-actions';
    remove.textContent = 'Supprimer';
    remove.addEventListener('click', () => deleteZone(zone));
    li.append(label, remove);
    list.appendChild(li);
  }
}

function renderZoneFilter() {
  const select = $('filter-zone');
  const current = select.value;
  select.innerHTML = '<option value="">Toutes les zones</option>'
    + state.zones.map((z) => `<option value="${z.id}">${esc(z.name)}</option>`).join('')
    + '<option value="none">Sans zone</option>';
  select.value = [...select.options].some((o) => o.value === current) ? current : '';
}

function renderPlants() {
  const zoneFilter = $('filter-zone').value;
  const seasonFilter = $('filter-season').value;
  const plants = state.plants.filter((p) => {
    if (seasonFilter && !(p.seasons || []).includes(seasonFilter)) return false;
    if (zoneFilter === 'none') return !state.zones.some((z) => z.id === p.zoneId);
    if (zoneFilter && p.zoneId !== zoneFilter) return false;
    return true;
  });
  const list = $('plant-list');
  list.innerHTML = '';
  if (plants.length === 0) {
    const li = document.createElement('li');
    li.textContent = state.plants.length === 0
      ? 'Aucune plante pour le moment.'
      : 'Aucune plante ne correspond aux filtres.';
    list.appendChild(li);
    return;
  }
  for (const plant of plants) {
    const zone = state.zones.find((z) => z.id === plant.zoneId);
    const li = document.createElement('li');
    li.innerHTML = `
      ${plant.photo ? `<img src="${plant.photo}" alt="">` : ''}
      <span><strong>${esc(plant.name)}</strong>${plant.species ? `<br><small>${esc(plant.species)}</small>` : ''}${zone ? `<br><small>Zone : ${esc(zone.name)}</small>` : ''}</span>`;
    li.addEventListener('click', () => openPlantDetail(plant.id));
    list.appendChild(li);
  }
}

function renderPathList() {
  const list = $('path-list');
  list.innerHTML = '';
  if (state.paths.length === 0) {
    const li = document.createElement('li');
    li.textContent = 'Aucun chemin pour le moment.';
    list.appendChild(li);
    return;
  }
  for (const path of state.paths) {
    const li = document.createElement('li');
    const label = document.createElement('span');
    label.textContent = `${path.name} (${path.points.length} points)`;
    label.addEventListener('click', () => {
      showView('map');
      map.fitBounds(L.polyline(path.points).getBounds());
    });
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'item-actions';
    remove.textContent = 'Supprimer';
    remove.addEventListener('click', async () => {
      if (!confirm(`Supprimer le chemin « ${path.name} » ?`)) return;
      await PulpoDB.remove('paths', path.id);
      await loadData();
    });
    li.append(label, remove);
    list.appendChild(li);
  }
}

function openPlantDetail(plantId) {
  const plant = state.plants.find((p) => p.id === plantId);
  if (!plant) return;
  state.currentPlantId = plantId;
  const zone = state.zones.find((z) => z.id === plant.zoneId);
  const works = state.works
    .filter((w) => w.plantId === plantId)
    .sort((a, b) => b.date.localeCompare(a.date));
  const content = $('plant-detail-content');
  content.innerHTML = `
    <h2>${esc(plant.name)}</h2>
    ${plant.species ? `<p><em>${esc(plant.species)}</em></p>` : ''}
    ${plant.photo ? `<img class="detail-photo" src="${plant.photo}" alt="Photo de ${esc(plant.name)}">` : ''}
    <p>${zone ? `Zone : <strong>${esc(zone.name)}</strong>` : 'Sans zone'}</p>
    ${(plant.seasons || []).length > 0 ? `<p>Saisons : ${plant.seasons.map(esc).join(', ')}</p>` : ''}
    <p><small>Position : ${plant.lat != null && plant.lng != null ? `${plant.lat.toFixed(5)}, ${plant.lng.toFixed(5)}` : 'non définie'}</small></p>
    <div class="dialog-actions">
      <button type="button" id="detail-add-work">Ajouter un entretien</button>
      <button type="button" id="detail-edit">Modifier</button>
      <button type="button" id="detail-delete" class="danger">Supprimer</button>
    </div>
    <h3>Historique des travaux</h3>
    <div id="work-list">
      ${works.length === 0 ? '<p>Aucun entretien enregistré.</p>' : works.map((w) => `
        <div class="work-item">
          <strong>${esc(w.type)}</strong> — ${formatDate(w.date)} (${esc(w.season || seasonOfDate(w.date))})
          ${w.note ? `<br>${esc(w.note)}` : ''}
          ${w.photo ? `<img src="${w.photo}" alt="Photo : ${esc(w.type)}">` : ''}
        </div>`).join('')}
    </div>
    <div class="dialog-actions">
      <button type="button" id="detail-close">Fermer</button>
    </div>`;
  $('plant-detail-dialog').showModal();
  $('detail-close').addEventListener('click', () => $('plant-detail-dialog').close());
  $('detail-add-work').addEventListener('click', () => {
    $('plant-detail-dialog').close();
    openWorkDialog();
  });
  $('detail-edit').addEventListener('click', () => {
    $('plant-detail-dialog').close();
    openPlantDialog(plant);
  });
  $('detail-delete').addEventListener('click', () => deletePlant(plant));
}

async function deletePlant(plant) {
  if (!confirm(`Supprimer « ${plant.name} » et tout son historique ?`)) return;
  const works = await PulpoDB.getByIndex('works', 'plantId', plant.id);
  for (const work of works) {
    await PulpoDB.remove('works', work.id);
  }
  await PulpoDB.remove('plants', plant.id);
  $('plant-detail-dialog').close();
  state.currentPlantId = null;
  await loadData();
}

async function deleteZone(zone) {
  if (!confirm(`Supprimer la zone « ${zone.name} » ? Les plantes rattachées seront conservées sans zone.`)) return;
  await PulpoDB.remove('zones', zone.id);
  if (getLastZoneId() === zone.id) localStorage.removeItem(LAST_ZONE_KEY);
  for (const plant of state.plants.filter((p) => p.zoneId === zone.id)) {
    plant.zoneId = null;
    await PulpoDB.put('plants', plant);
  }
  await loadData();
}

async function loadData() {
  state.plants = await PulpoDB.getAll('plants');
  state.works = await PulpoDB.getAll('works');
  state.paths = await PulpoDB.getAll('paths');
  state.zones = await PulpoDB.getAll('zones');
  renderMap();
  renderZoneList();
  renderZoneFilter();
  renderPlants();
  renderPathList();
}

function updatePlantPhotoPreview() {
  const preview = $('plant-photo-preview');
  preview.hidden = !state.pendingPlantPhoto;
  if (state.pendingPlantPhoto) preview.src = state.pendingPlantPhoto;
  $('btn-remove-plant-photo').hidden = !state.pendingPlantPhoto;
}

function updatePlantPositionLabel() {
  $('plant-position').textContent = state.pickedPosition
    ? `${state.pickedPosition[0].toFixed(5)}, ${state.pickedPosition[1].toFixed(5)}`
    : 'Non définie (facultatif)';
}

function openPlantDialog(plant = null) {
  $('plant-form').reset();
  state.editingPlantId = plant ? plant.id : null;
  state.pendingPlantPhoto = plant && plant.photo ? plant.photo : null;
  state.pickedPosition = plant && plant.lat != null && plant.lng != null ? [plant.lat, plant.lng] : null;
  $('plant-dialog-title').textContent = plant ? 'Modifier la plante' : 'Nouvelle plante';
  $('plant-name').value = plant ? plant.name : '';
  $('plant-species').value = plant ? plant.species || '' : '';
  $('plant-zone').innerHTML = '<option value="">Sans zone</option>'
    + state.zones.map((z) => `<option value="${z.id}">${esc(z.name)}</option>`).join('');
  $('plant-zone').value = plant && plant.zoneId ? plant.zoneId : '';
  for (const checkbox of $('plant-form').querySelectorAll('input[name="plant-seasons"]')) {
    checkbox.checked = plant ? (plant.seasons || []).includes(checkbox.value) : false;
  }
  updatePlantPhotoPreview();
  updatePlantPositionLabel();
  $('plant-dialog').showModal();
}

function pickPlantPositionOnMap() {
  state.pickReturnToPlantDialog = true;
  $('plant-dialog').close();
  showView('map');
  setMode('plant', 'Tapez sur la carte pour positionner la plante');
}

function openWorkDialog() {
  $('work-form').reset();
  $('work-date').valueAsDate = new Date();
  $('work-season').value = seasonOfDate($('work-date').value);
  $('work-photo-preview').hidden = true;
  state.pendingWorkPhoto = null;
  $('work-dialog').showModal();
}

function startZoneDraw() {
  state.drawReturnToList = true;
  state.draftZone = [];
  draftLayer.clearLayers();
  showView('map');
  setMode('zone', 'Tapez les sommets de la zone sur la carte, puis « Enregistrer »');
}

function startPathDraw() {
  state.drawReturnToList = true;
  state.draftPath = [];
  draftLayer.clearLayers();
  showView('map');
  setMode('path', 'Tapez les points du chemin sur la carte, puis « Enregistrer »');
}

function finishDraw() {
  if (state.mode === 'zone') finishZone();
  else if (state.mode === 'path') finishPath();
}

function finishZone() {
  if (state.draftZone.length < 3) {
    alert('Ajoutez au moins trois points sur la carte pour former une zone.');
    return;
  }
  $('zone-name').value = '';
  $('zone-dialog').showModal();
  $('zone-name').focus();
}

function finishPath() {
  if (state.draftPath.length < 2) {
    alert('Ajoutez au moins deux points sur la carte pour former un chemin.');
    return;
  }
  $('path-name').value = '';
  $('path-dialog').showModal();
  $('path-name').focus();
}

function cancelMode() {
  state.draftPath = [];
  state.draftZone = [];
  state.pickedPosition = null;
  state.pickReturnToPlantDialog = false;
  draftLayer.clearLayers();
  setMode(null);
  for (const dialog of document.querySelectorAll('dialog[open]')) {
    dialog.close();
  }
  if (state.drawReturnToList) {
    state.drawReturnToList = false;
    showView('manage');
  }
}

function locateMe(onPosition) {
  if (!navigator.geolocation) {
    alert('La géolocalisation n est pas disponible sur ce navigateur.');
    return;
  }
  navigator.geolocation.getCurrentPosition(
    (pos) => onPosition([pos.coords.latitude, pos.coords.longitude]),
    (err) => alert(`Géolocalisation impossible : ${err.message}`),
    { enableHighAccuracy: true },
  );
}

async function savePlant(event) {
  event.preventDefault();
  const existing = state.editingPlantId
    ? state.plants.find((p) => p.id === state.editingPlantId)
    : null;
  const plant = {
    id: existing ? existing.id : crypto.randomUUID(),
    name: $('plant-name').value.trim(),
    species: $('plant-species').value.trim(),
    zoneId: $('plant-zone').value || null,
    seasons: [...$('plant-form').querySelectorAll('input[name="plant-seasons"]:checked')].map((c) => c.value),
    lat: state.pickedPosition ? state.pickedPosition[0] : null,
    lng: state.pickedPosition ? state.pickedPosition[1] : null,
    photo: state.pendingPlantPhoto,
    createdAt: existing ? existing.createdAt : new Date().toISOString(),
  };
  await PulpoDB.put('plants', plant);
  if (plant.zoneId) setLastZoneId(plant.zoneId);
  state.editingPlantId = null;
  state.pickedPosition = null;
  cancelMode();
  await loadData();
  openPlantDetail(plant.id);
}

async function saveWork(event) {
  event.preventDefault();
  if (!state.currentPlantId) return;
  const work = {
    id: crypto.randomUUID(),
    plantId: state.currentPlantId,
    type: $('work-type').value,
    date: $('work-date').value,
    season: $('work-season').value,
    note: $('work-note').value.trim(),
    photo: state.pendingWorkPhoto,
    createdAt: new Date().toISOString(),
  };
  await PulpoDB.put('works', work);
  $('work-dialog').close();
  await loadData();
  openPlantDetail(state.currentPlantId);
}

async function saveZone(event) {
  event.preventDefault();
  const zone = {
    id: crypto.randomUUID(),
    name: $('zone-name').value.trim(),
    points: state.draftZone,
    createdAt: new Date().toISOString(),
  };
  await PulpoDB.put('zones', zone);
  setLastZoneId(zone.id);
  cancelMode();
  await loadData();
}

async function savePath(event) {
  event.preventDefault();
  const path = {
    id: crypto.randomUUID(),
    name: $('path-name').value.trim(),
    points: state.draftPath,
    createdAt: new Date().toISOString(),
  };
  await PulpoDB.put('paths', path);
  cancelMode();
  await loadData();
}

function bindEvents() {
  $('btn-menu').addEventListener('click', () => {
    $('main-menu').hidden = !$('main-menu').hidden;
  });
  $('menu-plants').addEventListener('click', () => showView('plants'));
  $('menu-manage').addEventListener('click', () => showView('manage'));
  $('menu-map').addEventListener('click', () => showView('map'));

  $('btn-add-plant').addEventListener('click', () => openPlantDialog());
  $('btn-add-zone').addEventListener('click', startZoneDraw);
  $('btn-add-path').addEventListener('click', startPathDraw);
  $('btn-finish-draw').addEventListener('click', finishDraw);

  $('btn-cancel-mode').addEventListener('click', () => {
    if (state.mode === 'plant' && state.pickReturnToPlantDialog) {
      state.pickReturnToPlantDialog = false;
      setMode(null);
      showView('plants');
      $('plant-dialog').showModal();
    } else {
      cancelMode();
    }
  });

  $('btn-geolocate').addEventListener('click', () => {
    locateMe(([lat, lng]) => {
      meLayer.clearLayers();
      L.marker([lat, lng]).addTo(meLayer).bindPopup('Vous êtes ici').openPopup();
      map.setView([lat, lng], 17);
    });
  });

  $('btn-plant-my-position').addEventListener('click', () => {
    locateMe(([lat, lng]) => {
      state.pickedPosition = [lat, lng];
      updatePlantPositionLabel();
    });
  });
  $('btn-plant-pick-map').addEventListener('click', pickPlantPositionOnMap);

  $('btn-remove-plant-photo').addEventListener('click', () => {
    state.pendingPlantPhoto = null;
    $('plant-photo').value = '';
    updatePlantPhotoPreview();
  });

  $('plant-photo').addEventListener('change', async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    state.pendingPlantPhoto = await readPhoto(file);
    updatePlantPhotoPreview();
  });

  $('work-photo').addEventListener('change', async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    state.pendingWorkPhoto = await readPhoto(file);
    $('work-photo-preview').src = state.pendingWorkPhoto;
    $('work-photo-preview').hidden = false;
  });

  $('work-date').addEventListener('change', () => {
    if ($('work-date').value) {
      $('work-season').value = seasonOfDate($('work-date').value);
    }
  });

  $('filter-zone').addEventListener('change', renderPlants);
  $('filter-season').addEventListener('change', renderPlants);

  $('plant-form').addEventListener('submit', savePlant);
  $('work-form').addEventListener('submit', saveWork);
  $('zone-form').addEventListener('submit', saveZone);
  $('path-form').addEventListener('submit', savePath);

  map.on('click', (event) => {
    const latlng = [event.latlng.lat, event.latlng.lng];
    if (state.mode === 'plant') {
      state.pickedPosition = latlng;
      state.pickReturnToPlantDialog = false;
      updatePlantPositionLabel();
      setMode(null);
      showView('plants');
      $('plant-dialog').showModal();
    } else if (state.mode === 'path') {
      state.draftPath.push(latlng);
      draftLayer.clearLayers();
      if (state.draftPath.length > 1) {
        L.polyline(state.draftPath, { color: '#8a5a2b', weight: 3, dashArray: '6 6' }).addTo(draftLayer);
      }
      L.circleMarker(latlng, { radius: 4, color: '#8a5a2b' }).addTo(draftLayer);
    } else if (state.mode === 'zone') {
      state.draftZone.push(latlng);
      draftLayer.clearLayers();
      if (state.draftZone.length > 2) {
        L.polygon(state.draftZone, { color: '#2d5a27', weight: 2, dashArray: '6 6', fillOpacity: 0.1 }).addTo(draftLayer);
      } else if (state.draftZone.length > 1) {
        L.polyline(state.draftZone, { color: '#2d5a27', weight: 2, dashArray: '6 6' }).addTo(draftLayer);
      }
      L.circleMarker(latlng, { radius: 4, color: '#2d5a27' }).addTo(draftLayer);
    }
  });

  for (const button of document.querySelectorAll('[data-close]')) {
    button.addEventListener('click', () => button.closest('dialog').close());
  }

  $('plant-dialog').addEventListener('close', () => {
    if (state.mode === 'plant' && !state.pickReturnToPlantDialog) setMode(null);
  });
  $('zone-dialog').addEventListener('close', () => {
    if (state.mode === 'zone') cancelMode();
  });
  $('path-dialog').addEventListener('close', () => {
    if (state.mode === 'path') cancelMode();
  });
}

document.addEventListener('DOMContentLoaded', async () => {
  await loadData();
  bindEvents();
});
