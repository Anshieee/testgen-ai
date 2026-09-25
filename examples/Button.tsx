import React from 'react';

interface ButtonProps {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  variant?: 'primary' | 'secondary';
  size?: 'small' | 'medium' | 'large';
}

export const Button: React.FC<ButtonProps> = ({
  label,
  onClick,
  disabled = false,
  variant = 'primary',
  size = 'medium'
}) => {
  return (
    <button
      data-testid="button"
      onClick={onClick}
      disabled={disabled}
      className={`button button-${variant} button-${size}`}
    >
      {label}
    </button>
  );
};

export default Button;
