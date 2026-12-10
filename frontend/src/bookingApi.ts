import { authFetch, UnauthorizedError } from './auth'

export type BookingStatus = 'pending' | 'confirmed' | 'cancelled'

export interface Slot {
  id: string
  teacher_id: string
  starts_at: string
  ends_at: string
  created_at: string
  booking_id?: string
  booked_by?: string
  status?: string
}

export interface BookingDetails {
  id: string
  slot_id: string
  student_id: string
  status: BookingStatus
  teacher_email: string
  student_email: string
  starts_at: string
  ends_at: string
}

async function jsonOrThrow(response: Response): Promise<unknown> {
  if (response.status === 401) {
    throw new UnauthorizedError()
  }
  if (!response.ok) {
    let detail = ''
    try {
      const body = (await response.json()) as { error?: string }
      detail = body.error ?? ''
    } catch {
      // no JSON body
    }
    throw new Error(detail || `HTTP ${response.status}`)
  }
  return response.json()
}

export async function fetchSlots(onlyFree: boolean): Promise<Slot[]> {
  const response = await authFetch(`/api/v1/slots${onlyFree ? '?free=true' : ''}`)
  const body = (await jsonOrThrow(response)) as { slots: Slot[] }
  return body.slots
}

export async function createSlot(startsAt: string, endsAt: string): Promise<Slot> {
  const response = await authFetch('/api/v1/slots', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ starts_at: startsAt, ends_at: endsAt }),
  })
  const body = (await jsonOrThrow(response)) as { slot: Slot }
  return body.slot
}

export async function deleteSlot(slotId: string): Promise<void> {
  const response = await authFetch(`/api/v1/slots/${slotId}`, { method: 'DELETE' })
  await jsonOrThrow(response)
}

export async function bookSlot(slotId: string): Promise<BookingDetails> {
  const response = await authFetch(`/api/v1/slots/${slotId}/book`, { method: 'POST' })
  const body = (await jsonOrThrow(response)) as { booking: BookingDetails }
  return body.booking
}

export async function confirmBooking(bookingId: string): Promise<BookingDetails> {
  const response = await authFetch(`/api/v1/bookings/${bookingId}/confirm`, { method: 'POST' })
  const body = (await jsonOrThrow(response)) as { booking: BookingDetails }
  return body.booking
}

export async function cancelBooking(bookingId: string): Promise<BookingDetails> {
  const response = await authFetch(`/api/v1/bookings/${bookingId}/cancel`, { method: 'POST' })
  const body = (await jsonOrThrow(response)) as { booking: BookingDetails }
  return body.booking
}

export async function fetchMyBookings(): Promise<BookingDetails[]> {
  const response = await authFetch('/api/v1/bookings')
  const body = (await jsonOrThrow(response)) as { bookings: BookingDetails[] }
  return body.bookings
}
