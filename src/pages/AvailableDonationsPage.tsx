import { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  ExternalLink,
  MapPin,
  ShieldCheck,
  Utensils,
  X,
} from 'lucide-react';
import { APP_IMAGES } from '../assets.ts';
import { reserveDonationInFirestore } from '../services/firestoreService.ts';
import type { Donation, FoodType, Organization, PickupReservation } from '../types.ts';

interface AvailableDonationsPageProps {
  user: User;
  donations: Donation[];
  organizations: Organization[];
  pickups: PickupReservation[];
  activeOrg: Organization | null;
  onGoToDonate: () => void;
  onGoToPickups: () => void;
  onOpenProfileMenu: () => void;
}

function formatTimeRemaining(isoDeadline: string, nowMs: number): { label: string; expired: boolean } {
  const diff = Date.parse(isoDeadline) - nowMs;
  if (Number.isNaN(diff) || diff <= 0) {
    return { label: 'Expired', expired: true };
  }
  const mins = Math.floor(diff / 60000);
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  if (hrs > 0) {
    return { label: `${hrs}h ${remMins}m left`, expired: false };
  }
  return { label: `${remMins}m left`, expired: false };
}

function formatAgeHours(isoPrepared: string, nowMs: number): string {
  const diff = nowMs - Date.parse(isoPrepared);
  if (Number.isNaN(diff) || diff < 0) return 'Just prepared';
  const hrs = diff / 3600000;
  if (hrs < 1) return `${Math.max(1, Math.round(hrs * 60))}m ago`;
  return `${hrs.toFixed(1)}h ago`;
}

