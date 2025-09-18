'use client'

import { useEffect, useRef, useState } from 'react'
import Tesseract from 'tesseract.js'
import Link from 'next/link'

export default function CapturePage() {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const [isStreaming, setIsStreaming] = useState(false)
  const [ocrText, setOcrText] = useState<string>('')
  const [editableText, setEditableText] = useState<string>('')
  const [finalText, setFinalText] = useState<string>('')
  const [isProcessing, setIsProcessing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null)
  const [highAccuracy, setHighAccuracy] = useState<boolean>(true)

  const streamRef = useRef<MediaStream | null>(null)

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(t => t.stop())
        streamRef.current = null
      }
    }
  }, [])

  const startCamera = async () => {
    setError(null)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'environment',
          width: { ideal: 1920 },
          height: { ideal: 1080 }
        }
      })
      streamRef.current = stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        await videoRef.current.play()
        setIsStreaming(true)
      }
    } catch (e) {
      setError('Camera access denied or unavailable.')
    }
  }

  const capturePhoto = async () => {
    if (!videoRef.current || !canvasRef.current) return
    const video = videoRef.current
    const canvas = canvasRef.current
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
    const dataUrl = canvas.toDataURL('image/png')
    setPreviewDataUrl(dataUrl)
    await runOcr(dataUrl)
  }

  const preprocess = async (srcDataUrl: string): Promise<string> => {
    try {
      const img = new Image()
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve()
        img.onerror = () => reject(new Error('Image load failed'))
        img.src = srcDataUrl
      })
      const canvas = document.createElement('canvas')
      const ctx = canvas.getContext('2d')
      if (!ctx) return srcDataUrl
      // Rough scaling to improve OCR
      canvas.width = Math.max(1, Math.floor(img.width * 1.5))
      canvas.height = Math.max(1, Math.floor(img.height * 1.5))
      ctx.imageSmoothingEnabled = false
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
      const data = imageData.data
      let sum = 0
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i], g = data[i + 1], b = data[i + 2]
        const gray = 0.299 * r + 0.587 * g + 0.114 * b
        sum += gray
      }
      const avg = sum / (data.length / 4)
      const threshold = avg * 0.9
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i], g = data[i + 1], b = data[i + 2]
        const gray = 0.299 * r + 0.587 * g + 0.114 * b
        const v = gray > threshold ? 255 : 0
        data[i] = data[i + 1] = data[i + 2] = v
      }
      ctx.putImageData(imageData, 0, 0)
      return canvas.toDataURL('image/png')
    } catch {
      return srcDataUrl
    }
  }

  const runOcr = async (dataUrl: string) => {
    setIsProcessing(true)
    setOcrText('')
    try {
      const processed = await preprocess(dataUrl)
      const result = await Tesseract.recognize(processed, 'eng', {
        tessedit_pageseg_mode: highAccuracy ? 6 : 7,
        preserve_interword_spaces: '1',
        logger: () => {}
      })
      setOcrText(result.data.text)
      setEditableText(result.data.text)
      setFinalText(result.data.text)
    } catch (e) {
      setError('OCR failed. Please try again with a clearer photo.')
    } finally {
      setIsProcessing(false)
    }
  }

  const onFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null)
    const file = e.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setError('Please select an image file.')
      return
    }
    const reader = new FileReader()
    reader.onload = async () => {
      const result = String(reader.result)
      setPreviewDataUrl(result)
      await runOcr(result)
    }
    reader.onerror = () => setError('Failed to read the selected file.')
    reader.readAsDataURL(file)
  }

  return (
    <main className="mx-auto max-w-2xl p-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Capture Prescription</h1>
        <Link href="/" className="text-blue-600 hover:underline">Home</Link>
      </div>
      <p className="mt-2 text-sm text-gray-600">We do on-device OCR. Images are not uploaded.</p>

      <div className="mt-4 grid gap-4">
        <div className="aspect-video w-full overflow-hidden rounded-md bg-black">
          {isStreaming ? (
            <video ref={videoRef} className="h-full w-full object-cover" playsInline muted />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-gray-900 text-gray-200">
              <div className="text-center">
                <p className="mb-3">Camera is off.</p>
                <button onClick={startCamera} className="rounded-md bg-blue-600 px-4 py-2 text-white hover:bg-blue-700">Open Camera</button>
              </div>
            </div>
          )}
        </div>
        <div className="flex items-center gap-3">
          <button onClick={capturePhoto} disabled={!isStreaming || isProcessing} className="rounded-md bg-blue-600 px-4 py-2 text-white disabled:opacity-50">
            {isProcessing ? 'Processing…' : 'Capture'}
          </button>
          <label className="inline-flex cursor-pointer items-center rounded-md border border-gray-300 bg-white px-4 py-2 text-gray-800 hover:bg-gray-50">
            <input type="file" accept="image/*" onChange={onFileSelected} className="hidden" />
            Upload Image
          </label>
          <label className="ml-auto inline-flex items-center gap-2 text-sm text-gray-700">
            <input type="checkbox" checked={highAccuracy} onChange={(e) => setHighAccuracy(e.target.checked)} />
            High accuracy (slower)
          </label>
        </div>
        <canvas ref={canvasRef} className="hidden" />

        {error && <div className="rounded-md bg-red-50 p-3 text-red-700">{error}</div>}

        {previewDataUrl && (
          <div className="mt-2">
            <h3 className="font-medium">Selected Image</h3>
            <img src={previewDataUrl} alt="Selected" className="mt-2 max-h-80 rounded-md border object-contain" />
          </div>
        )}

        {ocrText && (
          <section className="mt-4">
            <h2 className="text-xl font-semibold">Extracted Text</h2>
            <textarea
              className="mt-2 w-full rounded-md border p-3 text-sm"
              rows={6}
              value={editableText}
              onChange={(e) => setEditableText(e.target.value)}
              placeholder="Edit extracted text here for better suggestions"
            />
            <div className="mt-3 flex items-center gap-3">
              <button onClick={() => setFinalText(editableText)} className="rounded-md bg-green-600 px-4 py-2 text-white hover:bg-green-700">
                Use This Text
              </button>
              <span className="text-xs text-gray-500">Edit then click to refresh suggestions</span>
            </div>
            <MedicineSuggestions text={finalText} />
          </section>
        )}
      </div>
    </main>
  )
}

