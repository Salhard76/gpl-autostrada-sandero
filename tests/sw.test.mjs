import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
function serviceWorkerContext(cacheEntries = {}) {
  const listeners = new Map();
  const cache = {
    match: async key => cacheEntries[typeof key === 'string' ? key : key.url] || null,
    put: async () => {}
  };
  const context = vm.createContext({
    URL,
    Response,
    Request,
    self: {
      location: { origin: 'https://example.test' },
      addEventListener: (name, fn) => listeners.set(name, fn),
      skipWaiting: async () => {},
      clients: { claim: async () => {} }
    },
    caches: { open: async () => cache, keys: async () => [], delete: async () => {} },
    fetch: async () => { throw new Error('offline'); }
  });
  vm.runInContext(source, context);
  return listeners.get('fetch');
}

test('offline: una risorsa JS non riceve index.html come fallback', async () => {
  const handler = serviceWorkerContext({ './': new Response('<html>home</html>', { headers: { 'content-type': 'text/html' } }) });
  let responsePromise;
  handler({ request: { method: 'GET', url: 'https://example.test/app.js', mode: 'same-origin' }, respondWith: p => { responsePromise = p; } });
  const response = await responsePromise;
  assert.equal(response.type, 'error');
});

test('offline: una navigazione HTML può usare la shell cached', async () => {
  const shell = new Response('<html>home</html>', { headers: { 'content-type': 'text/html' } });
  const handler = serviceWorkerContext({ './': shell });
  let responsePromise;
  handler({ request: { method: 'GET', url: 'https://example.test/route', mode: 'navigate' }, respondWith: p => { responsePromise = p; } });
  const response = await responsePromise;
  assert.equal(await response.text(), '<html>home</html>');
});
