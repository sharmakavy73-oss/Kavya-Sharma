import { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Upload,
} from 'lucide-react';
import { APP_IMAGES } from '../assets.ts';
import { publishDonationToFirestore } from '../services/firestoreService.ts';
import type { Donation, FoodType, Organization, SafetyCheckResult } from '../types.ts';

interface DonateSafetyPageProps {
  user: User;
  activeOrg: Organization | null;
  organizations: Organization[];
  onGoToDonations: () => void;
}

function toLocalDateTimeInput(ms: number): string {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

async function fetchImageAsDataUrl(url: string): Promise<string> {
  const res = await fetch(url);
  const blob = await res.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result));
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

export function DonateSafetyPage({
  user,
  activeOrg,
  organizations,
  onGoToDonations,
}: DonateSafetyPageProps) {
  const defaultDonor =
    activeOrg?.role === 'donor'
      ? activeOrg
      : organizations.find((o) => o.role === 'donor') ?? null;

  const [foodName, setFoodName] = useState('');
  const [foodType, setFoodType] = useState<FoodType>('veg');
  const [portions, setPortions] = useState(20);
  const [preparedAtInput, setPreparedAtInput] = useState(() =>
    toLocalDateTimeInput(Date.now() - 60 * 60 * 1000)
  );
  const [pickupDeadlineInput, setPickupDeadlineInput] = useState(() =>
    toLocalDateTimeInput(Date.now() + 3 * 60 * 60 * 1000)
  );
  const [pickupAddress, setPickupAddress] = useState(
    defaultDonor?.address || 'Building 4, University Main Dining Hall'
  );
  const [contactPerson, setContactPerson] = useState(
    defaultDonor?.contactPerson || 'Arjun Verma'
  );
  const [contactPhone, setContactPhone] = useState(
    defaultDonor?.phone || '+91 98110 44210'
  );

  // Safety verification states
  const [isEdible, setIsEdible] = useState(true);
  const [isCovered, setIsCovered] = useState(true);
  const [cleanEnvironmentConfirmed, setCleanEnvironmentConfirmed] = useState(true);
  const [kitchenPhotoDataUrl, setKitchenPhotoDataUrl] = useState<string>('');
  const [kitchenPhotoName, setKitchenPhotoName] = useState<string>('');

  const [checkingAi, setCheckingAi] = useState(false);
  const [safetyResult, setSafetyResult] = useState<SafetyCheckResult | null>(null);
  const [aiError, setAiError] = useState('');

  const [formError, setFormError] = useState('');
  const [publishing, setPublishing] = useState(false);
  const [publishedDonation, setPublishedDonation] = useState<Donation | null>(null);

  useEffect(() => {
    if (!defaultDonor) return;
    setPickupAddress(defaultDonor.address);
    setContactPerson(defaultDonor.contactPerson);
    setContactPhone(defaultDonor.phone);
  }, [defaultDonor]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setKitchenPhotoName(file.name);
    setSafetyResult(null);
    setAiError('');
    const reader = new FileReader();
    reader.onloadend = () => {
      setKitchenPhotoDataUrl(String(reader.result || ''));
    };
    reader.readAsDataURL(file);
  };

  const handleUseSampleKitchenPhoto = async () => {
    setAiError('');
    setSafetyResult(null);
    try {
      const dataUrl = await fetchImageAsDataUrl(APP_IMAGES.kitchenInspection);
      setKitchenPhotoDataUrl(dataUrl);
      setKitchenPhotoName('sample_clean_canteen_kitchen.jpg');
    } catch {
      setAiError('Unable to load sample kitchen image.');
    }
  };

  const runAiSafetyCheck = async (): Promise<SafetyCheckResult | null> => {
    setAiError('');
    setFormError('');

    const preparedIso = new Date(preparedAtInput).toISOString();
    const deadlineIso = new Date(pickupDeadlineInput).toISOString();

    setCheckingAi(true);
    try {
      const res = await fetch('/api/ai/safety-check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          foodName: foodName.trim(),
          foodType,
          preparedAt: preparedIso,
          pickupDeadline: deadlineIso,
          isEdible,
          isCovered,
          cleanEnvironmentConfirmed,
          kitchenPhotoUrl: kitchenPhotoDataUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAiError(data.error || 'AI safety check failed.');
        setSafetyResult(null);
        return null;
      }
      setSafetyResult(data as SafetyCheckResult);
      return data as SafetyCheckResult;
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Unable to reach AI safety checker.');
      return null;
    } finally {
      setCheckingAi(false);
    }
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setPublishedDonation(null);

    // Test 2: Empty food name validation
    if (!foodName.trim()) {
      setFormError('Food item name is required and cannot be empty.');
      return;
    }

    if (!Number.isFinite(portions) || portions <= 0) {
      setFormError('Portions must be greater than 0.');
      return;
    }

    const preparedMs = Date.parse(preparedAtInput);
    const deadlineMs = Date.parse(pickupDeadlineInput);
    const now = Date.now();

    if (Number.isNaN(preparedMs) || (now - preparedMs) / 3600000 > 12) {
      setFormError('Food prepared more than 12 hours ago fails safety compliance and cannot be published.');
      return;
    }

    // Test 3: Past pickup deadline validation
    if (Number.isNaN(deadlineMs) || deadlineMs <= now) {
      setFormError('Pickup deadline must be a future date and time.');
      return;
    }

    if (!isEdible || !isCovered || !cleanEnvironmentConfirmed) {
      setFormError('All food safety requirements (edible, covered, clean environment) must be met.');
      return;
    }

    if (!kitchenPhotoDataUrl) {
      setFormError('Please import a kitchen/preparation area photo and run the AI Safety Checker.');
      return;
    }

    if (!defaultDonor) {
      setFormError('A registered Canteen Donor organization is required to publish.');
      return;
    }

    let check = safetyResult;
    if (!check) {
      check = await runAiSafetyCheck();
    }

    if (!check || !check.passed) {
      setFormError(
        check?.warnings?.[0] ||
          'AI Assistant Food Checker flagged a safety issue. Resolve warnings before publishing.'
      );
      return;
    }

    setPublishing(true);
    try {
      const created = await publishDonationToFirestore(user, defaultDonor, {
        foodName: foodName.trim(),
        foodType,
        portions,
        pickupAddress,
        contactPerson,
        contactPhone,
        preparedAt: new Date(preparedAtInput).toISOString(),
        availableFrom: new Date().toISOString(),
        pickupDeadline: new Date(pickupDeadlineInput).toISOString(),
        isCovered,
        isEdible,
        cleanEnvironmentConfirmed,
        safetyCheck: check,
      });

      setPublishedDonation(created);
      setFoodName('');
      setSafetyResult(null);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not publish donation.');
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Feature Header Card with AI Kitchen Inspection Imagery */}
      <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-center space-y-3">
          <p className="text-xs font-semibold text-emerald-800">
            Donor Publishing &amp; AI Safety Gate
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 text-balance">
            Publish Surplus Food with AI Kitchen Safety Verification
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed max-w-2xl">
            Before any donation appears on the Available Donations dashboard, the AI Assistant Food Checker verifies that meals were prepared within the last 12 hours, are edible, properly covered, and made in a clean environment using your uploaded kitchen photo.
          </p>
          <p className="text-xs text-slate-500">
            Publishing as: <strong className="text-slate-800">{defaultDonor?.name || 'Campus Central Canteen'}</strong> ·{' '}
            <span className="font-mono">{defaultDonor?.verifiedId || 'FDC-DNR-2026-101'}</span>
          </p>
        </div>
        <div className="lg:col-span-5 min-h-[200px] bg-slate-100">
          <img
            src={APP_IMAGES.kitchenInspection}
            alt="Sanitary commercial kitchen with covered containers and food thermometer"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
      </section>

      {publishedDonation && (
        <div
          role="status"
          className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-emerald-950">
                Donation Published: {publishedDonation.foodName} ({publishedDonation.portions} portions)
              </p>
              <p className="text-xs text-emerald-800 mt-0.5">
                Passed AI safety inspection and is now visible to Verified NGOs on the dashboard.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onGoToDonations}
            className="px-4 py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
          >
            View Available Donations
          </button>
        </div>
      )}

      <form onSubmit={handlePublish} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Food Donation Details */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div>
            <h2 className="text-lg font-bold text-slate-900">1. Food &amp; Pickup Details</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              All fields are validated before publishing.
            </p>
          </div>

          <div>
            <label htmlFor="foodNameInput" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Food Item Name
            </label>
            <input
              id="foodNameInput"
              type="text"
              value={foodName}
              onChange={(e) => setFoodName(e.target.value)}
              placeholder="e.g. Vegetable Biryani & Raita Trays"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
            />
          </div>

          {/* Food Type Visual Selector with Veg / Non-Veg Images */}
          <div>
            <span className="block text-xs font-semibold text-slate-700 mb-1.5">
              Food Type Category
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setFoodType('veg')}
                className={`p-3 rounded-xl border text-left flex items-center gap-3 transition-colors cursor-pointer ${
                  foodType === 'veg'
                    ? 'border-emerald-700 bg-emerald-50/60'
                    : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <img
                  src={APP_IMAGES.vegOption}
                  alt="Vegetarian meal option"
                  referrerPolicy="no-referrer"
                  className="w-14 h-11 rounded-md object-cover shrink-0"
                />
                <div>
                  <p className="text-sm font-bold text-slate-900">Vegetarian</p>
                  <p className="text-xs text-slate-500">Plant-based / dairy meals</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setFoodType('non-veg')}
                className={`p-3 rounded-xl border text-left flex items-center gap-3 transition-colors cursor-pointer ${
                  foodType === 'non-veg'
                    ? 'border-emerald-700 bg-emerald-50/60'
                    : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <img
                  src={APP_IMAGES.nonVegOption}
                  alt="Non-vegetarian meal option"
                  referrerPolicy="no-referrer"
                  className="w-14 h-11 rounded-md object-cover shrink-0"
                />
                <div>
                  <p className="text-sm font-bold text-slate-900">Non-Vegetarian</p>
                  <p className="text-xs text-slate-500">Meat, poultry, or egg dishes</p>
                </div>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="portionsInput" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Portions Available
              </label>
              <input
                id="portionsInput"
                type="number"
                min={1}
                max={2000}
                value={portions}
                onChange={(e) => setPortions(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-700"
              />
            </div>

            <div>
              <label htmlFor="preparedAtInput" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Prepared Date &amp; Time (&le; 12h)
              </label>
              <input
                id="preparedAtInput"
                type="datetime-local"
                value={preparedAtInput}
                onChange={(e) => {
                  setPreparedAtInput(e.target.value);
                  setSafetyResult(null);
                }}
                className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-700"
              />
            </div>

            <div>
              <label htmlFor="pickupDeadlineInput" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Pickup Deadline (Future)
              </label>
              <input
                id="pickupDeadlineInput"
                type="datetime-local"
                value={pickupDeadlineInput}
                onChange={(e) => {
                  setPickupDeadlineInput(e.target.value);
                  setSafetyResult(null);
                }}
                className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-700"
              />
            </div>
          </div>

          <div>
            <label htmlFor="pickupAddressInput" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Pickup Address
            </label>
            <input
              id="pickupAddressInput"
              type="text"
              value={pickupAddress}
              onChange={(e) => setPickupAddress(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="contactPersonInput" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Donor Contact Person
              </label>
              <input
                id="contactPersonInput"
                type="text"
                value={contactPerson}
                onChange={(e) => setContactPerson(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
              />
            </div>
            <div>
              <label htmlFor="contactPhoneInput" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Contact Phone
              </label>
              <input
                id="contactPhoneInput"
                type="text"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
              />
            </div>
          </div>
        </div>

        {/* Right Column: AI Assistant Food Checker */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                2. AI Assistant Food Checker
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Live Gemini API inspection (gemini-4-hydrogen) · Blocks unsafe food
              </p>
            </div>
            <Sparkles className="w-5 h-5 text-emerald-700 shrink-0" />
          </div>

          {/* Safety Checkboxes */}
          <div className="space-y-2.5">
            <label className="flex items-start gap-2.5 p-3 rounded-lg border border-slate-200 cursor-pointer hover:bg-slate-50">
              <input
                type="checkbox"
                checked={isEdible}
                onChange={(e) => {
                  setIsEdible(e.target.checked);
                  setSafetyResult(null);
                }}
                className="mt-0.5 rounded border-slate-300 text-emerald-700 focus:ring-emerald-700"
              />
              <div>
                <p className="text-xs font-semibold text-slate-900">Edible &amp; Fresh</p>
                <p className="text-xs text-slate-500">
                  No spoilage, off-odor, or improper storage temperature.
                </p>
              </div>
            </label>

            <label className="flex items-start gap-2.5 p-3 rounded-lg border border-slate-200 cursor-pointer hover:bg-slate-50">
              <input
                type="checkbox"
                checked={isCovered}
                onChange={(e) => {
                  setIsCovered(e.target.checked);
                  setSafetyResult(null);
                }}
                className="mt-0.5 rounded border-slate-300 text-emerald-700 focus:ring-emerald-700"
              />
              <div>
                <p className="text-xs font-semibold text-slate-900">Properly Covered &amp; Sealed</p>
                <p className="text-xs text-slate-500">
                  Stored in clean food-grade containers with fitted lids.
                </p>
              </div>
            </label>

            <label className="flex items-start gap-2.5 p-3 rounded-lg border border-slate-200 cursor-pointer hover:bg-slate-50">
              <input
                type="checkbox"
                checked={cleanEnvironmentConfirmed}
                onChange={(e) => {
                  setCleanEnvironmentConfirmed(e.target.checked);
                  setSafetyResult(null);
                }}
                className="mt-0.5 rounded border-slate-300 text-emerald-700 focus:ring-emerald-700"
              />
              <div>
                <p className="text-xs font-semibold text-slate-900">
                  Made in Clean Environment
                </p>
                <p className="text-xs text-slate-500">
                  Sanitized prep surface verified below by kitchen photo.
                </p>
              </div>
            </label>
          </div>

          {/* Kitchen Photo Upload */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-700">
                Kitchen / Prep Area Photo (Required)
              </span>
              <button
                type="button"
                onClick={handleUseSampleKitchenPhoto}
                className="text-xs font-medium text-emerald-800 hover:underline cursor-pointer"
              >
                Use Sample Clean Kitchen Photo
              </button>
            </div>

            <label className="block border border-dashed border-slate-300 rounded-xl p-4 text-center hover:bg-slate-50 cursor-pointer transition-colors">
              <input
                type="file"
                accept="image/*"
                onChange={handleFileUpload}
                className="sr-only"
              />
              {kitchenPhotoDataUrl ? (
                <div className="space-y-2">
                  <img
                    src={kitchenPhotoDataUrl}
                    alt="Uploaded kitchen preparation area"
                    className="w-full h-36 object-cover rounded-lg border border-slate-200"
                  />
                  <p className="text-xs text-slate-600 truncate">
                    {kitchenPhotoName || 'Kitchen photo loaded'} · Click to replace
                  </p>
                </div>
              ) : (
                <div className="py-3 space-y-1.5">
                  <Camera className="w-6 h-6 text-slate-400 mx-auto" />
                  <p className="text-xs font-semibold text-slate-700 flex items-center justify-center gap-1.5">
                    <Upload className="w-3.5 h-3.5" />
                    Import picture of preparation place
                  </p>
                  <p className="text-xs text-slate-500">
                    JPG or PNG photo showing covered trays &amp; clean kitchen
                  </p>
                </div>
              )}
            </label>
          </div>

          <button
            type="button"
            onClick={runAiSafetyCheck}
            disabled={checkingAi}
            className="w-full py-2.5 px-4 text-sm font-semibold text-emerald-900 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
          >
            {checkingAi ? 'Inspecting Kitchen & Safety Rules...' : 'Run AI Safety Check'}
          </button>

          {aiError && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2"
            >
              <AlertTriangle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
              <span>{aiError}</span>
            </div>
          )}

          {safetyResult && (
            <div
              className={`p-4 rounded-xl border space-y-2 ${
                safetyResult.passed
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                  : 'bg-red-50 border-red-200 text-red-950'
              }`}
            >
              <div className="flex items-center gap-2 font-bold text-sm">
                {safetyResult.passed ? (
                  <>
                    <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                    <span>Safety Check Passed</span>
                  </>
                ) : (
                  <>
                    <ShieldAlert className="w-4 h-4 text-red-700 shrink-0" />
                    <span>AI Safety Warning — Blocked</span>
                  </>
                )}
              </div>
              <p className="text-xs leading-relaxed">{safetyResult.hygieneAssessment}</p>
              {safetyResult.warnings.length > 0 && (
                <ul className="list-disc pl-4 space-y-1 text-xs font-medium text-red-800">
                  {safetyResult.warnings.map((w, idx) => (
                    <li key={idx}>{w}</li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {formError && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-800 flex items-start gap-2"
            >
              <AlertTriangle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={publishing || checkingAi}
            className="w-full py-3 px-4 text-sm font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
          >
            {publishing ? 'Publishing Donation...' : 'Publish Donation to Dashboard'}
          </button>
        </div>
      </form>
    </div>
  );
}
