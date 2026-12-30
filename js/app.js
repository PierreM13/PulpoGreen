const SEASONS = ['Printemps', 'Été', 'Automne', 'Hiver'];

const state = {
  plants: [],
  works: [],
  paths: [],
  zones: [],
  mode: null,
  pickedPosition: null,
  draftPath: [],
  draftZone: [],
  currentPlantId: null,
  pendingPlantPhoto: null,
  pendingWorkPhoto: null,
  pickReturnToPlantDialog: false,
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

function setMode(mode, hint) {
  state.mode = mode;
  $('btn-cancel-mode').hidden = !mode;
  $('btn-draw-path').textContent = mode === 'path' ? 'Enregistrer le chemin' : 'Tracer un chemin';
  $('btn-draw-zone').textContent = mode === 'zone' ? 'Enregistrer la zone' : 'Définir une zone';
  const hintEl = $('mode-hint');
  hintEl.hidden = !hint;
  hintEl.textContent = hint || '';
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
    marker.on('click', () => showPlantDetail(plant.id));
  }
  for (const path of state.paths) {
    const line = L.polyline(path.points, { color: '#8a5a2b', weight: 4 }).addTo(pathLayer);
    line.bindPopup(esc(path.name));
  }
}

function renderPlantList() {
  const filter = $('filter-season').value;
  const plants = filter
    ? state.plants.filter((p) => (p.seasons || []).includes(filter))
    : state.plants;
  const list = $('plant-list');
  list.innerHTML = '';
  if (plants.length === 0) {
    const li = document.createElement('li');
    li.textContent = filter ? `Aucune plante en saison « ${filter} ».` : 'Aucune plante pour le moment.';
    list.appendChild(li);
    return;
  }
  for (const plant of plants) {
    const zone = state.zones.find((z) => z.id === plant.zoneId);
    const li = document.createElement('li');
    li.innerHTML = `
      ${plant.photo ? `<img src="${plant.photo}" alt="">` : ''}
      <span><strong>${esc(plant.name)}</strong>${plant.species ? `<br><small>${esc(plant.species)}</small>` : ''}${zone ? `<br><small>Zone : ${esc(zone.name)}</small>` : ''}</span>`;
    li.addEventListener('click', () => {
      if (plant.lat != null && plant.lng != null) {
        map.setView([plant.lat, plant.lng], Math.max(map.getZoom(), 16));
      }
      showPlantDetail(plant.id);
    });
    list.appendChild(li);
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
    label.textContent = `${zone.name} (${count} plante${count > 1 ? 's' : ''})`;
    label.addEventListener('click', () => {
      map.fitBounds(L.polygon(zone.points).getBounds());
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

function showPlantDetail(plantId) {
  const plant = state.plants.find((p) => p.id === plantId);
  if (!plant) return;
  state.currentPlantId = plantId;
  const zone = state.zones.find((z) => z.id === plant.zoneId);
  const works = state.works
    .filter((w) => w.plantId === plantId)
    .sort((a, b) => b.date.localeCompare(a.date));
  const detail = $('plant-detail');
  detail.innerHTML = `
    <p><button type="button" id="detail-close">Fermer</button></p>
    <h2>${esc(plant.name)}</h2>
    ${plant.species ? `<p><em>${esc(plant.species)}</em></p>` : ''}
    ${plant.photo ? `<img class="detail-photo" src="${plant.photo}" alt="Photo de ${esc(plant.name)}">` : ''}
    ${plant.lat != null && plant.lng != null ? `<p><small>Position : ${plant.lat.toFixed(5)}, ${plant.lng.toFixed(5)}</small></p>` : '<p><small>Position : non définie</small></p>'}
    ${zone ? `<p>Zone : <strong>${esc(zone.name)}</strong></p>` : ''}
    ${(plant.seasons || []).length > 0 ? `<p>Saisons : ${plant.seasons.map(esc).join(', ')}</p>` : ''}
    <div class="dialog-actions">
      <button type="button" id="detail-add-work">Ajouter un entretien</button>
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
    </div>`;
  detail.hidden = false;
  $('detail-close').addEventListener('click', () => {
    detail.hidden = true;
    state.currentPlantId = null;
  });
  $('detail-add-work').addEventListener('click', openWorkDialog);
  $('detail-delete').addEventListener('click', () => deletePlant(plant));
}

async function deletePlant(plant) {
  if (!confirm(`Supprimer « ${plant.name} » et tout son historique ?`)) return;
  const works = await PulpoDB.getByIndex('works', 'plantId', plant.id);
  for (const work of works) {
    await PulpoDB.remove('works', work.id);
  }
  await PulpoDB.remove('plants', plant.id);
  if (state.currentPlantId === plant.id) {
    $('plant-detail').hidden = true;
    state.currentPlantId = null;
  }
  await loadData();
}

async function deleteZone(zone) {
  if (!confirm(`Supprimer la zone « ${zone.name} » ? Les plantes rattachées seront conservées sans zone.`)) return;
  await PulpoDB.remove('zones', zone.id);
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
  renderPlantList();
  renderZoneList();
  renderPathList();
}

function openPlantDialog() {
  $('plant-form').reset();
  $('plant-photo-preview').hidden = true;
  state.pendingPlantPhoto = null;
  state.pickedPosition = null;
  $('plant-position').textContent = 'Non définie (facultatif)';
  $('plant-zone').innerHTML = '<option value="">Aucune zone</option>'
    + state.zones.map((z) => `<option value="${z.id}">${esc(z.name)}</option>`).join('');
  $('plant-dialog').showModal();
}

function pickPlantPositionOnMap() {
  state.pickReturnToPlantDialog = true;
  $('plant-dialog').close();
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

function startPath() {
  state.draftPath = [];
  draftLayer.clearLayers();
  setMode('path', 'Cliquez sur la carte pour ajouter des points, puis « Enregistrer le chemin »');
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

function startZone() {
  state.draftZone = [];
  draftLayer.clearLayers();
  setMode('zone', 'Cliquez sur la carte pour définir les sommets, puis « Enregistrer la zone »');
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
  const plant = {
    id: crypto.randomUUID(),
    name: $('plant-name').value.trim(),
    species: $('plant-species').value.trim(),
    zoneId: $('plant-zone').value || null,
    seasons: [...$('plant-form').querySelectorAll('input[name="plant-seasons"]:checked')].map((c) => c.value),
    lat: state.pickedPosition ? state.pickedPosition[0] : null,
    lng: state.pickedPosition ? state.pickedPosition[1] : null,
    photo: state.pendingPlantPhoto,
    createdAt: new Date().toISOString(),
  };
  await PulpoDB.put('plants', plant);
  $('plant-dialog').close();
  cancelMode();
  await loadData();
  showPlantDetail(plant.id);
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
  showPlantDetail(state.currentPlantId);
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
  $('zone-dialog').close();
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
  $('path-dialog').close();
  cancelMode();
  await loadData();
}

function bindEvents() {
  $('btn-geolocate').addEventListener('click', () => {
    locateMe(([lat, lng]) => {
      meLayer.clearLayers();
      L.marker([lat, lng]).addTo(meLayer).bindPopup('Vous êtes ici').openPopup();
      map.setView([lat, lng], 17);
    });
  });

  $('btn-add-plant').addEventListener('click', openPlantDialog);
  $('btn-plant-my-position').addEventListener('click', () => {
    locateMe(([lat, lng]) => {
      state.pickedPosition = [lat, lng];
      $('plant-position').textContent = `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
      map.setView([lat, lng], 17);
    });
  });

  $('btn-plant-pick-map').addEventListener('click', pickPlantPositionOnMap);

  $('btn-draw-zone').addEventListener('click', () => {
    if (state.mode === 'zone') finishZone();
    else startZone();
  });
  $('btn-draw-path').addEventListener('click', () => {
    if (state.mode === 'path') finishPath();
    else startPath();
  });
  $('btn-cancel-mode').addEventListener('click', () => {
    if (state.mode === 'plant' && state.pickReturnToPlantDialog) {
      state.pickReturnToPlantDialog = false;
      setMode(null);
      $('plant-dialog').showModal();
    } else {
      cancelMode();
    }
  });

  $('plant-photo').addEventListener('change', async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    state.pendingPlantPhoto = await readPhoto(file);
    $('plant-photo-preview').src = state.pendingPlantPhoto;
    $('plant-photo-preview').hidden = false;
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

  $('filter-season').addEventListener('change', renderPlantList);

  $('plant-form').addEventListener('submit', savePlant);
  $('work-form').addEventListener('submit', saveWork);
  $('zone-form').addEventListener('submit', saveZone);
  $('path-form').addEventListener('submit', savePath);

  map.on('click', (event) => {
    const latlng = [event.latlng.lat, event.latlng.lng];
    if (state.mode === 'plant') {
      state.pickedPosition = latlng;
      state.pickReturnToPlantDialog = false;
      $('plant-position').textContent = `${latlng[0].toFixed(5)}, ${latlng[1].toFixed(5)}`;
      setMode(null);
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
