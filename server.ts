import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';
import {
  ASSETS,
  createSeedData,
  ensureStore,
  writeStore,
} from './server/seed.ts';
import type {
  Donation,
  MonthlyReportSummary,
  Organization,
  PickupReservation,
  PickupStatus,
  SafetyCheckResult,
} from './src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const MAX_FOOD_AGE_HOURS = 12;
const MAX_RESERVATION_WINDOW_MINUTES = 60;

const app = express();
app.use(express.json({ limit: '10mb' }));

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function parseDataUrl(dataUrl: string): { mimeType: string; data: string } | null {
  const match = /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/.exec(dataUrl);
  if (!match) return null;
  return { mimeType: match[1], data: match[2] };
}

function resolveKitchenImageForGemini(kitchenPhotoUrl: string): { mimeType: string; data: string } | null {
  const parsed = parseDataUrl(kitchenPhotoUrl);
  if (parsed) return parsed;

  if (kitchenPhotoUrl.startsWith('/src/assets/')) {
    const localPath = path.resolve(__dirname, `.${kitchenPhotoUrl}`);
    if (fs.existsSync(localPath)) {
      const bytes = fs.readFileSync(localPath);
      const ext = path.extname(localPath).toLowerCase();
      const mimeType = ext === '.png' ? 'image/png' : 'image/jpeg';
      return { mimeType, data: bytes.toString('base64') };
    }
  }
  return null;
}

function evaluateDeterministicSafety(payload: {
  preparedAt: string;
  pickupDeadline: string;
  isEdible: boolean;
  isCovered: boolean;
  cleanEnvironmentConfirmed: boolean;
  kitchenPhotoUrl: string;
}) {
  const warnings: string[] = [];
  const now = Date.now();
  const preparedMs = Date.parse(payload.preparedAt);
  const deadlineMs = Date.parse(payload.pickupDeadline);

  const withinTwelveHours =
    !Number.isNaN(preparedMs) &&
    preparedMs <= now + 5 * 60 * 1000 &&
    (now - preparedMs) / (1000 * 60 * 60) <= MAX_FOOD_AGE_HOURS;

  if (Number.isNaN(preparedMs)) {
    warnings.push('Prepared date & time is required.');
  } else if (preparedMs > now + 5 * 60 * 1000) {
    warnings.push('Prepared date & time cannot be in the future.');
  } else if (!withinTwelveHours) {
    const ageHours = ((now - preparedMs) / (1000 * 60 * 60)).toFixed(1);
    warnings.push(
      `Food was prepared ${ageHours} hours ago, exceeding the strict 12-hour maximum freshness limit.`
    );
  }

  if (Number.isNaN(deadlineMs) || deadlineMs <= now) {
    warnings.push('Pickup deadline must be a future date and time.');
  }

  if (!payload.isEdible) {
    warnings.push('Food must be confirmed edible, unspoiled, and safe for consumption.');
  }

  if (!payload.isCovered) {
    warnings.push('Food must be properly covered or sealed in sanitary food-grade containers.');
  }

  const kitchenImageProvided = Boolean(payload.kitchenPhotoUrl && payload.kitchenPhotoUrl.trim().length > 0);
  if (!kitchenImageProvided) {
    warnings.push('An inspection photo of the kitchen/preparation environment is required.');
  }

  if (!payload.cleanEnvironmentConfirmed) {
    warnings.push('Donor must confirm the food was prepared in a clean, sanitized environment.');
  }

  return {
    withinTwelveHours,
    kitchenImageProvided,
    warnings,
  };
}

// Health & config info
app.get('/api/health', (_req, res) => {
  const hasGemini = Boolean(getGeminiClient());
  res.json({ ok: true, aiProvider: hasGemini ? 'gemini-api' : 'unconfigured' });
});

// Reset / Seed store
app.post('/api/seed', (_req, res) => {
  const seeded = createSeedData();
  writeStore(seeded);
  res.json(seeded);
});

// Get full dashboard state
app.get('/api/state', (_req, res) => {
  const store = ensureStore();
  res.json(store);
});

// Organizations CRUD & Verification
app.get('/api/organizations', (_req, res) => {
  const store = ensureStore();
  res.json(store.organizations);
});

