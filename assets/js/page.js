// Wires a page to its calculator or generator. generate, copy and showSnackbar come from common.js.
import { handlers } from './handlers.js';
import { mountCalculator } from './calculator.js';
import { calculators } from './calculators/index.js';

navigator.serviceWorker?.register('/sw.js').catch((error) => console.warn('Offline support is unavailable:', error));

const root = document.querySelector('main[data-calculator]');
if (root) {
  let storage;
  try {
    storage = window.localStorage;
  } catch {
    // Blocked storage only costs the history.
  }
  mountCalculator(root, calculators[root.dataset.calculator], {
    functionId: root.dataset.function,
    presets: JSON.parse(root.dataset.presets || 'null'),
    query: new URLSearchParams(window.location.search).get('q'),
    storage,
  });
}

document.getElementById('copy')?.addEventListener('click', () => window.copy());

const supplier = document.querySelector('main[data-supplier]');
if (supplier) {
  const run = () => window.generate(handlers[supplier.dataset.supplier]);
  supplier.querySelector('.generate').addEventListener('click', run);
  run();
}
