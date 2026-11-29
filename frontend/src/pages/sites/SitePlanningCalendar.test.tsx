import { afterEach, describe, expect, it, vi } from 'vitest'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { fireEvent, render, screen, waitFor } from '@/test/utils'
import { server } from '@/test/mocks/server'
import { SitePlanningCalendar } from './SitePlanningCalendar'

describe('SitePlanningCalendar', () => {
  afterEach(() => vi.useRealTimers())

  it('starts on the next week on Sunday across the year boundary', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 11, 27, 12))
    server.use(http.get('*/api/v1/sites/site-1/appointments*', () => HttpResponse.json([])))

    render(<SitePlanningCalendar siteId="site-1" assignments={[]} canEdit />)

    expect(await screen.findByText('28. Dezember - 03. Januar 2027')).toBeInTheDocument()
  })
  it('disables past slots and preserves future slots as time advances', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 10, 25, 10, 30))
    server.use(http.get('*/api/v1/sites/site-1/appointments*', () => HttpResponse.json([])))
    render(<SitePlanningCalendar siteId="site-1" assignments={[]} canEdit />)
    const past = await screen.findByRole('button', { name: /termin am dienstag, 24.11. um 11:00 erstellen/i })
    const current = screen.getByRole('button', { name: /termin am mittwoch, 25.11. um 10:00 erstellen/i })
    const future = screen.getByRole('button', { name: /termin am mittwoch, 25.11. um 11:00 erstellen/i })
    expect(past).toBeDisabled()
    expect(current).toBeDisabled()
    expect(future).toBeEnabled()
    fireEvent.click(current)
    fireEvent.keyDown(current, { key: 'Enter' })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    vi.setSystemTime(new Date(2026, 10, 25, 11, 1))
    await waitFor(() => expect(future).toBeDisabled())
  })
  it('allows the exact hour boundary, then disables it and keeps navigation available', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 10, 25, 10))
    server.use(http.get('*/api/v1/sites/site-1/appointments*', () => HttpResponse.json([])))
    render(<SitePlanningCalendar siteId="site-1" assignments={[]} canEdit />)
    const slot = await screen.findByRole('button', { name: /termin am mittwoch, 25.11. um 10:00 erstellen/i })
    expect(slot).toBeEnabled()
    vi.setSystemTime(new Date(2026, 10, 25, 10, 0, 1))
    await waitFor(() => expect(slot).toBeDisabled())
    fireEvent.click(screen.getByRole('button', { name: /vorherige woche/i }))
    expect(screen.getByText('16. November - 22. November 2026')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /nächste woche/i }))
    expect(screen.getByText('23. November - 29. November 2026')).toBeInTheDocument()
  })
  it('opens a new appointment draft from an empty calendar hour', async () => {
    const user = userEvent.setup()
    let submitted: Record<string, unknown> | null = null

    server.use(
      http.get('*/api/v1/sites/site-1/appointments*', () => HttpResponse.json([])),
      http.post('*/api/v1/sites/site-1/appointments', async ({ request }) => {
        submitted = (await request.json()) as Record<string, unknown>
        return HttpResponse.json({
          id: 'appointment-1',
          site_id: 'site-1',
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          ...submitted,
        }, { status: 201 })
      })
    )

    render(<SitePlanningCalendar siteId="site-1" assignments={[]} canEdit />)

    const [slot] = await screen.findAllByRole('button', {
      name: /termin am .* um 11:00 erstellen/i,
    })
    expect(slot).toBeDefined()

    await user.click(slot!)

    expect(await screen.findByRole('heading', { name: /termin planen/i })).toBeInTheDocument()
    expect((screen.getByLabelText(/start/i) as HTMLInputElement).value).toMatch(/T11:00$/)
    expect((screen.getByLabelText(/ende/i) as HTMLInputElement).value).toMatch(/T13:00$/)

    await user.type(screen.getByLabelText(/titel/i), 'Aufmaß')
    await user.click(screen.getByRole('button', { name: /anlegen/i }))

    await waitFor(() => {
      expect(submitted).toMatchObject({
        title: 'Aufmaß',
        appointment_kind: 'customer_appointment',
        assigned_user_ids: [],
        notes: null,
      })
    })
  })

  it('uses a compact seven-day mobile grid', async () => {
    server.use(
      http.get('*/api/v1/sites/site-1/appointments*', () => HttpResponse.json([]))
    )

    render(<SitePlanningCalendar siteId="site-1" assignments={[]} canEdit />)

    expect(await screen.findByTestId('site-planning-calendar')).toHaveClass('-mx-6')
    expect(screen.getByText('Zeit').parentElement).toHaveClass(
      'grid-cols-[44px_repeat(7,minmax(0,1fr))]'
    )
  })

  it('contains appointment details within the fixed-height card', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 10, 25, 10))
    server.use(http.get('*/api/v1/sites/site-1/appointments*', () => HttpResponse.json([{
      id: 'appointment-1',
      site_id: 'site-1',
      title: 'Abnahme Küche Winter',
      appointment_kind: 'customer_appointment',
      starts_at: new Date(2026, 10, 25, 15).toISOString(),
      ends_at: new Date(2026, 10, 25, 16, 30).toISOString(),
      assigned_user_ids: ['Lena Hartmann'],
    }])))

    render(<SitePlanningCalendar siteId="site-1" assignments={[]} canEdit />)

    const card = await screen.findByRole('button', { name: /abnahme küche winter.*lena hartmann/i })
    expect(card).toHaveClass('overflow-hidden')
    expect(card).toHaveTextContent('15:00 - 16:30')
  })

  it('keeps the appointment dialog scrollable on smaller screens', async () => {
    const user = userEvent.setup()

    server.use(
      http.get('*/api/v1/sites/site-1/appointments*', () => HttpResponse.json([]))
    )

    render(<SitePlanningCalendar siteId="site-1" assignments={[]} canEdit />)

    const [slot] = await screen.findAllByRole('button', {
      name: /termin am .* um 11:00 erstellen/i,
    })

    await user.click(slot!)

    const dialog = await screen.findByRole('dialog')
    const formBody = screen.getByLabelText(/titel/i).closest('div')?.parentElement

    expect(dialog.className).toContain('max-h-[90vh]')
    expect(dialog.className).toContain('overflow-hidden')
    expect(formBody?.className).toContain('overflow-y-auto')
  })

  it('shows a grid-sized skeleton instead of the calendar while loading', () => {
    server.use(
      http.get('*/api/v1/sites/site-1/appointments*', () => new Promise(() => {}))
    )

    render(<SitePlanningCalendar siteId="site-1" assignments={[]} canEdit />)

    expect(screen.getByTestId('site-planning-calendar-skeleton')).toBeInTheDocument()
    expect(screen.queryByTestId('site-planning-calendar')).not.toBeInTheDocument()
  })
})