app.post('/api/organizations', (req, res) => {
  const { name, role, websiteUrl, address, contactPerson, phone, email, verifiedId } = req.body ?? {};
  if (!name || typeof name !== 'string' || !name.trim()) {
    res.status(400).json({ error: 'Organization name is required.' });
    return;
  }
  if (role !== 'donor' && role !== 'ngo') {
    res.status(400).json({ error: 'Role must be donor or ngo.' });
    return;
  }

  const store = ensureStore();
  const org: Organization = {
    id: `org-${Date.now()}`,
    name: name.trim(),
    role,
    verifiedId: verifiedId?.trim() || (role === 'ngo' ? 'PENDING-UNVERIFIED' : `FDC-DNR-2026-${Math.floor(200 + Math.random() * 700)}`),
    verificationStatus: role === 'donor' ? 'verified' : 'pending',
    websiteUrl: websiteUrl?.trim() || 'https://www.nofoodwaste.org',
    address: address?.trim() || 'Community Partner Center',
    lat: 28.6139 + (Math.random() - 0.5) * 0.04,
    lng: 77.209 + (Math.random() - 0.5) * 0.04,
    contactPerson: contactPerson?.trim() || 'Operations Coordinator',
    phone: phone?.trim() || '+91 98100 00000',
    email: email?.trim() || 'contact@partner.org',
    createdAt: new Date().toISOString(),
  };

  store.organizations.unshift(org);
  writeStore(store);
  res.status(201).json(org);
});

app.patch('/api/organizations/:id/verification', (req, res) => {
  const { id } = req.params;
  const { verificationStatus, verifiedId } = req.body ?? {};

  if (!['verified', 'pending', 'rejected'].includes(verificationStatus)) {
    res.status(400).json({ error: 'Invalid verificationStatus.' });
    return;
  }

  const store = ensureStore();
  const org = store.organizations.find((o) => o.id === id);
  if (!org) {
    res.status(404).json({ error: 'Organization not found.' });
    return;
  }

  org.verificationStatus = verificationStatus;
  if (verificationStatus === 'verified') {
    org.verifiedId =
      verifiedId?.trim() ||
      (org.verifiedId && !org.verifiedId.startsWith('PENDING')
        ? org.verifiedId
        : `FDC-${org.role.toUpperCase()}-2026-${Math.floor(100 + Math.random() * 899)}`);
  } else if (verificationStatus === 'pending') {
    org.verifiedId = 'PENDING-UNVERIFIED';
  } else {
    org.verifiedId = 'REVOKED';
  }

  writeStore(store);
  res.json(org);
});

