import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { APP_IMAGES } from '../assets.ts';
import { ADMIN_EMAIL, db, handleFirestoreError, OperationType } from '../firebase.ts';
import type {
  Donation,
  FoodType,
  MonthlyReportSummary,
  Organization,
  PickupReservation,
  PickupStatus,
  SafetyCheckResult,
  UserRole,
  VerificationStatus,
} from '../types.ts';

function isAdminUser(user: User | null): boolean {
  return Boolean(user && user.emailVerified && user.email === ADMIN_EMAIL);
}

export async function ensureUserProfile(user: User): Promise<void> {
  const path = `users/${user.uid}`;
  try {
    const ref = doc(db, 'users', user.uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        displayName: user.displayName || 'Community Member',
        email: user.email || '',
        activeOrgId: 'org-ngo-verified-1',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function seedFirestoreDemoData(user: User, force = false): Promise<void> {
  const metaRef = doc(db, 'meta', 'seed');
  try {
    if (!force) {
      const snap = await getDoc(metaRef);
      if (snap.exists()) return;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'meta/seed');
  }

  if (!isAdminUser(user)) {
    return;
  }

  const now = Date.now();
  const hoursAgo = (h: number) => new Date(now - h * 3600 * 1000).toISOString();
  const minsFromNow = (m: number) => new Date(now + m * 60 * 1000).toISOString();
  const hoursFromNow = (h: number) => new Date(now + h * 3600 * 1000).toISOString();

  const orgs = [
    {
      id: 'org-donor-1',
      ownerUid: user.uid,
      name: 'Campus Central Canteen',
      role: 'donor',
      verifiedId: 'FDC-DNR-2026-101',
      verificationStatus: 'verified',
      websiteUrl: 'https://www.nofoodwaste.org',
      address: 'Building 4, University Main Dining Hall, Tech Park Road',
      lat: 28.6139,
      lng: 77.209,
      contactPerson: 'Arjun Verma',
      phone: '+91 98110 44210',
    },
    {
      id: 'org-donor-2',
      ownerUid: user.uid,
      name: 'GreenLeaf Corporate Kitchen',
      role: 'donor',
      verifiedId: 'FDC-DNR-2026-118',
      verificationStatus: 'verified',
      websiteUrl: 'https://www.akshayapatra.org',
      address: 'Tower B Cafeteria, Innovation Hub Sector 18',
      lat: 28.5706,
      lng: 77.3261,
      contactPerson: 'Meera Nair',
      phone: '+91 98182 33912',
    },
    {
      id: 'org-ngo-verified-1',
      ownerUid: user.uid,
      name: 'Hope Kitchen Foundation',
      role: 'ngo',
      verifiedId: 'FDC-NGO-2026-841',
      verificationStatus: 'verified',
      websiteUrl: 'https://www.akshayapatra.org',
      address: '14 Community Relief Lane, Civil Lines',
      lat: 28.6752,
      lng: 77.2249,
      contactPerson: 'Priya Sharma',
      phone: '+91 98731 55201',
    },
    {
      id: 'org-ngo-verified-2',
      ownerUid: user.uid,
      name: 'Annapurna Seva Trust',
      role: 'ngo',
      verifiedId: 'FDC-NGO-2026-905',
      verificationStatus: 'verified',
      websiteUrl: 'https://www.feedingamerica.org',
      address: '22 Shelter Support Road, South Extension',
      lat: 28.5678,
      lng: 77.2216,
      contactPerson: 'Rohan Malhotra',
      phone: '+91 99104 78220',
    },
    {
      id: 'org-ngo-unverified-1',
      ownerUid: user.uid,
      name: 'City Outreach Collective',
      role: 'ngo',
      verifiedId: 'PENDING-UNVERIFIED',
      verificationStatus: 'pending',
      websiteUrl: 'https://www.foodbanking.org',
      address: '89 Westside Community Hall',
      lat: 28.6448,
      lng: 77.1462,
      contactPerson: 'Karan Kapoor',
      phone: '+91 97112 60449',
    },
  ];

  const donations = [
    {
      id: 'don-seed-1',
      ownerUid: user.uid,
      donorId: 'org-donor-1',
      donorName: 'Campus Central Canteen',
      foodName: 'Spiced Chickpea & Roasted Vegetable Rice Bowls',
      foodType: 'veg',
      portions: 35,
      remainingPortions: 35,
      pickupAddress: 'Building 4, University Main Dining Hall, Tech Park Road',
      pickupLat: 28.6139,
      pickupLng: 77.209,
      contactPerson: 'Arjun Verma',
      contactPhone: '+91 98110 44210',
      preparedAt: hoursAgo(2),
      availableFrom: new Date(now).toISOString(),
      pickupDeadline: hoursFromNow(3),
      isCovered: true,
      isEdible: true,
      cleanEnvironmentConfirmed: true,
      kitchenPhotoUrl: APP_IMAGES.kitchenInspection,
      safetyPassed: true,
      safetySummary: 'Passed all 4 safety protocols (prepared 2h ago, edible, covered, spotless prep kitchen).',
      hygieneAssessment: 'Sanitized stainless prep counters, sealed food-grade containers, and digital temperature log verified.',
      status: 'available',
    },
    {
      id: 'don-seed-2',
      ownerUid: user.uid,
      donorId: 'org-donor-2',
      donorName: 'GreenLeaf Corporate Kitchen',
      foodName: 'Herb-Roasted Chicken & Saffron Basmati Trays',
      foodType: 'non-veg',
      portions: 24,
      remainingPortions: 24,
      pickupAddress: 'Tower B Cafeteria, Innovation Hub Sector 18',
      pickupLat: 28.5706,
      pickupLng: 77.3261,
      contactPerson: 'Meera Nair',
      contactPhone: '+91 98182 33912',
      preparedAt: hoursAgo(1.5),
      availableFrom: new Date(now).toISOString(),
      pickupDeadline: hoursFromNow(2),
      isCovered: true,
      isEdible: true,
      cleanEnvironmentConfirmed: true,
      kitchenPhotoUrl: APP_IMAGES.kitchenInspection,
      safetyPassed: true,
      safetySummary: 'Passed all 4 safety protocols (prepared 1.5h ago, edible, covered, clean commercial kitchen).',
      hygieneAssessment: 'Chafing trays sealed with clear fitted lids on stainless steel counter.',
      status: 'available',
    },
    {
      id: 'don-seed-3',
      ownerUid: user.uid,
      donorId: 'org-donor-1',
      donorName: 'Campus Central Canteen',
      foodName: 'Dal Tadka, Jeera Rice & Mixed Veg Thali Packs',
      foodType: 'veg',
      portions: 40,
      remainingPortions: 0,
      pickupAddress: 'Building 4, University Main Dining Hall, Tech Park Road',
      pickupLat: 28.6139,
      pickupLng: 77.209,
      contactPerson: 'Arjun Verma',
      contactPhone: '+91 98110 44210',
      preparedAt: hoursAgo(4),
      availableFrom: hoursAgo(3),
      pickupDeadline: minsFromNow(50),
      isCovered: true,
      isEdible: true,
      cleanEnvironmentConfirmed: true,
      kitchenPhotoUrl: APP_IMAGES.kitchenInspection,
      safetyPassed: true,
      safetySummary: 'Passed all safety protocols.',
      hygieneAssessment: 'Covered thermal containers inspected cleanly.',
      status: 'reserved',
    },
    {
      id: 'don-seed-4',
      ownerUid: user.uid,
      donorId: 'org-donor-2',
      donorName: 'GreenLeaf Corporate Kitchen',
      foodName: 'Vegetable Pulao & Paneer Curry Catering Boxes',
      foodType: 'veg',
      portions: 30,
      remainingPortions: 0,
      pickupAddress: 'Tower B Cafeteria, Innovation Hub Sector 18',
      pickupLat: 28.5706,
      pickupLng: 77.3261,
      contactPerson: 'Meera Nair',
      contactPhone: '+91 98182 33912',
      preparedAt: hoursAgo(8),
      availableFrom: hoursAgo(7),
      pickupDeadline: hoursAgo(5),
      isCovered: true,
      isEdible: true,
      cleanEnvironmentConfirmed: true,
      kitchenPhotoUrl: APP_IMAGES.kitchenInspection,
      safetyPassed: true,
      safetySummary: 'Completed historical donation for monthly impact report.',
      hygieneAssessment: 'Clean stainless prep area verified.',
      status: 'completed',
    },
  ];

  const pickups = [
    {
      id: 'pck-seed-1',
      donationId: 'don-seed-3',
      foodName: 'Dal Tadka, Jeera Rice & Mixed Veg Thali Packs',
      foodType: 'veg',
      portionsReserved: 40,
      donorId: 'org-donor-1',
      donorOwnerUid: user.uid,
      donorName: 'Campus Central Canteen',
      pickupAddress: 'Building 4, University Main Dining Hall, Tech Park Road',
      pickupLat: 28.6139,
      pickupLng: 77.209,
      ngoId: 'org-ngo-verified-1',
      ngoOwnerUid: user.uid,
      ngoName: 'Hope Kitchen Foundation',
      ngoVerifiedId: 'FDC-NGO-2026-841',
      ngoWebsiteUrl: 'https://www.akshayapatra.org',
      courierName: 'Vikram Singh (Volunteer Van #2)',
      courierPhone: '+91 98991 22410',
      availableAt: hoursAgo(3),
      scheduledPickupTime: minsFromNow(35),
      pickupDeadline: minsFromNow(50),
      status: 'en_route',
      reservedAt: hoursAgo(0.5),
    },
    {
      id: 'pck-seed-2',
      donationId: 'don-seed-4',
      foodName: 'Vegetable Pulao & Paneer Curry Catering Boxes',
      foodType: 'veg',
      portionsReserved: 30,
      donorId: 'org-donor-2',
      donorOwnerUid: user.uid,
      donorName: 'GreenLeaf Corporate Kitchen',
      pickupAddress: 'Tower B Cafeteria, Innovation Hub Sector 18',
      pickupLat: 28.5706,
      pickupLng: 77.3261,
      ngoId: 'org-ngo-verified-2',
      ngoOwnerUid: user.uid,
      ngoName: 'Annapurna Seva Trust',
      ngoVerifiedId: 'FDC-NGO-2026-905',
      ngoWebsiteUrl: 'https://www.feedingamerica.org',
      courierName: 'Deepak Joshi',
      courierPhone: '+91 98114 77620',
      availableAt: hoursAgo(7),
      scheduledPickupTime: hoursAgo(6),
      pickupDeadline: hoursAgo(5),
      status: 'completed',
      reservedAt: hoursAgo(6.8),
      completedAt: hoursAgo(5.8),
    },
  ];

  // Batch 1: Organizations, Donations, and Sentinel
  try {
    const batch1 = writeBatch(db);
    for (const org of orgs) {
      batch1.set(doc(db, 'organizations', org.id), {
        ...org,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    for (const d of donations) {
      batch1.set(doc(db, 'donations', d.id), {
        ...d,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    batch1.set(metaRef, {
      seeded: true,
      seededAt: serverTimestamp(),
      seededBy: user.uid,
    });
    await batch1.commit();

    // Batch 2: Pickups (requires organizations + donations to already exist for get()/exists() rules)
    const batch2 = writeBatch(db);
    for (const p of pickups) {
      batch2.set(doc(db, 'pickups', p.id), {
        ...p,
        updatedAt: serverTimestamp(),
      });
    }
    await batch2.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'seed_batch');
  }
}

function mapTimestampToIso(value: unknown): string {
  if (typeof value === 'string') return value;
  if (value && typeof value === 'object' && 'toDate' in value && typeof (value as { toDate: () => Date }).toDate === 'function') {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  return new Date().toISOString();
}

export function subscribeOrganizations(
  user: User,
  onData: (orgs: Organization[]) => void
): Unsubscribe {
  const admin = isAdminUser(user);
  if (admin) {
    const q = query(collection(db, 'organizations'), limit(50));
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((docSnap) => {
          const raw = docSnap.data();
          return {
            ...(raw as Omit<Organization, 'createdAt'>),
            createdAt: mapTimestampToIso(raw.createdAt),
          } as Organization;
        });
        onData(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'organizations')
    );
  }

  let verifiedDocs: Organization[] = [];
  let ownedDocs: Organization[] = [];
  const mergeAndEmit = () => {
    const map = new Map<string, Organization>();
    for (const item of [...verifiedDocs, ...ownedDocs]) {
      map.set(item.id, item);
    }
    onData(Array.from(map.values()));
  };

  const unsub1 = onSnapshot(
    query(collection(db, 'organizations'), where('verificationStatus', '==', 'verified'), limit(50)),
    (snap) => {
      verifiedDocs = snap.docs.map((d) => ({
        ...(d.data() as Omit<Organization, 'createdAt'>),
        createdAt: mapTimestampToIso(d.data().createdAt),
      })) as Organization[];
      mergeAndEmit();
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'organizations')
  );

  const unsub2 = onSnapshot(
    query(collection(db, 'organizations'), where('ownerUid', '==', user.uid), limit(50)),
    (snap) => {
      ownedDocs = snap.docs.map((d) => ({
        ...(d.data() as Omit<Organization, 'createdAt'>),
        createdAt: mapTimestampToIso(d.data().createdAt),
      })) as Organization[];
      mergeAndEmit();
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'organizations')
  );

  return () => {
    unsub1();
    unsub2();
  };
}

export function subscribeDonations(
  _user: User,
  onData: (donations: Donation[]) => void
): Unsubscribe {
  const q = query(collection(db, 'donations'), where('safetyPassed', '==', true), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((docSnap) => {
        const raw = docSnap.data();
        return {
          id: raw.id,
          ownerUid: raw.ownerUid,
          donorId: raw.donorId,
          donorName: raw.donorName,
          foodName: raw.foodName,
          foodType: raw.foodType,
          portions: raw.portions,
          remainingPortions: raw.remainingPortions,
          pickupAddress: raw.pickupAddress,
          pickupLat: raw.pickupLat,
          pickupLng: raw.pickupLng,
          contactPerson: raw.contactPerson,
          contactPhone: raw.contactPhone,
          preparedAt: raw.preparedAt,
          availableFrom: raw.availableFrom,
          pickupDeadline: raw.pickupDeadline,
          isCovered: raw.isCovered,
          isEdible: raw.isEdible,
          cleanEnvironmentConfirmed: raw.cleanEnvironmentConfirmed,
          kitchenPhotoUrl: raw.kitchenPhotoUrl || APP_IMAGES.kitchenInspection,
          status: raw.status,
          createdAt: mapTimestampToIso(raw.createdAt),
          safetyCheck: {
            passed: Boolean(raw.safetyPassed),
            mode: 'gemini-api',
            model: 'gemini-4-hydrogen',
            checkedAt: mapTimestampToIso(raw.createdAt),
            withinTwelveHours: true,
            isEdible: Boolean(raw.isEdible),
            isCovered: Boolean(raw.isCovered),
            cleanEnvironmentConfirmed: Boolean(raw.cleanEnvironmentConfirmed),
            kitchenImageProvided: true,
            hygieneAssessment: raw.hygieneAssessment || '',
            warnings: [],
            summary: raw.safetySummary || '',
          },
        } as Donation;
      });
      list.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
      onData(list);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'donations')
  );
}

export function subscribePickups(
  user: User,
  onData: (pickups: PickupReservation[]) => void
): Unsubscribe {
  const admin = isAdminUser(user);
  if (admin) {
    return onSnapshot(
      query(collection(db, 'pickups'), limit(50)),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as PickupReservation);
        list.sort((a, b) => Date.parse(b.reservedAt) - Date.parse(a.reservedAt));
        onData(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'pickups')
    );
  }

  let ngoPickups: PickupReservation[] = [];
  let donorPickups: PickupReservation[] = [];
  const mergeAndEmit = () => {
    const map = new Map<string, PickupReservation>();
    for (const p of [...ngoPickups, ...donorPickups]) {
      map.set(p.id, p);
    }
    const list = Array.from(map.values());
    list.sort((a, b) => Date.parse(b.reservedAt) - Date.parse(a.reservedAt));
    onData(list);
  };

  const unsub1 = onSnapshot(
    query(collection(db, 'pickups'), where('ngoOwnerUid', '==', user.uid), limit(50)),
    (snap) => {
      ngoPickups = snap.docs.map((d) => d.data() as PickupReservation);
      mergeAndEmit();
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'pickups')
  );

  const unsub2 = onSnapshot(
    query(collection(db, 'pickups'), where('donorOwnerUid', '==', user.uid), limit(50)),
    (snap) => {
      donorPickups = snap.docs.map((d) => d.data() as PickupReservation);
      mergeAndEmit();
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'pickups')
  );

  return () => {
    unsub1();
    unsub2();
  };
}

export async function createOrganizationInFirestore(
  user: User,
  payload: {
    name: string;
    role: UserRole;
    websiteUrl: string;
    address: string;
    contactPerson: string;
    phone: string;
  }
): Promise<Organization> {
  if (!payload.name.trim()) {
    throw new Error('Organization name is required.');
  }
  const id = `org-${Date.now()}`;
  const admin = isAdminUser(user);
  const verificationStatus: VerificationStatus =
    payload.role === 'donor' && admin ? 'verified' : 'pending';
  const verifiedId =
    verificationStatus === 'verified'
      ? `FDC-DNR-2026-${Math.floor(200 + Math.random() * 700)}`
      : 'PENDING-UNVERIFIED';

  const docPayload = {
    id,
    ownerUid: user.uid,
    name: payload.name.trim().slice(0, 140),
    role: payload.role,
    verifiedId,
    verificationStatus,
    websiteUrl: (payload.websiteUrl.trim() || 'https://www.nofoodwaste.org').slice(0, 300),
    address: (payload.address.trim() || 'Community Partner Center').slice(0, 240),
    lat: 28.6139 + (Math.random() - 0.5) * 0.04,
    lng: 77.209 + (Math.random() - 0.5) * 0.04,
    contactPerson: (payload.contactPerson.trim() || 'Operations Coordinator').slice(0, 120),
    phone: (payload.phone.trim() || '+91 98100 00000').slice(0, 40),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'organizations', id), docPayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `organizations/${id}`);
  }

  return {
    ...docPayload,
    createdAt: new Date().toISOString(),
  };
}

export async function updateOrganizationVerificationInFirestore(
  org: Organization,
  verificationStatus: VerificationStatus
): Promise<void> {
  const verifiedId =
    verificationStatus === 'verified'
      ? org.verifiedId && !org.verifiedId.startsWith('PENDING') && org.verifiedId !== 'REVOKED'
        ? org.verifiedId
        : `FDC-${org.role.toUpperCase()}-2026-${Math.floor(100 + Math.random() * 899)}`
      : verificationStatus === 'pending'
      ? 'PENDING-UNVERIFIED'
      : 'REVOKED';

  try {
    await updateDoc(doc(db, 'organizations', org.id), {
      verificationStatus,
      verifiedId,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `organizations/${org.id}`);
  }
}

export async function publishDonationToFirestore(
  user: User,
  donor: Organization,
  payload: {
    foodName: string;
    foodType: FoodType;
    portions: number;
    pickupAddress: string;
    contactPerson: string;
    contactPhone: string;
    preparedAt: string;
    availableFrom: string;
    pickupDeadline: string;
    isCovered: boolean;
    isEdible: boolean;
    cleanEnvironmentConfirmed: boolean;
    safetyCheck: SafetyCheckResult;
  }
): Promise<Donation> {
  // Test 2: Empty food name validation
  if (!payload.foodName.trim()) {
    throw new Error('Food item name is required and cannot be empty.');
  }
  const parsedPortions = Math.round(Number(payload.portions));
  if (!Number.isFinite(parsedPortions) || parsedPortions <= 0) {
    throw new Error('Portions must be a positive number.');
  }
  // Test 3: Past pickup deadline validation
  const deadlineMs = Date.parse(payload.pickupDeadline);
  if (Number.isNaN(deadlineMs) || deadlineMs <= Date.now()) {
    throw new Error('Pickup deadline must be a future date and time.');
  }
  const preparedMs = Date.parse(payload.preparedAt);
  if (Number.isNaN(preparedMs) || (Date.now() - preparedMs) / 3600000 > 12) {
    throw new Error('Food prepared more than 12 hours ago fails safety compliance and cannot be published.');
  }
  if (!payload.isEdible || !payload.isCovered || !payload.cleanEnvironmentConfirmed || !payload.safetyCheck?.passed) {
    throw new Error('AI Assistant Food Checker must pass all safety requirements before publishing to the dashboard.');
  }

  const id = `don-${Date.now()}`;
  const donationRecord = {
    id,
    ownerUid: user.uid,
    donorId: donor.id,
    donorName: donor.name.slice(0, 140),
    foodName: payload.foodName.trim().slice(0, 160),
    foodType: payload.foodType,
    portions: parsedPortions,
    remainingPortions: parsedPortions,
    pickupAddress: (payload.pickupAddress.trim() || donor.address).slice(0, 240),
    pickupLat: donor.lat,
    pickupLng: donor.lng,
    contactPerson: (payload.contactPerson.trim() || donor.contactPerson).slice(0, 120),
    contactPhone: (payload.contactPhone.trim() || donor.phone).slice(0, 40),
    preparedAt: payload.preparedAt,
    availableFrom: payload.availableFrom,
    pickupDeadline: payload.pickupDeadline,
    isCovered: true,
    isEdible: true,
    cleanEnvironmentConfirmed: true,
    kitchenPhotoUrl: APP_IMAGES.kitchenInspection,
    safetyPassed: true,
    safetySummary: payload.safetyCheck.summary.slice(0, 500),
    hygieneAssessment: payload.safetyCheck.hygieneAssessment.slice(0, 600),
    status: 'available' as const,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'donations', id), donationRecord);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `donations/${id}`);
  }

  return {
    ...donationRecord,
    safetyCheck: payload.safetyCheck,
    createdAt: new Date().toISOString(),
  };
}

export async function reserveDonationInFirestore(
  user: User,
  donation: Donation,
  org: Organization,
  payload: {
    portionsRequested: number;
    scheduledPickupTime: string;
    courierName: string;
    courierPhone: string;
  }
): Promise<PickupReservation> {
  // Test 4: Unverified organization reservation rejection
  if (org.role !== 'ngo') {
    throw new Error(
      `Reservation Rejected: '${org.name}' is registered as a donor. Switch to a Verified NGO account to reserve food.`
    );
  }
  if (org.verificationStatus !== 'verified') {
    throw new Error(
      `Reservation Rejected: '${org.name}' is unverified (${org.verificationStatus}). Only verified NGOs with an approved Verified ID can reserve food donations.`
    );
  }

  const now = Date.now();
  const deadlineMs = Date.parse(donation.pickupDeadline);
  if (deadlineMs <= now) {
    throw new Error('Pickup deadline for this donation has already passed.');
  }
  const pickupMs = Date.parse(payload.scheduledPickupTime);
  if (Number.isNaN(pickupMs) || pickupMs <= now - 60000) {
    throw new Error('Scheduled pickup time must be in the future.');
  }
  if (pickupMs > now + 60 * 60 * 1000 + 60000) {
    throw new Error('NGO pickup reservation time cannot exceed 1 hour from reservation time.');
  }
  if (pickupMs > deadlineMs) {
    throw new Error('Scheduled pickup time cannot be after the donor pickup deadline.');
  }
  if (!payload.courierName.trim()) {
    throw new Error('Pickup volunteer / courier name is required.');
  }

  const parsedQty = Math.round(Number(payload.portionsRequested));
  if (!Number.isFinite(parsedQty) || parsedQty < 1 || parsedQty > donation.remainingPortions) {
    throw new Error(`Portions to reserve must be between 1 and ${donation.remainingPortions}.`);
  }
  const qty = parsedQty;
  const newRemaining = donation.remainingPortions - qty;
  const pickupId = `pck-${Date.now()}`;
  const reservedAt = new Date().toISOString();

  const pickupData: PickupReservation = {
    id: pickupId,
    donationId: donation.id,
    foodName: donation.foodName.slice(0, 160),
    foodType: donation.foodType,
    portionsReserved: qty,
    donorId: donation.donorId,
    donorOwnerUid: donation.ownerUid || user.uid,
    donorName: donation.donorName.slice(0, 140),
    pickupAddress: donation.pickupAddress.slice(0, 240),
    pickupLat: donation.pickupLat,
    pickupLng: donation.pickupLng,
    ngoId: org.id,
    ngoOwnerUid: user.uid,
    ngoName: org.name.slice(0, 140),
    ngoVerifiedId: org.verifiedId.slice(0, 64),
    ngoWebsiteUrl: org.websiteUrl.slice(0, 300),
    courierName: payload.courierName.trim().slice(0, 120),
    courierPhone: (payload.courierPhone.trim() || org.phone).slice(0, 40),
    availableAt: donation.availableFrom,
    scheduledPickupTime: payload.scheduledPickupTime,
    pickupDeadline: donation.pickupDeadline,
    status: 'reserved',
    reservedAt,
  };

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'donations', donation.id), {
      remainingPortions: newRemaining,
      status: newRemaining === 0 ? 'reserved' : 'available',
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'pickups', pickupId), {
      ...pickupData,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `pickups/${pickupId}`);
  }

  return pickupData;
}

