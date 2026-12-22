import { createBrowserRouter, Outlet, ScrollRestoration } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import CheckoutHeader from './components/layout/CheckoutHeader'
import SiteFooter from './components/layout/SiteFooter'
import SiteHeader from './components/layout/SiteHeader'
import AuthPage from './pages/auth/AuthPage'
import CartPage from './pages/cart/CartPage'
import HomePage from './pages/home/HomePage'
import NotFoundPage from './pages/not-found/NotFoundPage'
import ProductPage from './pages/product/ProductPage'
import StorePage from './pages/store/StorePage'

function StoreLayout() {
  return (
    <>
      <SiteHeader />
      <Outlet />
      <SiteFooter />
      <ScrollRestoration />
    </>
  )
}

// From the cart on, the header shows the purchase steps instead of search and
// categories, as on eneba.com.
function CheckoutLayout() {
  return (
    <>
      <CheckoutHeader />
      <Outlet />
      <SiteFooter />
      <ScrollRestoration />
    </>
  )
}

// The login and sign-up pages have no site header or footer, as on eneba.com.
function AuthLayout() {
  return (
    <>
      <Outlet />
      <ScrollRestoration />
    </>
  )
}

const router = createBrowserRouter([
  {
    element: <StoreLayout />,
    children: [
      { path: '/', element: <HomePage /> },
      { path: '/store', element: <StorePage /> },
      { path: '/products/:slug', element: <ProductPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
  {
    element: <CheckoutLayout />,
    children: [{ path: '/cart', element: <CartPage /> }],
  },
  {
    element: <AuthLayout />,
    children: [
      { path: '/login', element: <AuthPage mode="login" /> },
      { path: '/register', element: <AuthPage mode="register" /> },
    ],
  },
])

function App() {
  return <RouterProvider router={router} />
}

export default App
