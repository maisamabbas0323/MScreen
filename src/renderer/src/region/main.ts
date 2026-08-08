import type { RegionRect } from '@shared/types'

const canvas = document.getElementById('preview') as HTMLCanvasElement
const context = canvas.getContext('2d')
if (!context) throw new Error('Canvas not available')
const ctx = context

const actions = document.getElementById('actions') as HTMLDivElement
const hint = document.getElementById('hint') as HTMLDivElement
const dimensions = document.getElementById('dimensions') as HTMLSpanElement
const recordBtn = document.getElementById('record') as HTMLButtonElement
const cancelBtn = document.getElementById('cancel') as HTMLButtonElement

const MIN_SIZE = 16
const SLOP = 4

let video: HTMLVideoElement | null = null
let videoWidth = 0
let videoHeight = 0

let dragStart: { x: number; y: number } | null = null
let dragCurrent: { x: number; y: number } | null = null
let dragMoved = false
let selection: RegionRect | null = null

function toCanvasPoint(clientX: number, clientY: number): { x: number; y: number } {
  const rect = canvas.getBoundingClientRect()
  return {
    x: ((clientX - rect.left) / rect.width) * canvas.width,
    y: ((clientY - rect.top) / rect.height) * canvas.height
  }
}

function clampPoint(point: { x: number; y: number }): { x: number; y: number } {
  return {
    x: Math.min(Math.max(point.x, 0), canvas.width),
    y: Math.min(Math.max(point.y, 0), canvas.height)
  }
}

function normalizeRegion(a: { x: number; y: number }, b: { x: number; y: number }): RegionRect {
  const x = Math.min(a.x, b.x)
  const y = Math.min(a.y, b.y)
  const width = Math.max(a.x, b.x) - x
  const height = Math.max(a.y, b.y) - y
  return { x: Math.round(x), y: Math.round(y), width: Math.round(width), height: Math.round(height) }
}

function liveRect(): RegionRect | null {
  if (dragStart && dragCurrent) return normalizeRegion(dragStart, dragCurrent)
  return selection
}

function drawLabel(rect: RegionRect): void {
  const text = `${rect.width} × ${rect.height}`
  const fontSize = 13
  ctx.font = `600 ${fontSize}px system-ui, sans-serif`
  const textWidth = ctx.measureText(text).width
  const padX = 9
  const padY = 5
  const labelW = textWidth + padX * 2
  const labelH = fontSize + padY * 2

  let x = rect.x + 4
  let y = rect.y - labelH - 6
  if (y < 4) y = rect.y + rect.height + 6
  if (y + labelH > canvas.height - 4) y = Math.max(4, rect.y - labelH - 6)
  x = Math.min(Math.max(x, 4), Math.max(4, canvas.width - labelW - 4))

  ctx.beginPath()
  ctx.roundRect(x, y, labelW, labelH, 7)
  ctx.fillStyle = 'rgba(12, 12, 14, 0.86)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)'
  ctx.lineWidth = 1
  ctx.stroke()

  ctx.fillStyle = '#f4f4f4'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, x + padX, y + labelH / 2 + 0.5)
  ctx.textBaseline = 'alphabetic'
}

function renderOverlay(): void {
  if (videoWidth === 0 || videoHeight === 0) return
  const rect = liveRect()

  // Dim everything outside the current selection.
  ctx.beginPath()
  ctx.rect(0, 0, canvas.width, canvas.height)
  if (rect) ctx.rect(rect.x, rect.y, rect.width, rect.height)
  ctx.fillStyle = rect ? 'rgba(0, 0, 0, 0.55)' : 'rgba(0, 0, 0, 0.06)'
  ctx.fill(rect ? 'evenodd' : 'nonzero')

  if (!rect) return

  // Outer bright halo, then the crisp accent border. Only ever one
  // rectangle is stroked — the canvas is cleared fully each frame.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)'
  ctx.lineWidth = 1
  ctx.strokeRect(rect.x - 1, rect.y - 1, rect.width + 2, rect.height + 2)

  ctx.strokeStyle = '#5f7cff'
  ctx.lineWidth = 2
  ctx.strokeRect(rect.x + 0.5, rect.y + 0.5, rect.width - 1, rect.height - 1)

  drawLabel(rect)
}

