import { createProjector, LANE_CONFIG } from './projection'

export interface PinState {
  id: number
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
  angle: number
  vAngle: number
  fallen: boolean
}

export interface BallState {
  x: number
  y: number
  vx: number
  vy: number
  radius: number
  inGutter: boolean
  active: boolean
}

export function createInitialPins(): PinState[] {
  const pins: PinState[] = []
  const rowSpacing = 4.2
  const colSpacing = 0.36
  let id = 1

  for (let row = 0; row < 4; row++) {
    const y = LANE_CONFIG.pinStartY + row * rowSpacing
    for (let col = 0; col <= row; col++) {
      const x = (col - row / 2) * colSpacing
      pins.push({
        id: id++,
        x,
        y,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        angle: 0,
        vAngle: 0,
        fallen: false
      })
    }
  }

  return pins
}

export function createInitialBall(): BallState {
  return {
    x: 0,
    y: 2,
    vx: 0,
    vy: 0,
    radius: 0.085,
    inGutter: false,
    active: false
  }
}

export function renderScene(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  pins: PinState[],
  ball: BallState
) {
  const { project } = createProjector(width, height)

  const bgGrad = ctx.createLinearGradient(0, 0, 0, height)
  bgGrad.addColorStop(0, '#0f172a')
  bgGrad.addColorStop(0.25, '#1e293b')
  bgGrad.addColorStop(1, '#0b1120')
  ctx.fillStyle = bgGrad
  ctx.fillRect(0, 0, width, height)

  const drawQuad = (x1: number, x2: number, yStart: number, yEnd: number, fill: string | CanvasGradient) => {
    const p1 = project({ x: x1, y: yStart })
    const p2 = project({ x: x2, y: yStart })
    const p3 = project({ x: x2, y: yEnd })
    const p4 = project({ x: x1, y: yEnd })

    ctx.beginPath()
    ctx.moveTo(p1.x, p1.y)
    ctx.lineTo(p2.x, p2.y)
    ctx.lineTo(p3.x, p3.y)
    ctx.lineTo(p4.x, p4.y)
    ctx.closePath()
    ctx.fillStyle = fill
    ctx.fill()
  }

  const hw = LANE_CONFIG.halfWidth
  const gw = LANE_CONFIG.gutterWidth
  const len = LANE_CONFIG.length

  drawQuad(-hw - gw, -hw, 0, len, '#111827')
  drawQuad(hw, hw + gw, 0, len, '#111827')

  const laneGrad = ctx.createLinearGradient(0, project({ x: 0, y: len }).y, 0, project({ x: 0, y: 0 }).y)
  laneGrad.addColorStop(0, '#b47b44')
  laneGrad.addColorStop(0.5, '#d4a373')
  laneGrad.addColorStop(1, '#e6be91')
  drawQuad(-hw, hw, 0, len, laneGrad)

  ctx.strokeStyle = 'rgba(120, 70, 25, 0.2)'
  ctx.lineWidth = 1
  for (let i = -3; i <= 3; i++) {
    const x = i * (hw / 4)
    const near = project({ x, y: 0 })
    const far = project({ x, y: len })
    ctx.beginPath()
    ctx.moveTo(near.x, near.y)
    ctx.lineTo(far.x, far.y)
    ctx.stroke()
  }

  const foulL = project({ x: -hw, y: 4 })
  const foulR = project({ x: hw, y: 4 })
  ctx.strokeStyle = '#ef4444'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(foulL.x, foulL.y)
  ctx.lineTo(foulR.x, foulR.y)
  ctx.stroke()

  ctx.fillStyle = 'rgba(80, 45, 15, 0.6)'
  const arrowPositions = [-0.45, -0.22, 0, 0.22, 0.45]
  for (const ax of arrowPositions) {
    const tip = project({ x: ax, y: 30 })
    const bl = project({ x: ax - 0.05, y: 26 })
    const br = project({ x: ax + 0.05, y: 26 })
    ctx.beginPath()
    ctx.moveTo(tip.x, tip.y)
    ctx.lineTo(bl.x, bl.y)
    ctx.lineTo(br.x, br.y)
    ctx.closePath()
    ctx.fill()
  }

  type RenderItem =
    | { type: 'pin'; y: number; data: PinState }
    | { type: 'ball'; y: number; data: BallState }

  const items: RenderItem[] = [
    ...pins.map((p): RenderItem => ({ type: 'pin', y: p.y, data: p })),
    { type: 'ball' as const, y: ball.y, data: ball }
  ].sort((a, b) => b.y - a.y)

  for (const item of items) {
    if (item.type === 'pin') {
      drawPin(ctx, item.data, project, width)
    } else {
      drawBall(ctx, item.data, project, width)
    }
  }
}

function drawPin(
  ctx: CanvasRenderingContext2D,
  pin: PinState,
  project: ReturnType<typeof createProjector>['project'],
  width: number
) {
  // 超過邊界太遠就不畫
  if (pin.y > LANE_CONFIG.length + 25 || Math.abs(pin.x) > 3) return

  const ground = project({ x: pin.x, y: pin.y, z: 0 })
  const p = project({ x: pin.x, y: pin.y, z: pin.z })
  const baseW = width * 0.042 * p.scale
  const pinH = width * 0.145 * p.scale

  // 地面陰影永遠貼在地板
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)'
  ctx.beginPath()
  ctx.ellipse(ground.x, ground.y, baseW * 0.75, baseW * 0.25, 0, 0, Math.PI * 2)
  ctx.fill()

  ctx.save()
  ctx.translate(p.x, p.y)
  ctx.rotate(pin.angle)

  ctx.fillStyle = '#f8fafc'
  ctx.beginPath()
  ctx.moveTo(-baseW * 0.42, 0)
  ctx.quadraticCurveTo(-baseW * 0.65, -pinH * 0.35, -baseW * 0.22, -pinH * 0.68)
  ctx.lineTo(-baseW * 0.26, -pinH * 0.85)
  ctx.arc(0, -pinH * 0.88, baseW * 0.26, Math.PI, 0, false)
  ctx.lineTo(baseW * 0.22, -pinH * 0.68)
  ctx.quadraticCurveTo(baseW * 0.65, -pinH * 0.35, baseW * 0.42, 0)
  ctx.closePath()
  ctx.fill()

  ctx.fillStyle = '#dc2626'
  ctx.fillRect(-baseW * 0.24, -pinH * 0.72, baseW * 0.48, pinH * 0.06)
  ctx.fillRect(-baseW * 0.23, -pinH * 0.62, baseW * 0.46, pinH * 0.05)

  ctx.restore()
}

function drawBall(
  ctx: CanvasRenderingContext2D,
  ball: BallState,
  project: ReturnType<typeof createProjector>['project'],
  width: number
) {
  if (ball.y > LANE_CONFIG.length + 10) return

  const p = project({ x: ball.x, y: ball.y })
  const r = width * ball.radius * p.scale

  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)'
  ctx.beginPath()
  ctx.ellipse(p.x, p.y, r * 0.95, r * 0.3, 0, 0, Math.PI * 2)
  ctx.fill()

  const ballGrad = ctx.createRadialGradient(p.x - r * 0.3, p.y - r * 1.35, r * 0.1, p.x, p.y - r, r)
  ballGrad.addColorStop(0, '#60a5fa')
  ballGrad.addColorStop(0.55, '#1d4ed8')
  ballGrad.addColorStop(1, '#1e3a8a')

  ctx.fillStyle = ballGrad
  ctx.beginPath()
  ctx.arc(p.x, p.y - r, r, 0, Math.PI * 2)
  ctx.fill()
}