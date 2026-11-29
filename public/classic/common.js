'use strict';
/* exported showSnackbar */

navigator.serviceWorker?.register('/sw.js').catch((error) => console.warn('Offline support is unavailable:', error));

function showSnackbar(message) {
  const snackbar = document.getElementById('snackbar');
  snackbar.textContent = message;
  snackbar.className = 'show';
  setTimeout(() => snackbar.className = '', 3000);
}
