'use strict';
/* exported generate, copy, showSnackbar */

// Output is always written as text.
async function generate(callback) {
  document.getElementById('output').textContent = await callback();
}

async function copy() {
  await navigator.clipboard.writeText(document.getElementById('output').textContent);
  showSnackbar('Output copied to clipboard!');
}

function showSnackbar(message) {
  const snackbar = document.getElementById('snackbar');
  snackbar.textContent = message;
  snackbar.className = 'show';
  setTimeout(() => snackbar.className = '', 3000);
}
