import { useRef, useState, type FormEvent } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useMaterials, useWithdrawMaterial } from "@/lib/api/hooks/useInventory"
import type { Site } from "@/types/sites"

interface SiteMaterialBookingDialogProps {
  site: Pick<Site, "id" | "name">
  initialMaterialId?: string
  onClose: () => void
}

export function SiteMaterialBookingDialog({ site, initialMaterialId, onClose }: SiteMaterialBookingDialogProps) {
  const materials = useMaterials()
  const withdrawal = useWithdrawMaterial()
  const [materialId, setMaterialId] = useState(initialMaterialId ?? "")
  const [search, setSearch] = useState("")
  const [quantity, setQuantity] = useState("1")
  const [notes, setNotes] = useState("")
  const [lastPackage, setLastPackage] = useState(false)
  const [error, setError] = useState("")
  const searchInput = useRef<HTMLInputElement>(null)
  const quantityInput = useRef<HTMLInputElement>(null)
  const material = materials.data?.find((item) => item.id === materialId)
  const matches = materials.data?.filter((item) =>
    item.name.toLocaleLowerCase("de").includes(search.trim().toLocaleLowerCase("de"))
  )
  const amount = Number(quantity)
  const canBook = material && Number.isInteger(amount) && amount > 0 && amount <= material.quantity
  const pending = withdrawal.isPending

  function selectMaterial(id: string) {
    setMaterialId(id)
    setQuantity("1")
    setNotes("")
    setLastPackage(false)
    setError("")
  }

  function returnToSearch() {
    selectMaterial("")
    setSearch("")
    requestAnimationFrame(() => searchInput.current?.focus())
  }

  async function book(continueBooking: boolean) {
    if (!material || !canBook || pending) return
    setError("")
    try {
      await withdrawal.mutateAsync({
        id: material.id,
        quantity: amount,
        notes: notes.trim() || null,
        site_id: site.id,
        disposal: false,
        last_package_taken: lastPackage,
      })
      toast.success(`${amount} ${material.unit} · ${material.name} gebucht`)
      if (continueBooking) returnToSearch()
      else onClose()
    } catch {
      setError("Material konnte nicht gebucht werden. Prüfen Sie den verfügbaren Bestand und versuchen Sie es erneut.")
      void materials.refetch()
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void book(false)
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !pending) onClose() }}>
      <DialogContent className="flex max-h-[calc(100dvh-1rem)] w-[calc(100%_-_1rem)] flex-col overflow-hidden rounded-xl sm:max-h-[90vh]"
        showCloseButton={!pending}
        onOpenAutoFocus={(event) => {
          event.preventDefault()
          const field = searchInput.current ?? quantityInput.current
          field?.focus()
        }}
      >
        <DialogHeader>
          <DialogTitle>Material buchen</DialogTitle>
          <DialogDescription>Projekt: {site.name}</DialogDescription>
        </DialogHeader>
        <form noValidate onSubmit={handleSubmit} className="flex min-h-0 flex-col gap-4">
          <div className="min-h-0 space-y-4 overflow-y-auto px-1 py-1">
            {material ? (
              <>
                <div className="flex items-center justify-between gap-3 rounded-lg border bg-muted/40 p-3">
                  <div>
                    <p className="font-medium">{material.name}</p>
                    <p className="text-sm text-muted-foreground">Verfügbar: {material.quantity} {material.unit}</p>
                  </div>
                  <Button type="button" variant="ghost" disabled={pending} onClick={returnToSearch}>Ändern</Button>
                </div>
                {material.expired_quantity > 0 && (
                  <p className="text-sm text-muted-foreground">Davon abgelaufen: {material.expired_quantity} {material.unit}</p>
                )}
                <div className="space-y-2">
                  <Label htmlFor="site-booking-quantity">Menge ({material.unit})</Label>
                  <Input ref={quantityInput} id="site-booking-quantity" type="number" min={1}
                    max={material.quantity} required disabled={pending} value={quantity}
                    onChange={(event) => setQuantity(event.target.value)} />
                </div>
                {material.quantity <= 0 && <p role="status" className="text-sm">Kein Bestand verfügbar.</p>}
                <details className="rounded-lg border p-3 text-sm">
                  <summary className="cursor-pointer font-medium">Optionale Angaben</summary>
                  <div className="mt-3 space-y-3">
                    <div className="space-y-2">
                      <Label htmlFor="site-booking-notes">Notiz</Label>
                      <Input id="site-booking-notes" disabled={pending} value={notes} onChange={(event) => setNotes(event.target.value)} />
                    </div>
                    <label className="flex items-center gap-2">
                      <input type="checkbox" checked={lastPackage} disabled={pending}
                        onChange={(event) => setLastPackage(event.target.checked)} />
                      Letzte Packung entnommen
                    </label>
                  </div>
                </details>
              </>
            ) : (
              <div className="space-y-2">
                <Label htmlFor="site-booking-search">Material suchen</Label>
                <Input ref={searchInput} id="site-booking-search" type="search" value={search}
                  onChange={(event) => setSearch(event.target.value)} />
                {materials.isLoading ? <p role="status" className="text-sm">Materialien werden geladen …</p>
                  : materials.isError && !materials.data ? (
                    <div role="alert" className="space-y-2 text-sm">
                      <p>Materialien konnten nicht geladen werden.</p>
                      <Button type="button" variant="outline" onClick={() => void materials.refetch()}>Erneut versuchen</Button>
                    </div>
                  ) : (
                    <>
                      {materialId && <p role="status" className="text-sm">Dieses Material ist nicht mehr im Lager gelistet.</p>}
                      {!matches?.length ? <p role="status" className="text-sm">Keine Materialien gefunden.</p> : (
                        <ul className="max-h-64 divide-y overflow-y-auto rounded-lg border">
                          {matches.map((item) => (
                            <li key={item.id}>
                              <Button type="button" variant="ghost" disabled={item.quantity <= 0}
                                aria-label={`${item.name}, ${item.quantity} ${item.unit}`}
                                className="h-auto min-h-10 w-full justify-between gap-3 rounded-none px-3 py-2 text-left whitespace-normal"
                                onClick={() => {
                                  selectMaterial(item.id)
                                  requestAnimationFrame(() => quantityInput.current?.focus())
                                }}>
                                <span>{item.name}</span>
                                <span className="shrink-0 text-xs text-muted-foreground">{item.quantity} {item.unit}</span>
                              </Button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </>
                  )}
              </div>
            )}
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          </div>
          <DialogFooter className="flex-wrap gap-2 border-t pt-3 sm:space-x-0">
            <Button type="button" variant="ghost" disabled={pending} onClick={onClose}>Abbrechen</Button>
            {material && (
              <>
                <Button type="submit" disabled={!canBook || pending} onClick={(event) => {
                  event.preventDefault()
                  void book(false)
                }}>{pending ? "Wird gebucht …" : "Buchen"}</Button>
                <Button type="button" variant="outline" disabled={!canBook || pending} onClick={() => void book(true)}>
                  Buchen und weiteres Material wählen
                </Button>
              </>
            )}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
