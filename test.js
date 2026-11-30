const currencies = [
  { code: 'EUR', name: 'Euro', flag: '🇪🇺', symbol: '€' },
  { code: 'USD', name: 'Dollar américain', flag: '🇺🇸', symbol: '$' },
  { code: 'GBP', name: 'Livre sterling', flag: '🇬🇧', symbol: '£' },
  { code: 'CAD', name: 'Dollar canadien', flag: '🇨🇦', symbol: 'CA$' },
  { code: 'CHF', name: 'Franc suisse', flag: '🇨🇭', symbol: 'CHF' },
  { code: 'JPY', name: 'Yen japonais', flag: '🇯🇵', symbol: '¥' },
  { code: 'AUD', name: 'Dollar australien', flag: '🇦🇺', symbol: 'A$' },
  { code: 'CNY', name: 'Yuan chinois', flag: '🇨🇳', symbol: '¥' },
  { code: 'MAD', name: 'Dirham marocain', flag: '🇲🇦', symbol: 'MAD' },
  { code: 'BRL', name: 'Real brésilien', flag: '🇧🇷', symbol: 'R$' },
  { code: 'INR', name: 'Roupie indienne', flag: '🇮🇳', symbol: '₹' },
  { code: 'SEK', name: 'Couronne suédoise', flag: '🇸🇪', symbol: 'kr' },
  { code: 'NOK', name: 'Couronne norvégienne', flag: '🇳🇴', symbol: 'kr' },
  { code: 'NZD', name: 'Dollar néo-zélandais', flag: '🇳🇿', symbol: 'NZ$' },
  { code: 'MXN', name: 'Peso mexicain', flag: '🇲🇽', symbol: 'MX$' },
  { code: 'SGD', name: 'Dollar de Singapour', flag: '🇸🇬', symbol: 'S$' },
  { code: 'TRY', name: 'Livre turque', flag: '🇹🇷', symbol: '₺' },
  { code: 'ZAR', name: 'Rand sud-africain', flag: '🇿🇦', symbol: 'R' },
];

const fromSelect = document.querySelector('#from-currency');
const toSelect = document.querySelector('#to-currency');
const amountInput = document.querySelector('#amount');
const result = document.querySelector('#result');
const rateText = document.querySelector('#rate-text');
const statusText = document.querySelector('#status');
const convertButton = document.querySelector('#convert');
let requestNumber = 0;

function fillSelect(select, selectedCode) {
  select.innerHTML = currencies.map(({ code, name }) =>
    `<option value="${code}" ${code === selectedCode ? 'selected' : ''}>${code}</option>`
  ).join('');
}

function currency(code) {
  return currencies.find((item) => item.code === code);
}

function formatAmount(value, code) {
  return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: code, maximumFractionDigits: 2 }).format(value);
}

function updateCurrencyDetails() {
  const from = currency(fromSelect.value);
  const to = currency(toSelect.value);
  document.querySelector('#from-flag').textContent = from.flag;
  document.querySelector('#to-flag').textContent = to.flag;
  document.querySelector('#from-symbol').textContent = from.symbol;
  document.querySelector('#to-symbol').textContent = to.symbol;
  document.querySelector('#from-code-label').textContent = from.code;
  document.querySelector('#to-code-label').textContent = to.code;
}

async function convert() {
  const currentRequest = ++requestNumber;
  const amount = Number(amountInput.value);
  const from = fromSelect.value;
  const to = toSelect.value;
  updateCurrencyDetails();

  if (!Number.isFinite(amount) || amount < 0) {
    result.textContent = '—';
    rateText.textContent = 'Saisissez un montant valide.';
    statusText.textContent = 'Le montant doit être supérieur ou égal à zéro.';
    return;
  }

  if (from === to) {
    result.textContent = formatAmount(amount, to);
    rateText.textContent = `1 ${from} = 1 ${to}`;
    statusText.textContent = 'Même devise : le montant reste identique.';
    return;
  }

  convertButton.disabled = true;
  rateText.textContent = 'Mise à jour du taux…';
  statusText.textContent = 'Connexion au service de taux de change…';

  try {
    const response = await fetch(`https://api.frankfurter.dev/v2/rate/${from.toLowerCase()}/${to.toLowerCase()}`);
    if (!response.ok) throw new Error('Taux indisponible');
    const data = await response.json();
    if (currentRequest !== requestNumber) return;
    const rate = data.rate;
    result.textContent = formatAmount(amount * rate, to);
    rateText.textContent = `1 ${from} = ${new Intl.NumberFormat('fr-FR', { maximumSignificantDigits: 6 }).format(rate)} ${to}`;
    statusText.textContent = `Taux de référence du ${new Intl.DateTimeFormat('fr-FR').format(new Date(data.date))} · à titre indicatif.`;
  } catch (error) {
    if (currentRequest !== requestNumber) return;
    result.textContent = '—';
    rateText.textContent = 'Taux momentanément indisponible';
    statusText.textContent = 'Vérifiez votre connexion, puis réessayez.';
  } finally {
    if (currentRequest === requestNumber) convertButton.disabled = false;
  }
}

