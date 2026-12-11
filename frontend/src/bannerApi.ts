import { authFetch, UnauthorizedError } from './auth'

export interface Banner {
  id: string
  title: string
  image_url: string
  target_url: string
  weight: number
  is_active: boolean
  impressions: number
  clicks: number
  created_by?: string
  created_at: string
  updated_at: string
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

export async function fetchBannerSlot(): Promise<Banner | null> {
  const response = await fetch('/api/v1/banners/slot')
  if (response.status === 404) {
    return null
  }
  const body = (await jsonOrThrow(response)) as { banner: Banner }
  return body.banner
}

export async function registerBannerClick(id: string): Promise<void> {
  const response = await fetch(`/api/v1/banners/${id}/click`, { method: 'POST' })
  if (!response.ok) {
    // click tracking is best effort
  }
}

export async function fetchBanners(): Promise<Banner[]> {
  const response = await authFetch('/api/v1/admin/banners')
  const body = (await jsonOrThrow(response)) as { banners: Banner[] }
  return body.banners
}

export interface BannerPayload {
  title: string
  image_url: string
  target_url: string
  weight: number
  is_active: boolean
}

export async function createBanner(payload: BannerPayload): Promise<Banner> {
  const response = await authFetch('/api/v1/admin/banners', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  const body = (await jsonOrThrow(response)) as { banner: Banner }
  return body.banner
}

export async function updateBanner(id: string, payload: BannerPayload): Promise<Banner> {
  const response = await authFetch(`/api/v1/admin/banners/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  const body = (await jsonOrThrow(response)) as { banner: Banner }
  return body.banner
}

export async function deleteBanner(id: string): Promise<void> {
  const response = await authFetch(`/api/v1/admin/banners/${id}`, { method: 'DELETE' })
  await jsonOrThrow(response)
}
