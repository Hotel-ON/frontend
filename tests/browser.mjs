import puppeteer from 'puppeteer-core'
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
const url = 'http://127.0.0.1:5180/?preview='
const dir = '.hallmark/shots'
mkdirSync(dir, { recursive: true })
const browser = await puppeteer.launch({ channel: 'chrome', headless: true })
const errors = []
const p = await browser.newPage()
p.setDefaultTimeout(5000)
p.on('pageerror', (e) => {
  console.error(e.message)
  errors.push(e.message)
})
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const size = (width, height) => p.setViewport({ width, height })
const click = async (s) => {
  await p.waitForSelector(s, { visible: true })
  await p.click(s)
}
const close = () => click('dialog .close')
async function shot(name) {
  await p.evaluate(() => document.fonts.ready)
  await wait(350)
  await p.screenshot({ path: dir + '/' + name + '.png' })
}
try {
  await size(375, 812)
  await p.goto(url + 'day', { waitUntil: 'networkidle2' })
  assert.equal(await p.$('.entry'), null)
  await shot('day-phone')
  await size(1280, 800)
  await shot('day-desktop')
  await p.goto(url + 'night', { waitUntil: 'networkidle2' })
  assert.equal((await p.$$('.balcony')).length, 44)
  await shot('night-desktop')
  await click('nav button')
  await shot('read-only')
  await close()
  for (const [width, height] of [
    [1920, 1080],
    [2560, 1080],
    [1440, 900],
    [390, 844],
    [820, 390],
  ]) {
    await size(width, height)
    const ratio = await p.$eval('.world', (el) => el.clientWidth / el.clientHeight)
    assert(Math.abs(ratio - 1672 / 941) < 0.01)
    if (width === 1920 || width === 2560) await shot('wide' + width)
  }
  await size(375, 812)
  await shot('night-phone')
  await size(1280, 800)
  await click('.door')
  await shot('login')
  await click('.login .primary')
  await p.waitForSelector('.name input')
  await p.type('.name input', '고요' + String(Date.now()).slice(-4))
  await click('.name .primary')
  await p.waitForSelector('.in .wings')
  await click('.wings button:first-child')
  await click('.purposes button:nth-child(3)')
  await shot('checkin')
  await size(375, 812)
  await shot('checkin-phone')
  await click('.in .primary')
  await p.waitForSelector('.mine')
  await p.waitForFunction(() => {
    const level = Number(getComputedStyle(document.querySelector('.mine .light')).opacity)
    return level > 0 && level < 1 && !document.querySelector('dialog')
  })
  await p.waitForSelector('.key')
  await shot('key-phone')
  await close()
  await shot('stay-phone')
  await size(1280, 800)
  assert(await p.$eval('.disc', (el) => el.getBoundingClientRect().right < innerWidth / 4))
  assert(await p.$eval('footer .item', (el) => el.getBoundingClientRect().left > innerWidth * 0.75))
  await shot('stay')
  const viewer = await (await browser.createBrowserContext()).newPage()
  await viewer.goto(url + 'night', { waitUntil: 'networkidle2' })
  await viewer.waitForSelector('.window')
  assert.equal(await viewer.$('.window .plaque'), null)
  await viewer.click('.window')
  await viewer.waitForSelector('.room .plaque')
  await viewer.close()
  await size(768, 1024)
  await shot('stay-tablet')
  await size(820, 390)
  await shot('landscape')
  await size(1280, 800)
  await click('.window')
  await p.waitForSelector('.room')
  assert(await p.$eval('.room', (el) => el.getAnimations().some((a) => a.animationName === 'approach')))
  await wait(340)
  await shot('room')
  await close()
  await click('.sound')
  await click('.sound')
  await click('.track')
  await shot('lounge')
  await close()
  await click('footer .item')
  await shot('letter')
  await close()
  await click('nav button:nth-child(2)')
  await click('.shortcuts button')
  await shot('alarm')
  await click('.alarm .primary')
  await p.waitForSelector('.alarm', { hidden: true })
  await click('nav button:nth-child(2)')
  await click('.alarm .secondary')
  await p.waitForSelector('.alarm input')
  await close()
  await click('nav button')
  await p.waitForSelector('textarea')
  await p.type('textarea', 'www.test.com')
  assert(await p.$('.book .primary:disabled'))
  await p.click('textarea', { clickCount: 3 })
  await p.keyboard.press('Backspace')
  await p.type('textarea', '테스트')
  await click('.book .primary')
  await p.waitForSelector('article')
  for (const note of ['테스트 두 번째 글', '테스트 세 번째 글']) {
    await p.waitForSelector('textarea:placeholder-shown')
    await p.type('textarea', note)
    await click('.book .primary')
    await p.waitForSelector('textarea:placeholder-shown')
  }
  await shot('book')
  await click('button[aria-label="다음 장"]')
  assert.equal(await p.$eval('.pager [aria-current]', (el) => el.textContent), '2')
  await size(375, 812)
  await shot('book-mobile')
  await click('.flip')
  await shot('book-writing')
  await size(1280, 800)
  await close()
  await click('nav button:nth-child(3)')
  await shot('membership')
  await close()
  await click('nav button:last-child')
  const lamp = await p.$('.mine .light')
  await click('.leave .primary')
  await p.waitForFunction(
    (el) => {
      const level = Number(getComputedStyle(el).opacity)
      return level > 0 && level < 1 && !document.querySelector('dialog')
    },
    {},
    lamp,
  )
  await p.waitForSelector('.ticket')
  await shot('receipt')
  assert(
    await p.$eval(
      '.receipt a',
      (a) => a.href.startsWith('data:image/png;base64,') && a.download.endsWith('.png'),
    ),
  )
  await click('.survey button')
  await p.waitForSelector('p.survey')
  await close()
  await click('nav button:last-child')
  await click('.member .listButton')
  await click('.history .listButton')
  await p.waitForSelector('.ticket')
  await click('.past .back')
  await click('.history .back')
  await click('.member .listButton:last-child')
  await click('.settings .warn')
  await click('.delete .primary')
  await p.waitForSelector('dialog', { hidden: true })
  assert(!(await p.$('.window')))
  assert.deepEqual(errors, [])
  console.log('Browser checks passed')
} catch (e) {
  console.error(await p.evaluate(() => document.body.innerText))
  await shot('failure')
  throw e
} finally {
  await browser.close()
}
