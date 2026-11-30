import { LockKeyhole, PackageCheck, ShieldCheck } from 'lucide-react';
import type { GuaranteeItem } from '../../types/storefront';
import './GuaranteesStrip.css';

interface GuaranteesStripProps {
  guarantees: GuaranteeItem[];
}

const ICONS = [ShieldCheck, PackageCheck, LockKeyhole];

export function GuaranteesStrip({ guarantees }: GuaranteesStripProps) {
  return (
    <section className="nc-card nc-guarantees-wrap" aria-label="Marketplace guarantees">
      <div className="nc-guarantees-head">
        <h2 className="nc-guarantees-heading">Built for clarity and verified commerce</h2>
      </div>
      <div className="nc-guarantees">
        {guarantees.map((item, idx) => {
          const Icon = ICONS[idx % ICONS.length];
          return (
            <div key={item.id} className="nc-guarantee-col">
              <span className="nc-guarantee-icon" aria-hidden="true">
                <Icon size={18} />
              </span>
              <h3 className="nc-guarantee-title">{item.title}</h3>
              <p className="nc-guarantee-desc">{item.description}</p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
