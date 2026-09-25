import React, { useState } from 'react';

interface Tab {
  id: string;
  label: string;
  content: React.ReactNode;
  disabled?: boolean;
}

interface TabsProps {
  tabs: Tab[];
  defaultTabId?: string;
  onTabChange?: (tabId: string) => void;
}

export const Tabs: React.FC<TabsProps> = ({
  tabs,
  defaultTabId,
  onTabChange,
}) => {
  const [activeTab, setActiveTab] = useState(defaultTabId || tabs[0]?.id);

  const handleTabClick = (tabId: string) => {
    const tab = tabs.find((t) => t.id === tabId);
    if (!tab?.disabled) {
      setActiveTab(tabId);
      onTabChange?.(tabId);
    }
  };

  return (
    <div data-testid="tabs" className="tabs">
      <div data-testid="tab-list" className="tab-list" role="tablist">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            data-testid={`tab-${tab.id}`}
            role="tab"
            aria-selected={activeTab === tab.id}
            id={`tab-${tab.id}`}
            aria-controls={`panel-${tab.id}`}
            disabled={tab.disabled}
            onClick={() => handleTabClick(tab.id)}
            className={`tab-button ${activeTab === tab.id ? 'active' : ''} ${
              tab.disabled ? 'disabled' : ''
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Every tab's panel exists so each aria-controls points at a real element;
          inactive panels are hidden (WAI-ARIA tabs pattern). */}
      {tabs.map((tab) => (
        <div
          key={tab.id}
          data-testid={`panel-${tab.id}`}
          id={`panel-${tab.id}`}
          role="tabpanel"
          aria-labelledby={`tab-${tab.id}`}
          hidden={activeTab !== tab.id}
          className="tab-panel"
        >
          {activeTab === tab.id ? tab.content : null}
        </div>
      ))}
    </div>
  );
};
