import { deflateSync } from 'node:zlib'
import { nativeImage } from 'electron'

/**
 * Brand mark geometry (normalized 0..1 space).
 *
 * An abstract "M" framed by a rounded screen rectangle, with a small
 * record dot near the top-right corner. Strokes are computed with
 * signed-distance primitives and rasterized into a PNG at runtime, so
 * MScreen has a real, consistent icon everywhere without shipping
 * binary assets.
 */

interface Segment {
  kind: 'segment'
  ax: number
  ay: number
  bx: number
  by: number
  radius: number
}

interface Ring {
  kind: 'ring'
  x: number
  y: number
  w: number
  h: number
  radius: number
  stroke: number
}

interface Circle {
  kind: 'circle'
  x: number
  y: number
  radius: number
}

type Primitive = Segment | Ring | Circle

const MARK_PRIMITIVES: Primitive[] = [
  {
    kind: 'ring',
    x: 0.06,
    y: 0.12,
    w: 0.88,
    h: 0.78,
    radius: 0.14,
    stroke: 0.055
  },
  { kind: 'segment', ax: 0.24, ay: 0.3, bx: 0.24, by: 0.76, radius: 0.075 },
  { kind: 'segment', ax: 0.24, ay: 0.3, bx: 0.5, by: 0.7, radius: 0.075 },
  { kind: 'segment', ax: 0.76, ay: 0.3, bx: 0.5, by: 0.7, radius: 0.075 },
  { kind: 'segment', ax: 0.76, ay: 0.3, bx: 0.76, by: 0.76, radius: 0.075 },
  { kind: 'circle', x: 0.76, y: 0.22, radius: 0.045 }
]

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

function crc32(buffer: Buffer): number {
  let crc = 0xffffffff
  for (const byte of buffer) {
    crc ^= byte
    for (let k = 0; k < 8; k++) {
      crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1))
    }
  }
  return (crc ^ 0xffffffff) >>> 0
}

function chunk(type: string, data: Buffer): Buffer {
  const typeBuffer = Buffer.from(type, 'ascii')
  const length = Buffer.alloc(4)
  length.writeUInt32BE(data.length, 0)
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])), 0)
  return Buffer.concat([length, typeBuffer, data, crc])
}

function encodePNG(width: number, height: number, rgba: Buffer): Buffer {
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 6 // color type RGBA
  // compression, filter, interlace default to 0

  const stride = width * 4
  const raw = Buffer.alloc((stride + 1) * height)
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0 // filter: none
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride)
  }

  return Buffer.concat([
    PNG_SIGNATURE,
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0))
  ])
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

function sdSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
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

function sdRoundedRect(px: number, py: number, cx: number, cy: number, hw: number, hh: number, r: number): number {
  const qx = Math.abs(px - cx) - (hw - r)
  const qy = Math.abs(py - cy) - (hh - r)
  const ox = Math.max(qx, 0)
  const oy = Math.max(qy, 0)
  return Math.sqrt(ox * ox + oy * oy) + Math.min(Math.max(qx, qy), 0) - r
}

function primitiveCoverage(px: number, py: number, prim: Primitive): number {
  let d: number
  switch (prim.kind) {
    case 'segment':
      d = sdSegment(px, py, prim.ax, prim.ay, prim.bx, prim.by) - prim.radius
      break
    case 'ring': {
      const outer = sdRoundedRect(px, py, prim.x + prim.w / 2, prim.y + prim.h / 2, prim.w / 2, prim.h / 2, prim.radius)
      const inner = sdRoundedRect(
        px,
        py,
        prim.x + prim.w / 2,
        prim.y + prim.h / 2,
        prim.w / 2 - prim.stroke,
        prim.h / 2 - prim.stroke,
        Math.max(prim.radius - prim.stroke, 0)
      )
      d = Math.max(outer, -inner)
      break
    }
    case 'circle':
      d = Math.sqrt((px - prim.x) ** 2 + (py - prim.y) ** 2) - prim.radius
      break
  }
  return clamp(0.5 - d, 0, 1)
}

function coverageAt(px: number, py: number, primitives: Primitive[]): number {
  let value = 0
  for (const prim of primitives) {
    value = Math.max(value, primitiveCoverage(px, py, prim))
  }
  return value
}

function rasterizeMark(size: number, color: [number, number, number]): Buffer {
  const rgba = Buffer.alloc(size * size * 4)
  const aa = 1.5 / size
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x + 0.5) / size
      const v = (y + 0.5) / size
      // Supersample 2x2 for crisper edges at small sizes.
      const samples = [
        coverageAt(u - aa * 0.25, v - aa * 0.25, MARK_PRIMITIVES),
        coverageAt(u + aa * 0.25, v - aa * 0.25, MARK_PRIMITIVES),
        coverageAt(u - aa * 0.25, v + aa * 0.25, MARK_PRIMITIVES),
        coverageAt(u + aa * 0.25, v + aa * 0.25, MARK_PRIMITIVES)
      ]
      const alpha = Math.round((255 * samples.reduce((sum, sample) => sum + sample, 0)) / 4)
      const offset = (y * size + x) * 4
      rgba[offset] = color[0]
      rgba[offset + 1] = color[1]
      rgba[offset + 2] = color[2]
      rgba[offset + 3] = alpha
    }
  }
  return rgba
}

export function createMarkPNG(size: number, dark: boolean): Buffer {
  const color: [number, number, number] = dark ? [20, 20, 20] : [245, 245, 245]
  return encodePNG(size, size, rasterizeMark(size, color))
}

export function createMarkImage(size: number, dark: boolean): Electron.NativeImage {
  return nativeImage.createFromBuffer(createMarkPNG(size, dark))
}
