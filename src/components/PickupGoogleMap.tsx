import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  APIProvider,
  APILoadingStatus,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useApiIsLoaded,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { AlertTriangle, ExternalLink, MapPin, Navigation, Route as RouteIcon } from 'lucide-react';
import type { Donation } from '../types.ts';

const DEMO_MAP_ID = 'DEMO_MAP_ID';
const ATTRIBUTION_IDS = ['gmp_mcp_codeassist_v1_aistudio'];

export function getConfiguredMapsApiKey(): string | null {
  const key = import.meta.env.VITE_GOOGLE_MAPS_API_KEY?.trim();
  if (!key || key === 'MY_GOOGLE_MAPS_API_KEY') return null;
  return key;
}

export function GoogleMapsAppProvider({ children }: { children: ReactNode }) {
  const apiKey = getConfiguredMapsApiKey();
  if (!apiKey) {
    return <>{children}</>;
  }
  return (
    <APIProvider apiKey={apiKey} libraries={['marker', 'routes']} language="en" region="IN">
      {children}
    </APIProvider>
  );
}

interface RouteMetrics {
  distanceMeters: number;
  durationMillis: number;
}

type ComputeRoutesPromise = ReturnType<typeof google.maps.routes.Route.computeRoutes>;

function RouteOverlay({
  originLat,
  originLng,
  destLat,
  destLng,
  onMetrics,
}: {
  originLat: number;
  originLng: number;
  destLat: number;
  destLng: number;
  onMetrics: (metrics: RouteMetrics | null, errorMsg: string | null) => void;
}) {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');

  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const lastFetchedKeyRef = useRef<string | null>(null);
  const inFlightRef = useRef<{ key: string; promise: ComputeRoutesPromise } | null>(null);
  const onMetricsRef = useRef(onMetrics);

  useEffect(() => {
    onMetricsRef.current = onMetrics;
  });

  const originKey = `${originLat},${originLng}`;
  const destKey = `${destLat},${destLng}`;

  useEffect(() => {
    if (!routesLib || !map) return;

    const requestKey = `${originKey}->${destKey}:DRIVING`;
    if (lastFetchedKeyRef.current === requestKey) {
      polylinesRef.current.forEach((poly) => {
        if (poly.getMap() !== map) poly.setMap(map);
      });
      return;
    }

    let cancelled = false;
    let activePromise: ComputeRoutesPromise;

    if (inFlightRef.current?.key === requestKey) {
      activePromise = inFlightRef.current.promise;
    } else {
      polylinesRef.current.forEach((poly) => poly.setMap(null));
      polylinesRef.current = [];
      lastFetchedKeyRef.current = null;

      activePromise = routesLib.Route.computeRoutes({
        origin: { lat: originLat, lng: originLng },
        destination: { lat: destLat, lng: destLng },
        travelMode: 'DRIVING' as google.maps.TravelMode,
        fields: ['path', 'distanceMeters', 'durationMillis', 'viewport'],
      });
      inFlightRef.current = { key: requestKey, promise: activePromise };
    }

    activePromise
      .then(({ routes }) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        lastFetchedKeyRef.current = requestKey;

        if (!routes || routes.length === 0) {
          onMetricsRef.current(null, null);
          return;
        }

        const primaryRoute = routes[0];
        const newPolylines = primaryRoute.createPolylines();
        newPolylines.forEach((poly: google.maps.Polyline) => {
          poly.setOptions({
            strokeColor: '#047857',
            strokeWeight: 5,
            strokeOpacity: 0.9,
          });
          poly.setMap(map);
        });
        polylinesRef.current = newPolylines;

        if (primaryRoute.viewport) {
          map.fitBounds(primaryRoute.viewport, 48);
        }

        onMetricsRef.current(
          {
            distanceMeters: primaryRoute.distanceMeters ?? 0,
            durationMillis: primaryRoute.durationMillis ?? 0,
          },
          null
        );
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        lastFetchedKeyRef.current = requestKey;
        const message =
          err instanceof Error ? err.message : 'Unable to calculate driving route overlay.';
        onMetricsRef.current(null, message);
      });

    return () => {
      cancelled = true;
    };
  }, [routesLib, map, originKey, destKey, originLat, originLng, destLat, destLng]);

  useEffect(() => {
    return () => {
      polylinesRef.current.forEach((poly) => poly.setMap(null));
      polylinesRef.current = [];
    };
  }, []);

  return null;
}

