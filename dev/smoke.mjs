import assert from 'node:assert/strict'
import http from 'node:http'
import { chromium } from 'playwright'

const origin = new URL(process.env.DEV_ORIGIN)
assert.equal(origin.hostname, '127.0.0.1')
assert.ok(origin.port)

// Give Chromium the same origin as the host browser without host networking
// (which is opt-in on Docker Desktop) or exposing the gateway to the LAN.
const proxy = http.createServer((request, response) => {
  const upstream = http.request({
    hostname: 'gateway', port: 8080, path: request.url,
    method: request.method, headers: request.headers,
  }, (result) => {
    response.writeHead(result.statusCode, result.headers)
    result.pipe(response)
  })
  upstream.on('error', () => response.writeHead(502).end('Gateway unavailable'))
  request.pipe(upstream)
})

await new Promise((resolve, reject) => {
  proxy.once('error', reject)
  proxy.listen(Number(origin.port), origin.hostname, resolve)
})

let browser
try {
  browser = await chromium.launch()
  const page = await browser.newPage({ serviceWorkers: 'block' })
  page.setDefaultTimeout(20_000)
  await page.goto(new URL('/login', origin).href)
  await page.getByRole('button', { name: 'Anmelden', exact: true }).click()
  await page.locator('#username').fill('admin@schreinerei.test')
  const password = page.locator('#password')
  if (!(await password.isVisible())) await page.locator('#kc-login').click()
  await password.fill('local-demo-only')

  const me = page.waitForResponse(response =>
    response.url() === new URL('/api/v1/auth/me', origin).href)
  const [identity] = await Promise.all([me, page.locator('#kc-login').click()])
  if (!identity.ok()) throw new Error(`Authenticated identity: ${identity.status()} ${await identity.text()}`)
  assert.equal((await identity.json()).role, 'admin')

  const authorization = await identity.request().headerValue('authorization')
  assert.match(authorization ?? '', /^Bearer /)
  const categories = await page.request.get(new URL('/api/v1/inventory/categories', origin).href, {
    headers: { authorization },
  })
  if (!categories.ok()) throw new Error(`Inventory: ${categories.status()} ${await categories.text()}`)
  assert.match(await categories.text(), /Demo-Holz/)
  await page.getByRole('heading', { name: 'Dashboard', exact: true }).waitFor()
  console.log('PASS: browser PKCE login, authenticated identity, and seeded tenant inventory')
} finally {
  await browser?.close()
  proxy.close()
}
