import { LANE_CONFIG } from './projection'
import type { BallState, PinState } from './renderer'

export function stepPhysics(ball: BallState, pins: PinState[], dt: number) {
  // 1. 更新球的位置
  if (ball.active) {
    ball.x += ball.vx * dt
    ball.y += ball.vy * dt

    // 洗溝判定（掉入左右球溝後就順著球溝滑到底，不會撞到球瓶）
    if (!ball.inGutter && Math.abs(ball.x) > LANE_CONFIG.halfWidth - 0.04) {
      ball.inGutter = true
      ball.vx = 0
      ball.x = Math.sign(ball.x) * (LANE_CONFIG.halfWidth + LANE_CONFIG.gutterWidth * 0.5)
    }

    // 球與球瓶的碰撞判定
    if (!ball.inGutter) {
      for (const pin of pins) {
        if (pin.fallen) continue

        const dx = pin.x - ball.x
        const dy = (pin.y - ball.y) * 0.25 // 壓縮 Y 軸比例，對齊邏輯空間
        const dist = Math.hypot(dx, dy)

        if (dist < 0.26) {
          pin.fallen = true
          const pushDir = dx === 0 ? (Math.random() - 0.5) : Math.sign(dx)
          pin.vx = pushDir * (0.9 + Math.random() * 1.1) + ball.vx * 0.6
          pin.vy = ball.vy * (0.55 + Math.random() * 0.35)
          pin.vz = 0.9 + Math.random() * 0.6
          pin.vAngle = pushDir * (6 + Math.random() * 8)
        }
      }
    }

    if (ball.y > LANE_CONFIG.length + 12) {
      ball.active = false
    }
  }

  // 2. 更新球瓶的飛行與旋轉（含簡易連鎖碰撞）
  for (const pin of pins) {
    if (!pin.fallen) continue

    pin.x += pin.vx * dt
    pin.y += pin.vy * dt
    pin.z += pin.vz * dt
    pin.vz -= 2.8 * dt // 重力
    if (pin.z < 0) {
      pin.z = 0
      pin.vz *= -0.35
    }
    pin.angle += pin.vAngle * dt

    // 倒下的球瓶飛出去時，順便撞倒旁邊還站著的球瓶
    for (const other of pins) {
      if (other.id === pin.id || other.fallen) continue
      const dx = other.x - pin.x
      const dy = (other.y - pin.y) * 0.25
      if (Math.hypot(dx, dy) < 0.28) {
        other.fallen = true
        const pushDir = dx === 0 ? (Math.random() - 0.5) : Math.sign(dx)
        other.vx = pushDir * (0.7 + Math.random() * 0.9) + pin.vx * 0.4
        other.vy = Math.max(8, pin.vy * 0.7)
        other.vz = 0.7 + Math.random() * 0.4
        other.vAngle = pushDir * (5 + Math.random() * 7)
      }
    }
  }
}

export function isRollFinished(ball: BallState, pins: PinState[]) {
  if (ball.active) return false
  const anyMoving = pins.some(
    (p) => p.fallen && p.y < LANE_CONFIG.length + 25 && (Math.abs(p.vy) > 0.5 || p.z > 0.05)
  )
  return !anyMoving
}