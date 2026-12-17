# ChartVista Sign-In, Community Publishing & Full Workspace Suite

Add a dedicated Google Sign-In page with Firebase cloud sync alongside the full trader workspace suite modeled on The Free Chart—enabling you to publish chart posts to a live Community feed, log and replay trades in a Trade Journal, inspect upcoming events in an Economic Calendar, size positions with a Lot Calculator, and manage every drawing and indicator in an Object Tree.

---

## User Review & Critical Decisions

> [!IMPORTANT] All three product choices from your answers are locked in below. Approving this plan will trigger the Firebase setup prompt so Google Sign-In and Firestore cloud persistence can be provisioned for your workspace.

- **Authentication & Cloud Sync**: **Google Sign-In with Firebase Authentication + Firestore** (`signInWithPopup`), syncing user profiles, published Community posts, Trade Journal entries, and saved watchlists across sessions while keeping local fallback when browsing as a guest.
- **Full Workspace Suite**: **Community Posts**, **Trade Journal**, **Economic Calendar**, **Lot / Position Size Calculator**, and **Object Tree** integrated into the workspace dock alongside the existing **Watchlist**, **Alerts**, **Trade / DOM**, and **Markets Screener** tools.
- **Sign-In Navigation Flow**: **Top-bar `Sign In` button** opening a dedicated full-page Sign-In view (and returning cleanly to the chart), while preserving **instant guest chart access** on initial load.

---

## 1. Overview & Core Concept

- **What It Does**: Elevates the charting terminal into a complete collaborative trader workspace. Anyone can chart, draw, and paper trade immediately on load, or click `Sign In` in the top bar to enter a focused Google Sign-In page. Once signed in, traders can publish trade setups and chart ideas with symbol, timeframe, directional bias, entry/target/stop levels, and thesis notes directly to the Community feed, log paper or manual trades into a Trade Journal with one-click chart replay, calculate exact lot sizes, monitor high-impact macro events, and inspect/manage all active chart objects.
- **Target Audience**: Active forex, commodity, index, and crypto traders who analyze price action, journal setups, size risk accurately, and publish structured trade ideas without friction.
- **Key Value**: Unifies charting, execution, risk math, journaling, and publishing in one error-free interface with zero dead buttons.

---

## 2. User Experience & Visual Design

### Key User Flows

1. **Instant Charting & Sign-In Page Flow**:
   - Visitors land directly on the live `XAUUSD · 5m` chart terminal with all 16 drawing tools and the Trade / DOM dock ready.
   - Clicking `Sign In` in the top-right header (or the sign-in callout in Community / Journal / Watchlist) transitions smoothly to a dedicated **Sign-In Page** featuring a focused split layout: editorial value summary on the left, and a clean single-elevation authentication panel (`Continue with Google` + `Back to Chart` guest escape) on the right.
   - After signing in, the top header updates to show the trader's avatar/name pill-free account trigger (`Sign Out` / profile menu), and saved watchlists, journal entries, and authored posts sync automatically from Firestore.
2. **Publishing a Community Post ("Post Idea")**:
   - Clicking `Post` in the top bar or opening the **Community** dock tab presents both the **Published Ideas Feed** (searchable and filterable by symbol or Long/Short bias) and a **New Post Composer**.
   - The composer automatically pre-fills the active chart symbol (`XAUUSD`), timeframe (`5m`), and current market price, lets the trader pick a bias (`Long`, `Short`, `Neutral`), enter optional Entry / Target / Stop levels and analysis notes, and publish cleanly with instant inline validation, disabled double-submit state, and error recovery.
   - Posts display author name, timestamp, symbol/timeframe metadata separated by `·` (no pill clutter), thesis prose, structured price levels, interactive like/bookmark toggle, comments drawer, and a `Load on Chart` action that switches the terminal to that post's symbol and timeframe.
3. **Trade Journal, Calendar, Lot Calculator & Object Tree**:
   - **Trade Journal**: Displays closed and active paper trades plus manual journal entries with Net P&L, Win Rate, Profit Factor, and an interactive `Replay Setup` button that jumps the chart into Bar Replay at that trade's setup.
   - **Economic Calendar**: Filterable macro schedule (`All`, `High Impact`, `USD`, `EUR`, `XAU`) showing event time, impact level with explicit text + icon cues, and forecast vs. previous values in tabular monospace columns.
   - **Lot Calculator**: Interactive position-sizing utility computing exact lot/unit size, dollar risk, and pip/point value from Account Balance, Risk %, Stop Loss distance, and active instrument decimals.
   - **Object Tree**: Hierarchical inspector listing every active indicator and chart drawing on the current symbol with quick eye-visibility toggles, lock state, and delete actions.

