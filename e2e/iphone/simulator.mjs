// Prüft die gebaute App in Mobile Safari und als installierte App im iPhone-Simulator (nur auf einem Mac mit Xcode und Appium).
// Der Server läuft auf dem Mac selbst. Wird er beendet, ist die App ohne Netz.
import { execFileSync, spawn } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve as absolute } from 'node:path'
import { request } from 'node:http'

const PAGE = readFileSync(new URL('./page.js', import.meta.url), 'utf8')
const URL_APP = 'http://localhost:4199/rasieren/'
const OUT = 'iphone-ergebnis'
mkdirSync(OUT, { recursive: true })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const report = {}
const note = (key, value) => { report[key] = value; console.log(`${key}: ${JSON.stringify(value)}`); writeFileSync(`${OUT}/bericht.json`, JSON.stringify(report, null, 2)) }

// ---------- Simulator ----------
const devices = JSON.parse(execFileSync('xcrun', ['simctl', 'list', 'devices', 'available', '-j'], { encoding: 'utf8' })).devices
const phones = Object.entries(devices).filter(([k]) => k.includes('iOS')).flatMap(([runtime, list]) => list.filter((d) => /^iPhone \d+/.test(d.name)).map((d) => ({ ...d, version: runtime.match(/iOS-(\d+)-(\d+)/).slice(1).join('.') })))
phones.sort((a, b) => parseFloat(b.version) - parseFloat(a.version) || parseInt(b.name.slice(7)) - parseInt(a.name.slice(7)))
const phone = phones[0]
note('gerät', `${phone.name}, iOS ${phone.version}`)
execFileSync('xcrun', ['simctl', 'bootstatus', phone.udid, '-b'], { stdio: 'ignore', timeout: 600_000 })

// ---------- Server und Appium ----------
const run = (command, args) => spawn(command, args, { stdio: ['ignore', 'pipe', 'pipe'], detached: true })
const reachable = (url) => fetch(url).then((r) => r.ok, () => false)
const waitFor = async (test, ms, what) => { for (const end = Date.now() + ms; Date.now() < end; await sleep(500)) { const r = await test(); if (r) return r } throw new Error(`Zeit abgelaufen: ${what}`) }
let server
const online = async () => { server = run('npx', ['vite', 'preview', '--port', '4199', '--strictPort']); await waitFor(() => reachable(URL_APP), 180_000, 'Server') }
const offline = async () => { process.kill(-server.pid); await waitFor(async () => !(await reachable(URL_APP)), 15_000, 'Server aus') }
await online()
const appium = run('appium', ['--port', '4723', '--log-level', 'info', '--log-no-colors', '--keep-alive-timeout', '1800'])
appium.stdout.on('data', (d) => writeFileSync(`${OUT}/appium.log`, d, { flag: 'a' }))
await waitFor(() => reachable('http://127.0.0.1:4723/status'), 180_000, 'Appium')

// ---------- WebDriver ----------
let session
/** Ohne fetch: Dessen Grenze von 5 Minuten reicht nicht, wenn Appium seine Steuerung erst noch übersetzt */
function wd(method, path, body, timeout = 300_000) {
  return new Promise((resolve, reject) => {
    const req = request({ host: '127.0.0.1', port: 4723, method, path: path === '/session' ? path : `/session/${session}${path}`, headers: { 'content-type': 'application/json' }, timeout }, (res) => {
      const parts = []
      res.on('data', (d) => parts.push(d))
      res.on('end', () => {
        const { value } = JSON.parse(Buffer.concat(parts).toString('utf8'))
        if (res.statusCode < 300) resolve(value)
        else reject(new Error(`${path}: ${value?.message ?? res.statusCode}`.slice(0, 600)))
      })
    })
    req.on('timeout', () => req.destroy(new Error(`${path}: keine Antwort`)))
    req.on('error', reject)
    req.end(body && JSON.stringify(body))
  })
}
const execute = (script, ...args) => wd('POST', '/execute/sync', { script, args })
const context = (name) => wd('POST', '/context', { name })
/** Ruft eine Funktion des Seitenskripts auf und wartet auf ihr Ergebnis */
async function page(name, ...args) {
  await execute(`${PAGE.replace(/^\/\/.*\n/, 'if (!window.pruefung) { ')} }
    window.antwort = null
    Promise.resolve().then(() => window.pruefung[arguments[0]](...arguments[1])).then((v) => { window.antwort = { v } }, (e) => { window.antwort = { e: String(e) } })`, name, args)
  const answer = await waitFor(async () => {
    const [ready, value] = await execute('return [Boolean(window.pruefung), window.antwort]')
    if (!ready) throw new Error(`${name}: Die Seite wurde neu geladen (${await execute('return location.href')})`)
    return value
  }, 240_000, name)
  if (answer.e) throw new Error(answer.e)
  return answer.v
}
const shot = async (name) => writeFileSync(`${OUT}/${name}.png`, Buffer.from(await wd('GET', '/screenshot'), 'base64'))
const source = async (name) => { const xml = await wd('GET', '/source'); writeFileSync(`${OUT}/${name}.xml`, xml); return xml }
const find = async (predicate) => (await wd('POST', '/elements', { using: '-ios predicate string', value: predicate })).map((e) => Object.values(e)[0])
const tap = async (predicate, what, ms = 15_000) => {
  const [id] = await waitFor(async () => { const all = await find(predicate); return all.length > 0 && all }, ms, `Element ${what}`)
  await wd('POST', `/element/${id}/click`, {})
  await sleep(900)
}

