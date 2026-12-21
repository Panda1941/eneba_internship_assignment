import { createBrowserRouter, Outlet, ScrollRestoration } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import CheckoutHeader from './components/layout/CheckoutHeader'
import SiteFooter from './components/layout/SiteFooter'
import SiteHeader from './components/layout/SiteHeader'
import CartPage from './pages/cart/CartPage'
import HomePage from './pages/home/HomePage'
import NotFoundPage from './pages/not-found/NotFoundPage'
import ProductPage from './pages/product/ProductPage'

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

const router = createBrowserRouter([
  {
    element: <StoreLayout />,
    children: [
      { path: '/', element: <HomePage /> },
      { path: '/products/:slug', element: <ProductPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
  {
    element: <CheckoutLayout />,
    children: [{ path: '/cart', element: <CartPage /> }],
  },
])

function App() {
  return <RouterProvider router={router} />
}

export default App
