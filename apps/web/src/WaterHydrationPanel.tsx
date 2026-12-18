import { useCallback, useEffect, useRef, useState } from 'react'

type HydrationSettings = {
  waterGoalGlasses: number
  waterReminderMinutes: number
  notificationsEnabled: boolean
}

function playGentleChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) return
    const ctx = new AudioCtx()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(528, ctx.currentTime)
    osc.frequency.exponentialRampToValueAtTime(792, ctx.currentTime + 0.18)
    gain.gain.setValueAtTime(0.08, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + 0.46)
  } catch { /* Audio cue is optional if blocked by browser autoplay policy */ }
}

export default function WaterHydrationPanel({
  water,
  onChangeWater,
  onQuickSaveWater,
  saving,
}: {
  water: number
  onChangeWater: (next: number) => void
  onQuickSaveWater: (nextWater: number) => Promise<void>
  saving: boolean
}) {
  const [settings, setSettings] = useState<HydrationSettings>({
    waterGoalGlasses: 8,
    waterReminderMinutes: 60,
    notificationsEnabled: false,
  })
  const [perm, setPerm] = useState<NotificationPermission | 'unsupported'>(() =>
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported',
  )
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null)
  const [alertBanner, setAlertBanner] = useState('')
  const [savingSettings, setSavingSettings] = useState(false)
  const lastAlertRef = useRef<number>(0)

  useEffect(() => {
    void fetch('/api/v1/hydration/settings')
      .then(async (r) => {
        if (!r.ok) return
        const body = (await r.json()) as HydrationSettings
        setSettings(body)
        if (body.notificationsEnabled && body.waterReminderMinutes > 0) {
          lastAlertRef.current = Date.now()
          setSecondsLeft(body.waterReminderMinutes * 60)
        }
      })
      .catch(() => undefined)
  }, [])

  const triggerHydrationAlert = useCallback((manualTest = false) => {
    const mlDone = water * 250
    const mlGoal = settings.waterGoalGlasses * 250
    const bodyText = manualTest
      ? `Test alert active: you have logged ${water}/${settings.waterGoalGlasses} glasses (${mlDone} / ${mlGoal} ml).`
      : `Hydration check: sip a 250 ml glass now (${water}/${settings.waterGoalGlasses} logged today).`
    setAlertBanner(bodyText)
    playGentleChime()

    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
      if ('serviceWorker' in navigator) {
        void navigator.serviceWorker.ready
          .then((reg) => reg.showNotification('WellnessLoop Water Reminder', { body: bodyText, tag: 'wl-water' }))
          .catch(() => new Notification('WellnessLoop Water Reminder', { body: bodyText }))
      } else {
        new Notification('WellnessLoop Water Reminder', { body: bodyText })
      }
    }
  }, [water, settings.waterGoalGlasses])

  useEffect(() => {
    if (!settings.notificationsEnabled || settings.waterReminderMinutes <= 0) {
      return
    }
    const intervalMs = settings.waterReminderMinutes * 60 * 1000
    lastAlertRef.current = Date.now()
    const id = window.setInterval(() => {
      const elapsed = Date.now() - lastAlertRef.current
      const remaining = Math.max(0, Math.ceil((intervalMs - elapsed) / 1000))
      setSecondsLeft(remaining)
      if (elapsed >= intervalMs) {
        lastAlertRef.current = Date.now()
        triggerHydrationAlert(false)
      }
    }, 1000)
    return () => {
      window.clearInterval(id)
      setSecondsLeft(null)
    }
  }, [settings.notificationsEnabled, settings.waterReminderMinutes, triggerHydrationAlert])

  async function persistSettings(next: HydrationSettings) {
    setSettings(next)
    setSavingSettings(true)
    try {
      await fetch('/api/v1/hydration/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(next),
      })
    } finally {
      setSavingSettings(false)
    }
  }

  async function requestNotificationPermission() {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setPerm('unsupported')
      return
    }
    const res = await Notification.requestPermission()
    setPerm(res)
    if (res === 'granted') {
      await persistSettings({ ...settings, notificationsEnabled: true })
      triggerHydrationAlert(true)
    }
  }

  const pct = Math.max(0, Math.min(100, Math.round((water / Math.max(1, settings.waterGoalGlasses)) * 100)))
  const liquidBottom = Math.max(6, Math.min(96, pct))
  const countdownText =
    secondsLeft !== null
      ? `${String(Math.floor(secondsLeft / 60)).padStart(2, '0')}:${String(secondsLeft % 60).padStart(2, '0')}`
      : 'Paused'

  return (
    <article className="dashboard-card hydration-3d-card" aria-label="3D hydration progress and smart reminders">
      <div className="plan-heading">
        <div>
          <span className="eyebrow">3D HYDRATION TELEMETRY · SMART REMINDERS</span>
          <h2>Daily Water Vessel</h2>
        </div>
        <span className="optional-pill">{water * 250} / {settings.waterGoalGlasses * 250} ml</span>
      </div>

      {alertBanner && (
        <div className="hydration-toast" role="status">
          <span>💧</span>
          <p>{alertBanner}</p>
          <button type="button" onClick={() => setAlertBanner('')} aria-label="Dismiss reminder">×</button>
        </div>
      )}

      <div className="hydration-stage">
        {/* 3D Glass Vessel & Animated Dual-Layer Wave */}
        <div className="water-vessel-3d" role="progressbar" aria-valuemin={0} aria-valuemax={settings.waterGoalGlasses} aria-valuenow={water} aria-label={`Hydration ${pct}%`}>
          <div className="water-vessel-rim" aria-hidden="true" />
          <div className="water-vessel-body">
            <div className="water-liquid-column" style={{ height: `${liquidBottom}%` }}>
              <div className="water-wave water-wave-back" />
              <div className="water-wave water-wave-front" />
              <div className="water-meniscus" />
              <span className="water-bubble b1" />
              <span className="water-bubble b2" />
              <span className="water-bubble b3" />
            </div>
            <div className="water-specular" aria-hidden="true" />
            <div className="water-readout">
              <strong>{pct}%</strong>
              <small>{water} / {settings.waterGoalGlasses} glasses</small>
            </div>
          </div>
          <div className="water-vessel-base" aria-hidden="true" />
        </div>

        {/* Interactive Water Controls + Reminder Preferences */}
        <div className="hydration-controls">
          <div className="hydration-step-buttons">
            <button
              type="button"
              className="submit-button"
              disabled={saving || water >= 30}
              onClick={() => {
                const next = Math.min(30, water + 1)
                onChangeWater(next)
                void onQuickSaveWater(next)
              }}
            >
              +1 Glass (250 ml)
            </button>
            <button
              type="button"
              className="glass-pill-btn"
              disabled={saving || water <= 0}
              onClick={() => {
                const next = Math.max(0, water - 1)
                onChangeWater(next)
                void onQuickSaveWater(next)
              }}
            >
              -1
            </button>
          </div>

          <div className="hydration-prefs-grid">
            <label className="field">
              Daily goal (glasses)
              <select
                value={settings.waterGoalGlasses}
                disabled={savingSettings}
                onChange={(e) => void persistSettings({ ...settings, waterGoalGlasses: Number(e.target.value) })}
              >
                {[6, 8, 10, 12, 14].map((g) => (
                  <option key={g} value={g}>{g} glasses ({g * 250} ml)</option>
                ))}
              </select>
            </label>

            <label className="field">
              Reminder cadence
              <select
                value={settings.waterReminderMinutes}
                disabled={savingSettings}
                onChange={(e) =>
                  void persistSettings({
                    ...settings,
                    waterReminderMinutes: Number(e.target.value),
                    notificationsEnabled: Number(e.target.value) > 0,
                  })
                }
              >
                <option value={0}>Off</option>
                <option value={30}>Every 30 min</option>
                <option value={45}>Every 45 min</option>
                <option value={60}>Every 60 min</option>
                <option value={90}>Every 90 min</option>
                <option value={120}>Every 2 hours</option>
              </select>
            </label>
          </div>

          <div className="hydration-notify-bar">
            <div className="notify-meta">
              <small>NEXT REMINDER COUNTDOWN</small>
              <b>{settings.notificationsEnabled && settings.waterReminderMinutes > 0 ? countdownText : 'Reminders paused'}</b>
              <span>
                Browser alerts: {perm === 'granted' ? 'Enabled' : perm === 'denied' ? 'Blocked in browser' : perm === 'unsupported' ? 'In-app only' : 'Click Allow'}
              </span>
            </div>
            <div className="notify-actions">
              {perm !== 'granted' && perm !== 'unsupported' && (
                <button type="button" className="glass-pill-btn" onClick={() => void requestNotificationPermission()}>
                  Allow Browser Alerts
                </button>
              )}
              <button
                type="button"
                className="text-button"
                onClick={() => triggerHydrationAlert(true)}
              >
                Test Alert 🔔
              </button>
            </div>
          </div>
          <small className="insight-footnote">
            Reminders trigger gentle chime + in-app toast &amp; browser alerts while open; Service Worker is registered for future closed-tab Web Push.
          </small>
        </div>
      </div>
    </article>
  )
}
