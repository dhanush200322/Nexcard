import { Link } from 'react-router-dom';
import { Badge } from '../ui';
import './Footer.css';

interface FooterProps {
  onSelectCategory?: (slug: string) => void;
}

export function Footer({ onSelectCategory }: FooterProps) {
  return (
    <footer className="nc-footer">
      <div className="nc-container nc-footer-grid">
        <div className="nc-footer-brand-col">
          <div className="nc-footer-brand">
            <span className="nc-footer-logo" aria-hidden="true">
              N
            </span>
            <span className="nc-footer-brand-name">NexCart</span>
          </div>
          <p className="nc-footer-tagline">
            Global Commerce Marketplace connecting independent studios and verified
            makers with transparent stock and multi-currency catalogs.
          </p>
          <Badge variant="brand">MVP v1.3 &bull; Demo Mode Only</Badge>
        </div>

        <div className="nc-footer-col">
          <h3 className="nc-footer-heading">Marketplace</h3>
          <ul className="nc-footer-list">
            <li>
              {onSelectCategory ? (
                <button type="button" onClick={() => onSelectCategory('all')}>
                  All Categories
                </button>
              ) : (
                <Link to="/catalog">All Categories</Link>
              )}
            </li>
            <li>
              <Link to="/catalog?category=audio-studio">Audio &amp; Studio</Link>
            </li>
            <li>
              <Link to="/catalog?category=electronics-tech">Electronics &amp; Tech</Link>
            </li>
            <li>
              <Link to="/catalog?category=home-living">Home &amp; Living</Link>
            </li>
            <li>
              <Link to="/catalog?category=workstation-gear">Workstation Gear</Link>
            </li>
          </ul>
        </div>

        <div className="nc-footer-col">
          <h3 className="nc-footer-heading">Customer Experience</h3>
          <ul className="nc-footer-list">
            <li>
              <Link to="/catalog">Full Product Catalog</Link>
            </li>
            <li>
              <Link to="/products/studio-wireless-headphones">Featured Product Detail</Link>
            </li>
            <li>
              <Link to="/cart">Demo Cart</Link>
            </li>
            <li>
              <Link to="/orders">Order Tracking</Link>
            </li>
            <li>
              <Link to="/">Storefront Home</Link>
            </li>
          </ul>
        </div>

        <div className="nc-footer-col">
          <h3 className="nc-footer-heading">Sellers &amp; Trust</h3>
          <ul className="nc-footer-list">
            <li>
              <Link to="/catalog?seller=Nordic+Desk">Verified Makers</Link>
            </li>
            <li>
              <span>Live Payments Disabled (Demo)</span>
            </li>
            <li>
              <span>Server-Validated Totals</span>
            </li>
          </ul>
        </div>
      </div>

      <div className="nc-container nc-footer-bottom">
        <p className="nc-footer-copy">
          NexCart &bull; Global Commerce Marketplace &bull; MVP v1.3
        </p>
        <p className="nc-footer-meta">
          USD / EUR / GBP Multi-Currency Preview &bull; Unpaid Demo Environment
        </p>
      </div>
    </footer>
  );
}
