<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { useLiff } from './composables/useLiff'
import { createInitialBall, createInitialPins, renderScene } from './game/renderer'
import { isRollFinished, stepPhysics } from './game/engine'

const { isReady, isInClient, userName, initLiff, sendScoreMessage } = useLiff()

const canvasRef = ref<HTMLCanvasElement | null>(null)
const knockedCount = ref(0)
const hintText = ref('向上滑動丟出保齡球！')

let pins = createInitialPins()
let ball = createInitialBall()
let rafId = 0
let lastTime = 0

// 手指滑動記錄
let pointerStart: { x: number; y: number; t: number } | null = null
let hasThrown = false

const drawFrame = () => {
  const canvas = canvasRef.value
  if (!canvas) return

  const rect = canvas.getBoundingClientRect()
  const dpr = Math.min(window.devicePixelRatio || 1, 2)

  if (canvas.width !== rect.width * dpr || canvas.height !== rect.height * dpr) {
    canvas.width = rect.width * dpr
    canvas.height = rect.height * dpr
  }

  const ctx = canvas.getContext('2d')
  if (!ctx) return

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  renderScene(ctx, rect.width, rect.height, pins, ball)
}

const loop = (now: number) => {
  const dt = lastTime ? Math.min((now - lastTime) / 1000, 0.05) : 0.016
  lastTime = now

  stepPhysics(ball, pins, dt)
  knockedCount.value = pins.filter((p) => p.fallen).length

  if (hasThrown && isRollFinished(ball, pins)) {
    hintText.value =
      knockedCount.value === 10
        ? 'STRIKE！全倒 🎉'
        : ball.inGutter
          ? '洗溝了！再試一次'
          : `擊倒 ${knockedCount.value} 支球瓶！`
  }

  drawFrame()
  rafId = requestAnimationFrame(loop)
}

const onPointerDown = (e: PointerEvent) => {
  if (hasThrown) return
  pointerStart = { x: e.clientX, y: e.clientY, t: performance.now() }
}

const onPointerUp = (e: PointerEvent) => {
  if (!pointerStart || hasThrown) return

  const dx = e.clientX - pointerStart.x
  const dy = pointerStart.y - e.clientY // 往上滑為正
  const dt = Math.max((performance.now() - pointerStart.t) / 1000, 0.05)
  pointerStart = null

  // 滑動距離太短就不算丟球
  if (dy < 30) return

  const speed = Math.min(Math.max((dy / dt) * 0.045, 28), 68)
  const lateral = Math.max(Math.min((dx / dt) * 0.0022, 1.35), -1.35)

  ball.vy = speed
  ball.vx = lateral
  ball.active = true
  hasThrown = true
  hintText.value = '滾動中...'
}

const resetRound = () => {
  pins = createInitialPins()
  ball = createInitialBall()
  knockedCount.value = 0
  hasThrown = false
  pointerStart = null
  hintText.value = '向上滑動丟出保齡球！'
}

const handleTestSend = async () => {
  try {
    await sendScoreMessage(knockedCount.value)
  } catch (err) {
    console.error(err)
  }
}

onMounted(() => {
  initLiff()
  lastTime = performance.now()
  rafId = requestAnimationFrame(loop)
})

onUnmounted(() => {
  cancelAnimationFrame(rafId)
})
</script>

<template>
  <main class="game-shell">
    <canvas
      ref="canvasRef"
      class="game-canvas"
      @pointerdown="onPointerDown"
      @pointerup="onPointerUp"
    />

    <header class="hud">
      <div class="hud-info">
        <strong>Let's Bowling（{{ knockedCount }} / 10）</strong>
        <span v-if="isReady">{{ userName }}（{{ isInClient ? 'LINE' : 'Web' }}）</span>
      </div>
      <div class="hud-actions">
        <button class="hud-btn" @click="resetRound">重擺</button>
        <button class="hud-btn" @click="handleTestSend">回傳</button>
      </div>
    </header>

    <div class="hint">{{ hintText }}</div>
  </main>
</template>

<style scoped>
.game-shell {
  position: relative;
  width: 100%;
  height: 100dvh;
  overflow: hidden;
  background: #0f172a;
  touch-action: none;
  overscroll-behavior: none;
  user-select: none;
}

.game-canvas {
  display: block;
  width: 100%;
  height: 100%;
}

.hud {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  color: #f8fafc;
  pointer-events: none;
}

.hud-info {
  display: flex;
  flex-direction: column;
  font-size: 14px;
}

.hud-actions {
  display: flex;
  gap: 8px;
  pointer-events: auto;
}

.hud-btn {
  padding: 6px 12px;
  border: none;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.16);
  color: #fff;
  font-size: 13px;
}

.hint {
  position: absolute;
  bottom: 24px;
  left: 0;
  right: 0;
  text-align: center;
  color: rgba(248, 250, 252, 0.85);
  font-size: 15px;
  pointer-events: none;
}
</style>