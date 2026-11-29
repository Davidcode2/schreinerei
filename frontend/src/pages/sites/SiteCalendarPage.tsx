import { useParams } from "react-router-dom"
import { LoadingSpinner, PageHeader } from "@/components/shared"
import { useSite } from "@/lib/api/hooks/useSites"
import CalendarView from "@/pages/fleet/CalendarView"
import { buildSiteDetailPath } from "./mediaViewerRoute"

export function SiteCalendarPage() {
  const { id = "" } = useParams()
  const { data: site, isLoading } = useSite(id)

  if (isLoading) return <LoadingSpinner />
  if (!site) return <PageHeader title="Projekt konnte nicht geladen werden" description="Ressourcenkalender" backTo="/sites" />

  return (
    <div className="space-y-6">
      <PageHeader title="Ressourcenkalender" description={`Buchungen für ${site.name}`} backTo={buildSiteDetailPath(site.id)} />
      <CalendarView embedded bookingSite={site} />
    </div>
  )
}
