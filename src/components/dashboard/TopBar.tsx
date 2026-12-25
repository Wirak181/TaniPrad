'use client';

import Link from 'next/link';
import type { OperatorId } from '@/lib/energy';
import type { DashboardTab } from '@/lib/seo';
import { OperatorDropdown } from './OperatorDropdown';
import { DESKTOP_TABS, type FontTier } from './types';
import type { ZipStatusTone } from './useDashboardPrefs';

interface TopBarProps {
  activeTab: DashboardTab;
  onSwitchTab: (tab: DashboardTab) => void;
  operatorId: OperatorId;
  operatorSavedByUser: boolean;
  pageSlug: string;
  zipInput: string;
  zipTone: ZipStatusTone;
  regionNote: string;
  onSelectOperator: (op: OperatorId, note?: string) => void;
  onZipChange: (val: string) => void;
  fontTier: FontTier;
  fontButtonLabel: string;
  fontButtonAria: string;
  onCycleFontSize: () => void;
}

export function TopBar({
  activeTab,
  onSwitchTab,
  operatorId,
  operatorSavedByUser,
  pageSlug,
  zipInput,
  zipTone,
  regionNote,
  onSelectOperator,
  onZipChange,
  fontTier,
  fontButtonLabel,
  fontButtonAria,
  onCycleFontSize,
}: TopBarProps) {
  return (
    <nav className="topbar" aria-label="Główna nawigacja">
      <div className="topbar-inner">
        <div className="topbar-left">
          <Link
            href="/"
            className="logo"
            onClick={(e) => {
              if (
                !e.metaKey &&
                !e.ctrlKey &&
                !e.shiftKey &&
                !e.altKey &&
                e.button === 0
              ) {
                e.preventDefault();
                onSwitchTab('today');
              }
            }}
          >
            <img src="/logo.svg" alt="" className="logo-img" />
            <span>
              TaniPrąd<span className="logo-domain">.pl</span>
            </span>
          </Link>
          <div className="nav-links">
            {DESKTOP_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                className={`nav-tab ${activeTab === tab.id ? 'active' : ''}`}
                aria-current={activeTab === tab.id ? 'page' : undefined}
                onClick={() => onSwitchTab(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="topbar-actions">
          <OperatorDropdown
            operatorId={operatorId}
            operatorSavedByUser={operatorSavedByUser}
            pageSlug={pageSlug}
            zipInput={zipInput}
            zipTone={zipTone}
            regionNote={regionNote}
            onSelectOperator={onSelectOperator}
            onZipChange={onZipChange}
            onOpenMap={() => onSwitchTab('map')}
          />

          <button
            type="button"
            className={`a11y-btn ${fontTier !== 'normal' ? 'active' : ''}`}
            aria-pressed={fontTier !== 'normal'}
            aria-label={fontButtonAria}
            title={fontButtonAria}
            onClick={onCycleFontSize}
          >
            {fontButtonLabel}
          </button>
        </div>
      </div>
    </nav>
  );
}
