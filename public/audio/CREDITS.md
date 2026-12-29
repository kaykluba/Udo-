# Real Audio Library Credits & License Verification

All bundled field recordings and acoustic instrument samples in `public/audio/` are verified **CC0 1.0 Universal (Public Domain Dedication)** assets, permitting personal and commercial use, modification, and redistribution without restriction or mandatory attribution.

- **BigSoundBank** (field recordings & Tibetan singing bowl): https://bigsoundbank.com/en/license.html
- **Versilian Community Sample Library (`sgossner/VCSL`)** (acoustic instruments): https://github.com/sgossner/VCSL (`CC0-1.0`)

## Phase 1 & 2 — Verified CC0 Field-Recording Loops (`manifest.json` -> `loops`)

| Stem ID | File | Original Recording | Source Page | Format | Length | Size |
| :--- | :--- | :--- | :--- | :--- | :---: | :---: |
| `frogs` | `frogs.mp3` | Frogs #1 (`s0997`) | https://bigsoundbank.com/frogs-1-s0997.html | 44.1 kHz mono MP3 | 27 s | 264 KB |
| `owls` | `owls.mp3` | Tawny Owls (`s0429`) | https://bigsoundbank.com/owls-s0429.html | 44.1 kHz mono MP3 | 24 s | 235 KB |
| `crickets` | `crickets.mp3` | Field Cricket (`s1020`) | https://bigsoundbank.com/field-cricket-s1020.html | 44.1 kHz mono MP3 | 27 s | 264 KB |
| `rain` | `rain.mp3` | Summer Rain on Terrace (`s1019`) | https://bigsoundbank.com/summer-rain-on-terrace-s1019.html | 44.1 kHz stereo MP3 | 29 s | 398 KB |
| `fireplace` | `fireplace.mp3` | Fireplace #4 (`s2856`) | https://bigsoundbank.com/fireplace-4-s2856.html | 44.1 kHz stereo MP3 | 29 s | 398 KB |
| `ocean` | `ocean.mp3` | Sea Waves (`s0698`) | https://bigsoundbank.com/sea-waves-s0698.html | 44.1 kHz stereo MP3 | 29 s | 398 KB |
| `water` | `water.mp3` | Small Stream #4 (`s1354`) | https://bigsoundbank.com/small-stream-4-s1354.html | 44.1 kHz stereo MP3 | 29 s | 398 KB |
| `wind` | `wind.mp3` | Wind (`s0595`) | https://bigsoundbank.com/wind-s0595.html | 44.1 kHz mono MP3 | 27 s | 264 KB |
| `thunder` | `thunder.mp3` | Thunder (`s2718`) + Thunder #3 (`s3114`) | https://bigsoundbank.com/thunder-s2718.html | 44.1 kHz mono MP3 | 32 s | 313 KB |
| `forest` | `forest.mp3` | Forest (`s0100`) | https://bigsoundbank.com/forest-s0100.html | 44.1 kHz stereo MP3 | 29 s | 398 KB |

## Phase 3 — Verified CC0 Acoustic Instrument One-Shots (`manifest.json` -> `instruments`)

| Stem ID | File | Original Sample | Source Library | Measured `rootHz` | Length | Size |
| :--- | :--- | :--- | :--- | :---: | :---: | :---: |
| `kalimba` | `instruments/kalimba.mp3` | Kalimba, Kenya (`Mbira6_Normal_MainSpirit_C#4`) | VCSL (`CC0-1.0`) | `560.8 Hz` | 2.00 s | 24 KB |
| `balafon` | `instruments/balafon.mp3` | Balafon Soft Mallet (`EthnicXylo_softM_C4`) | VCSL (`CC0-1.0`) | `522.2 Hz` | 0.72 s | 9 KB |
| `kora` | `instruments/kora.mp3` | Folk Harp (`EWHarp_Normal_C4_v2_RR1`) | VCSL (`CC0-1.0`) | `522.7 Hz` | 2.20 s | 26 KB |
| `flute` | `instruments/flute.mp3` | Ocarina Sustain (`StdOcarina_Sus_D4`) | VCSL (`CC0-1.0`) | `587.0 Hz` | 3.60 s | 42 KB |
| `oud` | `instruments/oud.mp3` | Dan Tranh Plucked (`D#3_mf_1`) | VCSL (`CC0-1.0`) | `311.9 Hz` | 3.40 s | 40 KB |
| `instrumental` | `instruments/piano.mp3` | Upright Piano, Knight (`Player_vl1_rr1_G3`) | VCSL (`CC0-1.0`) | `392.4 Hz` | 4.00 s | 47 KB |
| `bowls` | `instruments/bowl.mp3` | Tibetan Bowl Struck #2 (`s2553`) | BigSoundBank (`CC0-1.0`) | `474.4 Hz` | 7.50 s | 88 KB |
| `udu` | `instruments/udu.mp3` | Darbuka Bass Hit (`Darbuka_1_hit_vl1_rr1`) | VCSL (`CC0-1.0`) | `143.8 Hz` | 0.95 s | 11 KB |

### Mastering Notes
- Onset-trimmed (`4 ms` lead-in, `3 ms` cosine fade-in) for tight rhythmic timing and zero start clicks.
- Smooth cosine tail fade-out, DC removal, gentle high/low-pass warmth shaping, and `-3.0 dBFS` peak normalization (`0` clips).
- Pitches verified via DFT/autocorrelation so transposed notes stay locked in tune across every chord and scale.

## Verification
```bash
node scripts/verify-audio-assets.mjs
```
