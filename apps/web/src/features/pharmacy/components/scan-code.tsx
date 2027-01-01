import { Button } from '@mantine/core'
import { useEffect, useEffectEvent, useRef, useState } from 'react'

import { Notice } from '@/components/notice'
import { useTexts } from '@/lib/i18n'

import type { ReactNode } from 'react'

/** Without the letters and digits that no code has (FR-RES-005). */
const PICKUP_CODE = /^[A-HJKMNP-Z2-9]{6}$/u

/** Then nobody is scanning any more, and a camera must not film a counter for hours. */
const LONGEST_MS = 60_000

/** Browsers give the camera only to a page with HTTPS, or on this computer itself. */
export const canScan = (): boolean => 'mediaDevices' in navigator

interface ScanCodeProps {
  readonly onCode: (code: string) => void
  /** Typing is always possible (IF-HW-02). */
  readonly onType: () => void
  /** Nobody is scanning any more. The person may be typing somewhere else by now. */
  readonly onIdle: () => void
}

/** Reads the QR code of the patient. The pictures of the camera never leave the device. */
export function ScanCode({ onCode, onType, onIdle }: ScanCodeProps): ReactNode {
  const { t } = useTexts()
  const video = useRef<HTMLVideoElement>(null)
  const [problem, setProblem] = useState<'refused' | 'broken'>()
  const [isOther, setIsOther] = useState(false)
  const read = useEffectEvent((text: string) => {
    // Anything else stays here, and does not count as a wrong code (P-27).
    if (PICKUP_CODE.test(text)) onCode(text)
    else setIsOther(true)
  })
  const leave = useEffectEvent(onIdle)
  useEffect(() => {
    const leaveIfHidden = (): void => {
      // The question for permission may cover the page too, and then nothing films yet.
      if (document.hidden && video.current?.srcObject) leave()
    }
    const timer = setTimeout(() => leave(), LONGEST_MS)
    document.addEventListener('visibilitychange', leaveIfHidden)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', leaveIfHidden)
    }
  }, [])
  useEffect(() => {
    let isGone = false
    const ends: (() => void)[] = []
    const stop = (): void => {
      isGone = true
      for (const end of ends.splice(0)) end()
    }
    const fail = (): void => {
      if (isGone) return
      stop()
      setProblem('broken')
    }
    const start = async (): Promise<void> => {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      })
      ends.push(() => {
        for (const track of stream.getTracks()) track.stop()
      })
      // Unplugged, or taken by another app. Our own stop does not send this.
      for (const track of stream.getTracks()) track.addEventListener('ended', fail)
      // The person may have left while the browser asked for permission.
      if (isGone) return stop()
      const shown = video.current
      if (!shown) return
      shown.srcObject = stream
      await shown.play()
      const { TurningReader } = await import('@/features/pharmacy/lib/turning-reader')
      if (isGone) return
      const reader = new TurningReader(undefined, { delayBetweenScanAttempts: 150 })
      const controls = reader.scan(
        shown,
        (result) => {
          if (result) read(result.getText())
        },
        // Called with an error when it has given up.
        (error) => {
          if (error) fail()
        },
      )
      ends.push(() => controls.stop())
    }
    start().catch((error: unknown) => {
      if (isGone) return
      if (error instanceof DOMException && error.name === 'NotAllowedError') setProblem('refused')
      else setProblem('broken')
      stop()
    })
    return stop
  }, [])
  return (
    <>
      {problem ? (
        <Notice role="alert" kind="problem">
          {t(problem === 'refused' ? 'staff.scanRefused' : 'staff.scanBroken')}
        </Notice>
      ) : (
        <>
          <video ref={video} className="scan" muted playsInline aria-label={t('staff.camera')} />
          <p role="status">{t(isOther ? 'staff.scanOther' : 'staff.scanHint')}</p>
        </>
      )}
      <Button size="lg" variant="default" autoFocus onClick={onType}>
        {t('staff.type')}
      </Button>
    </>
  )
}