### Visual Identity & Theme

- **Aesthetic Direction**: Preserves the established TradingView Classic hybrid terminal aesthetic—deep obsidian `#131315` outer chrome and side panels paired with a crisp `#FFFFFF` primary chart canvas (with user-toggleable dark `#131722` canvas), keeping 60% neutral canvas, 30% structural surfaces (`#1C1D22`, `#2A2B30` hairline borders), and 10% royal blue (`#2962FF`) / emerald (`#089981`) / crimson (`#F23645`) action accents.
- **Typography & Tabular Discipline**: Keeps `Plus Jakarta Sans` for display headings, `DM Sans` for UI copy, and `JetBrains Mono` (`tabular-nums`) for every price, percentage, lot size, timestamp, and P&L readout.
- **Anti-Slop & Layout Rules**:
  - Single-line controls (`whitespace-nowrap shrink-0`) across the header, dock, and segmented tabs.
  - Zero-pill metadata (`XAUUSD · 5m · Long · 2m ago`) instead of rounded badge capsules.
  - Single-elevation containers separated by `1px` hairlines (`#2A2B30`) rather than nested cards-within-cards.
  - Explicit text + icon indicators for validation, empty states, loading skeletons, and error banners wrapped in a root React `ErrorBoundary`.

---

## 3. Key Product Decisions & Trade-Offs

- **Decision 1: Dedicated Sign-In Page vs. Modal-Only Auth**
  - *Chosen Approach*: Dedicated full-page Sign-In view reachable from the top-bar `Sign In` button, plus contextual sign-in prompts inside gated actions (publishing posts, syncing cloud data).
  - *Why*: Matches your explicit request for a Sign-In page while never blocking first-time visitors from testing charts, indicators, and drawing tools immediately.
  - *Alternatives Considered*: Blocking the entire app behind a mandatory login wall; rejected because it hurts instant usability and violates your confirmed preference.

- **Decision 2: Cloud Persistence Architecture (Firebase Auth + Firestore)**
  - *Chosen Approach*: Store private user account data in `users/{uid}/private/profile`, synced user preferences/watchlist in `users/{uid}/workspace/settings`, user journal logs in `users/{uid}/journal/{entryId}`, and shared Community posts in `communityPosts/{postId}` with subcollections for likes and comments.
  - *Why*: Enforces strict PII isolation (email never leaked to other users), prevents unauthenticated writes, bounds list queries (`limit(50)`), and keeps all chart drawings/paper ticks responsive locally without wasteful per-drag database writes.
  - *Alternatives Considered*: Local-only `localStorage`; rejected because Google Sign-In and cross-session published posts require real backend persistence.

- **Decision 3: Error Prevention & Runtime Resilience**
  - *Chosen Approach*: Wrap the app in a React `ErrorBoundary`, validate auth readiness before attaching Firestore queries, enforce strict payload schema validation matching `firebase-blueprint.json`, and run an automated verification pass across TypeScript, unit tests, Firestore security rules linting, and live headless Chromium console inspection.
  - *Why*: Ensures zero uncaught runtime errors, zero permission-denied crashes, and clean separation between application stability and browser-extension interference.

---

## 4. Technical Architecture & Data Strategy

### Architecture & Component Diagram

```text
┌───────────────────────────────────────────────────────────────────────────┐
│                         App Shell & ErrorBoundary                         │
│  ┌─────────────────────────────────────────────────────────────────────┐  │
│  │  Firebase Auth Gate (onAuthStateChanged + testConnection check)     │  │
│  └──────────────┬───────────────────────────────────────┬──────────────┘  │
└─────────────────┼───────────────────────────────────────┼─────────────────┘
                  │                                       │
        [ View: 'signin' ]                      [ View: 'terminal' ]
                  │                                       │
                  ▼                                       ▼
┌─────────────────────────────────┐   ┌─────────────────────────────────────┐
│       Dedicated Sign-In Page    │   │  TopToolbar (+ Post & Sign In)      │
│  • Google Sign-In (Popup)       │   ├──────────┬─────────────────┬────────┤
│  • Guest Return to Chart        │   │ Drawing  │  TradingChart   │ Right  │
│  • Auth Error & Loading States  │   │ Toolbar  │  Canvas Engine  │ Dock   │
└─────────────────────────────────┘   │ (16+1)   │  & Bar Replay   │ & Tabs │
                                      └──────────┴─────────────────┴────┬───┘
                                                                        │
              ┌─────────────────────────────────────────────────────────┘
              ▼
┌───────────────────────────────────────────────────────────────────────────┐
│                   Right Sidebar Workspace Modules                         │
│  • Watchlist & Technicals   • Trade & DOM Ladder   • Price Alerts         │
│  • Community Posts Feed     • Trade Journal        • Economic Calendar    │
│  • Lot / Position Calc      • Object Tree Inspector                       │
└───────────────────────────────────────┬───────────────────────────────────┘
                                        │
                                        ▼
┌───────────────────────────────────────────────────────────────────────────┐
│                Firestore Cloud Collections & Security Rules               │
│  • users/{uid}/private/profile       (Owner-only PII: email, name, photo) │
│  • users/{uid}/workspace/settings    (Owner-only watchlist & theme prefs) │
│  • users/{uid}/journal/{entryId}     (Owner-only logged trades & notes)   │
│  • communityPosts/{postId}           (Public read; verified author write) │
│  • communityPosts/{postId}/comments  (Authenticated comment threads)      │
│  • communityPosts/{postId}/likes     (Atomic 1-per-user like records)     │
└───────────────────────────────────────────────────────────────────────────┘
```