// AI Assistant Food Safety Checker (Gemini API Vision + Rules)
app.post('/api/ai/safety-check', async (req, res) => {
  const {
    foodName = '',
    foodType = 'veg',
    preparedAt = '',
    pickupDeadline = '',
    isEdible = false,
    isCovered = false,
    cleanEnvironmentConfirmed = false,
    kitchenPhotoUrl = '',
  } = req.body ?? {};

  const ruleEval = evaluateDeterministicSafety({
    preparedAt,
    pickupDeadline,
    isEdible: Boolean(isEdible),
    isCovered: Boolean(isCovered),
    cleanEnvironmentConfirmed: Boolean(cleanEnvironmentConfirmed),
    kitchenPhotoUrl,
  });

  const warnings = [...ruleEval.warnings];
  let hygieneAssessment = '';
  let aiApproved = true;

  const ai = getGeminiClient();
  const imagePart = resolveKitchenImageForGemini(kitchenPhotoUrl);

  if (!ai) {
    res.status(503).json({
      error: 'GEMINI_API_KEY is not configured on the server. Add GEMINI_API_KEY in AI Studio Secrets or Render Dashboard -> Environment Variables to run the AI food safety check.',
    });
    return;
  }

  if (!imagePart) {
    const result: SafetyCheckResult = {
      passed: false,
      mode: 'gemini-api',
      model: 'gemini-4-hydrogen',
      checkedAt: new Date().toISOString(),
      withinTwelveHours: ruleEval.withinTwelveHours,
      isEdible: Boolean(isEdible),
      isCovered: Boolean(isCovered),
      cleanEnvironmentConfirmed: Boolean(cleanEnvironmentConfirmed),
      kitchenImageProvided: false,
      hygieneAssessment: 'No valid preparation environment image provided for AI inspection.',
      warnings: warnings.length > 0 ? warnings : ['Upload a photo of the kitchen/preparation environment for AI safety inspection.'],
      summary: 'Safety check failed: missing kitchen inspection photo.',
    };
    res.status(200).json(result);
    return;
  }

  try {
    const prompt = `You are a food safety inspector for Food Donation Connect.
Inspect the attached kitchen/food preparation photo and evaluate the food donation safety parameters:
- Food Name: ${String(foodName || 'Unspecified dish')}
- Food Type: ${foodType}
- Prepared At: ${preparedAt} (Must NOT be older than 12 hours)
- Edible Confirmed: ${Boolean(isEdible)}
- Properly Covered Confirmed: ${Boolean(isCovered)}
- Clean Environment Claimed: ${Boolean(cleanEnvironmentConfirmed)}

Check the uploaded image carefully:
1. Does the image depict a clean, sanitary food preparation kitchen or properly covered food containers?
2. Flag any visible hazards (dirt, clutter, uncovered spoiled food, non-food random objects/irrelevant scenes that clearly do not show a clean kitchen or food prep area).
Be practical and accurate: spotless commercial/home kitchens or sealed food containers pass cleanEnvironment=true; visibly dirty kitchens, uncovered messy food, or completely unrelated non-kitchen scenes fail cleanEnvironment=false.`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: {
        parts: [
          { inlineData: imagePart },
          { text: prompt },
        ],
      },
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            cleanEnvironment: {
              type: Type.BOOLEAN,
              description: 'True if the photo shows a clean, hygienic preparation environment or sanitary covered food containers.',
            },
            hygieneObservations: {
              type: Type.STRING,
              description: 'Concise 1-2 sentence assessment of kitchen cleanliness and food covering observed in the image.',
            },
            safetyRisks: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'Any hygiene or safety warnings detected in the image. Empty array if none.',
            },
          },
          required: ['cleanEnvironment', 'hygieneObservations', 'safetyRisks'],
        },
      },
    });

    const rawText = (response.text ?? '{}').trim();
    const parsed = JSON.parse(rawText) as {
      cleanEnvironment: boolean;
      hygieneObservations: string;
      safetyRisks: string[];
    };

    aiApproved = Boolean(parsed.cleanEnvironment);
    hygieneAssessment = parsed.hygieneObservations || 'Visual inspection completed.';
    if (!aiApproved) {
      warnings.push(
        ...(parsed.safetyRisks && parsed.safetyRisks.length > 0
          ? parsed.safetyRisks
          : ['AI kitchen inspection flagged potential hygiene or environment issues in the uploaded image.'])
      );
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gemini AI inspection error';
    res.status(502).json({
      error: `AI safety verification failed: ${message}`,
    });
    return;
  }

  const passed = warnings.length === 0 && aiApproved && ruleEval.withinTwelveHours && Boolean(isEdible) && Boolean(isCovered) && Boolean(cleanEnvironmentConfirmed);

  const result: SafetyCheckResult = {
    passed,
    mode: 'gemini-api',
    model: 'gemini-4-hydrogen',
    checkedAt: new Date().toISOString(),
    withinTwelveHours: ruleEval.withinTwelveHours,
    isEdible: Boolean(isEdible),
    isCovered: Boolean(isCovered),
    cleanEnvironmentConfirmed: Boolean(cleanEnvironmentConfirmed) && aiApproved,
    kitchenImageProvided: true,
    hygieneAssessment,
    warnings,
    summary: passed
      ? 'Passed AI kitchen cleanliness check and all 12-hour food safety requirements.'
      : `Blocked from dashboard: ${warnings[0] || 'Safety requirements not met.'}`,
  };

  res.json(result);
});

