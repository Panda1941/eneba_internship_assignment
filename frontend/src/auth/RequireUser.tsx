import { Navigate, Outlet, useLocation } from 'react-router'
import { useUser } from './authStore'

// Wraps routes for signed-in users. Guests go to the login page and come back after.
function RequireUser() {
  const user = useUser()
  const { pathname, search } = useLocation()

  if (!user) return <Navigate to="/login" state={{ from: pathname + search }} replace />
  // The key drops one user's data when another signs in from a different tab.
  return <Outlet key={user.id} />
}

export default RequireUser
