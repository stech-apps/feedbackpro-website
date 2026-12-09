import Image from 'next/image'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { formatPostDate, getVisiblePost, getVisiblePosts } from '@/lib/posts'

// Pages for posts that aren't live yet aren't built. Once a post's date arrives
// its page is generated on its first visit; until then the route returns 404.
export const dynamicParams = true
// Rebuild at most once an hour so a scheduled post's 404 turns into the post.
export const revalidate = 3600

export function generateStaticParams() {
  return getVisiblePosts().map((p) => ({ slug: p.slug }))
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  const post = getVisiblePost(slug)
  if (!post) return {}
  return {
    title: `${post.title} | FeedbackPro Blog`,
    description: post.excerpt,
    openGraph: {
      title: post.title,
      description: post.excerpt,
      images: post.featuredImage ? [{ url: post.featuredImage }] : [],
    },
  }
}

export default async function BlogPost({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const data = getVisiblePost(slug)
  if (!data) notFound()
  const { default: Post } = await import(`@/content/blog/${slug}.mdx`)

  return (
    <>
      {/* Back link */}
      <Link
        href="/blog"
        className="inline-flex items-center gap-2 text-sm font-medium mb-10 hover:opacity-70 transition-opacity"
        style={{ color: 'var(--color-fp-blue)' }}
      >
        ← Back to blog
      </Link>

      {/* Post header */}
      <header className="mb-10">
        {data.category && (
          <span
            className="inline-block text-xs font-semibold uppercase tracking-wider px-3 py-1 rounded-full mb-4"
            style={{
              background: 'var(--color-fp-blue-light)',
              color: 'var(--color-fp-blue)',
            }}
          >
            {data.category}
          </span>
        )}

        <h1
          className="text-3xl md:text-4xl font-extrabold leading-tight mb-4"
          style={{ fontFamily: 'var(--font-manrope)', color: 'var(--color-fp-navy)' }}
        >
          {data.title}
        </h1>

        <p className="text-sm" style={{ color: 'var(--color-fp-muted-2)' }}>
          {data.scheduled ? `Scheduled · ${formatPostDate(data.date)}` : formatPostDate(data.date)}
        </p>

        {data.featuredImage && (
          <div className="relative mt-8 h-72 md:h-96 rounded-2xl overflow-hidden">
            <Image
              src={data.featuredImage}
              alt={data.title}
              fill
              className="object-cover"
              sizes="(max-width: 768px) 100vw, 768px"
              priority
            />
          </div>
        )}
      </header>

      {/* MDX content */}
      <Post />
    </>
  )
}
