import { CheckCircle2, LockKeyhole, ShieldAlert } from 'lucide-react';
import { useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { StorefrontShell } from '../components/layout/StorefrontShell';
import { EmptyState } from '../components/states/SystemStates';
import { OrderSummaryPanel } from '../components/storefront/OrderSummaryPanel';
import { Badge, Button, Card, FallbackImage, Input, Select } from '../components/ui';
import { useMarketplace } from '../context/useMarketplace';
import { formatMoney } from '../data/mockStorefront';
import type { DemoOrder } from '../types/marketplace';
import './DemoCheckoutPage.css';

type CheckoutStep = 'details' | 'review' | 'confirmation';

interface CheckoutFormState {
  fullName: string;
  email: string;
  street: string;
  city: string;
  postalCode: string;
  country: string;
}

type CheckoutErrors = Partial<Record<keyof CheckoutFormState, string>>;

const COUNTRY_OPTIONS = [
  { value: 'United States', label: 'United States' },
  { value: 'United Kingdom', label: 'United Kingdom' },
  { value: 'Germany', label: 'Germany' },
  { value: 'Denmark', label: 'Denmark' },
  { value: 'Japan', label: 'Japan' },
  { value: 'India', label: 'India' },
];

export function DemoCheckoutPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const isBuyNowMode = searchParams.get('mode') === 'buy-now';
  const {
    cartItems,
    cartCount,
    cartSubtotalUsd,
    buyNowItem,
    currency,
    session,
    authToken,
    placeDemoOrder,
    placeDemoOrderRemote,
    pushToast,
  } = useMarketplace();

  const checkoutItems = isBuyNowMode ? (buyNowItem ? [buyNowItem] : []) : cartItems;
  const checkoutCount = isBuyNowMode
    ? buyNowItem?.quantity ?? 0
    : cartCount;
  const checkoutSubtotalUsd = isBuyNowMode
    ? buyNowItem
      ? buyNowItem.unitPriceUsd * buyNowItem.quantity
      : 0
    : cartSubtotalUsd;
  const directItemPayload =
    isBuyNowMode && buyNowItem
      ? {
          productId: buyNowItem.productId,
          quantity: buyNowItem.quantity,
          ...(buyNowItem.variant ? { variant: buyNowItem.variant } : {}),
        }
      : undefined;

  const [step, setStep] = useState<CheckoutStep>('details');
  const [submitting, setSubmitting] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<DemoOrder | null>(null);
  const idempotencyKeyRef = useRef<string | null>(null);

  function getAttemptIdempotencyKey(): string {
    if (!idempotencyKeyRef.current) {
      idempotencyKeyRef.current =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `idem-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    }
    return idempotencyKeyRef.current;
  }

  const [form, setForm] = useState<CheckoutFormState>({
    fullName: session.role !== 'guest' ? session.name : '',
    email: session.email || '',
    street: '',
    city: '',
    postalCode: '',
    country: 'United States',
  });
  const [errors, setErrors] = useState<CheckoutErrors>({});

  function updateField<K extends keyof CheckoutFormState>(key: K, value: CheckoutFormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) {
      setErrors((prev) => ({ ...prev, [key]: undefined }));
    }
  }

  function validateForm(): boolean {
    const nextErrors: CheckoutErrors = {};
    if (form.fullName.trim().length < 2) {
      nextErrors.fullName = 'Enter a full name (at least 2 characters).';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      nextErrors.email = 'Enter a valid email address for order updates.';
    }
    if (form.street.trim().length < 5) {
      nextErrors.street = 'Enter a street address (at least 5 characters).';
    }
    if (form.city.trim().length < 2) {
      nextErrors.city = 'Enter a valid city name.';
    }
    if (form.postalCode.trim().length < 3) {
      nextErrors.postalCode = 'Enter a valid postal / ZIP code.';
    }
    if (!form.country.trim()) {
      nextErrors.country = 'Select a destination country.';
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  }

  function handleReviewSubmit(e: FormEvent) {
    e.preventDefault();
    if (validateForm()) {
      setStep('review');
    }
  }

  function handlePlaceDemoOrder() {
    if (submitting || checkoutItems.length === 0) return;
    setSubmitting(true);

    if (authToken) {
      const attemptKey = getAttemptIdempotencyKey();
      void placeDemoOrderRemote(
        {
          fullName: form.fullName.trim(),
          email: form.email.trim(),
          street: form.street.trim(),
          city: form.city.trim(),
          postalCode: form.postalCode.trim(),
          country: form.country.trim(),
        },
        attemptKey,
        directItemPayload
      )
        .then((order) => {
          setSubmitting(false);
          if (order) {
            idempotencyKeyRef.current = null;
            setConfirmedOrder(order);
            setStep('confirmation');
          }
        })
        .catch((err: unknown) => {
          setSubmitting(false);
          pushToast({
            variant: 'error',
            title: 'Could not place order',
            message: err instanceof Error ? err.message : 'Checkout request failed',
          });
        });
      return;
    }

    window.setTimeout(() => {
      const order = placeDemoOrder(
        {
          fullName: form.fullName.trim(),
          street: form.street.trim(),
          city: form.city.trim(),
          country: form.country.trim(),
        },
        directItemPayload
      );
      setSubmitting(false);
      if (order) {
        setConfirmedOrder(order);
        setStep('confirmation');
      }
    }, 200);
  }

  const activeItems = step === 'confirmation' && confirmedOrder ? confirmedOrder.items : checkoutItems;
  const activeTotalUsd =
    step === 'confirmation' && confirmedOrder ? confirmedOrder.totalUsd : checkoutSubtotalUsd;

  return (
    <StorefrontShell
      onSearchSubmit={(q) => navigate(q ? `/catalog?q=${encodeURIComponent(q)}` : '/catalog')}
      onSelectCategory={(cat) =>
        navigate(cat === 'all' ? '/catalog' : `/catalog?category=${cat}`)
      }
      showCategoryNav={false}
    >
      <nav className="nc-breadcrumbs" aria-label="Breadcrumb">
        <Link to="/">Home</Link>
        <span aria-hidden="true">/</span>
        <Link to="/cart">Shopping Cart</Link>
        <span aria-hidden="true">/</span>
        <span>Checkout</span>
      </nav>

      <header className="nc-checkout-header nc-catalog-enter">
        <div>
          <span className="nc-section-eyebrow">Checkout — No Online Payment Collected</span>
          <h1 className="nc-catalog-title">
            {step === 'details' && 'Checkout Details'}
            {step === 'review' && 'Review Your Order'}
            {step === 'confirmation' && 'Order Confirmed'}
          </h1>
          <p className="nc-catalog-count">
            Online card processing is currently inactive. Orders record locked purchase-time pricing without charge.
          </p>
        </div>

        <ol className="nc-checkout-steps" aria-label="Checkout progress">
          <li className={`nc-step-pill ${step === 'details' ? 'is-active' : 'is-complete'}`}>
            <span>1. Details</span>
          </li>
          <li
            className={`nc-step-pill ${
              step === 'review' ? 'is-active' : step === 'confirmation' ? 'is-complete' : ''
            }`}
          >
            <span>2. Review</span>
          </li>
          <li className={`nc-step-pill ${step === 'confirmation' ? 'is-active' : ''}`}>
            <span>3. Confirmation</span>
          </li>
        </ol>
      </header>

      {step !== 'confirmation' && checkoutItems.length === 0 ? (
        <EmptyState
          title={isBuyNowMode ? 'No Buy Now item selected' : 'Your Shopping Cart is empty'}
          description={
            isBuyNowMode
              ? 'Select a product and click Buy Now to start express checkout.'
              : 'Add curated items before starting checkout.'
          }
          actionLabel="Continue Shopping"
          onReset={() => navigate('/catalog')}
        />
      ) : (
        <div className="nc-checkout-layout">
          <div className="nc-checkout-main">
            {step === 'details' && (
              <Card padding="lg">
                <form className="nc-checkout-form" onSubmit={handleReviewSubmit} noValidate>
                  <div className="nc-checkout-section-head">
                    <h2 className="nc-summary-title">Contact &amp; Shipping Address</h2>
                    <Badge variant="info">Payment Pending</Badge>
                  </div>

                  <div className="nc-form-grid">
                    <Input
                      label="Full Name"
                      placeholder="Aarav Mehta"
                      value={form.fullName}
                      error={errors.fullName}
                      onChange={(e) => updateField('fullName', e.target.value)}
                    />
                    <Input
                      label="Email Address"
                      type="email"
                      placeholder="alex@example.com"
                      value={form.email}
                      error={errors.email}
                      onChange={(e) => updateField('email', e.target.value)}
                    />
                  </div>

                  <Input
                    label="Street Address"
                    placeholder="420 Market Street, Suite 4B"
                    value={form.street}
                    error={errors.street}
                    onChange={(e) => updateField('street', e.target.value)}
                  />

                  <div className="nc-form-grid nc-form-grid--3">
                    <Input
                      label="City"
                      placeholder="San Francisco"
                      value={form.city}
                      error={errors.city}
                      onChange={(e) => updateField('city', e.target.value)}
                    />
                    <Input
                      label="Postal Code"
                      placeholder="94105"
                      value={form.postalCode}
                      error={errors.postalCode}
                      onChange={(e) => updateField('postalCode', e.target.value)}
                    />
                    <Select
                      label="Country"
                      value={form.country}
                      options={COUNTRY_OPTIONS}
                      error={errors.country}
                      onChange={(e) => updateField('country', e.target.value)}
                    />
                  </div>

                  <div className="nc-checkout-demo-box">
                    <ShieldAlert size={16} aria-hidden="true" />
                    <div>
                      <strong>Online Payment Collection Inactive</strong>
                      <p>
                        No card details are collected. Submitting places an order recorded as{' '}
                        <strong>Payment Pending</strong> with zero online charge.
                      </p>
                    </div>
                  </div>

                  <div className="nc-checkout-actions">
                    <Button variant="secondary" onClick={() => navigate('/cart')}>
                      Back to Shopping Cart
                    </Button>
                    <Button type="submit" variant="primary" size="lg">
                      Review Order &rarr;
                    </Button>
                  </div>
                </form>
              </Card>
            )}

            {step === 'review' && (
              <Card padding="lg" className="nc-review-card">
                <div className="nc-checkout-section-head">
                  <h2 className="nc-summary-title">Final Order Review</h2>
                  <Badge variant="info">Payment Pending</Badge>
                </div>

                <div className="nc-review-address-box">
                  <div>
                    <span className="nc-pdp-seller-eyebrow">SHIPPING TO</span>
                    <p className="nc-review-name">
                      {form.fullName} &bull; {form.email}
                    </p>
                    <p className="nc-review-address">
                      {form.street}, {form.city} {form.postalCode}, {form.country}
                    </p>
                  </div>
                  <Button variant="secondary" size="sm" onClick={() => setStep('details')}>
                    Edit Details
                  </Button>
                </div>

                <ul className="nc-review-items">
                  {checkoutItems.map((item) => (
                    <li
                      key={`${item.productId}-${item.variant ?? 'default'}`}
                      className="nc-review-item-row"
                    >
                      <FallbackImage src={item.imageUrl} alt={item.title} compact />
                      <div className="nc-order-item-info">
                        <strong>{item.title}</strong>
                        <span>
                          {item.sellerName} &bull; Qty {item.quantity}
                          {item.variant ? ` • ${item.variant}` : ''}
                        </span>
                      </div>
                      <strong>
                        {formatMoney(item.unitPriceUsd * item.quantity, currency)}
                      </strong>
                    </li>
                  ))}
                </ul>

                <div className="nc-checkout-demo-box">
                  <LockKeyhole size={16} aria-hidden="true" />
                  <div>
                    <strong>Duplicate-Submit Guard Active</strong>
                    <p>
                      Placing this order saves a locked purchase-time pricing and shipping snapshot
                      with zero online charge.
                    </p>
                  </div>
                </div>

                <div className="nc-checkout-actions">
                  <Button variant="secondary" onClick={() => setStep('details')}>
                    &larr; Edit Shipping
                  </Button>
                  <Button
                    variant="primary"
                    size="lg"
                    loading={submitting}
                    onClick={handlePlaceDemoOrder}
                  >
                    {submitting ? 'Submitting Order...' : 'Submit Order (No Charge)'}
                  </Button>
                </div>
              </Card>
            )}

            {step === 'confirmation' && confirmedOrder && (
              <Card padding="lg" className="nc-confirm-card">
                <div className="nc-confirm-banner" role="status" aria-live="polite">
                  <span className="nc-confirm-icon" aria-hidden="true">
                    <CheckCircle2 size={24} />
                  </span>
                  <div>
                    <div className="nc-confirm-badges">
                      <Badge variant="success" dot>
                        Order Placed
                      </Badge>
                      <Badge variant="info">Payment Pending</Badge>
                    </div>
                    <h2 className="nc-confirm-title">
                      Thank you — Order {confirmedOrder.orderNumber} is confirmed
                    </h2>
                    <p className="nc-confirm-copy">
                      Saved with locked pricing for {confirmedOrder.shippingAddress.fullName} (
                      {confirmedOrder.shippingAddress.city},{' '}
                      {confirmedOrder.shippingAddress.country}). Payment status is Pending — no online charge was collected.
                    </p>
                  </div>
                </div>

                <ul className="nc-review-items">
                  {confirmedOrder.items.map((item) => (
                    <li key={item.productId} className="nc-review-item-row">
                      <FallbackImage src={item.imageUrl} alt={item.title} compact />
                      <div className="nc-order-item-info">
                        <strong>{item.title}</strong>
                        <span>
                          {item.sellerName} &bull; Qty {item.quantity}
                          {item.variant ? ` • ${item.variant}` : ''}
                        </span>
                      </div>
                      <strong>
                        {formatMoney(item.unitPriceUsd * item.quantity, currency)}
                      </strong>
                    </li>
                  ))}
                </ul>

                <div className="nc-checkout-actions">
                  <Button variant="primary" size="lg" onClick={() => navigate('/orders')}>
                    View Order History
                  </Button>
                  <Button variant="secondary" size="lg" onClick={() => navigate('/catalog')}>
                    Continue Shopping
                  </Button>
                </div>
              </Card>
            )}
          </div>

          <aside className="nc-cart-summary-col" aria-label="Checkout summary">
            <OrderSummaryPanel
              items={activeItems}
              totalCount={
                step === 'confirmation' && confirmedOrder
                  ? confirmedOrder.items.reduce((s, i) => s + i.quantity, 0)
                  : checkoutCount
              }
              subtotalUsd={activeTotalUsd}
              shippingUsd={0}
              totalUsd={activeTotalUsd}
              currency={currency}
              isBuyNowMode={isBuyNowMode}
            />
          </aside>
        </div>
      )}
    </StorefrontShell>
  );
}
