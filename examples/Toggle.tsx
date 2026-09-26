import React, { useState } from 'react';

interface ToggleProps {
  label: string;
  checked?: boolean;
  disabled?: boolean;
  onChange?: (checked: boolean) => void;
}

export const Toggle: React.FC<ToggleProps> = ({
  label,
  checked: initialChecked = false,
  disabled = false,
  onChange,
}) => {
  const [checked, setChecked] = useState(initialChecked);

  const handleClick = () => {
    if (disabled) return;
    const next = !checked;
    setChecked(next);
    onChange?.(next);
  };

  return (
    <div data-testid="toggle" className="toggle">
      <span data-testid="toggle-label" className="toggle-label">
        {label}
      </span>
      <button
        role="switch"
        aria-checked={checked}
        data-testid="toggle-switch"
        disabled={disabled}
        onClick={handleClick}
        className={checked ? 'toggle-on' : undefined}
      />
      <span data-testid="toggle-state" className="toggle-state">
        {checked ? 'On' : 'Off'}
      </span>
    </div>
  );
};

export default Toggle;
