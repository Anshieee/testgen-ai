import React, { ReactNode } from 'react';

interface ModalProps {
  isOpen: boolean;
  title: string;
  children: ReactNode;
  onClose: () => void;
  onConfirm?: () => void;
  confirmText?: string;
  cancelText?: string;
  isDangerous?: boolean;
}

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  title,
  children,
  onClose,
  onConfirm,
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  isDangerous = false,
}) => {
  if (!isOpen) return null;

  return (
    <div data-testid="modal-overlay" className="modal-overlay" onClick={onClose}>
      <div
        data-testid="modal-content"
        className="modal-content"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h2 data-testid="modal-title">{title}</h2>
          <button
            data-testid="modal-close-btn"
            onClick={onClose}
            className="modal-close"
            aria-label="Close modal"
          >
            ×
          </button>
        </div>

        <div data-testid="modal-body" className="modal-body">
          {children}
        </div>

        <div className="modal-footer">
          <button
            data-testid="modal-cancel-btn"
            onClick={onClose}
            className="btn btn-secondary"
          >
            {cancelText}
          </button>
          {onConfirm && (
            <button
              data-testid="modal-confirm-btn"
              onClick={onConfirm}
              className={`btn ${isDangerous ? 'btn-danger' : 'btn-primary'}`}
            >
              {confirmText}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
