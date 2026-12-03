const input = document.querySelector('#query');
const status = document.querySelector('#status');
const results = document.querySelector('#results');
const unlockForm = document.querySelector('#unlock-form');
const passphrase = document.querySelector('#passphrase');
const unlockButton = document.querySelector('#unlock-button');
const unlockStatus = document.querySelector('#unlock-status');
const language = document.querySelector('#language');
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
    credit: 'Creado y diseñado por Jorge Baigorri.',
    disclaimer: 'Este sitio es de prueba y no es una página oficial de ANSUL ni de Johnson Controls.',
    query: 'Marca o modelo del equipo',
    example: 'Ej. Liebherr L586',
    results: 'Estimaciones encontradas',
    browse: count => 'Busca entre ' + count + ' estimaciones.',
    found: count => count + (count === 1 ? ' estimación encontrada.' : ' estimaciones encontradas.'),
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
    credit: 'Created and designed by Jorge Baigorri.',
    disclaimer: 'This is a test site. It is not an official ANSUL or Johnson Controls website.',
    query: 'Equipment make or model',
    example: 'e.g. Liebherr L586',
    results: 'Matching estimates',
    browse: count => 'Search ' + count + ' estimates.',
    found: count => count + (count === 1 ? ' estimate found.' : ' estimates found.'),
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
    const response = await fetch('catalogo.enc');
    if (!response.ok) throw new Error('Catalog fetch failed');
    const payload = new Uint8Array(await response.arrayBuffer());
    if (payload.length < 45 || payload[0] !== 1) throw new Error('Unsupported catalog format');
    const material = await crypto.subtle.importKey(
      'raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']
    );
    const key = await crypto.subtle.deriveKey({
      name: 'PBKDF2', hash: 'SHA-256', salt: payload.subarray(1, 17), iterations: 600000
    }, material, {name: 'AES-GCM', length: 256}, false, ['decrypt']);
    const decoded = await crypto.subtle.decrypt({
      name: 'AES-GCM', iv: payload.subarray(17, 29)
    }, key, payload.subarray(29));
    const records = JSON.parse(new TextDecoder().decode(decoded));
    index = records.map(record => ({
      record,
      key: normalize(record.name + ' ' + record.estimate)
    }));
    passphrase.value = '';
    unlockForm.hidden = true;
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

function element(tag, value) {
  const node = document.createElement(tag);
  if (value) node.textContent = value;
  return node;
}

function metric(label, lines) {
  const group = element('div');
  const value = element('dd');
  if (lines.length === 1) {
    value.textContent = lines[0];
  } else if (lines.length) {
    const list = element('ul');
    list.append(...lines.map(line => element('li', line)));
    value.append(list);
  } else {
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

function renderRecord(record, open) {
  const card = element('details');
  card.open = open;
  const heading = element('summary', record.name);
  const units = new Intl.NumberFormat(t.locale, { maximumFractionDigits: 2 });
  const date = record.date ? new Intl.DateTimeFormat(t.locale, {
    year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'UTC'
  }).format(new Date(record.date)) : t.unknownDate;
  heading.append(element('small', record.estimate ? date + ' · ' + record.estimate : date));
  const fields = [
    [t.gallons, record.agent.length ? [units.format(record.gallons) + t.gallonUnit] : []],
    [t.nozzles, record.nozzles.map(([qty, model, part]) => qty + ' × ' + model + ' · P/N ' + part)],
    [t.tanks, record.tanks.map(([qty, model, part, , capacity]) =>
      qty + ' × ' + model + (capacity === null ? '' : ' · ' + units.format(capacity) + t.perTank) + ' · P/N ' + part)]
  ];
  const specs = element('dl');
  specs.append(...fields.map(([label, lines]) => metric(label, lines)));
  const pages = [...new Set([...record.agent.map(p => p[3]), ...record.nozzles.map(p => p[3]), ...record.tanks.map(p => p[3])])].sort((a,b) => a-b);
  const source = element('p', record.file + ' · ' + t.page + ' ' + pages.join(', ') + ' · ' + record.folder);
  source.className = 'source';
  const note = element('p', t.note);
  note.className = 'source';
  const message = [
    record.name + ' · ' + date + (record.estimate ? ' · ' + record.estimate : ''),
    ...fields.map(([label, lines]) => label + ': ' + (lines.join(' / ') || t.missing)),
    '',
    source.textContent,
    note.textContent
  ].join('\n');
  card.append(heading, specs, ...resultActions(message), source, note);
  return card;
}

function render() {
  const search = normalize(input.value);
  const tokens = search.split(' ').filter(Boolean);
  const compact = search.replaceAll(' ', '');
  results.replaceChildren();
  if (!tokens.length) {
    status.textContent = t.browse(index.length);
    return;
  }

  const matches = index.filter(({key}) => tokens.every(token => key.includes(token)) ||
    key.replaceAll(' ', '').includes(compact));
  const displayLimit = 30;
  status.textContent = matches.length
    ? t.found(matches.length) +
      (matches.length > displayLimit ? t.limit : '')
    : t.none;
  results.append(...matches.slice(0, displayLimit).map(({record}, i) =>
    renderRecord(record, i === 0 && (matches.length === 1 || matches.every(match => match.record.name === record.name)))));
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
  document.querySelector('#site-credit').textContent = t.credit;
  document.querySelector('#disclaimer').textContent = t.disclaimer;
  document.querySelector('label[for="query"]').textContent = t.query;
  input.placeholder = t.example;
  document.querySelector('label[for="passphrase"]').textContent = t.passphrase;
  unlockButton.textContent = t.unlock;
  showUnlockState(unlockState);
  results.setAttribute('aria-label', t.results);
  render();
}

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
setLanguage(savedLanguage);
