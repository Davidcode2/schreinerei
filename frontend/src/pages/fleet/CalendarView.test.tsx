import { beforeEach, describe, expect, it, vi } from "vitest"
import userEvent from "@testing-library/user-event"
import { fireEvent, render, screen, waitFor } from "@/test/utils"
import CalendarView from "./CalendarView"
import { startOfLocalWeek } from "@/lib/utils"

vi.mock("@/lib/api/hooks", () => ({
  useCalendar: vi.fn(),
  useCancelReservation: vi.fn(),
  useCreateReservation: vi.fn(),
  useMachines: vi.fn(),
  usePreferences: vi.fn(),
  useReservation: vi.fn(),
  useSites: vi.fn(),
  useTools: vi.fn(),
  useUpdateReservation: vi.fn(),
  useVehicles: vi.fn(),
  useAvailability: vi.fn(),
}))

import {
  useCalendar,
  useCancelReservation,
  useCreateReservation,
  useMachines,
  usePreferences,
  useReservation,
  useSites,
  useTools,
  useUpdateReservation,
  useVehicles,
  useAvailability,
} from "@/lib/api/hooks"
import { getResourceCalendarColor } from "./resourceCalendarColor"

const mutateAsyncMock = vi.fn()

function weekDateIso(offsetDays: number, hour: number) {
  const now = new Date()
  now.setHours(12, 0, 0, 0)

  const weekStart = startOfLocalWeek(now)
  weekStart.setDate(weekStart.getDate() + offsetDays)
  weekStart.setHours(hour, 0, 0, 0)

  return weekStart.toISOString()
}

function getCalendarButtons() {
  return screen
    .getAllByRole("button")
    .filter((button) => button.getAttribute("aria-label")?.startsWith("Sprinter am "))
}

function requireElement<T>(value: T | undefined): T {
  expect(value).toBeDefined()
  return value as T
}

function setCalendarData(resources: Array<{
  resource_type: "vehicle" | "tool" | "machine"
  resource_id: string
  resource_name: string
  resource_display_color?: string | null
  reservations: Array<{
    id: string
    start_time: string
    end_time: string
    user_name: string
    site_name: string | null
    status: "pending" | "confirmed" | "in_use" | "completed" | "cancelled"
  }>
}>) {
  vi.mocked(useCalendar).mockReturnValue({
    data: {
      resources: resources.map((resource) => ({
        resource_display_color: null,
        ...resource,
      })),
    },
    isLoading: false,
    error: null,
  } as never)
}

