import React, { useMemo, useState } from 'react';
import { ExternalLink, LocateFixed, MapPin, Navigation } from 'lucide-react';

export interface EventLocationValue {
  name: string;
  address: string;
  city: string;
  country: string;
  isOnline: boolean;
  streamUrl: string;
  lat: string;
  lng: string;
}

interface EventLocationSectionProps {
  value: EventLocationValue;
  onChange: (next: EventLocationValue) => void;
  errors?: Partial<Record<keyof EventLocationValue, string>>;
}

export const buildDirectionsUrl = (value: EventLocationValue): string | null => {
  if (value.isOnline) return null;
  const lat = Number(value.lat);
  const lng = Number(value.lng);
  if (value.lat.trim() !== '' && value.lng.trim() !== '' && Number.isFinite(lat) && Number.isFinite(lng)) {
    return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${lat},${lng}`)}`;
  }
  const addressQuery = [value.name, value.address, value.city, value.country]
    .map((part) => part.trim())
    .filter(Boolean)
    .join(', ');
  return addressQuery
    ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(addressQuery)}`
    : null;
};

export const EventLocationSection: React.FC<EventLocationSectionProps> = ({
  value,
  onChange,
  errors,
}) => {
  const [geoError, setGeoError] = useState<string | null>(null);

  const parsedCoords = useMemo(() => {
    const lat = Number(value.lat);
    const lng = Number(value.lng);
    if (
      value.lat.trim() === '' ||
      value.lng.trim() === '' ||
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < -90 ||
      lat > 90 ||
      lng < -180 ||
      lng > 180
    ) {
      return null;
    }
    return { lat, lng };
  }, [value.lat, value.lng]);

  const osmEmbedUrl = useMemo(() => {
    if (!parsedCoords) return null;
    const delta = 0.01;
    const bbox = [
      parsedCoords.lng - delta,
      parsedCoords.lat - delta,
      parsedCoords.lng + delta,
      parsedCoords.lat + delta,
    ].join(',');
    return `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${parsedCoords.lat},${parsedCoords.lng}`;
  }, [parsedCoords]);

  const directionsUrl = useMemo(() => buildDirectionsUrl(value), [value]);

  const updateField = <K extends keyof EventLocationValue>(
    field: K,
    fieldValue: EventLocationValue[K]
  ): void => {
    onChange({ ...value, [field]: fieldValue });
  };

  const handleUseCurrentLocation = (): void => {
    setGeoError(null);
    if (!navigator.geolocation) {
      setGeoError('Browser geolocation is not supported.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        onChange({
          ...value,
          lat: position.coords.latitude.toFixed(6),
          lng: position.coords.longitude.toFixed(6),
        });
      },
      () => {
        setGeoError('Unable to retrieve your current coordinates.');
      }
    );
  };

  return (
    <div className="space-y-4 rounded-xl border border-slate-800 bg-slate-900/40 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MapPin className="h-4 w-4 text-indigo-300" aria-hidden="true" />
          <span className="text-sm font-medium text-white">Event Location &amp; Map</span>
        </div>
        <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-300">
          <input
            type="checkbox"
            checked={value.isOnline}
            onChange={(e) => updateField('isOnline', e.target.checked)}
            className="h-4 w-4 rounded border-slate-600 bg-slate-800 text-indigo-500"
          />
          Online event
        </label>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="loc-venue-name" className="block text-xs font-medium text-slate-300">
            {value.isOnline ? 'Platform Name *' : 'Venue Name *'}
          </label>
          <input
            id="loc-venue-name"
            type="text"
            value={value.name}
            onChange={(e) => updateField('name', e.target.value)}
            placeholder={value.isOnline ? 'e.g. Zoom / YouTube Live' : 'e.g. Palace Grounds'}
            className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-900/70 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
          />
          {errors?.name && <p className="mt-1 text-xs text-rose-400">{errors.name}</p>}
        </div>

        {value.isOnline ? (
          <div>
            <label htmlFor="loc-stream-url" className="block text-xs font-medium text-slate-300">
              Stream URL (optional)
            </label>
            <input
              id="loc-stream-url"
              type="url"
              value={value.streamUrl}
              onChange={(e) => updateField('streamUrl', e.target.value)}
              placeholder="https://stream.example.com/live"
              className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-900/70 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
            />
            {errors?.streamUrl && (
              <p className="mt-1 text-xs text-rose-400">{errors.streamUrl}</p>
            )}
          </div>
        ) : (
          <div>
            <label htmlFor="loc-address" className="block text-xs font-medium text-slate-300">
              Street Address
            </label>
            <input
              id="loc-address"
              type="text"
              value={value.address}
              onChange={(e) => updateField('address', e.target.value)}
              placeholder="e.g. Jayamahal Main Rd"
              className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-900/70 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
            />
          </div>
        )}
      </div>

      {!value.isOnline && (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="loc-city" className="block text-xs font-medium text-slate-300">
                City
              </label>
              <input
                id="loc-city"
                type="text"
                value={value.city}
                onChange={(e) => updateField('city', e.target.value)}
                placeholder="e.g. Bengaluru"
                className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-900/70 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="loc-country" className="block text-xs font-medium text-slate-300">
                Country
              </label>
              <input
                id="loc-country"
                type="text"
                value={value.country}
                onChange={(e) => updateField('country', e.target.value)}
                placeholder="e.g. India"
                className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-900/70 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-3 border-t border-slate-800 pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-300">Map Coordinates (optional)</span>
              <button
                type="button"
                onClick={handleUseCurrentLocation}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-2.5 py-1 text-xs font-medium text-indigo-300 hover:border-indigo-400"
              >
                <LocateFixed className="h-3.5 w-3.5" aria-hidden="true" />
                Use Current Location
              </button>
            </div>

            {geoError && <p className="text-xs text-rose-400">{geoError}</p>}

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="loc-lat" className="block text-xs text-slate-400">
                  Latitude (-90 to 90)
                </label>
                <input
                  id="loc-lat"
                  type="number"
                  step="any"
                  min={-90}
                  max={90}
                  value={value.lat}
                  onChange={(e) => updateField('lat', e.target.value)}
                  placeholder="e.g. 13.0068"
                  className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-900/70 px-3.5 py-2 text-sm text-white placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
                />
                {errors?.lat && <p className="mt-1 text-xs text-rose-400">{errors.lat}</p>}
              </div>
              <div>
                <label htmlFor="loc-lng" className="block text-xs text-slate-400">
                  Longitude (-180 to 180)
                </label>
                <input
                  id="loc-lng"
                  type="number"
                  step="any"
                  min={-180}
                  max={180}
                  value={value.lng}
                  onChange={(e) => updateField('lng', e.target.value)}
                  placeholder="e.g. 77.5924"
                  className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-900/70 px-3.5 py-2 text-sm text-white placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
                />
                {errors?.lng && <p className="mt-1 text-xs text-rose-400">{errors.lng}</p>}
              </div>
            </div>

            {osmEmbedUrl && (
              <div className="overflow-hidden rounded-xl border border-slate-800">
                <iframe
                  title="Venue map preview"
                  src={osmEmbedUrl}
                  className="h-44 w-full border-0"
                  loading="lazy"
                />
              </div>
            )}

            {directionsUrl && (
              <a
                href={directionsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-300 hover:text-indigo-200"
              >
                <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Preview Directions Link</span>
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            )}
          </div>
        </>
      )}
    </div>
  );
};
