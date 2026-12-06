import { useEffect, useState } from 'react'

export type Facing = 'user' | 'environment'

const supported = () => Boolean(navigator.mediaDevices?.getUserMedia)

export function useCamera(facing: Facing) {
  const [stream, setStream] = useState<MediaStream | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    if (!supported()) return
    let cancelled = false
    let current: MediaStream | null = null
    navigator.mediaDevices
      .getUserMedia({
        video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } },
        audio: false,
      })
      .then((ms) => {
        if (cancelled) {
          ms.getTracks().forEach((t) => t.stop())
          return
        }
        current = ms
        setStream(ms)
        setError('')
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(e instanceof Error ? `カメラを開けませんでした（${e.name}）` : 'カメラを開けませんでした')
      })
    return () => {
      cancelled = true
      current?.getTracks().forEach((t) => t.stop())
      setStream(null)
    }
  }, [facing])
  return {
    stream,
    error: supported() ? error : 'このページではカメラが使えません。https のアドレスで開いてください。',
  }
}
