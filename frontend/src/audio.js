import { useEffect, useState } from 'react'

let context

function unlock() {
  try {
    const Audio = window.AudioContext || window.webkitAudioContext
    if (!Audio) return
    context ??= new Audio()
    if (context.state === 'suspended') context.resume().catch(() => {})
  } catch {
    // Browsers can disallow audio even after user interaction.
  }
}

function beep() {
  if (context?.state !== 'running') return
  const start = context.currentTime
  const oscillator = context.createOscillator()
  const gain = context.createGain()
  oscillator.frequency.value = 740
  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.exponentialRampToValueAtTime(0.055, start + 0.025)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.32)
  oscillator.connect(gain).connect(context.destination)
  oscillator.start(start)
  oscillator.stop(start + 0.34)
}

export function useAlarm(criticalKey) {
  const [muted, setMuted] = useState(false)
  useEffect(() => {
    if (muted) return
    function enable() {
      unlock()
      if (!context) return
      if (context.state === 'running') {
        if (criticalKey) beep()
      } else {
        context.onstatechange = () => {
          if (context.state === 'running' && criticalKey) beep()
        }
      }
      window.removeEventListener('pointerdown', enable)
      window.removeEventListener('keydown', enable)
    }
    if (context?.state === 'running') {
      if (criticalKey) beep()
    } else {
      window.addEventListener('pointerdown', enable)
      window.addEventListener('keydown', enable)
    }
    const timer = criticalKey && setInterval(beep, 15000)
    return () => {
      if (timer) clearInterval(timer)
      if (context) context.onstatechange = null
      window.removeEventListener('pointerdown', enable)
      window.removeEventListener('keydown', enable)
    }
  }, [criticalKey, muted])
  return { muted, toggleSound() {
    if (muted) unlock()
    setMuted(previous => !previous)
  } }
}
