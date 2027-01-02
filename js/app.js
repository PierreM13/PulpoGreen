const DEFAULT_OPTYPES = ['Arrosage', 'Taille', 'Binage', 'Bouillie bordelaise', 'Plantation', 'Récolte', 'Traitement', 'Autre'];
const SEED_KEY = 'pulpogreen:seedV3';
const MEDITERRANEAN_SPECIES = [
  { name: 'Lavande', pictogram: 'assets/species/lavande.png' },
  { name: 'Romarin', pictogram: 'assets/species/romarin.png' },
  { name: 'Thym', pictogram: 'assets/species/thym.png' },
  { name: 'Sauge', pictogram: 'assets/species/sauge.png' },
  { name: 'Olivier', pictogram: 'assets/species/olivier.png' },
  { name: 'Figuier', pictogram: 'assets/species/figuier.png' },
  { name: 'Grenadier', pictogram: 'assets/species/grenadier.png' },
  { name: 'Oranger', pictogram: 'assets/species/oranger.png' },
  { name: 'Citronnier', pictogram: 'assets/species/citronnier.png' },
  { name: 'Myrte', pictogram: 'assets/species/myrte.png' },
  { name: 'Laurier', pictogram: 'assets/species/laurier.png' },
  { name: 'Chêne vert', pictogram: 'assets/species/chene-vert.png' },
  { name: "Pin d'Alep", pictogram: 'assets/species/pin-dalep.png' },
  { name: 'Ciste', pictogram: 'assets/species/ciste.png' },
  { name: 'Jasmin', pictogram: 'assets/species/jasmin.png' },
  { name: 'Bougainviller', pictogram: 'assets/species/bougainviller.png' },
  { name: 'Agave', pictogram: 'assets/species/agave.png' },
  { name: 'Fenouil', pictogram: 'assets/species/fenouil.png' },
  { name: 'Artichaut', pictogram: 'assets/species/artichaut.png' },
  { name: 'Mûrier', pictogram: 'assets/species/murier.png' },
];
const LAST_ZONE_KEY = 'pulpogreen:lastZoneId';
const GROUP_BY_KEY = 'pulpogreen:groupBy';

const state = {
  plants: [],
  works: [],
  paths: [],
  zones: [],
  optypes: [],
  species: [],
  plans: [],
  planDraft: null,
  view: 'operations',
  mode: null,
  pickedPosition: null,
  draftPath: [],
  draftZone: [],
  geoEdit: null,
  currentPlantId: null,
  editingPlantId: null,
  pendingPlantPhoto: null,
  pickReturnToPlantDialog: false,
  pickPreviousPosition: null,
  drawReturnToList: false,
  mapInitialized: false,
};

const map = L.map('map', { maxZoom: 24 }).setView([46.6, 2.4], 6);

const BASEMAP_KEY = 'pulpogreen:basemap';
const VISIBLE_PLAN_KEY = 'pulpogreen:visiblePlan';
const REF_ZOOM = 18;

const osmLayer = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 24,
  maxNativeZoom: 19,
  attribution: '&copy; contributeurs OpenStreetMap',
});
const aerialLayer = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
  maxZoom: 24,
  maxNativeZoom: 19,
  attribution: 'Fond aerial : Esri, Maxar, Earthstar Geographics',
});

function getBasemap() {
  return localStorage.getItem(BASEMAP_KEY) === 'aerial' ? 'aerial' : 'plan';
}

function applyBasemap() {
  const aerial = getBasemap() === 'aerial';
  map.removeLayer(osmLayer);
  map.removeLayer(aerialLayer);
  (aerial ? aerialLayer : osmLayer).addTo(map);
  $('btn-basemap').textContent = aerial ? '🗺 Plan' : '🛰 Photo aérienne';
}

const zoneLayer = L.layerGroup().addTo(map);
const plantLayer = L.layerGroup().addTo(map);
const pathLayer = L.layerGroup().addTo(map);
const draftLayer = L.layerGroup().addTo(map);
const meLayer = L.layerGroup().addTo(map);

const $ = (id) => document.getElementById(id);

function getLastZoneId() {
  return localStorage.getItem(LAST_ZONE_KEY);
}

function setLastZoneId(id) {
  localStorage.setItem(LAST_ZONE_KEY, id);
}

function getGroupBy() {
  return localStorage.getItem(GROUP_BY_KEY) || 'month';
}

function setGroupBy(value) {
  localStorage.setItem(GROUP_BY_KEY, value);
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

function monthLabel(iso) {
  return new Date(`${iso}T00:00:00`).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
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

function readPictogram(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, 128 / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/png'));
      };
      img.onerror = reject;
      img.src = reader.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function fitSimilarity(pixels, projected) {
  const n = pixels.length;
  if (n < 2) throw new Error('Au moins deux points de recalage sont nécessaires');
  let pxBar = 0;
  let pyBar = 0;
  let qxBar = 0;
  let qyBar = 0;
  for (let i = 0; i < n; i++) {
    pxBar += pixels[i].x;
    pyBar += pixels[i].y;
    qxBar += projected[i].x;
    qyBar += projected[i].y;
  }
  pxBar /= n;
  pyBar /= n;
  qxBar /= n;
  qyBar /= n;
  let A = 0;
  let B = 0;
  let D = 0;
  for (let i = 0; i < n; i++) {
    const px = pixels[i].x - pxBar;
    const py = pixels[i].y - pyBar;
    const qx = projected[i].x - qxBar;
    const qy = projected[i].y - qyBar;
    A += px * qx + py * qy;
    B += px * qy - py * qx;
    D += px * px + py * py;
  }
  if (D === 0) throw new Error('Points de recalage dégénérés');
  const sc = A / D;
  const ss = B / D;
  return {
    sc,
    ss,
    tx: qxBar - (sc * pxBar - ss * pyBar),
    ty: qyBar - (ss * pxBar + sc * pyBar),
  };
}

function applyTransform(t, px, py) {
  return { x: t.sc * px - t.ss * py + t.tx, y: t.ss * px + t.sc * py + t.ty };
}

function readPlanImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, 2048 / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        const isPng = file.type === 'image/png';
        resolve({
          dataUrl: canvas.toDataURL(isPng ? 'image/png' : 'image/jpeg', 0.9),
          width: canvas.width,
          height: canvas.height,
        });
      };
      img.onerror = reject;
      img.src = reader.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

const planOverlay = {
  img: null,
  transform: null,
  width: 0,
  height: 0,
  show(plan) {
    this.hide();
    const img = document.createElement('img');
    img.src = plan.image;
    img.width = plan.width;
    img.height = plan.height;
    img.style.position = 'absolute';
    img.style.left = '0';
    img.style.top = '0';
    img.style.transformOrigin = '0 0';
    img.style.pointerEvents = 'none';
    map.getPanes().overlayPane.appendChild(img);
    this.img = img;
    this.transform = plan.transform;
    this.width = plan.width;
    this.height = plan.height;
    this.update();
  },
  hide() {
    if (this.img) this.img.remove();
    this.img = null;
    this.transform = null;
  },
  update() {
    if (!this.img || !this.transform) return;
    const t = this.transform;
    const corner = (px, py) => {
      const q = applyTransform(t, px, py);
      return map.latLngToLayerPoint(map.unproject(L.point(q.x, q.y), REF_ZOOM));
    };
    const s00 = corner(0, 0);
    const s10 = corner(this.width, 0);
    const s01 = corner(0, this.height);
    const a = (s10.x - s00.x) / this.width;
    const b = (s10.y - s00.y) / this.width;
    const c = (s01.x - s00.x) / this.height;
    const d = (s01.y - s00.y) / this.height;
    this.img.style.transform = `matrix(${a},${b},${c},${d},${s00.x},${s00.y})`;
  },
};

map.on('move zoom resize viewreset moveend zoomend', () => planOverlay.update());

let planViewerScale = 1;

const pickMarker = {
  marker: null,
  show(latlng, onDrag) {
    this.hide();
    const marker = L.marker(latlng, {
      draggable: true,
      icon: L.divIcon({ className: 'pick-marker', iconSize: [16, 16], iconAnchor: [8, 8] }),
    }).addTo(map);
    marker.on('drag', () => onDrag(marker.getLatLng()));
    marker.on('dragend', () => onDrag(marker.getLatLng()));
    this.marker = marker;
  },
  hide() {
    if (this.marker) {
      map.removeLayer(this.marker);
      this.marker = null;
    }
  },
};

function showView(view) {
  state.view = view;
  $('view-operations').hidden = view !== 'operations';
  $('view-plants').hidden = view !== 'plants';
  $('view-manage').hidden = view !== 'manage';
  $('view-ref').hidden = view !== 'ref';
  $('view-backup').hidden = view !== 'backup';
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
  $('btn-finish-draw').hidden = !(mode === 'path' || mode === 'zone' || mode === 'geo-edit');
  $('btn-add-node').hidden = mode !== 'geo-edit';
  const hintEl = $('mode-hint');
  hintEl.hidden = !hint;
  $('mode-hint-text').textContent = hint || '';
  map.getContainer().style.cursor = mode ? 'crosshair' : '';
  $('plan-panel').classList.toggle('picking', mode === 'plan');
  $('btn-pick-validate').hidden = true;
}

function speciesOf(plant) {
  return state.species.find((s) => s.id === plant.speciesId)
    || state.species.find((s) => s.name === plant.species);
}

const OP_TYPE_ICONS = {
  Arrosage: '💧',
  Taille: '✂️',
  Binage: '⛏️',
  'Bouillie bordelaise': '🧪',
  Plantation: '🌱',
  Récolte: '🧺',
  Traitement: '🧪',
  Autre: '🔧',
};

function opIcon(type) {
  return OP_TYPE_ICONS[type] || '🔧';
}

function pictoImg(src, size) {
  return `<img class="picto" style="width:${size}px;height:${size}px" src="${src}" alt="">`;
}

function pictoEmoji(emoji, size) {
  return `<span class="picto-emoji" style="font-size:${Math.round(size * 0.6)}px">${emoji}</span>`;
}

function plantPictoHtml(plant, size) {
  if (plant && plant.photo) return pictoImg(plant.photo, size);
  const sp = plant ? speciesOf(plant) : null;
  if (sp && sp.pictogram) return pictoImg(sp.pictogram, size);
  return pictoEmoji('🌿', size);
}

function zonePictoHtml(zone, size) {
  if (zone && zone.photo) return pictoImg(zone.photo, size);
  return pictoEmoji('📐', size);
}

function pathPictoHtml(size) {
  return pictoEmoji('🛤️', size);
}

function planPictoHtml(size) {
  return pictoEmoji('🗺️', size);
}

function dialogHeaderHtml(pictoHtml, titleHtml, closeId = null) {
  const picto = pictoHtml ? `<span class="dialog-picto">${pictoHtml}</span>` : '';
  const close = closeId
    ? `<button type="button" id="${closeId}" class="dialog-close-x" aria-label="Fermer">✕</button>`
    : '';
  return `<div class="dialog-header">${picto}<div class="dialog-title">${titleHtml}</div>${close}</div>`;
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
    const sp = speciesOf(plant);
    const options = {};
    if (sp && sp.pictogram) {
      options.icon = L.icon({ iconUrl: sp.pictogram, iconSize: [36, 36], iconAnchor: [18, 36] });
    }
    const marker = L.marker([plant.lat, plant.lng], options).addTo(plantLayer);
    marker.bindPopup(`<strong>${esc(plant.name)}</strong>${plant.species ? `<br>${esc(plant.species)}` : ''}`);
    marker.on('click', () => openPlantDetail(plant.id));
  }
  for (const path of state.paths) {
    const line = L.polyline(path.points, { color: '#8a5a2b', weight: 4 }).addTo(pathLayer);
    line.bindPopup(esc(path.name));
  }
}

