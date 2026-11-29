import React, { useCallback, useEffect, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { MapPin, Navigation } from 'lucide-react';

interface NearbyLandmark {
  id: string;
  name: string;
  distanceMeters: number;
  location: { lat: number; lng: number };
}

interface ListingMapProps {
  latitude: number | null;
  longitude: number | null;
  title: string;
  locality: string;
  city: string;
}

function haversineMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

const MapInner: React.FC<{
  lat: number;
  lng: number;
  title: string;
  locality: string;
  city: string;
}> = ({ lat, lng, title, locality, city }) => {
  const placesLib = useMapsLibrary('places');
  const [nearby, setNearby] = useState<NearbyLandmark[]>([]);
  const [loadingPlaces, setLoadingPlaces] = useState(false);
  const [placesError, setPlacesError] = useState<string | null>(null);
  const [selectedLandmark, setSelectedLandmark] = useState<NearbyLandmark | null>(null);

  const findNearbyLandmarks = useCallback(async () => {
    if (!placesLib) return;
    setLoadingPlaces(true);
    setPlacesError(null);
    try {
      const response = await placesLib.Place.searchNearby({
        fields: ['id', 'displayName', 'location'],
        locationRestriction: {
          center: { lat, lng },
          radius: 1500,
        },
        includedPrimaryTypes: ['subway_station', 'train_station', 'bus_station', 'park'],
        maxResultCount: 5,
      });

      const places = (response.places || []) as Array<{
        id: string;
        displayName?: string | null;
        location?: { lat: number | (() => number); lng: number | (() => number) } | null;
      }>;
      const mapped: NearbyLandmark[] = places
        .map((p): NearbyLandmark | null => {
          const loc = p.location;
          if (!loc) return null;
          const pLat = typeof loc.lat === 'function' ? loc.lat() : Number(loc.lat);
          const pLng = typeof loc.lng === 'function' ? loc.lng() : Number(loc.lng);
          return {
            id: p.id,
            name: p.displayName || 'Nearby Landmark',
            distanceMeters: haversineMeters(lat, lng, pLat, pLng),
            location: { lat: pLat, lng: pLng },
          };
        })
        .filter((item): item is NearbyLandmark => item !== null)
        .sort((a, b) => a.distanceMeters - b.distanceMeters);

      setNearby(mapped);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      }
      setPlacesError('Unable to fetch nearby transit points right now.');
    } finally {
      setLoadingPlaces(false);
    }
  }, [placesLib, lat, lng]);

  useEffect(() => {
    setNearby([]);
    setSelectedLandmark(null);
  }, [lat, lng]);

  return (
    <div className="space-y-3">
      <div className="h-64 w-full rounded-xl overflow-hidden border border-slate-200 relative">
        <GoogleMap
          mapId="DEMO_MAP_ID"
          defaultCenter={{ lat, lng }}
          defaultZoom={14}
          gestureHandling="greedy"
          disableDefaultUI={false}
          internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
          style={{ width: '100%', height: '100%' }}
        >
          <AdvancedMarker position={{ lat, lng }} title={`${locality}, ${city}`}>
            <Pin background="#0F1E36" borderColor="#091324" glyphColor="#FFFFFF" />
          </AdvancedMarker>

          {nearby.map((lm) => (
            <AdvancedMarker
              key={lm.id}
              position={lm.location}
              title={lm.name}
              onClick={() => setSelectedLandmark(lm)}
            >
              <Pin background="#0D9488" borderColor="#0F766E" glyphColor="#FFFFFF" scale={0.85} />
            </AdvancedMarker>
          ))}

          {selectedLandmark && (
            <InfoWindow
              position={selectedLandmark.location}
              onCloseClick={() => setSelectedLandmark(null)}
            >
              <div className="text-xs font-medium text-slate-900">
                <div>{selectedLandmark.name}</div>
                <div className="text-slate-500 font-mono">
                  ~{selectedLandmark.distanceMeters} m from locality area
                </div>
              </div>
            </InfoWindow>
          )}
        </GoogleMap>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-slate-500">
          Approximate area pin for {locality}, {city} (exact street address kept private).
        </p>
        <button
          type="button"
          disabled={!placesLib || loadingPlaces}
          onClick={findNearbyLandmarks}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-medium text-[#0F1E36] hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
        >
          <Navigation className="w-3.5 h-3.5 text-[#0D9488]" />
          {loadingPlaces ? 'Checking nearby...' : 'Check Nearby Transit & Parks'}
        </button>
      </div>

      {placesError && <p className="text-xs text-amber-700">{placesError}</p>}

      {nearby.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
          {nearby.map((lm) => (
            <div
              key={lm.id}
              className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs"
            >
              <span className="font-medium text-[#0F1E36] truncate">{lm.name}</span>
              <span className="font-mono tabular-nums text-slate-600 shrink-0 ml-2">
                {lm.distanceMeters < 1000
                  ? `${lm.distanceMeters} m`
                  : `${(lm.distanceMeters / 1000).toFixed(1)} km`}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const ListingMap: React.FC<ListingMapProps> = ({
  latitude,
  longitude,
  title,
  locality,
  city,
}) => {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;
  const lat = latitude ?? 12.9716;
  const lng = longitude ?? 77.5946;

  if (!apiKey) {
    return (
      <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-start gap-3">
        <MapPin className="w-5 h-5 text-[#0D9488] shrink-0 mt-0.5" />
        <div className="text-xs text-slate-600 space-y-1">
          <div className="font-semibold text-[#0F1E36]">
            {locality}, {city} (Approximate Area)
          </div>
          <p>
            Configure <code className="font-mono">VITE_GOOGLE_MAPS_API_KEY</code> to enable live interactive Google Maps pins and nearby transit lookup.
          </p>
        </div>
      </div>
    );
  }

  return (
    <APIProvider apiKey={apiKey} language="en" region="IN" libraries={['places', 'marker']}>
      <MapInner lat={lat} lng={lng} title={title} locality={locality} city={city} />
    </APIProvider>
  );
};
