<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useLiff } from './composables/useLiff'

const { isReady, isInClient, userName, errorMsg, initLiff, sendScoreMessage } = useLiff()
const statusText = ref('')

onMounted(() => {
  initLiff()
})

const testSend = async () => {
  try {
    const res = await sendScoreMessage(142)
    statusText.value = res.sent
      ? '已傳送戰績給秘書！'
      : `非 LINE 環境，已複製：${res.text}`
  } catch (err) {
    statusText.value = '傳送失敗，請確認 LIFF 權限'
  }
}
</script>

<template>
  <main class="app-shell">
    <h1>Let's Bowling 🎳</h1>

    <p v-if="!isReady">載入環境中...</p>

    <template v-else>
      <p>歡迎，{{ userName }}</p>
      <p>目前環境：{{ isInClient ? 'LINE 內建瀏覽器' : '一般瀏覽器' }}</p>
      <p v-if="errorMsg" class="error">{{ errorMsg }}</p>

      <button @click="testSend">測試回傳假戰績 (142分)</button>
      <p v-if="statusText">{{ statusText }}</p>
    </template>
  </main>
</template>

<style scoped>
.app-shell {
  min-height: 100dvh;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 24px;
  text-align: center;
  touch-action: none;
  overscroll-behavior: none;
}

.error {
  color: #e53e3e;
}
</style>