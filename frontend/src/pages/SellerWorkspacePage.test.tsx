import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SellerWorkspacePage } from './SellerWorkspacePage';
import * as sellerAdminApi from '../services/sellerAdminApi';
import type {
  SellerDashboardDto,
  SellerProductDto,
  SellerProfileDto,
} from '../services/sellerAdminApi';

const pushToastMock = vi.fn();

vi.mock('../context/useMarketplace', () => ({
  useMarketplace: () => ({
    authToken: 'seller-test-token',
    session: { role: 'seller_approved', name: 'Studio Maker', email: 'maker@nexcart.demo' },
    currency: 'USD',
    setCurrency: vi.fn(),
    cartItems: [],
    cartCount: 0,
    cartSubtotalUsd: 0,
    cartNotices: [],
    dismissCartNotice: vi.fn(),
    updateCartQuantity: vi.fn(),
    removeFromCart: vi.fn(),
    clearCart: vi.fn(),
    notifications: [],
    unreadNotificationCount: 0,
    markNotificationRead: vi.fn(),
    markAllNotificationsRead: vi.fn(),
    toasts: [],
    dismissToast: vi.fn(),
    pushToast: pushToastMock,
    formatPrice: (usd: number) => `$${usd.toFixed(2)}`,
    switchDemoRole: vi.fn(),
    authModalOpen: false,
    openAuthModal: vi.fn(),
    closeAuthModal: vi.fn(),
    signOut: vi.fn(),
  }),
}));

vi.mock('../services/sellerAdminApi', async () => {
  const actual = await vi.importActual<typeof import('../services/sellerAdminApi')>(
    '../services/sellerAdminApi'
  );
  return {
    ...actual,
    fetchMySellerApplication: vi.fn(),
    fetchSellerDashboard: vi.fn(),
    fetchSellerProducts: vi.fn(),
    fetchSellerOrders: vi.fn(),
    createSellerProduct: vi.fn(),
    updateSellerProduct: vi.fn(),
    updateSellerOrderLineStatus: vi.fn(),
    uploadSellerProductImage: vi.fn(),
  };
});

const APPROVED_APP: SellerProfileDto = {
  _id: 'sp-1',
  userId: 'u-1',
  storeName: 'Klang Studio',
  specialty: 'Audio & Desk',
  location: 'Portland, OR',
  status: 'approved',
  createdAt: '2026-01-01T00:00:00.000Z',
};

const DASHBOARD: SellerDashboardDto = {
  sellerProfile: APPROVED_APP,
  metrics: {
    totalProducts: 1,
    activeProducts: 1,
    totalStockUnits: 12,
    lowStockCount: 0,
    assignedOrders: 0,
    assignedOrderLines: 0,
    demoRevenueUsd: 0,
  },
};

const SAMPLE_PRODUCT: SellerProductDto = {
  _id: 'prod-1',
  slug: 'studio-desk-lamp',
  title: 'Studio Desk Lamp',
  sellerName: 'Klang Studio',
  categorySlug: 'electronics-tech',
  priceUsd: 149,
  stock: 12,
  visualKind: 'lamp',
  visualTag: 'LIGHT',
  imageUrl: '/uploads/products/lamp.png',
  galleryUrls: [],
  variants: ['Matte Black'],
  shippingNote: 'Ships in 2 days',
  status: 'active',
  description: 'Architectural aluminum task lamp.',
};

function renderPage() {
  return render(
    <MemoryRouter>
      <SellerWorkspacePage />
    </MemoryRouter>
  );
}

