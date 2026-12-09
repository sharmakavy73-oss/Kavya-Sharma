import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type { User } from 'firebase/auth';
import {
  Building2,
  CheckCircle2,
  ExternalLink,
  FileBarChart2,
  LogIn,
  LogOut,
  ShieldAlert,
  ShieldCheck,
  UserPlus,
  X,
} from 'lucide-react';
import type { MonthlyReportSummary, Organization, UserRole } from '../types.ts';

interface ProfileSlideMenuProps {
  open: boolean;
  onClose: () => void;
  user: User;
  onSignOut: () => void;
  organizations: Organization[];
  activeOrg: Organization | null;
  onSelectOrg: (org: Organization) => void;
  onCreateOrg: (payload: {
    name: string;
    role: UserRole;
    websiteUrl: string;
    address: string;
    contactPerson: string;
    phone: string;
  }) => Promise<Organization>;
  monthlyReport: MonthlyReportSummary | null;
  onOpenMonthlyReport: () => void;
  onOpenVerification: () => void;
}

export function ProfileSlideMenu({
  open,
  onClose,
  user,
  onSignOut,
  organizations,
  activeOrg,
  onSelectOrg,
  onCreateOrg,
  monthlyReport,
  onOpenMonthlyReport,
  onOpenVerification,
}: ProfileSlideMenuProps) {
  const [loginTab, setLoginTab] = useState<'donor' | 'ngo'>(
    activeOrg?.role === 'donor' ? 'donor' : 'ngo'
  );
  const [showRegisterForm, setShowRegisterForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newWebsite, setNewWebsite] = useState('https://www.nofoodwaste.org');
  const [newAddress, setNewAddress] = useState('');
  const [newContact, setNewContact] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [registerError, setRegisterError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open && activeOrg) {
      setLoginTab(activeOrg.role === 'donor' ? 'donor' : 'ngo');
    }
  }, [open, activeOrg]);

  const donors = organizations.filter((o) => o.role === 'donor');
  const ngos = organizations.filter((o) => o.role === 'ngo');
  const displayedOrgs = loginTab === 'donor' ? donors : ngos;

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegisterError('');
    if (!newName.trim()) {
      setRegisterError('Organization or donor name is required.');
      return;
    }
    setSubmitting(true);
    try {
      const created = await onCreateOrg({
        name: newName.trim(),
        role: loginTab,
        websiteUrl: newWebsite.trim() || 'https://www.nofoodwaste.org',
        address: newAddress.trim() || 'Local Community Kitchen',
        contactPerson: newContact.trim() || 'Coordinator',
        phone: newPhone.trim() || '+91 98100 12345',
      });
      onSelectOrg(created);
      setShowRegisterForm(false);
      setNewName('');
      setNewAddress('');
      setNewContact('');
      setNewPhone('');
    } catch (err) {
      setRegisterError(err instanceof Error ? err.message : 'Unable to register account.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="fixed inset-0 bg-slate-950/30 z-40"
          />
          <motion.aside
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            aria-label="User Profile Sliding Menu"
            className="fixed right-4 top-[72px] z-50 w-[calc(100vw-2rem)] max-w-md max-h-[calc(100vh-5.5rem)] overflow-y-auto bg-white border border-slate-200 rounded-xl shadow-xl divide-y divide-slate-200"
          >
            {/* Header & Active Account Status */}
            <div className="p-5 flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-500 truncate">
                  {user.email}
                </p>
                <h2 className="text-base font-bold text-slate-900 mt-0.5 truncate">
                  {activeOrg ? activeOrg.name : 'Select an Account'}
                </h2>
                {activeOrg && (
                  <p className="text-xs text-slate-600 mt-1 flex items-center gap-1.5 flex-wrap">
                    <span>
                      {activeOrg.role === 'donor' ? 'Canteen / Individual Donor' : 'Community NGO'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-slate-700">{activeOrg.verifiedId}</span>
                  </p>
                )}
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={onSignOut}
                  title="Sign out of Google account"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-red-700 hover:bg-red-50 rounded-lg cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close profile menu"
                  className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Verified ID & NGO Website Relocator */}
            {activeOrg && (
              <div className="p-5 bg-slate-50/70 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-sm font-medium">
                    {activeOrg.verificationStatus === 'verified' ? (
                      <>
                        <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                        <span className="text-emerald-800">Verified Organization ID</span>
                      </>
                    ) : (
                      <>
                        <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
                        <span className="text-amber-800">
                          Verification {activeOrg.verificationStatus}
                        </span>
                      </>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenVerification();
                    }}
                    className="text-xs font-medium text-emerald-800 hover:underline cursor-pointer whitespace-nowrap"
                  >
                    Manage IDs
                  </button>
                </div>

                <div className="flex items-center justify-between gap-3 pt-1">
                  <div className="min-w-0">
                    <p className="text-xs text-slate-500">Organization Website</p>
                    <p className="text-xs font-mono text-slate-700 truncate">
                      {activeOrg.websiteUrl}
                    </p>
                  </div>
                  <a
                    href={activeOrg.websiteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-900 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>Visit Website</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            )}

            {/* Login Switcher for Canteen Donors and NGO Organizations */}
            <div className="p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                  <LogIn className="w-3.5 h-3.5 text-slate-500" />
                  Log In / Switch Account
                </span>
                <button
                  type="button"
                  onClick={() => setShowRegisterForm((v) => !v)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-emerald-800 hover:underline cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  {showRegisterForm ? 'Cancel' : 'Register New'}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => setLoginTab('ngo')}
                  className={`py-2 px-3 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    loginTab === 'ngo'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  NGO Organizations ({ngos.length})
                </button>
                <button
                  type="button"
                  onClick={() => setLoginTab('donor')}
                  className={`py-2 px-3 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    loginTab === 'donor'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Canteen Donors ({donors.length})
                </button>
              </div>

              {showRegisterForm ? (
                <form onSubmit={handleRegister} className="space-y-2.5 pt-1">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      {loginTab === 'donor' ? 'Canteen / Donor Name' : 'NGO Organization Name'}
                    </label>
                    <input
                      type="text"
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      placeholder={
                        loginTab === 'donor' ? 'e.g. North Wing Canteen' : 'e.g. Seva Relief Trust'
                      }
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Official Website URL
                    </label>
                    <input
                      type="url"
                      value={newWebsite}
                      onChange={(e) => setNewWebsite(e.target.value)}
                      placeholder="https://example.org"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={newContact}
                      onChange={(e) => setNewContact(e.target.value)}
                      placeholder="Contact person"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
                    />
                    <input
                      type="text"
                      value={newPhone}
                      onChange={(e) => setNewPhone(e.target.value)}
                      placeholder="Phone number"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
                    />
                  </div>
                  <input
                    type="text"
                    value={newAddress}
                    onChange={(e) => setNewAddress(e.target.value)}
                    placeholder="Pickup / organization street address"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
                  />
                  {registerError && (
                    <p className="text-xs text-red-700 font-medium">{registerError}</p>
                  )}
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-2 px-4 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg disabled:opacity-50 cursor-pointer"
                  >
                    {submitting
                      ? 'Creating Account...'
                      : loginTab === 'ngo'
                      ? 'Sign In as New NGO (Pending Verification)'
                      : 'Sign In as New Donor'}
                  </button>
                </form>
              ) : (
                <div className="space-y-2 max-h-56 overflow-y-auto pr-0.5">
                  {displayedOrgs.map((org) => {
                    const selected = activeOrg?.id === org.id;
                    return (
                      <div
                        key={org.id}
                        className={`p-3 rounded-lg border transition-colors flex items-center justify-between gap-3 ${
                          selected
                            ? 'border-emerald-700 bg-emerald-50/50'
                            : 'border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            onSelectOrg(org);
                            onClose();
                          }}
                          className="text-left flex-1 min-w-0 cursor-pointer"
                        >
                          <div className="flex items-center gap-1.5">
                            <Building2 className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                            <span className="text-sm font-semibold text-slate-900 truncate">
                              {org.name}
                            </span>
                            {selected && (
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                            )}
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5 truncate">
                            {org.verificationStatus === 'verified'
                              ? `Verified · ${org.verifiedId}`
                              : `Unverified (${org.verificationStatus})`}
                          </p>
                        </button>

                        <a
                          href={org.websiteUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          title={`Open ${org.name} website`}
                          className="p-2 text-slate-500 hover:text-emerald-800 rounded-md hover:bg-white border border-transparent hover:border-slate-200 shrink-0"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Monthly Food Donation Report Summary & Action */}
            <div className="p-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                  <FileBarChart2 className="w-3.5 h-3.5 text-emerald-700" />
                  Monthly Food Donation Report
                </span>
                <span className="text-xs text-slate-500">
                  {monthlyReport?.monthLabel || 'Current Month'}
                </span>
              </div>

              {monthlyReport && (
                <div className="grid grid-cols-3 gap-2 text-center bg-slate-50 border border-slate-200 rounded-lg p-3">
                  <div>
                    <p className="text-base font-bold text-slate-900 tabular-nums">
                      {monthlyReport.totalPortionsDonated}
                    </p>
                    <p className="text-xs text-slate-500">Portions</p>
                  </div>
                  <div>
                    <p className="text-base font-bold text-emerald-800 tabular-nums">
                      {monthlyReport.totalPortionsRescued}
                    </p>
                    <p className="text-xs text-slate-500">Rescued</p>
                  </div>
                  <div>
                    <p className="text-base font-bold text-slate-900 tabular-nums">
                      {monthlyReport.estimatedKgSaved} kg
                    </p>
                    <p className="text-xs text-slate-500">Saved</p>
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenMonthlyReport();
                }}
                className="w-full py-2.5 px-4 text-xs font-semibold text-emerald-900 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors cursor-pointer"
              >
                Open Full Monthly Donation Report
              </button>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
