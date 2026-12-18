import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import LiveDeliveryMap from '../components/ui/LiveDeliveryMap';

describe('V2 UI Components (GPS Map)', () => {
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
});
