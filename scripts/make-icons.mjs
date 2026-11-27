// Génère les icônes PNG de la PWA à partir d'un SVG (utilise Playwright/Chromium).
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const { chromium } = require('playwright')
import { writeFileSync } from 'node:fs'

const svg = (pad) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#34d399"/><stop offset="1" stop-color="#0ea5e9"/></linearGradient></defs><rect width="512" height="512" rx="${pad ? 0 : 112}" fill="url(#g)"/><text x="256" y="${pad ? 330 : 350}" font-family="Arial, Helvetica, sans-serif" font-weight="800" font-size="${pad ? 220 : 280}" text-anchor="middle" fill="#fff">€</text></svg>`

const browser = await chromium.launch()
const page = await browser.newPage()
for (const [name, size, maskable] of [['icon-192.png', 192], ['icon-512.png', 512], ['icon-512-maskable.png', 512, true], ['apple-touch-icon.png', 180, true]]) {
  await page.setViewportSize({ width: size, height: size })
  await page.setContent(`<html><body style="margin:0">${svg(maskable).replace('<svg ', `<svg width="${size}" height="${size}" `)}</body></html>`)
  writeFileSync(`public/${name}`, await page.screenshot({ omitBackground: true }))
}
await browser.close()
console.log('Icônes générées')
