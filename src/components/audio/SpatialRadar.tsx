import React, { useEffect, useRef } from 'react';
import { SOUND_TRACKS } from '../../data/seedCatalog';
import { SoundLayerConfig, SpatialAudioMode } from '../../types/wellness';
import { audioEngine } from '../../utils/audioEngine';
import { computeSpatialPosition, SPATIAL_AUDIO_MODES } from '../../utils/wellnessLogic';
import { getSoundStemIcon, ZenHeadphonesIcon } from '../ui/ZenIcons';

interface SpatialRadarProps {
  layers: SoundLayerConfig[];
  hasPureTone?: boolean;
  isPlaying: boolean;
  enabled: boolean;
  mode: SpatialAudioMode;
  reducedMotion?: boolean;
  onToggleEnabled: (next: boolean) => void;
  onSelectMode: (mode: SpatialAudioMode) => void;
}

/**
 * Live 8D Listener Radar:
 * Renders the listener at center surrounded by active animated stems moving in sync
 * with the HRTF PannerNode orbital geometry (zero 60Hz React re-renders).
 */
export const SpatialRadar: React.FC<SpatialRadarProps> = ({
  layers,
  hasPureTone = false,
  isPlaying,
  enabled,
  mode,
  reducedMotion = false,
  onToggleEnabled,
  onSelectMode,
}) => {
  const nodeRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const azReadoutRefs = useRef<Map<string, HTMLSpanElement>>(new Map());
  const [pulseEnabled, setPulseEnabled] = React.useState(() =>
    audioEngine.getAwarenessPulseEnabled()
  );

  const activeItems = React.useMemo(() => {
    const base = layers.map((l) => ({
      id: l.id as string,
      label: SOUND_TRACKS.find((s) => s.id === l.id)?.title || l.id,
      iconKey: l.id,
    }));
    if (hasPureTone) {
      base.push({
        id: '__pureTone__',
        label: 'Harmonic Tone',
        iconKey: 'bowls',
      });
    }
    return base;
  }, [layers, hasPureTone]);

  useEffect(() => {
    const updateDom = () => {
      const elapsedSec =
        isPlaying && enabled && !reducedMotion ? audioEngine.getSpatialElapsedSeconds() : 0;
      const total = Math.max(1, activeItems.length);

      activeItems.forEach((item, idx) => {
        const pos = computeSpatialPosition(item.id, idx, total, elapsedSec, mode, enabled);
        const el = nodeRefs.current.get(item.id);
        if (el) {
          // Radar half-radius ~ 86px inside 212px stage + real 3D proximity & front/back depth cue
          const pxX = pos.radarX * 86;
          const pxY = pos.radarY * 86;
          const closeFactor = Math.max(0, Math.min(1, (2.25 - pos.distance) / 1.55));
          const frontFactor = Math.max(0, Math.min(1, (-pos.z + 1.5) / 3.0));
          const scale = !enabled
            ? 1
            : 0.78 + closeFactor * 0.34 + frontFactor * 0.12;
          const opacity = !enabled ? 0.92 : 0.56 + closeFactor * 0.34 + frontFactor * 0.1;
          el.style.transform = `translate3d(${pxX.toFixed(1)}px, ${pxY.toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
          el.style.opacity = opacity.toFixed(3);
          el.style.boxShadow =
            enabled && closeFactor > 0.55
              ? `0 0 ${Math.round(10 + closeFactor * 14)}px rgba(255,255,255,${(0.28 + closeFactor * 0.32).toFixed(2)})`
              : '0 2px 6px rgba(0,0,0,0.22)';
        }
        const azEl = azReadoutRefs.current.get(item.id);
        if (azEl) {
          const depthTag =
            !enabled
              ? ''
              : pos.distance < 1.05
              ? ' · Near'
              : pos.distance > 1.9
              ? ' · Far'
              : '';
          const degText = !enabled
            ? 'Center'
            : pos.azimuthDeg === 0
            ? `Front${depthTag}`
            : pos.azimuthDeg > 0
            ? `+${pos.azimuthDeg}° R${depthTag}`
            : `${pos.azimuthDeg}° L${depthTag}`;
          if (azEl.textContent !== degText) {
            azEl.textContent = degText;
          }
        }
      });
    };

    updateDom();

    if (!isPlaying || !enabled || reducedMotion) {
      return;
    }

    let rafId = 0;
    const tick = () => {
      if (document.visibilityState === 'hidden') {
        rafId = 0;
        return;
      }
      updateDom();
      rafId = window.requestAnimationFrame(tick);
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else if (!rafId) {
        rafId = window.requestAnimationFrame(tick);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    if (document.visibilityState !== 'hidden') {
      rafId = window.requestAnimationFrame(tick);
    }
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [activeItems, isPlaying, enabled, mode, reducedMotion]);

  const activeMeta = SPATIAL_AUDIO_MODES.find((m) => m.id === mode) || SPATIAL_AUDIO_MODES[0];

  return (
    <div
      data-testid="spatial-8d-radar"
      data-spatial-enabled={String(enabled)}
      data-spatial-mode={mode}
      className="rounded-2xl bg-black/22 backdrop-blur-md border border-white/18 p-4 sm:p-5 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-white/80">
            8D Spatial Soundstage
          </div>
          <p className="text-xs text-white/85 mt-0.5 max-w-md">
            {enabled
              ? activeMeta.description
              : 'Classic centered stereo mode active—ideal for device speakers.'}
          </p>
        </div>

        <button
          type="button"
          aria-pressed={enabled}
          data-testid="spatial-8d-toggle"
          onClick={() => {
            audioEngine.unlockAudio();
            onToggleEnabled(!enabled);
          }}
          className={`inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer shrink-0 ${
            enabled
              ? 'bg-white text-[#14261D] shadow-sm'
              : 'bg-white/15 text-white border border-white/25 hover:bg-white/25'
          }`}
        >
          <ZenHeadphonesIcon className="w-4 h-4" animated={enabled && isPlaying} />
          <span>{enabled ? '8D Audio: On' : '8D Audio: Off'}</span>
        </button>
      </div>

      {/* Mode Selector */}
      <div
        role="group"
        aria-label="8D spatial audio mode"
        className="grid grid-cols-2 sm:grid-cols-4 gap-2"
      >
        {SPATIAL_AUDIO_MODES.map((m) => {
          const selected = enabled && mode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              aria-pressed={selected}
              data-testid={`spatial-mode-${m.id}`}
              onClick={() => {
                audioEngine.unlockAudio();
                onSelectMode(m.id);
              }}
              className={`min-h-[44px] px-2.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer text-center ${
                selected
                  ? 'bg-white text-[#14261D] shadow-sm'
                  : 'bg-white/12 text-white/90 hover:bg-white/22 border border-white/15'
              }`}
            >
              {m.shortLabel}
            </button>
          );
        })}
      </div>

      {/* Live Awareness Bubble Controls */}
      {enabled && (
        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
          <button
            type="button"
            data-testid="spatial-awareness-orb-trigger"
            onClick={() => {
              audioEngine.unlockAudio();
              audioEngine.triggerAwarenessOrbPulse(true);
            }}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white/18 hover:bg-white/28 border border-white/30 text-xs font-semibold text-white transition-colors cursor-pointer"
          >
            Feel Awareness Orb Sweep
          </button>

          <button
            type="button"
            aria-pressed={pulseEnabled}
            data-testid="spatial-awareness-pulse-toggle"
            onClick={() => {
              const next = !pulseEnabled;
              setPulseEnabled(next);
              audioEngine.setAwarenessPulseEnabled(next);
            }}
            className={`min-h-[40px] px-3 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer border ${
              pulseEnabled
                ? 'bg-white/20 text-white border-white/35'
                : 'bg-black/20 text-white/75 border-white/15 hover:bg-white/10'
            }`}
          >
            {pulseEnabled ? 'Auto Orb Pulse: On' : 'Auto Orb Pulse: Off'}
          </button>
        </div>
      )}

      {/* Circular Top-Down Listener Radar */}
      <div className="flex flex-col sm:flex-row items-center gap-5 pt-1">
        <div
          className="relative w-[212px] h-[212px] shrink-0 rounded-full border border-white/25 bg-black/20 flex items-center justify-center overflow-hidden"
          aria-label="Live 8D acoustic radar map around listener"
        >
          {/* Concentric Distance Rings */}
          <div
            aria-hidden="true"
            className="absolute inset-4 rounded-full border border-white/15 pointer-events-none"
          />
          <div
            aria-hidden="true"
            className="absolute inset-11 rounded-full border border-dashed border-white/15 pointer-events-none"
          />
          {/* Crosshairs */}
          <div
            aria-hidden="true"
            className="absolute inset-x-3 top-1/2 h-px bg-white/12 pointer-events-none"
          />
          <div
            aria-hidden="true"
            className="absolute inset-y-3 left-1/2 w-px bg-white/12 pointer-events-none"
          />

          {/* Cardinal Orientation Hints */}
          <span className="absolute top-1.5 text-[10px] font-semibold uppercase tracking-wider text-white/65">
            Front
          </span>
          <span className="absolute bottom-1.5 text-[10px] font-semibold uppercase tracking-wider text-white/65">
            Back
          </span>
          <span className="absolute left-2 text-[10px] font-semibold text-white/65">L</span>
          <span className="absolute right-2 text-[10px] font-semibold text-white/65">R</span>

          {/* Central Listener Emblem */}
          <div className="relative z-10 w-11 h-11 rounded-full bg-white text-[#14261D] shadow-md flex items-center justify-center">
            <ZenHeadphonesIcon className="w-5 h-5" animated={enabled && isPlaying} />
          </div>

          {/* Orbiting Active Sound Stem Nodes */}
          {activeItems.map((item) => {
            const Icon = getSoundStemIcon(item.iconKey);
            return (
              <div
                key={item.id}
                ref={(el) => {
                  if (el) nodeRefs.current.set(item.id, el);
                  else nodeRefs.current.delete(item.id);
                }}
                title={item.label}
                className="absolute z-20 w-9 h-9 rounded-full bg-white/22 backdrop-blur-md border border-white/45 text-white flex items-center justify-center shadow-sm transition-opacity"
                style={{ willChange: 'transform' }}
              >
                <Icon className="w-4 h-4" animated={isPlaying} />
              </div>
            );
          })}
        </div>

        {/* Clean Live Azimuth Coordinates Readout */}
        <div className="w-full flex-1 space-y-2">
          <div className="text-xs font-semibold text-white/80">
            Active Spatial Positions ({activeItems.length})
          </div>
          <div className="grid grid-cols-1 gap-1.5 max-h-[168px] overflow-y-auto pr-1">
            {activeItems.map((item) => {
              const Icon = getSoundStemIcon(item.iconKey);
              return (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-black/20 border border-white/10 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Icon className="w-4 h-4 text-white shrink-0" animated={isPlaying} />
                    <span className="truncate font-medium text-white">{item.label}</span>
                  </div>
                  <span
                    ref={(el) => {
                      if (el) azReadoutRefs.current.set(item.id, el);
                      else azReadoutRefs.current.delete(item.id);
                    }}
                    className="font-mono-tabular text-[11px] text-white/85 shrink-0"
                  >
                    {enabled ? '0°' : 'Center'}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
