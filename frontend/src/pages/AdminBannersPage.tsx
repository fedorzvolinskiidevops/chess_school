import { useCallback, useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { currentUser } from '../auth'
import { createBanner, deleteBanner, fetchBanners, updateBanner } from '../bannerApi'
import type { Banner } from '../bannerApi'

interface BannerForm {
  title: string
  image_url: string
  target_url: string
  weight: string
  is_active: boolean
}

const emptyForm: BannerForm = { title: '', image_url: '', target_url: '', weight: '1', is_active: true }

export function AdminBannersPage() {
  const [user] = useState(currentUser())
  const [banners, setBanners] = useState<Banner[]>([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [form, setForm] = useState<BannerForm>(emptyForm)
  const [editingId, setEditingId] = useState('')
  const [saved, setSaved] = useState('')

  const reload = useCallback(() => {
    fetchBanners()
      .then((list) => {
        setBanners(list)
        setError('')
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : 'unknown error'))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    reload()
  }, [reload])

  if (!user || user.role !== 'admin') {
    return <Navigate to="/admin/login" replace />
  }

  function startEdit(b: Banner) {
    setEditingId(b.id)
    setForm({
      title: b.title,
      image_url: b.image_url,
      target_url: b.target_url,
      weight: String(b.weight),
      is_active: b.is_active,
    })
    setSaved('')
  }

  function resetForm() {
    setEditingId('')
    setForm(emptyForm)
    setSaved('')
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    setError('')
    setSaved('')
    const payload = {
      title: form.title,
      image_url: form.image_url,
      target_url: form.target_url,
      weight: Number(form.weight),
      is_active: form.is_active,
    }
    try {
      if (editingId) {
        await updateBanner(editingId, payload)
        setSaved('Сохранено')
      } else {
        await createBanner(payload)
        setSaved('Баннер создан')
        resetForm()
      }
      reload()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Не удалось сохранить баннер')
    }
  }

  async function handleDelete(b: Banner) {
    if (!window.confirm(`Удалить баннер «${b.title}»?`)) return
    try {
      await deleteBanner(b.id)
      if (editingId === b.id) resetForm()
      reload()
    } catch (err: unknown) {
      window.alert(err instanceof Error ? err.message : 'Не удалось удалить баннер')
    }
  }

  return (
    <section className="admin-main">
      <p className="breadcrumbs">
        <Link to="/admin">← Админка</Link>
      </p>
      <h1>Рекламные баннеры</h1>
      {error && <p className="state state-error">{error}</p>}
      {loading ? (
        <p className="state">Загрузка…</p>
      ) : banners.length === 0 ? (
        <p className="state">Баннеров пока нет</p>
      ) : (
        <table className="admin-table">
          <thead>
            <tr>
              <th>Название</th>
              <th>Вес</th>
              <th>Показы</th>
              <th>Клики</th>
              <th>CTR</th>
              <th>Статус</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {banners.map((b) => {
              const ctr = b.impressions > 0 ? `${((b.clicks / b.impressions) * 100).toFixed(1)}%` : '—'
              return (
                <tr key={b.id}>
                  <td>{b.title}</td>
                  <td>{b.weight}</td>
                  <td>{b.impressions}</td>
                  <td>{b.clicks}</td>
                  <td>{ctr}</td>
                  <td>
                    <span className={`badge ${b.is_active ? 'badge-live' : 'badge-draft'}`}>
                      {b.is_active ? 'активен' : 'выключен'}
                    </span>
                  </td>
                  <td>
                    <span className="admin-lesson-actions">
                      <button type="button" className="admin-link" onClick={() => startEdit(b)}>
                        Изменить
                      </button>
                      <button
                        type="button"
                        className="admin-link admin-link-danger"
                        onClick={() => void handleDelete(b)}
                      >
                        Удалить
                      </button>
                    </span>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}

      <h2>{editingId ? 'Изменить баннер' : 'Новый баннер'}</h2>
      <form onSubmit={(e) => void handleSubmit(e)} className="admin-form admin-card">
        <label>
          Название
          <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
        </label>
        <label>
          URL картинки
          <input
            type="url"
            value={form.image_url}
            onChange={(e) => setForm({ ...form, image_url: e.target.value })}
            placeholder="https://example.com/banner.png"
            required
          />
        </label>
        <label>
          URL перехода
          <input
            type="url"
            value={form.target_url}
            onChange={(e) => setForm({ ...form, target_url: e.target.value })}
            placeholder="https://example.com"
            required
          />
        </label>
        <label>
          Вес (1–100, влияет на частоту показа)
          <input
            type="number"
            min={1}
            max={100}
            value={form.weight}
            onChange={(e) => setForm({ ...form, weight: e.target.value })}
            required
          />
        </label>
        <label className="admin-check">
          <input
            type="checkbox"
            checked={form.is_active}
            onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
          />
          Активен
        </label>
        <div className="admin-actions">
          <button type="submit">{editingId ? 'Сохранить' : 'Создать'}</button>
          {editingId && (
            <button type="button" className="admin-button" onClick={resetForm}>
              Отменить
            </button>
          )}
          {saved && <span className="admin-saved">{saved}</span>}
        </div>
      </form>
    </section>
  )
}
