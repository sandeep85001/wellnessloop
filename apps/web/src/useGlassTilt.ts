import { useEffect } from 'react'

/** Cards that follow pointer tilt gently on desktop fine pointers. */
const TILT_TARGETS = '.landing-features article, .gallery-card, .spotlight-card'
/** Cards that receive lightweight specular pointer coordinates (--mx/--my). */
const GLOW_TARGETS = '.meal-card, .movement-grid article, .checkin-card, .food-goal-card, .dashboard-card, .app-capability-card'
const MAX_DEG = 4.5

export function useGlassTilt() {
  useEffect(() => {
    const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (!fine || calm) return

    let currentTilt: HTMLElement | null = null
    let currentGlow: HTMLElement | null = null
    let rafId = 0
    let lastEvent: PointerEvent | null = null

    const resetTilt = (el: HTMLElement) => {
      el.classList.remove('is-tilting')
      el.style.removeProperty('transform')
      el.style.removeProperty('--mx')
      el.style.removeProperty('--my')
    }

    const resetGlow = (el: HTMLElement) => {
      el.style.removeProperty('--mx')
      el.style.removeProperty('--my')
    }

    const applyMove = () => {
      rafId = 0
      const event = lastEvent
      if (!event) return

      const targetEl = event.target as Element | null
      const tiltEl = targetEl?.closest<HTMLElement>(TILT_TARGETS) ?? null
      if (currentTilt && currentTilt !== tiltEl) {
        resetTilt(currentTilt)
        currentTilt = null
      }
      if (tiltEl) {
        if (currentTilt !== tiltEl) {
          currentTilt = tiltEl
          tiltEl.classList.add('is-tilting')
        }
        const box = tiltEl.getBoundingClientRect()
        if (box.width > 0 && box.height > 0) {
          const px = (event.clientX - box.left) / box.width
          const py = (event.clientY - box.top) / box.height
          const rx = (0.5 - py) * 2 * MAX_DEG
          const ry = (px - 0.5) * 2 * MAX_DEG
          tiltEl.style.transform = `perspective(1100px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`
          tiltEl.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`)
          tiltEl.style.setProperty('--my', `${(py * 100).toFixed(1)}%`)
        }
      }

      const glowEl = targetEl?.closest<HTMLElement>(GLOW_TARGETS) ?? null
      if (currentGlow && currentGlow !== glowEl) {
        resetGlow(currentGlow)
        currentGlow = null
      }
      if (glowEl) {
        currentGlow = glowEl
        const box = glowEl.getBoundingClientRect()
        if (box.width > 0 && box.height > 0) {
          const px = (event.clientX - box.left) / box.width
          const py = (event.clientY - box.top) / box.height
          glowEl.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`)
          glowEl.style.setProperty('--my', `${(py * 100).toFixed(1)}%`)
        }
      }
    }

    const onMove = (event: PointerEvent) => {
      lastEvent = event
      if (!rafId) rafId = window.requestAnimationFrame(applyMove)
    }

    const onLeaveWindow = (event: PointerEvent) => {
      if (!event.relatedTarget) {
        if (rafId) {
          window.cancelAnimationFrame(rafId)
          rafId = 0
        }
        if (currentTilt) { resetTilt(currentTilt); currentTilt = null }
        if (currentGlow) { resetGlow(currentGlow); currentGlow = null }
      }
    }

    document.addEventListener('pointermove', onMove, { passive: true })
    document.addEventListener('pointerout', onLeaveWindow)
    return () => {
      document.removeEventListener('pointermove', onMove)
      document.removeEventListener('pointerout', onLeaveWindow)
      if (rafId) window.cancelAnimationFrame(rafId)
      if (currentTilt) resetTilt(currentTilt)
      if (currentGlow) resetGlow(currentGlow)
    }
  }, [])
}
