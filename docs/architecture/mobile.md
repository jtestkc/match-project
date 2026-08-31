# Mobile Architecture

**Last Updated:** 2026-08-27

## Overview

The mobile app (`packages/mobile/`) is a React Native application built with Expo 51 and TypeScript. It provides a native mobile experience for BEAT-Match, including session joining, synchronized YouTube player, Sparks dating, and profile management.

## Directory Structure

```
packages/mobile/
├── src/
│   ├── screens/
│   │   ├── AuthScreen.tsx
│   │   ├── OnboardingScreen.tsx
│   │   ├── SpacesScreen.tsx
│   │   ├── PlayerScreen.tsx
│   │   ├── SparksScreen.tsx
│   │   ├── SparksDetailScreen.tsx
│   │   ├── SparksQuizScreen.tsx
│   │   ├── LeaderboardScreen.tsx
│   │   └── ProfileScreen.tsx
│   ├── components/
│   │   ├── SessionProvider.tsx
│   │   ├── SettingsProvider.tsx
│   │   └── SparksLogo.tsx
│   ├── lib/
│   │   ├── auth.ts
│   │   ├── ws.ts
│   │   ├── session.ts
│   │   ├── sparks.ts
│   │   ├── stats.ts
│   │   ├── deepLink.ts
│   │   ├── clientId.ts
│   │   └── onboarding.ts
│   ├── ui/
│   │   ├── Screen.tsx
│   │   ├── PrimaryButton.tsx
│   │   ├── Input.tsx
│   │   ├── Card.tsx
│   │   ├── Caption.tsx
│   │   ├── TabBar.tsx
│   │   └── theme.ts
│   └── config.ts
├── android/
├── app.json
└── package.json
```

## Configuration (config.ts)

The mobile app uses Expo environment variables (prefixed with EXPO_PUBLIC_):

- EXPO_PUBLIC_WS_URL: Custom WebSocket server URL (production default: wss://d1dbep2flte1d0.cloudfront.net/ws)
- EXPO_PUBLIC_API_URL: Custom API URL (production default: https://d1dbep2flte1d0.cloudfront.net)

## Authentication (lib/auth.ts)

The mobile app uses expo-secure-store for secure token storage:

- Token Storage: JWT stored under key beat_match_token
- User Storage: User object stored under key beat_match_user
- Last Session: Stored under beat_match_last_session for resume capability
- Onboarding: Tracked via beat_match_onboarding_seen flag

### Key Functions

| Function | Purpose |
|----------|---------|
| getStoredToken() | Retrieve JWT from secure storage |
| persistSession(session) | Save token and user to secure storage |
| clearStoredSession() | Clear all auth storage |
| getLastSession() | Get last joined session |
| saveLastSession(session) | Save session for resume |

## WebSocket Client (lib/ws.ts)

The WebSocket client provides a robust connection manager with:

- JWT Authentication: Token attached as ?token=<jwt> query parameter
- Auto-Reconnect: Exponential backoff (1s base, 30s max) with jitter (0.7-1.3x)
- Auth Rejection Handling: Detects close codes 1008/4401 as auth failures
- Development Mode: Disables token requirement when __DEV__ is true

## Screens

| Screen | Description |
|--------|-------------|
| AuthScreen | Login and registration flows |
| OnboardingScreen | First-run experience for new users |
| SpacesScreen | List active listening sessions, host/join flow |
| PlayerScreen | YouTube IFrame player via WebView with WebSocket sync |
| SparksScreen | List harmonic matches from quiz |
| SparksDetailScreen | View spark state (blindfold/reveal/extension phases) |
| SparksQuizScreen | 5-axis music preference quiz |
| LeaderboardScreen | Top tracks, matches, golden hour passes |
| ProfileScreen | User profile and statistics |

## UI Components

| Component | Purpose |
|-----------|---------|
| PrimaryButton | Primary call-to-action button |
| Input | Form input field with validation |
| Card | Rounded container with shadow |
| Caption | Small caption text |
| TabBar | Tab navigation |
| Screen | Base screen wrapper |

## Development

```bash
# Start Expo dev server
cd packages/mobile && npm start

# Run on Android
cd packages/mobile && npm run android

# Run on iOS
cd packages/mobile && npm run ios
```

## Dependencies

| Dependency | Version | Purpose |
|-----------|---------|---------|
| expo | ~51.0.0 | Build tooling |
| react-native | 0.74.0 | Mobile framework |
| expo-secure-store | ~13.0.2 | Secure token storage |
| react-native-safe-area-context | 4.10.0 | Safe area handling |
| react-native-webview | 14.0.1 | YouTube player |
| babel-preset-expo | 11.0.15 | Babel preset |
| @beat-match/shared | file:../shared | Shared types |

## Related Documents

- [Architecture Overview](overview.md)
- [Backend Architecture](backend.md)
- [WebSocket Protocol](../api/websocket.md)