fillSelect(fromSelect, 'EUR');
fillSelect(toSelect, 'USD');
updateCurrencyDetails();
convertButton.addEventListener('click', convert);
fromSelect.addEventListener('change', convert);
toSelect.addEventListener('change', convert);
amountInput.addEventListener('input', convert);
document.querySelector('#swap').addEventListener('click', () => {
  const previousFrom = fromSelect.value;
  fromSelect.value = toSelect.value;
  toSelect.value = previousFrom;
  convert();
  loadHistory();
});
convert();

const chart = document.querySelector('#history-chart');
const chartTooltip = document.querySelector('#chart-tooltip');
const chartStatus = document.querySelector('#chart-status');
let chartRange = 30;
let chartRows = [];
let chartRequest = 0;
const chartGeometry = { left: 65, right: 708, top: 14, bottom: 220 };
const svgNS = 'http://www.w3.org/2000/svg';

function svgElement(tag, attributes = {}) {
  const element = document.createElementNS(svgNS, tag);
  Object.entries(attributes).forEach(([key, value]) => element.setAttribute(key, value));
  return element;
}

function dateLabel(date) {
  return new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: 'short' }).format(new Date(`${date}T00:00:00`));
}

function renderChart(rows) {
  chart.replaceChildren();
  const values = rows.map((row) => row.rate);
  const minValue = Math.min(...values);
  const maxValue = Math.max(...values);
  const padding = (maxValue - minValue || maxValue * 0.002 || 0.001) * 0.18;
  const min = minValue - padding;
  const max = maxValue + padding;
  const { left, right, top, bottom } = chartGeometry;
  const x = (index) => left + (index / Math.max(rows.length - 1, 1)) * (right - left);
  const y = (value) => bottom - ((value - min) / (max - min)) * (bottom - top);

  const defs = svgElement('defs');
  const gradient = svgElement('linearGradient', { id: 'chart-gradient', x1: '0', x2: '0', y1: '0', y2: '1' });
  gradient.append(svgElement('stop', { offset: '0%', 'stop-color': '#75ac69', 'stop-opacity': '.22' }));
  gradient.append(svgElement('stop', { offset: '100%', 'stop-color': '#75ac69', 'stop-opacity': '0' }));
  defs.append(gradient);
  chart.append(defs);

  for (let step = 0; step < 4; step += 1) {
    const fraction = step / 3;
    const value = max - fraction * (max - min);
    const lineY = top + fraction * (bottom - top);
    chart.append(svgElement('line', { x1: left, y1: lineY, x2: right, y2: lineY, class: 'grid-line' }));
    const label = svgElement('text', { x: left - 9, y: lineY + 3, 'text-anchor': 'end', class: 'axis-label' });
    label.textContent = new Intl.NumberFormat('fr-FR', { maximumSignificantDigits: 5 }).format(value);
    chart.append(label);
  }

  const linePath = rows.map((row, index) => `${index === 0 ? 'M' : 'L'} ${x(index)} ${y(row.rate)}`).join(' ');
  chart.append(svgElement('path', { d: `${linePath} L ${x(rows.length - 1)} ${bottom} L ${x(0)} ${bottom} Z`, class: 'area' }));
  chart.append(svgElement('path', { d: linePath, class: 'line' }));
  chart.append(svgElement('line', { x1: left, y1: top, x2: left, y2: bottom, class: 'hover-line', 'data-hover-line': 'true', visibility: 'hidden' }));
  chart.append(svgElement('circle', { cx: x(rows.length - 1), cy: y(rows[rows.length - 1].rate), r: 4, class: 'point' }));
  chart.setAttribute('aria-label', `Évolution du cours ${fromSelect.value} vers ${toSelect.value} sur ${chartRange} jours`);
  chart._scale = { x, y, min, max, left, right, top, bottom };

  const start = rows[0];
  const end = rows[rows.length - 1];
  const change = ((end.rate - start.rate) / start.rate) * 100;
  document.querySelector('#chart-current').textContent = `1 ${fromSelect.value} = ${new Intl.NumberFormat('fr-FR', { maximumSignificantDigits: 7 }).format(end.rate)} ${toSelect.value}`;
  const changeLabel = document.querySelector('#chart-change');
  changeLabel.textContent = `${change >= 0 ? '+' : ''}${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(change)} % sur la période`;
  changeLabel.classList.toggle('positive', change >= 0);
  changeLabel.classList.toggle('negative', change < 0);
  document.querySelector('#chart-pair').textContent = `${fromSelect.value} / ${toSelect.value}`;
  document.querySelector('#chart-start-date').textContent = dateLabel(start.date);
  document.querySelector('#chart-end-date').textContent = dateLabel(end.date);
}

