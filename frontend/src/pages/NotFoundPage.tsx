import { ArrowLeft } from 'lucide-react'
import { Link } from 'react-router-dom'
import { PageHeader, Panel } from '../components/ui/Panel'

export default function NotFoundPage() {
  return (
    <>
      <PageHeader
        eyebrow="404"
        title="Research view not found"
        description="The requested route is not part of the DRPI analytical workspace."
      />
      <Panel>
        <div className="empty-state">
          <h3>Return to the decision dashboard</h3>
          <p>The current URL may be outdated or mistyped.</p>
          <Link className="button button--primary" to="/overview">
            <ArrowLeft size={15} />
            Executive Overview
          </Link>
        </div>
      </Panel>
    </>
  )
}