// Publish Donation (Enforces empty food name, future pickup deadline, <=12h prepared time, and safety check pass)
app.post('/api/donations', (req, res) => {
  const {
    foodName,
    foodType,
    portions,
    donorId,
    pickupAddress,
    contactPerson,
    contactPhone,
    preparedAt,
    availableFrom,
    pickupDeadline,
    isCovered,
    isEdible,
    cleanEnvironmentConfirmed,
    kitchenPhotoUrl,
    safetyCheck,
  } = req.body ?? {};

  // Test 2: Empty food name validation
  if (!foodName || typeof foodName !== 'string' || foodName.trim().length === 0) {
    res.status(400).json({ error: 'Food item name is required and cannot be empty.' });
    return;
  }

  if (foodType !== 'veg' && foodType !== 'non-veg') {
    res.status(400).json({ error: 'Food type must be veg or non-veg.' });
    return;
  }

  const parsedPortions = Number(portions);
  if (!Number.isFinite(parsedPortions) || parsedPortions <= 0) {
    res.status(400).json({ error: 'Portions must be a positive number.' });
    return;
  }

  // Test 3: Past pickup deadline validation
  const deadlineMs = Date.parse(pickupDeadline);
  if (!pickupDeadline || Number.isNaN(deadlineMs) || deadlineMs <= Date.now()) {
    res.status(400).json({ error: 'Pickup deadline must be a future date and time.' });
    return;
  }

  const ruleEval = evaluateDeterministicSafety({
    preparedAt,
    pickupDeadline,
    isEdible: Boolean(isEdible),
    isCovered: Boolean(isCovered),
    cleanEnvironmentConfirmed: Boolean(cleanEnvironmentConfirmed),
    kitchenPhotoUrl: kitchenPhotoUrl || '',
  });

  if (ruleEval.warnings.length > 0) {
    res.status(400).json({
      error: ruleEval.warnings[0],
      warnings: ruleEval.warnings,
    });
    return;
  }

  if (!safetyCheck || safetyCheck.passed !== true) {
    res.status(400).json({
      error: 'AI Assistant Food Checker must pass all safety requirements before publishing to the dashboard.',
    });
    return;
  }

  const store = ensureStore();
  const donor = store.organizations.find((o) => o.id === donorId && o.role === 'donor') ??
    store.organizations.find((o) => o.role === 'donor');

  if (!donor) {
    res.status(400).json({ error: 'Valid donor organization is required.' });
    return;
  }

  const donation: Donation = {
    id: `don-${Date.now()}`,
    foodName: foodName.trim(),
    foodType,
    portions: Math.round(parsedPortions),
    remainingPortions: Math.round(parsedPortions),
    donorId: donor.id,
    donorName: donor.name,
    pickupAddress: pickupAddress?.trim() || donor.address,
    pickupLat: donor.lat,
    pickupLng: donor.lng,
    contactPerson: contactPerson?.trim() || donor.contactPerson,
    contactPhone: contactPhone?.trim() || donor.phone,
    preparedAt,
    availableFrom: availableFrom || new Date().toISOString(),
    pickupDeadline,
    isCovered: true,
    isEdible: true,
    cleanEnvironmentConfirmed: true,
    kitchenPhotoUrl: kitchenPhotoUrl || ASSETS.kitchenInspection,
    safetyCheck,
    status: 'available',
    createdAt: new Date().toISOString(),
  };

  store.donations.unshift(donation);
  writeStore(store);
  res.status(201).json(donation);
});

// Reserve Food Donation (Test 4: Unverified org rejection, Test 5: Verified org reservation, <= 1 hour pickup window)
app.post('/api/reservations', (req, res) => {
  const {
    donationId,
    ngoId,
    portionsRequested,
    scheduledPickupTime,
    courierName,
    courierPhone,
  } = req.body ?? {};

  const store = ensureStore();
  const org = store.organizations.find((o) => o.id === ngoId);
  if (!org) {
    res.status(404).json({ error: 'Organization account not found.' });
    return;
  }

  // Test 4: Unverified organization reservation rejection
  if (org.role !== 'ngo') {
    res.status(403).json({
      error: `Reservation Rejected: '${org.name}' is registered as a donor. Switch to a Verified NGO account to reserve food.`,
    });
    return;
  }

  if (org.verificationStatus !== 'verified') {
    res.status(403).json({
      error: `Reservation Rejected: '${org.name}' is unverified (${org.verificationStatus}). Only verified NGOs with an approved Verified ID can reserve food donations.`,
    });
    return;
  }

  const donation = store.donations.find((d) => d.id === donationId);
  if (!donation) {
    res.status(404).json({ error: 'Food donation not found.' });
    return;
  }

  if (donation.remainingPortions <= 0 || donation.status !== 'available') {
    res.status(400).json({ error: 'This donation has already been fully reserved.' });
    return;
  }

  const now = Date.now();
  const deadlineMs = Date.parse(donation.pickupDeadline);
  if (deadlineMs <= now) {
    res.status(400).json({ error: 'Pickup deadline for this donation has already passed.' });
    return;
  }

  const pickupMs = Date.parse(scheduledPickupTime);
  if (!scheduledPickupTime || Number.isNaN(pickupMs) || pickupMs <= now - 60 * 1000) {
    res.status(400).json({ error: 'Scheduled pickup time must be in the future.' });
    return;
  }

  if (pickupMs > now + MAX_RESERVATION_WINDOW_MINUTES * 60 * 1000 + 60 * 1000) {
    res.status(400).json({
      error: 'NGO pickup reservation time cannot exceed 1 hour from reservation time.',
    });
    return;
  }

  if (pickupMs > deadlineMs) {
    res.status(400).json({
      error: 'Scheduled pickup time cannot be after the donor pickup deadline.',
    });
    return;
  }

  const qty = Math.min(
    donation.remainingPortions,
    Math.max(1, Math.round(Number(portionsRequested) || donation.remainingPortions))
  );

  if (!courierName || typeof courierName !== 'string' || !courierName.trim()) {
    res.status(400).json({ error: 'Pickup volunteer / courier name is required.' });
    return;
  }

  donation.remainingPortions -= qty;
  if (donation.remainingPortions === 0) {
    donation.status = 'reserved';
  }

  const pickup: PickupReservation = {
    id: `pck-${Date.now()}`,
    donationId: donation.id,
    foodName: donation.foodName,
    foodType: donation.foodType,
    portionsReserved: qty,
    donorId: donation.donorId,
    donorName: donation.donorName,
    pickupAddress: donation.pickupAddress,
    pickupLat: donation.pickupLat,
    pickupLng: donation.pickupLng,
    ngoId: org.id,
    ngoName: org.name,
    ngoVerifiedId: org.verifiedId,
    ngoWebsiteUrl: org.websiteUrl,
    courierName: courierName.trim(),
    courierPhone: courierPhone?.trim() || org.phone,
    availableAt: donation.availableFrom,
    scheduledPickupTime,
    pickupDeadline: donation.pickupDeadline,
    status: 'reserved',
    reservedAt: new Date().toISOString(),
  };

  store.pickups.unshift(pickup);
  writeStore(store);

  res.status(201).json({ pickup, donation });
});

