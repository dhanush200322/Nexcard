import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';
import './Drawer.css';

export interface DrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  side?: 'left' | 'right';
  footer?: ReactNode;
  children: ReactNode;
}

export function Drawer({
  open,
  onClose,
  title,
  side = 'right',
  footer,
  children,
}: DrawerProps) {
  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="nc-ui-overlay" role="presentation" onClick={onClose}>
      <aside
        className={`nc-ui-drawer nc-ui-drawer--${side}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="nc-ui-drawer-header">
          <h2 className="nc-ui-drawer-title">{title}</h2>
          <button
            type="button"
            className="nc-ui-icon-close"
            onClick={onClose}
            aria-label={`Close ${title}`}
          >
            <X size={18} />
          </button>
        </div>
        <div className="nc-ui-drawer-body">{children}</div>
        {footer && <div className="nc-ui-drawer-footer">{footer}</div>}
      </aside>
    </div>
  );
}
