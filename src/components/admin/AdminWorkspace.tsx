import React, { useEffect, useState } from 'react';
import { useWellness } from '../../context/WellnessContext';
import { useMobileThumbBar } from '../../context/MobileThumbBarContext';
import { AdminContentItem, ExperienceLevel, UserRole } from '../../types/wellness';
import {
  CalmButton,
  ErrorBanner,
  InputField,
  PrimaryButton,
  SecondaryButton,
  SurfaceCard,
  TextAreaField,
} from '../ui/Primitives';
import {
  ZenCheckIcon,
  ZenCloseIcon,
  ZenCommunityIcon,
  ZenEditIcon,
  ZenFileCheckIcon,
  ZenPlusIcon,
  ZenSanctuaryGridIcon,
  ZenScrollIcon,
  ZenShieldAlertIcon,
} from '../ui/ZenIcons';

export const AdminWorkspace: React.FC = () => {
  const {
    view,
    navigate,
    profile,
    updateProfile,
    adminContent,
    adminUsers,
    auditLogs,
    adminError,
    editingContentId,
    setEditingContentId,
    fetchAdminOverview,
    saveAdminContent,
    reviewAdminContent,
    updateAdminUser,
  } = useWellness();

  const [studioFilter, setStudioFilter] = useState<string>('All');
  const [userSearch, setUserSearch] = useState<string>('');
  const [reviewNote, setReviewNote] = useState<string>('');

  // Editor state (Screen 59)
  const existingItem = editingContentId
    ? adminContent.find((c) => c.id === editingContentId) || null
    : null;
  const [edTitle, setEdTitle] = useState('');
  const [edStudio, setEdStudio] = useState<AdminContentItem['studio']>('Breathing');
  const [edCategory, setEdCategory] = useState('Calm');
  const [edDifficulty, setEdDifficulty] = useState<ExperienceLevel>('Beginner');
  const [edDuration, setEdDuration] = useState(5);
  const [edLanguage, setEdLanguage] = useState('English');
  const [edMediaRef, setEdMediaRef] = useState('procedural://sanctuary/breath');
  const [edSummary, setEdSummary] = useState('');
  const [edStatus, setEdStatus] = useState<AdminContentItem['status']>('Draft');

  useEffect(() => {
    void fetchAdminOverview();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile.role]);

  useEffect(() => {
    if (existingItem) {
      setEdTitle(existingItem.title);
      setEdStudio(existingItem.studio);
      setEdCategory(existingItem.category);
      setEdDifficulty(existingItem.difficulty);
      setEdDuration(existingItem.durationMinutes);
      setEdLanguage(existingItem.language);
      setEdMediaRef(existingItem.mediaRef);
      setEdSummary(existingItem.summary);
      setEdStatus(existingItem.status);
    } else {
      setEdTitle('');
      setEdStudio('Breathing');
      setEdCategory('Calm');
      setEdDifficulty('Beginner');
      setEdDuration(5);
      setEdLanguage('English');
      setEdMediaRef('procedural://sanctuary/custom');
      setEdSummary('');
      setEdStatus('Draft');
    }
  }, [existingItem, view]);

  const adminNav = [
    { id: 'admin-dashboard' as const, label: 'Overview', icon: ZenSanctuaryGridIcon },
    { id: 'admin-content' as const, label: 'Content Library', icon: ZenEditIcon },
    { id: 'admin-review' as const, label: 'Content Review', icon: ZenFileCheckIcon },
    { id: 'admin-users' as const, label: 'User Management', icon: ZenCommunityIcon },
    { id: 'admin-logs' as const, label: 'Audit Logs', icon: ZenScrollIcon },
  ];

  const isPrivileged = ['Admin', 'SuperAdmin', 'Reviewer', 'Instructor', 'Creator'].includes(
    profile.role
  );

  useMobileThumbBar(
    view === 'admin-editor'
      ? {
          back: { label: 'Back', onClick: () => navigate('admin-content', { tab: 'profile' }) },
        }
      : view === 'admin-content'
        ? {
            back: {
              label: 'Back',
              onClick: () => navigate('admin-dashboard', { tab: 'profile' }),
            },
            primary: {
              label: 'Create Content',
              icon: <ZenPlusIcon className="w-4 h-4" />,
              onClick: () => {
                setEditingContentId(null);
                navigate('admin-editor', { tab: 'profile' });
              },
            },
          }
        : view === 'admin-review' || view === 'admin-users' || view === 'admin-logs'
          ? {
              back: {
                label: 'Overview',
                onClick: () => navigate('admin-dashboard', { tab: 'profile' }),
              },
            }
          : {
              back: {
                label: 'Sanctuary',
                onClick: () => navigate('profile-home', { tab: 'profile' }),
              },
            }
  );

  return (
    <div className="space-y-6">
      {/* Admin Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[var(--pc-border)]">
        <div>
          <div className="text-xs text-[var(--pc-muted)]">
            Udo Administration · Active Role: {profile.role}
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-medium text-[var(--pc-charcoal)]">
            Sanctuary Operations &amp; Review Console
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {!isPrivileged && (
            <SecondaryButton onClick={() => updateProfile({ role: 'Admin' })}>
              Switch to Admin Role
            </SecondaryButton>
          )}
          <CalmButton onClick={() => navigate('profile-home', { tab: 'profile' })}>
            Return to Sanctuary
          </CalmButton>
        </div>
      </div>

      {/* RBAC Server Verification Banner */}
      {adminError && (
        <ErrorBanner
          message={`Server RBAC Guard: ${adminError}`}
          onRetry={() => {
            updateProfile({ role: 'Admin' });
          }}
        />
      )}

      {!isPrivileged && (
        <SurfaceCard className="bg-[#E7ECE6]/75 dark:bg-[#1A3C2D] flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <ZenShieldAlertIcon className="w-6 h-6 text-[#B38B32] dark:text-[#D4AF37] mt-0.5" />
            <div>
              <div className="text-sm font-medium text-[var(--pc-charcoal)]">
                Member Role Active (Server Read/Write Guarded)
              </div>
              <p className="text-xs text-[var(--pc-muted)] mt-0.5">
                Server APIs reject write/review requests unless your role is Admin or Reviewer.
              </p>
            </div>
          </div>
          <PrimaryButton onClick={() => updateProfile({ role: 'Admin' })}>
            Enable Admin Role
          </PrimaryButton>
        </SurfaceCard>
      )}

      {/* Admin Sub-Navigation */}
      <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-[#E7ECE6]/80 dark:bg-[#1A3C2D] w-fit">
        {adminNav.map((nav) => {
          const active = view === nav.id || (view === 'admin-editor' && nav.id === 'admin-content');
          return (
            <button
              key={nav.id}
              type="button"
              onClick={() => navigate(nav.id, { tab: 'profile' })}
              className={`min-h-[44px] inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
                active
                  ? 'bg-[var(--pc-surface)] text-[var(--pc-charcoal)] shadow-xs'
                  : 'text-[var(--pc-muted)] hover:text-[var(--pc-charcoal)]'
              }`}
            >
              <nav.icon className="w-4 h-4" />
              <span>{nav.label}</span>
            </button>
          );
        })}
      </div>

      {/* Screen 57 — Admin Dashboard */}
      {view === 'admin-dashboard' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <SurfaceCard>
              <div className="text-xs text-[var(--pc-muted)]">Registered Accounts</div>
              <div className="font-mono-tabular text-3xl font-semibold text-[var(--pc-charcoal)] mt-1">
                {adminUsers.length}
              </div>
            </SurfaceCard>
            <SurfaceCard>
              <div className="text-xs text-[var(--pc-muted)]">Published Wellness Items</div>
              <div className="font-mono-tabular text-3xl font-semibold text-[var(--pc-charcoal)] mt-1">
                {adminContent.filter((c) => c.status === 'Published').length}
              </div>
            </SurfaceCard>
            <SurfaceCard>
              <div className="text-xs text-[var(--pc-muted)]">Awaiting Human Review</div>
              <div className="font-mono-tabular text-3xl font-semibold text-[#B38B32] dark:text-[#D4AF37] mt-1">
                {adminContent.filter((c) => c.status === 'In Review').length}
              </div>
            </SurfaceCard>
            <SurfaceCard>
              <div className="text-xs text-[var(--pc-muted)]">Recorded Audit Events</div>
              <div className="font-mono-tabular text-3xl font-semibold text-[var(--pc-charcoal)] mt-1">
                {auditLogs.length}
              </div>
            </SurfaceCard>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <SurfaceCard className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-medium text-[var(--pc-charcoal)]">
                  Recent Content Updates
                </h3>
                <button
                  type="button"
                  onClick={() => navigate('admin-content', { tab: 'profile' })}
                  className="inline-flex items-center min-h-[44px] px-2 -mr-2 text-xs font-medium text-[#1B3B2B] dark:text-[#D4AF37] hover:underline cursor-pointer"
                >
                  Manage All
                </button>
              </div>
              <div className="divide-y divide-[var(--pc-border)]">
                {adminContent.slice(0, 4).map((c) => (
                  <div key={c.id} className="py-2.5 flex items-center justify-between text-sm">
                    <div>
                      <div className="font-medium text-[var(--pc-charcoal)]">{c.title}</div>
                      <div className="text-xs text-[var(--pc-muted)]">
                        {c.studio} · v{c.version} · {c.status}
                      </div>
                    </div>
                    <CalmButton
                      className="min-h-[44px] py-2 px-3.5 text-xs"
                      onClick={() => {
                        setEditingContentId(c.id);
                        navigate('admin-editor', { tab: 'profile', id: c.id });
                      }}
                    >
                      Edit
                    </CalmButton>
                  </div>
                ))}
              </div>
            </SurfaceCard>

            <SurfaceCard className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-medium text-[var(--pc-charcoal)]">
                  Latest Audit Events
                </h3>
                <button
                  type="button"
                  onClick={() => navigate('admin-logs', { tab: 'profile' })}
                  className="inline-flex items-center min-h-[44px] px-2 -mr-2 text-xs font-medium text-[#1B3B2B] dark:text-[#D4AF37] hover:underline cursor-pointer"
                >
                  View Full Log
                </button>
              </div>
              <div className="divide-y divide-[var(--pc-border)]">
                {auditLogs.slice(0, 4).map((l) => (
                  <div key={l.id} className="py-2.5 text-xs">
                    <div className="font-medium text-[var(--pc-charcoal)]">{l.event}</div>
                    <div className="text-[var(--pc-muted)] mt-0.5">
                      {l.actor} · {l.category} · {new Date(l.timestamp).toLocaleString()}
                    </div>
                  </div>
                ))}
              </div>
            </SurfaceCard>
          </div>
        </div>
      )}

      {/* Screen 58 — Content Management */}
      {view === 'admin-content' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {['All', 'Breathing', 'Yoga', 'Meditation', 'Sound'].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStudioFilter(st)}
                  className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-xs font-medium cursor-pointer ${
                    studioFilter === st
                      ? 'bg-[#1B3B2B] text-[#F6F4EE] border-[#1B3B2B] dark:bg-[#D4AF37] dark:text-[#0B1F17] dark:border-[#D4AF37]'
                      : 'border-[var(--pc-border)] text-[var(--pc-charcoal)]'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
            <PrimaryButton
              onClick={() => {
                setEditingContentId(null);
                navigate('admin-editor', { tab: 'profile' });
              }}
            >
              <ZenPlusIcon className="w-5 h-5" />
              Create Content
            </PrimaryButton>
          </div>

          <SurfaceCard padding="none" className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[var(--pc-border)] text-xs text-[var(--pc-muted)]">
                  <th className="py-3 px-4 font-medium">Title</th>
                  <th className="py-3 px-4 font-medium">Studio</th>
                  <th className="py-3 px-4 font-medium">Duration</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium">Reviewer</th>
                  <th className="py-3 px-4 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--pc-border)]">
                {adminContent
                  .filter((c) => studioFilter === 'All' || c.studio === studioFilter)
                  .map((c) => (
                    <tr key={c.id} className="hover:bg-[#E7ECE6]/50 dark:hover:bg-[#1A3C2D]/65">
                      <td className="py-3 px-4 font-medium text-[var(--pc-charcoal)]">
                        {c.title}
                        <span className="ml-2 font-mono-tabular text-xs text-[var(--pc-muted)]">
                          v{c.version}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-xs text-[var(--pc-muted)]">{c.studio}</td>
                      <td className="py-3 px-4 font-mono-tabular text-xs text-[var(--pc-muted)]">
                        {c.durationMinutes} min
                      </td>
                      <td className="py-3 px-4 text-xs text-[var(--pc-charcoal)]">{c.status}</td>
                      <td className="py-3 px-4 text-xs text-[var(--pc-muted)]">{c.reviewer}</td>
                      <td className="py-3 px-4 text-right">
                        <CalmButton
                          className="min-h-[44px] py-2 px-3.5 text-xs"
                          onClick={() => {
                            setEditingContentId(c.id);
                            navigate('admin-editor', { tab: 'profile', id: c.id });
                          }}
                        >
                          Edit
                        </CalmButton>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </SurfaceCard>
        </div>
      )}

      {/* Screen 59 — Content Editor */}
      {view === 'admin-editor' && (
        <SurfaceCard className="max-w-2xl space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-medium text-[var(--pc-charcoal)]">
              {existingItem ? `Edit: ${existingItem.title}` : 'Create New Wellness Content'}
            </h2>
            <button
              type="button"
              onClick={() => navigate('admin-content', { tab: 'profile' })}
              className="inline-flex items-center min-h-[44px] px-2 -mr-2 text-xs text-[var(--pc-muted)] hover:underline cursor-pointer"
            >
              Cancel
            </button>
          </div>

          <form
            className="space-y-4"
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = await saveAdminContent({
                id: existingItem?.id,
                title: edTitle,
                studio: edStudio,
                category: edCategory,
                difficulty: edDifficulty,
                durationMinutes: edDuration,
                language: edLanguage,
                mediaRef: edMediaRef,
                summary: edSummary,
                status: edStatus,
              });
              if (ok) {
                navigate('admin-content', { tab: 'profile' });
              }
            }}
          >
            <InputField
              label="Content title"
              value={edTitle}
              onChange={(e) => setEdTitle(e.target.value)}
              required
            />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label
                  htmlFor="ed-studio"
                  className="block text-sm font-medium text-[var(--pc-charcoal)] mb-1.5"
                >
                  Studio
                </label>
                <select
                  id="ed-studio"
                  value={edStudio}
                  onChange={(e) => setEdStudio(e.target.value as AdminContentItem['studio'])}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[var(--pc-surface)] border border-[var(--pc-border)] text-sm"
                >
                  <option value="Breathing">Breathing</option>
                  <option value="Yoga">Yoga</option>
                  <option value="Meditation">Meditation</option>
                  <option value="Sound">Sound</option>
                </select>
              </div>
              <InputField
                label="Category"
                value={edCategory}
                onChange={(e) => setEdCategory(e.target.value)}
              />
              <InputField
                label="Duration (min)"
                type="number"
                min={1}
                max={90}
                value={edDuration}
                onChange={(e) => setEdDuration(Number(e.target.value))}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="ed-difficulty"
                  className="block text-sm font-medium text-[var(--pc-charcoal)] mb-1.5"
                >
                  Difficulty
                </label>
                <select
                  id="ed-difficulty"
                  value={edDifficulty}
                  onChange={(e) => setEdDifficulty(e.target.value as ExperienceLevel)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[var(--pc-surface)] border border-[var(--pc-border)] text-sm"
                >
                  <option value="Beginner">Beginner</option>
                  <option value="Intermediate">Intermediate</option>
                  <option value="Experienced">Experienced</option>
                </select>
              </div>
              <InputField
                label="Language"
                value={edLanguage}
                onChange={(e) => setEdLanguage(e.target.value)}
              />
            </div>

            <InputField
              label="Media asset reference"
              value={edMediaRef}
              onChange={(e) => setEdMediaRef(e.target.value)}
            />

            <TextAreaField
              label="Description & safety summary"
              rows={3}
              value={edSummary}
              onChange={(e) => setEdSummary(e.target.value)}
            />

            <div className="flex flex-wrap gap-3 pt-2">
              <SecondaryButton
                type="submit"
                onClick={() => setEdStatus('Draft')}
              >
                Save as Draft
              </SecondaryButton>
              <PrimaryButton
                type="submit"
                onClick={() => setEdStatus('In Review')}
              >
                Submit for Review
              </PrimaryButton>
            </div>
          </form>
        </SurfaceCard>
      )}

      {/* Screen 60 — Content Review */}
      {view === 'admin-review' && (
        <div className="space-y-4">
          <SurfaceCard>
            <InputField
              label="Reviewer note (optional)"
              placeholder="e.g., Safety guidance verified for beginners"
              value={reviewNote}
              onChange={(e) => setReviewNote(e.target.value)}
            />
          </SurfaceCard>

          <div className="space-y-4">
            {adminContent.map((item) => (
              <SurfaceCard key={item.id} className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="text-xs text-[var(--pc-muted)]">
                      {item.studio} · {item.category} · v{item.version} · Status: {item.status}
                    </div>
                    <h3 className="font-display text-lg font-medium text-[var(--pc-charcoal)] mt-1">
                      {item.title}
                    </h3>
                    <p className="text-xs text-[var(--pc-muted)] mt-1">{item.summary}</p>
                    <div className="text-xs text-[var(--pc-muted)] mt-1">
                      Author: {item.author} · Reviewer: {item.reviewer}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <PrimaryButton
                      onClick={() => void reviewAdminContent(item.id, 'Published', reviewNote)}
                    >
                      <ZenCheckIcon className="w-5 h-5" />
                      Approve
                    </PrimaryButton>
                    <CalmButton
                      onClick={() => void reviewAdminContent(item.id, 'Needs Revision', reviewNote)}
                    >
                      <ZenCloseIcon className="w-5 h-5" />
                      Reject
                    </CalmButton>
                  </div>
                </div>

                {/* Version history */}
                <div className="pt-3 border-t border-[var(--pc-border)]">
                  <div className="text-xs font-medium text-[var(--pc-charcoal)] mb-1.5">
                    Version History
                  </div>
                  <div className="space-y-1">
                    {item.history.map((h, idx) => (
                      <div key={idx} className="text-xs text-[var(--pc-muted)]">
                        <span className="font-mono-tabular">v{h.version}</span> ({h.date}) ·{' '}
                        {h.editor}: {h.note}
                      </div>
                    ))}
                  </div>
                </div>
              </SurfaceCard>
            ))}
          </div>
        </div>
      )}

      {/* Screen 61 — User Management */}
      {view === 'admin-users' && (
        <div className="space-y-4">
          <div className="max-w-md">
            <InputField
              label="Search users"
              placeholder="Filter by name, email, or role..."
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
            />
          </div>

          <SurfaceCard padding="none" className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[var(--pc-border)] text-xs text-[var(--pc-muted)]">
                  <th className="py-3 px-4 font-medium">Name</th>
                  <th className="py-3 px-4 font-medium">Email</th>
                  <th className="py-3 px-4 font-medium">Role</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Account Control</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--pc-border)]">
                {adminUsers
                  .filter((u) => {
                    const q = userSearch.trim().toLowerCase();
                    return (
                      !q ||
                      u.name.toLowerCase().includes(q) ||
                      u.email.toLowerCase().includes(q) ||
                      u.role.toLowerCase().includes(q)
                    );
                  })
                  .map((u) => (
                    <tr key={u.id}>
                      <td className="py-3 px-4 font-medium text-[var(--pc-charcoal)]">{u.name}</td>
                      <td className="py-3 px-4 text-xs text-[var(--pc-muted)]">{u.email}</td>
                      <td className="py-3 px-4">
                        <select
                          aria-label={`Role for ${u.name}`}
                          value={u.role}
                          onChange={(e) =>
                            void updateAdminUser(u.id, { role: e.target.value as UserRole })
                          }
                          className="min-h-[44px] px-3 rounded-xl bg-[var(--pc-surface)] border border-[var(--pc-border)] text-xs"
                        >
                          <option value="Member">Member</option>
                          <option value="Supporter">Supporter</option>
                          <option value="Creator">Creator</option>
                          <option value="Instructor">Instructor</option>
                          <option value="Reviewer">Reviewer</option>
                          <option value="Admin">Admin</option>
                        </select>
                      </td>
                      <td className="py-3 px-4 text-xs text-[var(--pc-charcoal)]">{u.status}</td>
                      <td className="py-3 px-4 text-right">
                        <CalmButton
                          className="min-h-[44px] py-2 px-3.5 text-xs"
                          onClick={() =>
                            void updateAdminUser(u.id, {
                              status: u.status === 'Active' ? 'Paused' : 'Active',
                            })
                          }
                        >
                          {u.status === 'Active' ? 'Pause' : 'Activate'}
                        </CalmButton>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </SurfaceCard>
        </div>
      )}

      {/* Screen 62 — Audit and System Logs */}
      {view === 'admin-logs' && (
        <SurfaceCard padding="none" className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[var(--pc-border)] text-xs text-[var(--pc-muted)]">
                <th className="py-3 px-4 font-medium">Timestamp</th>
                <th className="py-3 px-4 font-medium">Category</th>
                <th className="py-3 px-4 font-medium">Actor</th>
                <th className="py-3 px-4 font-medium">Event</th>
                <th className="py-3 px-4 font-medium">Severity</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--pc-border)]">
              {auditLogs.map((log) => (
                <tr key={log.id}>
                  <td className="py-3 px-4 font-mono-tabular text-xs text-[var(--pc-muted)] whitespace-nowrap">
                    {new Date(log.timestamp).toLocaleString()}
                  </td>
                  <td className="py-3 px-4 text-xs text-[var(--pc-charcoal)]">{log.category}</td>
                  <td className="py-3 px-4 text-xs text-[var(--pc-muted)]">{log.actor}</td>
                  <td className="py-3 px-4 text-xs text-[var(--pc-charcoal)]">{log.event}</td>
                  <td className="py-3 px-4 text-xs text-[var(--pc-muted)]">{log.severity}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </SurfaceCard>
      )}
    </div>
  );
};
