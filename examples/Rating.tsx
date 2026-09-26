import React, { useState } from 'react';

interface RatingProps {
  /** Current rating value (1–max). 0 means no rating selected. */
  value?: number;
  /** Maximum number of stars. Defaults to 5. */
  max?: number;
  /** When true the stars are not interactive. */
  readOnly?: boolean;
  /** When true the component is disabled and cannot be interacted with. */
  disabled?: boolean;
  /** Accessible label for the rating group. */
  label?: string;
  /** Called with the newly selected rating when the user clicks a star. */
  onChange?: (value: number) => void;
}

export const Rating: React.FC<RatingProps> = ({
  value: initialValue = 0,
  max = 5,
  readOnly = false,
  disabled = false,
  label = 'Rating',
  onChange,
}) => {
  const [value, setValue] = useState(initialValue);
  const [hovered, setHovered] = useState<number | null>(null);

  const handleClick = (star: number) => {
    if (readOnly || disabled) return;
    setValue(star);
    onChange?.(star);
  };

  const handleMouseEnter = (star: number) => {
    if (readOnly || disabled) return;
    setHovered(star);
  };

  const handleMouseLeave = () => {
    if (readOnly || disabled) return;
    setHovered(null);
  };

  const filled = hovered !== null ? hovered : value;

  return (
    <div
      data-testid="rating"
      className={`rating${disabled ? ' rating-disabled' : ''}${readOnly ? ' rating-readonly' : ''}`}
      role="group"
      aria-label={label}
    >
      {label && (
        <span data-testid="rating-label" className="rating-label">
          {label}
        </span>
      )}
      <div data-testid="rating-stars" className="rating-stars" onMouseLeave={handleMouseLeave}>
        {Array.from({ length: max }, (_, i) => {
          const star = i + 1;
          const isFilled = star <= filled;
          return (
            <button
              key={star}
              type="button"
              data-testid={`rating-star-${star}`}
              className={`rating-star${isFilled ? ' rating-star-filled' : ''}`}
              aria-label={`${star} star${star !== 1 ? 's' : ''}`}
              aria-pressed={star === value}
              onClick={() => handleClick(star)}
              onMouseEnter={() => handleMouseEnter(star)}
              disabled={disabled}
            >
              {isFilled ? '★' : '☆'}
            </button>
          );
        })}
      </div>
      <span data-testid="rating-value" className="rating-value">
        {value > 0 ? `${value} / ${max}` : 'Not rated'}
      </span>
    </div>
  );
};

export default Rating;
