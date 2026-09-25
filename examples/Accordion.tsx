import React, { useState } from 'react';

interface AccordionItem {
  id: string;
  title: string;
  content: string;
}

interface AccordionProps {
  items: AccordionItem[];
  allowMultiple?: boolean;
  onItemToggle?: (id: string) => void;
}

export const Accordion: React.FC<AccordionProps> = ({
  items,
  allowMultiple = false,
  onItemToggle,
}) => {
  const [expandedItems, setExpandedItems] = useState<Set<string>>(new Set());

  const handleToggle = (id: string) => {
    const newExpanded = new Set(expandedItems);

    if (newExpanded.has(id)) {
      newExpanded.delete(id);
    } else {
      if (!allowMultiple) {
        newExpanded.clear();
      }
      newExpanded.add(id);
    }

    setExpandedItems(newExpanded);
    onItemToggle?.(id);
  };

  return (
    <div data-testid="accordion" className="accordion">
      {items.map((item) => (
        <div key={item.id} data-testid={`accordion-item-${item.id}`} className="accordion-item">
          <button
            data-testid={`accordion-button-${item.id}`}
            className="accordion-button"
            onClick={() => handleToggle(item.id)}
            aria-expanded={expandedItems.has(item.id)}
            aria-controls={`accordion-panel-${item.id}`}
          >
            <span className="accordion-title">{item.title}</span>
            <span
              className={`accordion-icon ${expandedItems.has(item.id) ? 'expanded' : ''}`}
              aria-hidden="true"
            >
              ▼
            </span>
          </button>

          {expandedItems.has(item.id) && (
            <div
              data-testid={`accordion-panel-${item.id}`}
              id={`accordion-panel-${item.id}`}
              className="accordion-panel"
            >
              <div className="accordion-content">{item.content}</div>
            </div>
          )}
        </div>
      ))}
    </div>
  );
};