function toLocalDateTimeInput(ms: number): string {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export function AvailableDonationsPage({
  user,
  donations,
  organizations,
  pickups,
  activeOrg,
  onGoToDonate,
  onGoToPickups,
  onOpenProfileMenu,
}: AvailableDonationsPageProps) {
  const [foodFilter, setFoodFilter] = useState<'all' | FoodType>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showMapView, setShowMapView] = useState(false);
  const [selectedMapDonationId, setSelectedMapDonationId] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Reservation modal state
  const [selectedDonation, setSelectedDonation] = useState<Donation | null>(null);
  const [portionsToReserve, setPortionsToReserve] = useState(1);
  const [pickupTimeInput, setPickupTimeInput] = useState('');
  const [courierName, setCourierName] = useState('');
  const [courierPhone, setCourierPhone] = useState('');
  const [reserveError, setReserveError] = useState('');
  const [reserving, setReserving] = useState(false);

  // Page-level feedback banner
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(id);
  }, []);

  const availableDonations = donations.filter(
    (d) => d.status === 'available' && d.remainingPortions > 0 && d.safetyCheck?.passed
  );

  const filteredDonations = availableDonations.filter((d) => {
    const matchesType = foodFilter === 'all' || d.foodType === foodFilter;
    const matchesSearch =
      !searchQuery.trim() ||
      d.foodName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      d.donorName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      d.pickupAddress.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesType && matchesSearch;
  });

  const mapDonation =
    filteredDonations.find((d) => d.id === selectedMapDonationId) ??
    filteredDonations[0] ??
    null;

  const totalActivePortions = availableDonations.reduce((sum, d) => sum + d.remainingPortions, 0);
  const verifiedNgoCount = organizations.filter(
    (o) => o.role === 'ngo' && o.verificationStatus === 'verified'
  ).length;
  const totalRescuedPortions = pickups.reduce((sum, p) => sum + p.portionsReserved, 0);

  const openReservationModal = (donation: Donation) => {
    setSelectedDonation(donation);
    setPortionsToReserve(donation.remainingPortions);
    const defaultPickupMs = Math.min(
      Date.now() + 30 * 60 * 1000,
      Date.parse(donation.pickupDeadline) - 5 * 60 * 1000
    );
    setPickupTimeInput(
      toLocalDateTimeInput(Math.max(Date.now() + 10 * 60 * 1000, defaultPickupMs))
    );
    setCourierName(activeOrg?.contactPerson || '');
    setCourierPhone(activeOrg?.phone || '');
    setReserveError('');
  };

  const handleReserveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDonation) return;
    setReserveError('');

    if (!activeOrg) {
      setReserveError('Please select an NGO account from the profile menu before reserving.');
      return;
    }

    const scheduledIso = new Date(pickupTimeInput).toISOString();
    setReserving(true);
    try {
      const pickup = await reserveDonationInFirestore(user, selectedDonation, activeOrg, {
        portionsRequested: portionsToReserve,
        scheduledPickupTime: scheduledIso,
        courierName,
        courierPhone,
      });

      setSelectedDonation(null);
      setBanner({
        type: 'success',
        message: `Reserved ${pickup.portionsReserved} portions of "${pickup.foodName}" for ${activeOrg.name}.`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Reservation rejected.';
      setReserveError(msg);
      setBanner({ type: 'error', message: msg });
    } finally {
      setReserving(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Hero Digital Dashboard with Background Image of Food in the Plate */}
      <section className="relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-900">
        <img
          src={APP_IMAGES.heroPlate}
          alt="Nutritious plated meal ready for community food rescue"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-slate-950/90 via-slate-950/75 to-slate-900/50" />

        <div className="relative z-10 px-6 py-10 sm:px-10 sm:py-14 max-w-3xl">
          <p className="text-xs font-medium text-emerald-300 tracking-wide">
            Surplus Food Rescue Network · 12-Hour Safety Verified
          </p>
          <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-bold text-white leading-tight mt-2 text-balance">
            Connect surplus canteen meals with verified community NGOs in real time.
          </h1>
          <p className="text-sm sm:text-base text-slate-200 mt-3 max-w-2xl leading-relaxed">
            Every listed meal passes AI kitchen hygiene verification and strict 12-hour freshness checks. Verified NGOs can reserve portions for pickup within a 1-hour dispatch window.
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onGoToDonate}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-600 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Donate Surplus Food
            </button>
            <button
              type="button"
              onClick={onOpenProfileMenu}
              className="px-5 py-2.5 text-sm font-medium text-white bg-white/15 hover:bg-white/25 border border-white/25 rounded-lg backdrop-blur-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Switch Donor / NGO Account
            </button>
          </div>
        </div>
      </section>

      {/* 4-Column KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Available Portions Now</p>
          <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
            {totalActivePortions}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Across {availableDonations.length} active batches
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Verified NGO Partners</p>
          <p className="text-2xl font-bold text-emerald-800 mt-1 tabular-nums">
            {verifiedNgoCount}
          </p>
          <p className="text-xs text-slate-500 mt-1">Authorized for 1h pickup reserve</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Portions Rescued</p>
          <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
            {totalRescuedPortions}
          </p>
          <p className="text-xs text-slate-500 mt-1">Tracked to NGO distribution</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Safety Standard</p>
          <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
            12h max
          </p>
          <p className="text-xs text-slate-500 mt-1">Covered &amp; AI kitchen checked</p>
        </div>
      </section>

      {/* Inline Feedback Banner (Reservation Accepted / Rejected) */}
      {banner && (
        <div
          role="alert"
          className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            banner.type === 'error'
              ? 'bg-red-50 border-red-200 text-red-900'
              : 'bg-emerald-50 border-emerald-200 text-emerald-950'
          }`}
        >
          <div className="flex items-start gap-2.5">
            {banner.type === 'error' ? (
              <AlertTriangle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
            )}
            <p className="text-sm font-medium">{banner.message}</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {banner.type === 'success' && (
              <button
                type="button"
                onClick={onGoToPickups}
                className="px-3 py-1.5 text-xs font-semibold bg-emerald-800 text-white rounded-lg hover:bg-emerald-900 cursor-pointer whitespace-nowrap"
              >
                Track in My Pickups
              </button>
            )}
            <button
              type="button"
              onClick={() => setBanner(null)}
              className="p-1 text-slate-500 hover:text-slate-900 cursor-pointer"
              aria-label="Dismiss message"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Food Type Options (Vegetarian & Non-Vegetarian visual selectors + Search) */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900">Available Surplus Food</h2>
            <p className="text-sm text-slate-600 mt-0.5">
              Filter by Vegetarian or Non-Vegetarian items and reserve within a 1-hour pickup window.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search dish, canteen, or address..."
              className="w-full sm:w-64 px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
            />
            <button
              type="button"
              onClick={() => setShowMapView((v) => !v)}
              className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                showMapView
                  ? 'bg-emerald-800 text-white border-emerald-800'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              <MapPin className="w-3.5 h-3.5" />
              <span>{showMapView ? 'Hide Pickup Map' : 'View Pickup Map'}</span>
            </button>
          </div>
        </div>

        {showMapView && (
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            {mapDonation ? (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                <div className="lg:col-span-5 flex flex-col justify-between space-y-3">
                  <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                    {filteredDonations.map((d) => {
                      const active = d.id === mapDonation.id;
                      return (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => setSelectedMapDonationId(d.id)}
                          className={`w-full text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                            active
                              ? 'border-emerald-700 bg-emerald-50/60'
                              : 'border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          <p className="text-xs text-slate-500">
                            {d.foodType === 'veg' ? 'Vegetarian' : 'Non-Vegetarian'} ·{' '}
                            <span className="tabular-nums font-medium text-slate-700">
                              {d.remainingPortions} portions
                            </span>
                          </p>
                          <p className="text-sm font-bold text-slate-900 mt-0.5 truncate">
                            {d.foodName}
                          </p>
                          <p className="text-xs text-slate-600 truncate">
                            {d.donorName} · {d.pickupAddress}
                          </p>
                        </button>
                      );
                    })}
                  </div>

                  <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                    <a
                      href={`https://www.google.com/maps/dir/?api=1&destination=${mapDonation.pickupLat},${mapDonation.pickupLng}&travelmode=driving`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800 hover:underline"
                    >
                      <span>Open Google Maps Directions</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                    <button
                      type="button"
                      onClick={() => openReservationModal(mapDonation)}
                      className="px-3.5 py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg cursor-pointer"
                    >
                      Reserve Selected Food
                    </button>
                  </div>
                </div>

                <div className="lg:col-span-7 min-h-[280px] rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
                  <iframe
                    title={`Pickup location map for ${mapDonation.foodName}`}
                    src={`https://maps.google.com/maps?q=${mapDonation.pickupLat},${mapDonation.pickupLng}&z=15&output=embed`}
                    className="w-full h-full min-h-[280px] border-0"
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                  />
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-600 text-center py-6">
                No matching active donation locations to show on the map.
              </p>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <button
            type="button"
            onClick={() => setFoodFilter('all')}
            className={`text-left p-4 rounded-xl border transition-colors flex items-center gap-4 cursor-pointer ${
              foodFilter === 'all'
                ? 'border-emerald-700 bg-emerald-50/50'
                : 'border-slate-200 bg-white hover:bg-slate-50'
            }`}
          >
            <div className="w-16 h-12 rounded-lg overflow-hidden bg-slate-100 shrink-0">
              <img
                src={APP_IMAGES.heroPlate}
                alt="All surplus meals"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900">All Available Meals</p>
              <p className="text-xs text-slate-500 tabular-nums mt-0.5">
                {availableDonations.length} verified batches
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setFoodFilter('veg')}
            className={`text-left p-4 rounded-xl border transition-colors flex items-center gap-4 cursor-pointer ${
              foodFilter === 'veg'
                ? 'border-emerald-700 bg-emerald-50/50'
                : 'border-slate-200 bg-white hover:bg-slate-50'
            }`}
          >
            <div className="w-16 h-12 rounded-lg overflow-hidden bg-slate-100 shrink-0">
              <img
                src={APP_IMAGES.vegOption}
                alt="Vegetarian food items"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900">Vegetarian Items</p>
              <p className="text-xs text-slate-500 tabular-nums mt-0.5">
                {availableDonations.filter((d) => d.foodType === 'veg').length} veg batches
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setFoodFilter('non-veg')}
            className={`text-left p-4 rounded-xl border transition-colors flex items-center gap-4 cursor-pointer ${
              foodFilter === 'non-veg'
                ? 'border-emerald-700 bg-emerald-50/50'
                : 'border-slate-200 bg-white hover:bg-slate-50'
            }`}
          >
            <div className="w-16 h-12 rounded-lg overflow-hidden bg-slate-100 shrink-0">
              <img
                src={APP_IMAGES.nonVegOption}
                alt="Non-vegetarian food items"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900">Non-Vegetarian Items</p>
              <p className="text-xs text-slate-500 tabular-nums mt-0.5">
                {availableDonations.filter((d) => d.foodType === 'non-veg').length} non-veg batches
              </p>
            </div>
          </button>
        </div>

        {/* Donations Grid */}
        {filteredDonations.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
            <Utensils className="w-8 h-8 text-slate-400 mx-auto" />
            <h3 className="text-base font-bold text-slate-900 mt-3">
              No matching donations available right now
            </h3>
            <p className="text-sm text-slate-600 mt-1 max-w-md mx-auto">
              Switch filters or publish a new surplus food donation after running the AI kitchen safety check.
            </p>
            <button
              type="button"
              onClick={onGoToDonate}
              className="mt-4 px-4 py-2 text-sm font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg cursor-pointer"
            >
              Publish a Donation
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredDonations.map((donation) => {
              const countdown = formatTimeRemaining(donation.pickupDeadline, nowMs);
              const foodPhoto =
                donation.foodType === 'veg' ? APP_IMAGES.vegOption : APP_IMAGES.nonVegOption;
              const mapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${donation.pickupLat},${donation.pickupLng}`;

              return (
                <article
                  key={donation.id}
                  className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col"
                >
                  <div className="relative aspect-[4/3] bg-slate-100">
                    <img
                      src={foodPhoto}
                      alt={donation.foodName}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/75 to-transparent" />
                    <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between text-xs font-medium text-white">
                      <span>
                        {donation.foodType === 'veg' ? 'Vegetarian' : 'Non-Vegetarian'} ·{' '}
                        <span className="tabular-nums">{donation.remainingPortions} portions</span>
                      </span>
                      <span className="font-mono tabular-nums">{countdown.label}</span>
                    </div>
                  </div>

                  <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                    <div className="space-y-2.5">
                      <h3 className="text-base font-bold text-slate-900 leading-snug">
                        {donation.foodName}
                      </h3>

                      <p className="text-xs text-slate-500">
                        {donation.donorName} · Prepared {formatAgeHours(donation.preparedAt, nowMs)}
                      </p>

                      <div className="text-xs text-slate-600 space-y-1.5 pt-1">
                        <p className="flex items-start gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                          <span>{donation.pickupAddress}</span>
                        </p>
                        <p className="flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span className="tabular-nums">
                            Pickup deadline:{' '}
                            {new Date(donation.pickupDeadline).toLocaleString([], {
                              month: 'short',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </p>
                        <p className="flex items-start gap-1.5 text-emerald-800">
                          <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5" />
                          <span>
                            AI Verified: {donation.safetyCheck.hygieneAssessment}
                          </span>
                        </p>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                      <a
                        href={mapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap"
                      >
                        <span>Directions</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>

                      <button
                        type="button"
                        onClick={() => openReservationModal(donation)}
                        disabled={countdown.expired}
                        className="px-4 py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap"
                      >
                        {countdown.expired ? 'Expired' : 'Reserve Food'}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Reservation Modal */}
      {selectedDonation && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 space-y-5 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-slate-500">NGO Food Reservation</p>
                <h3 className="text-lg font-bold text-slate-900 mt-0.5">
                  {selectedDonation.foodName}
                </h3>
                <p className="text-xs text-slate-600 mt-1">
                  {selectedDonation.donorName} · {selectedDonation.remainingPortions} portions available
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDonation(null)}
                aria-label="Close reservation dialog"
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Active Organization Gate Status */}
            {activeOrg && (
              <div
                className={`p-3.5 rounded-lg border text-xs ${
                  activeOrg.role === 'ngo' && activeOrg.verificationStatus === 'verified'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-amber-50 border-amber-200 text-amber-900'
                }`}
              >
                <p className="font-semibold">
                  Reserving as: {activeOrg.name} ({activeOrg.verifiedId})
                </p>
                {activeOrg.role !== 'ngo' ? (
                  <p className="mt-1">
                    Donor accounts cannot reserve donations. Switch to a Verified NGO in the Profile menu to reserve.
                  </p>
                ) : activeOrg.verificationStatus !== 'verified' ? (
                  <p className="mt-1">
                    Status is <strong>{activeOrg.verificationStatus}</strong>. Reservations from unverified organizations will be rejected.
                  </p>
                ) : (
                  <p className="mt-1">
                    Verified NGO confirmed. Pickup must be scheduled within 1 hour of reservation.
                  </p>
                )}
              </div>
            )}

            <form onSubmit={handleReserveSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Portions to Reserve
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={selectedDonation.remainingPortions}
                    value={portionsToReserve}
                    onChange={(e) => setPortionsToReserve(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Pickup Time (Max 1 hour window)
                  </label>
                  <input
                    type="datetime-local"
                    value={pickupTimeInput}
                    onChange={(e) => setPickupTimeInput(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-700"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Volunteer / Pickup Person Name
                  </label>
                  <input
                    type="text"
                    value={courierName}
                    onChange={(e) => setCourierName(e.target.value)}
                    placeholder="e.g. Vikram Singh"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Pickup Contact Phone
                  </label>
                  <input
                    type="text"
                    value={courierPhone}
                    onChange={(e) => setCourierPhone(e.target.value)}
                    placeholder="+91 98..."
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
                  />
                </div>
              </div>

              {reserveError && (
                <div
                  role="alert"
                  className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-800 flex items-start gap-2"
                >
                  <AlertTriangle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
                  <span>{reserveError}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedDonation(null)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={reserving}
                  className="px-4 py-2 text-sm font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg disabled:opacity-50 cursor-pointer"
                >
                  {reserving ? 'Submitting...' : 'Confirm Reservation'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
