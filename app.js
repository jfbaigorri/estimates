const input = document.querySelector('#query');
const status = document.querySelector('#status');
const results = document.querySelector('#results');
const unlockForm = document.querySelector('#unlock-form');
const passphrase = document.querySelector('#passphrase');
const unlockButton = document.querySelector('#unlock-button');
const unlockStatus = document.querySelector('#unlock-status');
const language = document.querySelector('#language');
const intro = document.querySelector('#intro');
const clearQuery = document.querySelector('#clear-query');
const togglePassword = document.querySelector('#toggle-password');
const quoteNote = document.querySelector('#quote-note');
const translations = {
  es: {
    passphrase: 'Contraseña del catálogo',
    unlock: 'Abrir catálogo',
    unlocking: 'Abriendo catálogo…',
    wrongPassword: 'Contraseña incorrecta o archivo dañado.',
    unavailable: 'El catálogo no está disponible. Vuelve a intentarlo.',
    secureContext: 'Abre el sitio por HTTPS o desde localhost.',
    locale: 'es-CL',
    title: 'Estimaciones',
    heading: 'Consulta de estimaciones',
    intro: 'Ingresa la contraseña para abrir el catálogo.',
    help: '¿Sin contraseña? Solicítala a tu administrador.',
    show: 'Mostrar',
    hide: 'Ocultar',
    clear: 'Borrar',
    latest: 'Más reciente',
    older: 'Anterior',
    order: ' · la más reciente primero',
    source: 'Fuente',
    example: 'Ej. Caterpillar 966',
    disclaimer: 'Sitio de prueba: no es una página oficial de ANSUL ni de Johnson Controls.',
    query: 'Marca o modelo del equipo',
    results: 'Estimaciones encontradas',
    browse: count => 'Busca entre ' + count + ' estimaciones.',
    found: count => count + (count === 1 ? ' estimación encontrada' : ' estimaciones encontradas'),
    limit: ' Especifica el modelo para ver menos resultados.',
    none: 'Sin coincidencias. Prueba con la marca y el código del modelo.',
    missing: 'Sin dato en la estimación',
    share: 'Compartir',
    copy: 'Copiar texto',
    copyLabel: 'Texto de la estimación',
    shareFailed: 'Puedes usar Copiar texto y pegarlo en WhatsApp.',
    copied: 'Texto copiado.',
    copyManually: 'Copia el texto seleccionado.',
    unknownDate: 'Fecha sin identificar',
    gallons: 'Galones de NF-40',
    gallonUnit: ' gal EE. UU.',
    nozzles: 'Boquillas',
    tanks: 'Estanques',
    perTank: ' gal c/u',
    page: 'pág.',
    note: 'Referencia para cotización. El diseño final requiere evaluar el riesgo del vehículo específico.'
  },
  en: {
    passphrase: 'Catalog password',
    unlock: 'Unlock catalog',
    unlocking: 'Unlocking catalog…',
    wrongPassword: 'Incorrect password or damaged catalog file.',
    unavailable: 'The catalog is unavailable. Try again.',
    secureContext: 'Open the site over HTTPS or from localhost.',
    locale: 'en-US',
    title: 'Estimates',
    heading: 'Find an estimate',
    intro: 'Enter the password to open the catalog.',
    help: 'Need a password? Ask your administrator.',
    show: 'Show',
    hide: 'Hide',
    clear: 'Clear',
    latest: 'Most recent',
    older: 'Earlier',
    order: ' · newest first',
    source: 'Source',
    example: 'e.g. Caterpillar 966',
    disclaimer: 'This is a test site. It is not an official ANSUL or Johnson Controls website.',
    query: 'Equipment make or model',
    results: 'Matching estimates',
    browse: count => 'Search ' + count + ' estimates.',
    found: count => count + (count === 1 ? ' estimate found' : ' estimates found'),
    limit: ' Enter a more specific model to narrow the results.',
    none: 'No matches. Try the make and model code.',
    missing: 'Unavailable in the estimate',
    share: 'Share',
    copy: 'Copy text',
    copyLabel: 'Estimate text',
    shareFailed: 'Use Copy text to paste the estimate into WhatsApp.',
    copied: 'Text copied.',
    copyManually: 'Copy the selected text.',
    unknownDate: 'Date unavailable',
    gallons: 'NF-40 gallons',
    gallonUnit: ' US gal',
    nozzles: 'Nozzles',
    tanks: 'Tanks',
    perTank: ' gal each',
    page: 'p.',
    note: 'For quotation purposes. Final design requires a risk assessment of the specific vehicle.'
  }
};
let t;

function normalize(value) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ').trim();
}

let index = [];
let unlockState = '';