let rafId = 0
let drawQueued = true
let lastDrawAt = 0
let previewFailed = false
const FRAME_INTERVAL_MS = 33 // ~30 fps preview cap — plenty for a selector

/** Marks the overlay dirty; the rAF loop redraws at most once per interval. */
function requestDraw(): void {
  drawQueued = true
}

function drawOnce(): void {
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  if (video && video.readyState >= 2) {
    try {
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
    } catch {
      // A frame may momentarily be unreadable; the cleared canvas below
      // still shows the current selection overlay without any trails.
    }
  } else if (previewFailed) {
    ctx.fillStyle = 'rgba(244, 244, 244, 0.72)'
    ctx.font = '500 14px system-ui, sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText(
      'Live preview is taking a moment — you can still drag to select a region',
      canvas.width / 2,
      canvas.height / 2
    )
    ctx.textAlign = 'left'
  }
  renderOverlay()
}

function drawLoop(): void {
  const now = performance.now()
  if (drawQueued && now - lastDrawAt >= FRAME_INTERVAL_MS) {
    drawQueued = false
    lastDrawAt = now
    drawOnce()
  }
  rafId = requestAnimationFrame(drawLoop)
}

function positionActions(): void {
  if (!selection) return
  const css = canvas.getBoundingClientRect()
  const scaleX = css.width / canvas.width
  const scaleY = css.height / canvas.height
  const left = selection.x * scaleX
  const top = selection.y * scaleY
  const w = selection.width * scaleX
  const h = selection.height * scaleY

  const barW = actions.offsetWidth
  const barH = actions.offsetHeight

  let x = left + w / 2 - barW / 2
  x = Math.min(Math.max(x, 8), window.innerWidth - barW - 8)
  let y = top + h + 10
  if (y + barH > window.innerHeight - 8) y = Math.max(8, top - barH - 10)

  actions.style.left = `${x}px`
  actions.style.top = `${y}px`
}

function showActions(visible: boolean): void {
  actions.hidden = !visible
  hint.hidden = visible
  if (visible && selection) {
    dimensions.textContent = `${selection.width} × ${selection.height} px`
    positionActions()
  }
}

function resetHint(): void {
  hint.textContent = 'Drag to select a region'
}

function confirmSelection(): void {
  if (selection) window.mscreen.region.select(selection)
}

function cancel(): void {
  window.mscreen.region.cancel()
}

canvas.addEventListener('pointerdown', (event: PointerEvent) => {
  event.preventDefault()
  dragStart = clampPoint(toCanvasPoint(event.clientX, event.clientY))
  dragCurrent = { ...dragStart }
  dragMoved = false
  requestDraw()
  try {
    canvas.setPointerCapture(event.pointerId)
  } catch {
    // Pointer capture can be refused on some platforms; the drag still works.
  }
})

canvas.addEventListener('pointermove', (event: PointerEvent) => {
  if (!dragStart) return
  dragCurrent = clampPoint(toCanvasPoint(event.clientX, event.clientY))
  const dx = dragCurrent.x - dragStart.x
  const dy = dragCurrent.y - dragStart.y
  if (!dragMoved && dx * dx + dy * dy > SLOP * SLOP) {
    // A real drag started: the previous selection is superseded.
    dragMoved = true
    selection = null
    showActions(false)
  }
  if (dragMoved) hint.textContent = 'Release to set the region'
  requestDraw()
})

