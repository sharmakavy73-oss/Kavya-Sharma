import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import type { StoreData } from '../src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const STORE_DIR = path.resolve(__dirname, '..', 'data');
export const STORE_FILE = path.join(STORE_DIR, 'store.json');

export const ASSETS = {
  heroPlate: '/src/assets/images/hero_plate_food_1796811489208.jpg',
  vegOption: '/src/assets/images/veg_food_option_1796811490953.jpg',
  nonVegOption: '/src/assets/images/nonveg_food_option_1796811491257.jpg',
  kitchenInspection: '/src/assets/images/ai_kitchen_inspection_1796811491347.jpg',
  pickupTracker: '/src/assets/images/pickup_delivery_tracker_1796811490655.jpg',
  ngoBadge: '/src/assets/images/ngo_verification_badge_1796811492560.jpg',
};

export function createSeedData(): StoreData {
  const now = Date.now();
  const hoursAgo = (h: number) => new Date(now - h * 3600 * 1000).toISOString();
  const minsFromNow = (m: number) => new Date(now + m * 60 * 1000).toISOString();
  const hoursFromNow = (h: number) => new Date(now + h * 3600 * 1000).toISOString();

  return {
    organizations: [
      {
        id: 'org-donor-1',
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
        email: 'canteen.ops@campuscentral.org',
        createdAt: hoursAgo(240),
      },
      {
        id: 'org-donor-2',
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
        email: 'kitchen@greenleafcatering.org',
        createdAt: hoursAgo(180),
      },
      {
        id: 'org-ngo-verified-1',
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
        email: 'dispatch@hopekitchen.org',
        createdAt: hoursAgo(400),
      },
      {
        id: 'org-ngo-verified-2',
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
        email: 'pickups@annapurnatrust.org',
        createdAt: hoursAgo(320),
      },
      {
        id: 'org-ngo-unverified-1',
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
        email: 'intake@cityoutreach.org',
        createdAt: hoursAgo(24),
      },
    ],
    donations: [
      {
        id: 'don-seed-1',
        foodName: 'Spiced Chickpea & Roasted Vegetable Rice Bowls',
        foodType: 'veg',
        portions: 35,
        remainingPortions: 35,
        donorId: 'org-donor-1',
        donorName: 'Campus Central Canteen',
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
        kitchenPhotoUrl: ASSETS.kitchenInspection,
        safetyCheck: {
          passed: true,
          mode: 'gemini-api',
          model: 'gemini-4-hydrogen',
          checkedAt: hoursAgo(1.5),
          withinTwelveHours: true,
          isEdible: true,
          isCovered: true,
          cleanEnvironmentConfirmed: true,
          kitchenImageProvided: true,
          hygieneAssessment: 'Sanitized stainless prep counters, sealed food-grade containers, and digital temperature log verified.',
          warnings: [],
          summary: 'Passed all 4 safety protocols (prepared 2h ago, edible, covered, spotless prep kitchen).',
        },
        status: 'available',
        createdAt: hoursAgo(1.5),
      },
      {
        id: 'don-seed-2',
        foodName: 'Herb-Roasted Chicken & Saffron Basmati Trays',
        foodType: 'non-veg',
        portions: 24,
        remainingPortions: 24,
        donorId: 'org-donor-2',
        donorName: 'GreenLeaf Corporate Kitchen',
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
        kitchenPhotoUrl: ASSETS.kitchenInspection,
        safetyCheck: {
          passed: true,
          mode: 'gemini-api',
          model: 'gemini-4-hydrogen',
          checkedAt: hoursAgo(1),
          withinTwelveHours: true,
          isEdible: true,
          isCovered: true,
          cleanEnvironmentConfirmed: true,
          kitchenImageProvided: true,
          hygieneAssessment: 'Chafing trays sealed with clear fitted lids on stainless steel counter.',
          warnings: [],
          summary: 'Passed all 4 safety protocols (prepared 1.5h ago, edible, covered, clean commercial kitchen).',
        },
        status: 'available',
        createdAt: hoursAgo(1),
      },
      {
        id: 'don-seed-3',
        foodName: 'Dal Tadka, Jeera Rice & Mixed Veg Thali Packs',
        foodType: 'veg',
        portions: 40,
        remainingPortions: 0,
        donorId: 'org-donor-1',
        donorName: 'Campus Central Canteen',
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
        kitchenPhotoUrl: ASSETS.kitchenInspection,
        safetyCheck: {
          passed: true,
          mode: 'gemini-api',
          model: 'gemini-4-hydrogen',
          checkedAt: hoursAgo(3.5),
          withinTwelveHours: true,
          isEdible: true,
          isCovered: true,
          cleanEnvironmentConfirmed: true,
          kitchenImageProvided: true,
          hygieneAssessment: 'Covered thermal containers inspected cleanly.',
          warnings: [],
          summary: 'Passed all safety protocols.',
        },
        status: 'reserved',
        createdAt: hoursAgo(3.5),
      },
      {
        id: 'don-seed-4',
        foodName: 'Vegetable Pulao & Paneer Curry Catering Boxes',
        foodType: 'veg',
        portions: 30,
        remainingPortions: 0,
        donorId: 'org-donor-2',
        donorName: 'GreenLeaf Corporate Kitchen',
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
        kitchenPhotoUrl: ASSETS.kitchenInspection,
        safetyCheck: {
          passed: true,
          mode: 'gemini-api',
          model: 'gemini-4-hydrogen',
          checkedAt: hoursAgo(7.5),
          withinTwelveHours: true,
          isEdible: true,
          isCovered: true,
          cleanEnvironmentConfirmed: true,
          kitchenImageProvided: true,
          hygieneAssessment: 'Clean stainless prep area verified.',
          warnings: [],
          summary: 'Completed historical donation for monthly impact report.',
        },
        status: 'completed',
        createdAt: hoursAgo(7.5),
      },
    ],
    pickups: [
      {
        id: 'pck-seed-1',
        donationId: 'don-seed-3',
        foodName: 'Dal Tadka, Jeera Rice & Mixed Veg Thali Packs',
        foodType: 'veg',
        portionsReserved: 40,
        donorId: 'org-donor-1',
        donorName: 'Campus Central Canteen',
        pickupAddress: 'Building 4, University Main Dining Hall, Tech Park Road',
        pickupLat: 28.6139,
        pickupLng: 77.209,
        ngoId: 'org-ngo-verified-1',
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
        donorName: 'GreenLeaf Corporate Kitchen',
        pickupAddress: 'Tower B Cafeteria, Innovation Hub Sector 18',
        pickupLat: 28.5706,
        pickupLng: 77.3261,
        ngoId: 'org-ngo-verified-2',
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
    ],
  };
}

export function ensureStore(): StoreData {
  if (!fs.existsSync(STORE_DIR)) {
    fs.mkdirSync(STORE_DIR, { recursive: true });
  }
  if (!fs.existsSync(STORE_FILE)) {
    const initial = createSeedData();
    fs.writeFileSync(STORE_FILE, JSON.stringify(initial, null, 2), 'utf-8');
    return initial;
  }
  const raw = fs.readFileSync(STORE_FILE, 'utf-8');
  return JSON.parse(raw) as StoreData;
}

export function writeStore(data: StoreData): void {
  if (!fs.existsSync(STORE_DIR)) {
    fs.mkdirSync(STORE_DIR, { recursive: true });
  }
  const tmpFile = `${STORE_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmpFile, STORE_FILE);
}

// Allow running `npm run seed` directly
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename)) {
  const seeded = createSeedData();
  writeStore(seeded);
  console.log(
    `Seeded Food Donation Connect store at ${STORE_FILE} (${seeded.organizations.length} orgs, ${seeded.donations.length} donations, ${seeded.pickups.length} pickups)`
  );
}
