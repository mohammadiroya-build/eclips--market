"use client";

export type Tab = "Market" | "History";

export function Tabs({ current, onChange }: { current: Tab; onChange: (tab: Tab) => void }) {
  const tabs: Tab[] = ["Market", "History"];
  return <div className="tabs" role="tablist" aria-label="Market views">
    {tabs.map((tab, i) => <button id={`tab-${tab}`} key={tab} type="button" role="tab" aria-selected={current === tab} aria-controls="market-panel"
      tabIndex={current === tab ? 0 : -1}
      onKeyDown={(event) => {
        const next = event.key === "ArrowLeft" ? (i - 1 + tabs.length) % tabs.length
          : event.key === "ArrowRight" ? (i + 1) % tabs.length : event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1 : -1;
        if (next < 0) return;
        event.preventDefault();
        onChange(tabs[next]);
        document.getElementById(`tab-${tabs[next]}`)?.focus();
      }} onClick={() => onChange(tab)}>{tab}</button>)}
  </div>;
}
