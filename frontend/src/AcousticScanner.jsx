import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Activity, AudioLines, Mic, MicOff, Radio, SlidersHorizontal,
  TriangleAlert, Waves, Zap,
} from 'lucide-react'
import { Panel } from './roles/ui'

const DIAGNOSTICS = {
  normal: {
    label: 'ნორმალური აკუსტიკური ფონი',
    statusText: 'ნორმაშია',
  },
  warning: {
    label: 'გაფრთხილება: მომატებული ხმაური',
    statusText: 'გაფრთხილება',
  },
  critical: {
    label: 'კრიტიკული: მაღალსიხშირიანი ანომალია / გაჭედვის რისკი',
    statusText: 'კრიტიკული',
  },
}

const COLORS = {
  dark: {
    bg: '#11151c',
    grid: 'rgba(238, 240, 245, 0.08)',
    label: '#7a8296',
    normal: '#4cc38a',
    warning: '#e8a33d',
    critical: '#e5484d',
    idle: '#333b47',
  },
  light: {
    bg: '#f5f7fa',
    grid: 'rgba(17, 24, 39, 0.09)',
    label: '#6b7487',
    normal: '#16a34a',
    warning: '#d97706',
    critical: '#dc2626',
    idle: '#cbd5e1',
  },
}

const DEFAULT_TARGETS = [
  { id: 'cyclone-01', label: 'ციკლონი #1' },
  { id: 'reducer-02', label: 'რედუქტორი #2' },
  { id: 'packaging-03', label: 'შესაფუთი ხაზი #3' },
  { id: 'extruder-04', label: 'კაბელის ექსტრუდერი #4' },
  { id: 'compressor-05', label: 'ჰაერის კომპრესორი #5' },
  { id: 'kiln-fan-06', label: 'ღუმელის ვენტილატორი #6' },
]

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value))
}

