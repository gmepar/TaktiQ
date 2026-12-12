import { useCallback, useEffect, useRef, useState } from 'react'
import { createDemoDashboard, demoAnalytics, demoBlueprint, simulateDemo } from './demo'

const baseURL = (import.meta.env.VITE_API_URL || 'http://localhost:8000').replace(/\/+$/, '')

async function request(path, payload, timeout) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeout)
  try {
    const response = await fetch(baseURL + path, {
      signal: controller.signal,
      cache: 'no-store',
      ...(payload && {
        method: 'POST',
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
  const [simulating, setSimulating] = useState('')
  const revision = useRef(0)
  const posting = useRef(false)

  const refresh = useCallback(async (simulation) => {
    if (posting.current) return
    const current = ++revision.current
    try {
      const snapshot = await request('/api/dashboard', null, 1900)
      if (current !== revision.current) return
      if (!snapshot?.kpis || !Array.isArray(snapshot.devices)
        || !Array.isArray(snapshot.recent_alerts) || !Array.isArray(snapshot.recent_telemetry)) {
        throw new Error('მონაცემები არასრულია')
      }
      setData(snapshot)
      setConnection('live')
    } catch {
      // Keep the last snapshot, including any unacknowledged critical readings.
      if (current !== revision.current) return
      if (simulation) setData(previous => simulateDemo(previous, simulation))
      setConnection('offline')
    }
  }, [])

  useEffect(() => {
    refresh()
    const timer = setInterval(refresh, 2000)
    return () => {
      clearInterval(timer)
      revision.current++
    }
  }, [refresh])

  async function simulate(type) {
    if (posting.current) return
    posting.current = true
    revision.current++
    setSimulating(type)
    try {
      const result = await request('/api/simulate/anomaly', { device_id: 'cyclone-01', type }, 3000)
      if (result?.status !== 'simulated') throw new Error('სიმულაცია ვერ შესრულდა')
      posting.current = false
      await refresh(type)
    } catch {
      setData(previous => simulateDemo(previous, type))
      setConnection('offline')
    } finally {
      posting.current = false
      setSimulating('')
    }
  }
  return { data, connection, simulate, simulating }
}

export async function ask(prompt, mode, dashboard) {
  const builder = mode === 'builder'
  try {
    const result = builder
      ? await request('/api/builder/generate', { prompt_ka: prompt }, 14000)
      : await request('/api/analytics/chat', { question_ka: prompt }, 14000)
    const valid = builder
      ? result?.device_name_ka && result.summary_ka && result.enclosure?.dimensions_mm &&
        Array.isArray(result.sensors) && Array.isArray(result.trigger_rules_ka)
      : result?.answer_ka && Array.isArray(result.highlights) && result.recommendation_ka
    if (valid) return { result, offline: false }
  } catch {
    // The local demo also works if the server is unreachable during a presentation.
  }
  return { result: builder ? demoBlueprint(prompt) : demoAnalytics(prompt, dashboard), offline: true }
}
