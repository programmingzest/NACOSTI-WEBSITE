import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { routeHref } from '@/lib/routes'
import { trackEvent } from '@/lib/analytics'

const preferencesKey = 'nacosti-feedback-preferences'

type Preferences = { suppressUntil?: number; neverShowAgain?: boolean }

function readPreferences(): Preferences {
  try { return JSON.parse(localStorage.getItem(preferencesKey) ?? '{}') as Preferences } catch { return {} }
}

export function FeedbackPrompt() {
  const location = useLocation()
  const navigate = useNavigate()
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const preferences = readPreferences()
    if (preferences.neverShowAgain) return
    if (preferences.suppressUntil && Date.now() < preferences.suppressUntil) return

    const pages = Number(sessionStorage.getItem('nacosti-engagement-pages') ?? 0)
    const activeSeconds = Number(sessionStorage.getItem('nacosti-engagement-active-seconds') ?? 0)
    const sections = JSON.parse(sessionStorage.getItem('nacosti-engagement-sections') ?? '[]') as string[]
    const returnVisits = Number(localStorage.getItem('nacosti-engagement-return-visits') ?? 0)

    const section = location.pathname || '/'
    const nextSections = Array.from(new Set([...sections, section]))
    sessionStorage.setItem('nacosti-engagement-sections', JSON.stringify(nextSections))

    const meaningfulEngagement =
      (pages >= 8 || activeSeconds >= 600 || returnVisits >= 3) &&
      nextSections.length >= 3

    if (meaningfulEngagement) {
      window.requestAnimationFrame(() => {
        setVisible(true)
        if (!sessionStorage.getItem('nacosti-feedback-prompt-shown')) {
          sessionStorage.setItem('nacosti-feedback-prompt-shown', 'true')
          trackEvent('feedback_prompt_shown')
        }
      })
    }
  }, [location.pathname])

  useEffect(() => {
    const pageKey = window.location.pathname
    const count = Number(sessionStorage.getItem('nacosti-engagement-pages') ?? 0)
    const viewedKey = 'nacosti-engagement-viewed-routes'
    const viewed = JSON.parse(sessionStorage.getItem(viewedKey) ?? '[]') as string[]
    if (!viewed.includes(pageKey)) {
      sessionStorage.setItem(viewedKey, JSON.stringify([...viewed, pageKey]))
      sessionStorage.setItem('nacosti-engagement-pages', String(count + 1))
    }

    const today = new Date().toISOString().slice(0, 10)
    const visitKey = 'nacosti-engagement-return-date'
    const dates = JSON.parse(localStorage.getItem(visitKey) ?? '[]') as string[]
    if (!dates.includes(today)) {
      const nextDates = [...dates, today].slice(-30)
      localStorage.setItem(visitKey, JSON.stringify(nextDates))
      localStorage.setItem('nacosti-engagement-return-visits', String(nextDates.length))
    }

    let activeSeconds = Number(sessionStorage.getItem('nacosti-engagement-active-seconds') ?? 0)
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        activeSeconds += 30
        sessionStorage.setItem('nacosti-engagement-active-seconds', String(activeSeconds))
      }
    }, 30_000)
    return () => window.clearInterval(interval)
  }, [])

  const savePreferences = (preferences: Preferences) => {
    localStorage.setItem(preferencesKey, JSON.stringify(preferences))
  }

  const dismiss = () => {
    savePreferences({ suppressUntil: Date.now() + 30 * 24 * 60 * 60 * 1000 })
    setVisible(false)
    trackEvent('feedback_prompt_dismissed')
  }

  const neverShow = () => {
    savePreferences({ neverShowAgain: true })
    setVisible(false)
    trackEvent('feedback_never_show_again')
  }

  if (!visible) return null

  return (
    <div className="fixed inset-0 z-[90] flex items-end justify-center bg-deep/40 p-4 sm:items-center" role="presentation">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="feedback-prompt-heading"
        aria-describedby="feedback-prompt-description"
        className="w-full max-w-md rounded-2xl border bg-card p-6 shadow-2xl"
      >
        <h2 id="feedback-prompt-heading" className="text-xl font-bold">We hope you've found the NACOSTI website useful.</h2>
        <p id="feedback-prompt-description" className="mt-3 text-sm leading-6 text-muted-foreground">
          Would you like to share your overall experience?
        </p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            onClick={() => {
              setVisible(false)
              navigate(routeHref('/app/contact/'))
              window.setTimeout(() => document.getElementById('website-feedback-heading')?.scrollIntoView({ block: 'start' }), 100)
            }}
            className="rounded-full bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground"
          >
            Give Feedback
          </button>
          <button type="button" onClick={dismiss} className="rounded-full border px-5 py-3 text-sm font-semibold">Maybe Later</button>
          <button type="button" onClick={neverShow} className="px-3 py-2 text-sm text-muted-foreground underline underline-offset-4">Never Show Again</button>
        </div>
      </section>
    </div>
  )
}