async function playAll(key) {
  const played = []
  for (const id of await page('games')) played.push(await page('play', id).then(() => `${id} ok`, (e) => `${id} FEHLER ${e.message}`))
  note(key, { gespielt: played.filter((x) => x.endsWith(' ok')).length, fehler: played.filter((x) => !x.endsWith(' ok')), buchungen: await page('books') })
}
async function speed(key) {
  note(`${key} Leerlauf`, await page('idle'))
  note(`${key} Plinko`, await page('plinko'))
  note(`${key} Crash`, await page('crash'))
}

/** Woran liegt die Bildrate? Jede Variante schaltet einen Verdächtigen ab. */
const compare = async () => {
  const layer = '.buehne{background:none!important;box-shadow:none!important}.buehne::before{content:"";position:absolute;inset:0;z-index:-1;pointer-events:none;will-change:transform;background:radial-gradient(120% 90% at 50% 0%,#1a222b 0%,#11161c 62%,#0e1318 100%)}'
  const round = '.buehne{overflow:visible!important;border-radius:0!important;isolation:auto!important}'
  const cut = '*,*::before,*::after{clip-path:none!important}'
  const bars = '.kopf,.tabs,.haupt{position:static!important}'
  const text = '.crash-zahl,.crash-status{text-shadow:none!important}.haupt{background:var(--grund)!important}'
  await page('bots', false)
  for (const [name, css, ratio, opaque] of [
    ['unverändert', '', 3, false],
    ['3-fach undurchsichtig', '', 3, true],
    ['2-fach', '', 2, false],
    ['2-fach undurchsichtig', '', 2, true],
    ['2-fach ohne Rundung', round, 2, false],
    ['2-fach ohne clip-path', cut, 2, false],
    ['2-fach ohne feste Leisten', bars, 2, false],
    ['2-fach Verlauf eigene Ebene', layer, 2, false],
    ['2-fach ohne Schatten', text, 2, false],
    ['2-fach alles', layer + round + cut + bars + text, 2, true],
  ]) {
    await page('css', css, ratio)
    await page('opaque', opaque)
    const short = ({ fps, p95, nurFallen }) => [fps, p95, nurFallen]
    note(`Vergleich ${name}`, { plinko: await page('plinko').then(short, (e) => e.message), crash: await page('crash').then(short, (e) => e.message) })
  }
  note('langsame Wechsel', await page('slow'))
}

let failed = false
const step = async (name, job) => {
  console.log(`\n== ${name}`)
  try { await job() } catch (error) {
    failed = true
    note(`${name} GESCHEITERT`, error.message)
    await shot(`fehler-${name.replace(/\W+/g, '-')}`).catch(() => undefined)
    await context('NATIVE_APP').then(() => source(`fehler-${name.replace(/\W+/g, '-')}`)).catch(() => undefined)
  }
}

const WDA = absolute('wda/WebDriverAgentRunner-Runner.app')
note('fertige Steuerung', existsSync(WDA))
session = (await wd('POST', '/session', { capabilities: { alwaysMatch: {
  platformName: 'iOS', browserName: 'Safari', 'appium:automationName': 'XCUITest', 'appium:udid': phone.udid, 'appium:platformVersion': phone.version,
  'appium:wdaLaunchTimeout': 900_000, 'appium:wdaConnectionTimeout': 900_000, 'appium:newCommandTimeout': 900, 'appium:webviewConnectTimeout': 60_000,
  'appium:includeSafariInWebviews': true, 'appium:additionalWebviewBundleIds': ['*'], 'appium:language': 'en', 'appium:locale': 'en_US',
  ...(existsSync(WDA) ? { 'appium:usePreinstalledWDA': true, 'appium:prebuiltWDAPath': WDA } : {}),
} } }, 1_500_000)).sessionId

