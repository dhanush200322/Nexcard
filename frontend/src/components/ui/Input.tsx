import { useId, type InputHTMLAttributes } from 'react';
import './Input.css';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: string;
  error?: string | null;
}

export function Input({
  label,
  hint,
  error,
  id,
  className = '',
  ...rest
}: InputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const errorId = `${inputId}-error`;
  const hintId = `${inputId}-hint`;

  const describedBy = error ? errorId : hint ? hintId : undefined;

  return (
    <div className={`nc-ui-field ${className}`.trim()}>
      {label && (
        <label htmlFor={inputId} className="nc-ui-label">
          {label}
        </label>
      )}
      <input
        id={inputId}
        className={`nc-ui-input ${error ? 'has-error' : ''}`.trim()}
        aria-invalid={Boolean(error) || undefined}
        aria-describedby={describedBy}
        {...rest}
      />
      {error ? (
        <p id={errorId} className="nc-ui-field-error" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p id={hintId} className="nc-ui-field-hint">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
