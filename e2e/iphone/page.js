// Läuft in der Seite selbst: spielt jedes Spiel und misst die Bildrate
(() => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
  const q = (s) => [...document.querySelectorAll(s)]
  const visible = (e) => e && !e.disabled && e.getAttribute('aria-disabled') !== 'true' && !e.closest('[inert]')
  const label = (e) => (e.getAttribute('aria-label') ?? e.textContent).trim()
  const button = (test, root = document) => [...root.querySelectorAll('button')].filter(visible).find((e) => test.test(label(e)))
  const main = () => q('.hauptknopf').at(-1)
  const until = async (test, ms, what) => {
    for (const end = Date.now() + ms; Date.now() < end; await sleep(60)) {
      const r = await test()
      if (r) return r
    }
    throw new Error('Zeit abgelaufen: ' + what)
  }
  const table = (name) => new Promise((resolve, reject) => {
    const open = indexedDB.open('rasieren')
    open.onerror = () => reject(open.error)
    open.onsuccess = () => {
      const all = open.result.transaction(name).objectStore(name).getAll()
      all.onsuccess = () => { open.result.close(); resolve(all.result) }
      all.onerror = () => reject(all.error)
    }
  })
  const type = (input, text) => {
    input.focus()
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, text)
    input.dispatchEvent(new Event('input', { bubbles: true }))
    input.blur()
  }
  const slow = []
  const state = () => ({ hash: location.hash, verborgen: document.hidden, zustand: document.readyState, text: document.body.innerText.replace(/\s+/g, ' ').slice(0, 160) })
  addEventListener('hashchange', () => { changed = performance.now() })
  let changed = 0
  const go = async (path, ready) => {
    const from = performance.now()
    location.hash = path
    let early = null
    await until(() => {
      if (!early && performance.now() - from > 1500) early = state()
      return document.querySelector(ready)
    }, 15000, path).catch((e) => { throw new Error(`${e.message} ${JSON.stringify({ ...state(), hashchange: Math.round(changed - from), frueh: early })}`) })
    const ms = Math.round(performance.now() - from)
    if (ms > 1500) slow.push({ path, ms, hashchange: Math.round(changed - from), frueh: early })
    await sleep(250)
  }
  const press = async (test) => {
    (await until(() => button(test), 10000, 'Knopf ' + test)).click()
    await sleep(150)
  }
  // Der Tisch nimmt Wetten erst an, wenn er geladen ist
  const place = (test) => until(async () => { button(test)?.click(); await sleep(250); return visible(main()) }, 10000, 'Wette ' + test)
  const exitSwitch = () => q('[role=switch]').find((e) => /Automatischer Ausstieg/.test(e.getAttribute('aria-label') ?? e.closest('label')?.textContent ?? e.parentElement.textContent))
  const GAMES = {
    mines: { step: () => button(/^Kachel \d+: Verdeckt/) },
    keno: { before: () => press(/^Zufallsauswahl/) },
    turm: { step: () => q('.turm-etage button').find(visible) },
    crash: { before: async () => {
      const auto = await until(exitSwitch, 10000, 'Schalter')
      if (auto.getAttribute('aria-checked') === 'false') auto.click()
      await sleep(200)
      const field = q('label').find((e) => /Ausstieg bei/.test(e.textContent))
      type(document.getElementById(field.htmlFor), '1,01')
    } },
    'schere-stein-papier': { step: () => button(/^Stein$/) },
    elfmeter: { step: () => q('[aria-label="Zonen im Tor"] button').find(visible) },
    ueberlauf: { step: () => button(/^Füllen/) },
    parcours: { step: () => button(/^Weiter/) },
    'hoeher-tiefer': { step: () => q('[aria-label="Wie fällt die nächste Karte?"] button').find(visible) },
    blackjack: { step: main },
    roulette: { before: () => place(/^Rot/) },
    baccarat: { before: () => place(/^Spieler/) },
  }
  const done = async (id) => (await table('rounds')).filter((r) => r.gameId === id && r.status === 'done').length
  // Zählt mit, wie lange der eigene Code je Bild rechnet
  let work = 0
  const native = window.requestAnimationFrame.bind(window)
  window.requestAnimationFrame = (job) => native((t) => {
    const from = performance.now()
    job(t)
    work += performance.now() - from
  })
  const frames = (ms) => new Promise((resolve) => {
    const gaps = []
    work = 0
    let last = performance.now()
    const start = last
    requestAnimationFrame(function step(t) {
      gaps.push(t - last)
      last = t
      if (t - start < ms) return requestAnimationFrame(step)
      gaps.shift()
      gaps.sort((a, b) => a - b)
      resolve({ fps: +(1000 * gaps.length / gaps.reduce((a, x) => a + x, 0)).toFixed(1), p95: +gaps[Math.floor(gaps.length * 0.95)].toFixed(1), max: +gaps.at(-1).toFixed(1), rechenzeit: +(work / gaps.length).toFixed(2) })
    })
  })
  const extra = new CSSStyleSheet()
  document.adoptedStyleSheets = [extra]

  window.pruefung = {
    async start(name) {
      await until(() => document.querySelector('#profil-name'), 20000, 'Startbildschirm')
      type(document.querySelector('#profil-name'), name)
      await sleep(200)
      button(/^Profil anlegen/).click()
      await until(() => document.querySelector('.lobby'), 10000, 'Lobby')
      return navigator.userAgent
    },
    async offlineReady() {
      await go('/einstellungen', 'h1')
      await until(() => /Offline bereit/.test(document.body.textContent), 40000, 'Offline bereit')
      return { bereit: true, standalone: navigator.standalone === true || matchMedia('(display-mode: standalone)').matches, controller: Boolean(navigator.serviceWorker.controller) }
    },
    async games() {
      await go('/', '.lobby')
      return [...new Set(q('.lobby .kachel > a').map((a) => a.getAttribute('href').replace('#/spiel/', '')))]
    },
    async play(id) {
      await go('/spiel/' + id, '.spiel .rtp')
      const game = GAMES[id] ?? {}
      const count = await done(id)
      await game.before?.()
      await until(() => visible(main()), 15000, id + ': Hauptknopf')
      main().click()
      for (let i = 0; i < 90; i++) {
        await sleep(250)
        if ((await done(id)) > count) return { id, rtp: document.querySelector('.spiel .rtp').textContent }
        if (!game.step) continue
        if (i >= 2 && id !== 'blackjack' && visible(main()) && /Auszahlen/.test(main().textContent)) main().click()
        else game.step()?.click()
      }
      throw new Error(id + ': Runde wurde nicht fertig')
    },
    async books() {
      const [profiles, ledger, rounds] = await Promise.all(['profiles', 'ledger', 'rounds'].map(table))
      return { runden: rounds.length, spiele: new Set(rounds.map((r) => r.gameId)).size, stimmt: profiles.every((p) => p.prunedSum + ledger.filter((l) => l.profileId === p.id).reduce((a, l) => a + l.amount, 0) === p.balance) }
    },
    css(text, ratio) {
      extra.replaceSync(text)
      Object.defineProperty(window, 'devicePixelRatio', { value: ratio, configurable: true })
    },
    async idle() { await go('/wallet', 'h1'); return frames(2000) },
    async plinko() {
      await go('/spiel/plinko', '.plinko canvas')
      let most = 0
      let on = true
      const pressing = (async () => { while (on) { main().click(); most = Math.max(most, Number(main().textContent.match(/(\d+) unterwegs/)?.[1] ?? 0)); await sleep(45) } })()
      await sleep(1500)
      const result = await frames(4000)
      on = false
      await pressing
      // Noch einmal ohne neue Runden: nur die Bewegung der letzten Kugeln
      const falling = await frames(900)
      await sleep(1500)
      return { ...result, kugeln: most, nurFallen: falling.fps }
    },
    async crash() {
      await go('/spiel/crash', '.crash')
      const auto = await until(exitSwitch, 10000, 'Schalter')
      if (auto?.getAttribute('aria-checked') === 'true' && visible(auto)) { auto.click(); await sleep(200) }
      const phase = () => document.querySelector('.crash').dataset.phase
      const bet = () => { if (visible(main()) && /^Setzen/.test(main().textContent)) main().click() }
      // Nur Runden zählen, die während der ganzen Messung steigen
      for (let i = 0; i < 8; i++) {
        // Erst das Ende einer laufenden Runde abwarten, dann setzen. Ohne Bots startet das die Runde sofort.
        await until(() => phase() !== 'running', 90000, 'Ende der Runde')
        await until(() => { bet(); return phase() === 'running' }, 20000, 'Anstieg')
        await sleep(600)
        const result = await frames(3000)
        if (phase() === 'running') return { ...result, runde: i + 1 }
      }
      return { fps: null }
    },
    async bots(on) {
      await go('/einstellungen', 'h1')
      const s = await until(() => q('[role=switch]').find((e) => /Bots bei Crash/.test(e.textContent)), 10000, 'Bots')
      if ((s.getAttribute('aria-checked') === 'true') !== on) s.click()
      await sleep(300)
    },
    /** Zeichenflächen ohne Durchsicht anlegen, nur für den Vergleich */
    opaque(on) {
      const proto = HTMLCanvasElement.prototype
      proto.echt ??= proto.getContext
      proto.getContext = on ? function (kind) { return proto.echt.call(this, kind, { alpha: false }) } : proto.echt
    },
    slow: () => slow,
    done,
  }
  return true
})()