describe('SellerWorkspacePage — Product Media & Editing', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(sellerAdminApi.fetchMySellerApplication).mockResolvedValue(APPROVED_APP);
    vi.mocked(sellerAdminApi.fetchSellerDashboard).mockResolvedValue(DASHBOARD);
    vi.mocked(sellerAdminApi.fetchSellerProducts).mockResolvedValue([SAMPLE_PRODUCT]);
    vi.mocked(sellerAdminApi.fetchSellerOrders).mockResolvedValue([]);
  });

  it('renders seller product list and supports empty and error states', async () => {
    renderPage();
    expect(await screen.findByText('Studio Desk Lamp')).toBeInTheDocument();
    expect(screen.getByText(/\$149\.00/)).toBeInTheDocument();
    cleanup();

    vi.mocked(sellerAdminApi.fetchSellerProducts).mockResolvedValueOnce([]);
    renderPage();
    expect(await screen.findByText('No products published yet')).toBeInTheDocument();
    cleanup();

    vi.mocked(sellerAdminApi.fetchMySellerApplication).mockRejectedValueOnce(
      new Error('Network unavailable')
    );
    renderPage();
    expect(await screen.findByRole('button', { name: /retry/i })).toBeInTheDocument();
  });

  it('validates create product form and submits a new product with uploaded image', async () => {
    vi.mocked(sellerAdminApi.uploadSellerProductImage).mockResolvedValue({
      imageUrl: '/uploads/products/new-mic.png',
      mimeType: 'image/png',
      sizeBytes: 1200,
    });
    vi.mocked(sellerAdminApi.createSellerProduct).mockResolvedValue({
      ...SAMPLE_PRODUCT,
      _id: 'prod-2',
      title: 'Condenser Studio Mic',
      imageUrl: '/uploads/products/new-mic.png',
    });

    renderPage();
    await screen.findByText('Studio Desk Lamp');

    fireEvent.click(screen.getByRole('button', { name: 'Add Product' }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();

    // Validation error on short title
    fireEvent.change(screen.getByLabelText(/Product Title/i), { target: { value: 'AB' } });
    fireEvent.click(screen.getByRole('button', { name: 'Publish Product' }));
    expect(
      await screen.findByText('Product title must be between 3 and 120 characters.')
    ).toBeInTheDocument();

    // Reject unsupported file type client-side
    const fileInput = screen.getByLabelText(/Upload Primary Image/i);
    const badFile = new File(['<svg></svg>'], 'icon.svg', { type: 'image/svg+xml' });
    fireEvent.change(fileInput, { target: { files: [badFile] } });
    expect(
      await screen.findByText('Unsupported file type. Use JPEG, PNG, or WebP images only.')
    ).toBeInTheDocument();

    // Upload valid PNG and submit
    const goodFile = new File([new Uint8Array([137, 80, 78, 71])], 'mic.png', {
      type: 'image/png',
    });
    fireEvent.change(fileInput, { target: { files: [goodFile] } });
    await waitFor(() =>
      expect(sellerAdminApi.uploadSellerProductImage).toHaveBeenCalledWith(
        'seller-test-token',
        goodFile
      )
    );

    fireEvent.change(screen.getByLabelText(/Product Title/i), {
      target: { value: 'Condenser Studio Mic' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Publish Product' }));

    await waitFor(() =>
      expect(sellerAdminApi.createSellerProduct).toHaveBeenCalledWith(
        'seller-test-token',
        expect.objectContaining({
          title: 'Condenser Studio Mic',
          imageUrl: '/uploads/products/new-mic.png',
        })
      )
    );
  });

  it('edits an existing product, confirms image removal, and handles upload failure', async () => {
    vi.mocked(sellerAdminApi.uploadSellerProductImage).mockRejectedValueOnce(
      new Error('Storage unavailable')
    );
    vi.mocked(sellerAdminApi.updateSellerProduct).mockResolvedValue({
      ...SAMPLE_PRODUCT,
      priceUsd: 165,
      imageUrl: undefined,
    });

    renderPage();
    await screen.findByText('Studio Desk Lamp');

    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.getByLabelText(/Product Title/i)).toHaveValue('Studio Desk Lamp');

    // Upload failure surfaces error without faking success
    const fileInput = screen.getByLabelText(/Replace Primary Image/i);
    const pngFile = new File([new Uint8Array([137, 80, 78, 71])], 'lamp2.png', {
      type: 'image/png',
    });
    fireEvent.change(fileInput, { target: { files: [pngFile] } });
    expect(await screen.findByText('Storage unavailable')).toBeInTheDocument();

    // Confirm before removing primary image
    fireEvent.click(screen.getByRole('button', { name: /Remove Image/i }));
    expect(
      await screen.findByText('Remove primary image from this product?')
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Confirm Remove' }));

    fireEvent.change(screen.getByLabelText(/Price \(USD\)/i), { target: { value: '165' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));

    await waitFor(() =>
      expect(sellerAdminApi.updateSellerProduct).toHaveBeenCalledWith(
        'seller-test-token',
        'prod-1',
        expect.objectContaining({
          priceUsd: 165,
          imageUrl: '',
        })
      )
    );
    expect(pushToastMock).toHaveBeenCalledWith(
      expect.objectContaining({ variant: 'success', title: 'Product updated' })
    );
  });

  it('shows Mark Delivered for Shipped order lines and updates delivery status', async () => {
    vi.mocked(sellerAdminApi.fetchSellerOrders).mockResolvedValue([
      {
        id: 'ord-shipped-1',
        orderNumber: 'NC-DEMO-9001',
        createdAt: '2026-01-10T00:00:00.000Z',
        paymentMode: 'DEMO_UNPAID',
        currency: 'USD',
        orderStatus: 'Shipped',
        shippingDestination: { city: 'Portland', country: 'USA' },
        sellerSubtotalUsd: 149,
        items: [
          {
            productId: 'prod-1',
            slug: 'studio-desk-lamp',
            title: 'Studio Desk Lamp',
            unitPriceUsd: 149,
            quantity: 1,
            lineStatus: 'Shipped',
          },
        ],
      },
    ]);
    vi.mocked(sellerAdminApi.updateSellerOrderLineStatus).mockResolvedValue({
      orderId: 'ord-shipped-1',
      lineStatus: 'Delivered',
    });

    renderPage();
    const deliverBtn = await screen.findByRole('button', { name: 'Mark Delivered' });
    fireEvent.click(deliverBtn);

    await waitFor(() =>
      expect(sellerAdminApi.updateSellerOrderLineStatus).toHaveBeenCalledWith(
        'seller-test-token',
        'ord-shipped-1',
        'prod-1',
        'Delivered'
      )
    );
    expect(pushToastMock).toHaveBeenCalledWith(
      expect.objectContaining({ variant: 'success', title: 'Order line marked Delivered' })
    );
  });
});
