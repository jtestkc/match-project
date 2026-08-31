# Mobile vs Web Parity Gap

## Routes — Mobile (4 tabs) vs Web (full app shell)

| Web Route | Mobile Equivalent | Status | Notes |
|---|---|---|---|
| `/` (landing) | — | ❌ Not in app | Marketing/landing — web only |
| `/feed` | `Spaces` tab | ✅ Partial | Mobile has session list; no feed of public sessions |
| `/download` | — | ❌ Not planned | Landing-only |
| `/(app)/host` | — | ❌ Missing | Host studio (YT search, queue, playback controls) |
| `/(app)/player` | — | ❌ Missing | Sync player (host play/pause/skip/seek, YT iframe) |
| `/(app)/join` | — | ❌ Missing | Token-invite join flow (PIN, invite codes) |
| `/(app)/sparks` | `Sparks` tab | ⚠️ Stub | Web: match discovery, `/matches` API |
| `/(app)/sparks/quiz` | — | ❌ Missing | Music taste quiz (onboarding spark engine) |
| `/(app)/sparks/detail` | — | ❌ Missing | Spark detail view (like/match/report/block) |
| `/(app)/leaderboard` | `Leaderboard` tab | ⚠️ Stub | Web: Tracks / Golden Hour / Matches tabs |
| `/(app)/settings` | — | ❌ Missing | Theme toggle, reduced motion, notifications |
| `/(app)/admin` | — | ❌ Not planned | Admin dashboard (stats, activity feed) |
| `/(app)/help` | — | ❌ Missing | Help/docs page |
| `/(app)/verify-email` | — | ✅ Covered | Same `/api/auth` endpoints |

## Feature Matrix

### Authentication
| Feature | Web | Mobile |
|---|---|---|
| Register | ✅ | ✅ |
| Login | ✅ | ✅ |
| JWT persist | ✅ (`document.cookie`) | ⏳ Step 2 (`expo-secure-store`) |
| Session restore | ✅ | ⏳ Step 2 |
| Email verification | ✅ | ✅ (same API) |
| Reset password flow | ✅ | ❌ Missing |
| Onboarding wizard | ✅ (`OnboardingWizard.tsx`) | ❌ Not planned |

### Session / Playback (core)
| Feature | Web | Mobile |
|---|---|---|
| Host a session (YT search) | ✅ (`/api/youtube/search`) | ❌ Missing |
| YT iframe player | ✅ (`YT.Player` SDK) | ⏳ Step 4 (`expo-webview`) |
| Playback sync (play/pause/seek/skip) | ✅ (via WS) | ⏳ Step 4 |
| Host transfer on disconnect | ✅ (`host_transferred` / `promoted_to_host`) | ❌ Missing |
| Skip forward/back 10s | ✅ | ⏳ Step 4 (host controls) |
| Seek bar (scrub) | ✅ | ⏳ Step 4 |
| Volume control | ✅ | ⏳ Step 4 (host) |
| Audio enable hint (muted autoplay) | ✅ (`audioHint`) | ⏳ Step 4 |
| Session code share / invite | ✅ (invite codes, deep link) | ❌ Missing |
| PIN-protected sessions | ✅ | ❌ Missing |
| Track metadata (title, channel, thumbnail) | ✅ | ⚠️ Basic (sessionInfo only) |

### Sparks (match discovery)
| Feature | Web | Mobile |
|---|---|---|
| Match discovery (`/api/sparks/matches`) | ✅ | ❌ Missing |
| Random match picker | ✅ | ❌ Missing |
| Spark detail view | ✅ (`/sparks/detail`) | ❌ Missing |
| Audio preview clip | ✅ | ❌ Missing |
| Like / dislike | ✅ | ❌ Missing |
| Send spark (create match) | ✅ (`POST /api/sparks/create`) | ❌ Missing |
| Report user | ✅ | ❌ Missing |
| Block user | ✅ | ❌ Missing |
| Compatibility score badge | ✅ | ❌ Missing |

### Leaderboard
| Feature | Web | Mobile |
|---|---|---|
| Tabs: Tracks / Golden Hour / Matches | ✅ 3 tabs | ⚠️ Single stub |
| `/api/leaderboard?type=…&period=week` | ✅ | ❌ Missing API |
| Animated entry rows (gsap) | ✅ | ⚠️ Static placeholder |
| Empty state | ✅ | ✅ (stub) |

### Social / Feed
| Feature | Web | Mobile |
|---|---|---|
| Public session feed | ✅ (`/feed`) | ⚠️ Private spaces list only |
| Session host name | ✅ | ⚠️ No host display |
| GSAP scroll animations | ✅ | ❌ Native only |

### Real-time / Sync
| Feature | Web | Mobile |
|---|---|---|
| WebSocket connect | ✅ | ✅ (`src/lib/ws.ts`) |
| Session join/leave | ✅ | ✅ |
| User joined/left toasts | ✅ | ⚠️ Partial (sessionInfo only) |
| Sync command dispatch | ✅ (play, pause, seek, skipforward, skipback) | ❌ Missing |
| Promoted-to-host redirect | ✅ | ❌ Missing |
| Sync tick heartbeat | ✅ | ❌ Missing |

### Settings / Profile
| Feature | Web | Mobile |
|---|---|---|
| Theme toggle (light/dark) | ✅ (`ThemeProvider`) | ❌ Missing |
| Reduced motion | ✅ | ❌ Missing |
| Profile name display | ✅ | ⚠️ Username only (stub) |
| Log out | ✅ | ✅ (ProfileScreen) |
| Admin badge | ✅ | ❌ Missing |

## Summary

- **Implemented in Mobile (Step 1):** Auth flow, token-based design system, 4-tab shell, Spaces WS session list, Sparks stub.
- **Deferred to later steps:** Persistent JWT (Step 2), YT iframe + sync player (Step 4), Sparks quiz/detail, full leaderboard with API, settings, reset-password flow, feed parity.
- **Not planned for mobile:** Admin dashboard, onboarding wizard, landing/download pages.

## Priority for Mobile Gaps
1. **Host studio + player** — core product; YT search, iframe, playback sync (Step 4)
2. **Sparks quiz + detail** — match discovery engine
3. **Full leaderboard API** — engagement
4. **Persistent auth** — required for all of the above (Step 2)
5. **Settings / theme** — polish
