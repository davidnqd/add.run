// Downloads a schema. Its policy allows other sites but no eval, and it never sees the document.
const LIMIT = 2 * 1024 * 1024;

self.onmessage = async ({ data: { url } }) => {
  try {
    const response = await fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer' });
    if (!response.ok) throw new Error(`The schema address answered ${response.status}`);
    const text = await response.text();
    if (text.length > LIMIT) throw new Error('The schema is over 2 MB');
    self.postMessage({ text });
  } catch (error) {
    self.postMessage({ failure: error.message === 'Failed to fetch' ? 'Could not download the schema. The site may not allow it.' : error.message });
  }
};
