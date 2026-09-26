import React, { useState } from 'react';

interface CounterProps {
  /** Starting value. Defaults to 0. */
  initialValue?: number;
  /** Minimum allowed value. Defaults to 0. */
  min?: number;
  /** Maximum allowed value. Defaults to 10. */
  max?: number;
  /** Step size for increment / decrement. Defaults to 1. */
  step?: number;
  /** When true the counter cannot be interacted with. */
  disabled?: boolean;
  /** Called with the new value whenever the count changes. */
  onChange?: (value: number) => void;
}

export const Counter: React.FC<CounterProps> = ({
  initialValue = 0,
  min = 0,
  max = 10,
  step = 1,
  disabled = false,
  onChange,
}) => {
  const [count, setCount] = useState(
    Math.min(Math.max(initialValue, min), max)
  );

  const update = (next: number) => {
    setCount(next);
    onChange?.(next);
  };

  const decrement = () => {
    if (disabled || count <= min) return;
    update(Math.max(count - step, min));
  };

  const increment = () => {
    if (disabled || count >= max) return;
    update(Math.min(count + step, max));
  };

  const reset = () => {
    if (disabled) return;
    const resetValue = Math.min(Math.max(initialValue ?? 0, min), max);
    update(resetValue);
  };

  const atMin = count <= min;
  const atMax = count >= max;

  return (
    <div
      data-testid="counter"
      className={`counter${disabled ? ' counter-disabled' : ''}`}
    >
      <button
        data-testid="counter-decrement"
        type="button"
        aria-label="Decrement"
        onClick={decrement}
        disabled={disabled || atMin}
        className={`counter-btn${atMin ? ' counter-btn-disabled' : ''}`}
      >
        −
      </button>

      <span
        data-testid="counter-value"
        className="counter-value"
        aria-live="polite"
      >
        {count}
      </span>

      <button
        data-testid="counter-increment"
        type="button"
        aria-label="Increment"
        onClick={increment}
        disabled={disabled || atMax}
        className={`counter-btn${atMax ? ' counter-btn-disabled' : ''}`}
      >
        +
      </button>

      <button
        data-testid="counter-reset"
        type="button"
        aria-label="Reset"
        onClick={reset}
        disabled={disabled}
        className="counter-reset"
      >
        Reset
      </button>
    </div>
  );
};

export default Counter;
