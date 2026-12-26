import { useRef, useState } from 'react'

const MAX_SIDE = 2000

/** 缩小并转成 JPEG：上传更快，也去掉照片里的定位信息。返回 data URL */
async function shrink(file: Blob): Promise<string> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(bitmap.width * scale))
  canvas.height = Math.max(1, Math.round(bitmap.height * scale))
  const context = canvas.getContext('2d')!
  // JPEG 没有透明通道，先铺白底，免得透明截图变黑
  context.fillStyle = '#fff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  return canvas.toDataURL('image/jpeg', 0.88)
}

/** 待发送的一张图片，桌面侧栏与手机端共用 */
export function useImageAttachment() {
  const [image, setImage] = useState<string>()
  const [error, setError] = useState<string>()
  // 连续选图或中途移除时，只认最后一次操作
  const latest = useRef(0)

  const set = (value?: string) => {
    latest.current += 1
    setImage(value)
    setError(undefined)
  }

  const pick = async (file: Blob) => {
    const current = ++latest.current
    setError(undefined)
    try {
      const value = await shrink(file)
      if (current === latest.current) setImage(value)
    } catch {
      if (current === latest.current) setError('这张图片打不开，请换成 JPG、PNG 或 WebP')
    }
  }

  /** 发送失败时放回来；期间已经选了新图就不覆盖 */
  const restore = (value?: string) => setImage((current) => current ?? value)

  return { image, error, pick, set, restore }
}

export type ImageAttachment = ReturnType<typeof useImageAttachment>