const FILTER_LABELS = {
  'filter-op-zone': 'Zone',
  'filter-op-season': 'Saison',
  'filter-op-month': 'Mois',
  'filter-op-year': 'Année',
};

function updateFilterStates() {
  let anyActive = false;
  for (const [id, label] of Object.entries(FILTER_LABELS)) {
    const select = $(id);
    const active = select.value !== '';
    anyActive = anyActive || active;
    select.classList.toggle('active', active);
    select.title = active
      ? `${label} : ${select.options[select.selectedIndex].textContent}`
      : `Filtrer par ${label.toLowerCase()}`;
  }
  $('btn-reset-filters').hidden = !anyActive;
}

function getFilteredOperations() {
  const zoneFilter = $('filter-op-zone').value;
  const seasonFilter = $('filter-op-season').value;
  const monthFilter = $('filter-op-month').value;
  const yearFilter = $('filter-op-year').value;
  return state.works.filter((op) => {
    if (seasonFilter && seasonOfDate(op.date) !== seasonFilter) return false;
    if (monthFilter !== '' && new Date(`${op.date}T00:00:00`).getMonth() !== Number(monthFilter)) return false;
    if (yearFilter !== '' && new Date(`${op.date}T00:00:00`).getFullYear() !== Number(yearFilter)) return false;
    if (zoneFilter) {
      const plant = state.plants.find((p) => p.id === op.plantId);
      if (!plant) return false;
      if (zoneFilter === 'none') {
        if (state.zones.some((z) => z.id === plant.zoneId)) return false;
      } else if (plant.zoneId !== zoneFilter) {
        return false;
      }
    }
    return true;
  }).sort((a, b) => b.date.localeCompare(a.date));
}

function renderOperations() {
  const groupBy = getGroupBy();
  $('group-operations').value = groupBy;
  updateFilterStates();
  const container = $('operations-list');
  container.innerHTML = '';
  const ops = getFilteredOperations();
  if (ops.length === 0) {
    container.innerHTML = state.works.length === 0
      ? '<p>Aucune opération enregistrée.</p>'
      : '<p>Aucune opération ne correspond aux filtres.</p>';
    return;
  }
  const groups = new Map();
  for (const op of ops) {
    const key = groupBy === 'season'
      ? `${seasonOfDate(op.date)} ${new Date(`${op.date}T00:00:00`).getFullYear()}`
      : monthLabel(op.date);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(op);
  }
  for (const [label, groupOps] of groups) {
    const section = document.createElement('section');
    const h3 = document.createElement('h3');
    h3.textContent = label;
    const ul = document.createElement('ul');
    ul.className = 'item-list';
    for (const op of groupOps) {
      const plant = state.plants.find((p) => p.id === op.plantId);
      const li = document.createElement('li');
      if (op.done) li.classList.add('op-done');
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.checked = !!op.done;
      checkbox.className = 'op-done-checkbox';
      checkbox.title = op.done ? 'Marquer À faire' : 'Marquer Fait';
      checkbox.addEventListener('click', (event) => event.stopPropagation());
      checkbox.addEventListener('change', async () => {
        op.done = checkbox.checked;
        await PulpoDB.put('works', op);
        await loadData();
      });
      const span = document.createElement('span');
      span.innerHTML = `<span class="op-icon">${opIcon(op.type)}</span> <strong>${esc(op.type)}</strong> — ${esc(plant ? plant.name : 'Plante supprimée')}<br><small>${formatDate(op.date)}${op.note ? ` — ${esc(op.note)}` : ''}</small>`;
      li.append(checkbox, span);
      li.addEventListener('click', () => {
        if (state.plants.some((p) => p.id === op.plantId)) openPlantDetail(op.plantId);
      });
      ul.appendChild(li);
    }
    section.append(h3, ul);
    container.appendChild(section);
  }
}

function operationRows(ops) {
  const rows = [[
    'Date', 'Mois', 'Année', 'Saison', 'Type', 'Commentaire opération',
    'Plante', 'Espèce', 'Zone', 'Commentaire plante', 'Latitude', 'Longitude',
  ]];
  for (const op of ops) {
    const plant = state.plants.find((p) => p.id === op.plantId);
    const zone = plant ? state.zones.find((z) => z.id === plant.zoneId) : null;
    const d = new Date(`${op.date}T00:00:00`);
    rows.push([
      formatDate(op.date),
      d.toLocaleDateString('fr-FR', { month: 'long' }),
      d.getFullYear(),
      op.season || seasonOfDate(op.date),
      op.type,
      op.note || '',
      plant ? plant.name : '',
      plant && plant.species ? plant.species : '',
      zone ? zone.name : '',
      plant && plant.comment ? plant.comment : '',
      plant && plant.lat != null ? plant.lat : '',
      plant && plant.lng != null ? plant.lng : '',
    ]);
  }
  return rows;
}

