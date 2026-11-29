// Brings the add.run zone's cache settings and security headers to the state below.
// Shows what would change; --apply makes the changes, --enforce also stops report-only mode.
// The token is read from the macOS keychain item "addrun-cloudflare" and never printed.
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const HOST = 'add.run';
const OWNED = 'add.run: ';
// These pages run other people's code and are moving off this host, so they get no policy.
const UNRESTRICTED = ['/stock-macro', '/stock-macro.html', '/stock-symbol', '/stock-symbol.html'];
const WORKERS = {
  // The sealed frame that runs the user's own scripts. It has an opaque origin.
  'script runner': ['/runner.html', "default-src 'none'; script-src 'self' 'unsafe-eval' blob: https:; worker-src blob:; connect-src https:; frame-ancestors 'self'"],
  'schema validation worker': ['/schema.worker.js', "default-src 'none'; script-src 'unsafe-eval'; connect-src https://cdnjs.cloudflare.com"],
  'schema download worker': ['/schema-fetch.worker.js', "default-src 'none'; connect-src https:"],
};
const PAGE_POLICY = "default-src 'self'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'; form-action 'none'; worker-src 'self'; manifest-src 'self'; img-src 'self' data: blob:; script-src 'self' https://cdnjs.cloudflare.com; style-src 'self' https://cdnjs.cloudflare.com; connect-src 'self' https://cdnjs.cloudflare.com";

export const SETTINGS = { browser_cache_ttl: 0, email_obfuscation: 'off', rocket_loader: 'off' };

export function desiredRules({ enforce = false } = {}) {
  const header = enforce ? 'Content-Security-Policy' : 'Content-Security-Policy-Report-Only';
  const ends = (suffix) => `ends_with(http.request.uri.path, "${suffix}")`;
  const policy = (name, expression, value) => ({
    description: OWNED + name,
    expression: `(http.host eq "${HOST}" and ${expression})`,
    action: 'rewrite',
    action_parameters: { headers: { [header]: { operation: 'set', value } } },
    enabled: true,
  });
  const excluded = [`not http.request.uri.path in {${UNRESTRICTED.map((p) => `"${p}"`).join(' ')}}`, ...Object.values(WORKERS).map(([suffix]) => `not ${ends(suffix)}`)];
  return {
    http_response_headers_transform: [
      ...Object.entries(WORKERS).map(([name, [suffix, value]]) => policy(name, ends(suffix), value)),
      policy('pages', excluded.join(' and '), PAGE_POLICY),
    ],
    http_request_cache_settings: [{
      description: `${OWNED}never cache the service worker`,
      expression: `(http.host eq "${HOST}" and http.request.uri.path eq "/sw.js")`,
      action: 'set_cache_settings',
      action_parameters: { cache: false },
      enabled: true,
    }],
  };
}

// Rules made elsewhere are kept; only the ones this script owns are replaced.
export function mergeRules(existing, wanted) {
  const others = existing.filter((rule) => !rule.description?.startsWith(OWNED))
    .map(({ description, expression, action, action_parameters, enabled, ref, logging }) => ({ description, expression, action, action_parameters, enabled, ref, logging }));
  return [...others, ...wanted];
}

export async function run({ request, apply = false, enforce = false, log = console.log }) {
  const call = async (method, path, body) => {
    const { status, data } = await request(method, path, body);
    if (data.success) return data.result;
    if (status === 404 && method === 'GET') return null;
    throw new Error(`${method} ${path}: ${status} ${(data.errors ?? []).map((e) => e.message).join('; ')}`);
  };
  const zone = (await call('GET', `/zones?name=${HOST}`))?.[0];
  if (!zone) throw new Error(`The token can't see the ${HOST} zone`);
  const base = `/zones/${zone.id}`;
  const verb = apply ? 'Changing' : 'Would change';

  for (const [name, value] of Object.entries(SETTINGS)) {
    const current = (await call('GET', `${base}/settings/${name}`)).value;
    if (current === value) continue;
    log(`${verb} ${name}: ${current} -> ${value}`);
    if (apply) await call('PATCH', `${base}/settings/${name}`, { value });
  }
  for (const [phase, wanted] of Object.entries(desiredRules({ enforce }))) {
    const path = `${base}/rulesets/phases/${phase}/entrypoint`;
    const existing = (await call('GET', path))?.rules ?? [];
    const rules = mergeRules(existing, wanted);
    log(`${verb} ${phase}: ${rules.length - wanted.length} other rule(s) kept, ${wanted.length} set`);
    for (const rule of wanted) log(`  ${rule.description}\n    when ${rule.expression}\n    ${JSON.stringify(rule.action_parameters)}`);
    if (apply) await call('PUT', path, { rules });
  }
  log(`${verb} the cache: purge everything`);
  if (apply) await call('POST', `${base}/purge_cache`, { purge_everything: true });
  log(apply ? 'Done.' : 'Nothing was changed. Run again with --apply to make these changes.');
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const token = execFileSync('security', ['find-generic-password', '-s', 'addrun-cloudflare', '-w'], { encoding: 'utf8' }).trim();
  const request = async (method, path, body) => {
    const response = await fetch(`https://api.cloudflare.com/client/v4${path}`, {
      method,
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: body && JSON.stringify(body),
    });
    return { status: response.status, data: await response.json() };
  };
  const flags = process.argv.slice(2);
  await run({ request, apply: flags.includes('--apply'), enforce: flags.includes('--enforce') }).catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
