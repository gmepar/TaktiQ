import { useCallback, useEffect, useRef, useState } from 'react'
import {
  createDemoDashboard,
  demoAnalytics,
  demoDeviceHistory, demoDeviceLog,
  demoSimulateDecisions,
} from './demo'

// Dev talks to the local uvicorn; a production build calls /api on its own origin (Vercel).
const baseURL = (import.meta.env.VITE_API_URL ?? (import.meta.env.DEV ? 'http://127.0.0.1:8000' : '')).replace(/\/+$/, '')

async function request(path, payload, timeout, method = 'POST') {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeout)
  try {
    const response = await fetch(baseURL + path, {
      signal: controller.signal,
      cache: 'no-store',
      ...(payload && {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }),
    })
    if (!response.ok) throw new Error(String(response.status))
    return await response.json()
  } finally {
    clearTimeout(timer)
  }
}

export function useMonitoring() {
  const [data, setData] = useState(createDemoDashboard)
  const [connection, setConnection] = useState('connecting')
  const revision = useRef(0)

  const refresh = useCallback(async () => {
    const current = ++revision.current
    try {
      const snapshot = await request('/api/dashboard', null, 4000)
      if (current !== revision.current) return
      if (!snapshot?.kpis || !Array.isArray(snapshot.devices) || !Array.isArray(snapshot.recent_alerts)
        || !snapshot.devices.every(device => Array.isArray(device.recent_telemetry))) {
        throw new Error('მონაცემები არასრულია')
      }
      setData(snapshot)
      setConnection('live')
    } catch {
      // Keep the last snapshot, including any unacknowledged critical readings.
      if (current !== revision.current) return
      setConnection('offline')
    }
  }, [])

  useEffect(() => {
    refresh()
    const timer = setInterval(() => {
      refresh()
    }, 2500)
    return () => {
      clearInterval(timer)
      revision.current++
    }
  }, [refresh])

  return { data, connection }
}

// One device's log for one day (null = the latest day with readings).
// `revision` changes when the device reports again, so today's log stays current.
export function useDeviceLog(device, date, revision) {
  const [state, setState] = useState({ log: null, offline: false })
  const id = device?.id
  useEffect(() => {
    if (!id) return
    let current = true
    const query = date ? '?date=' + date : ''
    request('/api/devices/' + encodeURIComponent(id) + '/log' + query, null, 3000)
      .then(log => {
        if (!Array.isArray(log?.entries) || !Array.isArray(log.days)) throw new Error('მონაცემები არასრულია')
        if (current) setState({ log, offline: false })
      })
      .catch(() => current && setState({ log: demoDeviceLog(device, date), offline: true }))
    return () => { current = false }
    // device is read only for the offline fallback; its id and revision decide when to reload
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, date, revision])
  return state.log?.device.id === id ? state : { log: null, offline: false }
}
// Saves one device's alert limits ({ vibration: { warning, critical }, ... }); resolves to the saved limits
export function saveDeviceLimits(id, limits) {
  return request('/api/devices/' + encodeURIComponent(id) + '/limits', limits, 5000, 'PUT')
}

// range: { start, end } as YYYY-MM-DD, either one may be empty (open-ended); null loads nothing
export function useDeviceHistory(device, range, revision) {
  const [state, setState] = useState({ history: null, offline: false, key: '' })
  const id = device?.id
  const query = range ? new URLSearchParams(Object.entries(range).filter(([, value]) => value)).toString() : null
  const key = id + '?' + query
  useEffect(() => {
    if (!id || query === null) return
    let current = true
    request('/api/devices/' + encodeURIComponent(id) + '/history' + (query && '?' + query), null, 4000)
      .then(history => {
        if (!Array.isArray(history?.points)) throw new Error('მონაცემები არასრულია')
        if (current) setState({ history, offline: false, key })
      })
      .catch(() => current && setState({ history: demoDeviceHistory(device, range), offline: true, key }))
    return () => { current = false }
    // device and range are read through key and the fallback; key and revision decide when to reload
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, revision])
  return state.key === key ? state : { history: null, offline: false }
}

export async function ask(prompt, dashboard) {
  try {
    const result = await request('/api/analytics/chat', { question_ka: prompt }, 14000)
    const valid = result?.answer_ka && Array.isArray(result.highlights) && result.recommendation_ka
    if (valid) return { result, offline: false }
  } catch {
    // The local demo also works if the server is unreachable during a presentation.
  }
  return { result: demoAnalytics(prompt, dashboard), offline: true }
}

export async function simulateDecisions({ device_id, issue_type, shift_hours_left }) {
  const payload = {
    device_id: String(device_id || 'cyclone-01'),
    issue_type,
    shift_hours_left: Math.max(1, Math.min(24, Math.trunc(Number(shift_hours_left) || 4))),
  }
  try {
    const result = await request('/api/decisions/simulate', payload, 5000)
    if (result?.device_id && Array.isArray(result.scenarios) && result.scenarios.length === 3) {
      return { result, offline: false }
    }
  } catch {
    // Offline deterministic fallback mirrors the backend model.
  }
  return { result: demoSimulateDecisions(payload), offline: true }
}
