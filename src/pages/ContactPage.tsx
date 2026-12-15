import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Mail, MapPin, Phone, Star } from 'lucide-react'
import { SiteFooter } from '@/components/SiteFooter'
import { SiteHeader } from '@/components/SiteHeader'
import { submitContact, validateContact, supportCategories, type ContactFormValues, type ContactFieldErrors } from '@/lib/contact'
import { trackEvent, trackMetadata } from '@/lib/analytics'
import { feedbackCategories, submitFeedback, validateFeedback, type FeedbackFieldErrors, type FeedbackFormValues } from '@/lib/feedback'

export default function ContactPage() {
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle')
  const [errors, setErrors] = useState<ContactFieldErrors>({})
  const [errorMessage, setErrorMessage] = useState('')
  const formRef = useRef<HTMLFormElement>(null)
  const contactSubmitting = useRef(false)
  const feedbackSubmitting = useRef(false)
  const contactSubmitStartedAt = useRef<number | null>(null)
  const feedbackSubmitStartedAt = useRef<number | null>(null)
  const supportStarted = useRef(false)
  const supportSubmitted = useRef(false)
  const [feedbackStatus, setFeedbackStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle')
  const [feedbackErrors, setFeedbackErrors] = useState<FeedbackFieldErrors>({})
  const [feedbackErrorMessage, setFeedbackErrorMessage] = useState('')
  const [rating, setRating] = useState(0)
  const [feedbackTakingLong, setFeedbackTakingLong] = useState(false)

  useEffect(() => {
    trackEvent('contact-form-viewed')
    trackEvent('contact-form-open')
    return () => {
      if (supportStarted.current && !supportSubmitted.current) {
        trackEvent('contact-form-abandoned')
      }
    }
  }, [])

  useEffect(() => {
    if (status !== 'success' || contactSubmitStartedAt.current === null) return
    const completedAt = performance.now()
    trackMetadata('contact_success_message_delay_ms', String(Math.round(completedAt - contactSubmitStartedAt.current)))
    performance.clearMeasures('nacosti-contact-submit-to-success')
    performance.measure('nacosti-contact-submit-to-success', {
      start: contactSubmitStartedAt.current,
      end: completedAt,
    })
    contactSubmitStartedAt.current = null
  }, [status])

  useEffect(() => {
    if (feedbackStatus !== 'success' || feedbackSubmitStartedAt.current === null) return
    const completedAt = performance.now()
    trackMetadata('feedback_success_message_delay_ms', String(Math.round(completedAt - feedbackSubmitStartedAt.current)))
    performance.clearMeasures('nacosti-feedback-submit-to-success')
    performance.measure('nacosti-feedback-submit-to-success', {
      start: feedbackSubmitStartedAt.current,
      end: completedAt,
    })
    feedbackSubmitStartedAt.current = null
  }, [feedbackStatus])

  const markSupportStarted = () => {
    if (supportStarted.current) return
    supportStarted.current = true
    trackEvent('contact-form-started')
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (contactSubmitting.current) return
    const form = event.currentTarget
    const formData = new FormData(form)
    const values = Object.fromEntries(formData.entries()) as unknown as ContactFormValues
    const nextErrors = validateContact(values)
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) {
      trackEvent('contact-form-failure')
      return
    }
    contactSubmitting.current = true
    setStatus('loading')
    setErrorMessage('')
    trackEvent('contact-form-submitted')
    supportSubmitted.current = true
    const submittedAt = performance.now()
    contactSubmitStartedAt.current = submittedAt
    try {
      const requestDuration = await submitContact(values)
      const resetStartedAt = performance.now()
      form?.reset?.()
      performance.clearMeasures('nacosti-contact-form-reset')
      performance.measure('nacosti-contact-form-reset', { start: resetStartedAt, end: performance.now() })
      setStatus('success')
      trackMetadata('contact_formsubmit_duration_ms', String(Math.round(requestDuration)))
      trackEvent('contact-form-success')
    } catch (error) {
      contactSubmitting.current = false
      contactSubmitStartedAt.current = null
      setStatus('error')
      supportSubmitted.current = false
      trackEvent('contact-form-failure')
      setErrorMessage(error instanceof Error ? error.message : 'We could not send your message. Please try again.')
    }
  }

  const handleFeedbackSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (feedbackSubmitting.current) return
    const form = event.currentTarget
    const formData = new FormData(form)
    const values: FeedbackFormValues = {
      rating,
      category: String(formData.get('feedbackCategory') ?? ''),
      comment: String(formData.get('feedbackComment') ?? ''),
      website: String(formData.get('website') ?? ''),
    }
    const nextErrors = validateFeedback(values)
    setFeedbackErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    feedbackSubmitting.current = true
    setFeedbackStatus('loading')
    setFeedbackErrorMessage('')
    trackEvent('feedback_form_submit')
    const submittedAt = performance.now()
    feedbackSubmitStartedAt.current = submittedAt
    const slowRequestTimer = window.setTimeout(() => setFeedbackTakingLong(true), 5000)
    try {
      const requestDuration = await submitFeedback(values)
      const resetStartedAt = performance.now()
      form?.reset?.()
      performance.clearMeasures('nacosti-feedback-form-reset')
      performance.measure('nacosti-feedback-form-reset', { start: resetStartedAt, end: performance.now() })
      setRating(0)
      setFeedbackStatus('success')
      trackMetadata('feedback_formsubmit_duration_ms', String(Math.round(requestDuration)))
      try {
        localStorage.setItem('nacosti-feedback-preferences', JSON.stringify({
          suppressUntil: Date.now() + 90 * 24 * 60 * 60 * 1000,
        }))
      } catch {
        trackEvent('feedback-preferences-storage-failure')
      }
      trackEvent('feedback_prompt_submitted')
    } catch (error) {
      feedbackSubmitting.current = false
      trackMetadata('feedback_formsubmit_duration_ms', String(Math.round(performance.now() - submittedAt)))
      feedbackSubmitStartedAt.current = null
      setFeedbackStatus('error')
      setFeedbackErrorMessage(error instanceof Error ? error.message : 'We could not send your feedback. Please try again.')
    } finally {
      window.clearTimeout(slowRequestTimer)
      setFeedbackTakingLong(false)
    }
  }

  return (
    <>
      <SiteHeader />
      <main id="main" className="min-h-screen bg-secondary/40 px-6 py-14 md:py-20">
        <div className="mx-auto max-w-7xl">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">Contact NACOSTI</p>
            <h1 className="mt-4 text-4xl font-extrabold tracking-tight md:text-5xl">Get in touch with us</h1>
            <p className="mt-4 text-base leading-relaxed text-muted-foreground">
              Have a question or need assistance? Contact the National Commission for Science, Technology and Innovation.
            </p>
          </div>

          <div className="mt-10 grid gap-8 lg:grid-cols-[0.8fr_1.2fr]">
            <section className="rounded-3xl bg-deep p-8 text-deep-foreground md:p-10" aria-labelledby="contact-details-heading">
              <h2 id="contact-details-heading" className="text-2xl font-bold">Contact details</h2>
              <div className="mt-8 space-y-7 text-sm">
                <div className="flex items-start gap-4">
                  <MapPin className="mt-0.5 size-5 shrink-0 text-accent" aria-hidden="true" />
                  <div>
                    <h3 className="font-semibold">Physical and postal address</h3>
                    <p className="mt-1 leading-relaxed text-deep-foreground/75">
                      Off Waiyaki Way, Upper Kabete<br />
                      P. O. Box 30623, 00100 Nairobi, Kenya
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-4">
                  <Phone className="mt-0.5 size-5 shrink-0 text-accent" aria-hidden="true" />
                  <div>
                    <h3 className="font-semibold">Telephone</h3>
                    <div className="mt-1 flex flex-col gap-1 text-deep-foreground/75">
                      <a href="tel:+254713788787" className="hover:text-deep-foreground">0713 788 787</a>
                      <a href="tel:+254735404245" className="hover:text-deep-foreground">0735 404 245</a>
                      <a href="tel:+254208001077" className="hover:text-deep-foreground">020-8001077</a>
                      <a href="tel:+254204007000" className="hover:text-deep-foreground">0204007000</a>
                    </div>
                  </div>
                </div>
                <div className="flex items-start gap-4">
                  <Mail className="mt-0.5 size-5 shrink-0 text-accent" aria-hidden="true" />
                  <div>
                    <h3 className="font-semibold">Email</h3>
                    <div className="mt-1 flex flex-col gap-1 text-deep-foreground/75">
                      <a href="mailto:customercare@nacosti.go.ke" className="hover:text-deep-foreground">customercare@nacosti.go.ke</a>
                      <a href="mailto:info@nacosti.go.ke" className="hover:text-deep-foreground">info@nacosti.go.ke</a>
                      <a href="mailto:complaints@nacosti.go.ke" className="hover:text-deep-foreground">complaints@nacosti.go.ke</a>
                    </div>
                  </div>
                </div>
                <p className="border-t border-white/15 pt-5 text-sm leading-relaxed text-deep-foreground/75">
                  <strong className="text-deep-foreground">NOTE:</strong> If you have any complaints regarding our services, you may contact us through{' '}
                  <a href="mailto:complaints@nacosti.go.ke" className="font-semibold text-deep-foreground underline underline-offset-2">
                    complaints@nacosti.go.ke
                  </a>
                </p>
              </div>
            </section>

            <section className="rounded-3xl border bg-card p-8 shadow-sm md:p-10" aria-labelledby="contact-form-heading">
              <h2 id="contact-form-heading" className="text-2xl font-bold">Send us a message</h2>
              <p className="mt-2 text-sm text-muted-foreground">Complete the form below and our team will get back to you.</p>
              {status === 'success' ? (
                <div className="mt-8 rounded-2xl border border-primary/30 bg-secondary p-5 text-sm text-primary" role="status">
                  Thank you for contacting NACOSTI. Your message has been sent.
                </div>
              ) : (
                <form
                  ref={formRef}
                  className="mt-8 space-y-5"
                  onSubmit={handleSubmit}
                  onFocusCapture={markSupportStarted}
                  noValidate
                  aria-describedby="form-status"
                >
                  <div className="absolute -left-[10000px] h-px w-px overflow-hidden" aria-hidden="true">
                    <label>Leave this field empty<input name="website" tabIndex={-1} autoComplete="off" /></label>
                  </div>
                  <div id="form-status" role="alert" aria-live="polite">
                    {status === 'error' ? <p className="mb-4 rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">{errorMessage}</p> : null}
                  </div>
                  <div className="grid gap-5 sm:grid-cols-2">
                    <label className="text-sm font-semibold" htmlFor="contact-name">
                      Name
                      <input id="contact-name" name="name" autoComplete="name" required aria-invalid={Boolean(errors.name)} aria-describedby={errors.name ? 'name-error' : undefined} className="mt-2 w-full rounded-xl border bg-background px-4 py-3 font-normal outline-none transition-colors focus:border-primary" />
                      {errors.name ? <span id="name-error" className="mt-1 block text-xs text-destructive">{errors.name}</span> : null}
                    </label>
                    <label className="text-sm font-semibold" htmlFor="contact-email">
                      Email
                      <input id="contact-email" name="email" type="email" autoComplete="email" required aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? 'email-error' : undefined} className="mt-2 w-full rounded-xl border bg-background px-4 py-3 font-normal outline-none transition-colors focus:border-primary" />
                      {errors.email ? <span id="email-error" className="mt-1 block text-xs text-destructive">{errors.email}</span> : null}
                    </label>
                  </div>
                  <label className="block text-sm font-semibold" htmlFor="contact-category">
                    Support category
                    <select
                      id="contact-category"
                      name="supportCategory"
                      required
                      aria-invalid={Boolean(errors.supportCategory)}
                      aria-describedby={errors.supportCategory ? 'category-error' : undefined}
                      onChange={(event) => {
                        const category = event.target.value
                        if (!category) return
                        trackEvent('support-category-selected')
                        trackEvent(`support-category-frequency:${category}`)
                        trackMetadata('support_category', category)
                      }}
                      className="mt-2 w-full rounded-xl border bg-background px-4 py-3 font-normal outline-none transition-colors focus:border-primary"
                      defaultValue=""
                    >
                      <option value="" disabled>Select a category</option>
                      {supportCategories.map((category) => (
                        <option key={category} value={category}>{category}</option>
                      ))}
                    </select>
                    {errors.supportCategory ? <span id="category-error" className="mt-1 block text-xs text-destructive">{errors.supportCategory}</span> : null}
                  </label>
                  <label className="block text-sm font-semibold" htmlFor="contact-message">
                    Message
                    <textarea id="contact-message" name="message" required aria-invalid={Boolean(errors.message)} aria-describedby={errors.message ? 'message-error' : undefined} rows={6} className="mt-2 w-full resize-y rounded-xl border bg-background px-4 py-3 font-normal outline-none transition-colors focus:border-primary" />
                    {errors.message ? <span id="message-error" className="mt-1 block text-xs text-destructive">{errors.message}</span> : null}
                  </label>
                  <button type="submit" disabled={status === 'loading'} className="rounded-full bg-primary px-6 py-3 font-semibold text-primary-foreground hover:bg-deep disabled:cursor-wait disabled:opacity-60">
                    {status === 'loading' ? 'Sending…' : 'Submit'}
                  </button>
                </form>
              )}
            </section>
          </div>
          <section
            id="website-feedback"
            className="mt-10 rounded-3xl border bg-card p-8 shadow-sm md:p-10"
            aria-labelledby="website-feedback-heading"
          >
            <h2 id="website-feedback-heading" className="text-2xl font-bold">How was your experience using the NACOSTI website?</h2>
            {feedbackStatus === 'success' ? (
              <div className="mt-6 rounded-2xl border border-primary/30 bg-secondary p-5 text-sm text-primary" role="status">
                Thank you. Your feedback has been sent.
              </div>
            ) : (
              <form className="mt-6 space-y-6" onSubmit={handleFeedbackSubmit} noValidate>
                <div className="absolute -left-[10000px] h-px w-px overflow-hidden" aria-hidden="true">
                  <label>Leave this field empty<input name="website" tabIndex={-1} autoComplete="off" /></label>
                </div>
                {feedbackStatus === 'error' ? (
                  <p role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
                    {feedbackErrorMessage}
                  </p>
                ) : null}
                {feedbackTakingLong ? (
                  <p role="status" className="rounded-xl border bg-secondary p-3 text-sm text-muted-foreground">
                    Your feedback is still being sent. Please wait for confirmation and do not submit it again.
                  </p>
                ) : null}
                <fieldset>
                  <legend className="text-sm font-semibold">Overall rating <span aria-hidden="true">*</span></legend>
                  <div className="mt-3 flex flex-wrap gap-2" role="radiogroup" aria-label="Overall rating">
                    {[1, 2, 3, 4, 5].map((value) => (
                      <button
                        key={value}
                        type="button"
                        role="radio"
                        aria-checked={rating === value}
                        aria-label={`${value} star${value === 1 ? '' : 's'}`}
                        tabIndex={rating === 0 ? (value === 1 ? 0 : -1) : (rating === value ? 0 : -1)}
                        onClick={() => {
                          setRating(value)
                          trackEvent('feedback_rating_selected')
                          trackMetadata('feedback_rating', String(value))
                        }}
                        onKeyDown={(event) => {
                          if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
                          event.preventDefault()
                          const next = event.key === 'ArrowRight'
                            ? Math.min(5, (rating || 1) + 1)
                            : Math.max(1, (rating || 1) - 1)
                          setRating(next)
                          trackEvent('feedback_rating_selected')
                          trackMetadata('feedback_rating', String(next))
                          event.currentTarget.parentElement?.querySelector<HTMLButtonElement>(`button[aria-label="${next} star${next === 1 ? '' : 's'}"]`)?.focus()
                        }}
                        className={`rounded-xl border p-3 transition-colors ${rating >= value ? 'border-accent bg-accent/20 text-primary' : 'hover:border-primary'}`}
                      >
                        <Star className="size-5" fill={rating >= value ? 'currentColor' : 'none'} aria-hidden="true" />
                      </button>
                    ))}
                  </div>
                  {feedbackErrors.rating ? <p className="mt-2 text-xs text-destructive">{feedbackErrors.rating}</p> : null}
                </fieldset>
                <label className="block text-sm font-semibold" htmlFor="feedback-category">
                  Feedback category <span aria-hidden="true">*</span>
                  <select
                    id="feedback-category"
                    name="feedbackCategory"
                    required
                    onChange={(event) => {
                      if (event.target.value) {
                        trackEvent('feedback_category_selected')
                        trackMetadata('feedback_category', event.target.value)
                      }
                    }}
                    className="mt-2 w-full rounded-xl border bg-background px-4 py-3 font-normal outline-none transition-colors focus:border-primary"
                    defaultValue=""
                  >
                    <option value="" disabled>Select a category</option>
                    {feedbackCategories.map((category) => (
                      <option key={category} value={category}>{category}</option>
                    ))}
                  </select>
                  {feedbackErrors.category ? <p className="mt-1 text-xs text-destructive">{feedbackErrors.category}</p> : null}
                </label>
                <label className="block text-sm font-semibold" htmlFor="feedback-comment">
                  Written feedback <span className="font-normal text-muted-foreground">(optional)</span>
                  <textarea
                    id="feedback-comment"
                    name="feedbackComment"
                    rows={5}
                    maxLength={2000}
                    className="mt-2 w-full resize-y rounded-xl border bg-background px-4 py-3 font-normal outline-none transition-colors focus:border-primary"
                    placeholder="Tell us how we can improve..."
                  />
                  {feedbackErrors.comment ? <p className="mt-1 text-xs text-destructive">{feedbackErrors.comment}</p> : null}
                </label>
                <button
                  type="submit"
                  disabled={feedbackStatus === 'loading'}
                  className="rounded-full bg-primary px-6 py-3 font-semibold text-primary-foreground hover:bg-deep disabled:cursor-wait disabled:opacity-60"
                >
                  {feedbackStatus === 'loading' ? 'Sending…' : 'Leave Feedback'}
                </button>
              </form>
            )}
          </section>
        </div>
      </main>
      <SiteFooter hideContactDetails />
    </>
  )
}
