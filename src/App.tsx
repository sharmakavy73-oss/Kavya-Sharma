import { useEffect, useMemo, useState } from 'react';
import {
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import { LogIn, ShieldCheck } from 'lucide-react';
import { APP_IMAGES } from './assets.ts';
import { auth, googleProvider } from './firebase.ts';
import {
  computeMonthlyReport,
  createOrganizationInFirestore,
  ensureUserProfile,
  seedFirestoreDemoData,
  subscribeDonations,
  subscribeOrganizations,
  subscribePickups,
} from './services/firestoreService.ts';
import { TopNav, type AppPage } from './components/TopNav.tsx';
import { ProfileSlideMenu } from './components/ProfileSlideMenu.tsx';
import { AvailableDonationsPage } from './pages/AvailableDonationsPage.tsx';
import { DonateSafetyPage } from './pages/DonateSafetyPage.tsx';
import { MyPickupsPage } from './pages/MyPickupsPage.tsx';
import { VerificationReportPage } from './pages/VerificationReportPage.tsx';
import type {
  Donation,
  Organization,
  PickupReservation,
  UserRole,
} from './types.ts';

const ACTIVE_ORG_STORAGE_KEY = 'fdc_active_org_id';

export default function App() {
  const [activePage, setActivePage] = useState<AppPage>('donations');
  const [verificationTab, setVerificationTab] = useState<'verification' | 'report'>('verification');
  const [profileOpen, setProfileOpen] = useState(false);

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState('');
  const [signingIn, setSigningIn] = useState(false);

  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [donations, setDonations] = useState<Donation[]>([]);
  const [pickups, setPickups] = useState<PickupReservation[]>([]);
  const [activeOrgId, setActiveOrgId] = useState<string>(
    () => localStorage.getItem(ACTIVE_ORG_STORAGE_KEY) || 'org-ngo-verified-1'
  );
  const [dataReady, setDataReady] = useState(false);

  useEffect(() => {
    getRedirectResult(auth).catch((err) => {
      const code = (err as { code?: string })?.code;
      if (code === 'auth/unauthorized-domain') {
        const host = window.location.hostname;
        setAuthError(
          `Domain "${host}" is not authorized for Google Sign-In. Add "${host}" in Firebase Console -> Authentication -> Settings -> Authorized domains.`
        );
      } else if (err instanceof Error) {
        setAuthError(err.message);
      }
    });

    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
      if (currentUser) {
        try {
          await ensureUserProfile(currentUser);
          await seedFirestoreDemoData(currentUser, false);
        } catch (err) {
          console.error('Initialization warning:', err);
        }
      } else {
        setOrganizations([]);
        setDonations([]);
        setPickups([]);
        setDataReady(false);
      }
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!authReady || !user) return;

    const unsubOrgs = subscribeOrganizations(user, (orgs) => {
      setOrganizations(orgs);
      setDataReady(true);
    });
    const unsubDonations = subscribeDonations(user, (dons) => {
      setDonations(dons);
    });
    const unsubPickups = subscribePickups(user, (pcks) => {
      setPickups(pcks);
    });

    return () => {
      unsubOrgs();
      unsubDonations();
      unsubPickups();
    };
  }, [authReady, user]);

  const monthlyReport = useMemo(
    () => computeMonthlyReport(donations, pickups),
    [donations, pickups]
  );

  const activeOrg =
    organizations.find((o) => o.id === activeOrgId) ?? organizations[0] ?? null;

  const handleGoogleSignIn = async () => {
    setAuthError('');
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (
        code === 'auth/popup-blocked' ||
        code === 'auth/operation-not-supported-in-this-environment'
      ) {
        try {
          await signInWithRedirect(auth, googleProvider);
          return;
        } catch (redirectErr) {
          setAuthError(
            redirectErr instanceof Error
              ? redirectErr.message
              : 'Unable to open Google Sign-In in this browser. Open in Chrome or Safari.'
          );
        }
      } else if (code === 'auth/unauthorized-domain') {
        const host = window.location.hostname;
        setAuthError(
          `Domain "${host}" is not authorized in Firebase Auth. Add "${host}" in Firebase Console -> Authentication -> Settings -> Authorized domains.`
        );
      } else {
        setAuthError(err instanceof Error ? err.message : 'Unable to sign in with Google.');
      }
    } finally {
      setSigningIn(false);
    }
  };

  const handleGoogleSignOut = async () => {
    setProfileOpen(false);
    await signOut(auth);
  };

  const handleSelectOrg = (org: Organization) => {
    setActiveOrgId(org.id);
    localStorage.setItem(ACTIVE_ORG_STORAGE_KEY, org.id);
  };

  const handleCreateOrg = async (payload: {
    name: string;
    role: UserRole;
    websiteUrl: string;
    address: string;
    contactPerson: string;
    phone: string;
  }): Promise<Organization> => {
    if (!user) throw new Error('Sign in with Google first.');
    return createOrganizationInFirestore(user, payload);
  };

  const handleResetSeedData = async () => {
    if (!user) return;
    await seedFirestoreDemoData(user, true);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#f8faf9] text-slate-900">
      <TopNav
        activePage={activePage}
        onNavigate={(page) => {
          setActivePage(page);
          setProfileOpen(false);
        }}
        activeOrg={activeOrg}
        profileOpen={profileOpen}
        onToggleProfile={() => {
          if (!user) {
            handleGoogleSignIn();
            return;
          }
          setProfileOpen((v) => !v);
        }}
        signedIn={Boolean(user)}
      />

      {user && (
        <ProfileSlideMenu
          open={profileOpen}
          onClose={() => setProfileOpen(false)}
          user={user}
          onSignOut={handleGoogleSignOut}
          organizations={organizations}
          activeOrg={activeOrg}
          onSelectOrg={handleSelectOrg}
          onCreateOrg={handleCreateOrg}
          monthlyReport={monthlyReport}
          onOpenMonthlyReport={() => {
            setVerificationTab('report');
            setActivePage('verification');
          }}
          onOpenVerification={() => {
            setVerificationTab('verification');
            setActivePage('verification');
          }}
        />
      )}

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8">
        {!authReady ? (
          <div className="space-y-6 animate-pulse">
            <div className="h-64 bg-slate-200 rounded-2xl" />
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="h-24 bg-slate-200 rounded-xl" />
              <div className="h-24 bg-slate-200 rounded-xl" />
              <div className="h-24 bg-slate-200 rounded-xl" />
              <div className="h-24 bg-slate-200 rounded-xl" />
            </div>
          </div>
        ) : !user ? (
          /* Signed-Out Welcome Gate with Plated Meal Hero & Google Sign-In */
          <section className="relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-900">
            <img
              src={APP_IMAGES.heroPlate}
              alt="Freshly prepared meal on ceramic plate ready for community distribution"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover object-center"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-slate-950/90 via-slate-950/80 to-slate-900/55" />
            <div className="relative z-10 px-6 py-14 sm:px-12 sm:py-20 max-w-2xl space-y-5">
              <p className="text-xs font-semibold text-emerald-300 tracking-wide">
                Cloud Firestore Verified Platform · Canteen Donors &amp; NGOs
              </p>
              <h1 className="text-3xl sm:text-4xl font-bold text-white leading-tight text-balance">
                Food Donation Connect
              </h1>
              <p className="text-sm sm:text-base text-slate-200 leading-relaxed">
                Sign in with your Google account to publish AI-safety-verified surplus food, reserve Vegetarian or Non-Vegetarian batches within a 1-hour window as a Verified NGO, and track live pickups with Google Maps.
              </p>

              {authError && (
                <div className="p-3 rounded-lg bg-red-950/80 border border-red-400/50 text-xs text-red-100">
                  {authError}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={signingIn}
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-600 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                >
                  <LogIn className="w-4 h-4" />
                  <span>{signingIn ? 'Signing in...' : 'Sign In with Google'}</span>
                </button>
                <span className="inline-flex items-center gap-1.5 text-xs text-slate-300">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  Protected by Firebase Auth &amp; Firestore Rules
                </span>
              </div>
            </div>
          </section>
        ) : !dataReady ? (
          <div className="space-y-6 animate-pulse">
            <div className="h-56 bg-slate-200 rounded-2xl" />
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="h-24 bg-slate-200 rounded-xl" />
              <div className="h-24 bg-slate-200 rounded-xl" />
              <div className="h-24 bg-slate-200 rounded-xl" />
              <div className="h-24 bg-slate-200 rounded-xl" />
            </div>
          </div>
        ) : (
          <>
            {activePage === 'donations' && (
              <AvailableDonationsPage
                user={user}
                donations={donations}
                organizations={organizations}
                pickups={pickups}
                activeOrg={activeOrg}
                onGoToDonate={() => setActivePage('donate')}
                onGoToPickups={() => setActivePage('pickups')}
                onOpenProfileMenu={() => setProfileOpen(true)}
              />
            )}

            {activePage === 'donate' && (
              <DonateSafetyPage
                user={user}
                activeOrg={activeOrg}
                organizations={organizations}
                onGoToDonations={() => setActivePage('donations')}
              />
            )}

            {activePage === 'pickups' && (
              <MyPickupsPage
                user={user}
                pickups={pickups}
                donations={donations}
                organizations={organizations}
                activeOrg={activeOrg}
                onGoToDonations={() => setActivePage('donations')}
              />
            )}

            {activePage === 'verification' && (
              <VerificationReportPage
                key={verificationTab}
                user={user}
                initialTab={verificationTab}
                organizations={organizations}
                monthlyReport={monthlyReport}
                onResetSeedData={handleResetSeedData}
              />
            )}
          </>
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <p>Food Donation Connect · Surplus Food Rescue &amp; 12-Hour Safety Compliance</p>
          <p>AI Kitchen Verification powered by Gemini API (gemini-4-hydrogen)</p>
        </div>
      </footer>
    </div>
  );
}
