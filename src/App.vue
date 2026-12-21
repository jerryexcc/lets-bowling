<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { useLiff } from './composables/useLiff'
import { createInitialPins, renderScene } from './game/renderer'

const { isReady, isInClient, userName, initLiff, sendScoreMessage } = useLiff()

const canvasRef = ref<HTMLCanvasElement | null>(null)
const pins = createInitialPins()
const ball = { x: 0, y: 2, radius: 0.085 }

const draw = () => {
  const canvas = canvasRef.value
  if (!canvas) return

  const rect = canvas.getBoundingClientRect()
  // 限制 DPR 上限為 2，避免高解析度手機 WebView 過熱掉幀
  const dpr = Math.min(window.devicePixelRatio || 1, 2)

  canvas.width = rect.width * dpr
  canvas.height = rect.height * dpr

  const ctx = canvas.getContext('2d')
  if (!ctx) return

  ctx.scale(dpr, dpr)
  renderScene(ctx, rect.width, rect.height, pins, ball)
}

const handleTestSend = async () => {
  try {
    await sendScoreMessage(142)
  } catch (err) {
    console.error(err)
  }
}

onMounted(() => {
  initLiff()
  draw()
  window.addEventListener('resize', draw)
})

onUnmounted(() => {
  window.removeEventListener('resize', draw)
})
</script>

<template>
  <main class="game-shell">
    <canvas ref="canvasRef" class="game-canvas" />

    <header class="hud">
      <div class="hud-info">
        <strong>Let's Bowling</strong>
        <span v-if="isReady">{{ userName }}（{{ isInClient ? 'LINE' : 'Web' }}）</span>
      </div>
      <button class="hud-btn" @click="handleTestSend">回傳測試</button>
    </header>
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

.hud-btn {
  pointer-events: auto;
  padding: 6px 12px;
  border: none;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.16);
  color: #fff;
  font-size: 13px;
}
</style>