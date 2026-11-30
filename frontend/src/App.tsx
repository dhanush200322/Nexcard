import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { MarketplaceProvider } from './context/MarketplaceContext';
import { AdminWorkspacePage } from './pages/AdminWorkspacePage';
import { CartPage } from './pages/CartPage';
import { CatalogPage } from './pages/CatalogPage';
import { DemoCheckoutPage } from './pages/DemoCheckoutPage';
import { HomePage } from './pages/HomePage';
import { OrdersPage } from './pages/OrdersPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { SellerWorkspacePage } from './pages/SellerWorkspacePage';
import './App.css';

export function App() {
  return (
    <MarketplaceProvider>
      <BrowserRouter
        future={{
          v7_startTransition: true,
          v7_relativeSplatPath: true,
        }}
      >
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/catalog" element={<CatalogPage />} />
          <Route path="/products/:slug" element={<ProductDetailPage />} />
          <Route path="/cart" element={<CartPage />} />
          <Route path="/checkout" element={<DemoCheckoutPage />} />
          <Route path="/orders" element={<OrdersPage />} />
          <Route path="/seller" element={<SellerWorkspacePage />} />
          <Route path="/admin" element={<AdminWorkspacePage />} />
          <Route path="*" element={<HomePage />} />
        </Routes>
      </BrowserRouter>
    </MarketplaceProvider>
  );
}

export default App;