function AnchoredMarker({
  position,
  title,
  pinBackground,
  pinBorder,
  infoTitle,
  infoSubtitle,
  defaultOpen = false,
}: {
  position: { lat: number; lng: number };
  title: string;
  pinBackground: string;
  pinBorder: string;
  infoTitle: string;
  infoSubtitle: string;
  defaultOpen?: boolean;
}) {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const [open, setOpen] = useState(defaultOpen);

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={position}
        title={title}
        onClick={() => setOpen((prev) => !prev)}
      >
        <Pin background={pinBackground} borderColor={pinBorder} glyphColor="#ffffff" />
      </AdvancedMarker>
      {open && marker && (
        <InfoWindow anchor={marker} maxWidth={240} onCloseClick={() => setOpen(false)}>
          <div className="text-xs text-slate-800 space-y-1 pr-2">
            <p className="font-bold text-slate-900">{infoTitle}</p>
            <p className="text-slate-600">{infoSubtitle}</p>
          </div>
        </InfoWindow>
      )}
    </>
  );
}

export interface PickupGoogleMapProps {
  foodName: string;
  donorName: string;
  pickupAddress: string;
  pickupLat: number;
  pickupLng: number;
  ngoName?: string;
  ngoAddress?: string;
  ngoLat?: number;
  ngoLng?: number;
}

