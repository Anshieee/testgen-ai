import React, { useState } from 'react';

interface CharTextareaProps {
  /** Maximum number of characters allowed. */
  maxLength: number;
  /** Placeholder text shown when the textarea is empty. */
  placeholder?: string;
  /** Initial value. Defaults to empty string. */
  initialValue?: string;
  /** When true the textarea cannot be edited. */
  disabled?: boolean;
  /** Called with the current value on every change. */
  onChange?: (value: string) => void;
}

export const CharTextarea: React.FC<CharTextareaProps> = ({
  maxLength,
  placeholder = '',
  initialValue = '',
  disabled = false,
  onChange,
}) => {
  const [value, setValue] = useState(
    initialValue.slice(0, maxLength)
  );

  const remaining = maxLength - value.length;
  const atLimit = value.length >= maxLength;

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    if (disabled) return;
    const next = e.target.value.slice(0, maxLength);
    setValue(next);
    onChange?.(next);
  };

  const handleClear = () => {
    if (disabled) return;
    setValue('');
    onChange?.('');
  };

  return (
    <div
      data-testid="char-textarea"
      className={`char-textarea${disabled ? ' char-textarea-disabled' : ''}`}
    >
      <textarea
        data-testid="char-textarea-input"
        value={value}
        placeholder={placeholder}
        disabled={disabled}
        onChange={handleChange}
        maxLength={maxLength}
        aria-label="Text input"
        className={`char-textarea-field${atLimit ? ' char-textarea-at-limit' : ''}`}
      />

      <div data-testid="char-textarea-footer" className="char-textarea-footer">
        <button
          data-testid="char-textarea-clear"
          type="button"
          aria-label="Clear text"
          onClick={handleClear}
          disabled={disabled || value.length === 0}
          className="char-textarea-clear-btn"
        >
          Clear
        </button>

        <span
          data-testid="char-textarea-counter"
          className={`char-textarea-counter${atLimit ? ' char-textarea-counter-limit' : ''}`}
          aria-live="polite"
        >
          {remaining}/{maxLength}
        </span>
      </div>
    </div>
  );
};

export default CharTextarea;
