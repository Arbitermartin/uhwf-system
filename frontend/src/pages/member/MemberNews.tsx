import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { FaArrowLeft, FaNewspaper } from 'react-icons/fa'
import { getErrorMessage } from '../../services/api'
import { getPublicNews, listPublicNews, longDate } from '../../services/content'
import type { PublicNews, PublicNewsFull } from '../../services/content'

// The news list, inside the dashboard. Articles open inside the dashboard too (/member/news/12).
export const MemberNews = () => {
    const [page, setPage] = useState(1)
    const [data, setData] = useState<{ news: PublicNews[]; total: number; pageSize: number } | null>(null)
    const [error, setError] = useState('')

    useEffect(() => {
        let cancelled = false
        listPublicNews(page)
            .then((res) => {
                if (!cancelled) {
                    setData(res)
                    setError('')
                }
            })
            .catch((err) => {
                if (!cancelled) setError(getErrorMessage(err, 'The news could not be loaded.'))
            })
        return () => {
            cancelled = true
        }
    }, [page])

    const totalPages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1

    return (
        <div className="mx-auto max-w-4xl space-y-4">
            <div>
                <h1 className="text-2xl font-bold text-green-950">News</h1>
                <p className="text-sm text-gray-500">Updates from the Universal Human-Wildlife Foundation.</p>
            </div>

            {error && (
                <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
                    {error}
                </p>
            )}
            {!data && !error && <p className="py-10 text-center text-sm text-gray-500">Loading...</p>}
            {data && data.news.length === 0 && <p className="rounded-xl border border-dashed border-green-200 bg-green-50 p-10 text-center text-gray-600">No news has been published yet.</p>}

            <div className="grid gap-4 sm:grid-cols-2">
                {data?.news.map((n) => (
                    <article key={n.id} className="flex flex-col overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
                        {n.image ? (
                            <img src={n.image} alt="" loading="lazy" className="h-40 w-full object-cover" />
                        ) : (
                            <span className="flex h-40 w-full items-center justify-center bg-green-50 text-green-200">
                                <FaNewspaper className="h-9 w-9" />
                            </span>
                        )}
                        <div className="flex flex-1 flex-col p-4">
                            {n.publishedAt && <p className="text-xs text-gray-400">{longDate(n.publishedAt)}</p>}
                            <h2 className="mt-1 font-semibold text-green-950">{n.title}</h2>
                            <p className="mt-1 flex-1 text-sm text-gray-600">{n.excerpt}</p>
                            <Link to={`/member/news/${n.id}`} className="mt-3 inline-block text-sm font-medium text-green-700 hover:text-green-900">
                                Read more →
                            </Link>
                        </div>
                    </article>
                ))}
            </div>

            {data && data.total > data.pageSize && (
                <div className="flex items-center justify-between text-sm text-gray-600">
                    <span>
                        Page {page} of {totalPages}
                    </span>
                    <div className="flex gap-2">
                        <button type="button" onClick={() => setPage(page - 1)} disabled={page <= 1} className="rounded-md border border-green-200 px-4 py-1.5 text-green-900 hover:bg-green-50 disabled:opacity-40">
                            Previous
                        </button>
                        <button type="button" onClick={() => setPage(page + 1)} disabled={page >= totalPages} className="rounded-md border border-green-200 px-4 py-1.5 text-green-900 hover:bg-green-50 disabled:opacity-40">
                            Next
                        </button>
                    </div>
                </div>
            )}
        </div>
    )
}

export const MemberNewsArticle = () => {
    const { id } = useParams()
    const [post, setPost] = useState<PublicNewsFull | null>(null)
    const [status, setStatus] = useState<'loading' | 'ready' | 'missing'>('loading')

    useEffect(() => {
        const numeric = Number(id)
        if (!Number.isInteger(numeric) || numeric <= 0) {
            setStatus('missing')
            return
        }
        let cancelled = false
        setStatus('loading')
        getPublicNews(numeric)
            .then((p) => {
                if (cancelled) return
                setPost(p)
                setStatus('ready')
            })
            .catch(() => {
                if (!cancelled) setStatus('missing')
            })
        return () => {
            cancelled = true
        }
    }, [id])

    return (
        <div className="mx-auto max-w-3xl space-y-4">
            <Link to="/member/news" className="inline-flex items-center gap-2 text-sm text-gray-500 hover:text-green-700">
                <FaArrowLeft className="h-3 w-3" /> All news
            </Link>

            {status === 'loading' && <p className="py-12 text-center text-sm text-gray-500">Loading...</p>}
            {status === 'missing' && (
                <div className="py-12 text-center">
                    <h1 className="text-xl font-bold text-green-950">Article not found</h1>
                    <p className="mt-2 text-gray-600">It may have been removed, or the address is wrong.</p>
                </div>
            )}

            {status === 'ready' && post && (
                <article className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
                    {post.publishedAt && <p className="text-sm text-gray-400">{longDate(post.publishedAt)}</p>}
                    <h1 className="mt-1 text-2xl font-bold leading-tight text-green-950">{post.title}</h1>
                    {post.image && <img src={post.image} alt="" className="mt-5 max-h-96 w-full rounded-xl object-cover" />}
                    {/* The text is shown as plain text, so nothing an author types can run as code */}
                    <div className="mt-5 space-y-4 text-base leading-relaxed text-gray-700">
                        {post.content.split(/\n{2,}/).map((paragraph, i) => (
                            <p key={i} className="whitespace-pre-line">
                                {paragraph}
                            </p>
                        ))}
                    </div>
                </article>
            )}
        </div>
    )
}

export default MemberNews
