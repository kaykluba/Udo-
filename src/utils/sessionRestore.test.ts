import assert from 'node:assert/strict';
import test from 'node:test';
import {
  canAccessViewForRole,
  sanitizeRestoredNavSession,
} from './sessionRestore';

test('sanitizeRestoredNavSession restores active tab, view, selected IDs, drafts, and pauses active audio', () => {
  const restored = sanitizeRestoredNavSession(
    {
      version: 1,
      savedAt: '2026-12-26T05:48:00.000Z',
      activeTab: 'practice',
      view: 'sound-player',
      history: [
        { tab: 'home', view: 'dashboard' },
        { tab: 'practice', view: 'sound-home' },
      ],
      selectedWorldId: 'world-rain',
      selectedAlbumId: 'album-midnight-canopy',
      selectedBreathingId: 'box-breathing',
      mixerDraft: {
        name: 'Night Rain',
        layers: [{ id: 'rain', volume: 1.4 }],
        pureToneId: 'none',
        pureToneVolume: 0.2,
        binauralId: 'delta-3',
        binauralVolume: -0.1,
        timerMinutes: 30,
      },
      journalDraft: {
        notebook: 'reflection',
        promptUsed: 'What feels lighter?',
        homeNotebookFilter: 'all',
        draftTitle: 'Quiet evening',
        draftBody: 'Feeling calmer after rain sounds.',
      },
      audioSnapshot: {
        isPlaying: true,
        isPaused: false,
        title: 'Midnight Canopy',
        subtitle: 'Sleep Album',
        layers: [{ id: 'rain', volume: 0.65 }],
        primaryId: 'rain',
        primaryVolume: 0.65,
        secondaryId: 'none',
        secondaryVolume: 0.3,
        pureToneId: 'none',
        pureToneVolume: 0.25,
        binauralId: 'none',
        binauralVolume: 0.25,
        activeAlbumId: 'album-midnight-canopy',
        activeTrackIndex: 1,
        timerMinutes: 20,
        remainingSeconds: 940,
        fadeOut: true,
      },
    },
    'Member'
  );

  assert.ok(restored);
  assert.equal(restored.activeTab, 'practice');
  assert.equal(restored.view, 'sound-player');
  assert.equal(restored.selectedWorldId, 'world-rain');
  assert.equal(restored.selectedAlbumId, 'album-midnight-canopy');
  assert.equal(restored.history.length, 2);
  assert.equal(restored.mixerDraft?.layers[0].volume, 1);
  assert.equal(restored.mixerDraft?.binauralVolume, 0);
  assert.equal(restored.journalDraft?.draftTitle, 'Quiet evening');
  assert.equal(restored.journalDraft?.draftBody, 'Feeling calmer after rain sounds.');
  // Audio stays armed on the exact track/timer, paused so mobile autoplay policies never throw
  assert.equal(restored.audioSnapshot?.isPlaying, true);
  assert.equal(restored.audioSnapshot?.isPaused, true);
  assert.equal(restored.audioSnapshot?.remainingSeconds, 940);
});

test('sanitizeRestoredNavSession enforces RBAC and rejects invalid or tampered views', () => {
  const memberAdminAttempt = sanitizeRestoredNavSession(
    {
      version: 1,
      activeTab: 'profile',
      view: 'admin-errors',
      history: [
        { tab: 'profile', view: 'profile-home' },
        { tab: 'profile', view: 'admin-errors' },
      ],
    },
    'Member'
  );
  assert.ok(memberAdminAttempt);
  assert.equal(memberAdminAttempt.view, 'profile-home');
  assert.equal(memberAdminAttempt.history.length, 1);

  assert.equal(canAccessViewForRole('admin-errors', 'Reviewer'), false);
  assert.equal(canAccessViewForRole('admin-errors', 'Admin'), true);
  assert.equal(canAccessViewForRole('admin-review', 'Reviewer'), true);

  assert.equal(sanitizeRestoredNavSession({ version: 2, activeTab: 'home', view: 'dashboard' }, 'Member'), null);
  assert.equal(sanitizeRestoredNavSession('bad-json-shape', 'Member'), null);

  const invalidView = sanitizeRestoredNavSession(
    { version: 1, activeTab: 'explore', view: 'nonexistent-screen' },
    'Member'
  );
  assert.ok(invalidView);
  assert.equal(invalidView.view, 'explore-hub');
});