function showUnlockState(state) {
  unlockState = state;
  unlockStatus.textContent = state ? t[state] : '';
}

unlockForm.addEventListener('submit', async event => {
  event.preventDefault();
  if (unlockButton.disabled) return;
  if (!globalThis.crypto?.subtle) {
    showUnlockState('secureContext');
    return;
  }
  unlockButton.disabled = true;
  showUnlockState('unlocking');
  const password = passphrase.value;
  try {
    const material = await crypto.subtle.importKey(
      'raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']
    );
    const records = await decryptCatalog('catalogo.enc', material);
    partKey = material;
    index = records.map(record => ({
      record,
      key: normalize(record.name + ' ' + record.estimate)
    }));
    passphrase.value = '';
    passphrase.type = 'password';
    intro.hidden = true;
    unlockForm.hidden = true;
    document.querySelector('#search-modes').hidden = false;
    document.querySelector('#search-panel').hidden = false;
    input.disabled = false;
    render();
    input.focus();
  } catch (error) {
    showUnlockState(error.name === 'OperationError' ? 'wrongPassword' : 'unavailable');
    passphrase.focus();
    passphrase.select();
  } finally {
    unlockButton.disabled = false;
  }
});

async function decryptCatalog(path, material) {
  const response = await fetch(path);
  if (!response.ok) throw new Error('Catalog fetch failed');
  const payload = new Uint8Array(await response.arrayBuffer());
  if (payload.length < 45 || payload[0] !== 1) throw new Error('Unsupported catalog format');
  const key = await crypto.subtle.deriveKey({
    name: 'PBKDF2', hash: 'SHA-256', salt: payload.subarray(1, 17), iterations: 600000
  }, material, {name: 'AES-GCM', length: 256}, false, ['decrypt']);
  const decoded = await crypto.subtle.decrypt({
    name: 'AES-GCM', iv: payload.subarray(17, 29)
  }, key, payload.subarray(29));
  return JSON.parse(new TextDecoder().decode(decoded));
}

function element(tag, value) {
  const node = document.createElement(tag);
  if (value) node.textContent = value;
  return node;
}

function metric(label, items, total = '') {
  const group = element('div');
  group.className = 'metric';
  const value = element('dd', total);
  if (items.length) {
    const list = element('ul');
    for (const {description, part} of items) {
      const line = element('li', description);
      const number = element('span', 'P/N ' + part);
      number.className = 'part-number';
      line.append(number);
      list.append(line);
    }
    value.append(list);
  } else if (!total) {
    value.textContent = t.missing;
  }
  group.append(element('dt', label), value);
  return group;
}

function resultActions(message) {
  const actions = element('div');
  actions.className = 'actions';
  const share = element('button', t.share);
  const copy = element('button', t.copy);
  share.type = copy.type = 'button';
  const feedback = element('p');
  feedback.className = 'feedback';
  feedback.setAttribute('role', 'status');
  const manualCopy = element('textarea');
  manualCopy.hidden = true;
  manualCopy.readOnly = true;
  manualCopy.rows = 6;
  manualCopy.value = message;
  manualCopy.setAttribute('aria-label', t.copyLabel);

  share.addEventListener('click', async () => {
    feedback.textContent = '';
    if (navigator.share && (!navigator.canShare || navigator.canShare({ text: message }))) {
      try {
        await navigator.share({ text: message });
      } catch (error) {
        if (error.name !== 'AbortError') {
          feedback.textContent = t.shareFailed;
        }
      }
      return;
    }
    window.open('https://wa.me/?text=' + encodeURIComponent(message), '_blank', 'noopener,noreferrer');
  });

  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(message);
      manualCopy.hidden = true;
      feedback.textContent = t.copied;
    } catch {
      manualCopy.hidden = false;
      manualCopy.focus();
      manualCopy.select();
      feedback.textContent = t.copyManually;
    }
  });

  actions.append(share, copy);
  return [actions, feedback, manualCopy];
}

