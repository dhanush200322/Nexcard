import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';
import './Modal.css';

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  footer?: ReactNode;
  children: ReactNode;
}

export function Modal({ open, onClose, title, footer, children }: ModalProps) {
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
    <div className="nc-ui-modal-backdrop" role="presentation" onClick={onClose}>
      <div
        className="nc-ui-modal"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="nc-ui-modal-header">
          <h2 className="nc-ui-modal-title">{title}</h2>
          <button
            type="button"
            className="nc-ui-icon-close"
            onClick={onClose}
            aria-label={`Close ${title}`}
          >
            <X size={18} />
          </button>
        </div>
        <div className="nc-ui-modal-body">{children}</div>
        {footer && <div className="nc-ui-modal-footer">{footer}</div>}
      </div>
    </div>
  );
}
