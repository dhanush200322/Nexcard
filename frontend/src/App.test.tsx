import { act, fireEvent, render, screen } from '@testing-library/react';
import { App } from './App';

describe('NexCart Storefront (SCR-01 & SCR-11)', () => {
  beforeEach(() => {
    window.history.pushState({}, '', '/');
  });

  it('renders core storefront sections, product imagery, and demo cart state', () => {
    render(<App />);

    expect(
      screen.getByRole('heading', { name: /curated goods from verified independent sellers/i })
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /shop by category/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /featured products/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /new arrivals & studio drops/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /verified makers & studios/i })).toBeInTheDocument();
    expect(screen.getByText('Shopping Cart (2)')).toBeInTheDocument();
    expect(
      screen.getAllByText(/no online charge/i).length
    ).toBeGreaterThanOrEqual(1);

    const headphonesImg = screen.getAllByAltText('Studio Wireless Headphones')[0];
    expect(headphonesImg).toHaveAttribute('src', '/images/products/prod-01-headphones.png');
    expect(
      screen.getByRole('link', { name: /studio wireless headphones showcase/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /ceramic pour-over set showcase/i })
    ).toBeInTheDocument();
  });

  it('switches marketplace currency between USD, EUR, and GBP', () => {
    render(<App />);

    expect(screen.getAllByText('$249.00').length).toBeGreaterThanOrEqual(1);

    fireEvent.click(screen.getByRole('button', { name: /EUR €/i }));
    expect(screen.getAllByText('€229.08').length).toBeGreaterThanOrEqual(1);

    fireEvent.click(screen.getByRole('button', { name: /GBP £/i }));
    expect(screen.getAllByText('£196.71').length).toBeGreaterThanOrEqual(1);
  });

  it('shows inline validation for 1-char search and empty state reset for unmatched queries', () => {
    render(<App />);

    const searchInput = screen.getByPlaceholderText(/search products, categories, or verified sellers/i);
    const searchBtn = screen.getByRole('button', { name: /^search$/i });

    fireEvent.change(searchInput, { target: { value: 'a' } });
    fireEvent.click(searchBtn);
    expect(screen.getByRole('alert')).toHaveTextContent(/enter at least 2 characters/i);

    fireEvent.change(searchInput, { target: { value: 'nonexistent-item-xyz' } });
    fireEvent.click(searchBtn);
    expect(screen.getByText(/no matching products found/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /reset filters/i }));
    expect(
      screen.getByRole('heading', { name: 'Studio Wireless Headphones' })
    ).toBeInTheDocument();
  });

  it('adds a product to the demo cart, displays success feedback, and opens the Demo Cart drawer', () => {
    vi.useFakeTimers();
    render(<App />);

    const addButtons = screen.getAllByRole('button', { name: /add to cart/i });
    fireEvent.click(addButtons[0]);

    expect(screen.getByText(/adding to cart/i)).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(200);
    });

    expect(screen.getByText('Shopping Cart (3)')).toBeInTheDocument();
    expect(screen.getByText(/added to shopping cart/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /shopping cart with 3 items/i }));
    expect(screen.getByRole('dialog', { name: /shopping cart \(3\)/i })).toBeInTheDocument();
    expect(screen.getByText(/online payment is inactive/i)).toBeInTheDocument();

    vi.useRealTimers();
  });

  it('expands new arrivals and gracefully falls back when walnut riser image fails', () => {
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: /view all 8 arrivals/i }));
    const walnutImg = screen.getByAltText('Solid Walnut Monitor Riser');
    fireEvent.error(walnutImg);

    expect(screen.getByRole('img', { name: 'Solid Walnut Monitor Riser' })).toBeInTheDocument();
  });

  it('renders SCR-11 loading and error states with retry recovery', () => {
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: /^loading$/i }));
    expect(screen.getByLabelText(/loading featured products/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /^error$/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/unable to load featured products/i);

    fireEvent.click(screen.getByRole('button', { name: /retry request/i }));
    expect(
      screen.getByRole('heading', { name: 'Studio Wireless Headphones' })
    ).toBeInTheDocument();
  });

  it('applies subtle scrolled header elevation and visible reveal sections', () => {
    render(<App />);

    const header = document.querySelector('header.nc-header');
    expect(header).not.toHaveClass('is-scrolled');

    Object.defineProperty(window, 'scrollY', { value: 48, writable: true, configurable: true });
    fireEvent.scroll(window);
    expect(header).toHaveClass('is-scrolled');

    Object.defineProperty(window, 'scrollY', { value: 0, writable: true, configurable: true });
    fireEvent.scroll(window);
    expect(header).not.toHaveClass('is-scrolled');

    const revealEls = document.querySelectorAll('.nc-reveal');
    expect(revealEls.length).toBeGreaterThan(0);
    revealEls.forEach((el) => expect(el).toHaveClass('is-visible'));
  });
});
