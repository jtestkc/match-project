# Mobile App Structure

## Stack
- **Expo SDK 51** (managed workflow)
- **React Native 0.74**
- **TypeScript** (strict, `tsc --noEmit` passes)
- **Architecture**: no `@react-navigation/*` (dropped), no `react-native-screens` (truncated package), state-based tab router

## Directory Layout
```
packages/mobile/
├── App.tsx              # Boot → auth → authenticated (tab router)
├── index.js            # entry: registerRootComponent(App)
├── package.json
├── android/             # native android (gradle 8.8)
├── src/
│   ├── ui/
│   │   ├── tokens.ts     # colors, radius, fontSizes, fontWeights, letterSpacing
│   │   ├── theme.ts      # theme export
│   │   ├── Screen.tsx     # full-bleed root, safe-area, status bar
│   │   ├── Card.tsx       # surface card w/ border
│   │   ├── PrimaryButton.tsx  # mint CTA w/ loading
│   │   ├── Input.tsx      # labeled input, focus ring, password toggle
│   │   ├── TabBar.tsx     # bottom tab (Spaces/Sparks/Leaderboard/Me)
│   │   └── Caption.tsx   # caption/label/eyebrow text
│   ├── screens/
│   │   ├── AuthScreen.tsx      # register/login w/ tokens
│   │   ├── SpacesScreen.tsx    # WS session join list (web parity)
│   │   ├── SparksScreen.tsx    # sparks intro w/ onTab nav
│   │   ├── LeaderboardScreen.tsx  # stub
│   │   └── ProfileScreen.tsx   # stub w/ logout
│   ├── lib/
│   │   ├── auth.ts      # login/register/persist (Step 2 target)
│   │   ├── session.ts   # WS sync protocol
│   │   └── ws.ts        # websocket connect/handle
│   ├── config.ts        # API base URL
│   └── components/
│       └── SparksLogo.tsx  # beat-glyph logo
```

## What's Built (Step 1)
- **Design system**: full token set (mint `#3cffd0`, violet `#5200ff`, slate canvas/surface/border, danger)
- **UI primitives**: Screen, Card, PrimaryButton, Input, TabBar, Caption
- **Auth flow**: register/login with username/password, email optional, session persistence target
- **4-tab navigation**: Spaces (WS session list), Sparks, Leaderboard, Profile — state-based routing
- **Web parity**: backend API (`https://d1dbep2flte1d0.cloudfront.net`), WS sync, same routes as web

## What's Next (Steps 2-4)
- **Step 2**: persistent auth via `expo-secure-store` (`/api/auth/register` → save JWT → restore on boot)
- **Step 3**: SpacesScreen WS session creation/join + real-time user list (parity with web)
- **Step 4**: YT iframe player via `expo-webview` (Step 1 of audio parity)

## Defects Resolved
- **Entry crash**: `index.js` missing → `registerRootComponent(App)` added
- **White-screen crash**: `react-native-screens` truncated (6 core Kotlin files missing) → dropped entirely; no navigation lib needed
- **Build corruption**: `node_modules/react-native` junction hack in place — `npm ci` breaks it; must not run (`expo install` requires post-check of `PackageList.java`)

## Deployed
- APK: `s3://beat-match-frontend-485153814294/apk/beat-match.apk`
- CDN: CloudFront `d1dbep2flte1d0.cloudfront.net`
- Last invalidation: `I418WM8QDIV4UO4S780PK442SP`
