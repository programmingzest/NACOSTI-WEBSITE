import { ArrowLeft, CalendarDays } from 'lucide-react'
import { Link, useParams } from 'react-router'
import newsStories from '@/content/news.json'
import { SiteFooter } from '@/components/SiteFooter'
import { SiteHeader } from '@/components/SiteHeader'

export default function NewsStoryPage() {
  const { slug } = useParams()
  const story = newsStories.find((item) => item.slug === slug)

  return (
    <div className="app-page">
      <SiteHeader />
      <main id="main" className="min-h-screen bg-secondary/40 px-6 py-14 md:py-20">
        <article className="mx-auto max-w-4xl">
          <Link
            to="/app/news"
            className="inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Back to all news
          </Link>

          {story ? (
            <div className="mt-8 overflow-hidden rounded-3xl border bg-card shadow-xl">
              <img src={story.image} alt="" className="aspect-[16/8] w-full object-cover" />
              <div className="p-7 md:p-12">
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  <span className="text-primary">{story.tag}</span>
                  <span className="inline-flex items-center gap-2 normal-case tracking-normal">
                    <CalendarDays className="size-4 text-primary" aria-hidden="true" />
                    {story.date}
                  </span>
                </div>
                <h1 className="mt-5 text-3xl font-extrabold leading-tight tracking-tight md:text-5xl">
                  {story.title}
                </h1>
                <p className="mt-5 text-lg leading-8 text-muted-foreground">{story.excerpt}</p>

                <div className="mt-8 border-t pt-8">
                  <p className="text-base leading-7 text-foreground/80">{story.details}</p>
                  <div className="mt-8 space-y-8">
                    {story.sections.map((section) => (
                      <section key={section.title} aria-labelledby={`section-${section.title}`}>
                        <h2
                          id={`section-${section.title}`}
                          className="text-xl font-bold tracking-tight md:text-2xl"
                        >
                          {section.title}
                        </h2>
                        <p className="mt-3 text-base leading-8 text-muted-foreground">{section.body}</p>
                      </section>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="mt-8 rounded-3xl border bg-card p-8 shadow-sm md:p-12">
              <p className="text-sm font-semibold uppercase tracking-wider text-primary">Story not found</p>
              <h1 className="mt-3 text-3xl font-extrabold tracking-tight">This news story is unavailable</h1>
              <p className="mt-4 leading-relaxed text-muted-foreground">
                The requested story could not be found. Browse the newsroom for the latest NACOSTI updates.
              </p>
              <Link
                to="/app/news"
                className="mt-6 inline-flex items-center gap-2 font-semibold text-primary hover:underline"
              >
                <ArrowLeft className="size-4" aria-hidden="true" />
                Browse all news
              </Link>
            </div>
          )}
        </article>
      </main>
      <SiteFooter hideContactDetails />
    </div>
  )
}
