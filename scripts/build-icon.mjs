/**
 * Generates build/icon.png (1024x1024) and build/icon.icns from build/icon.svg.
 * Runs inside Electron (npm run icon) so the SVG is rasterized by Chromium; the .icns
 * is assembled with the macOS tools sips and iconutil. electron-builder picks up
 * build/icon.icns automatically.
 */
import { app, BrowserWindow } from 'electron'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const buildDir = join(root, 'build')
const svg = join(buildDir, 'icon.svg')
const png = join(buildDir, 'icon.png')
const icns = join(buildDir, 'icon.icns')
const iconset = join(buildDir, 'icon.iconset')

app.whenReady().then(async () => {
  const win = new BrowserWindow({
    show: false,
    width: 1024,
    height: 1024,
    useContentSize: true,
    transparent: true,
    frame: false,
    webPreferences: { offscreen: true, zoomFactor: 1 }
  })
  win.webContents.setZoomFactor(1)
  const html = `<!doctype html><html><head><style>html,body{margin:0;background:transparent;overflow:hidden}img{display:block;width:1024px;height:1024px}</style></head><body><img src="data:image/svg+xml;base64,${readFileSync(svg).toString('base64')}"></body></html>`
  await win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html))
  await new Promise((r) => setTimeout(r, 300))
  let image = await win.webContents.capturePage({ x: 0, y: 0, width: 1024, height: 1024 })
  if (image.getSize().width !== 1024) image = image.resize({ width: 1024, height: 1024, quality: 'best' })
  writeFileSync(png, image.toPNG())

  rmSync(iconset, { recursive: true, force: true })
  mkdirSync(iconset)
  for (const size of [16, 32, 128, 256, 512]) {
    for (const scale of [1, 2]) {
      const px = size * scale
      const name = scale === 1 ? `icon_${size}x${size}.png` : `icon_${size}x${size}@2x.png`
      execFileSync('sips', ['-z', String(px), String(px), png, '--out', join(iconset, name)], { stdio: 'ignore' })
    }
  }
  execFileSync('iconutil', ['-c', 'icns', iconset, '-o', icns])
  rmSync(iconset, { recursive: true, force: true })
  console.log(`Icon written: ${png}\nIcon written: ${icns}`)
  app.quit()
})
