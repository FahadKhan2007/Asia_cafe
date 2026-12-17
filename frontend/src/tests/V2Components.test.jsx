import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import LiveDeliveryMap from '../components/ui/LiveDeliveryMap';
import { LanguageProvider, useLanguage } from '../context/LanguageContext';

const LangTester = () => {
  const { lang, toggleLanguage, t } = useLanguage();
  return (
    <div>
      <span data-testid="lang">{lang}</span>
      <span data-testid="shop">{t('shopNow')}</span>
      <button type="button" onClick={toggleLanguage}>
        Switch
      </button>
    </div>
  );
};

describe('V2 UI Components (GPS Map & English/Urdu Language Switcher)', () => {
  it('renders honest waiting state when GPS coordinates are absent and renders live map when provided', () => {
    const { rerender } = render(<LiveDeliveryMap location={null} />);
    expect(screen.getByText(/waiting for rider live gps telemetry/i)).toBeInTheDocument();

    rerender(
      <LiveDeliveryMap
        location={{ lat: 31.5204, lng: 74.3587, updatedAt: new Date().toISOString() }}
        destinationText="Gulberg, Lahore"
      />
    );
    expect(screen.getByText(/31\.52040, 74\.35870/)).toBeInTheDocument();
    expect(screen.getByTitle('Live Rider Location Map')).toBeInTheDocument();
  });

  it('switches UI strings between English and Urdu cleanly', () => {
    render(
      <LanguageProvider>
        <LangTester />
      </LanguageProvider>
    );

    expect(screen.getByTestId('lang').textContent).toBe('en');
    expect(screen.getByTestId('shop').textContent).toBe('Shop Now');

    fireEvent.click(screen.getByText('Switch'));
    expect(screen.getByTestId('lang').textContent).toBe('ur');
    expect(screen.getByTestId('shop').textContent).toBe('ابھی آرڈر کریں');
  });
});
