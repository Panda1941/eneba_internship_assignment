import { createBrowserRouter, Outlet, ScrollRestoration } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import RequireUser from './auth/RequireUser'
import CheckoutHeader, { type CheckoutStep } from './components/layout/CheckoutHeader'
import SiteFooter from './components/layout/SiteFooter'
import SiteHeader from './components/layout/SiteHeader'
import AuthPage from './pages/auth/AuthPage'
import CartPage from './pages/cart/CartPage'
import CheckoutPage from './pages/checkout/CheckoutPage'
import HomePage from './pages/home/HomePage'
import NotFoundPage from './pages/not-found/NotFoundPage'
import CheckoutSuccessPage from './pages/orders/CheckoutSuccessPage'
import OrderPage from './pages/orders/OrderPage'
import OrdersPage from './pages/orders/OrdersPage'
import ProductPage from './pages/product/ProductPage'
import StorePage from './pages/store/StorePage'
import WishlistPage from './pages/wishlist/WishlistPage'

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
function CheckoutLayout({ step }: { step: CheckoutStep }) {
  return (
    <>
      <CheckoutHeader current={step} />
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
      {
        element: <RequireUser />,
        children: [
          { path: '/orders', element: <OrdersPage /> },
          { path: '/orders/:id', element: <OrderPage /> },
          { path: '/wishlist', element: <WishlistPage /> },
        ],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
  {
    element: <CheckoutLayout step={0} />,
    children: [{ path: '/cart', element: <CartPage /> }],
  },
  {
    element: <RequireUser />,
    children: [
      {
        element: <CheckoutLayout step={1} />,
        children: [{ path: '/checkout', element: <CheckoutPage /> }],
      },
      {
        element: <CheckoutLayout step={2} />,
        children: [{ path: '/checkout/success', element: <CheckoutSuccessPage /> }],
      },
    ],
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