function PickupMapFallbackCard({
  donorName,
  pickupAddress,
  pickupLat,
  pickupLng,
  ngoName,
  ngoAddress,
  reason,
}: {
  donorName: string;
  pickupAddress: string;
  pickupLat: number;
  pickupLng: number;
  ngoName?: string;
  ngoAddress?: string;
  reason: string;
}) {
  const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${pickupLat},${pickupLng}&travelmode=driving`;

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-5 space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
            <MapPin className="w-4 h-4 text-emerald-700" />
            <span>Pickup Route Summary · {donorName}</span>
          </p>
          <p className="text-xs text-slate-600">{pickupAddress}</p>
          <p className="text-[11px] font-mono text-slate-500 tabular-nums">
            Coordinates: {pickupLat.toFixed(4)}, {pickupLng.toFixed(4)}
            {ngoName && ngoAddress ? ` · Dispatch NGO: ${ngoName} (${ngoAddress})` : ''}
          </p>
        </div>

        <a
          href={directionsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors shrink-0 self-start"
        >
          <Navigation className="w-3.5 h-3.5" />
          <span>Open Google Maps Directions</span>
          <ExternalLink className="w-3 h-3" />
        </a>
      </div>

      <p className="text-xs text-slate-600 bg-white border border-slate-200 rounded-lg px-3 py-2">
        {reason}
      </p>
    </div>
  );
}

function LivePickupGoogleMapInner({
  foodName,
  donorName,
  pickupAddress,
  pickupLat,
  pickupLng,
  ngoName,
  ngoAddress,
  ngoLat,
  ngoLng,
}: PickupGoogleMapProps) {
  const isLoaded = useApiIsLoaded();
  const loadingStatus = useApiLoadingStatus();
  const [routeMetrics, setRouteMetrics] = useState<RouteMetrics | null>(null);
  const [routeError, setRouteError] = useState<string | null>(null);

  const handleMetrics = useCallback((metrics: RouteMetrics | null, errorMsg: string | null) => {
    setRouteMetrics(metrics);
    setRouteError(errorMsg);
  }, []);

  if (
    loadingStatus === APILoadingStatus.FAILED ||
    loadingStatus === APILoadingStatus.AUTH_FAILURE
  ) {
    return (
      <PickupMapFallbackCard
        donorName={donorName}
        pickupAddress={pickupAddress}
        pickupLat={pickupLat}
        pickupLng={pickupLng}
        ngoName={ngoName}
        ngoAddress={ngoAddress}
        reason="Interactive map could not authenticate with Google Maps Platform. Check API key referrer restrictions and billing status."
      />
    );
  }

  const hasNgoOrigin =
    typeof ngoLat === 'number' &&
    typeof ngoLng === 'number' &&
    Number.isFinite(ngoLat) &&
    Number.isFinite(ngoLng);

  return (
    <div className="space-y-2.5">
      <div className="h-72 w-full rounded-xl overflow-hidden border border-slate-200 bg-slate-100 relative">
        {!isLoaded && (
          <div className="absolute inset-0 flex items-center justify-center text-xs font-medium text-slate-600 bg-slate-100 z-10">
            Loading Google Maps...
          </div>
        )}
        <GoogleMap
          mapId={DEMO_MAP_ID}
          defaultCenter={{ lat: pickupLat, lng: pickupLng }}
          defaultZoom={13}
          gestureHandling="cooperative"
          internalUsageAttributionIds={ATTRIBUTION_IDS}
          className="w-full h-full"
        >
          <AnchoredMarker
            position={{ lat: pickupLat, lng: pickupLng }}
            title={`Pickup: ${donorName}`}
            pinBackground="#047857"
            pinBorder="#064e3b"
            infoTitle={`${donorName} · ${foodName}`}
            infoSubtitle={pickupAddress}
          />

          {hasNgoOrigin && (
            <>
              <AnchoredMarker
                position={{ lat: ngoLat, lng: ngoLng }}
                title={`NGO Base: ${ngoName || 'Assigned NGO'}`}
                pinBackground="#0f172a"
                pinBorder="#020617"
                infoTitle={ngoName || 'Assigned NGO Dispatch'}
                infoSubtitle={ngoAddress || 'Volunteer dispatch point'}
              />
              <RouteOverlay
                originLat={ngoLat}
                originLng={ngoLng}
                destLat={pickupLat}
                destLng={pickupLng}
                onMetrics={handleMetrics}
              />
            </>
          )}
        </GoogleMap>
      </div>

      {routeMetrics && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-950">
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <RouteIcon className="w-3.5 h-3.5 text-emerald-800" />
            <span>
              NGO Dispatch Route ({ngoName || 'Volunteer Base'} &rarr; {donorName})
            </span>
          </span>
          <span className="font-mono tabular-nums font-semibold">
            {(routeMetrics.distanceMeters / 1000).toFixed(1)} km ·{' '}
            {Math.max(1, Math.round(routeMetrics.durationMillis / 60000))} min drive
          </span>
        </div>
      )}

      {routeError && (
        <p className="text-[11px] text-amber-800 flex items-center gap-1.5">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          <span>
            Live route polyline unavailable ({routeError}). Pins and Google Maps turn-by-turn link remain active.
          </span>
        </p>
      )}
    </div>
  );
}

export function PickupGoogleMap(props: PickupGoogleMapProps) {
  const apiKey = getConfiguredMapsApiKey();
  if (!apiKey) {
    return (
      <PickupMapFallbackCard
        donorName={props.donorName}
        pickupAddress={props.pickupAddress}
        pickupLat={props.pickupLat}
        pickupLng={props.pickupLng}
        ngoName={props.ngoName}
        ngoAddress={props.ngoAddress}
        reason="Add VITE_GOOGLE_MAPS_API_KEY in your Secrets / Google Maps settings to render interactive Google Maps & route polylines directly inside the tracker."
      />
    );
  }
  return <LivePickupGoogleMapInner {...props} />;
}

interface DonationsOverviewGoogleMapProps {
  donations: Donation[];
  onReserveClick: (donation: Donation) => void;
}

function DonationMapPin({
  donation,
  isSelected,
  onSelect,
  onClose,
  onReserve,
}: {
  donation: Donation;
  isSelected: boolean;
  onSelect: () => void;
  onClose: () => void;
  onReserve: () => void;
}) {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const isVeg = donation.foodType === 'veg';

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: donation.pickupLat, lng: donation.pickupLng }}
        title={`${donation.foodName} (${donation.remainingPortions} portions)`}
        onClick={onSelect}
      >
        <Pin
          background={isVeg ? '#047857' : '#b45309'}
          borderColor={isVeg ? '#064e3b' : '#78350f'}
          glyphColor="#ffffff"
        />
      </AdvancedMarker>
      {isSelected && marker && (
        <InfoWindow anchor={marker} maxWidth={260} onCloseClick={onClose}>
          <div className="space-y-2 pr-1 text-xs text-slate-800">
            <div>
              <p className="font-semibold text-slate-500">
                {isVeg ? 'Vegetarian' : 'Non-Vegetarian'} · {donation.remainingPortions} portions
              </p>
              <p className="font-bold text-slate-900 mt-0.5">{donation.foodName}</p>
              <p className="text-slate-600 mt-0.5">{donation.donorName}</p>
              <p className="text-slate-500">{donation.pickupAddress}</p>
            </div>
            <button
              type="button"
              onClick={onReserve}
              className="w-full px-3 py-1.5 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-md cursor-pointer"
            >
              Reserve Food
            </button>
          </div>
        </InfoWindow>
      )}
    </>
  );
}

function LiveDonationsOverviewGoogleMapInner({
  donations,
  onReserveClick,
}: DonationsOverviewGoogleMapProps) {
  const isLoaded = useApiIsLoaded();
  const loadingStatus = useApiLoadingStatus();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const center =
    donations.length > 0
      ? { lat: donations[0].pickupLat, lng: donations[0].pickupLng }
      : { lat: 28.6139, lng: 77.209 };

  if (
    loadingStatus === APILoadingStatus.FAILED ||
    loadingStatus === APILoadingStatus.AUTH_FAILURE
  ) {
    return (
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-5 text-xs text-slate-700">
        Interactive Google Map could not load. Verify your Google Maps API key restrictions and billing configuration.
      </div>
    );
  }

  return (
    <div className="h-80 w-full rounded-xl overflow-hidden border border-slate-200 bg-slate-100 relative">
      {!isLoaded && (
        <div className="absolute inset-0 flex items-center justify-center text-xs font-medium text-slate-600 bg-slate-100 z-10">
          Loading Pickup Locations Map...
        </div>
      )}
      <GoogleMap
        mapId={DEMO_MAP_ID}
        defaultCenter={center}
        defaultZoom={11}
        gestureHandling="cooperative"
        internalUsageAttributionIds={ATTRIBUTION_IDS}
        className="w-full h-full"
      >
        {donations.map((donation) => (
          <DonationMapPin
            key={donation.id}
            donation={donation}
            isSelected={selectedId === donation.id}
            onSelect={() => setSelectedId(donation.id)}
            onClose={() => setSelectedId(null)}
            onReserve={() => {
              setSelectedId(null);
              onReserveClick(donation);
            }}
          />
        ))}
      </GoogleMap>
    </div>
  );
}

export function DonationsOverviewGoogleMap(props: DonationsOverviewGoogleMapProps) {
  const apiKey = getConfiguredMapsApiKey();
  if (!apiKey) {
    return (
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-slate-900">
            Interactive Pickup Locations Map ({props.donations.length} active batches)
          </p>
          <p className="text-xs text-slate-600">
            Configure <code className="font-mono">VITE_GOOGLE_MAPS_API_KEY</code> in Secrets / Google Maps settings to display interactive Google Maps pins for all Vegetarian and Non-Vegetarian food batches.
          </p>
        </div>
        {props.donations[0] && (
          <a
            href={`https://www.google.com/maps/search/?api=1&query=${props.donations[0].pickupLat},${props.donations[0].pickupLng}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg shrink-0"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Open Nearest Location</span>
          </a>
        )}
      </div>
    );
  }

  return <LiveDonationsOverviewGoogleMapInner {...props} />;
}
