import { Outlet } from 'react-router-dom'
import { SiteNav } from '../components/SiteNav'

export function PublicLayout() {
  return (
    <>
      <SiteNav />
      <Outlet />
    </>
  )
}