function renderRecord(record, latestDate) {
  const card = element('article');
  card.className = 'estimate';
  const heading = element('header');
  heading.className = 'estimate-header';
  const identity = element('div');
  const units = new Intl.NumberFormat(t.locale, { maximumFractionDigits: 2 });
  const date = record.date ? new Intl.DateTimeFormat(t.locale, {
    year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'UTC'
  }).format(new Date(record.date)) : t.unknownDate;
  const meta = element('p', record.estimate ? date + ' · ' + record.estimate : date);
  meta.className = 'estimate-meta';
  identity.append(element('h2', record.name), meta);
  heading.append(identity);
  if (record.date) {
    const latest = record.date === latestDate;
    const badge = element('span', latest ? t.latest : t.older);
    badge.className = latest ? 'badge badge-latest' : 'badge';
    heading.append(badge);
  }

  const total = record.agent.length ? units.format(record.gallons) + t.gallonUnit : '';
  const fields = [
    [t.gallons, record.agent.map(([qty, gallons, part]) => ({
      description: qty + ' × ' + units.format(gallons) + t.gallonUnit, part
    })), total],
    [t.nozzles, record.nozzles.map(([qty, model, part]) => ({
      description: qty + ' × ' + model, part
    }))],
    [t.tanks, record.tanks.map(([qty, model, part, , capacity]) => ({
      description: qty + ' × ' + model + (capacity === null ? '' : ' · ' + units.format(capacity) + t.perTank), part
    }))]
  ];
  const specs = element('dl');
  specs.append(...fields.map(([label, items, amount]) => metric(label, items, amount)));
  const pages = [...new Set([...record.agent.map(p => p[3]), ...record.nozzles.map(p => p[3]), ...record.tanks.map(p => p[3])])].sort((a,b) => a-b);
  const source = element('p', t.source + ': ' + record.file + ' · ' + t.page + ' ' + pages.join(', ') + ' · ' + record.folder);
  source.className = 'source';
  const message = [
    record.name + ' · ' + meta.textContent,
    ...fields.map(([label, items, amount]) => {
      const values = items.map(({description, part}) => description + ' · P/N ' + part);
      if (amount) values.unshift(amount);
      return label + ': ' + (values.join(' / ') || t.missing);
    }),
    '',
    source.textContent,
    t.note
  ].join('\n');
  card.append(heading, specs, ...resultActions(message), source);
  return card;
}

function render() {
  const search = normalize(input.value);
  const tokens = search.split(' ').filter(Boolean);
  const compact = search.replaceAll(' ', '');
  clearQuery.hidden = !input.value;
  quoteNote.hidden = true;
  results.replaceChildren();
  if (!tokens.length) {
    status.textContent = t.browse(index.length);
    return;
  }

  const matches = index.filter(({key}) => tokens.every(token => key.includes(token)) ||
    key.replaceAll(' ', '').includes(compact))
    .sort((a, b) => b.record.date.localeCompare(a.record.date));
  const displayLimit = 30;
  status.textContent = matches.length
    ? t.found(matches.length) + (matches.length > 1 ? t.order : '') +
      (matches.length > displayLimit ? t.limit : '')
    : t.none;
  const latestDates = new Map();
  for (const {record} of matches) {
    const model = normalize(record.name);
    if (!latestDates.has(model)) latestDates.set(model, record.date);
  }
  results.append(...matches.slice(0, displayLimit).map(({record}) =>
    renderRecord(record, latestDates.get(normalize(record.name)))));
  quoteNote.hidden = !matches.length;
}

function setLanguage(value) {
  const selected = value === 'en' ? 'en' : 'es';
  t = translations[selected];
  language.value = selected;
  document.documentElement.lang = selected;
  document.title = t.title;
  document.querySelector('meta[name="apple-mobile-web-app-title"]').content = t.title;
  document.querySelector('#brand-title').textContent = t.title;
  document.querySelector('h1').textContent = t.heading;
  document.querySelector('#site-credit-es').hidden = selected !== 'es';
  document.querySelector('#site-credit-en').hidden = selected !== 'en';
  intro.textContent = t.intro;
  document.querySelector('#access-help').textContent = t.help;
  clearQuery.textContent = t.clear;
  quoteNote.textContent = t.note;
  updatePasswordToggle();
  document.querySelector('#disclaimer').textContent = t.disclaimer;
  document.querySelector('label[for="query"]').textContent = t.query;
  input.placeholder = t.example;
  document.querySelector('label[for="passphrase"]').textContent = t.passphrase;
  unlockButton.textContent = t.unlock;
  showUnlockState(unlockState);
  results.setAttribute('aria-label', t.results);
  translateParts();
  render();
}

function updatePasswordToggle() {
  togglePassword.textContent = passphrase.type === 'password' ? t.show : t.hide;
}

togglePassword.addEventListener('click', () => {
  passphrase.type = passphrase.type === 'password' ? 'text' : 'password';
  updatePasswordToggle();
});
clearQuery.addEventListener('click', () => {
  input.value = '';
  render();
  input.focus();
});

