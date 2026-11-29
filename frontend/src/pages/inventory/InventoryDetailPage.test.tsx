import { beforeEach, describe, expect, it, vi } from "vitest"
import { waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { http, HttpResponse } from "msw"
import { render, screen } from "@/test/utils"
import { server } from "@/test/mocks/server"
import { useAuthStore } from "@/lib/auth/authStore"
import InventoryDetailPage from "./InventoryDetailPage"

vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual<typeof import("react-router-dom")>(
    "react-router-dom"
  )
  return {
    ...actual,
    useParams: () => ({ id: "mat-123" }),
  }
})

const materialResponse = {
  id: "mat-123",
  category_id: "cat-1",
  name: "Betonschraube",
  description: "6x50",
  unit: "Stück",
  quantity: 48,
  min_quantity: 10,
  can_expire: false,
  legacy_quantity: 48,
  expired_quantity: 0,
  expiring_soon_quantity: 0,
  next_expiry_on: null,
  expiry_batches: [],
  location: "Regal A",
  qr_code: null,
  is_low_stock: false,
  created_at: "2026-04-30T10:00:00.000Z",
}

const apiPath = (path: string) => `*/api/v1${path}`

function createHistoryEntry(overrides: Record<string, unknown> = {}) {
  return {
    id: "h-1",
    material_id: "mat-123",
    user_id: "user-1",
    user_name: "Max Mustermann",
    entry_type: "withdrawn",
    quantity_change: -4,
    quantity_after: 44,
    notes: "Entnahme Schalung",
    site_id: "site-1",
    site_name: "Baustelle Müller",
    category_name: "Schrauben",
    created_at: "2026-04-30T11:30:00.000Z",
    ...overrides,
  }
}

beforeEach(() => {
  useAuthStore.setState({
    user: null,
    tokens: null,
    isAuthenticated: false,
    isLoading: false,
  })
  server.use(
    http.get(apiPath("/inventory/materials/mat-123"), () =>
      HttpResponse.json(materialResponse)
    ),
    http.get(apiPath("/inventory/materials/mat-123/history/enriched"), () =>
      HttpResponse.json([])
    ),
    http.get(apiPath("/preferences"), () =>
      HttpResponse.json({ active_site_id: null })
    ),
    http.get(apiPath("/sites"), () => HttpResponse.json([]))
  )
})

describe("InventoryDetailPage details", () => {
  it("preserves long QR identifiers with wrapping and shrinkable containers", async () => {
    const qrCode = "DEMO-MAT-002-1ce8d7d0-2d9c-4fb1-b587-43699c290d02" + "A".repeat(100)
    server.use(
      http.get(apiPath("/inventory/materials/mat-123"), () =>
        HttpResponse.json({ ...materialResponse, qr_code: qrCode })
      )
    )

    render(<InventoryDetailPage />)

    const value = await screen.findByText(qrCode)
    expect(value).toHaveClass("break-all")
    expect(value.parentElement).toHaveClass("min-w-0")
    expect(value.parentElement?.parentElement).toHaveClass("min-w-0")
  })
})

describe("InventoryDetailPage history", () => {
  it("renders material_added entries with badge, positive quantity, and attribution", async () => {
    server.use(
      http.get(apiPath("/inventory/materials/mat-123/history/enriched"), () =>
        HttpResponse.json([
          createHistoryEntry({
            entry_type: "material_added",
            quantity_change: 3,
            quantity_after: 51,
            notes: "Lieferung HolzLand",
            site_id: null,
            site_name: null,
          }),
        ])
      )
    )

    render(<InventoryDetailPage />)

    expect(await screen.findByText("Historie")).toBeInTheDocument()
    expect(await screen.findByText("Eingelagert")).toBeInTheDocument()
    expect(screen.getByText("+3")).toBeInTheDocument()
    expect(screen.getByText("von Max Mustermann")).toBeInTheDocument()
  })

  it("renders withdrawn entries with the red badge treatment, attribution, and Baustelle link", async () => {
    server.use(
      http.get(apiPath("/inventory/materials/mat-123/history/enriched"), () =>
        HttpResponse.json([createHistoryEntry()])
      )
    )

    render(<InventoryDetailPage />)

    expect(await screen.findByText("Historie")).toBeInTheDocument()
    const withdrawnBadge = await screen.findByText("Entnommen")
    expect(withdrawnBadge).toHaveClass("bg-destructive/10", "text-destructive", "border-destructive/20")
    expect(screen.getByText("von Max Mustermann")).toBeInTheDocument()
    const siteLink = screen.getByRole("link", { name: "Baustelle Müller" })
    expect(siteLink).toHaveAttribute("href", "/sites/site-1")
  })

  it("renders adjusted entries with the correction label", async () => {
    server.use(
      http.get(apiPath("/inventory/materials/mat-123/history/enriched"), () =>
        HttpResponse.json([
          createHistoryEntry({
            entry_type: "adjusted",
            quantity_change: 2,
            quantity_after: 50,
            site_id: null,
            site_name: null,
          }),
        ])
      )
    )

    render(<InventoryDetailPage />)

    expect(await screen.findByText("Bestand korrigiert")).toBeInTheDocument()
  })

  it("shows the enriched history empty state copy when no entries exist", async () => {
    render(<InventoryDetailPage />)

    expect(
      await screen.findByText("Noch keine Materialbewegungen")
    ).toBeInTheDocument()
    expect(
      screen.getByText(
        "Einlagerungen, Entnahmen und Korrekturen erscheinen hier, sobald die erste Änderung erfasst wurde."
      )
    ).toBeInTheDocument()
  })
})

