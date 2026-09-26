import React, { useState } from 'react';

type AlertSeverity = 'info' | 'success' | 'warning' | 'error';

interface AlertProps {
  message: string;
  severity?: AlertSeverity;
  title?: string;
  dismissible?: boolean;
  onDismiss?: () => void;
}

export const Alert: React.FC<AlertProps> = ({
  message,
  severity = 'info',
  title,
  dismissible = false,
  onDismiss,
}) => {
  const [dismissed, setDismissed] = useState(false);

  const handleDismiss = () => {
    setDismissed(true);
    onDismiss?.();
  };

  if (dismissed) return null;

  return (
    <div
      role="alert"
      data-testid="alert"
      className={`alert alert-${severity}`}
      data-severity={severity}
    >
      {title && (
        <span data-testid="alert-title" className="alert-title">
          {title}
        </span>
      )}
      <span data-testid="alert-message" className="alert-message">
        {message}
      </span>
      {dismissible && (
        <button
          data-testid="alert-dismiss"
          className="alert-dismiss"
          aria-label="Dismiss alert"
          onClick={handleDismiss}
        >
          ×
        </button>
      )}
    </div>
  );
};

export default Alert;
