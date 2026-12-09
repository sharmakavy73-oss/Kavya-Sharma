export type UserRole = 'donor' | 'ngo';

export type VerificationStatus = 'verified' | 'pending' | 'rejected';

export type FoodType = 'veg' | 'non-veg';

export type DonationStatus = 'available' | 'reserved' | 'en_route' | 'picked_up' | 'completed';

export type PickupStatus = 'reserved' | 'en_route' | 'picked_up' | 'completed';

export interface Organization {
  id: string;
  ownerUid?: string;
  name: string;
  role: UserRole;
  verifiedId: string;
  verificationStatus: VerificationStatus;
  websiteUrl: string;
  address: string;
  lat: number;
  lng: number;
  contactPerson: string;
  phone: string;
  email?: string;
  createdAt: string;
}

export interface SafetyCheckResult {
  passed: boolean;
  mode: 'gemini-api';
  model: string;
  checkedAt: string;
  withinTwelveHours: boolean;
  isEdible: boolean;
  isCovered: boolean;
  cleanEnvironmentConfirmed: boolean;
  kitchenImageProvided: boolean;
  hygieneAssessment: string;
  warnings: string[];
  summary: string;
}

export interface Donation {
  id: string;
  ownerUid?: string;
  foodName: string;
  foodType: FoodType;
  portions: number;
  remainingPortions: number;
  donorId: string;
  donorName: string;
  pickupAddress: string;
  pickupLat: number;
  pickupLng: number;
  contactPerson: string;
  contactPhone: string;
  preparedAt: string;
  availableFrom: string;
  pickupDeadline: string;
  isCovered: boolean;
  isEdible: boolean;
  cleanEnvironmentConfirmed: boolean;
  kitchenPhotoUrl: string;
  safetyCheck: SafetyCheckResult;
  status: DonationStatus;
  createdAt: string;
}

export interface PickupReservation {
  id: string;
  donationId: string;
  foodName: string;
  foodType: FoodType;
  portionsReserved: number;
  donorId: string;
  donorOwnerUid?: string;
  donorName: string;
  pickupAddress: string;
  pickupLat: number;
  pickupLng: number;
  ngoId: string;
  ngoOwnerUid?: string;
  ngoName: string;
  ngoVerifiedId: string;
  ngoWebsiteUrl: string;
  courierName: string;
  courierPhone: string;
  availableAt: string;
  scheduledPickupTime: string;
  pickupDeadline: string;
  status: PickupStatus;
  reservedAt: string;
  completedAt?: string;
}

export interface StoreData {
  organizations: Organization[];
  donations: Donation[];
  pickups: PickupReservation[];
}

export interface MonthlyReportSummary {
  monthLabel: string;
  totalDonations: number;
  totalPortionsDonated: number;
  totalPortionsRescued: number;
  completedPickups: number;
  activeReservations: number;
  vegPortions: number;
  nonVegPortions: number;
  estimatedKgSaved: number;
  donorBreakdown: Array<{
    donorName: string;
    donationsCount: number;
    portionsCount: number;
    vegPortions: number;
    nonVegPortions: number;
  }>;
}
