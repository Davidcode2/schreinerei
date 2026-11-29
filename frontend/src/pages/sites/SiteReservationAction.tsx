import { useRef, useState } from "react"
import { CalendarPlus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { ReservationDialog } from "@/pages/fleet/ReservationDialog"
import type { Site } from "@/types/sites"
import { buildSiteDetailPath } from "./mediaViewerRoute"

export function SiteReservationAction({ site }: { site: Pick<Site, "id" | "name"> }) {
  const [open, setOpen] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)

  return (
    <>
      <Button ref={trigger} variant="outline" className="h-10 gap-2" onClick={() => setOpen(true)}>
        <CalendarPlus className="h-4 w-4" />
        Ressource reservieren
      </Button>
      {open && (
        <ReservationDialog
          open
          bookingSite={site}
          calendarPath={`${buildSiteDetailPath(site.id)}/calendar`}
          onOpenChange={(nextOpen) => {
            if (nextOpen) return
            setOpen(false)
            requestAnimationFrame(() => trigger.current?.focus())
          }}
        />
      )}
    </>
  )
}
