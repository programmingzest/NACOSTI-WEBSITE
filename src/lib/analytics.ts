type Clarity = ((command: string, ...args: string[]) => void) & { q?: unknown[][] }

let initialized = false

function clarityClient() {
  return (window as Window & { clarity?: Clarity }).clarity
}

function dispatchAnalytics(action: () => void) {
  queueMicrotask(() => {
    const startedAt = performance.now()
    action()
    const endedAt = performance.now()
    performance.clearMeasures('nacosti-analytics-execution')
    performance.measure('nacosti-analytics-execution', { start: startedAt, end: endedAt })
  })
}

export function initializeAnalytics() {
  const projectId = import.meta.env.VITE_CLARITY_PROJECT_ID?.trim()
  if (!projectId || !/^[A-Za-z0-9_-]+$/.test(projectId) || initialized || typeof document === 'undefined') return

  const win = window as Window & { clarity?: Clarity }
  const clarity = ((...args: string[]) => {
    clarity.q = clarity.q ?? []
    clarity.q.push(args)
  }) as Clarity
  win.clarity = clarity
  initialized = true

  const script = document.createElement('script')
  script.async = true
  script.src = `https://www.clarity.ms/tag/${encodeURIComponent(projectId)}`
  script.dataset.clarityProjectId = projectId
  document.head.appendChild(script)
}

export function trackEvent(event: string, path?: string) {
  const clarity = clarityClient()
  if (!clarity) return
  dispatchAnalytics(() => {
    clarity('event', event)
    if (path) clarity('set', 'page_path', path)
  })
}

export function trackMetadata(name: string, value: string) {
  const clarity = clarityClient()
  if (!clarity) return
  dispatchAnalytics(() => clarity('set', name, value))
}

export function trackDocumentView(filename: string) {
  trackEvent('document-view')
  trackMetadata('document_name', filename)
  trackMetadata('document_usage', 'view')
}

export function trackDocumentDownload(filename: string) {
  trackEvent('document-download')
  trackMetadata('document_name', filename)
  trackMetadata('document_usage', 'download')
}

export function trackSearch(query: string, resultCount: number) {
  if (!query.trim()) return
  trackEvent('search-used')
  trackMetadata('search_term', query.trim())
  trackMetadata('search_result_count', String(resultCount))
}
