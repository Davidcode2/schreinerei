import { describe, expect, it, vi } from "vitest"
import { http, HttpResponse } from "msw"
import userEvent from "@testing-library/user-event"
import { render, screen } from "@/test/utils"
import { server } from "@/test/mocks/server"
import { SiteMaterialBookingDialog } from "./SiteMaterialBookingDialog"

const site = { id: "site-1", name: "Baustelle Nord" }
const screws = { id: "screws", name: "Schrauben", quantity: 5, unit: "Stück" }
const glue = { id: "glue", name: "Leim", quantity: 3, unit: "Flaschen" }

describe("SiteMaterialBookingDialog", () => {
  it("books successive materials to the same project without closing between bookings", async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    const bookings = vi.fn()
    let screwStock = screws.quantity
    server.use(
      http.get("*/api/v1/inventory/materials", () => HttpResponse.json([{ ...screws, quantity: screwStock }, glue])),
      http.post("*/api/v1/inventory/materials/:id/withdraw", async ({ params, request }) => {
        const body = await request.json() as { quantity: number }
        bookings(params.id, body)
        if (params.id === screws.id) {
          screwStock -= body.quantity
          return HttpResponse.json({ ...screws, quantity: screwStock })
        }
        return HttpResponse.json({ ...glue, quantity: glue.quantity - body.quantity })
      })
    )

    render(<SiteMaterialBookingDialog site={site} initialMaterialId={screws.id} onClose={onClose} />)
    expect(screen.getByRole("dialog")).toHaveAccessibleDescription("Projekt: Baustelle Nord")
    const quantity = await screen.findByRole("spinbutton", { name: /menge/i })
    await user.clear(quantity)
    await user.type(quantity, "2")
    await user.click(screen.getByRole("button", { name: "Buchen und weiteres Material wählen" }))

    const search = await screen.findByRole("searchbox")
    expect(onClose).not.toHaveBeenCalled()
    expect(bookings).toHaveBeenNthCalledWith(1, screws.id, expect.objectContaining({ site_id: site.id, quantity: 2, disposal: false }))
    expect(screen.getByRole("button", { name: "Schrauben, 3 Stück" })).toBeInTheDocument()
    await user.type(search, "leim")
    expect(screen.queryByRole("button", { name: /Schrauben/ })).not.toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: /Leim/ }))
    expect(screen.getByRole("spinbutton")).toHaveValue(1)
    await user.click(screen.getByRole("button", { name: "Buchen" }))

    await vi.waitFor(() => expect(onClose).toHaveBeenCalledOnce())
    expect(bookings).toHaveBeenNthCalledWith(2, glue.id, expect.objectContaining({ site_id: site.id, quantity: 1 }))
  })

  it("keeps the selected material and quantity after a failed withdrawal", async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    server.use(
      http.get("*/api/v1/inventory/materials", () => HttpResponse.json([screws])),
      http.post("*/api/v1/inventory/materials/:id/withdraw", () => new HttpResponse(null, { status: 409 }))
    )

    render(<SiteMaterialBookingDialog site={site} initialMaterialId={screws.id} onClose={onClose} />)
    const quantity = await screen.findByRole("spinbutton")
    await user.clear(quantity)
    await user.type(quantity, "4")
    await user.click(screen.getByRole("button", { name: "Buchen" }))

    expect(await screen.findByRole("alert")).toHaveTextContent("Material konnte nicht gebucht werden")
    expect(quantity).toHaveValue(4)
    expect(screen.getByText(screws.name)).toBeInTheDocument()
    expect(onClose).not.toHaveBeenCalled()
  })
})
