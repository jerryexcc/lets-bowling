import { ref } from 'vue'
import liff from '@line/liff'

export function useLiff() {
  const isReady = ref(false)
  const isInClient = ref(false)
  const userName = ref('玩家')
  const errorMsg = ref('')

  const initLiff = async () => {
    const liffId = import.meta.env.VITE_LIFF_ID

    if (!liffId) {
      errorMsg.value = '尚未設定 VITE_LIFF_ID'
      isReady.value = true
      return
    }

    try {
      await liff.init({ liffId })
      isInClient.value = liff.isInClient()

      if (liff.isLoggedIn()) {
        const profile = await liff.getProfile()
        userName.value = profile.displayName
      }
    } catch (err) {
      errorMsg.value = err instanceof Error ? err.message : 'LIFF 初始化失敗'
    } finally {
      isReady.value = true
    }
  }

  const sendScoreMessage = async (score: number) => {
    const text = `🎳 保齡球戰績｜${score}分`

    if (!isInClient.value) {
      await navigator.clipboard.writeText(text)
      return { sent: false, copied: true, text }
    }

    await liff.sendMessages([{ type: 'text', text }])
    return { sent: true, copied: false, text }
  }

  return {
    isReady,
    isInClient,
    userName,
    errorMsg,
    initLiff,
    sendScoreMessage
  }
}