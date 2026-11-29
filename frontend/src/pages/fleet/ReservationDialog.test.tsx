import { describe, expect, it, vi } from 'vitest'
import userEvent from '@testing-library/user-event'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { render } from '@/test/utils'
import { mockData } from '@/test/mocks/handlers'
import { server } from '@/test/mocks/server'
import { ReservationDialog } from './ReservationDialog'

describe('ReservationDialog', () => {
  it('books a machine for the viewed site rather than the active site after checking availability', async () => {
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    const create = vi.fn()
    mockData.preferences = { active_site_id: 'different-site' }
    mockData.machines = [{ id: 'machine-1', name: 'Formatsäge' }]
    server.use(
      http.get('*/api/v1/fleet/availability', ({ request }) => {
        const params = new URL(request.url).searchParams
        return HttpResponse.json({ available: params.get('resource_id') === 'machine-1' && params.get('resource_type') === 'machine' })
      }),
      http.post('*/api/v1/fleet/reservations', async ({ request }) => {
        create(await request.json())
        return HttpResponse.json({ id: 'reservation-1' })
      })
    )
    render(
      <ReservationDialog open onOpenChange={onOpenChange}
        bookingSite={{ id: 'viewed-site', name: 'Aktuelles Projekt' }}
        calendarPath="/sites/viewed-site/calendar"
      />
    )

    expect(screen.getByRole('dialog')).toHaveAccessibleDescription('Projekt: Aktuelles Projekt')
    expect(screen.queryByLabelText('Projekt (optional)')).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Im Kalender planen' })).toHaveAttribute('href', '/sites/viewed-site/calendar')
    const reserve = screen.getByRole('button', { name: 'Reservieren' })
    expect(reserve).toBeDisabled()
    await user.selectOptions(screen.getByLabelText('Ressourcentyp'), 'machine')
    await screen.findByRole('option', { name: 'Formatsäge' })
    await user.selectOptions(screen.getByLabelText('Ressource'), 'machine-1')
    fireEvent.change(screen.getByLabelText('Von'), { target: { value: '2026-12-01T08:00' } })
    fireEvent.change(screen.getByLabelText('Bis'), { target: { value: '2026-12-01T10:00' } })
    expect(await screen.findByText('Im gewählten Zeitraum verfügbar.')).toBeInTheDocument()
    await user.click(reserve)

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
    expect(create).toHaveBeenCalledWith(expect.objectContaining({
      site_id: 'viewed-site', project_id: 'viewed-site', resource_id: 'machine-1', resource_type: 'machine',
    }))
  })

  it('renders project-aware site selector labels', async () => {
    mockData.preferences = { active_site_id: 'site-1' }
    mockData.sites = [
      {
        id: 'site-1',
        project_type: 'external_site',
        name: 'Villa Müller',
        customer_name: 'Familie Müller',
        location: 'Leipzig',
        description: null,
        status: 'planned',
        start_date: null,
        end_date: null,
        estimated_days: null,
        created_at: new Date().toISOString(),
      },
    ]
    mockData.vehicles = [{ id: 'vehicle-1', name: 'Bulli 1' }]

    render(
      <ReservationDialog
        open={true}
        onOpenChange={() => {}}
        mode="create"
        resourceType="vehicle"
        initialStartTime="2026-05-05T08:00"
        initialEndTime="2026-05-05T10:00"
      />
    )

    await waitFor(() => {
      expect(screen.getByText('Projekt (optional)')).toBeInTheDocument()
      expect(screen.getByRole('option', { name: 'Villa Müller (Extern)' })).toBeInTheDocument()
    })
  })

  it('renders the edit delete action like the sites calendar modal', async () => {
    mockData.sites = []

    render(
      <ReservationDialog
        open={true}
        onOpenChange={() => {}}
        mode="edit"
        initialData={{
          id: 'reservation-1',
          resource_id: 'tool-1',
          resource_type: 'tool',
          resource_name: 'Akkuschrauber',
          site_id: null,
          site_name: null,
          project_id: null,
          project_name: null,
          user_id: 'user-1',
          user_name: 'Max Mustermann',
          status: 'confirmed',
          start_time: '2026-05-05T08:00:00.000Z',
          end_time: '2026-05-05T10:00:00.000Z',
          purpose: null,
          notes: null,
          current_holder: null,
          created_at: '2026-05-01T08:00:00.000Z',
          updated_at: '2026-05-02T08:00:00.000Z',
        }}
      />
    )

    const deleteButton = await screen.findByRole('button', { name: 'Löschen' })
    expect(screen.getByRole('button', { name: 'Stornieren' })).toBeInTheDocument()

    await userEvent.click(deleteButton)
    expect(await screen.findByRole('heading', { name: 'Reservierung stornieren?' })).toBeInTheDocument()
    expect(screen.getByText(/Reservierung für Akkuschrauber/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Abbrechen' }))
    expect(screen.queryByRole('heading', { name: 'Reservierung stornieren?' })).not.toBeInTheDocument()

    expect(deleteButton).toHaveClass('text-destructive')
    expect(deleteButton).toHaveClass('gap-2')
  })
})
