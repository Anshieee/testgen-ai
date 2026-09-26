import React, { useState, KeyboardEvent } from 'react';

interface SearchBoxProps {
  placeholder?: string;
  initialValue?: string;
  disabled?: boolean;
  onChange?: (value: string) => void;
  onSearch?: (value: string) => void;
  onClear?: () => void;
}

export const SearchBox: React.FC<SearchBoxProps> = ({
  placeholder = 'Search…',
  initialValue = '',
  disabled = false,
  onChange,
  onSearch,
  onClear,
}) => {
  const [value, setValue] = useState(initialValue);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const next = e.target.value;
    setValue(next);
    onChange?.(next);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      onSearch?.(value);
    }
  };

  const handleSearchClick = () => {
    onSearch?.(value);
  };

  const handleClear = () => {
    setValue('');
    onChange?.('');
    onClear?.();
  };

  return (
    <div data-testid="search-box" className="search-box">
      <input
        data-testid="search-input"
        type="text"
        value={value}
        placeholder={placeholder}
        disabled={disabled}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        className="search-input"
        aria-label="Search"
      />
      {value.length > 0 && (
        <button
          data-testid="search-clear"
          onClick={handleClear}
          disabled={disabled}
          className="search-clear"
          aria-label="Clear search"
        >
          ×
        </button>
      )}
      <button
        data-testid="search-submit"
        onClick={handleSearchClick}
        disabled={disabled}
        className="search-submit"
        aria-label="Submit search"
      >
        Search
      </button>
    </div>
  );
};

export default SearchBox;