function xmlEscape(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function colName(index) {
  let name = '';
  let i = index + 1;
  while (i > 0) {
    name = String.fromCharCode(65 + ((i - 1) % 26)) + name;
    i = Math.floor((i - 1) / 26);
  }
  return name;
}

function sheetXml(rows) {
  const xmlRows = rows.map((row, rowIndex) => {
    const cells = row.map((value, colIndex) => {
      const ref = `${colName(colIndex)}${rowIndex + 1}`;
      if (value === '' || value === null || value === undefined) {
        return `<c r="${ref}"/>`;
      }
      if (typeof value === 'number' && Number.isFinite(value)) {
        return `<c r="${ref}"><v>${value}</v></c>`;
      }
      return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${xmlEscape(value)}</t></is></c>`;
    }).join('');
    return `<row r="${rowIndex + 1}">${cells}</row>`;
  }).join('');
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${xmlRows}</sheetData></worksheet>`;
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes) {
  let crc = 0xFFFFFFFF;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC_TABLE[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8);
  }
  return (crc ^ 0xFFFFFFFF) >>> 0;
}

function zipBuild(entries) {
  const encoder = new TextEncoder();
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const { name, data } of entries) {
    const nameBytes = encoder.encode(name);
    const crc = crc32(data);
    const size = data.length;
    const local = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true);
    lv.setUint16(8, 0, true);
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0x21, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, size, true);
    lv.setUint32(22, size, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    local.set(nameBytes, 30);
    locals.push(local, data);
    const central = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(central.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0x21, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, size, true);
    cv.setUint32(24, size, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint32(42, offset, true);
    central.set(nameBytes, 46);
    centrals.push(central);
    offset += local.length + size;
  }
  const centralSize = centrals.reduce((sum, c) => sum + c.length, 0);
  const end = new Uint8Array(22);
  const ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  const result = new Uint8Array(offset + centralSize + 22);
  let pos = 0;
  for (const chunk of [...locals, ...centrals, end]) {
    result.set(chunk, pos);
    pos += chunk.length;
  }
  return result;
}

function workbookSheets(refs) {
  const allOps = [...state.works].sort((a, b) => b.date.localeCompare(a.date));
  return [
    { name: 'Vue opérations', rows: operationRows(allOps) },
    {
      name: 'Opérations',
      rows: [
        ['ID', 'PlanteID', 'Type', 'Date', 'Saison', 'Commentaire', 'Fait', 'OrigineID', 'CreéeLe'],
        ...allOps.map((op) => [op.id, op.plantId, op.type, op.date, op.season || seasonOfDate(op.date), op.note || '', op.done ? 'Oui' : 'Non', op.originId || '', op.createdAt || '']),
      ],
    },
    {
      name: 'Plantes',
      rows: [
        ['ID', 'Nom', 'EspeceID', 'Espece', 'ZoneID', 'Commentaire', 'Latitude', 'Longitude', 'Photo', 'CreéeLe'],
        ...state.plants.map((p) => [
          p.id, p.name, p.speciesId || '', p.species || '', p.zoneId || '', p.comment || '',
          p.lat ?? '', p.lng ?? '', refs ? (refs.photoRefs.get(p.id) || '') : '', p.createdAt || '',
        ]),
      ],
    },
    {
      name: 'Zones',
      rows: [
        ['ID', 'Nom', 'Points', 'Photo', 'CreéeLe'],
        ...state.zones.map((z) => [z.id, z.name, JSON.stringify(z.points), refs ? (refs.zonePhotoRefs.get(z.id) || '') : '', z.createdAt || '']),
      ],
    },
    {
      name: 'Chemins',
      rows: [
        ['ID', 'Nom', 'Points', 'CreéeLe'],
        ...state.paths.map((p) => [p.id, p.name, JSON.stringify(p.points), p.createdAt || '']),
      ],
    },
    {
      name: 'Espèces',
      rows: [
        ['ID', 'Nom', 'Picto'],
        ...state.species.map((s) => [s.id, s.name, refs ? (refs.pictoRefs.get(s.id) || '') : '']),
      ],
    },
    {
      name: 'TypesOperations',
      rows: [
        ['ID', 'Nom'],
        ...state.optypes.map((t) => [t.id, t.name]),
      ],
    },
    {
      name: 'Plans',
      rows: [
        ['ID', 'Nom', 'Largeur', 'Hauteur', 'Points', 'Transform', 'Image', 'CreéeLe'],
        ...state.plans.map((p) => [
          p.id, p.name, p.width, p.height,
          JSON.stringify(p.points),
          p.transform ? JSON.stringify(p.transform) : '',
          refs ? (refs.planRefs.get(p.id) || '') : '',
          p.createdAt || '',
        ]),
      ],
    },
  ];
}

function buildXlsxSheets(sheets) {
  const encoder = new TextEncoder();
  const xmlHeader = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  const sheetOverrides = sheets.map((s, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('');
  const sheetEls = sheets.map((s, i) => `<sheet name="${xmlEscape(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('');
  const relEls = sheets.map((s, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('');
  const files = [
    {
      name: '[Content_Types].xml',
      data: encoder.encode(`${xmlHeader}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${sheetOverrides}</Types>`),
    },
    {
      name: '_rels/.rels',
      data: encoder.encode(`${xmlHeader}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`),
    },
    {
      name: 'xl/workbook.xml',
      data: encoder.encode(`${xmlHeader}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheetEls}</sheets></workbook>`),
    },
    {
      name: 'xl/_rels/workbook.xml.rels',
      data: encoder.encode(`${xmlHeader}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${relEls}</Relationships>`),
    },
    ...sheets.map((s, i) => ({
      name: `xl/worksheets/sheet${i + 1}.xml`,
      data: encoder.encode(sheetXml(s.rows)),
    })),
  ];
  return zipBuild(files);
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function exportXlsx() {
  const blob = new Blob([buildXlsxSheets(workbookSheets(null))], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  downloadBlob(blob, `pulpogreen-donnees-${new Date().toISOString().slice(0, 10)}.xlsx`);
}

function dataUrlToBytes(dataUrl) {
  const [meta, base64] = dataUrl.split(',');
  const mime = /data:([^;]+)/.exec(meta)[1];
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return { bytes, mime };
}

function bytesToDataUrl(bytes, mime) {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return `data:${mime};base64,${btoa(binary)}`;
}

function collectMedia() {
  const media = [];
  const photoRefs = new Map();
  const pictoRefs = new Map();
  const planRefs = new Map();
  const zonePhotoRefs = new Map();
  for (const plant of state.plants) {
    if (!plant.photo) continue;
    const { bytes, mime } = dataUrlToBytes(plant.photo);
    const fileName = `${plant.id}.${mime.includes('png') ? 'png' : 'jpg'}`;
    media.push({ path: `media/photos/${fileName}`, bytes });
    photoRefs.set(plant.id, fileName);
  }
  for (const sp of state.species) {
    if (!sp.pictogram) continue;
    if (sp.pictogram.startsWith('data:')) {
      const { bytes } = dataUrlToBytes(sp.pictogram);
      const fileName = `${sp.id}.png`;
      media.push({ path: `media/pictos/${fileName}`, bytes });
      pictoRefs.set(sp.id, fileName);
    } else {
      pictoRefs.set(sp.id, sp.pictogram);
    }
  }
  for (const plan of state.plans) {
    if (!plan.image) continue;
    const { bytes, mime } = dataUrlToBytes(plan.image);
    const fileName = `${plan.id}.${mime.includes('png') ? 'png' : 'jpg'}`;
    media.push({ path: `media/plans/${fileName}`, bytes });
    planRefs.set(plan.id, fileName);
  }
  for (const zone of state.zones) {
    if (!zone.photo) continue;
    const { bytes, mime } = dataUrlToBytes(zone.photo);
    const fileName = `${zone.id}.${mime.includes('png') ? 'png' : 'jpg'}`;
    media.push({ path: `media/zone-photos/${fileName}`, bytes });
    zonePhotoRefs.set(zone.id, fileName);
  }
  return { media, photoRefs, pictoRefs, planRefs, zonePhotoRefs };
}

function buildBackupBytes() {
  const refs = collectMedia();
  const entries = [
    { name: 'pulpogreen-backup.xlsx', data: buildXlsxSheets(workbookSheets(refs)) },
    ...refs.media.map((m) => ({ name: m.path, data: m.bytes })),
  ];
  return zipBuild(entries);
}

function exportBackup() {
  const blob = new Blob([buildBackupBytes()], { type: 'application/zip' });
  downloadBlob(blob, `pulpogreen-backup-${new Date().toISOString().slice(0, 10)}.zip`);
}

function readZip(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let eocd = -1;
  for (let i = bytes.length - 22; i >= 0; i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error('Archive ZIP invalide');
  const count = view.getUint16(eocd + 10, true);
  const decoder = new TextDecoder();
  const files = new Map();
  let p = view.getUint32(eocd + 16, true);
  for (let i = 0; i < count; i++) {
    if (view.getUint32(p, true) !== 0x02014b50) throw new Error('Centrale ZIP invalide');
    const method = view.getUint16(p + 10, true);
    const compressedSize = view.getUint32(p + 20, true);
    const nameLen = view.getUint16(p + 28, true);
    const extraLen = view.getUint16(p + 30, true);
    const commentLen = view.getUint16(p + 32, true);
    const localOffset = view.getUint32(p + 42, true);
    const name = decoder.decode(bytes.subarray(p + 46, p + 46 + nameLen));
    if (method !== 0) throw new Error(`Compression non supportée : ${name}`);
    const dataStart = localOffset + 30 + view.getUint16(localOffset + 26, true) + view.getUint16(localOffset + 28, true);
    files.set(name, bytes.subarray(dataStart, dataStart + compressedSize));
    p += 46 + nameLen + extraLen + commentLen;
  }
  return files;
}

function colNameToIndex(letters) {
  let n = 0;
  for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}

function parseSheetRows(xmlText) {
  const doc = new DOMParser().parseFromString(xmlText, 'application/xml');
  const rows = [];
  for (const rowEl of doc.getElementsByTagName('row')) {
    const cells = [];
    for (const c of rowEl.getElementsByTagName('c')) {
      const colIndex = colNameToIndex(c.getAttribute('r').replace(/[0-9]/g, ''));
      const tEls = c.getElementsByTagName('t');
      const vEls = c.getElementsByTagName('v');
      cells[colIndex] = tEls.length ? tEls[0].textContent : (vEls.length ? vEls[0].textContent : '');
    }
    const row = [];
    for (let i = 0; i < cells.length; i++) row[i] = cells[i] ?? '';
    rows.push(row);
  }
  return rows;
}

function parseXlsx(xlsxBytes) {
  const files = readZip(xlsxBytes);
  const decoder = new TextDecoder();
  const wbDoc = new DOMParser().parseFromString(decoder.decode(files.get('xl/workbook.xml')), 'application/xml');
  const relsDoc = new DOMParser().parseFromString(decoder.decode(files.get('xl/_rels/workbook.xml.rels')), 'application/xml');
  const relMap = {};
  for (const rel of relsDoc.getElementsByTagName('Relationship')) {
    relMap[rel.getAttribute('Id')] = rel.getAttribute('Target');
  }
  const sheets = {};
  for (const s of wbDoc.getElementsByTagName('sheet')) {
    const target = relMap[s.getAttribute('r:id')];
    sheets[s.getAttribute('name')] = parseSheetRows(decoder.decode(files.get(`xl/${target}`)));
  }
  return sheets;
}

function rowsToObjects(rows) {
  const header = rows[0] || [];
  return rows.slice(1).map((r) => Object.fromEntries(header.map((h, i) => [h, r[i] ?? ''])));
}

async function restoreBackup(bytes) {
  const outer = readZip(bytes);
  const xlsxName = [...outer.keys()].find((n) => n.endsWith('.xlsx'));
  if (!xlsxName) throw new Error('Aucun fichier Excel dans la sauvegarde');
  const sheets = parseXlsx(outer.get(xlsxName));
  for (const name of ['Opérations', 'Plantes', 'Zones', 'Chemins', 'Espèces', 'TypesOperations', 'Plans']) {
    if (!sheets[name]) throw new Error(`Feuille manquante : ${name}`);
  }
  const mediaUrl = (path, mime) => {
    const data = outer.get(path);
    return data ? bytesToDataUrl(data, mime) : null;
  };
  const mediaMime = (fileName) => (fileName.endsWith('.png') ? 'image/png' : 'image/jpeg');
  const plants = rowsToObjects(sheets['Plantes']).map((r) => ({
    id: r['ID'],
    name: r['Nom'],
    speciesId: r['EspeceID'] || null,
    species: r['Espece'] || '',
    zoneId: r['ZoneID'] || null,
    comment: r['Commentaire'] || '',
    lat: r['Latitude'] ? Number(r['Latitude']) : null,
    lng: r['Longitude'] ? Number(r['Longitude']) : null,
    photo: r['Photo'] ? mediaUrl(`media/photos/${r['Photo']}`, mediaMime(r['Photo'])) : null,
    createdAt: r['CreéeLe'] || new Date().toISOString(),
  }));
  const works = rowsToObjects(sheets['Opérations']).map((r) => ({
    id: r['ID'],
    plantId: r['PlanteID'],
    type: r['Type'],
    date: r['Date'],
    season: r['Saison'],
    note: r['Commentaire'] || '',
    done: r['Fait'] === 'Oui',
    originId: r['OrigineID'] || null,
    createdAt: r['CreéeLe'] || new Date().toISOString(),
  }));
  const zones = rowsToObjects(sheets['Zones']).map((r) => ({
    id: r['ID'],
    name: r['Nom'],
    points: JSON.parse(r['Points']),
    photo: r['Photo'] ? mediaUrl(`media/zone-photos/${r['Photo']}`, mediaMime(r['Photo'])) : null,
    createdAt: r['CreéeLe'] || new Date().toISOString(),
  }));
  const paths = rowsToObjects(sheets['Chemins']).map((r) => ({
    id: r['ID'], name: r['Nom'], points: JSON.parse(r['Points']), createdAt: r['CreéeLe'] || new Date().toISOString(),
  }));
  const species = rowsToObjects(sheets['Espèces']).map((r) => ({
    id: r['ID'],
    name: r['Nom'],
    pictogram: r['Picto']
      ? (r['Picto'].startsWith('assets/') ? r['Picto'] : mediaUrl(`media/pictos/${r['Picto']}`, 'image/png'))
      : null,
  }));
  const optypes = rowsToObjects(sheets['TypesOperations']).map((r) => ({ id: r['ID'], name: r['Nom'] }));
  const plans = rowsToObjects(sheets['Plans']).map((r) => ({
    id: r['ID'],
    name: r['Nom'],
    width: Number(r['Largeur']),
    height: Number(r['Hauteur']),
    points: JSON.parse(r['Points']),
    transform: r['Transform'] ? JSON.parse(r['Transform']) : null,
    image: r['Image'] ? mediaUrl(`media/plans/${r['Image']}`, mediaMime(r['Image'])) : null,
    createdAt: r['CreéeLe'] || new Date().toISOString(),
  }));
  for (const store of ['plants', 'works', 'paths', 'zones', 'species', 'optypes', 'plans']) {
    for (const item of await PulpoDB.getAll(store)) {
      await PulpoDB.remove(store, item.id);
    }
  }
  for (const p of plants) await PulpoDB.put('plants', p);
  for (const w of works) await PulpoDB.put('works', w);
  for (const z of zones) await PulpoDB.put('zones', z);
  for (const p of paths) await PulpoDB.put('paths', p);
  for (const s of species) await PulpoDB.put('species', s);
  for (const t of optypes) await PulpoDB.put('optypes', t);
  for (const p of plans) await PulpoDB.put('plans', p);
  await loadData();
}

function renderZoneFilter() {
  const select = $('filter-zone');
  const current = select.value;
  select.innerHTML = '<option value="">Toutes les zones</option>'
    + state.zones.map((z) => `<option value="${z.id}">${esc(z.name)}</option>`).join('')
    + '<option value="none">Sans zone</option>';
  select.value = [...select.options].some((o) => o.value === current) ? current : '';
}

function renderOpZoneFilter() {
  const select = $('filter-op-zone');
  const current = select.value;
  select.innerHTML = '<option value="">Zone</option>'
    + state.zones.map((z) => `<option value="${z.id}">${esc(z.name)}</option>`).join('')
    + '<option value="none">Sans zone</option>';
  select.value = [...select.options].some((o) => o.value === current) ? current : '';
}

function renderOpYearFilter() {
  const select = $('filter-op-year');
  const current = select.value;
  const years = [...new Set(state.works.map((w) => new Date(`${w.date}T00:00:00`).getFullYear()))].sort((a, b) => b - a);
  select.innerHTML = '<option value="">Année</option>'
    + years.map((y) => `<option value="${y}">${y}</option>`).join('');
  select.value = [...select.options].some((o) => o.value === current) ? current : '';
}

function renderPlants() {
  const zoneFilter = $('filter-zone').value;
  const plants = state.plants.filter((p) => {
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
      : 'Aucune plante ne correspond au filtre.';
    list.appendChild(li);
    return;
  }
  for (const plant of plants) {
    const zone = state.zones.find((z) => z.id === plant.zoneId);
    const li = document.createElement('li');
    li.innerHTML = `${plantPictoHtml(plant, 40)}
      <span><strong>${esc(plant.name)}</strong>${plant.species ? `<br><small>${esc(plant.species)}</small>` : ''}${zone ? `<br><small>Zone : ${esc(zone.name)}</small>` : ''}</span>`;
    li.addEventListener('click', () => openPlantDetail(plant.id));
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
    li.innerHTML = `<span class="list-picto">${zonePictoHtml(zone, 20)}</span>`;
    const label = document.createElement('span');
    label.textContent = `${zone.name} — ${count} plante${count > 1 ? 's' : ''}`;
    label.addEventListener('click', () => {
      setLastZoneId(zone.id);
      showView('map');
      map.fitBounds(L.polygon(zone.points).getBounds(), { padding: [20, 20], maxZoom: 18 });
    });
    const photo = document.createElement('button');
    photo.type = 'button';
    photo.className = 'item-actions';
    photo.textContent = '📷 Photo';
    photo.addEventListener('click', () => openZonePhotoDialog(zone));
    const edit = document.createElement('button');
    edit.type = 'button';
    edit.className = 'item-actions';
    edit.textContent = 'Nœuds';
    edit.addEventListener('click', () => startGeoEdit('zone', zone));
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'item-actions';
    remove.textContent = 'Supprimer';
    remove.addEventListener('click', () => deleteZone(zone));
    li.append(label, photo, edit, remove);
    list.appendChild(li);
  }
}

function updateZonePhotoPreview() {
  const zone = state.zones.find((z) => z.id === state.currentZonePhotoId);
  const photo = zone ? zone.photo : null;
  $('zone-photo-preview').hidden = !photo;
  if (photo) $('zone-photo-preview').src = photo;
  $('btn-zone-photo-remove').hidden = !photo;
  $('zone-photo-header-picto').innerHTML = photo ? '' : '📐';
}

function openZonePhotoDialog(zone) {
  state.currentZonePhotoId = zone.id;
  $('zone-photo-title').textContent = `Photo — ${zone.name}`;
  updateZonePhotoPreview();
  $('zone-photo-dialog').showModal();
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
    li.innerHTML = `<span class="list-picto">${pathPictoHtml(20)}</span>`;
    const label = document.createElement('span');
    label.textContent = `${path.name} (${path.points.length} points)`;
    label.addEventListener('click', () => {
      showView('map');
      map.fitBounds(L.polyline(path.points).getBounds());
    });
    const edit = document.createElement('button');
    edit.type = 'button';
    edit.className = 'item-actions';
    edit.textContent = 'Nœuds';
    edit.addEventListener('click', () => startGeoEdit('path', path));
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'item-actions';
    remove.textContent = 'Supprimer';
    remove.addEventListener('click', async () => {
      if (!confirm(`Supprimer le chemin « ${path.name} » ?`)) return;
      await PulpoDB.remove('paths', path.id);
      await loadData();
    });
    li.append(label, edit, remove);
    list.appendChild(li);
  }
}

function renderOptypes() {
  const list = $('optype-list');
  list.innerHTML = '';
  if (state.optypes.length === 0) {
    const li = document.createElement('li');
    li.textContent = 'Aucun type d\'opération.';
    list.appendChild(li);
    return;
  }
  for (const type of state.optypes) {
    const li = document.createElement('li');
    const label = document.createElement('span');
    label.textContent = type.name;
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'item-actions';
    remove.textContent = 'Supprimer';
    remove.addEventListener('click', () => deleteOptype(type));
    li.append(label, remove);
    list.appendChild(li);
  }
}

function renderSpecies() {
  const list = $('species-list');
  list.innerHTML = '';
  if (state.species.length === 0) {
    const li = document.createElement('li');
    li.textContent = 'Aucune espèce.';
    list.appendChild(li);
    return;
  }
  for (const sp of state.species) {
    const li = document.createElement('li');
    if (sp.pictogram) {
      const img = document.createElement('img');
      img.src = sp.pictogram;
      img.alt = '';
      li.appendChild(img);
    }
    const label = document.createElement('span');
    label.textContent = sp.name;
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'item-actions';
    remove.textContent = 'Supprimer';
    remove.addEventListener('click', () => deleteSpecies(sp));
    li.append(label, remove);
    list.appendChild(li);
  }
}

function renderPlanList() {
  const list = $('plan-list');
  list.innerHTML = '';
  if (state.plans.length === 0) {
    const li = document.createElement('li');
    li.textContent = 'Aucun plan topographique.';
    list.appendChild(li);
    return;
  }
  const visibleId = localStorage.getItem(VISIBLE_PLAN_KEY);
  for (const plan of state.plans) {
    const li = document.createElement('li');
    li.innerHTML = `<span class="list-picto">${planPictoHtml(20)}</span>`;
    const label = document.createElement('span');
    label.textContent = plan.name;
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'item-actions';
    toggle.textContent = visibleId === plan.id ? 'Masquer' : 'Afficher';
    toggle.addEventListener('click', () => {
      if (localStorage.getItem(VISIBLE_PLAN_KEY) === plan.id) hidePlan();
      else showPlan(plan.id);
    });
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'item-actions';
    remove.textContent = 'Supprimer';
    remove.addEventListener('click', () => deletePlan(plan));
    li.append(label, toggle, remove);
    list.appendChild(li);
  }
}

function showPlan(planId) {
  const plan = state.plans.find((p) => p.id === planId);
  if (!plan || !plan.transform) return;
  planOverlay.show(plan);
  localStorage.setItem(VISIBLE_PLAN_KEY, planId);
  renderPlanList();
}

function hidePlan() {
  planOverlay.hide();
  localStorage.removeItem(VISIBLE_PLAN_KEY);
  renderPlanList();
}

async function deletePlan(plan) {
  if (!confirm(`Supprimer le plan « ${plan.name} » ?`)) return;
  await PulpoDB.remove('plans', plan.id);
  if (localStorage.getItem(VISIBLE_PLAN_KEY) === plan.id) hidePlan();
  await loadData();
}

function updatePlanDraftUI() {
  const draft = state.planDraft;
  const preview = $('plan-preview');
  preview.hidden = !draft;
  if (draft) preview.src = draft.dataUrl;
  const pointsList = $('plan-points');
  pointsList.innerHTML = '';
  if (draft) {
    for (let i = 0; i < draft.points.length; i++) {
      const p = draft.points[i];
      const li = document.createElement('li');
      const text = document.createElement('span');
      text.textContent = `Point ${i + 1} : image (${Math.round(p.px)}, ${Math.round(p.py)}) → carte (${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}) `;
      const recal = document.createElement('button');
      recal.type = 'button';
      recal.className = 'item-actions';
      recal.textContent = 'Recaler';
      recal.addEventListener('click', () => {
        draft.points.splice(i, 1);
        updatePlanDraftUI();
        openPlanViewer();
      });
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'item-actions';
      del.textContent = '✕';
      del.addEventListener('click', () => {
        draft.points.splice(i, 1);
        updatePlanDraftUI();
      });
      li.append(text, recal, del);
      pointsList.appendChild(li);
    }
  }
  $('btn-plan-georef').hidden = !draft || draft.points.length < 2;
  $('btn-pick-validate').hidden = !(draft && draft.pendingLatLng);
  if (!draft) {
    $('plan-hint').textContent = '';
  } else if (draft.pendingLatLng) {
    $('plan-hint').textContent = 'Glissez le marqueur puis Valider';
  } else if (draft.pendingPixel) {
    $('plan-hint').textContent = `Point ${draft.points.length + 1} : cliquez sur la carte`;
  } else if (draft.points.length >= 2) {
    $('plan-hint').textContent = 'Points calés : géoréférez, ou ajoutez/recalez un point pour affiner';
  } else {
    $('plan-hint').textContent = "Cliquez sur l image pour zoomer et choisir un point";
  }
}

async function importPlanImage(file) {
  const img = await readPlanImage(file);
  state.planDraft = {
    name: file.name,
    dataUrl: img.dataUrl,
    width: img.width,
    height: img.height,
    points: [],
    pendingPixel: null,
  };
  updatePlanDraftUI();
}

function openPlanViewer() {
  const draft = state.planDraft;
  if (!draft) return;
  if (draft.pendingLatLng) commitPlanPoint();
  $('plan-viewer-img').src = draft.dataUrl;
  $('plan-viewer').hidden = false;
  fitPlanViewer();
}

function fitPlanViewer() {
  const draft = state.planDraft;
  if (!draft) return;
  const scroll = $('plan-viewer-scroll');
  planViewerScale = Math.min(1, (scroll.clientWidth || draft.width) / draft.width);
  applyPlanViewerScale();
}

function applyPlanViewerScale() {
  const draft = state.planDraft;
  if (!draft) return;
  $('plan-viewer-img').style.width = `${draft.width * planViewerScale}px`;
}

function commitPlanPoint() {
  const draft = state.planDraft;
  if (!draft || !draft.pendingPixel || !draft.pendingLatLng) return;
  draft.points.push({
    px: draft.pendingPixel.px,
    py: draft.pendingPixel.py,
    lat: draft.pendingLatLng[0],
    lng: draft.pendingLatLng[1],
  });
  draft.pendingPixel = null;
  draft.pendingLatLng = null;
  pickMarker.hide();
}

function pickPlanPixel(event) {
  const draft = state.planDraft;
  if (!draft) return;
  const rect = $('plan-viewer-img').getBoundingClientRect();
  const px = ((event.clientX - rect.left) / rect.width) * draft.width;
  const py = ((event.clientY - rect.top) / rect.height) * draft.height;
  draft.pendingPixel = { px, py };
  $('plan-viewer').hidden = true;
  setMode('plan', `Point ${draft.points.length + 1} : cliquez sur la carte`);
  updatePlanDraftUI();
}

async function georeferenceDraft() {
  const draft = state.planDraft;
  if (!draft || draft.points.length < 2) return;
  const pixels = draft.points.map((p) => ({ x: p.px, y: p.py }));
  const projected = draft.points.map((p) => {
    const q = map.project([p.lat, p.lng], REF_ZOOM);
    return { x: q.x, y: q.y };
  });
  const transform = fitSimilarity(pixels, projected);
  const plan = {
    id: crypto.randomUUID(),
    name: draft.name,
    image: draft.dataUrl,
    width: draft.width,
    height: draft.height,
    points: draft.points,
    transform,
    createdAt: new Date().toISOString(),
  };
  await PulpoDB.put('plans', plan);
  state.planDraft = null;
  setMode(null);
  await loadData();
  updatePlanDraftUI();
  showPlan(plan.id);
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
    ${dialogHeaderHtml(plant.photo ? '' : plantPictoHtml(plant, 48), `<h2>${esc(plant.name)}</h2>${plant.species ? `<p class="dialog-subtitle">${esc(plant.species)}</p>` : ''}`, 'detail-close')}
    ${plant.photo ? `<img class="detail-photo" src="${plant.photo}" alt="Photo de ${esc(plant.name)}">` : ''}
    <div class="dialog-info">
      <p>${zone ? `Zone : <strong>${esc(zone.name)}</strong>` : 'Sans zone'}</p>
      ${plant.comment ? `<p>${esc(plant.comment)}</p>` : ''}
      <p><small>Position : ${plant.lat != null && plant.lng != null ? `${plant.lat.toFixed(5)}, ${plant.lng.toFixed(5)}` : 'non définie'}</small></p>
    </div>
    <div class="dialog-actions">
      <button type="button" id="detail-add-work">＋ Opération</button>
      <button type="button" id="detail-edit">Modifier</button>
      <button type="button" id="detail-delete" class="danger">Supprimer</button>
    </div>
    <h3>Historique des opérations</h3>
    <div id="work-list">
      ${works.length === 0 ? '<p>Aucune opération enregistrée.</p>' : works.map((w) => `
        <div class="work-item">
          <span class="op-icon">${opIcon(w.type)}</span>
          <span><strong>${esc(w.type)}</strong> — ${formatDate(w.date)} (${esc(w.season || seasonOfDate(w.date))})${w.done ? ' ✅' : ''}
          ${w.note ? `<br>${esc(w.note)}` : ''}</span>
        </div>`).join('')}
    </div>`;
  $('plant-detail-dialog').showModal();
  $('detail-close').addEventListener('click', () => $('plant-detail-dialog').close());
  $('detail-add-work').addEventListener('click', () => {
    $('plant-detail-dialog').close();
    openWorkDialog(plant);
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

async function deleteOptype(type) {
  if (!confirm(`Supprimer le type « ${type.name} » ? Les opérations existantes sont conservées.`)) return;
  await PulpoDB.remove('optypes', type.id);
  await loadData();
}

async function deleteSpecies(sp) {
  if (!confirm(`Supprimer l'espèce « ${sp.name} » ? Les plantes existantes sont conservées.`)) return;
  await PulpoDB.remove('species', sp.id);
  await loadData();
}

async function migrateReferentials() {
  if (!localStorage.getItem(SEED_KEY)) {
    if (state.optypes.length === 0) {
      for (const name of DEFAULT_OPTYPES) {
        await PulpoDB.put('optypes', { id: crypto.randomUUID(), name });
      }
    }
    const speciesNames = new Set(state.species.map((s) => s.name));
    for (const sp of MEDITERRANEAN_SPECIES) {
      if (!speciesNames.has(sp.name)) {
        await PulpoDB.put('species', { id: crypto.randomUUID(), name: sp.name, pictogram: sp.pictogram });
        speciesNames.add(sp.name);
      }
    }
    const existingNames = [...new Set(state.plants.map((p) => p.species).filter(Boolean))];
    for (const name of existingNames) {
      if (!speciesNames.has(name)) {
        await PulpoDB.put('species', { id: crypto.randomUUID(), name, pictogram: null });
        speciesNames.add(name);
      }
    }
    state.optypes = await PulpoDB.getAll('optypes');
    state.species = await PulpoDB.getAll('species');
    localStorage.setItem(SEED_KEY, '1');
  }
  for (const plant of state.plants) {
    if (!plant.speciesId && plant.species) {
      const sp = state.species.find((s) => s.name === plant.species);
      if (sp) {
        plant.speciesId = sp.id;
        await PulpoDB.put('plants', plant);
      }
    }
  }
}

async function loadData() {
  state.plants = await PulpoDB.getAll('plants');
  state.works = await PulpoDB.getAll('works');
  state.paths = await PulpoDB.getAll('paths');
  state.zones = await PulpoDB.getAll('zones');
  state.optypes = await PulpoDB.getAll('optypes');
  state.species = await PulpoDB.getAll('species');
  state.plans = await PulpoDB.getAll('plans');
  await migrateReferentials();
  renderMap();
  renderOpZoneFilter();
  renderOpYearFilter();
  renderOperations();
  renderZoneFilter();
  renderPlants();
  renderZoneList();
  renderPathList();
  renderOptypes();
  renderSpecies();
  renderPlanList();
  $('btn-duplicate-year').textContent = `⧉ → ${new Date().getFullYear() + 1}`;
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
  $('plant-dialog-picto').innerHTML = plant && plant.photo ? '' : plantPictoHtml(plant || {}, 48);
  $('plant-name').value = plant ? plant.name : '';
  let speciesOptions = '<option value="">— Espèce —</option>'
    + state.species.map((s) => `<option value="${s.id}">${esc(s.name)}</option>`).join('');
  if (plant && plant.speciesId && !state.species.some((s) => s.id === plant.speciesId)) {
    speciesOptions += `<option value="${plant.speciesId}">${esc(plant.species)}</option>`;
  }
  $('plant-species').innerHTML = speciesOptions;
  $('plant-species').value = plant && plant.speciesId ? plant.speciesId : '';
  $('plant-zone').innerHTML = '<option value="">Sans zone</option>'
    + state.zones.map((z) => `<option value="${z.id}">${esc(z.name)}</option>`).join('');
  $('plant-zone').value = plant && plant.zoneId ? plant.zoneId : '';
  $('plant-comment').value = plant && plant.comment ? plant.comment : '';
  updatePlantPhotoPreview();
  updatePlantPositionLabel();
  $('plant-dialog').showModal();
}

function pickPlantPositionOnMap() {
  state.pickReturnToPlantDialog = true;
  state.pickPreviousPosition = state.pickedPosition;
  $('plant-dialog').close();
  showView('map');
  setMode('plant', 'Tapez sur la carte');
}

function updateWorkSeasonInfo() {
  const date = $('work-date').value;
  $('work-season-info').textContent = date
    ? `Référence saisonnière : ${seasonOfDate(date)} (${monthLabel(date)})`
    : '';
}

function updateWorkDialogPicto() {
  const type = $('work-type').value;
  $('work-dialog-picto').innerHTML = pictoEmoji(opIcon(type), 48);
}

function openWorkDialog(plant = null) {
  $('work-form').reset();
  $('work-plant').innerHTML = state.plants
    .map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join('');
  const plantId = plant ? plant.id : state.currentPlantId;
  if (plantId && state.plants.some((p) => p.id === plantId)) {
    $('work-plant').value = plantId;
  }
  $('work-type').innerHTML = state.optypes
    .map((t) => `<option value="${esc(t.name)}">${esc(t.name)}</option>`).join('');
  $('work-date').valueAsDate = new Date();
  updateWorkSeasonInfo();
  updateWorkDialogPicto();
  $('work-dialog').showModal();
}

function startGeoEdit(kind, item) {
  state.drawReturnToList = true;
  state.geoEdit = {
    kind,
    id: item.id,
    points: item.points.map((p) => [p[0], p[1]]),
    markers: [],
    line: null,
  };
  showView('map');
  renderGeoEdit();
  setMode('geo-edit', 'Déplacez les nœuds');
}

function renderGeoEdit() {
  const edit = state.geoEdit;
  if (!edit) return;
  draftLayer.clearLayers();
  const style = { color: '#2d5a27', weight: 3, dashArray: '6 6', fillOpacity: 0.1 };
  edit.line = edit.kind === 'zone'
    ? L.polygon(edit.points, style).addTo(draftLayer)
    : L.polyline(edit.points, style).addTo(draftLayer);
  edit.markers = edit.points.map((latlng, i) => {
    const marker = L.marker(latlng, {
      draggable: true,
      icon: L.divIcon({ className: 'geo-node-marker', iconSize: [14, 14], iconAnchor: [8, 8] }),
    }).addTo(draftLayer);
    marker.on('drag', () => onGeoNodeDrag(i, marker));
    marker.on('dragend', () => onGeoNodeDrag(i, marker));
    return marker;
  });
}

function onGeoNodeDrag(i, marker) {
  const edit = state.geoEdit;
  if (!edit) return;
  const ll = marker.getLatLng();
  edit.points[i] = [ll.lat, ll.lng];
  if (edit.line) edit.line.setLatLngs(edit.points);
}

function clearGeoEdit() {
  state.geoEdit = null;
  draftLayer.clearLayers();
}

async function saveGeoEdit() {
  const edit = state.geoEdit;
  if (!edit) return;
  const minPoints = edit.kind === 'zone' ? 3 : 2;
  if (edit.points.length < minPoints) {
    alert(`Il faut au moins ${minPoints} nœuds.`);
    return;
  }
  const store = edit.kind === 'zone' ? 'zones' : 'paths';
  const item = state[store].find((z) => z.id === edit.id);
  if (item) {
    item.points = edit.points;
    await PulpoDB.put(store, item);
  }
  cancelMode();
  await loadData();
}

function addGeoNode() {
  const edit = state.geoEdit;
  if (!edit) return;
  const center = map.getCenter();
  edit.points.push([center.lat, center.lng]);
  renderGeoEdit();
}

function startZoneDraw() {
  state.drawReturnToList = true;
  state.draftZone = [];
  draftLayer.clearLayers();
  showView('map');
  setMode('zone', 'Tapez les sommets de la zone');
}

function startPathDraw() {
  state.drawReturnToList = true;
  state.draftPath = [];
  draftLayer.clearLayers();
  showView('map');
  setMode('path', 'Tapez les points du chemin');
}

function finishDraw() {
  if (state.mode === 'zone') finishZone();
  else if (state.mode === 'path') finishPath();
  else if (state.mode === 'geo-edit') saveGeoEdit();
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
  clearGeoEdit();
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
  const speciesId = $('plant-species').value || null;
  const sp = state.species.find((s) => s.id === speciesId);
  const plant = {
    ...(existing || {}),
    id: existing ? existing.id : crypto.randomUUID(),
    name: $('plant-name').value.trim(),
    speciesId,
    species: sp ? sp.name : (existing && existing.speciesId === speciesId ? existing.species : ''),
    zoneId: $('plant-zone').value || null,
    comment: $('plant-comment').value.trim(),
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
  const work = {
    id: crypto.randomUUID(),
    plantId: $('work-plant').value,
    type: $('work-type').value,
    date: $('work-date').value,
    season: seasonOfDate($('work-date').value),
    note: $('work-note').value.trim(),
    createdAt: new Date().toISOString(),
  };
  await PulpoDB.put('works', work);
  $('work-dialog').close();
  state.currentPlantId = work.plantId;
  await loadData();
  openPlantDetail(work.plantId);
}

async function duplicateOperationsToNextYear() {
  const currentYear = new Date().getFullYear();
  const targetYear = currentYear + 1;
  const sources = state.works.filter((w) => new Date(`${w.date}T00:00:00`).getFullYear() === currentYear);
  if (sources.length === 0) {
    alert(`Aucune opération en ${currentYear} à dupliquer.`);
    return;
  }
  const toCreate = [];
  for (const src of sources) {
    const already = state.works.some((w) => w.originId === src.id && new Date(`${w.date}T00:00:00`).getFullYear() === targetYear);
    if (already) continue;
    const d = new Date(`${src.date}T00:00:00`);
    d.setFullYear(targetYear);
    const iso = `${targetYear}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    toCreate.push({
      id: crypto.randomUUID(),
      plantId: src.plantId,
      type: src.type,
      date: iso,
      season: seasonOfDate(iso),
      note: src.note || '',
      done: false,
      originId: src.id,
      createdAt: new Date().toISOString(),
    });
  }
  if (toCreate.length === 0) {
    alert(`Les opérations de ${currentYear} sont déjà dupliquées pour ${targetYear}.`);
    return;
  }
  if (!confirm(`Dupliquer ${toCreate.length} opération(s) de ${currentYear} vers ${targetYear} (statut « À faire ») ?`)) return;
  for (const w of toCreate) {
    await PulpoDB.put('works', w);
  }
  await loadData();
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

async function addOptype(event) {
  event.preventDefault();
  const name = $('optype-name').value.trim();
  if (!name) return;
  if (state.optypes.some((t) => t.name.toLowerCase() === name.toLowerCase())) {
    alert('Ce type d\'opération existe déjà.');
    return;
  }
  await PulpoDB.put('optypes', { id: crypto.randomUUID(), name });
  $('optype-form').reset();
  await loadData();
}

async function addSpecies(event) {
  event.preventDefault();
  const name = $('species-name').value.trim();
  if (!name) return;
  if (state.species.some((s) => s.name.toLowerCase() === name.toLowerCase())) {
    alert('Cette espèce existe déjà.');
    return;
  }
  const file = $('species-pictogram').files[0];
  const pictogram = file ? await readPictogram(file) : null;
  await PulpoDB.put('species', { id: crypto.randomUUID(), name, pictogram });
  $('species-form').reset();
  await loadData();
}

function bindEvents() {
  $('btn-menu').addEventListener('click', () => {
    $('main-menu').hidden = !$('main-menu').hidden;
  });
  $('menu-operations').addEventListener('click', () => showView('operations'));
  $('menu-plants').addEventListener('click', () => showView('plants'));
  $('menu-manage').addEventListener('click', () => showView('manage'));
  $('menu-ref').addEventListener('click', () => showView('ref'));
  $('menu-backup').addEventListener('click', () => showView('backup'));
  $('menu-map').addEventListener('click', () => showView('map'));

  $('btn-add-work').addEventListener('click', () => {
    if (state.plants.length === 0) {
      alert('Ajoutez d\'abord une plante.');
      showView('plants');
      return;
    }
    openWorkDialog();
  });
  $('btn-export-xlsx').addEventListener('click', exportXlsx);
  $('btn-export-backup').addEventListener('click', exportBackup);
  $('btn-import-backup').addEventListener('click', () => $('import-backup-file').click());
  $('import-backup-file').addEventListener('change', async (event) => {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file) return;
    if (!confirm('Importer cette sauvegarde va REMPLACER toutes les données actuelles. Continuer ?')) return;
    try {
      await restoreBackup(new Uint8Array(await file.arrayBuffer()));
      alert('Sauvegarde importée avec succès.');
    } catch (e) {
      alert(`Import impossible : ${e.message}`);
    }
  });
  $('btn-add-plant').addEventListener('click', () => openPlantDialog());
  $('btn-add-zone').addEventListener('click', startZoneDraw);
  $('btn-add-path').addEventListener('click', startPathDraw);
  $('btn-finish-draw').addEventListener('click', finishDraw);
  $('btn-add-node').addEventListener('click', addGeoNode);
  $('btn-plan').addEventListener('click', () => {
    $('plan-panel').hidden = !$('plan-panel').hidden;
    renderPlanList();
    updatePlanDraftUI();
  });
  $('btn-plan-close').addEventListener('click', () => {
    if (state.mode === 'plan') {
      pickMarker.hide();
      if (state.planDraft) {
        state.planDraft.pendingPixel = null;
        state.planDraft.pendingLatLng = null;
      }
      setMode(null);
      updatePlanDraftUI();
    }
    $('plan-panel').hidden = true;
  });
  $('plan-file').addEventListener('change', async (event) => {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file) return;
    await importPlanImage(file);
  });
  $('plan-preview').addEventListener('click', openPlanViewer);
  $('plan-viewer-img').addEventListener('click', pickPlanPixel);
  $('btn-plan-zoom-in').addEventListener('click', () => {
    planViewerScale *= 1.5;
    applyPlanViewerScale();
  });
  $('btn-plan-zoom-out').addEventListener('click', () => {
    planViewerScale /= 1.5;
    applyPlanViewerScale();
  });
  $('btn-plan-zoom-reset').addEventListener('click', fitPlanViewer);
  $('btn-plan-viewer-close').addEventListener('click', () => {
    $('plan-viewer').hidden = true;
  });
  $('btn-pick-validate').addEventListener('click', () => {
    if (state.mode === 'plan') {
      commitPlanPoint();
      setMode(null);
      updatePlanDraftUI();
    } else if (state.mode === 'plant') {
      pickMarker.hide();
      setMode(null);
      showView('plants');
      updatePlantPositionLabel();
      $('plant-dialog').showModal();
    }
  });
  $('btn-plan-georef').addEventListener('click', georeferenceDraft);

  $('btn-cancel-mode').addEventListener('click', () => {
    if (state.mode === 'plan') {
      pickMarker.hide();
      if (state.planDraft) {
        state.planDraft.pendingPixel = null;
        state.planDraft.pendingLatLng = null;
      }
      setMode(null);
      updatePlanDraftUI();
    } else if (state.mode === 'plant' && state.pickReturnToPlantDialog) {
      pickMarker.hide();
      state.pickedPosition = state.pickPreviousPosition || null;
      state.pickReturnToPlantDialog = false;
      setMode(null);
      showView('plants');
      updatePlantPositionLabel();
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
  $('btn-basemap').addEventListener('click', () => {
    localStorage.setItem(BASEMAP_KEY, getBasemap() === 'aerial' ? 'plan' : 'aerial');
    applyBasemap();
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
    $('plant-photo-camera').value = '';
    $('plant-photo-gallery').value = '';
    updatePlantPhotoPreview();
  });

  const onPlantPhotoSelected = async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    state.pendingPlantPhoto = await readPhoto(file);
    event.target.value = '';
    updatePlantPhotoPreview();
  };
  $('plant-photo-camera').addEventListener('change', onPlantPhotoSelected);
  $('plant-photo-gallery').addEventListener('change', onPlantPhotoSelected);
  $('btn-plant-photo-camera').addEventListener('click', () => $('plant-photo-camera').click());
  $('btn-plant-photo-gallery').addEventListener('click', () => $('plant-photo-gallery').click());

  $('zone-photo-close').addEventListener('click', () => $('zone-photo-dialog').close());
  const onZonePhotoSelected = async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    const zone = state.zones.find((z) => z.id === state.currentZonePhotoId);
    if (!zone) return;
    zone.photo = await readPhoto(file);
    event.target.value = '';
    await PulpoDB.put('zones', zone);
    updateZonePhotoPreview();
    renderZoneList();
  };
  $('zone-photo-camera').addEventListener('change', onZonePhotoSelected);
  $('zone-photo-gallery').addEventListener('change', onZonePhotoSelected);
  $('btn-zone-photo-camera').addEventListener('click', () => $('zone-photo-camera').click());
  $('btn-zone-photo-gallery').addEventListener('click', () => $('zone-photo-gallery').click());
  $('btn-zone-photo-remove').addEventListener('click', async () => {
    const zone = state.zones.find((z) => z.id === state.currentZonePhotoId);
    if (!zone) return;
    zone.photo = null;
    await PulpoDB.put('zones', zone);
    $('zone-photo-camera').value = '';
    $('zone-photo-gallery').value = '';
    updateZonePhotoPreview();
    renderZoneList();
  });

  $('work-date').addEventListener('change', updateWorkSeasonInfo);
  $('work-type').addEventListener('change', updateWorkDialogPicto);

  $('group-operations').addEventListener('change', (event) => {
    setGroupBy(event.target.value);
    renderOperations();
  });
  $('filter-op-zone').addEventListener('change', renderOperations);
  $('filter-op-season').addEventListener('change', renderOperations);
  $('filter-op-month').addEventListener('change', renderOperations);
  $('filter-op-year').addEventListener('change', renderOperations);
  $('btn-duplicate-year').addEventListener('click', duplicateOperationsToNextYear);
  $('btn-reset-filters').addEventListener('click', () => {
    for (const id of Object.keys(FILTER_LABELS)) {
      $(id).value = '';
    }
    renderOperations();
  });
  $('filter-zone').addEventListener('change', renderPlants);

  $('plant-form').addEventListener('submit', savePlant);
  $('work-form').addEventListener('submit', saveWork);
  $('zone-form').addEventListener('submit', saveZone);
  $('path-form').addEventListener('submit', savePath);
  $('optype-form').addEventListener('submit', addOptype);
  $('species-form').addEventListener('submit', addSpecies);

  map.on('click', (event) => {
    const latlng = [event.latlng.lat, event.latlng.lng];
    if (state.mode === 'plan') {
      const draft = state.planDraft;
      if (!draft || !draft.pendingPixel || draft.pendingLatLng) return;
      draft.pendingLatLng = latlng;
      pickMarker.show(latlng, (ll) => {
        if (state.planDraft) state.planDraft.pendingLatLng = [ll.lat, ll.lng];
        updatePlanDraftUI();
      });
      updatePlanDraftUI();
    } else if (state.mode === 'plant') {
      state.pickedPosition = latlng;
      state.pickReturnToPlantDialog = false;
      updatePlantPositionLabel();
      pickMarker.show(latlng, (ll) => {
        state.pickedPosition = [ll.lat, ll.lng];
        updatePlantPositionLabel();
      });
      setMode('plant', 'Glissez le marqueur puis Valider');
      $('btn-pick-validate').hidden = false;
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
    if (state.mode === 'plant') {
      pickMarker.hide();
      if (!state.pickReturnToPlantDialog) setMode(null);
    }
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
  applyBasemap();
  const visiblePlanId = localStorage.getItem(VISIBLE_PLAN_KEY);
  if (visiblePlanId && state.plans.some((p) => p.id === visiblePlanId)) {
    planOverlay.show(state.plans.find((p) => p.id === visiblePlanId));
  }
  renderPlanList();
});
