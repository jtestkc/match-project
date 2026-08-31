# Frontend Architecture

**Last Updated:** 2026-08-27

## Overview

The frontend (`packages/frontend/`) is a Next.js 14.2.5 web application built with React 18, TypeScript, and GSAP for animations. It uses the App Router for routing and communicates with the backend via REST API and WebSocket.

## Directory Structure

```
packages/frontend/
├── src/
│   ├── app/
│   │   ├── layout.tsx
│   │   ├── page.tsx
│   │   ├── (app)/
│   │   │   ├── layout.tsx
│   │   │   ├── host/page.tsx
│   │   │   ├── join/page.tsx
│   │   │   ├── player/page.tsx
│   │   │   ├── sparks/
│   │   │   │   ├── page.tsx
│   │   │   │   ├── detail/page.tsx
│   │   │   │   ├── quiz/page.tsx
│   │   │   ├── login/page.tsx
│   │   │   ├── register/page.tsx
│   │   │   ├── settings/page.tsx
│   │   │   ├── verify-email/page.tsx
│   │   │   ├── reset-password/page.tsx
│   │   │   ├── leaderboard/page.tsx
│   │   │   ├── admin/page.tsx
│   │   │   ├── help/page.tsx
│   │   ├── download/page.tsx
│   │   ├── feed/page.tsx
│   │   ├── not-found.tsx
│   ├── components/
│   │   ├── AuthProvider.tsx
│   │   ├── BottomNav.tsx
│   │   ├── CookieConsent.tsx
│   │   ├── OnboardingWizard.tsx
│   │   ├── ParticleCanvas.tsx
│   │   ├── RippleButton.tsx
│   │   ├── ScrollObserver.tsx
│   │   ├── ThemeProvider.tsx
│   │   ├── TopNav.tsx
│   │   ├── landing/
│   │   │   ├── HeroScene.tsx
│   │   │   ├── FeatureStack.tsx
│   │   │   ├── StatsOdometer.tsx
│   │   │   ├── HorizontalGallery.tsx
│   │   │   ├── CurtainModal.tsx
│   │   │   ├── CustomCursor.tsx
│   │   │   ├── GrainOverlay.tsx
│   │   │   ├── TiltCard.tsx
│   │   │   ├── OglDisplacementImage.tsx
│   │   │   ├── ScrollVelocitySkew.tsx
│   │   ├── admin/
│   │   │   ├── ActivityFeed.tsx
│   │   │   ├── GenreBar.tsx
│   │   │   ├── StatsCard.tsx
│   ├── hooks/
│   │   ├── useLandingAnimations.ts
│   ├── lib/
│   │   ├── api.ts
│   │   ├── session.ts
│   │   ├── notifications.ts
│   ├── public/
├── scripts/
├── next.config.mjs
├── tsconfig.json
└── package.json
```

## Routing

| Route | Page | Auth Required | Description |
|-------|------|---------------|-------------|
| / | Home/Landing | No | Marketing landing page with animations |
| /login | Login | No | User login form |
| /register | Register | No | User registration form |
| /host | Host Session | Yes | Create and host a listening session |
| /join | Join Session | No | Join existing session by code or PIN |
| /player | Player | Yes | Synchronized YouTube player with chat |
| /sparks | Sparks Home | Yes | Music dating: list matches and find new ones |
| /sparks/detail | Spark Detail | Yes | View spark state, vibe drops, decisions |
| /sparks/quiz | Quiz | Yes | Music preference quiz (5-axis cognitive profile) |
| /leaderboard | Leaderboard | No | Top tracks, matches, golden hour passes |
| /settings | Settings | Yes | User settings (theme, notifications, profile) |
| /admin | Admin Panel | Yes (admin) | Admin dashboard with stats and activity feed |
| /verify-email | Email Verification | Yes | Verify email address |
| /reset-password | Password Reset | No | Reset password via email token |
| /help | Help | No | Help page |
| /download | Download | No | Mobile app download links |
| /feed | Feed | No | Activity feed |

## State Management

### API Client (lib/api.ts)

- Token Storage: JWT stored in sessionStorage under key beat_match_token
- Functions: login(), register(), logout(), getMe(), apiFetch()
- Auth: Bearer token automatically attached to all requests
- Auto-Logout: On 401 responses, token is cleared from sessionStorage

### Session Management (lib/session.ts)

- WebSocket URL: wss://<host>/ws?token=<jwt>
- Client ID: Generated per-tab in sessionStorage to distinguish host and guest
- Session Storage: localStorage stores session info for resume capability
- API URL Detection: Automatically detects localhost vs production URLs

### Auth Provider

- React context provider (AuthProvider.tsx) manages authentication state
- Provides refresh() function to re-validate the user session

## Media and Real-Time Features

### YouTube IFrame Player

The player/page.tsx uses the YouTube IFrame API to:

- Load and play YouTube videos by ID
- Synchronize playback state (play/pause/seek) across all session participants
- Handle volume control and mute/unmute
- Send sync commands to the WebSocket server (host only)

YouTube Player States: YT_PLAYING=1, YT_PAUSED=2, YT_BUFFERING=3, YT_ENDED=0

### WebRTC Data Channels

The webrtc.ts file implements a WebRTCManager class that:

- Creates RTCPeerConnection with Google STUN servers
- Establishes data channels for sync messages (unreliable, unordered)
- Establishes data channels for file transfers (reliable, ordered)
- Exchanges SDP offers/answers and ICE candidates via the WebSocket server

### Chat

- Real-time chat via WebSocket chat messages
- Messages sanitized server-side (validator.js, max 1000 chars)

## UI Components

### Landing Page

- HeroScene: 3D WebGL scene with OGL (displacement image effect)
- FeatureStack: Feature highlights with animations
- StatsOdometer: Animated statistics counters
- HorizontalGallery: Auto-scrolling gallery
- CurtainModal: Animated curtain reveal for call-to-action

### Animations

- GSAP ScrollTrigger for scroll-based animations
- Lenis smooth scrolling
- Respects prefers-reduced-motion media query

## Build Configuration

- Next.js: Uses next.config.mjs for configuration
- Build Mode: Static export (next export) for S3 and CloudFront hosting
- Environment: NEXT_PUBLIC_API_URL for API endpoint, NEXT_PUBLIC_WS_URL for custom WS URL

## Related Documents

- [Architecture Overview](overview.md)
- [Backend Architecture](backend.md)
- [WebSocket Protocol](../api/websocket.md)