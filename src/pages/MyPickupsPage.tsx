import { useState } from 'react';
import type { User } from 'firebase/auth';
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  MapPin,
  Navigation,
  Phone,
  Truck,
  User as UserIcon,
} from 'lucide-react';
import { APP_IMAGES } from '../assets.ts';
import { updatePickupStatusInFirestore } from '../services/firestoreService.ts';
import type { Donation, Organization, PickupReservation, PickupStatus } from '../types.ts';

function estimateDistanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const earthRadiusKm = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return earthRadiusKm * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

interface MyPickupsPageProps {
  user: User;
  pickups: PickupReservation[];
  donations: Donation[];
  organizations: Organization[];
  activeOrg: Organization | null;
  onGoToDonations: () => void;
}

const STATUS_STEPS: Array<{ key: PickupStatus; label: string }> = [
  { key: 'reserved', label: 'Reserved' },
  { key: 'en_route', label: 'En Route' },
  { key: 'picked_up', label: 'Picked Up' },
  { key: 'completed', label: 'Completed' },
];

export function MyPickupsPage({
  user,
  pickups,
  donations,
  organizations,
  activeOrg,
  onGoToDonations,
}: MyPickupsPageProps) {
  const [filter, setFilter] = useState<'all' | 'active' | 'completed'>('all');
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [expandedMapId, setExpandedMapId] = useState<string | null>(
    () => pickups.find((p) => p.status !== 'completed')?.id ?? pickups[0]?.id ?? null
  );
  const [errorMsg, setErrorMsg] = useState('');

  const filteredPickups = pickups.filter((p) => {
    if (filter === 'active') return p.status !== 'completed';
    if (filter === 'completed') return p.status === 'completed';
    return true;
  });

  const handleStatusChange = async (pickup: PickupReservation, nextStatus: PickupStatus) => {
    setErrorMsg('');
    setUpdatingId(pickup.id);
    try {
      const parentDonation = donations.find((d) => d.id === pickup.donationId);
      await updatePickupStatusInFirestore(user, pickup, nextStatus, parentDonation);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not update pickup status.');
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-8">
      {/* Feature Header Card with Pickup Delivery Tracker Imagery */}
      <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-center space-y-3">
          <p className="text-xs font-semibold text-emerald-800">
            Live Pickup Tracker &amp; Route Guidance
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 text-balance">
            My Pickups &amp; Google Maps Dispatch
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed max-w-2xl">
            Monitor meal availability windows, scheduled pickup times, assigned volunteer details, Google Maps turn-by-turn directions, and live completion status from reservation to final handoff.
          </p>
          {activeOrg && (
            <p className="text-xs text-slate-500">
              Viewing as: <strong className="text-slate-800">{activeOrg.name}</strong> ·{' '}
              <span className="font-mono">{activeOrg.verifiedId}</span>
            </p>
          )}
        </div>
        <div className="lg:col-span-5 min-h-[200px] bg-slate-100">
          <img
            src={APP_IMAGES.pickupTracker}
            alt="Volunteer loading insulated food donation containers for pickup"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
      </section>

      {/* Filter Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg self-start">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              filter === 'all'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All Pickups ({pickups.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('active')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              filter === 'active'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Active ({pickups.filter((p) => p.status !== 'completed').length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('completed')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              filter === 'completed'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Completed ({pickups.filter((p) => p.status === 'completed').length})
          </button>
        </div>

        <button
          type="button"
          onClick={onGoToDonations}
          className="text-xs font-semibold text-emerald-800 hover:underline self-start sm:self-auto cursor-pointer"
        >
          Browse More Available Donations &rarr;
        </button>
      </div>

      {errorMsg && (
        <div role="alert" className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
          {errorMsg}
        </div>
      )}

      {filteredPickups.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <Truck className="w-8 h-8 text-slate-400 mx-auto" />
          <h3 className="text-base font-bold text-slate-900 mt-3">No pickups in this view</h3>
          <p className="text-sm text-slate-600 mt-1">
            Verified NGOs can reserve available food donations to start live pickup tracking.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {filteredPickups.map((pickup) => {
            const currentIdx = STATUS_STEPS.findIndex((s) => s.key === pickup.status);
            const ngoOrg = organizations.find((o) => o.id === pickup.ngoId);
            const hasNgoCoords =
              typeof ngoOrg?.lat === 'number' &&
              typeof ngoOrg?.lng === 'number' &&
              Number.isFinite(ngoOrg.lat) &&
              Number.isFinite(ngoOrg.lng);
            const googleMapsDirectionsUrl = hasNgoCoords
              ? `https://www.google.com/maps/dir/?api=1&origin=${ngoOrg.lat},${ngoOrg.lng}&destination=${pickup.pickupLat},${pickup.pickupLng}&travelmode=driving`
              : `https://www.google.com/maps/dir/?api=1&destination=${pickup.pickupLat},${pickup.pickupLng}&travelmode=driving`;
            const googleMapsEmbedUrl = `https://maps.google.com/maps?q=${pickup.pickupLat},${pickup.pickupLng}&z=15&output=embed`;
            const distanceKm = hasNgoCoords
              ? estimateDistanceKm(ngoOrg.lat, ngoOrg.lng, pickup.pickupLat, pickup.pickupLng)
              : null;
            const estMinutes =
              distanceKm !== null ? Math.max(6, Math.round(distanceKm * 3.2)) : null;
            const isExpanded = expandedMapId === pickup.id;

            return (
              <article
                key={pickup.id}
                className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
              >
                {/* Header */}
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-xs text-slate-500">
                      {pickup.foodType === 'veg' ? 'Vegetarian' : 'Non-Vegetarian'} ·{' '}
                      <span className="tabular-nums font-medium text-slate-700">
                        {pickup.portionsReserved} portions
                      </span>{' '}
                      · Donor: {pickup.donorName}
                    </p>
                    <h2 className="text-lg font-bold text-slate-900">{pickup.foodName}</h2>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {pickup.status === 'completed' ? (
                      <span className="inline-flex items-center gap-1.5 text-sm font-bold text-emerald-800">
                        <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                        Completed
                      </span>
                    ) : (
                      <span className="text-sm font-semibold text-amber-700 capitalize">
                        Status: {pickup.status.replace('_', ' ')}
                      </span>
                    )}
                  </div>
                </div>

                {/* Progress Stepper */}
                <div className="grid grid-cols-4 gap-2 pt-1">
                  {STATUS_STEPS.map((step, idx) => {
                    const done = idx <= currentIdx;
                    return (
                      <div key={step.key} className="space-y-1.5">
                        <div
                          className={`h-1.5 rounded-full transition-colors ${
                            done ? 'bg-emerald-700' : 'bg-slate-200'
                          }`}
                        />
                        <p
                          className={`text-xs font-medium ${
                            done ? 'text-slate-900' : 'text-slate-400'
                          }`}
                        >
                          {step.label}
                        </p>
                      </div>
                    );
                  })}
                </div>

                {/* Tracking Details Grid */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-3 border-t border-slate-100 text-xs">
                  {/* Availability & Pickup Timing */}
                  <div className="space-y-1.5">
                    <p className="font-semibold text-slate-900 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-slate-500" />
                      Schedule &amp; Availability
                    </p>
                    <p className="text-slate-600 tabular-nums">
                      Food available:{' '}
                      <span className="text-slate-900 font-medium">
                        {new Date(pickup.availableAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </p>
                    <p className="text-slate-600 tabular-nums">
                      Scheduled pickup:{' '}
                      <span className="text-slate-900 font-medium">
                        {new Date(pickup.scheduledPickupTime).toLocaleString([], {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </p>
                    <p className="text-slate-500 tabular-nums">
                      Deadline:{' '}
                      {new Date(pickup.pickupDeadline).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                  </div>

                  {/* Who Is Going To Pick Up */}
                  <div className="space-y-1.5">
                    <p className="font-semibold text-slate-900 flex items-center gap-1.5">
                      <UserIcon className="w-3.5 h-3.5 text-slate-500" />
                      Pickup Team Details
                    </p>
                    <p className="text-slate-900 font-medium">{pickup.courierName}</p>
                    <p className="text-slate-600 flex items-center gap-1 tabular-nums">
                      <Phone className="w-3 h-3 text-slate-400" />
                      {pickup.courierPhone}
                    </p>
                    <p className="text-slate-600">
                      NGO: {pickup.ngoName} ·{' '}
                      <span className="font-mono text-slate-700">{pickup.ngoVerifiedId}</span>
                    </p>
                    <a
                      href={pickup.ngoWebsiteUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-emerald-800 font-medium hover:underline"
                    >
                      <span>Visit NGO Website</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>

                  {/* Pickup Place & Google Maps Navigation */}
                  <div className="space-y-2">
                    <p className="font-semibold text-slate-900 flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-slate-500" />
                      Pickup Location
                    </p>
                    <p className="text-slate-600">{pickup.pickupAddress}</p>
                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      <a
                        href={googleMapsDirectionsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors"
                      >
                        <Navigation className="w-3.5 h-3.5" />
                        <span>Google Maps Directions</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => setExpandedMapId(isExpanded ? null : pickup.id)}
                        className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                      >
                        {isExpanded ? 'Hide Map Preview' : 'Pickup Map & Route'}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Expandable Billing-Free Google Maps Preview & Dispatch Summary */}
                {isExpanded && (
                  <div className="pt-2 space-y-2.5">
                    {distanceKm !== null && estMinutes !== null && (
                      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-950">
                        <span className="font-semibold">
                          Dispatch Route: {ngoOrg?.name ?? pickup.ngoName} &rarr; {pickup.donorName}
                        </span>
                        <span className="font-mono tabular-nums font-semibold">
                          ~{distanceKm.toFixed(1)} km · ~{estMinutes} min drive
                        </span>
                      </div>
                    )}
                    <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-100 h-64">
                      <iframe
                        title={`Google Map for ${pickup.foodName} pickup`}
                        src={googleMapsEmbedUrl}
                        className="w-full h-full border-0"
                        loading="lazy"
                        referrerPolicy="no-referrer-when-downgrade"
                      />
                    </div>
                    <p className="text-[11px] font-mono text-slate-500 tabular-nums">
                      Pickup coordinates: {pickup.pickupLat.toFixed(4)}, {pickup.pickupLng.toFixed(4)} · Open &ldquo;Google Maps Directions&rdquo; above for live turn-by-turn navigation.
                    </p>
                  </div>
                )}

                {/* Status Progression Actions */}
                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs text-slate-500 tabular-nums">
                    {pickup.completedAt
                      ? `Completed on ${new Date(pickup.completedAt).toLocaleString()}`
                      : `Reserved on ${new Date(pickup.reservedAt).toLocaleString()}`}
                  </p>

                  {pickup.status !== 'completed' ? (
                    <div className="flex flex-wrap items-center gap-2">
                      {pickup.status === 'reserved' && (
                        <button
                          type="button"
                          disabled={updatingId === pickup.id}
                          onClick={() => handleStatusChange(pickup, 'en_route')}
                          className="px-3.5 py-2 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                        >
                          Mark En Route
                        </button>
                      )}
                      {(pickup.status === 'reserved' || pickup.status === 'en_route') && (
                        <button
                          type="button"
                          disabled={updatingId === pickup.id}
                          onClick={() => handleStatusChange(pickup, 'picked_up')}
                          className="px-3.5 py-2 text-xs font-semibold text-emerald-900 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                        >
                          Mark Picked Up
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={updatingId === pickup.id}
                        onClick={() => handleStatusChange(pickup, 'completed')}
                        className="px-4 py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                      >
                        {updatingId === pickup.id ? 'Updating...' : 'Mark Completed'}
                      </button>
                    </div>
                  ) : (
                    <span className="text-xs font-semibold text-emerald-800">
                      Pickup Verified &amp; Completed
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