describe("CalendarView", () => {
  beforeEach(() => {
    mutateAsyncMock.mockReset()
    mutateAsyncMock.mockResolvedValue({ id: "reservation-1" })

    vi.mocked(useCreateReservation).mockReturnValue({
      mutateAsync: mutateAsyncMock,
      isPending: false,
    } as never)
    vi.mocked(useCancelReservation).mockReturnValue({
      mutateAsync: vi.fn(),
      isPending: false,
    } as never)
    vi.mocked(usePreferences).mockReturnValue({
      data: { active_site_id: "site-1" },
    } as never)
    vi.mocked(useReservation).mockReturnValue({
      data: null,
      isLoading: false,
      error: null,
    } as never)
    vi.mocked(useVehicles).mockReturnValue({ data: [], isLoading: false } as never)
    vi.mocked(useTools).mockReturnValue({ data: [], isLoading: false } as never)
    vi.mocked(useMachines).mockReturnValue({ data: [], isLoading: false } as never)
    vi.mocked(useAvailability).mockReturnValue({ data: { available: true } } as never)
    vi.mocked(useUpdateReservation).mockReturnValue({
      mutateAsync: vi.fn(),
      isPending: false,
    } as never)
    vi.mocked(useSites).mockReturnValue({
      data: [{ id: "site-1", name: "Baustelle Nord" }],
    } as never)
    setCalendarData([
      {
        resource_type: "vehicle",
        resource_id: "vehicle-1",
        resource_name: "Sprinter",
        reservations: [],
      },
    ])
  })

  it("marks the first empty-day tap as pending without opening confirmation", async () => {
    const user = userEvent.setup()
    setCalendarData([
      {
        resource_type: "vehicle",
        resource_id: "vehicle-1",
        resource_name: "Sprinter",
        reservations: [
          {
            id: "existing-1",
            start_time: weekDateIso(0, 8),
            end_time: weekDateIso(0, 17),
            user_name: "Alex",
            site_name: null,
            status: "confirmed",
          },
        ],
      },
    ])
    render(<CalendarView embedded />)

    const [dayButton] = getCalendarButtons()

    await user.click(requireElement(dayButton))

    expect(dayButton).toHaveAttribute("data-selection-state", "pending")
    expect(screen.queryByTestId("reservation-confirmation-sheet")).not.toBeInTheDocument()
    expect(screen.getByText("Alex")).toBeInTheDocument()
  })

  it("keeps existing reservation chips visible while a new selection is in progress", async () => {
    const user = userEvent.setup()
    setCalendarData([
      {
        resource_type: "vehicle",
        resource_id: "vehicle-1",
        resource_name: "Sprinter",
        reservations: [
          {
            id: "existing-1",
            start_time: weekDateIso(0, 8),
            end_time: weekDateIso(0, 17),
            user_name: "Alex",
            site_name: null,
            status: "confirmed",
          },
        ],
      },
      {
        resource_type: "tool",
        resource_id: "tool-1",
        resource_name: "Bohrhammer",
        reservations: [],
      },
    ])

    render(<CalendarView embedded />)

    const toolButtons = screen
      .getAllByRole("button")
      .filter((button) => button.getAttribute("aria-label")?.startsWith("Bohrhammer am "))

    await user.click(requireElement(toolButtons[0]))
    expect(screen.getByText("Alex")).toBeInTheDocument()

    await user.click(requireElement(toolButtons[2]))
    expect(await screen.findByTestId("reservation-confirmation-sheet")).toBeInTheDocument()
    expect(screen.getByText("Alex")).toBeInTheDocument()
  })

  it("keeps persisted vehicle color markers across rerenders", () => {
    setCalendarData([
      {
        resource_type: "vehicle",
        resource_id: "vehicle-1",
        resource_name: "Sprinter",
        resource_display_color: "#2f6f8f",
        reservations: [
          {
            id: "existing-1",
            start_time: weekDateIso(0, 8),
            end_time: weekDateIso(0, 17),
            user_name: "Alex",
            site_name: null,
            status: "confirmed",
          },
        ],
      },
    ])

    const expectedColor = getResourceCalendarColor("vehicle", "vehicle-1", "#2f6f8f").token
    const { rerender } = render(<CalendarView embedded />)

    const rowHeader = screen.getByText("Sprinter").closest("div[data-resource-color]")
    const reservationChip = screen.getByText("Alex").closest("div[data-resource-color]")

    expect(rowHeader).toHaveAttribute("data-resource-color", expectedColor)
    expect(reservationChip).toHaveAttribute("data-resource-color", expectedColor)

    rerender(<CalendarView embedded />)

    const rerenderedRowHeader = screen.getByText("Sprinter").closest("div[data-resource-color]")
    const rerenderedReservationChip = screen.getByText("Alex").closest("div[data-resource-color]")

    expect(rerenderedRowHeader).toHaveAttribute("data-resource-color", expectedColor)
    expect(rerenderedReservationChip).toHaveAttribute("data-resource-color", expectedColor)
  })

  it("uses a readable horizontally scrollable seven-day mobile grid", () => {
    render(<CalendarView embedded />)

    expect(screen.getByTestId("calendar")).toHaveClass("-mx-4")
    expect(screen.getByText("Ressource").parentElement).toHaveClass(
      "grid-cols-[180px_repeat(7,minmax(110px,1fr))]"
    )
  })

  it("opens reservation details when clicking an existing booking", async () => {
    const user = userEvent.setup()
    vi.mocked(useReservation).mockImplementation((id) => ({
      data: id === "existing-1" ? {
        id: "existing-1",
        resource_type: "vehicle",
        resource_id: "vehicle-1",
        resource_name: "Sprinter",
        user_id: "user-1",
        user_name: "Alex",
        site_id: "site-1",
        site_name: "Baustelle Nord",
        start_time: weekDateIso(0, 8),
        end_time: weekDateIso(0, 17),
        status: "confirmed",
        notes: "Mit Material beladen",
        created_at: weekDateIso(0, 7),
        updated_at: weekDateIso(0, 7),
      } : null,
      isLoading: false,
      error: null,
    }) as never)
    setCalendarData([
      {
        resource_type: "vehicle",
        resource_id: "vehicle-1",
        resource_name: "Sprinter",
        reservations: [
          {
            id: "existing-1",
            start_time: weekDateIso(0, 8),
            end_time: weekDateIso(0, 17),
            user_name: "Alex",
            site_name: "Baustelle Nord",
            status: "confirmed",
          },
        ],
      },
    ])

    render(<CalendarView embedded />)

    await user.click(screen.getByText("Alex"))

    expect(await screen.findByText("Reservierung bearbeiten")).toBeInTheDocument()
    expect(screen.getByText("Gebucht von")).toBeInTheDocument()
    expect(screen.getByDisplayValue("Mit Material beladen")).toBeInTheDocument()
  })

  it("opens confirmation with a sorted date range on the second tap", async () => {
    const user = userEvent.setup()
    render(<CalendarView embedded />)

    const buttons = getCalendarButtons()
    const laterButton = buttons[4]
    const earlierButton = buttons[2]

    await user.click(requireElement(laterButton))
    await user.click(requireElement(earlierButton))

    expect(await screen.findByTestId("reservation-confirmation-sheet")).toBeInTheDocument()
    expect(screen.getAllByText(/bis/).length).toBeGreaterThan(0)
  })

  it("supports same-day double tap selections", async () => {
    const user = userEvent.setup()
    render(<CalendarView embedded />)

    const [dayButton] = getCalendarButtons()

    await user.click(requireElement(dayButton))
    await user.click(requireElement(dayButton))

    expect(await screen.findByTestId("reservation-confirmation-sheet")).toBeInTheDocument()
    expect(screen.queryByText(/bis/)).not.toBeInTheDocument()
  })

  it("keeps the project fixed for bookings from the site calendar without filtering out other bookings", async () => {
    const user = userEvent.setup()
    render(<CalendarView embedded bookingSite={{ id: "site-2", name: "Baustelle Süd" }} />)

    expect(useCalendar).toHaveBeenCalledWith(expect.not.objectContaining({ site_id: "site-2" }))
    const [dayButton] = getCalendarButtons()
    await user.click(requireElement(dayButton))
    await user.click(requireElement(dayButton))

    const dialog = await screen.findByRole("dialog")
    expect(dialog).toHaveAccessibleDescription("Projekt: Baustelle Süd")
    expect(screen.queryByLabelText("Projekt (optional)")).not.toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Reservieren" }))
    expect(mutateAsyncMock).toHaveBeenCalledWith(expect.objectContaining({ site_id: "site-2", project_id: "site-2" }))
  })

  it("clears the selection when the user cancels confirmation", async () => {
    const user = userEvent.setup()
    render(<CalendarView embedded />)

    const buttons = getCalendarButtons()
    const startButton = buttons[1]
    const endButton = buttons[3]

    await user.click(requireElement(startButton))
    await user.click(requireElement(endButton))
    await user.click(screen.getByRole("button", { name: /abbrechen/i }))

    await waitFor(() => {
      expect(screen.queryByTestId("reservation-confirmation-sheet")).not.toBeInTheDocument()
    })
    expect(startButton).toHaveAttribute("data-selection-state", "idle")
    expect(endButton).toHaveAttribute("data-selection-state", "idle")
  })

  it("hides custom time inputs until the user enables them", async () => {
    const user = userEvent.setup()
    render(<CalendarView embedded />)

    const buttons = getCalendarButtons()
    const startButton = buttons[1]
    const endButton = buttons[3]

    await user.click(requireElement(startButton))
    await user.click(requireElement(endButton))

    const toggle = screen.getByRole("checkbox", { name: /zeitangaben anpassen/i })

    expect(document.querySelectorAll('input[type="datetime-local"]').length).toBe(0)
    fireEvent.click(toggle)

    await waitFor(() => {
      expect(toggle).toBeChecked()
      expect(document.querySelectorAll('input[type="datetime-local"]').length).toBe(2)
    })
  })

  it("submits a reservation with sorted start and end datetimes", async () => {
    const user = userEvent.setup()
    render(<CalendarView embedded />)

    const buttons = getCalendarButtons()
    const laterButton = buttons[4]
    const earlierButton = buttons[2]

    await user.click(requireElement(laterButton))
    await user.click(requireElement(earlierButton))
    await user.click(screen.getByRole("button", { name: /reservierung bestätigen/i }))

    await waitFor(() => {
      const payload = mutateAsyncMock.mock.calls[0]?.[0]

      expect(payload).toBeDefined()
      if (!payload) {
        return
      }

      expect(mutateAsyncMock).toHaveBeenCalledWith({
        resource_id: "vehicle-1",
        resource_type: "vehicle",
        site_id: "site-1",
        project_id: "site-1",
        start_time: payload.start_time,
        end_time: payload.end_time,
        purpose: "Reservierung für Baustelle Nord",
      })
      expect(new Date(payload.start_time).getTime()).toBeLessThan(new Date(payload.end_time).getTime())
    })
  })

  it("shows a grid-sized skeleton instead of the calendar while loading", () => {
    vi.mocked(useCalendar).mockReturnValue({
      data: undefined,
      isLoading: true,
      isFetching: true,
      error: null,
    } as never)

    render(<CalendarView embedded />)

    expect(screen.getByTestId("calendar-skeleton")).toBeInTheDocument()
    expect(screen.queryByTestId("calendar")).not.toBeInTheDocument()
  })
})
