import { Suspense, lazy } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { MarketplaceProvider } from './context/MarketplaceContext';
import { ThemeProvider } from './context/ThemeContext';
import { CatalogPage } from './pages/CatalogPage';
import { HomePage } from './pages/HomePage';
import './App.css';

const ProductDetailPage = lazy(() =>
  import('./pages/ProductDetailPage').then((m) => ({ default: m.ProductDetailPage }))
);
const CartPage = lazy(() =>
  import('./pages/CartPage').then((m) => ({ default: m.CartPage }))
);
const DemoCheckoutPage = lazy(() =>
  import('./pages/DemoCheckoutPage').then((m) => ({ default: m.DemoCheckoutPage }))
);
const OrdersPage = lazy(() =>
  import('./pages/OrdersPage').then((m) => ({ default: m.OrdersPage }))
);
const SellerWorkspacePage = lazy(() =>
  import('./pages/SellerWorkspacePage').then((m) => ({ default: m.SellerWorkspacePage }))
);
const AdminWorkspacePage = lazy(() =>
  import('./pages/AdminWorkspacePage').then((m) => ({ default: m.AdminWorkspacePage }))
);
const WishlistPage = lazy(() =>
  import('./pages/WishlistPage').then((m) => ({ default: m.WishlistPage }))
);
const ForgotPasswordPage = lazy(() =>
  import('./pages/ForgotPasswordPage').then((m) => ({ default: m.ForgotPasswordPage }))
);
const ResetPasswordPage = lazy(() =>
  import('./pages/ResetPasswordPage').then((m) => ({ default: m.ResetPasswordPage }))
);
const SignInPage = lazy(() =>
  import('./pages/AuthPages').then((m) => ({ default: m.SignInPage }))
);
const SignUpPage = lazy(() =>
  import('./pages/AuthPages').then((m) => ({ default: m.SignUpPage }))
);

function RouteLoadingFallback() {
  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        minHeight: '50vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'var(--nc-page-bg)',
        color: 'var(--nc-text-secondary)',
        fontFamily: 'var(--nc-font-family)',
        fontSize: '14px',
      }}
    >
      Loading NexCart view...
    </div>
  );
}

export function App() {
  return (
    <ThemeProvider>
      <MarketplaceProvider>
        <BrowserRouter>
        <Suspense fallback={<RouteLoadingFallback />}>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/catalog" element={<CatalogPage />} />
            <Route path="/products/:slug" element={<ProductDetailPage />} />
            <Route path="/cart" element={<CartPage />} />
            <Route path="/checkout" element={<DemoCheckoutPage />} />
            <Route path="/orders" element={<OrdersPage />} />
            <Route path="/wishlist" element={<WishlistPage />} />
            <Route path="/seller" element={<SellerWorkspacePage />} />
            <Route path="/admin" element={<AdminWorkspacePage />} />
            <Route path="/login" element={<SignInPage />} />
            <Route path="/register" element={<SignUpPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route path="*" element={<HomePage />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </MarketplaceProvider>
    </ThemeProvider>
  );
}

export default App;