export async function updatePickupStatusInFirestore(
  user: User,
  pickup: PickupReservation,
  nextStatus: PickupStatus,
  parentDonation?: Donation
): Promise<void> {
  const completedAt = nextStatus === 'completed' ? new Date().toISOString() : undefined;
  try {
    const batch = writeBatch(db);
    const pickupUpdate: Record<string, unknown> = {
      status: nextStatus,
      updatedAt: serverTimestamp(),
    };
    if (completedAt) {
      pickupUpdate.completedAt = completedAt;
    }
    batch.update(doc(db, 'pickups', pickup.id), pickupUpdate);

    const canUpdateParent =
      parentDonation &&
      parentDonation.remainingPortions === 0 &&
      (isAdminUser(user) || parentDonation.ownerUid === user.uid);
    if (canUpdateParent) {
      batch.update(doc(db, 'donations', parentDonation.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `pickups/${pickup.id}`);
  }
}

export function computeMonthlyReport(
  donations: Donation[],
  pickups: PickupReservation[]
): MonthlyReportSummary {
  const monthLabel = new Date().toLocaleString('en-US', { month: 'long', year: 'numeric' });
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

  for (const d of donations) {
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

  const completedPickups = pickups.filter((p) => p.status === 'completed').length;
  const activeReservations = pickups.filter((p) => p.status !== 'completed').length;
  const totalPortionsRescued = pickups.reduce((acc, p) => acc + p.portionsReserved, 0);

  return {
    monthLabel,
    totalDonations: donations.length,
    totalPortionsDonated,
    totalPortionsRescued,
    completedPickups,
    activeReservations,
    vegPortions,
    nonVegPortions,
    estimatedKgSaved: Number((totalPortionsRescued * 0.42).toFixed(1)),
    donorBreakdown: Array.from(donorMap.values()),
  };
}