async function loadHistory() {
  const currentChartRequest = ++chartRequest;
  const from = fromSelect.value;
  const to = toSelect.value;
  document.querySelector('#chart-pair').textContent = `${from} / ${to}`;
  chartStatus.classList.remove('error');
  chartStatus.textContent = 'Chargement des cours historiques…';
  chartTooltip.hidden = true;

  if (from === to) {
    const today = new Date();
    chartRows = Array.from({ length: chartRange }, (_, index) => {
      const day = new Date(today);
      day.setDate(day.getDate() - (chartRange - index - 1));
      return { date: day.toISOString().slice(0, 10), rate: 1 };
    });
    renderChart(chartRows);
    chartStatus.textContent = 'Même devise : le taux reste égal à 1. Les cours de référence ne sont pas des cotations en direct.';
    return;
  }

  const endDate = new Date();
  const startDate = new Date(endDate);
  startDate.setDate(startDate.getDate() - 370);
  const params = new URLSearchParams({ base: from, quotes: to, from: startDate.toISOString().slice(0, 10), to: endDate.toISOString().slice(0, 10) });
  try {
    const response = await fetch(`https://api.frankfurter.dev/v2/rates?${params}`);
    if (!response.ok) throw new Error('Historique indisponible');
    const data = await response.json();
    if (currentChartRequest !== chartRequest) return;
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - chartRange);
    const cutoffString = cutoff.toISOString().slice(0, 10);
    chartRows = data.filter((row) => row.date >= cutoffString && Number.isFinite(row.rate));
    if (chartRows.length < 2) throw new Error('Pas assez de données pour cette paire');
    renderChart(chartRows);
    chartStatus.textContent = `Source : Frankfurter · cours de référence mis à jour selon les publications des sources. Dernière observation : ${new Intl.DateTimeFormat('fr-FR').format(new Date(`${chartRows.at(-1).date}T00:00:00`))}. Pas de cotation seconde par seconde.`;
  } catch (error) {
    if (currentChartRequest !== chartRequest) return;
    chart.replaceChildren();
    document.querySelector('#chart-current').textContent = '—';
    document.querySelector('#chart-change').textContent = 'Historique indisponible';
    chartStatus.textContent = 'Impossible de charger l’historique. Vérifiez la connexion ou choisissez une autre paire.';
    chartStatus.classList.add('error');
  }
}

document.querySelectorAll('.range-button').forEach((button) => {
  button.addEventListener('click', () => {
    chartRange = Number(button.dataset.range);
    document.querySelectorAll('.range-button').forEach((item) => item.classList.toggle('active', item === button));
    loadHistory();
  });
});

chart.addEventListener('pointermove', (event) => {
  if (!chartRows.length || !chart._scale) return;
  const bounds = chart.getBoundingClientRect();
  const chartX = ((event.clientX - bounds.left) / bounds.width) * 720;
  const { left, right, x, y } = chart._scale;
  const index = Math.max(0, Math.min(chartRows.length - 1, Math.round(((chartX - left) / (right - left)) * (chartRows.length - 1))));
  const row = chartRows[index];
  let guide = chart.querySelector('[data-hover-line]');
  if (!guide) return;
  guide.setAttribute('x1', x(index));
  guide.setAttribute('x2', x(index));
  guide.setAttribute('visibility', 'visible');
  const dot = chart.querySelector('.point');
  dot.setAttribute('cx', x(index));
  dot.setAttribute('cy', y(row.rate));
  const percent = ((row.rate - chartRows[0].rate) / chartRows[0].rate) * 100;
  const tooltipRate = document.createElement('strong');
  tooltipRate.textContent = `${new Intl.NumberFormat('fr-FR', { maximumSignificantDigits: 7 }).format(row.rate)} ${toSelect.value}`;
  chartTooltip.replaceChildren(tooltipRate, document.createElement('br'), document.createTextNode(`${dateLabel(row.date)} · ${percent >= 0 ? '+' : ''}${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(percent)} %`));
  const xPosition = ((event.clientX - bounds.left) / bounds.width) * 100;
  const yPosition = ((event.clientY - bounds.top) / bounds.height) * 100;
  chartTooltip.style.left = `${xPosition}%`;
  chartTooltip.style.top = `${yPosition}%`;
  chartTooltip.hidden = false;
});

chart.addEventListener('pointerleave', () => {
  chartTooltip.hidden = true;
  const guide = chart.querySelector('[data-hover-line]');
  if (guide) guide.setAttribute('visibility', 'hidden');
  if (chartRows.length && chart._scale) {
    const last = chartRows.length - 1;
    const dot = chart.querySelector('.point');
    dot.setAttribute('cx', chart._scale.x(last));
    dot.setAttribute('cy', chart._scale.y(chartRows[last].rate));
  }
});

fromSelect.addEventListener('change', loadHistory);
toSelect.addEventListener('change', loadHistory);
document.querySelector('#swap').addEventListener('click', () => window.setTimeout(loadHistory, 0));
loadHistory();
