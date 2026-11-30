import { useId, type SelectHTMLAttributes } from 'react';
import './Input.css';

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  options: SelectOption[];
  error?: string | null;
}

export function Select({
  label,
  options,
  error,
  id,
  className = '',
  ...rest
}: SelectProps) {
  const generatedId = useId();
  const selectId = id ?? generatedId;

  return (
    <div className={`nc-ui-field ${className}`.trim()}>
      {label && (
        <label htmlFor={selectId} className="nc-ui-label">
          {label}
        </label>
      )}
      <select
        id={selectId}
        className={`nc-ui-input ${error ? 'has-error' : ''}`.trim()}
        aria-invalid={Boolean(error) || undefined}
        {...rest}
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
      {error && (
        <p className="nc-ui-field-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