function MedicineSuggestions({ text }: { text: string }) {
  const [suggestions, setSuggestions] = useState<string[] | null>(null)
  const [items, setItems] = useState<Array<{ name: string; use: string }> | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const run = async () => {
      setLoading(true)
      setError(null)
      setSuggestions(null)
      try {
        const res = await fetch('/api/suggest', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text })
        })
        const data = await res.json()
        setSuggestions(data.suggestions || [])
        setItems(data.items || null)
      } catch (e) {
        setError('Failed to get suggestions')
      } finally {
        setLoading(false)
      }
    }
    if (text.trim()) {
      run()
    }
  }, [text])

  if (loading) return <p className="mt-2 text-gray-600">Generating suggestions…</p>
  if (error) return <p className="mt-2 text-red-700">{error}</p>
  if (!suggestions) return null

  return (
    <div className="mt-4">
      <h3 className="font-medium">Suggested Medicines</h3>
      {suggestions.length === 0 ? (
        <p className="text-gray-600">No suggestions found.</p>
      ) : (
        <ul className="mt-2 space-y-2">
          {(items ?? suggestions.map((name: string) => ({ name, use: '' }))).map((it, i) => (
            <li key={i} className="rounded-md border p-3">
              <div className="font-medium">{it.name}</div>
              {it.use && <div className="text-sm text-gray-600">Use: {it.use}</div>}
            </li>
          ))}
        </ul>
      )}
      <p className="mt-3 text-xs text-gray-500">Disclaimer: This is not medical advice. Consult a licensed professional.</p>
    </div>
  )
}