// Test 6: Update pickup status
app.patch('/api/pickups/:id/status', (req, res) => {
  const { id } = req.params;
  const { status } = req.body ?? {};
  const validStatuses: PickupStatus[] = ['reserved', 'en_route', 'picked_up', 'completed'];

  if (!validStatuses.includes(status)) {
    res.status(400).json({ error: 'Invalid pickup status.' });
    return;
  }

  const store = ensureStore();
  const pickup = store.pickups.find((p) => p.id === id);
  if (!pickup) {
    res.status(404).json({ error: 'Pickup record not found.' });
    return;
  }

  pickup.status = status;
  if (status === 'completed') {
    pickup.completedAt = new Date().toISOString();
  }

  // Sync parent donation status if fully reserved
  const donation = store.donations.find((d) => d.id === pickup.donationId);
  if (donation && donation.remainingPortions === 0) {
    donation.status = status;
  }

  writeStore(store);
  res.json({ pickup, donation });
});

// Monthly Food Donation Report
app.get('/api/reports/monthly', (_req, res) => {
  const store = ensureStore();
  const now = new Date();
  const monthLabel = now.toLocaleString('en-US', { month: 'long', year: 'numeric' });

  let totalPortionsDonated = 0;
  let vegPortions = 0;
  let nonVegPortions = 0;
  const donorMap = new Map<
    string,
    {
      donorName: string;
      donationsCount: number;
      portionsCount: number;
      vegPortions: number;
      nonVegPortions: number;
    }
  >();

  for (const d of store.donations) {
    totalPortionsDonated += d.portions;
    if (d.foodType === 'veg') vegPortions += d.portions;
    else nonVegPortions += d.portions;

    const existing = donorMap.get(d.donorName) ?? {
      donorName: d.donorName,
      donationsCount: 0,
      portionsCount: 0,
      vegPortions: 0,
      nonVegPortions: 0,
    };
    existing.donationsCount += 1;
    existing.portionsCount += d.portions;
    if (d.foodType === 'veg') existing.vegPortions += d.portions;
    else existing.nonVegPortions += d.portions;
    donorMap.set(d.donorName, existing);
  }

  const completedPickups = store.pickups.filter((p) => p.status === 'completed').length;
  const activeReservations = store.pickups.filter((p) => p.status !== 'completed').length;
  const totalPortionsRescued = store.pickups.reduce((acc, p) => acc + p.portionsReserved, 0);

  const report: MonthlyReportSummary = {
    monthLabel,
    totalDonations: store.donations.length,
    totalPortionsDonated,
    totalPortionsRescued,
    completedPickups,
    activeReservations,
    vegPortions,
    nonVegPortions,
    estimatedKgSaved: Number((totalPortionsRescued * 0.42).toFixed(1)),
    donorBreakdown: Array.from(donorMap.values()),
  };

  res.json(report);
});

async function startServer() {
  ensureStore();

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Food Donation Connect listening on http://localhost:${PORT}`);
  });
}

startServer();
