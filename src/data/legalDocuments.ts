export type LegalSectionId = 'wellness' | 'terms' | 'privacy' | 'copyright';

export interface LegalArticleSection {
  heading: string;
  body: string[];
  bullets?: string[];
}

export interface LegalTabMeta {
  id: LegalSectionId;
  label: string;
  shortLabel: string;
  title: string;
  subtitle: string;
}

export const UDO_LEGAL_META = {
  brandName: 'Udo',
  copyrightHolder: 'Udo Sanctuary',
  effectiveYear: 2026,
  lastUpdated: 'December 24, 2026',
  version: '1.0',
  get copyrightLine() {
    return `© ${this.effectiveYear} ${this.copyrightHolder}. All rights reserved.`;
  },
};

export const LEGAL_TABS: LegalTabMeta[] = [
  {
    id: 'wellness',
    label: 'Wellness Notice',
    shortLabel: 'Wellness',
    title: 'Wellness Notice & Non-Medical Disclaimer',
    subtitle:
      'What Udo is designed to support — and why it never promises or replaces professional care.',
  },
  {
    id: 'terms',
    label: 'Terms & Conditions',
    shortLabel: 'Terms',
    title: 'Terms & Conditions',
    subtitle:
      'Clear, plain-language expectations for using Udo as a personal self-guided wellness space.',
  },
  {
    id: 'privacy',
    label: 'Privacy Policy',
    shortLabel: 'Privacy',
    title: 'Privacy Policy',
    subtitle:
      'How Udo keeps your personal reflections, moods, and preferences strictly on your device.',
  },
  {
    id: 'copyright',
    label: 'Copyright',
    shortLabel: 'Copyright',
    title: 'Copyright & Attribution',
    subtitle:
      'Ownership, original artwork, soundscapes, and respect for intellectual property.',
  },
];

export const WELLNESS_SCOPE_COMPARISON = {
  supports: [
    'Gentle breathing rhythms, calm pacing, and quiet stillness rituals.',
    'Ambient soundscapes, sleep wind-down audio, and personal journaling prompts.',
    'Everyday habit tracking, intention setting, and gentle self-reflection.',
    'Optional routines designed to help you pause, unwind, and stay mindful.',
  ],
  doesNotDo: [
    'Does not provide medical, clinical, psychological, or psychiatric advice.',
    'Does not diagnose, treat, cure, prevent, or monitor any illness or condition.',
    'Does not guarantee specific health, sleep, emotional, or habit outcomes.',
    'Does not replace a licensed doctor, therapist, counselor, or emergency service.',
  ],
};

export const WELLNESS_ARTICLES: LegalArticleSection[] = [
  {
    heading: 'We Are Not a Medical Company',
    body: [
      'Udo is a self-guided wellness and mindfulness companion built strictly for general relaxation, personal reflection, and lifestyle support. We are not a healthcare provider, clinic, therapy practice, or medical device maker.',
      'All content inside Udo — including breathwork timers, meditations, sleep audio, gentle movement guides, affirmations, mood check-ins, and habit reflections — is informational and experiential only. Individual experiences vary, and we make no medical claims or guaranteed results.',
    ],
  },
  {
    heading: 'Listening to Your Body & Safe Practice',
    body: [
      'You know your body best. Always move and breathe at a comfortable, unforced pace.',
    ],
    bullets: [
      'Stop any breathing or movement practice right away if you feel dizzy, faint, breathless, numb, or uncomfortable.',
      'Never use relaxation, breathing, or sleep sessions while driving, cycling, swimming, or operating machinery.',
      'Keep headphones and audio playback at a safe, comfortable listening level.',
      'If you are pregnant or have a heart, respiratory, seizure, sleep, or mental health condition, speak with a qualified healthcare professional before trying new breathing or movement exercises.',
    ],
  },
  {
    heading: 'Emergency & Crisis Support',
    body: [
      'Udo is not monitored by clinicians and cannot respond to emergencies or crises. If you are experiencing a medical emergency, severe distress, or thoughts of self-harm, please reach out immediately to local emergency services or a free, confidential support line:',
    ],
    bullets: [
      'United States & Canada: Call or text 988 (Suicide & Crisis Lifeline) or 911 for emergencies.',
      'United Kingdom: Call 111 for urgent support or 999 for emergencies; Samaritans: 116 123.',
      'European Union: Call 112 for emergency services.',
      'Worldwide: Visit findahelpline.com for free, confidential lines in your country.',
    ],
  },
];

