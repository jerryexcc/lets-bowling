import { createProjector, LANE_CONFIG } from './projection'

export interface PinState {
  id: number
  x: number
  y: number
  fallen: boolean
}

export interface BallState {
  x: number
  y: number
  radius: number
}

// 標準 10 支球瓶的三角形邏輯座標
export function createInitialPins(): PinState[] {
  const pins: PinState[] = []
  const rowSpacing = 4.2
  const colSpacing = 0.36
  let id = 1

  for (let row = 0; row < 4; row++) {
    const y = LANE_CONFIG.pinStartY + row * rowSpacing
    for (let col = 0; col <= row; col++) {
      const x = (col - row / 2) * colSpacing
      pins.push({ id: id++, x, y, fallen: false })
    }
  }

  return pins
}

export function renderScene(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  pins: PinState[],
  ball: BallState
) {
  const { project } = createProjector(width, height)

  // 1. 清空背景（深色球館氛圍）
  const bgGrad = ctx.createLinearGradient(0, 0, 0, height)
  bgGrad.addColorStop(0, '#0f172a')
  bgGrad.addColorStop(0.25, '#1e293b')
  bgGrad.addColorStop(1, '#0b1120')
  ctx.fillStyle = bgGrad
  ctx.fillRect(0, 0, width, height)

  // 2. 畫左右球溝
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

  // 3. 畫主球道（木紋漸層色）
  const laneGrad = ctx.createLinearGradient(0, project({ x: 0, y: len }).y, 0, project({ x: 0, y: 0 }).y)
  laneGrad.addColorStop(0, '#b47b44')
  laneGrad.addColorStop(0.5, '#d4a373')
  laneGrad.addColorStop(1, '#e6be91')
  drawQuad(-hw, hw, 0, len, laneGrad)

  // 4. 畫球道縱向木條線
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

  // 5. 畫犯規線與瞄準箭頭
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

  // 6. 依 Y 軸深度排序所有動態物件（最遠先畫，避免遮擋錯誤）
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
  if (pin.fallen) return

  const p = project({ x: pin.x, y: pin.y })
  const baseW = width * 0.042 * p.scale
  const pinH = width * 0.145 * p.scale

  // 地面陰影
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)'
  ctx.beginPath()
  ctx.ellipse(p.x, p.y, baseW * 0.75, baseW * 0.25, 0, 0, Math.PI * 2)
  ctx.fill()

  // 球瓶白色瓶身（簡約幾何瓶形）
  ctx.fillStyle = '#f8fafc'
  ctx.beginPath()
  ctx.moveTo(p.x - baseW * 0.42, p.y)
  ctx.quadraticCurveTo(p.x - baseW * 0.65, p.y - pinH * 0.35, p.x - baseW * 0.22, p.y - pinH * 0.68)
  ctx.lineTo(p.x - baseW * 0.26, p.y - pinH * 0.85)
  ctx.arc(p.x, p.y - pinH * 0.88, baseW * 0.26, Math.PI, 0, false)
  ctx.lineTo(p.x + baseW * 0.22, p.y - pinH * 0.68)
  ctx.quadraticCurveTo(p.x + baseW * 0.65, p.y - pinH * 0.35, p.x + baseW * 0.42, p.y)
  ctx.closePath()
  ctx.fill()

  // 紅色領口條紋
  ctx.fillStyle = '#dc2626'
  ctx.fillRect(p.x - baseW * 0.24, p.y - pinH * 0.72, baseW * 0.48, pinH * 0.06)
  ctx.fillRect(p.x - baseW * 0.23, p.y - pinH * 0.62, baseW * 0.46, pinH * 0.05)
}

function drawBall(
  ctx: CanvasRenderingContext2D,
  ball: BallState,
  project: ReturnType<typeof createProjector>['project'],
  width: number
) {
  const p = project({ x: ball.x, y: ball.y })
  const r = width * ball.radius * p.scale

  // 地面陰影
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)'
  ctx.beginPath()
  ctx.ellipse(p.x, p.y, r * 0.95, r * 0.3, 0, 0, Math.PI * 2)
  ctx.fill()

  // 球體漸層（做出球面立體反光）
  const ballGrad = ctx.createRadialGradient(p.x - r * 0.3, p.y - r * 1.35, r * 0.1, p.x, p.y - r, r)
  ballGrad.addColorStop(0, '#60a5fa')
  ballGrad.addColorStop(0.55, '#1d4ed8')
  ballGrad.addColorStop(1, '#1e3a8a')

  ctx.fillStyle = ballGrad
  ctx.beginPath()
  ctx.arc(p.x, p.y - r, r, 0, Math.PI * 2)
  ctx.fill()

  // 球洞細節
  ctx.fillStyle = '#0f172a'
  ctx.beginPath()
  ctx.arc(p.x - r * 0.18, p.y - r * 1.25, r * 0.11, 0, Math.PI * 2)
  ctx.arc(p.x + r * 0.12, p.y - r * 1.22, r * 0.11, 0, Math.PI * 2)
  ctx.arc(p.x, p.y - r * 1.0, r * 0.12, 0, Math.PI * 2)
  ctx.fill()
}