// Wires a page's controls to its handler. addInputListener, generate and copy come from common.js.
import { handlers } from './handlers.js';
import { mountTool } from './tool-shell.js';
import { specs } from './specs/index.js';

const tool = document.querySelector('main[data-tool]');
if (tool) mountTool(tool, specs[tool.dataset.tool]);

navigator.serviceWorker?.register('/sw.js').catch((error) => console.warn('Offline support is unavailable:', error));

document.getElementById('copy')?.addEventListener('click', () => window.copy());

const input = document.querySelector('main[data-handler]');
if (input) window.addInputListener(handlers[input.dataset.handler]);

const supplier = document.querySelector('main[data-supplier]');
if (supplier) {
  const run = () => window.generate(handlers[supplier.dataset.supplier]);
  supplier.querySelector('.generate').addEventListener('click', run);
  run();
}
