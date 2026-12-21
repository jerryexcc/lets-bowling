export interface FrameResult {
  rolls: number[]
  score: number | null // null 代表還在等後面局數的 bonus 加成
}

export const TOTAL_FRAMES = 10

export function calculateFrames(allRolls: number[], totalFrames = TOTAL_FRAMES): FrameResult[] {
  const frames: FrameResult[] = []
  let i = 0

  for (let frame = 0; frame < totalFrames; frame++) {
    if (i >= allRolls.length) {
      frames.push({ rolls: [], score: null })
      continue
    }

    const isLast = frame === totalFrames - 1

    if (isLast) {
      const frameRolls = allRolls.slice(i)
      const score = frameRolls.reduce((sum, v) => sum + v, 0)
      frames.push({ rolls: frameRolls, score })
      break
    }

    // Strike（全倒）
    if (allRolls[i] === 10) {
      const b1 = allRolls[i + 1]
      const b2 = allRolls[i + 2]
      const score = b1 !== undefined && b2 !== undefined ? 10 + b1 + b2 : null
      frames.push({ rolls: [10], score })
      i += 1
    } else {
      const r1 = allRolls[i] ?? 0
      const r2 = allRolls[i + 1]
      if (r2 === undefined) {
        frames.push({ rolls: [r1], score: null })
        break
      }

      // Spare（補中）
      if (r1 + r2 === 10) {
        const b1 = allRolls[i + 2]
        const score = b1 !== undefined ? 10 + b1 : null
        frames.push({ rolls: [r1, r2], score })
      } else {
        frames.push({ rolls: [r1, r2], score: r1 + r2 })
      }
      i += 2
    }
  }

  // 計算累積總分
  let running = 0
  return frames.map((f) => {
    if (f.score === null) return f
    running += f.score
    return { rolls: f.rolls, score: running }
  })
}

export function getTotalScore(frames: FrameResult[]): number {
  const scored = frames.filter((f) => f.score !== null)
  return scored.length > 0 ? (scored[scored.length - 1]?.score ?? 0) : 0
}

export function isGameOver(allRolls: number[], totalFrames = TOTAL_FRAMES): boolean {
  let i = 0
  for (let frame = 0; frame < totalFrames; frame++) {
    if (i >= allRolls.length) return false
    const isLast = frame === totalFrames - 1

    if (isLast) {
      const r1 = allRolls[i]
      const r2 = allRolls[i + 1]
      if (r1 === undefined || r2 === undefined) return false
      const needsThird = r1 === 10 || r1 + r2 === 10
      return needsThird ? allRolls[i + 2] !== undefined : true
    }

    if (allRolls[i] === 10) {
      i += 1
    } else {
      if (allRolls[i + 1] === undefined) return false
      i += 2
    }
  }
  return true
}