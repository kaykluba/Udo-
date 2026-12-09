import React from 'react';
import { YogaPose } from '../../types/wellness';

interface YogaPostureArtProps {
  type: YogaPose['diagramType'];
  showModification?: boolean;
  animated?: boolean;
}

/**
 * Illustrated Yoga Studio Guide Figure
 * Theme-adaptive botanical sanctuary palette: Deep Pine & Champagne Gold in dark mode,
 * Warm Linen & Moss Pine in light mode, with subtle breathing ribcage motion and gold alignment cues.
 */
export const YogaPostureArt: React.FC<YogaPostureArtProps> = ({
  type,
  showModification = false,
  animated = true,
}) => {
  const breatheClass = animated ? 'animate-[zenBreathFloat_5.5s_ease-in-out_infinite]' : '';

  return (
    <div className="relative w-full max-w-[420px] mx-auto select-none">
      <style>{`
        @keyframes zenBreathFloat {
          0%, 100% { transform: translateY(0px) scaleY(1); }
          50% { transform: translateY(-2.5px) scaleY(1.018); }
        }
      `}</style>
      <svg
        viewBox="0 0 360 220"
        className="w-full h-52 sm:h-60"
        role="img"
        aria-label={`Illustrated yoga posture demonstration${showModification ? ' with gentle modification' : ''}`}
      >
        <defs>
          <linearGradient id="studioWarmBg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" style={{ stopColor: 'var(--pc-yoga-bg-1)' }} />
            <stop offset="55%" style={{ stopColor: 'var(--pc-yoga-bg-2)' }} />
            <stop offset="100%" style={{ stopColor: 'var(--pc-yoga-bg-3)' }} />
          </linearGradient>
          <radialGradient id="sunHalo" cx="50%" cy="35%" r="52%">
            <stop offset="0%" style={{ stopColor: 'var(--pc-yoga-halo)' }} />
            <stop offset="100%" stopColor="transparent" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Ambient Studio Backdrop */}
        <rect x="0" y="0" width="360" height="220" rx="20" fill="url(#studioWarmBg)" />
        <circle cx="180" cy="88" r="80" fill="url(#sunHalo)" />

        {/* Subtle botanical silhouette on left */}
        <path
          d="M36 184C36 154 44 134 52 122M44 156C30 152 24 140 26 130C36 132 42 142 44 156ZM48 140C60 135 66 124 64 114C54 116 49 126 48 140Z"
          fill="#6FA88A"
          fillOpacity="0.45"
        />

        {/* Woven Botanical Yoga Mat with Gold Trim */}
        <path
          d="M52 184L308 184L322 196L38 196Z"
          style={{ fill: 'var(--pc-yoga-mat)', stroke: 'var(--pc-yoga-mat-stroke)' }}
          strokeWidth="1.2"
        />

        {/* Posture Illustration Layer */}
        <g className={breatheClass} style={{ transformOrigin: '180px 160px' }}>
          {type === 'mountain' && !showModification && (
            <g>
              {/* Gold Alignment Spine Guide */}
              <line x1="180" y1="36" x2="180" y2="182" style={{ stroke: 'var(--pc-yoga-guide)' }} strokeWidth="1.5" strokeDasharray="3 4" />
              {/* Legs */}
              <path d="M171 124L169 184M189 124L191 184" style={{ stroke: 'var(--pc-yoga-leggings)' }} strokeWidth="10" strokeLinecap="round" />
              {/* Torso */}
              <path d="M167 74C167 66 193 66 193 74L190 126H170Z" style={{ fill: 'var(--pc-yoga-top)' }} />
              {/* Soft flowing arms */}
              <path d="M167 76C158 96 156 116 159 130M193 76C202 96 204 116 201 130" stroke="#D1A68A" strokeWidth="6.5" strokeLinecap="round" fill="none" />
              {/* Head & hair bun */}
              <circle cx="180" cy="48" r="12.5" fill="#D1A68A" />
              <circle cx="180" cy="36" r="5.5" fill="#172A20" />
            </g>
          )}

          {((type === 'mountain' && showModification) || type === 'chair-stretch') && (
            <g>
              {/* Sturdy Studio Chair */}
              <path d="M142 96V184M142 138H206V184" style={{ stroke: 'var(--pc-yoga-chair)' }} strokeWidth="4" strokeLinecap="round" fill="none" />
              {/* Legs planted */}
              <path d="M196 138L202 184M184 138L190 184" style={{ stroke: 'var(--pc-yoga-leggings)' }} strokeWidth="9" strokeLinecap="round" />
              {/* Seated hips & torso */}
              <path d="M162 136H198" style={{ stroke: 'var(--pc-yoga-leggings)' }} strokeWidth="10" strokeLinecap="round" />
              <path d="M160 88C160 80 184 80 184 88L180 136H162Z" style={{ fill: 'var(--pc-yoga-top)' }} />
              {/* Arms reaching gently */}
              <path
                d={showModification ? 'M165 92L152 108M180 92L194 108' : 'M163 88C156 68 156 54 162 42M181 88C188 68 188 54 182 42'}
                stroke="#D1A68A"
                strokeWidth="6.5"
                strokeLinecap="round"
                fill="none"
              />
              <circle cx="172" cy="66" r="11.5" fill="#D1A68A" />
              <circle cx="166" cy="57" r="5" fill="#172A20" />
            </g>
          )}

          {type === 'cat-cow' && (
            <g>
              {/* Optional folded blanket under knees */}
              {showModification && (
                <rect x="112" y="172" width="44" height="12" rx="4" fill="#6FA88A" stroke="#D4AF37" strokeWidth="1" />
              )}
              {/* Knees & Shins */}
              <path d="M132 130L134 176L106 182" style={{ stroke: 'var(--pc-yoga-leggings)' }} strokeWidth="9.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
              {/* Curved / Arched Spine Torso */}
              <path
                d={showModification ? 'M134 126Q176 116 218 124' : 'M134 128Q176 104 218 122'}
                style={{ stroke: 'var(--pc-yoga-top)' }}
                strokeWidth="22"
                strokeLinecap="round"
                fill="none"
              />
              {/* Gold Alignment Arc */}
              <path d="M138 106Q176 90 214 106" style={{ stroke: 'var(--pc-yoga-guide)' }} strokeWidth="1.6" strokeDasharray="3 4" fill="none" />
              {/* Arms supporting under shoulders */}
              <path d="M216 126L218 184" stroke="#D1A68A" strokeWidth="7" strokeLinecap="round" />
              {/* Head */}
              <circle cx="234" cy="116" r="11.5" fill="#D1A68A" />
              <circle cx="229" cy="107" r="4.5" fill="#172A20" />
            </g>
          )}

          {type === 'forward-fold' && (
            <g>
              {showModification && (
                <path d="M226 124H264V184M226 124V184" style={{ stroke: 'var(--pc-yoga-chair)' }} strokeWidth="3.5" strokeLinecap="round" fill="none" />
              )}
              {/* Soft bent knees */}
              <path
                d={showModification ? 'M152 118L162 150L154 184' : 'M158 118L170 150L162 184'}
                style={{ stroke: 'var(--pc-yoga-leggings)' }}
                strokeWidth="10"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
              {/* Hinged torso */}
              <path
                d={showModification ? 'M154 116Q188 106 212 114' : 'M160 118Q192 106 208 134'}
                style={{ stroke: 'var(--pc-yoga-top)' }}
                strokeWidth="22"
                strokeLinecap="round"
                fill="none"
              />
              {/* Arms resting on chair or shins */}
              <path
                d={showModification ? 'M208 116L234 124' : 'M202 132L180 162'}
                stroke="#D1A68A"
                strokeWidth="6.5"
                strokeLinecap="round"
              />
              <circle cx={showModification ? 222 : 214} cy={showModification ? 104 : 146} r="11.5" fill="#D1A68A" />
            </g>
          )}

          {type === 'childs-pose' && (
            <g>
              {showModification && (
                <ellipse cx="186" cy="156" rx="34" ry="16" fill="#6FA88A" fillOpacity="0.65" />
              )}
              {/* Folded legs */}
              <path d="M110 180H156L134 148" style={{ stroke: 'var(--pc-yoga-leggings)' }} strokeWidth="11" strokeLinecap="round" strokeLinejoin="round" fill="none" />
              {/* Draped torso */}
              <path
                d={showModification ? 'M138 148Q176 124 212 142' : 'M136 150Q176 138 214 162'}
                style={{ stroke: 'var(--pc-yoga-top)' }}
                strokeWidth="22"
                strokeLinecap="round"
                fill="none"
              />
              {/* Extended arms */}
              <path
                d={showModification ? 'M210 144L250 162' : 'M212 162L262 180'}
                stroke="#D1A68A"
                strokeWidth="6.5"
                strokeLinecap="round"
              />
              {/* Rested head */}
              <circle cx={showModification ? 226 : 228} cy={showModification ? 140 : 168} r="11" fill="#D1A68A" />
            </g>
          )}

          {type === 'seated-twist' && (
            <g>
              {showModification && (
                <rect x="148" y="168" width="64" height="14" rx="5" fill="#6FA88A" fillOpacity="0.7" />
              )}
              {/* Crossed legs */}
              <path
                d={showModification ? 'M144 168H216' : 'M138 178H222'}
                style={{ stroke: 'var(--pc-yoga-leggings)' }}
                strokeWidth="11"
                strokeLinecap="round"
              />
              {/* Upright twisted spine */}
              <path
                d={showModification ? 'M168 112C168 104 192 104 192 112L190 166H170Z' : 'M168 122C168 114 192 114 192 122L190 174H170Z'}
                style={{ fill: 'var(--pc-yoga-top)' }}
              />
              <line x1="180" y1="86" x2="180" y2="174" style={{ stroke: 'var(--pc-yoga-guide)' }} strokeWidth="1.5" strokeDasharray="3 4" />
              {/* Gentle hand to knee */}
              <path
                d={showModification ? 'M168 118L152 152M192 118L206 168' : 'M168 128L152 162M192 128L208 176'}
                stroke="#D1A68A"
                strokeWidth="6"
                strokeLinecap="round"
              />
              <circle cx="180" cy={showModification ? 90 : 100} r="11.5" fill="#D1A68A" />
              <circle cx="174" cy={showModification ? 81 : 91} r="4.5" fill="#172A20" />
            </g>
          )}

          {type === 'legs-up' && (
            <g>
              {/* Wall or Chair Support */}
              {showModification ? (
                <path d="M210 132H272V184M210 132V184" style={{ stroke: 'var(--pc-yoga-chair)' }} strokeWidth="4" strokeLinecap="round" fill="none" />
              ) : (
                <line x1="258" y1="36" x2="258" y2="184" style={{ stroke: 'var(--pc-yoga-guide)' }} strokeWidth="4" strokeLinecap="round" />
              )}
              {/* Back resting flat */}
              <path d="M126 176H204" style={{ stroke: 'var(--pc-yoga-top)' }} strokeWidth="18" strokeLinecap="round" />
              {/* Legs */}
              <path
                d={showModification ? 'M202 174L214 130L264 128' : 'M202 174L246 174L248 64'}
                style={{ stroke: 'var(--pc-yoga-leggings)' }}
                strokeWidth="10.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
              {/* Soft arms by sides */}
              <path d="M150 178L178 182" stroke="#D1A68A" strokeWidth="5.5" strokeLinecap="round" />
              {/* Head on mat */}
              <circle cx="108" cy="172" r="11" fill="#D1A68A" />
            </g>
          )}

          {type === 'warrior' && (
            <g>
              {/* Gold Alignment Vertical Cue */}
              <line x1="226" y1="126" x2="226" y2="184" style={{ stroke: 'var(--pc-yoga-guide)' }} strokeWidth="1.5" strokeDasharray="3 4" />
              {/* Wide Warrior stance */}
              <path
                d={showModification ? 'M178 126L146 184M186 126L218 146L218 184' : 'M174 126L122 184M186 126L226 146L226 184'}
                style={{ stroke: 'var(--pc-yoga-leggings)' }}
                strokeWidth="10"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
              {/* Upright torso */}
              <path d="M168 78C168 70 192 70 192 78L190 128H170Z" style={{ fill: 'var(--pc-yoga-top)' }} />
              {/* Arms extended or resting on hips */}
              <path
                d={showModification ? 'M168 84L160 112L170 122M192 84L200 112L190 122' : 'M168 84H118M192 84H242'}
                stroke="#D1A68A"
                strokeWidth="6.5"
                strokeLinecap="round"
                fill="none"
              />
              <circle cx="180" cy="54" r="12" fill="#D1A68A" />
              <circle cx="174" cy="44" r="4.8" fill="#172A20" />
            </g>
          )}
        </g>

        {/* Subtle label chip */}
        <text
          x="180"
          y="212"
          textAnchor="middle"
          style={{ fill: 'var(--pc-yoga-label)' }}
          fontSize="10"
          fontFamily="Plus Jakarta Sans, sans-serif"
        >
          {showModification ? 'Gentle Modified Alignment' : 'Standard Posture Alignment'}
        </text>
      </svg>
    </div>
  );
};
