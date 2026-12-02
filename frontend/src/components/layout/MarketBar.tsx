import type { CurrencyCode } from '../../types/storefront';
import { CURRENCY_CONFIG } from '../../data/mockStorefront';
import { ThemeSelector } from './ThemeSelector';
import './MarketBar.css';

interface MarketBarProps {
  currency: CurrencyCode;
  onCurrencyChange: (currency: CurrencyCode) => void;
}

const CURRENCIES: CurrencyCode[] = ['USD', 'EUR', 'GBP'];

export function MarketBar({ currency, onCurrencyChange }: MarketBarProps) {
  return (
    <div className="nc-market-bar" role="region" aria-label="Marketplace currency and environment">
      <div className="nc-container nc-market-bar-inner">
        <div className="nc-market-left">
          <span className="nc-market-tagline">
            Global Commerce Marketplace &bull; Verified Independent Sellers
          </span>
          <div className="nc-currency-group" role="group" aria-label="Select currency">
            <span className="nc-currency-label">Currency:</span>
            {CURRENCIES.map((code) => {
              const active = currency === code;
              return (
                <button
                  key={code}
                  type="button"
                  className={`nc-currency-pill ${active ? 'is-active' : ''}`}
                  aria-pressed={active}
                  onClick={() => onCurrencyChange(code)}
                >
                  {CURRENCY_CONFIG[code].label}
                </button>
              );
            })}
          </div>
          <ThemeSelector />
        </div>
        <span className="nc-demo-notice">
          Verified Makers &bull; Payment Pending at Checkout (No Online Charge)
        </span>
      </div>
    </div>
  );
}