const toWeb = async () => context(await waitFor(async () => (await wd('GET', '/contexts')).find((c) => c.startsWith('WEBVIEW')), 60_000, 'Webansicht'))
/** Öffnet die App und wartet, bis sie steht und nicht mehr nachlädt */
const open = async () => {
  await toWeb()
  await wd('POST', '/url', { url: URL_APP })
  await waitFor(() => execute("return document.readyState === 'complete' && Boolean(document.querySelector('.kopf, #profil-name'))"), 60_000, 'App')
  await sleep(6000)
}

await step('Safari', async () => {
  await open()
  await shot('safari-start')
  note('browser', await page('start', 'Simulator'))
  note('Safari bereit', await page('offlineReady'))
  // Safaris Hinweisblase liegt sonst durchscheinend über der App und bremst jedes Bild
  await context('NATIVE_APP')
  if ((await find("name == 'TipView'")).length > 0) await tap("label == 'Close' AND visible == 1", 'Hinweisblase')
  await toWeb()
  await speed('Safari')
  note('Safari langsame Wechsel', await page('slow'))
  await shot('safari')
})

await step('Installieren', async () => {
  await open()
  await context('NATIVE_APP')
  await source('safari-leiste')
  await shot('safari-leiste')
  const direct = await find("label == 'Share' AND visible == 1")
  if (direct.length === 0) await tap("(name CONTAINS[c] 'MoreMenu' OR label == 'More' OR label CONTAINS[c] 'Page Menu') AND visible == 1", 'Seitenmenü')
  await tap("label == 'Share' AND visible == 1", 'Teilen')
  await sleep(1500)
  await source('teilen')
  await shot('teilen')
  for (let i = 0; i < 5 && (await find("label == 'Add to Home Screen' AND visible == 1")).length === 0; i++) {
    const more = await find("(label == 'View More' OR label == 'More') AND type == 'XCUIElementTypeButton' AND visible == 1")
    if (i === 0 && more.length > 0) await wd('POST', `/element/${more.at(-1)}/click`, {})
    else await execute('mobile: swipe', { direction: 'up' })
    await sleep(1200)
  }
  await tap("label == 'Add to Home Screen' AND visible == 1", 'Zum Home-Bildschirm')
  await sleep(1500)
  await source('hinzufuegen')
  await shot('hinzufuegen')
  await tap("label == 'Add' AND visible == 1", 'Hinzufügen')
  await sleep(2500)
})

const openIcon = async () => {
  await execute('mobile: pressButton', { name: 'home' })
  await sleep(1500)
  await execute('mobile: activateApp', { bundleId: 'com.apple.springboard' })
  const icon = "type == 'XCUIElementTypeIcon' AND label ==[c] 'rasieren' AND visible == 1"
  // Neue Symbole landen auf der nächsten Seite
  for (let i = 0; i < 3 && (await find(icon)).length === 0; i++) {
    await execute('mobile: swipe', { direction: 'left' })
    await sleep(1200)
  }
  await shot('home')
  await tap(icon, 'App-Symbol')
  await sleep(6000)
}
const webview = async () => {
  const chosen = await waitFor(async () => {
    const all = await execute('mobile: getContexts', { waitForWebviewMs: 15_000 })
    writeFileSync(`${OUT}/kontexte.json`, JSON.stringify(all, null, 2))
    return all.filter((c) => c.id !== 'NATIVE_APP' && c.url?.includes('/rasieren/')).at(-1)
  }, 90_000, 'Verbindung zur installierten App')
  await context(chosen.id)
}

await step('Installierte App mit Netz', async () => {
  await context('NATIVE_APP')
  await openIcon()
  await shot('app-start')
  await source('app-start')
  await webview()
  await page('start', 'Installiert')
  note('Installierte App bereit', await page('offlineReady'))
  await speed('Installiert')
})

await step('Installierte App ohne Netz', async () => {
  await context('NATIVE_APP')
  await offline()
  // Vollständig beenden, damit wirklich ohne Netz gestartet wird
  await execute('mobile: terminateApp', { bundleId: 'com.apple.webapp' }).catch((e) => note('Beenden', e.message))
  await openIcon()
  await shot('app-offline')
  await webview()
  note('Neustart ohne Netz', await execute("return { profil: document.querySelector('.kopf')?.innerText, neu: performance.now() < 60000, standalone: navigator.standalone === true, netz: null }"))
  await playAll('Ohne Netz')
  note('Installiert langsame Wechsel', await page('slow'))
  await context('NATIVE_APP')
  await shot('app-offline-ende')
})

if (process.env.VERGLEICH) await step('Vergleich', async () => { await webview(); await compare() })

note('fertig', !failed)
await wd('DELETE', '', undefined).catch(() => undefined)
for (const p of [appium, server]) try { process.kill(-p.pid) } catch { /* schon beendet */ }
process.exit(failed ? 1 : 0)