export const TERMS_ARTICLES: LegalArticleSection[] = [
  {
    heading: '1. Acceptance of These Terms',
    body: [
      'By opening or using Udo, you agree to these Terms & Conditions and acknowledge our Wellness Notice & Non-Medical Disclaimer. If you do not agree, please stop using the app at any time.',
    ],
  },
  {
    heading: '2. Purpose & No Guaranteed Outcomes',
    body: [
      'Udo provides calm digital tools for everyday mindfulness, journaling, relaxation audio, and personal habit reflection. Every user is unique; Udo makes no warranties or promises that using the app will achieve a particular physical, mental, emotional, or behavioral result.',
    ],
  },
  {
    heading: '3. Personal Use & Responsible Conduct',
    body: [
      'You may use Udo for personal, non-commercial wellness purposes. You agree not to copy, redistribute, resell, reverse-engineer, or misuse the app, its artwork, scripts, or audio for unlawful, harmful, or deceptive purposes.',
    ],
  },
  {
    heading: '4. Local Data & Backups',
    body: [
      'Your entries, goals, moods, and preferences are stored locally on your device. Because there is no central cloud account storing your diary, clearing browser data, uninstalling, or losing your device can erase local records. You are encouraged to use the Export Backup tool inside Profile whenever you want a copy.',
    ],
  },
  {
    heading: '5. Disclaimer of Warranties & Limitation of Liability',
    body: [
      'Udo is provided on an "as is" and "as available" basis without warranties of any kind, whether express or implied, including merchantability, fitness for a particular purpose, or uninterrupted availability.',
      'To the fullest extent permitted by law, Udo Sanctuary and its contributors shall not be liable for any indirect, incidental, special, consequential, or medical damages arising out of your use of, or inability to use, the app or reliance on its content.',
    ],
  },
  {
    heading: '6. Updates to These Terms',
    body: [
      'We may refine these terms and notices as Udo evolves. Updated versions will show a revised effective date right inside this Wellness & Legal hub. Continued use of Udo after updates means you accept the revised terms.',
    ],
  },
];

export const PRIVACY_ARTICLES: LegalArticleSection[] = [
  {
    heading: '1. Local-First by Design',
    body: [
      'Udo is designed so your quiet reflections stay yours. Mood check-ins, journal entries, personal goals, habit logs, audio mixes, and preferences are stored directly on your device — not uploaded to a remote advertising database.',
    ],
  },
  {
    heading: '2. No Hidden Tracking or Data Selling',
    body: [
      'We do not sell, rent, or trade your personal wellness reflections to advertisers or data brokers. You do not need to submit sensitive medical records or government IDs to use the sanctuary.',
    ],
  },
  {
    heading: '3. Your Control Over Your Data',
    body: ['You remain in full control of everything stored inside Udo on this device:'],
    bullets: [
      'Export a complete portable backup (.json) at any time.',
      'Export your written reflections as a readable Markdown Life Chronicle (.md).',
      'Restore a previous backup file whenever you switch devices.',
      'Reset all local data instantly from Profile → Privacy & Vault Backup.',
    ],
  },
  {
    heading: '4. External Links & Third-Party Services',
    body: [
      'If you choose to open an external link — such as a crisis support directory or community support page — that destination operates under its own privacy practices. We recommend reviewing third-party policies before sharing personal information.',
    ],
  },
  {
    heading: '5. Age & Guardian Guidance',
    body: [
      'Udo is intended for general self-guided wellness. Parents and legal guardians are encouraged to guide younger users when practicing breathwork, movement, or online safety.',
    ],
  },
];

export const COPYRIGHT_ARTICLES: LegalArticleSection[] = [
  {
    heading: 'Copyright Notice',
    body: [
      `${UDO_LEGAL_META.copyrightLine} All original brand assets, interface designs, written wellness guides, affirmation sets, interactive visualizers, and source code comprising the Udo Sanctuary application are protected by copyright and applicable intellectual property laws.`,
    ],
  },
  {
    heading: 'Brand Identity & Circular Emblem',
    body: [
      'The "Udo" name, circular sanctuary emblem, custom visual identity, typography pairings, and sanctuary layout are proprietary to Udo Sanctuary. They may not be used to endorse medical treatments, products, or third-party services without prior written permission.',
    ],
  },
  {
    heading: 'Audio, Visuals & Curated Content',
    body: [
      'Procedural soundscapes generated on your device, guided breathing rhythms, closing encouragement flows, and editorial copy are created for your personal enjoyment within Udo. Copying, recording for resale, or republishing Udo content as a competing commercial product is not permitted.',
    ],
  },
  {
    heading: 'Respect for Third-Party Rights',
    body: [
      'Open-source libraries, system fonts, and external references remain the property of their respective creators and are used in accordance with their licenses. Any third-party names mentioned in crisis resources are for informational convenience only.',
    ],
  },
];

export const LEGAL_DOCUMENTS_MAP: Record<LegalSectionId, LegalArticleSection[]> = {
  wellness: WELLNESS_ARTICLES,
  terms: TERMS_ARTICLES,
  privacy: PRIVACY_ARTICLES,
  copyright: COPYRIGHT_ARTICLES,
};
