<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useLiff } from './composables/useLiff'
import { createInitialBall, createInitialPins, renderScene } from './game/renderer'
import { isRollFinished, stepPhysics } from './game/engine'
import { calculateFrames, getTotalScore, isGameOver, TOTAL_FRAMES } from './game/scoring'

const { isReady, isInClient, userName, initLiff, sendScoreMessage } = useLiff()

const canvasRef = ref<HTMLCanvasElement | null>(null)
const rolls = ref<number[]>([])
const currentFrame = ref(1)
const rollInFrame = ref(1)
const hintText = ref('第 1 局 第 1 球：向上滑動！')
const gameFinished = ref(false)
const sendStatus = ref('')

let pins = createInitialPins()
let ball = createInitialBall()
let standingBeforeRoll = 10
let rafId = 0
let lastTime = 0
let pointerStart: { x: number; y: number; t: number } | null = null
let hasThrown = false
let waitingNext = false
let nextStepTimer: ReturnType<typeof setTimeout> | null = null

const frames = computed(() => calculateFrames(rolls.value))
const totalScore = computed(() => getTotalScore(frames.value))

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

const handleRollComplete = () => {
  waitingNext = true
  hasThrown = false // ★ 關鍵：馬上標記處理完畢，避免 loop 重複觸發累加

  const remainingPins = pins.filter((p) => !p.fallen).length
  const knockedThisRoll = standingBeforeRoll - remainingPins

  rolls.value = [...rolls.value, knockedThisRoll]

  if (knockedThisRoll === 10 && rollInFrame.value === 1) {
    hintText.value = 'STRIKE！全倒 🎉'
  } else if (remainingPins === 0) {
    hintText.value = 'SPARE！補中 👏'
  } else if (ball.inGutter) {
    hintText.value = '洗溝了！'
  } else {
    hintText.value = `擊倒 ${knockedThisRoll} 支球瓶`
  }

  if (isGameOver(rolls.value)) {
    nextStepTimer = setTimeout(() => {
      gameFinished.value = true
      waitingNext = false
      nextStepTimer = null
    }, 1000)
    return
  }

  nextStepTimer = setTimeout(() => {
    const isLastFrame = currentFrame.value === TOTAL_FRAMES
    const shouldResetAllPins =
      remainingPins === 0 ||
      (!isLastFrame && rollInFrame.value === 2) ||
      (isLastFrame && knockedThisRoll === 10)

    if (shouldResetAllPins) {
      pins = createInitialPins()
      standingBeforeRoll = 10
    } else {
      pins = pins.filter((p) => !p.fallen)
      standingBeforeRoll = pins.length
    }

    if (!isLastFrame && (rollInFrame.value === 2 || knockedThisRoll === 10)) {
      currentFrame.value += 1
      rollInFrame.value = 1
    } else {
      rollInFrame.value += 1
    }

    ball = createInitialBall()
    waitingNext = false
    nextStepTimer = null
    hintText.value = `第 ${currentFrame.value} 局 第 ${rollInFrame.value} 球：向上滑動！`
  }, 1200)
}

const loop = (now: number) => {
  const dt = lastTime ? Math.min((now - lastTime) / 1000, 0.05) : 0.016
  lastTime = now

  stepPhysics(ball, pins, dt)

  if (hasThrown && !waitingNext && isRollFinished(ball, pins)) {
    handleRollComplete()
  }

  drawFrame()
  rafId = requestAnimationFrame(loop)
}

const onPointerDown = (e: PointerEvent) => {
  if (hasThrown || waitingNext || gameFinished.value) return
  pointerStart = { x: e.clientX, y: e.clientY, t: performance.now() }
}

const onPointerUp = (e: PointerEvent) => {
  if (!pointerStart || hasThrown || waitingNext || gameFinished.value) return

  const dx = e.clientX - pointerStart.x
  const dy = pointerStart.y - e.clientY
  const dt = Math.max((performance.now() - pointerStart.t) / 1000, 0.05)
  pointerStart = null

  if (dy < 30) return

  const speed = Math.min(Math.max((dy / dt) * 0.045, 28), 68)
  const lateral = Math.max(Math.min((dx / dt) * 0.0022, 1.35), -1.35)

  ball.vy = speed
  ball.vx = lateral
  ball.active = true
  hasThrown = true
  hintText.value = '滾動中...'
}

const restartGame = () => {
  if (nextStepTimer) {
    clearTimeout(nextStepTimer)
    nextStepTimer = null
  }
  rolls.value = []
  currentFrame.value = 1
  rollInFrame.value = 1
  gameFinished.value = false
  sendStatus.value = ''
  pins = createInitialPins()
  ball = createInitialBall()
  standingBeforeRoll = 10
  hasThrown = false
  waitingNext = false
  hintText.value = '第 1 局 第 1 球：向上滑動！'
}

const handleSendScore = async () => {
  try {
    const res = await sendScoreMessage(totalScore.value)
    sendStatus.value = res.sent
      ? '已傳送戰績給秘書！'
      : `非 LINE 環境，已複製：${res.text}`
  } catch (err) {
    sendStatus.value = '傳送失敗，請確認 LIFF 權限'
  }
}

onMounted(() => {
  initLiff()
  lastTime = performance.now()
  rafId = requestAnimationFrame(loop)
})

onUnmounted(() => {
  cancelAnimationFrame(rafId)
  if (nextStepTimer) {
    clearTimeout(nextStepTimer)
  }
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
        <strong>第 {{ currentFrame }} / {{ TOTAL_FRAMES }} 局｜總分 {{ totalScore }}</strong>
        <span v-if="isReady">{{ userName }}（{{ isInClient ? 'LINE' : 'Web' }}）</span>
      </div>
      <button class="hud-btn" @click="restartGame">重來</button>
    </header>

    <div v-if="!gameFinished" class="hint">{{ hintText }}</div>

    <!-- 結算視窗 -->
    <section v-if="gameFinished" class="modal-backdrop">
      <div class="modal-card">
        <h2>比賽結束 🎳</h2>
        <p class="final-score">{{ totalScore }} 分</p>
        <div class="modal-actions">
          <button class="btn-primary" @click="handleSendScore">回傳戰績給秘書</button>
          <button class="btn-secondary" @click="restartGame">再來一局</button>
        </div>
        <p v-if="sendStatus" class="send-status">{{ sendStatus }}</p>
      </div>
    </section>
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

.hud-btn {
  pointer-events: auto;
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
  color: rgba(248, 250, 252, 0.9);
  font-size: 15px;
  pointer-events: none;
}

.modal-backdrop {
  position: absolute;
  inset: 0;
  background: rgba(15, 23, 42, 0.72);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
}

.modal-card {
  width: 100%;
  max-width: 320px;
  background: #1e293b;
  color: #f8fafc;
  border-radius: 16px;
  padding: 24px;
  text-align: center;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.final-score {
  font-size: 36px;
  font-weight: 700;
  color: #60a5fa;
  margin: 0;
}

.modal-actions {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.btn-primary,
.btn-secondary {
  padding: 10px 16px;
  border: none;
  border-radius: 10px;
  font-size: 15px;
  font-weight: 600;
}

.btn-primary {
  background: #06c755;
  color: #fff;
}

.btn-secondary {
  background: rgba(255, 255, 255, 0.14);
  color: #f8fafc;
}

.send-status {
  font-size: 13px;
  color: #cbd5e1;
  margin: 0;
}
</style>