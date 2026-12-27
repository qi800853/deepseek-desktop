import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import sharp from 'sharp'
import pngToIco from 'png-to-ico'

const root = resolve(import.meta.dirname, '..')
const buildDir = resolve(root, 'build')
const svgPath = resolve(buildDir, 'icon.svg')
const svg = await readFile(svgPath)

await mkdir(buildDir, { recursive: true })

const sizes = [512, 256, 128, 64, 48, 32, 16]
for (const size of sizes) {
  await sharp(svg, { density: 384 }).resize(size, size).png().toFile(resolve(buildDir, `icon-${size}.png`))
}
await sharp(svg, { density: 384 }).resize(512, 512).png().toFile(resolve(buildDir, 'icon.png'))

const icoSources = await Promise.all(
  [256, 128, 64, 48, 32, 16].map((size) => readFile(resolve(buildDir, `icon-${size}.png`)))
)
const ico = await pngToIco(icoSources)
await writeFile(resolve(buildDir, 'icon.ico'), ico)

console.log(`Generated build/icon.png, build/icon.ico and ${sizes.length} PNG sizes.`)
