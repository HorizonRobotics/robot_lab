const benchmarks = [
  {
    name: 'HumanTracker', metric: 'Success (%) ↑',
    lead: '0.80 percentage points above SONIC 1.1',
    results: [
      ['HoloMotion-1.5', '90.36'], ['SONIC 1.1', '89.56'], ['SONIC', '89.40'],
      ['HEFT', '88.16'], ['ScaleBFM-M', '86.52'], ['ScaleBFM-XL', '86.52'],
      ['GRIT', '85.16'], ['HoloMotion 1.4.0', '82.24'],
    ],
  },
  {
    name: 'LAFAN1', metric: 'XY-aligned error (mm) ↓',
    lead: '53% lower error than ScaleBFM-M',
    results: [
      ['HoloMotion-1.5', '25.88'], ['ScaleBFM-M', '54.86'], ['GRIT 99k', '64.17'],
      ['MimicLite', '65.16'], ['HEFT PMG', '69.25'], ['SONIC Orig.', '90.78'],
      ['SONIC LL', '118.61'], ['SONIC 1.1', '119.10'],
    ],
  },
  {
    name: 'BONES-SEED', metric: 'XY-aligned error (mm) ↓',
    lead: '36% lower error than HEFT PMG',
    results: [
      ['HoloMotion-1.5', '17.66'], ['HEFT PMG', '27.41'], ['MimicLite', '30.62'],
      ['ScaleBFM-M', '30.81'], ['GRIT 99k', '32.64'], ['SONIC Orig.', '33.48'],
      ['SONIC LL', '34.12'], ['HoloMotion 1.3.2', '35.40'],
    ],
  },
];

function cell(tag, value) {
  const node = document.createElement(tag);
  node.textContent = value;
  return node;
}

const comparisons = document.querySelector('#benchmark-comparisons');
for (const { name, metric, lead, results } of benchmarks) {
  const card = document.createElement('article');
  const heading = cell('h3', name);
  const comparison = cell('p', lead);
  comparison.className = 'benchmark-lead';
  const table = document.createElement('table');
  table.setAttribute('aria-label', `${name} method comparison`);
  const header = table.createTHead().insertRow();
  const method = cell('th', 'Method');
  const score = cell('th', metric);
  score.className = 'number-heading';
  method.scope = 'col';
  score.scope = 'col';
  header.append(method, score);

  const body = table.createTBody();
  for (const [model, value] of results) {
    const row = body.insertRow();
    const nameCell = cell('th', model);
    nameCell.scope = 'row';
    if (model === 'HoloMotion-1.5') row.className = 'own';
    row.append(nameCell, cell('td', value));
  }
  card.append(heading, comparison, table);
  comparisons.append(card);
}

const copyCitation = document.querySelector('#copy-citation');
if (navigator.clipboard) {
  copyCitation.hidden = false;
  copyCitation.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(document.querySelector('#bibtex').textContent);
      copyCitation.textContent = 'Copied';
    } catch {
      const range = document.createRange();
      range.selectNodeContents(document.querySelector('#bibtex'));
      const selection = getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      copyCitation.textContent = 'Selected';
    }
  });
}

const demoDialog = document.querySelector('#browser-demo');
const openDemo = document.querySelector('#open-demo');
const closeDemo = document.querySelector('#close-demo');
const loadDemo = document.querySelector('#load-demo');
const demoStatus = document.querySelector('#demo-status');
let demo;

openDemo.addEventListener('click', () => {
  demoDialog.showModal();
  if (!demo && !loadDemo.disabled) loadDemo.click();
});
closeDemo.addEventListener('click', () => demoDialog.close());
demoDialog.addEventListener('close', () => {
  demo?.pause();
  openDemo.focus({ preventScroll: true });
});

loadDemo.addEventListener('click', async () => {
  loadDemo.disabled = true;
  loadDemo.textContent = 'Loading…';
  demoStatus.hidden = false;
  demoStatus.textContent = 'Loading the Stage 1 policy and simulator…';
  try {
    const { startDemo } = await import('./demo.js');
    demo = await startDemo();
    document.querySelector('#demo-intro').hidden = true;
  } catch (error) {
    console.error(error);
    demoStatus.textContent = 'The demo could not start. Try again.';
    loadDemo.textContent = 'Retry';
    loadDemo.disabled = false;
  }
});
