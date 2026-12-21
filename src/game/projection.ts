export interface WorldPoint {
  x: number
  y: number
  z?: number // 高度（未來球瓶被撞飛會用到）
}

export interface ScreenPoint {
  x: number
  y: number
  scale: number
}

export const LANE_CONFIG = {
  halfWidth: 1,       // 球道邏輯半寬 (-1 ~ +1)
  gutterWidth: 0.25,  // 左右球溝寬度
  length: 100,        // 球道總長度 (0 ~ 100)
  pinStartY: 78       // 最前排球瓶的位置
}

export function createProjector(width: number, height: number) {
  // 滅點（Vanishing Point）與球道底端設定
  const horizonY = height * 0.16
  const nearY = height * 0.92
  const centerX = width * 0.5
  const nearHalfWidth = width * 0.36
  const focalLength = 42 // 越小透視感越強

  const project = ({ x, y, z = 0 }: WorldPoint): ScreenPoint => {
    const scale = focalLength / (focalLength + y)
    const screenX = centerX + x * nearHalfWidth * scale
    const groundY = horizonY + (nearY - horizonY) * scale
    const screenY = groundY - z * nearHalfWidth * scale

    return { x: screenX, y: screenY, scale }
  }

  return { project, centerX, horizonY, nearY, nearHalfWidth }
}