### Data Model & State

- **User Profile (`users/{uid}/private/profile`)**: Stores `uid`, `displayName`, `email`, `photoURL`, `createdAt`, `updatedAt`. Strictly readable/writable only by `request.auth.uid == uid`.
- **Workspace Settings (`users/{uid}/workspace/settings`)**: Stores synced `watchlist` (bounded array `<= 50` symbols), `defaultSymbol`, `defaultTimeframe`, `updatedAt`.
- **Community Post (`communityPosts/{postId}`)**: Stores `authorId`, `authorName`, `symbol`, `timeframe`, `bias` (`Long` | `Short` | `Neutral`), `title`, `body`, `entryPrice`, `targetPrice`, `stopPrice`, `likesCount`, `commentsCount`, `createdAt`, `updatedAt`. Includes subcollections `likes/{uid}` (strict document ID == `request.auth.uid`) and `comments/{commentId}` (`authorId`, `authorName`, `text`, `createdAt`).
- **Trade Journal Entry (`users/{uid}/journal/{entryId}`)**: Stores `ownerId`, `symbol`, `timeframe`, `side` (`buy` | `sell`), `quantity`, `entryPrice`, `exitPrice`, `pnl`, `notes`, `barTime`, `createdAt`.
- **Local Client Tools (No DB Quota Waste)**: Economic Calendar feed, Lot Size Calculator math, Object Tree inspection/toggle state over active chart drawings/indicators, and high-frequency candlestick ticks stay in fast React state + `localStorage` fallback for guest users.

### Interactive Component & State Mapping

- **Post Composer Validation & Submission**: Validates non-empty title (`<= 100` chars) and thesis (`<= 1200` chars), numeric price sanity, requires signed-in user (offering a 1-click jump to the Sign-In page if guest), creates the Firestore document using `serverTimestamp()` and `handleFirestoreError`, resets draft state, and updates the live feed.
- **Community Interactions**: Clicking `Like` executes a clean toggle updating `likes/{uid}` and `likesCount` atomically; submitting a comment appends to `comments` and updates `commentsCount`; clicking `Load on Chart` sets active symbol/timeframe and closes mobile drawers if needed.
- **Journal & Replay Link**: Paper-traded closures offer a 1-click `Save to Journal` action (or manual entry form); clicking `Replay` on any journal entry switches the terminal to that symbol/timeframe and enters Bar Replay mode around that trade's bar.
- **Object Tree**: Lists every active indicator and drawing for the active symbol, allowing direct visibility toggling, individual object deletion, and jump-to-tool controls without opening extra dialogs.

### Sequence & Integration Plan

1. **Firebase Provisioning & Rules Pipeline**: Prompt for Firebase setup approval, verify terms (`GetFirebaseTos`), provision project (`ProvisionFirebase`), author `firebase-blueprint.json`, write `security_spec.md` + `DRAFT_firestore.rules`, validate via `@firebase/eslint-plugin-security-rules`, finalize `firestore.rules`, and deploy (`DeployRules`).
2. **SDK, Error Boundary & Auth Gate**: Initialize Firebase (`getFirestore(app, firebaseConfig.firestoreDatabaseId)`, `getAuth(app)`), run startup `testConnection()`, build `ErrorBoundary` + structured `handleFirestoreError`, and create the `FirebaseProvider` auth context.
3. **UI Build & End-to-End Verification**: Implement the dedicated Sign-In page, TopToolbar `Post` + `Sign In` controls, Community Posts feed & composer, Trade Journal, Economic Calendar, Lot Calculator, and Object Tree, then verify unit tests, TypeScript lint/build, and headless Chromium checks across desktop (`1440x900`) and mobile (`390x844`).
