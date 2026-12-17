import React from 'react';
import { MapPin, Navigation, ExternalLink, Radio } from 'lucide-react';

/**
 * Live Delivery Map using real OpenStreetMap coordinates.
 * Never simulates fake GPS movement — renders map only when real coordinates arrive.
 */
const LiveDeliveryMap = ({ location, destinationText = '' }) => {
  const lat = Number(location?.lat);
  const lng = Number(location?.lng);
  const hasCoords = Number.isFinite(lat) && Number.isFinite(lng) && (lat !== 0 || lng !== 0);

  if (!hasCoords) {
    return (
      <div className="bg-slate-50 dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 rounded-2xl p-5 text-center space-y-2">
        <MapPin className="w-6 h-6 text-[#F59E0B] mx-auto" />
        <p className="text-xs font-bold text-[#0F172A] dark:text-white">
          Waiting for Rider Live GPS Telemetry
        </p>
        <p className="text-[11px] text-slate-500">
          Map renders once the assigned rider shares real-time device location from their portal (never simulated).
        </p>
      </div>
    );
  }

  const delta = 0.012;
  const bbox = `${(lng - delta).toFixed(5)},${(lat - delta).toFixed(5)},${(lng + delta).toFixed(5)},${(lat + delta).toFixed(5)}`;
  const osmEmbedUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat},${lng}`;
  const directionsUrl = destinationText
    ? `https://www.google.com/maps/dir/?api=1&origin=${lat},${lng}&destination=${encodeURIComponent(destinationText)}`
    : `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=16/${lat}/${lng}`;

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl overflow-hidden space-y-2">
      <div className="px-4 pt-3 flex items-center justify-between gap-2 text-xs">
        <span className="font-bold flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
          <Radio className="w-3.5 h-3.5 animate-pulse" />
          Live Rider GPS ({lat.toFixed(5)}, {lng.toFixed(5)})
        </span>
        <a
          href={directionsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 font-bold text-[#DC2626] hover:underline"
        >
          <Navigation className="w-3.5 h-3.5" /> Open Route <ExternalLink className="w-3 h-3" />
        </a>
      </div>
      <iframe
        title="Live Rider Location Map"
        src={osmEmbedUrl}
        className="w-full h-60 border-0"
        loading="lazy"
      />
      {location?.updatedAt && (
        <p className="px-4 pb-2.5 text-[10px] text-slate-500">
          Last telemetry update: {new Date(location.updatedAt).toLocaleTimeString()}
        </p>
      )}
    </div>
  );
};

export default LiveDeliveryMap;
