import React, { useState, useRef, useEffect } from 'react';

interface DropdownOption {
  id: string;
  label: string;
  value: string;
}

interface DropdownProps {
  options: DropdownOption[];
  selectedId?: string;
  placeholder?: string;
  onSelect?: (option: DropdownOption) => void;
  disabled?: boolean;
}

export const Dropdown: React.FC<DropdownProps> = ({
  options,
  selectedId,
  placeholder = 'Select an option',
  onSelect,
  disabled = false,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const dropdownRef = useRef<HTMLDivElement>(null);

  const selected = options.find((opt) => opt.id === selectedId);
  const filtered = options.filter((opt) =>
    opt.label.toLowerCase().includes(searchTerm.toLowerCase())
  );

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelect = (option: DropdownOption) => {
    onSelect?.(option);
    setIsOpen(false);
    setSearchTerm('');
  };

  return (
    <div data-testid="dropdown" className="dropdown" ref={dropdownRef}>
      <button
        data-testid="dropdown-button"
        className="dropdown-button"
        onClick={() => !disabled && setIsOpen(!isOpen)}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
      >
        <span data-testid="dropdown-value" className="dropdown-value">
          {selected?.label || placeholder}
        </span>
        <span className={`dropdown-icon ${isOpen ? 'open' : ''}`}>▼</span>
      </button>

      {isOpen && !disabled && (
        <div data-testid="dropdown-menu" className="dropdown-menu" role="listbox">
          <input
            data-testid="dropdown-search"
            type="text"
            className="dropdown-search"
            placeholder="Search..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
          {filtered.length === 0 ? (
            <div data-testid="dropdown-empty" className="dropdown-empty">
              No options found
            </div>
          ) : (
            <ul className="dropdown-list">
              {filtered.map((option) => (
                <li
                  key={option.id}
                  data-testid={`dropdown-option-${option.id}`}
                  className={`dropdown-option ${selectedId === option.id ? 'selected' : ''}`}
                  onClick={() => handleSelect(option)}
                  role="option"
                  aria-selected={selectedId === option.id}
                >
                  {option.label}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
};