let savedLanguage;
try {
  savedLanguage = localStorage.getItem('estimates-language');
} catch {
  // The selector still works if the browser blocks storage.
}
language.disabled = false;
input.addEventListener('input', render);
language.addEventListener('change', () => {
  setLanguage(language.value);
  try {
    localStorage.setItem('estimates-language', language.value);
  } catch {
    // The current selection remains active for this visit.
  }
});
const equipmentMode = document.querySelector('#equipment-mode');
const partsMode = document.querySelector('#parts-mode');
const partsPanel = document.querySelector('#parts-panel');
const partInput = document.querySelector('#part-query');
const partStatus = document.querySelector('#parts-status');
const partResults = document.querySelector('#part-results');
const clearPart = document.querySelector('#clear-part');
const partText = {
  es: {
    modes: 'Tipo de búsqueda', equipment: 'Por equipo', parts: 'Por número de parte',
    label: 'Número de parte', example: 'Ej. 448640 o A16381', results: 'Números de parte encontrados',
    loading: 'Cargando el índice de los manuales…', unavailable: 'No se pudo abrir el índice. Vuelve a seleccionar Por número de parte para reintentar.',
    hint: 'Escribe al menos 2 caracteres del número de parte.', none: 'Sin coincidencias en los manuales indexados.',
    count: n => n === 1 ? '1 número de parte encontrado' : n + ' números de parte encontrados',
    limit: ' · escribe más caracteres para acotar la búsqueda', pages: 'pág. PDF'
  },
  en: {
    modes: 'Search type', equipment: 'By equipment', parts: 'By part number',
    label: 'Part number', example: 'e.g. 448640 or A16381', results: 'Matching part numbers',
    loading: 'Loading the manual index…', unavailable: 'Could not open the index. Select By part number again to retry.',
    hint: 'Enter at least 2 characters of the part number.', none: 'No matches in the indexed manuals.',
    count: n => n === 1 ? '1 part number found' : n + ' part numbers found',
    limit: ' · enter more characters to narrow the results', pages: 'PDF p.'
  }
};
let partKey;
let parts;
let partLoad = 'loading';

function translateParts() {
  const labels = partText[language.value];
  document.querySelector('#search-modes').setAttribute('aria-label', labels.modes);
  equipmentMode.textContent = labels.equipment;
  partsMode.textContent = labels.parts;
  document.querySelector('#parts-label').textContent = labels.label;
  partInput.placeholder = labels.example;
  clearPart.textContent = t.clear;
  partResults.setAttribute('aria-label', labels.results);
  renderParts();
}

function renderParts() {
  const labels = partText[language.value];
  const term = partInput.value.replace(/[^a-z0-9]/gi, '').toUpperCase();
  clearPart.hidden = !partInput.value;
  partResults.replaceChildren();
  if (!parts || term.length < 2) {
    partStatus.textContent = parts ? labels.hint : labels[partLoad];
    return;
  }
  const matches = parts.filter(record => record.number.includes(term));
  matches.sort((a, b) => {
    const rank = code => code === term ? 0 : code.startsWith(term) ? 1 : 2;
    return rank(a.number) - rank(b.number);
  });
  const limit = 12;
  partStatus.textContent = matches.length
    ? labels.count(matches.length) + (matches.length > limit ? labels.limit : '')
    : labels.none;
  for (const record of matches.slice(0, limit)) {
    const item = element('li');
    const entry = element('details');
    const title = element('summary');
    title.append(element('strong', record.number), element('span', record.description));
    const sources = element('ul');
    sources.className = 'part-sources';
    for (const source of record.sources) {
      sources.append(element('li', source.file + ' · ' + labels.pages + ' ' + source.pages.join(', ')));
    }
    entry.append(title, sources);
    entry.open = matches.length === 1;
    item.append(entry);
    partResults.append(item);
  }
}

async function selectSearchMode(showParts) {
  equipmentMode.setAttribute('aria-pressed', String(!showParts));
  partsMode.setAttribute('aria-pressed', String(showParts));
  document.querySelector('#search-panel').hidden = showParts;
  partsPanel.hidden = !showParts;
  (showParts ? partInput : input).focus();
  if (!showParts || parts || !partKey) return;
  const material = partKey;
  partKey = undefined;
  partLoad = 'loading';
  renderParts();
  try {
    parts = await decryptCatalog('partes.enc', material);
  } catch {
    partLoad = 'unavailable';
    partKey = material;
  }
  renderParts();
}

equipmentMode.addEventListener('click', () => selectSearchMode(false));
partsMode.addEventListener('click', () => selectSearchMode(true));
partInput.addEventListener('input', renderParts);
partInput.addEventListener('keydown', event => {
  if (event.key !== 'ArrowDown') return;
  const first = partResults.querySelector('summary');
  if (!first) return;
  event.preventDefault();
  first.focus();
});
clearPart.addEventListener('click', () => {
  partInput.value = '';
  renderParts();
  partInput.focus();
});

setLanguage(savedLanguage);
