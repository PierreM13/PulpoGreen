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
  view: 'operations',
  mode: null,
  pickedPosition: null,
  draftPath: [],
  draftZone: [],
  currentPlantId: null,
  editingPlantId: null,
  pendingPlantPhoto: null,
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

function showView(view) {
  state.view = view;
  $('view-operations').hidden = view !== 'operations';
  $('view-plants').hidden = view !== 'plants';
  $('view-manage').hidden = view !== 'manage';
  $('view-ref').hidden = view !== 'ref';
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

function speciesOf(plant) {
  return state.species.find((s) => s.id === plant.speciesId)
    || state.species.find((s) => s.name === plant.species);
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
  return state.works.filter((op) => {
    if (seasonFilter && seasonOfDate(op.date) !== seasonFilter) return false;
    if (monthFilter !== '' && new Date(`${op.date}T00:00:00`).getMonth() !== Number(monthFilter)) return false;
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
      li.innerHTML = `
        <span><strong>${esc(op.type)}</strong> — ${esc(plant ? plant.name : 'Plante supprimée')}<br>
        <small>${formatDate(op.date)}${op.note ? ` — ${esc(op.note)}` : ''}</small></span>`;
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

function buildXlsx(ops) {
  const encoder = new TextEncoder();
  const xmlHeader = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  const files = [
    {
      name: '[Content_Types].xml',
      data: encoder.encode(`${xmlHeader}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`),
    },
    {
      name: '_rels/.rels',
      data: encoder.encode(`${xmlHeader}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`),
    },
    {
      name: 'xl/workbook.xml',
      data: encoder.encode(`${xmlHeader}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Opérations" sheetId="1" r:id="rId1"/></sheets></workbook>`),
    },
    {
      name: 'xl/_rels/workbook.xml.rels',
      data: encoder.encode(`${xmlHeader}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`),
    },
    {
      name: 'xl/worksheets/sheet1.xml',
      data: encoder.encode(sheetXml(operationRows(ops))),
    },
  ];
  return zipBuild(files);
}

function exportXlsx() {
  const ops = getFilteredOperations();
  if (ops.length === 0) {
    alert('Aucune opération à exporter avec les filtres actuels.');
    return;
  }
  const blob = new Blob([buildXlsx(ops)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `pulpogreen-operations-${new Date().toISOString().slice(0, 10)}.xlsx`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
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
    li.innerHTML = `
      ${plant.photo ? `<img src="${plant.photo}" alt="">` : ''}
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
    ${plant.comment ? `<p>${esc(plant.comment)}</p>` : ''}
    <p><small>Position : ${plant.lat != null && plant.lng != null ? `${plant.lat.toFixed(5)}, ${plant.lng.toFixed(5)}` : 'non définie'}</small></p>
    <div class="dialog-actions">
      <button type="button" id="detail-add-work">Ajouter une opération</button>
      <button type="button" id="detail-edit">Modifier</button>
      <button type="button" id="detail-delete" class="danger">Supprimer</button>
    </div>
    <h3>Historique des opérations</h3>
    <div id="work-list">
      ${works.length === 0 ? '<p>Aucune opération enregistrée.</p>' : works.map((w) => `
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
  await migrateReferentials();
  renderMap();
  renderOpZoneFilter();
  renderOperations();
  renderZoneFilter();
  renderPlants();
  renderZoneList();
  renderPathList();
  renderOptypes();
  renderSpecies();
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
  $('plant-dialog').close();
  showView('map');
  setMode('plant', 'Tapez sur la carte pour positionner la plante');
}

function updateWorkSeasonInfo() {
  const date = $('work-date').value;
  $('work-season-info').textContent = date
    ? `Référence saisonnière : ${seasonOfDate(date)} (${monthLabel(date)})`
    : '';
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

  $('work-date').addEventListener('change', updateWorkSeasonInfo);

  $('group-operations').addEventListener('change', (event) => {
    setGroupBy(event.target.value);
    renderOperations();
  });
  $('filter-op-zone').addEventListener('change', renderOperations);
  $('filter-op-season').addEventListener('change', renderOperations);
  $('filter-op-month').addEventListener('change', renderOperations);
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
