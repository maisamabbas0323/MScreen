/**
 * Generates the packaged application icons (resources/icon.png, icon.ico,
 * icon.icns) from the same brand geometry used at runtime by
 * src/main/icon.ts. Run with:  node scripts/gen-icons.mjs
 */

import { deflateSync } from 'node:zlib'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const resourcesDir = join(root, 'resources')
mkdirSync(resourcesDir, { recursive: true })

// --- brand geometry (matches src/main/icon.ts) -------------------------

const MARK = {
  bg: [13, 13, 17], // #0d0d11
  mark: [95, 124, 255], // #5f7cff
  dot: [255, 69, 58] // #ff453a
}

const segments = [
  [0.24, 0.3, 0.24, 0.76],
  [0.24, 0.3, 0.5, 0.7],
  [0.76, 0.3, 0.5, 0.7],
  [0.76, 0.3, 0.76, 0.76]
]
const strokeRadius = 0.075
const dot = { x: 0.76, y: 0.22, radius: 0.045 }
const frame = { x: 0.06, y: 0.12, w: 0.88, h: 0.78, radius: 0.14 }

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value))
}

function sdSegment(px, py, ax, ay, bx, by) {
  const abx = bx - ax
  const aby = by - ay
  const apx = px - ax
  const apy = py - ay
  const len2 = abx * abx + aby * aby
  const t = clamp((apx * abx + apy * aby) / len2, 0, 1)
  const dx = apx - abx * t
  const dy = apy - aby * t
  return Math.sqrt(dx * dx + dy * dy)
}

function sdRoundedRect(px, py, cx, cy, hw, hh, r) {
  const qx = Math.abs(px - cx) - (hw - r)
  const qy = Math.abs(py - cy) - (hh - r)
  const ox = Math.max(qx, 0)
  const oy = Math.max(qy, 0)
  return Math.sqrt(ox * ox + oy * oy) + Math.min(Math.max(qx, qy), 0) - r
}

// --- rasterizer ---------------------------------------------------------

function sampleColor(u, v) {
  // returns [r, g, b, a]
  if (sdRoundedRect(u, v, frame.x + frame.w / 2, frame.y + frame.h / 2, frame.w / 2, frame.h / 2, frame.radius) <= 0) {
    return [...MARK.bg, 1]
  }
  for (const [ax, ay, bx, by] of segments) {
    if (sdSegment(u, v, ax, ay, bx, by) <= strokeRadius) return [...MARK.mark, 1]
  }
  if (Math.sqrt((u - dot.x) ** 2 + (v - dot.y) ** 2) <= dot.radius) return [...MARK.dot, 1]
  return [0, 0, 0, 0]
}

function rasterize(size) {
  const rgba = Buffer.alloc(size * size * 4)
  const samples = 4
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0
      let g = 0
      let b = 0
      let a = 0
      for (let i = 0; i < samples; i++) {
        for (let j = 0; j < samples; j++) {
          const u = (x + (i + 0.5) / samples) / size
          const v = (y + (j + 0.5) / samples) / size
          const [cr, cg, cb, ca] = sampleColor(u, v)
          r += cr * ca
          g += cg * ca
          b += cb * ca
          a += ca
        }
      }
      const total = samples * samples
      const offset = (y * size + x) * 4
      rgba[offset] = Math.round(r / total)
      rgba[offset + 1] = Math.round(g / total)
      rgba[offset + 2] = Math.round(b / total)
      rgba[offset + 3] = Math.round((a / total) * 255)
    }
  }
  return rgba
}

// --- PNG encoder ----------------------------------------------------------

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

function crc32(buffer) {
  let crc = 0xffffffff
  for (const byte of buffer) {
    crc ^= byte
    for (let k = 0; k < 8; k++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1))
  }
  return (crc ^ 0xffffffff) >>> 0
}

function chunk(type, data) {
  const typeBuffer = Buffer.from(type, 'ascii')
  const length = Buffer.alloc(4)
  length.writeUInt32BE(data.length, 0)
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])), 0)
  return Buffer.concat([length, typeBuffer, data, crc])
}