describe("InventoryDetailPage interactions", () => {
  it("hides the edit action from mitarbeiter users and keeps stock actions", async () => {
    useAuthStore.setState({
      user: {
        id: "user-1",
        email: "worker@example.com",
        name: "Mitarbeiter",
        role: "mitarbeiter",
        tenant_id: "tenant-1",
        created_at: new Date().toISOString(),
      },
      tokens: null,
      isAuthenticated: true,
      isLoading: false,
    })

    render(<InventoryDetailPage />)

    await screen.findByText("Betonschraube")

    expect(
      screen.queryByRole("button", { name: /material bearbeiten/i })
    ).not.toBeInTheDocument()
    expect(
      screen.getByRole("button", { name: /material einlagern/i })
    ).toBeInTheDocument()
    expect(
      screen.getByRole("button", { name: /material entnehmen/i })
    ).toBeInTheDocument()
  })

  it("renders stock-in, withdraw, and edit actions in the expected order", async () => {
    useAuthStore.setState({
      user: {
        id: "user-1",
        email: "admin@example.com",
        name: "Admin",
        role: "admin",
        tenant_id: "tenant-1",
        created_at: new Date().toISOString(),
      },
      tokens: null,
      isAuthenticated: true,
      isLoading: false,
    })

    render(<InventoryDetailPage />)

    await screen.findByText("Betonschraube")

    const detailsTitle = screen.getByText("Details")
    const actionsTitle = screen.getByText("Aktionen")

    expect(
      screen.getByRole("button", { name: /material bearbeiten/i })
    ).toBeInTheDocument()
    expect(
      screen.getByRole("button", { name: /material einlagern/i })
    ).toBeInTheDocument()
    expect(
      screen.getByRole("button", { name: /material entnehmen/i })
    ).toBeInTheDocument()

    expect(detailsTitle.parentElement).toContainElement(
      screen.getByRole("button", { name: /material bearbeiten/i })
    )
    expect(actionsTitle.parentElement?.parentElement).toContainElement(
      screen.getByRole("button", { name: /material einlagern/i })
    )
    expect(actionsTitle.parentElement?.parentElement).toContainElement(
      screen.getByRole("button", { name: /material entnehmen/i })
    )

    const withdrawButton = screen.getByRole("button", {
      name: /material entnehmen/i,
    })
    const stockInButton = screen.getByRole("button", {
      name: /material einlagern/i,
    })

    expect(
      withdrawButton.compareDocumentPosition(stockInButton) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy()
  })

  it("submits stock-in with quantity, batch metadata, and receipt fields", async () => {
    const user = userEvent.setup()
    let stockInPayload: unknown = null

    server.use(
      http.get(apiPath("/inventory/materials/mat-123"), () =>
        HttpResponse.json({
          ...materialResponse,
          can_expire: true,
          legacy_quantity: 0,
        })
      ),
      http.get(apiPath("/inventory/materials/mat-123/history/enriched"), () =>
        HttpResponse.json([])
      ),
      http.post(apiPath("/inventory/materials/mat-123/stock-in"), async ({ request }) => {
        stockInPayload = await request.json()
        return HttpResponse.json({ ...materialResponse, quantity: 51 })
      })
    )

    render(<InventoryDetailPage />)

    await user.click(await screen.findByRole("button", { name: /material einlagern/i }))

    expect(await screen.findByText("Aktueller Bestand")).toBeInTheDocument()

    await user.clear(screen.getByLabelText(/^menge$/i))
    await user.type(screen.getByLabelText(/^menge$/i), "3")
    await user.type(screen.getByLabelText(/notizen/i), "Lieferung HolzLand")
    await user.type(screen.getByLabelText(/mhd/i), "2026-05-20")
    await user.type(screen.getByLabelText(/charge \/ los/i), "LOT-2026-05")
    await user.type(screen.getByLabelText(/lieferant/i), "HolzLand")
    await user.type(screen.getByLabelText(/belegnummer/i), "LS-1234")
    await user.type(screen.getByLabelText(/belegdatum/i), "2026-05-18")
    await user.click(screen.getByRole("button", { name: /einlagern$/i }))

    await waitFor(() => {
      expect(stockInPayload).toEqual({
        quantity: 3,
        notes: "Lieferung HolzLand",
        expires_on: "2026-05-20",
        batch_code: "LOT-2026-05",
        supplier_name: "HolzLand",
        receipt_reference: "LS-1234",
        receipt_date: "2026-05-18",
      })
    })

    expect(await screen.findByText("3 Stück eingelagert")).toBeInTheDocument()
  })

  it("keeps the stock-in dialog vertically scrollable on small screens", async () => {
    const user = userEvent.setup()

    server.use(
      http.get(apiPath("/inventory/materials/mat-123"), () =>
        HttpResponse.json({
          ...materialResponse,
          can_expire: true,
          legacy_quantity: 0,
        })
      ),
      http.get(apiPath("/inventory/materials/mat-123/history/enriched"), () =>
        HttpResponse.json([])
      )
    )

    render(<InventoryDetailPage />)

    await user.click(await screen.findByRole("button", { name: /material einlagern/i }))

    const dialog = await screen.findByRole("dialog")
    const scrollContainer = dialog.querySelector(".overflow-y-auto")

    expect(dialog.className).toContain("max-h-[90vh]")
    expect(dialog.className).toContain("overflow-hidden")
    expect(scrollContainer).not.toBeNull()
  })

  it("defaults withdrawals to the active project and sends the linked project id", async () => {
    const user = userEvent.setup()
    let withdrawPayload: unknown = null

    server.use(
      http.get(apiPath("/preferences"), () =>
        HttpResponse.json({ active_site_id: "site-9" })
      ),
      http.get(apiPath("/sites"), () =>
        HttpResponse.json([
          {
            id: "site-9",
            name: "Werkstattauftrag",
            project_type: "internal_workshop",
          },
        ])
      ),
      http.post(apiPath("/inventory/materials/mat-123/withdraw"), async ({ request }) => {
        withdrawPayload = await request.json()
        return HttpResponse.json({ ...materialResponse, quantity: 47 })
      })
    )

    render(<InventoryDetailPage />)

    await user.click(await screen.findByRole("button", { name: /material entnehmen/i }))

    expect(
      await screen.findByText("Reale Materialentnahmen werden immer einem Projekt zugeordnet.")
    ).toBeInTheDocument()
    expect(screen.getByRole("combobox")).toHaveValue("site-9")

    await user.click(screen.getByRole("button", { name: /1 Stück entnehmen/i }))

    await waitFor(() => {
      expect(withdrawPayload).toEqual({
        quantity: 1,
        notes: null,
        site_id: "site-9",
        disposal: false,
        last_package_taken: false,
      })
    })
  })

  it("lets workers mark the last package during withdrawal", async () => {
    const user = userEvent.setup()
    let withdrawPayload: unknown = null

    server.use(
      http.get(apiPath("/preferences"), () => HttpResponse.json({ active_site_id: "site-9" })),
      http.get(apiPath("/sites"), () =>
        HttpResponse.json([{ id: "site-9", name: "Werkstattauftrag", project_type: "internal_workshop" }])
      ),
      http.post(apiPath("/inventory/materials/mat-123/withdraw"), async ({ request }) => {
        withdrawPayload = await request.json()
        return HttpResponse.json({ ...materialResponse, quantity: 47 })
      })
    )

    render(<InventoryDetailPage />)

    await user.click(await screen.findByRole("button", { name: /material entnehmen/i }))
    const lastPackageToggle = screen.getByRole("button", { name: /letzte packung entnommen/i })
    await user.click(lastPackageToggle)
    expect(lastPackageToggle).toHaveAttribute("aria-pressed", "true")
    await user.click(screen.getByRole("button", { name: /1 stück entnehmen/i }))

    await waitFor(() => {
      expect(withdrawPayload).toEqual({
        quantity: 1,
        notes: null,
        site_id: "site-9",
        disposal: false,
        last_package_taken: true,
      })
    })
  })

  it("shows an active replenishment signal for admins and lets them confirm it", async () => {
    const user = userEvent.setup()
    let approveCalled = false

    useAuthStore.setState({
      user: {
        id: "user-1",
        email: "admin@example.com",
        name: "Admin",
        role: "admin",
        tenant_id: "tenant-1",
        created_at: new Date().toISOString(),
      },
      tokens: null,
      isAuthenticated: true,
      isLoading: false,
    })

    server.use(
      http.get(apiPath("/inventory/orders"), () =>
        HttpResponse.json([
          {
            id: "order-1",
            material_id: "mat-123",
            material_name: "Betonschraube",
            quantity: 20,
            requested_by: "user-2",
            status: "pending",
            request_kind: "last_package",
            reason: "Automatisch: Letzte Packung entnommen",
            approved_by: null,
            approved_at: null,
            fulfilled_at: null,
            notes: null,
            created_at: new Date().toISOString(),
          },
        ])
      ),
      http.post(apiPath("/inventory/orders/order-1/approve"), async () => {
        approveCalled = true
        return HttpResponse.json({
          id: "order-1",
          material_id: "mat-123",
          material_name: "Betonschraube",
          quantity: 20,
          requested_by: "user-2",
          status: "approved",
          request_kind: "last_package",
          reason: "Automatisch: Letzte Packung entnommen",
          approved_by: "user-1",
          approved_at: new Date().toISOString(),
          fulfilled_at: null,
          notes: null,
          created_at: new Date().toISOString(),
        })
      })
    )

    render(<InventoryDetailPage />)

    expect(await screen.findByText(/nachbestell-signal aktiv/i)).toBeInTheDocument()
    expect(screen.getByText(/automatisch: letzte packung entnommen/i)).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: /bestätigen/i }))

    await waitFor(() => {
      expect(approveCalled).toBe(true)
    })
  })

  it("opens the withdraw dialog in disposal mode from the expired stock alert", async () => {
    const user = userEvent.setup()

    server.use(
      http.get(apiPath("/inventory/materials/mat-123"), () =>
        HttpResponse.json({
          ...materialResponse,
          can_expire: true,
          legacy_quantity: 0,
          expired_quantity: 4,
        })
      )
    )

    render(<InventoryDetailPage />)

    await user.click(await screen.findByRole("button", { name: /abgelaufenen bestand entsorgen/i }))

    expect(await screen.findByRole("checkbox", { name: /entsorgung/i })).toBeChecked()
  })

  it("submits edit changes and translates target stock into an adjust delta", async () => {
    const user = userEvent.setup()
    let updatePayload: unknown = null
    let adjustPayload: unknown = null

    useAuthStore.setState({
      user: {
        id: "user-1",
        email: "admin@example.com",
        name: "Admin",
        role: "admin",
        tenant_id: "tenant-1",
        created_at: new Date().toISOString(),
      },
      tokens: null,
      isAuthenticated: true,
      isLoading: false,
    })

    server.use(
      http.get(apiPath("/inventory/materials/mat-123/history/enriched"), () =>
        HttpResponse.json([])
      ),
      http.patch(apiPath("/inventory/materials/mat-123"), async ({ request }) => {
        updatePayload = await request.json()
        return HttpResponse.json({
          ...materialResponse,
          location: "Regal B2",
          min_quantity: 14,
        })
      }),
      http.post(apiPath("/inventory/materials/mat-123/adjust"), async ({ request }) => {
        adjustPayload = await request.json()
        return HttpResponse.json({ ...materialResponse, quantity: 60 })
      })
    )

    render(<InventoryDetailPage />)

    await user.click(await screen.findByRole("button", { name: /material bearbeiten/i }))

    expect(await screen.findByText("Setzt den verfügbaren Bestand direkt auf diesen Wert.")).toBeInTheDocument()

    await user.clear(screen.getByLabelText(/lagerort/i))
    await user.type(screen.getByLabelText(/lagerort/i), "Regal B2")
    await user.clear(screen.getByLabelText(/mindestbestand/i))
    await user.type(screen.getByLabelText(/mindestbestand/i), "14")
    await user.clear(screen.getByLabelText(/bestand korrigieren/i))
    await user.type(screen.getByLabelText(/bestand korrigieren/i), "60")
    await user.click(screen.getByRole("button", { name: /änderungen speichern/i }))

    await waitFor(() => {
      expect(updatePayload).toEqual({
        location: "Regal B2",
        min_quantity: 14,
        clear_base_price_cents: true,
        clear_price_markup_percentage: true,
      })
      expect(adjustPayload).toEqual({
        quantity: 12,
        reason: "Bestandskorrektur über Materialdialog",
      })
    })

    expect(await screen.findByText("Material aktualisiert")).toBeInTheDocument()
  })
})