const finishDrag = (event: PointerEvent): void => {
  if (!dragStart) return
  dragCurrent = clampPoint(toCanvasPoint(event.clientX, event.clientY))
  const from = dragStart
  const to = dragCurrent
  dragStart = null
  dragCurrent = null
  if (!dragMoved) {
    // Plain click: keep the current selection so double-click can confirm.
    return
  }
  dragMoved = false
  const candidate = normalizeRegion(from, to)
  if (candidate.width >= MIN_SIZE && candidate.height >= MIN_SIZE) {
    selection = candidate
    showActions(true)
  } else {
    selection = null
    resetHint()
    showActions(false)
  }
  requestDraw()
}

canvas.addEventListener('pointerup', finishDrag)
canvas.addEventListener('pointercancel', finishDrag)
canvas.addEventListener('dblclick', () => confirmSelection())

recordBtn.addEventListener('click', () => confirmSelection())
cancelBtn.addEventListener('click', () => cancel())

window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    event.preventDefault()
    cancel()
    return
  }
  if (event.key === 'Enter') {
    event.preventDefault()
    confirmSelection()
    return
  }
  if ((event.key === 'Backspace' || event.key === 'Delete') && selection) {
    event.preventDefault()
    selection = null
    resetHint()
    showActions(false)
    requestDraw()
    return
  }
  if (!selection || !event.key.startsWith('Arrow')) return

  event.preventDefault()
  const step = event.shiftKey ? 10 : 1
  const maxX = canvas.width - selection.width
  const maxY = canvas.height - selection.height

  if (event.altKey) {
    const next = { ...selection }
    if (event.key === 'ArrowRight') next.width = Math.min(canvas.width - next.x, next.width + step)
    if (event.key === 'ArrowLeft') next.width = Math.max(MIN_SIZE, next.width - step)
    if (event.key === 'ArrowDown') next.height = Math.min(canvas.height - next.y, next.height + step)
    if (event.key === 'ArrowUp') next.height = Math.max(MIN_SIZE, next.height - step)
    selection = next
  } else {
    const next = { ...selection }
    if (event.key === 'ArrowRight') next.x = Math.min(maxX, next.x + step)
    if (event.key === 'ArrowLeft') next.x = Math.max(0, next.x - step)
    if (event.key === 'ArrowDown') next.y = Math.min(maxY, next.y + step)
    if (event.key === 'ArrowUp') next.y = Math.max(0, next.y - step)
    selection = next
  }
  showActions(true)
  requestDraw()
})

window.addEventListener('beforeunload', () => {
  cancelAnimationFrame(rafId)
  if (video && video.srcObject) {
    const stream = video.srcObject as MediaStream
    for (const track of stream.getTracks()) track.stop()
    video.srcObject = null
    video.remove()
  }
})

async function start(): Promise<void> {
  try {
    const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false })
    const track = stream.getVideoTracks()[0]
    if (!track) {
      cancel()
      return
    }
    const settings = track.getSettings()
    videoWidth = settings.width ?? 1920
    videoHeight = settings.height ?? 1080

    canvas.width = videoWidth
    canvas.height = videoHeight

    video = document.createElement('video')
    video.autoplay = true
    video.muted = true
    video.playsInline = true
    video.style.cssText = 'position:fixed;width:1px;height:1px;opacity:0;pointer-events:none'
    document.body.appendChild(video)
    video.srcObject = stream
    video.addEventListener('loadeddata', () => {
      requestDraw()
      void video?.play().catch(() => undefined)
    })

    // Redraw whenever a fresh preview frame arrives, so the loop never
    // repaints idle content at 60 fps.
    const pumpVideoFrames = (): void => {
      if (!video) return
      requestDraw()
      video.requestVideoFrameCallback(pumpVideoFrames)
    }
    if (typeof video.requestVideoFrameCallback === 'function') {
      video.requestVideoFrameCallback(pumpVideoFrames)
    } else {
      setInterval(() => requestDraw(), FRAME_INTERVAL_MS)
    }

    window.setTimeout(() => {
      if (!video || video.readyState < 2) {
        previewFailed = true
        requestDraw()
      }
    }, 2500)

    requestAnimationFrame(drawLoop)

    track.onended = () => cancel()
  } catch {
    cancel()
  }
}

void start()
