import { useState } from 'react';
import type { User } from 'firebase/auth';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  FileBarChart2,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { APP_IMAGES } from '../assets.ts';
import {
  createOrganizationInFirestore,
  updateOrganizationVerificationInFirestore,
} from '../services/firestoreService.ts';
import type { MonthlyReportSummary, Organization, VerificationStatus } from '../types.ts';

interface VerificationReportPageProps {
  user: User;
  initialTab?: 'verification' | 'report';
  organizations: Organization[];
  monthlyReport: MonthlyReportSummary | null;
  onResetSeedData: () => Promise<void>;
}

export function VerificationReportPage({
  user,
  initialTab = 'verification',
  organizations,
  monthlyReport,
  onResetSeedData,
}: VerificationReportPageProps) {
  const [subTab, setSubTab] = useState<'verification' | 'report'>(initialTab);
  const [updatingOrgId, setUpdatingOrgId] = useState<string | null>(null);
  const [statusError, setStatusError] = useState('');
  const [seeding, setSeeding] = useState(false);

  // Add organization form
  const [orgName, setOrgName] = useState('');
  const [orgRole, setOrgRole] = useState<'ngo' | 'donor'>('ngo');
  const [orgWebsite, setOrgWebsite] = useState('https://www.feedingamerica.org');
  const [orgContact, setOrgContact] = useState('');
  const [orgPhone, setOrgPhone] = useState('');
  const [creatingOrg, setCreatingOrg] = useState(false);

  const handleUpdateVerification = async (
    org: Organization,
    verificationStatus: VerificationStatus
  ) => {
    setStatusError('');
    setUpdatingOrgId(org.id);
    try {
      await updateOrganizationVerificationInFirestore(org, verificationStatus);
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Could not update verification status.');
    } finally {
      setUpdatingOrgId(null);
    }
  };

  const handleCreateOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusError('');
    if (!orgName.trim()) {
      setStatusError('Organization name is required.');
      return;
    }
    setCreatingOrg(true);
    try {
      await createOrganizationInFirestore(user, {
        name: orgName.trim(),
        role: orgRole,
        websiteUrl: orgWebsite.trim() || 'https://www.nofoodwaste.org',
        address: 'Local Community Relief Center',
        contactPerson: orgContact.trim() || 'Operations Lead',
        phone: orgPhone.trim() || '+91 98100 10000',
      });
      setOrgName('');
      setOrgContact('');
      setOrgPhone('');
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Failed to register organization.');
    } finally {
      setCreatingOrg(false);
    }
  };

  const handleDownloadCsv = () => {
    if (!monthlyReport) return;
    const rows = [
      ['Month', monthlyReport.monthLabel],
      ['Total Donations', String(monthlyReport.totalDonations)],
      ['Total Portions Donated', String(monthlyReport.totalPortionsDonated)],
      ['Total Portions Rescued', String(monthlyReport.totalPortionsRescued)],
      ['Completed Pickups', String(monthlyReport.completedPickups)],
      ['Vegetarian Portions', String(monthlyReport.vegPortions)],
      ['Non-Vegetarian Portions', String(monthlyReport.nonVegPortions)],
      ['Estimated Food Waste Prevented (kg)', String(monthlyReport.estimatedKgSaved)],
      [],
      ['Donor Name', 'Donations Count', 'Total Portions', 'Veg Portions', 'Non-Veg Portions'],
      ...monthlyReport.donorBreakdown.map((d) => [
        d.donorName,
        String(d.donationsCount),
        String(d.portionsCount),
        String(d.vegPortions),
        String(d.nonVegPortions),
      ]),
    ];
    const csv = rows.map((r) => r.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `food-donation-report-${new Date().toISOString().slice(0, 7)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleResetDemo = async () => {
    setSeeding(true);
    try {
      await onResetSeedData();
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Feature Header Card with Community Verification Imagery */}
      <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-center space-y-3">
          <p className="text-xs font-semibold text-emerald-800">
            Trust Registry &amp; Impact Analytics
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 text-balance">
            Organization Verification &amp; Monthly Donation Report
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed max-w-2xl">
            Validate NGO credentials, verify partner websites, enforce reservation permissions, and review monthly food rescue totals across canteen donors.
          </p>

          <div className="pt-2 flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setSubTab('verification')}
                className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  subTab === 'verification'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Verification &amp; Validation
              </button>
              <button
                type="button"
                onClick={() => setSubTab('report')}
                className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  subTab === 'report'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Monthly Donation Report
              </button>
            </div>
          </div>
        </div>
        <div className="lg:col-span-5 min-h-[200px] bg-slate-100">
          <img
            src={APP_IMAGES.ngoBadge}
            alt="Community relief volunteers verifying incoming food donations"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
      </section>

      {statusError && (
        <div role="alert" className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
          {statusError}
        </div>
      )}

      {subTab === 'verification' ? (
        <div className="space-y-6">
          {/* Organization Directory & Verification Controls */}
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Registered NGOs &amp; Canteen Donors
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Only organizations with status Verified can reserve surplus food on the dashboard.
                </p>
              </div>
              <button
                type="button"
                onClick={handleResetDemo}
                disabled={seeding}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer self-start sm:self-auto"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${seeding ? 'animate-spin' : ''}`} />
                <span>{seeding ? 'Resetting...' : 'Reset Demo Seed Data'}</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">Organization</th>
                    <th className="py-3 px-4">Role</th>
                    <th className="py-3 px-4">Verified ID</th>
                    <th className="py-3 px-4">Website</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Validation Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {organizations.map((org) => (
                    <tr key={org.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-4">
                        <p className="font-semibold text-slate-900">{org.name}</p>
                        <p className="text-xs text-slate-500">
                          {org.contactPerson} · {org.phone}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-700">
                        {org.role === 'ngo' ? 'Community NGO' : 'Canteen Donor'}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-slate-700">
                        {org.verifiedId}
                      </td>
                      <td className="py-3.5 px-4 text-xs">
                        <a
                          href={org.websiteUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-emerald-800 hover:underline font-medium"
                        >
                          <span>Visit Website</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </td>
                      <td className="py-3.5 px-4 text-xs font-semibold">
                        {org.verificationStatus === 'verified' ? (
                          <span className="inline-flex items-center gap-1 text-emerald-800">
                            <ShieldCheck className="w-4 h-4 text-emerald-700" />
                            Verified
                          </span>
                        ) : org.verificationStatus === 'pending' ? (
                          <span className="inline-flex items-center gap-1 text-amber-700">
                            <ShieldAlert className="w-4 h-4 text-amber-600" />
                            Pending
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-red-700">
                            <XCircle className="w-4 h-4 text-red-600" />
                            Rejected
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={updatingOrgId === org.id || org.verificationStatus === 'verified'}
                            onClick={() => handleUpdateVerification(org, 'verified')}
                            className="px-2.5 py-1.5 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-md disabled:opacity-40 cursor-pointer"
                          >
                            Verify
                          </button>
                          <button
                            type="button"
                            disabled={updatingOrgId === org.id || org.verificationStatus === 'pending'}
                            onClick={() => handleUpdateVerification(org, 'pending')}
                            className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md disabled:opacity-40 cursor-pointer"
                          >
                            Set Pending
                          </button>
                          <button
                            type="button"
                            disabled={updatingOrgId === org.id || org.verificationStatus === 'rejected'}
                            onClick={() => handleUpdateVerification(org, 'rejected')}
                            className="px-2.5 py-1.5 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-md disabled:opacity-40 cursor-pointer"
                          >
                            Revoke
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Register New Organization Form */}
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Submit Organization for Verification
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                New NGOs enter as Pending until verified above; unverified NGOs are blocked from reserving meals.
              </p>
            </div>
            <form onSubmit={handleCreateOrg} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
              <div className="lg:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Organization Name
                </label>
                <input
                  type="text"
                  value={orgName}
                  onChange={(e) => setOrgName(e.target.value)}
                  placeholder="e.g. Community Food Aid"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Role</label>
                <select
                  value={orgRole}
                  onChange={(e) => setOrgRole(e.target.value as 'ngo' | 'donor')}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-700"
                >
                  <option value="ngo">Community NGO</option>
                  <option value="donor">Canteen Donor</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Website</label>
                <input
                  type="url"
                  value={orgWebsite}
                  onChange={(e) => setOrgWebsite(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Contact</label>
                <input
                  type="text"
                  value={orgContact}
                  onChange={(e) => setOrgContact(e.target.value)}
                  placeholder="Coordinator name"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
                />
              </div>
              <button
                type="submit"
                disabled={creatingOrg}
                className="px-4 py-2 text-sm font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg cursor-pointer disabled:opacity-50"
              >
                {creatingOrg ? 'Adding...' : 'Register'}
              </button>
            </form>
          </section>
        </div>
      ) : (
        /* Tab 2: Monthly Food Donation Report */
        <div className="space-y-6">
          {monthlyReport && (
            <>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                    <FileBarChart2 className="w-5 h-5 text-emerald-700" />
                    Monthly Food Donation Report — {monthlyReport.monthLabel}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Verified portions donated, rescued by NGOs, and estimated food waste prevented.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleDownloadCsv}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg cursor-pointer self-start sm:self-auto"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download CSV Report</span>
                </button>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs text-slate-500">Total Donations Published</p>
                  <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                    {monthlyReport.totalDonations}
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs text-slate-500">Total Portions Donated</p>
                  <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                    {monthlyReport.totalPortionsDonated}
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs text-slate-500">Meals Rescued by NGOs</p>
                  <p className="text-2xl font-bold text-emerald-800 mt-1 tabular-nums">
                    {monthlyReport.totalPortionsRescued}
                  </p>
                  <p className="text-xs text-slate-500 mt-1 tabular-nums">
                    {monthlyReport.completedPickups} completed pickups
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs text-slate-500">Estimated Waste Saved</p>
                  <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                    {monthlyReport.estimatedKgSaved} kg
                  </p>
                </div>
              </div>

              {/* Veg vs Non-Veg Mix */}
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-bold text-slate-900">
                    Vegetarian vs Non-Vegetarian Breakdown
                  </span>
                  <span className="text-xs text-slate-600 tabular-nums">
                    Veg: {monthlyReport.vegPortions} · Non-Veg: {monthlyReport.nonVegPortions}
                  </span>
                </div>
                <div className="h-3 rounded-full bg-slate-100 overflow-hidden flex">
                  {monthlyReport.totalPortionsDonated > 0 && (
                    <>
                      <div
                        className="bg-emerald-700 h-full"
                        style={{
                          width: `${
                            (monthlyReport.vegPortions / monthlyReport.totalPortionsDonated) * 100
                          }%`,
                        }}
                      />
                      <div
                        className="bg-amber-600 h-full"
                        style={{
                          width: `${
                            (monthlyReport.nonVegPortions / monthlyReport.totalPortionsDonated) * 100
                          }%`,
                        }}
                      />
                    </>
                  )}
                </div>
              </div>

              {/* Donor Breakdown Table */}
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="p-5 border-b border-slate-200">
                  <h3 className="text-base font-bold text-slate-900">
                    Donor Contribution Summary
                  </h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                        <th className="py-3 px-4">Donor Organization</th>
                        <th className="py-3 px-4 text-right">Batches</th>
                        <th className="py-3 px-4 text-right">Total Portions</th>
                        <th className="py-3 px-4 text-right">Vegetarian</th>
                        <th className="py-3 px-4 text-right">Non-Vegetarian</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {monthlyReport.donorBreakdown.map((row) => (
                        <tr key={row.donorName} className="hover:bg-slate-50/70">
                          <td className="py-3 px-4 font-medium text-slate-900 flex items-center gap-2">
                            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                            {row.donorName}
                          </td>
                          <td className="py-3 px-4 text-right tabular-nums text-slate-700">
                            {row.donationsCount}
                          </td>
                          <td className="py-3 px-4 text-right tabular-nums font-semibold text-slate-900">
                            {row.portionsCount}
                          </td>
                          <td className="py-3 px-4 text-right tabular-nums text-emerald-800">
                            {row.vegPortions}
                          </td>
                          <td className="py-3 px-4 text-right tabular-nums text-amber-800">
                            {row.nonVegPortions}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
