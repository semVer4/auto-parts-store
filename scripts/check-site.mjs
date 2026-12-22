import assert from 'node:assert/strict'
import { setTimeout as wait } from 'node:timers/promises'

const site = new URL(process.argv[2] ?? 'https://autopartsst.netlify.app/')

async function get(path, type) {
  const url = new URL(path, site)
  assert.equal(url.origin, site.origin, 'Unexpected asset origin')
  const response = await fetch(url, { signal: AbortSignal.timeout(15000), redirect: 'error' })
  assert.equal(response.status, 200, url.pathname + ' returned ' + response.status)
  assert.match(
    response.headers.get('content-type') ?? '',
    type,
    'Unexpected type for ' + url.pathname,
  )
  return response
}

async function check() {
  const html = await (await get('/', /text\/html/)).text()
  assert.match(html, /АвтоДеталь/)
  const script = html.match(/<script [^>]*src="([^"]+\.js)"/)?.[1]
  const css = html.match(/<link [^>]*href="([^"]+\.css)"/)?.[1]
  assert.ok(script && css, 'Missing JS or CSS in the production build')
  const [js, styles, api] = await Promise.all([
    get(script, /javascript/),
    get(css, /text\/css/),
    get('/api/orders', /application\/json/),
  ])
  const code = await js.text()
  assert.ok(code.includes('/analytics') && code.includes('/catalog'), 'Missing storefront routes')
  assert.ok((await styles.text()).includes('.hero'), 'Missing storefront CSS')
  const data = await api.json()
  // A fresh visitor should never see another visitor's orders. Never log the body or cookie.
  assert.ok(
    Array.isArray(data?.orders) && data.orders.length === 0,
    'Unexpected new session response',
  )
  console.log('OK', site.hostname, script, css, '/api/orders')
}

try {
  await check()
} catch {
  await wait(5000)
  await check()
}
