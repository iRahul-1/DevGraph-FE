import { Badge } from './ui.jsx'

/**
 * resource.type is one of DOCUMENTATION | GUIDE | TUTORIAL | ARTICLE | BOOK.
 * The icon is picked from it; an unknown type falls back to the generic link icon rather
 * than rendering nothing.
 */
const RESOURCE_ICONS = {
  DOCUMENTATION: 'M4 3h9l4 4v14H4V3zm9 1.5V8h3.5',
  GUIDE: 'M4 4h7a2 2 0 012 2v14a2 2 0 00-2-2H4V4zm16 0h-7a2 2 0 00-2 2v14a2 2 0 012-2h7V4z',
  TUTORIAL: 'M4 5h16v11H4V5zm5 3l6 2.5L9 13V8zM8 19h8',
  ARTICLE: 'M5 4h14v16H5V4zm3 4h8M8 12h8M8 16h5',
  BOOK: 'M5 4h11a3 3 0 013 3v13H8a3 3 0 01-3-3V4zm3 3h8M8 11h8',
}

const FALLBACK_ICON =
  'M10 13a5 5 0 007 0l3-3a5 5 0 00-7-7l-1 1M14 11a5 5 0 00-7 0l-3 3a5 5 0 007 7l1-1'

const LABELS = {
  DOCUMENTATION: 'Docs',
  GUIDE: 'Guide',
  TUTORIAL: 'Tutorial',
  ARTICLE: 'Article',
  BOOK: 'Book',
}

/** @param {{ resource: import('../api/shapes.js').LearningResource }} props */
export function ResourceLink({ resource }) {
  const path = RESOURCE_ICONS[resource.type] || FALLBACK_ICON
  return (
    <a
      href={resource.url}
      target="_blank"
      rel="noopener noreferrer"
      className="group flex items-start gap-3 rounded-lg border border-ink-800 bg-ink-900/50 p-3 transition-colors hover:border-brand-600 hover:bg-ink-800/60"
    >
      <svg
        viewBox="0 0 24 24"
        className="mt-0.5 h-5 w-5 shrink-0 text-brand-300"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d={path} />
      </svg>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium text-ink-100 group-hover:text-brand-200">
          {resource.title}
        </span>
        <span className="mt-1 flex items-center gap-2">
          <Badge tone="brand">{LABELS[resource.type] || resource.type}</Badge>
          <span className="truncate text-xs text-ink-500">{resource.url}</span>
        </span>
      </span>
      <svg
        viewBox="0 0 24 24"
        className="mt-0.5 h-4 w-4 shrink-0 text-ink-500 group-hover:text-brand-300"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        aria-hidden="true"
      >
        <path d="M7 17 17 7M9 7h8v8" />
      </svg>
    </a>
  )
}
