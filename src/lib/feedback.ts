export type FeedbackFormValues = {
  rating: number
  category: string
  comment?: string
  website?: string
}

export type FeedbackFieldErrors = Partial<Record<'rating' | 'category' | 'comment', string>>

export const feedbackCategories = [
  'Ease of Use',
  'Content Quality',
  'Accessibility',
  'Information Availability',
  'Website Performance',
  'Navigation',
  'Download Resources',
  'Contact Support',
  'General Feedback',
] as const

const lastSubmissionKey = 'nacosti-feedback-last-submission'
const submissionInterval = 60_000

export function validateFeedback(values: FeedbackFormValues): FeedbackFieldErrors {
  const errors: FeedbackFieldErrors = {}
  if (!Number.isInteger(values.rating) || values.rating < 1 || values.rating > 5) {
    errors.rating = 'Select an overall rating from 1 to 5.'
  }
  if (!feedbackCategories.includes(values.category as (typeof feedbackCategories)[number])) {
    errors.category = 'Select a feedback category.'
  }
  if ((values.comment?.trim().length ?? 0) > 2000) {
    errors.comment = 'Keep your feedback to 2,000 characters or fewer.'
  }
  return errors
}

export async function submitFeedback(values: FeedbackFormValues) {
  if (values.website?.trim()) throw new Error('Spam validation failed.')
  const last = Number(localStorage.getItem(lastSubmissionKey) ?? 0)
  if (Number.isFinite(last) && Date.now() - last < submissionInterval) {
    throw new Error('Please wait a minute before sending another feedback submission.')
  }
  const recipient = import.meta.env.VITE_CONTACT_EMAIL || 'customercare@nacosti.go.ke'
  const requestStartedAt = performance.now()
  const body = new URLSearchParams({
    subject: 'NACOSTI Website Feedback',
    rating: String(values.rating),
    feedback_category: values.category,
    comment: values.comment?.trim() || 'No written feedback provided.',
    submission_timestamp: new Date().toISOString(),
    _captcha: 'true',
    _template: 'table',
  })
  const response = await fetch(`https://formsubmit.co/ajax/${encodeURIComponent(recipient)}`, {
    method: 'POST',
    headers: { Accept: 'application/json' },
    body,
  })
  if (!response.ok) throw new Error('The feedback service could not accept this request.')
  const requestDuration = performance.now() - requestStartedAt
  try {
    localStorage.setItem(lastSubmissionKey, String(Date.now()))
  } catch {
    // Email submission must not be reported as failed when optional throttling storage is unavailable.
  }
  return requestDuration
}
