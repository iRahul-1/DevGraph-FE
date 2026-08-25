import { Link } from 'react-router-dom'
import { EmptyState } from '../components/ui.jsx'

export function NotFoundPage() {
  return (
    <div className="flex min-h-full items-center justify-center px-4 py-16">
      <EmptyState
        icon="404"
        title="That page does not exist"
        description="The link may be out of date, or the id in the URL may have been removed."
        action={
          <Link className="link" to="/dashboard">
            Back to the dashboard
          </Link>
        }
      />
    </div>
  )
}