function encodePNG(size, rgba) {
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  const stride = size * 4
  const raw = Buffer.alloc((stride + 1) * size)
  for (let y = 0; y < size; y++) {
    raw[y * (stride + 1)] = 0
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride)
  }
  return Buffer.concat([
    PNG_SIGNATURE,
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0))
  ])
}

// --- containers ----------------------------------------------------------

// Windows .ico stores each size as a BITMAPINFOHEADER + bottom-up BGRA
// pixels (+ AND mask). Electron-builder's resedit cannot parse PNG-compressed
// entries, so DIB images are required for the .ico.
function dibFor(size, rgba) {
  const stride = size * 4
  const header = Buffer.alloc(40)
  header.writeUInt32LE(40, 0) // biSize
  header.writeInt32LE(size, 4) // biWidth
  header.writeInt32LE(size * 2, 8) // biHeight (XOR + AND planes)
  header.writeUInt16LE(1, 12) // biPlanes
  header.writeUInt16LE(32, 14) // biBitCount
  header.writeUInt32LE(0, 16) // biCompression = BI_RGB
  header.writeUInt32LE(stride * size, 20) // biSizeImage

  const pixels = Buffer.alloc(stride * size)
  for (let y = 0; y < size; y++) {
    const srcStart = (size - 1 - y) * stride
    const dstStart = y * stride
    for (let x = 0; x < size; x++) {
      const src = srcStart + x * 4
      const dst = dstStart + x * 4
      pixels[dst] = rgba[src + 2] // B
      pixels[dst + 1] = rgba[src + 1] // G
      pixels[dst + 2] = rgba[src] // R
      pixels[dst + 3] = rgba[src + 3] // A
    }
  }

  const maskRowBytes = Math.ceil(size / 32) * 4
  const andMask = Buffer.alloc(maskRowBytes * size)
  return Buffer.concat([header, pixels, andMask])
}

function writeICO(sizes, getRgba) {
  const images = sizes.map((size) => dibFor(size, getRgba(size)))
  const header = Buffer.alloc(6)
  header.writeUInt16LE(0, 0)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(images.length, 4)

  const entries = []
  let offset = 6 + 16 * images.length
  for (let i = 0; i < images.length; i++) {
    const size = sizes[i]
    const entry = Buffer.alloc(16)
    entry[0] = size >= 256 ? 0 : size
    entry[1] = size >= 256 ? 0 : size
    entry.writeUInt16LE(1, 4)
    entry.writeUInt16LE(32, 6)
    entry.writeUInt32LE(images[i].length, 8)
    entry.writeUInt32LE(offset, 12)
    entries.push(entry)
    offset += images[i].length
  }
  return Buffer.concat([header, ...entries, ...images])
}

function writeICNS(sizes, getPng) {
  const types = { 16: 'icp4', 32: 'icp5', 64: 'icp6', 128: 'ic07', 256: 'ic08', 512: 'ic09' }
  const chunks = []
  for (const [size, type] of Object.entries(types)) {
    if (!sizes.includes(Number(size))) continue
    const data = getPng(Number(size))
    const header = Buffer.alloc(8)
    header.write(type, 0, 'ascii')
    header.writeUInt32BE(8 + data.length, 4)
    chunks.push(header, data)
  }
  const total = 8 + Buffer.concat(chunks).length
  const header = Buffer.alloc(8)
  header.write('icns', 0, 'ascii')
  header.writeUInt32BE(total, 4)
  return Buffer.concat([header, ...chunks])
}

// --- output ---------------------------------------------------------------

const sizes = [16, 24, 32, 48, 64, 128, 256, 512]
const pngBySize = new Map(sizes.map((size) => [size, encodePNG(size, rasterize(size))]))

writeFileSync(join(resourcesDir, 'icon.png'), pngBySize.get(512))
writeFileSync(join(resourcesDir, 'icon.ico'), writeICO([16, 24, 32, 48, 64, 128, 256], (size) => rasterize(size)))
writeFileSync(join(resourcesDir, 'icon.icns'), writeICNS([16, 32, 64, 128, 256, 512], (size) => pngBySize.get(size)))

console.log('Wrote resources/icon.png, icon.ico, icon.icns')
