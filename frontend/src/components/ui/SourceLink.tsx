import { ExternalLink } from 'lucide-react'
import { safeExternalUrl } from '../../lib/format'

export function SourceLink({
  url,
  children = 'Source',
}: {
  url: string | null | undefined
  children?: React.ReactNode
}) {
  const safe = safeExternalUrl(url)
  if (!safe) return <span className="unavailable">Source unavailable</span>
  return (
    <a className="source-link" href={safe} target="_blank" rel="noopener noreferrer">
      {children}
      <ExternalLink size={12} aria-hidden="true" />
    </a>
  )
}
