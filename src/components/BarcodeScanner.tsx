import { useEffect, useRef, useState } from 'react'
import { Button, Field, Icon, Input, Sheet } from './ui'

/** Minimal shape of the experimental BarcodeDetector API. */
interface DetectedBarcode { rawValue: string }
interface BarcodeDetectorLike {
  detect(source: CanvasImageSource): Promise<DetectedBarcode[]>
}
type BarcodeDetectorCtor = new (opts?: { formats?: string[] }) => BarcodeDetectorLike

function getDetectorCtor(): BarcodeDetectorCtor | null {
  const w = window as unknown as { BarcodeDetector?: BarcodeDetectorCtor }
  return w.BarcodeDetector ?? null
}

/**
 * Barcode scanner. Uses the platform BarcodeDetector when the browser exposes
 * it (Chrome/Android, Safari 17+); otherwise falls back to typing the number,
 * which every device supports.
 */
export default function BarcodeScanner({
  open,
  onClose,
  onScan,
}: {
  open: boolean
  onClose: () => void
  onScan: (code: string) => void
}) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const [manual, setManual] = useState('')
  const [status, setStatus] = useState<'idle' | 'starting' | 'scanning' | 'unsupported' | 'denied'>('idle')

  useEffect(() => {
    if (!open) return
    let cancelled = false
    let raf = 0

    const stop = () => {
      cancelagain()
      streamRef.current?.getTracks().forEach((t) => t.stop())
      streamRef.current = null
    }
    function cancelagain() {
      if (raf) cancelAnimationFrame(raf)
      raf = 0
    }

    const start = async () => {
      const Ctor = getDetectorCtor()
      if (!Ctor || !navigator.mediaDevices?.getUserMedia) {
        setStatus('unsupported')
        return
      }
      setStatus('starting')
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
        })
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop())
          return
        }
        streamRef.current = stream
        const video = videoRef.current
        if (!video) return
        video.srcObject = stream
        await video.play()
        setStatus('scanning')

        const detector = new Ctor({
          formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128'],
        })

        const tick = async () => {
          if (cancelled || !videoRef.current) return
          try {
            const results = await detector.detect(videoRef.current)
            const hit = results[0]?.rawValue
            if (hit) {
              stop()
              onScan(hit)
              return
            }
          } catch {
            // Frame not decodable — keep going.
          }
          raf = requestAnimationFrame(() => void tick())
        }
        raf = requestAnimationFrame(() => void tick())
      } catch {
        setStatus('denied')
      }
    }

    void start()
    return () => {
      cancelled = true
      stop()
      setStatus('idle')
    }
  }, [open, onScan])

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Scan a barcode"
      footer={
        <Button
          variant="primary"
          block
          disabled={manual.trim().length < 6}
          onClick={() => onScan(manual.trim())}
        >
          Look up code
        </Button>
      }
    >
      <div className="stack">
        <div
          style={{
            position: 'relative',
            aspectRatio: '4/3',
            borderRadius: 'var(--r)',
            overflow: 'hidden',
            background: 'var(--bg-sunken)',
            display: 'grid',
            placeItems: 'center',
          }}
        >
          <video
            ref={videoRef}
            playsInline
            muted
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              display: status === 'scanning' ? 'block' : 'none',
            }}
          />
          {status === 'scanning' && (
            <div
              aria-hidden
              style={{
                position: 'absolute',
                inset: '22% 12%',
                border: '2px solid var(--brand)',
                borderRadius: 10,
                boxShadow: '0 0 0 9999px rgba(0,0,0,0.35)',
              }}
            />
          )}
          {status !== 'scanning' && (
            <div className="center" style={{ padding: 22 }}>
              <Icon name="barcode" size={34} style={{ color: 'var(--text-faint)' }} />
              <div className="small muted" style={{ marginTop: 8 }}>
                {status === 'starting' && 'Starting camera…'}
                {status === 'denied' && 'Camera access was blocked. Enter the number below instead.'}
                {status === 'unsupported' &&
                  'Live scanning is not available in this browser. Enter the number below instead.'}
                {status === 'idle' && 'Point your camera at a barcode.'}
              </div>
            </div>
          )}
        </div>

        <Field label="Or enter the barcode number" hint="UPC or EAN, as printed under the bars">
          <Input
            value={manual}
            onChange={(e) => setManual(e.target.value.replace(/\D/g, ''))}
            inputMode="numeric"
            placeholder="038000001379"
          />
        </Field>
      </div>
    </Sheet>
  )
}
