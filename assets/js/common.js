'use strict';
/* exported generate, addInputListener, copy, showSnackbar */

// Output is always written as text: input can come from a crafted ?q= link.
let latestRun = 0;

async function show(callback) {
  const output = document.getElementById('output');
  const run = ++latestRun;
  let text;
  let failed = false;
  try {
    text = await callback();
  } catch (error) {
    text = `Error: ${error.message || error}`;
    failed = true;
  }
  // A slower, older run must not overwrite a newer result.
  if (run !== latestRun) return;
  if (failed) {
    // Clear the old result at once, but wait before reporting, so half-typed input isn't flagged.
    output.textContent = '';
    output.classList.remove('error');
    await new Promise((done) => setTimeout(done, 700));
    if (run !== latestRun) return;
  }
  output.textContent = text ?? '';
  output.classList.toggle('error', failed);
}

function generate(callback) {
  return show(callback);
}

function addInputListener(callback) {
  document.addEventListener('DOMContentLoaded', () => {
    const input = document.getElementById('input');
    const run = () => show(async () => {
      try {
        return await callback(input.value);
      } catch (error) {
        // An emptied input is not a mistake worth reporting.
        if (input.value === '') return '';
        throw error;
      }
    });
    input.addEventListener('input', run);

    const query = new URLSearchParams(window.location.search).get('q');
    if (query) {
      input.value = query;
      run();
    }
  });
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