export default function AcousticScanner({ theme = 'dark', devices, reportTelemetry, onNotify }) {
  const targets = devices?.length
    ? devices.map(device => ({ id: device.id, label: device.name_ka.split(' (')[0] }))
    : DEFAULT_TARGETS
  const [targetId, setTargetId] = useState('cyclone-01')
  const [listening, setListening] = useState(false)
  const [simulatingSpike, setSimulatingSpike] = useState(false)
  const [sensitivity, setSensitivity] = useState(1.15)
  const [micError, setMicError] = useState('')
  const [lastSync, setLastSync] = useState('')
  const [metrics, setMetrics] = useState({
    soundDb: 61.4,
    peakHz: 420,
    vibration: 1.9,
    severity: 'normal',
  })

  const canvasRef = useRef(null)
  const rafRef = useRef(null)
  const streamRef = useRef(null)
  const audioCtxRef = useRef(null)
  const analyserRef = useRef(null)
  const freqDataRef = useRef(null)
  const sensitivityRef = useRef(sensitivity)
  const themeRef = useRef(theme)
  const targetIdRef = useRef(targetId)
  const targetsRef = useRef(targets)
  const simUntilRef = useRef(0)
  const simStartedRef = useRef(0)
  const lastPostRef = useRef(0)
  const lastPostedSeverityRef = useRef('normal')
  const lastUiRef = useRef(0)
  const reportRef = useRef(reportTelemetry)
  const notifyRef = useRef(onNotify)

  sensitivityRef.current = sensitivity
  themeRef.current = theme
  targetIdRef.current = targetId
  targetsRef.current = targets
  reportRef.current = reportTelemetry
  notifyRef.current = onNotify

  const drawSpectrum = useCallback((bins, severity, sampleRate, peakHz, isActive) => {
    const canvas = canvasRef.current
    if (!canvas) return
    const rect = canvas.getBoundingClientRect()
    if (!rect.width || !rect.height) return

    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const width = Math.round(rect.width * dpr)
    const height = Math.round(rect.height * dpr)
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width
      canvas.height = height
    }

    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.save()
    ctx.scale(dpr, dpr)

    const w = rect.width
    const h = rect.height
    const palette = COLORS[themeRef.current === 'light' ? 'light' : 'dark']
    const accent = isActive ? palette[severity] : palette.idle

    ctx.fillStyle = palette.bg
    ctx.fillRect(0, 0, w, h)

    const padTop = 14
    const padBottom = 22
    const chartH = h - padTop - padBottom

    // Subtle horizontal grid lines
    ctx.strokeStyle = palette.grid
    ctx.lineWidth = 1
    for (let i = 0; i <= 4; i++) {
      const y = padTop + (chartH * i) / 4
      ctx.beginPath()
      ctx.moveTo(0, y)
      ctx.lineTo(w, y)
      ctx.stroke()
    }

    // Warning & critical threshold bands
    const warnY = padTop + chartH * 0.42
    const critY = padTop + chartH * 0.22
    ctx.setLineDash([4, 4])
    ctx.strokeStyle = palette.warning + '66'
    ctx.beginPath()
    ctx.moveTo(0, warnY)
    ctx.lineTo(w, warnY)
    ctx.stroke()

    ctx.strokeStyle = palette.critical + '77'
    ctx.beginPath()
    ctx.moveTo(0, critY)
    ctx.lineTo(w, critY)
    ctx.stroke()
    ctx.setLineDash([])

    // Draw FFT bars up to ~8 kHz (or available Nyquist)
    const barCount = 64
    const maxDisplayHz = Math.min(8000, sampleRate / 2)
    const nyquist = sampleRate / 2
    const maxBin = Math.max(16, Math.min(bins.length - 1, Math.floor((maxDisplayHz / nyquist) * bins.length)))
    const gap = 2
    const barW = Math.max(2, (w - gap * (barCount - 1)) / barCount)

    const gradient = ctx.createLinearGradient(0, padTop, 0, padTop + chartH)
    gradient.addColorStop(0, accent)
    gradient.addColorStop(1, accent + '38')

    for (let i = 0; i < barCount; i++) {
      const startBin = Math.floor((i / barCount) * maxBin)
      const endBin = Math.max(startBin + 1, Math.floor(((i + 1) / barCount) * maxBin))
      let sum = 0
      for (let b = startBin; b < endBin; b++) sum += bins[b]
      const avg = sum / (endBin - startBin)
      const norm = clamp(avg / 255, 0.02, 1)
      const bh = norm * chartH
      const x = i * (barW + gap)
      const y = padTop + chartH - bh

      ctx.fillStyle = isActive && norm > 0.78
        ? palette.critical
        : isActive && norm > 0.56
        ? palette.warning
        : gradient

      const radius = Math.min(3, barW / 2)
      if (typeof ctx.roundRect === 'function') {
        ctx.beginPath()
        ctx.roundRect(x, y, barW, bh, [radius, radius, 0, 0])
        ctx.fill()
      } else {
        ctx.fillRect(x, y, barW, bh)
      }
    }

    // Frequency axis labels
    ctx.fillStyle = palette.label
    ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace'
    ctx.textBaseline = 'bottom'
    const marks = [0, 2000, 4000, 6000, 8000]
    marks.forEach((hz, idx) => {
      const x = (hz / maxDisplayHz) * (w - 34) + (idx === 0 ? 6 : 0)
      ctx.fillText(hz === 0 ? '0 ჰც' : hz / 1000 + ' კჰც', x, h - 4)
    })

    // Live peak tag inside top-right corner
    if (isActive) {
      ctx.textAlign = 'right'
      ctx.fillStyle = accent
      ctx.fillText(`პიკი: ${Math.round(peakHz)} ჰც`, w - 8, 13)
      ctx.textAlign = 'left'
    }

    ctx.restore()
  }, [])

  const stopAudioHardware = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop())
      streamRef.current = null
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {})
      audioCtxRef.current = null
    }
    analyserRef.current = null
    freqDataRef.current = null
  }, [])

  const pushTelemetryIfNeeded = useCallback((severity, soundDb, vibration, force = false) => {
    if (severity === 'normal') return
    const now = Date.now()
    const escalated = severity === 'critical' && lastPostedSeverityRef.current !== 'critical'
    if (!force && !escalated && now - lastPostRef.current < 2000) return
    lastPostRef.current = now
    lastPostedSeverityRef.current = severity

    const estimatedTemp = severity === 'critical'
      ? Number(clamp(76 + (soundDb - 85) * 0.75, 74, 88).toFixed(1))
      : Number(clamp(68 + (soundDb - 78) * 0.85, 67, 75).toFixed(1))

    const deviceId = targetIdRef.current || 'cyclone-01'
    const label = targetsRef.current.find(item => item.id === deviceId)?.label || deviceId

    const payload = {
      device_id: deviceId,
      vibration: Number(clamp(vibration, 0.5, 12.0).toFixed(2)),
      sound_db: Number(clamp(soundDb, 55.0, 98.0).toFixed(1)),
      temperature: estimatedTemp,
    }

    if (typeof reportRef.current === 'function') {
      reportRef.current(payload).then(() => {
        const stamp = new Date().toLocaleTimeString('ka-GE', { hour12: false })
        setLastSync(`${label} · ${stamp}`)
      })
    }
  }, [])

  const runLoop = useCallback(() => {
    const tick = () => {
      const now = performance.now()
      const isSimActive = now < simUntilRef.current
      const analyser = analyserRef.current
      const hasMic = Boolean(analyser && freqDataRef.current)

      if (!hasMic && !isSimActive) {
        setSimulatingSpike(false)
        const idleBins = new Uint8Array(256)
        for (let i = 0; i < idleBins.length; i++) idleBins[i] = 10 + Math.round(Math.sin(i * 0.25) * 4)
        drawSpectrum(idleBins, 'normal', 44100, 0, false)
        rafRef.current = null
        return
      }

      const sampleRate = audioCtxRef.current?.sampleRate || 44100
      const bins = hasMic ? freqDataRef.current : new Uint8Array(512)
      if (hasMic) {
        analyser.getByteFrequencyData(bins)
      } else {
        // Calm synthetic background when running stage anomaly simulation without mic
        for (let i = 0; i < bins.length; i++) {
          bins[i] = Math.round(14 + Math.random() * 14)
        }
      }

      // Overlay realistic bearing/jam high-frequency FFT spike during simulation
      if (isSimActive) {
        const elapsed = (now - simStartedRef.current) / 1000
        const duration = (simUntilRef.current - simStartedRef.current) / 1000
        // Fast ramp into sustained critical peak, smooth settle at the end
        const envelope = elapsed < 0.25
          ? 0.45 + (elapsed / 0.25) * 0.55
          : elapsed > duration - 0.9
          ? Math.max(0, (duration - elapsed) / 0.9)
          : 1.0

        const nyquist = sampleRate / 2
        const centerHz = 2650 + Math.sin(elapsed * 7.5) * 280
        const harmonicHz = 5300 + Math.cos(elapsed * 5.2) * 200
        const binHz = nyquist / bins.length

        for (let i = 0; i < bins.length; i++) {
          const hz = i * binHz
          const d1 = (hz - centerHz) / 720
          const d2 = (hz - harmonicHz) / 880
          const lowRumble = hz < 900 ? 185 * envelope : 0
          const broadband = 135 * envelope
          const spike = (255 * Math.exp(-d1 * d1) + 215 * Math.exp(-d2 * d2) + lowRumble + broadband) * envelope
          const jitter = (Math.random() - 0.5) * 24 * envelope
          bins[i] = clamp(Math.round(Math.max(bins[i], spike + jitter)), 0, 255)
        }
      } else if (simUntilRef.current > 0) {
        simUntilRef.current = 0
        lastPostedSeverityRef.current = 'normal'
        setSimulatingSpike(false)
      }

      // Compute weighted RMS energy, high-frequency ratio (2-6 kHz), and peak Hz
      const sens = isSimActive ? Math.max(sensitivityRef.current, 1.15) : sensitivityRef.current
      const nyquist = sampleRate / 2
      const binHz = nyquist / bins.length
      const maxInspect = Math.min(bins.length, Math.floor(8000 / binHz))

      let sumSq = 0
      let hfSum = 0
      let hfCount = 0
      let maxVal = 0
      let maxIdx = 1

      for (let i = 1; i < maxInspect; i++) {
        const val = bins[i]
        sumSq += val * val
        const hz = i * binHz
        if (hz >= 1800 && hz <= 6000) {
          hfSum += val
          hfCount++
        }
        if (val > maxVal) {
          maxVal = val
          maxIdx = i
        }
      }

      const rms = Math.sqrt(sumSq / Math.max(1, maxInspect - 1)) / 255
      const hfMean = hfCount ? hfSum / (hfCount * 255) : 0
      const peakNorm = maxVal / 255
      const scaledEnergy = clamp((rms * 0.62 + peakNorm * 0.24 + hfMean * 0.34) * sens, 0, 1)

      const soundDb = clamp(55 + scaledEnergy * 43, 55, 98)
      const peakHz = maxVal > 16 ? Math.round(maxIdx * binHz) : 0
      const vibration = clamp(1.2 + scaledEnergy * 8.4 + hfMean * sens * 1.4, 1.2, 9.8)

      const severity = (soundDb > 85 || vibration > 6.5 || (hfMean * sens > 0.44 && soundDb > 81))
        ? 'critical'
        : (soundDb >= 76 || vibration > 4.5)
        ? 'warning'
        : 'normal'

      drawSpectrum(bins, severity, sampleRate, peakHz, true)
      pushTelemetryIfNeeded(severity, soundDb, vibration)

      if (now - lastUiRef.current >= 90) {
        lastUiRef.current = now
        setMetrics({
          soundDb: Number(soundDb.toFixed(1)),
          peakHz,
          vibration: Number(vibration.toFixed(2)),
          severity,
        })
      }

      rafRef.current = requestAnimationFrame(tick)
    }

    if (!rafRef.current) {
      rafRef.current = requestAnimationFrame(tick)
    }
  }, [drawSpectrum, pushTelemetryIfNeeded])

  const startScanner = async () => {
    setMicError('')
    if (!navigator.mediaDevices?.getUserMedia) {
      setMicError('ბრაუზერი მიკროფონს არ უჭერს მხარს — გამოიყენეთ სატესტო ანომალიის სიმულაცია.')
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
      })
      const AudioCtx = window.AudioContext || window.webkitAudioContext
      const ctx = new AudioCtx()
      if (ctx.state === 'suspended') await ctx.resume()
      const source = ctx.createMediaStreamSource(stream)
      const analyser = ctx.createAnalyser()
      analyser.fftSize = 1024
      analyser.smoothingTimeConstant = 0.78
      source.connect(analyser)

      streamRef.current = stream
      audioCtxRef.current = ctx
      analyserRef.current = analyser
      freqDataRef.current = new Uint8Array(analyser.frequencyBinCount)

      setListening(true)
      runLoop()
    } catch {
      stopAudioHardware()
      setListening(false)
      setMicError('მიკროფონზე წვდომა დაბლოკილია ან ვერ მოიძებნა. სცენაზე სადემონსტრაციოდ დააჭირეთ „სატესტო ანომალიის ხმის სიმულაცია“.')
    }
  }

  const stopScanner = useCallback(() => {
    simUntilRef.current = 0
    setSimulatingSpike(false)
    setListening(false)
    stopAudioHardware()
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
    setMetrics({ soundDb: 61.4, peakHz: 420, vibration: 1.9, severity: 'normal' })
  }, [stopAudioHardware])

  const triggerTestAnomaly = () => {
    setMicError('')
    const now = performance.now()
    simStartedRef.current = now
    simUntilRef.current = now + 5600
    lastPostRef.current = 0
    lastPostedSeverityRef.current = 'normal'
    setSimulatingSpike(true)
    const label = targetsRef.current.find(item => item.id === targetIdRef.current)?.label || targetIdRef.current
    setMetrics({
      soundDb: 92.4,
      peakHz: 2680,
      vibration: 8.65,
      severity: 'critical',
    })
    // Dispatch critical reading immediately on click so AlertBanner & map react with zero delay.
    pushTelemetryIfNeeded('critical', 92.4, 8.65, true)
    if (typeof notifyRef.current === 'function') {
      notifyRef.current(`აკუსტიკური ანომალია გაიგზავნა: ${label} (92.4 დბ · 8.65 g)`)
    }
    runLoop()
  }

  // Draw calm idle canvas on mount / theme change and clean up hardware on unmount
  useEffect(() => {
    if (!listening && !simulatingSpike) {
      const idleBins = new Uint8Array(256)
      for (let i = 0; i < idleBins.length; i++) {
        idleBins[i] = 12 + Math.round((Math.sin(i * 0.22) + 1) * 6)
      }
      drawSpectrum(idleBins, 'normal', 44100, 0, false)
    }
  }, [theme, listening, simulatingSpike, drawSpectrum])

  useEffect(() => {
    return () => {
      simUntilRef.current = 0
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
      stopAudioHardware()
    }
  }, [stopAudioHardware])

  const active = listening || simulatingSpike
  const diag = DIAGNOSTICS[metrics.severity]
  const statusClass = metrics.severity === 'critical' ? 'st-alarm' : metrics.severity === 'warning' ? 'st-warning' : 'st-running'

  return <Panel
    className="full acoustic-panel"
    title="ცოცხალი აკუსტიკური სკანერი (ჰარდვეარის გარეშე)"
    icon={Mic}
    aside={lastSync ? `სინქრონიზებულია: ${lastSync}` : 'Web Audio API FFT · მიკროფონი → ტელემეტრია'}
  >
    <div className="acoustic-top">
      <div className="acoustic-actions">
        <button
          type="button"
          className={listening ? 'secondary acoustic-stop' : 'primary'}
          onClick={listening ? stopScanner : startScanner}
        >
          {listening ? <MicOff size={16}/> : <Mic size={16}/>}
          {listening ? 'სკანირების გაჩერება' : 'მიკროფონით დიაგნოსტიკის დაწყება'}
        </button>
        <button
          type="button"
          className="secondary"
          onClick={triggerTestAnomaly}
        >
          <Zap size={15}/>
          სატესტო ანომალიის ხმის სიმულაცია
        </button>
      </div>
      <div className="acoustic-controls">
        <label className="acoustic-target">
          <span>სამიზნე დანადგარი</span>
          <select
            value={targetId}
            onChange={event => setTargetId(event.target.value)}
            aria-label="სამიზნე დანადგარი"
          >
            {targets.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
          </select>
        </label>
        <label className="acoustic-slider">
          <span><SlidersHorizontal size={14}/>მგრძნობელობა ({Math.round(sensitivity * 100)}%)</span>
          <input
            type="range"
            min="0.5"
            max="2.0"
            step="0.05"
            value={sensitivity}
            onChange={event => setSensitivity(Number(event.target.value))}
            aria-label="მიკროფონის მგრძნობელობა"
          />
        </label>
      </div>
    </div>

    {micError && <div className="acoustic-error" role="alert">
      <TriangleAlert size={15}/>
      <span>{micError}</span>
    </div>}

    <div className="acoustic-canvas-wrap">
      <canvas ref={canvasRef} className="acoustic-canvas" aria-label="ცოცხალი აკუსტიკური FFT სპექტრი"/>
      {!active && <div className="acoustic-idle-hint">
        <Radio size={15}/>
        მიიტანეთ ტელეფონი ან ლეპტოპი დანადგართან და დაიწყეთ სკანირება — დამატებითი სენსორის გარეშე
      </div>}
    </div>

    <div className="acoustic-readouts">
      <div className="acoustic-metric">
        <span><AudioLines size={14}/>ხმაურის დონე</span>
        <strong>{metrics.soundDb.toFixed(1)} დბ</strong>
      </div>
      <div className="acoustic-metric">
        <span><Activity size={14}/>პიკური სიხშირე</span>
        <strong>{metrics.peakHz} ჰც</strong>
      </div>
      <div className="acoustic-metric">
        <span><Waves size={14}/>აკუსტიკური ვიბრაცია (პროქსი)</span>
        <strong>{metrics.vibration.toFixed(2)} g</strong>
      </div>
      <div className={'acoustic-diagnosis ' + statusClass}>
        <div className="acoustic-diag-head">
          <span className={'state-tag ' + statusClass}><i/>{active ? diag.statusText : 'მოლოდინის რეჟიმი'}</span>
          {active && <small>{simulatingSpike ? 'სიმულაციის სიგნალი' : 'ცოცხალი მიკროფონი'}</small>}
        </div>
        <p>{active ? diag.label : 'დააჭირეთ სკანირების დაწყებას ან სატესტო ანომალიას'}</p>
      </div>
    </div>
  </Panel>
}
