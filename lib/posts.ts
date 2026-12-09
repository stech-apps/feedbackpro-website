import fs from 'fs'
import path from 'path'
import matter from 'gray-matter'

/**
 * Blog posts live in content/blog/*.mdx. A post is visible on the site when:
 *   - `draft` is not true, and
 *   - its `date` has arrived.
 *
 * `date` can be a day ("2026-12-15"), which publishes at midnight Pakistan time
 * (PUBLISH_UTC_OFFSET), or a date and time ("2026-12-15T09:00"), also read as
 * Pakistan time unless it carries its own offset ("2026-12-15T09:00:00Z").
 *
 * Pages that list or show posts are regenerated at most once an hour
 * (`export const revalidate = 3600` in app/page.tsx, app/blog/page.tsx and
 * app/blog/[slug]/page.tsx), so a scheduled post goes live within about an
 * hour of its date, with no redeploy.
 *
 * In `next dev`, scheduled posts are shown with a "Scheduled" label so they can
 * be reviewed locally. Drafts are never shown.
 */

export const PUBLISH_UTC_OFFSET = '+05:00'

const POSTS_DIR = path.join(process.cwd(), 'content', 'blog')

export interface PostMeta {
  slug: string
  title: string
  date: string
  excerpt: string
  featuredImage: string
  category: string
  draft: boolean
  /** True when the post's date is still in the future. */
  scheduled: boolean
}

const showScheduled = process.env.NODE_ENV === 'development'

/** When a post with this `date` goes live. NaN if the date can't be read. */
export function publishTime(date: string): number {
  const value = date.trim()
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return Date.parse(`${value}T00:00:00${PUBLISH_UTC_OFFSET}`)
  }
  const hasZone = /(Z|[+-]\d{2}:?\d{2})$/i.test(value)
  return Date.parse(hasZone ? value : `${value}${PUBLISH_UTC_OFFSET}`)
}

function readPost(slug: string): PostMeta | null {
  const file = path.join(POSTS_DIR, `${slug}.mdx`)
  if (!fs.existsSync(file)) return null
  const { data } = matter(fs.readFileSync(file, 'utf-8'))
  // An unquoted YAML date (date: 2026-12-15) arrives as a Date; keep just the day.
  const date = data.date instanceof Date ? data.date.toISOString().slice(0, 10) : String(data.date ?? '')
  const time = publishTime(date)
  return {
    slug,
    title: data.title ?? '',
    date,
    excerpt: data.excerpt ?? '',
    featuredImage: data.featuredImage ?? '',
    category: data.category ?? '',
    draft: data.draft === true,
    // A post with an unreadable date is held back rather than published by accident.
    scheduled: Number.isNaN(time) || time > Date.now(),
  }
}

function isVisible(post: PostMeta): boolean {
  if (post.draft) return false
  return !post.scheduled || showScheduled
}

function allSlugs(): string[] {
  if (!fs.existsSync(POSTS_DIR)) return []
  return fs
    .readdirSync(POSTS_DIR)
    .filter((f) => f.endsWith('.mdx'))
    .map((f) => f.replace(/\.mdx$/, ''))
}

/** Posts visible right now, newest first. */
export function getVisiblePosts(): PostMeta[] {
  return allSlugs()
    .map(readPost)
    .filter((p): p is PostMeta => p !== null && isVisible(p))
    .sort((a, b) => publishTime(b.date) - publishTime(a.date))
}

/** One post if it is visible right now, otherwise null. */
export function getVisiblePost(slug: string): PostMeta | null {
  if (!allSlugs().includes(slug)) return null
  const post = readPost(slug)
  return post && isVisible(post) ? post : null
}

export function formatPostDate(date: string, month: 'long' | 'short' = 'long'): string {
  return new Date(publishTime(date)).toLocaleDateString('en-US', {
    year: 'numeric',
    month,
    day: 'numeric',
    timeZone: 'Asia/Karachi',
  })
}
