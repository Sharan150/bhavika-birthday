# Antigravity Implementation Plan: Private Instagram for Two (Sharan & Bhavika)

> **Goal:** Transform the existing **Bhavika Birthday** 2-person chat app into an exclusive, Instagram-inspired private space for two (**Sharan & Bhavika**) featuring a **Feed, 24h Stories, Real-Time DMs (text, photos, voice notes, reactions), Voice/Video Calling (WebRTC)**, and playful couple features—while **strictly preserving the current cherry blossom pastel glassmorphism theme**, then pushing to GitHub and deploying live on GitHub Pages.

---

## 0. Current Codebase Audit & Source Recovery

The current folder (`bhavika-birthday-gh-pages 5`) is a **compiled `gh-pages` production build** (no `.git`, no `package.json`, no `src/`). However, the full original React source code is embedded inside the webpack source maps:
- `static/js/main.f481e355.js.map` → contains `App.js`, `index.js`, `firebase.js`, `components/petals.jsx`, `components/Thoughts.jsx`
- `static/css/main.b2cfb919.css.map` → contains `components/Thoughts.css` and `styles.css`
- Existing Firebase project (`firebase.js`):
  - **Project ID:** `thoughts-e3ff0`
  - **Realtime Database:** `https://thoughts-e3ff0-default-rtdb.asia-southeast1.firebasedatabase.app`
  - **Storage Bucket:** `thoughts-e3ff0.firebasestorage.app` (ready to enable for photos & voice notes)

### Step 0.1 — Scaffold Clean Vite + React Project & Recover Original Source
1. Create a fresh `vite` + `react` project (or keep in a new repo folder `bhavika-birthday-app/`):
   ```bash
   npm create vite@latest . -- --template react
   npm install firebase lucide-react canvas-confetti
   npm install -D gh-pages
   ```
2. Run a one-time extraction script against `static/js/main.f481e355.js.map` and `static/css/main.b2cfb919.css.map` to restore `src/firebase.js`, `src/components/Petals.jsx`, `src/components/Thoughts.jsx`, `src/components/Thoughts.css`, and `src/styles.css` as the baseline.
3. Configure `vite.config.js` with `base: '/bhavika-birthday/'` (matching the existing GitHub Pages path in `index.html`).

---

## 1. Theme Preservation Contract (Non-Negotiable Design System)

Every new screen (Feed, Stories, DMs, Call overlay, Profile/Memories) **must** inherit the exact visual identity from the existing app:

| Token | Value | Usage |
|---|---|---|
| `--bg-blush` | `#fff5f8` | Global app background with soft top radial glow (`radial-gradient(circle at top, #fff6, transparent)`) |
| `--glass-bg` | `rgba(255, 255, 255, 0.45)` | Main app shell & cards (`backdrop-filter: blur(20px)`, `border: 1px solid rgba(255, 255, 255, 0.5)`, `border-radius: 24px`) |
| `--glass-header` | `rgba(255, 255, 255, 0.70)` | Top nav bar, chat header, bottom mobile tab bar (`backdrop-filter: blur(10px)`) |
| `--pink-soft` | `#ffb3c6` / `#ffc2d1` | Sent bubbles, avatar gradients, active tab highlights, seen receipts |
| `--pink-accent` | `#ff4d88` (hover `#ff1f6b`) | Primary CTA buttons, active call/record badges, double-tap heart burst |
| `--pink-emotional` | `radial-gradient(circle, #ffd6e0, #ff8fab)` | Incoming call screen, Story ring gradient, celebration/heart mode |
| `--text-primary` | `#4a4a4a` | All headings, captions, message text |
| `--text-muted` | `#a0a0a0` | Timestamps, last seen, subtle labels |
| `--online-green` | `#4caf50` | Presence indicator dot |
| **Typography** | `Outfit` (UI/chat), `Poppins` (body), `Caveat` (handwritten notes/polaroid captions) | Keep `input, textarea, select { font-size: 16px !important; }` to prevent iOS auto-zoom |
| **Ambient Canvas** | `Petals.jsx` (`React.memo`) | Always mounted at `z-index: 0` behind all views (`pointer-events: none`), with an optional toggle in header to pause petals during video calls for performance |

---

## 2. Target App Architecture (Instagram for Two)

### Navigation Shell (Mobile-First + Desktop Glass Container)
Keep the centered glassmorphic card (`max-width: 800px` on desktop, full-bleed rounded on mobile) with a clean 4-tab bottom navigation bar (mobile) / top-or-side bar (desktop):
1. **Feed (`Home`)** — Stories + 24h IG-style Notes bar + shared photo/audio posts
2. **DMs (`Chat`)** — Upgraded `Thoughts.jsx` with photos, voice notes, emoji reactions, replies, typing indicator, and Call buttons in header
3. **Create (`+`)** — Quick modal to post a Photo (with Polaroid/Blossom filter frames), Voice Note post, or Handwritten Post-It Note (upgraded from `write.html`)
4. **Us (`Profile`)** — Two-person profile header (Sharan & Bhavika), shared stats (days together / total memories / voice notes), photo grid, and saved favorites

### Lightweight Access & Identity Lock
- Replace the casual profile switcher with a **2-person PIN / Secret Passcode Lock Screen** ("Who's here? Sharan / Bhavika" + 4-digit passcode stored in `localStorage` + verified against Firebase config) so random visitors to the GitHub Pages URL cannot read private messages or view photos.
- Keep a quick "Switch Profile" option inside settings for testing.

---

## 3. Feature-by-Feature Implementation Plan

### Phase 1: Firebase Setup (RTDB + Storage + Security Rules)
Update `src/firebase.js` to export:
- `db = getDatabase(app)` (Realtime Database)
- `storage = getStorage(app)` (Firebase Storage for photos & voice recordings)

**RTDB Data Schema:**
```json
{
  "presence": {
    "Sharan": { "status": "online", "lastChanged": 0, "typing": false, "note": "missing you 🌸" },
    "Bhavika": { "status": "offline", "lastChanged": 0, "typing": false, "note": "listening to music 🎧" }
  },
  "thoughts": {
    "<msgId>": {
      "type": "text | image | audio | postit",
      "text": "",
      "mediaUrl": "",
      "duration": 12,
      "waveform": [0.2, 0.8, 0.5],
      "author": "Sharan | Bhavika",
      "timestamp": 0,
      "isSeen": false,
      "isEdited": false,
      "replyTo": { "id": "", "preview": "" },
      "reactions": { "Sharan": "💖", "Bhavika": "😂" },
      "viewOnce": false,
      "viewedByPartner": false
    }
  },
  "posts": {
    "<postId>": {
      "author": "Sharan | Bhavika",
      "type": "photo | audio_card | postit",
      "mediaUrl": "",
      "caption": "",
      "frameStyle": "polaroid | blossom | minimal",
      "mood": "🌸 Feeling cute",
      "timestamp": 0,
      "likes": { "Sharan": true, "Bhavika": false },
      "comments": {
        "<cId>": { "author": "", "text": "", "timestamp": 0 }
      }
    }
  },
  "stories": {
    "<storyId>": {
      "author": "Sharan | Bhavika",
      "mediaUrl": "",
      "caption": "",
      "sticker": "💖",
      "timestamp": 0,
      "expiresAt": 0,
      "seenByPartner": false
    }
  },
  "calls": {
    "activeCall": {
      "caller": "Sharan | Bhavika",
      "callee": "Bhavika | Sharan",
      "mode": "audio | video",
      "status": "ringing | connected | ended",
      "offer": { "type": "offer", "sdp": "" },
      "answer": { "type": "answer", "sdp": "" },
      "createdAt": 0
    },
    "iceCandidates": {
      "caller": {},
      "callee": {}
    }
  }
}
```
> **Note on Firebase Storage:** Compress images client-side on a `<canvas>` (max width `1280px`, JPEG quality `0.8`) before upload so uploads are fast on mobile and stay well within Firebase's free Spark tier. If Firebase Storage isn't enabled yet on `thoughts-e3ff0`, enable it in Firebase Console or fall back to Cloudinary unsigned upload preset.

---

### Phase 2: Upgraded Instagram-Style DMs (`Thoughts.jsx` → `src/components/Chat/`)
1. **Rich Media Messages:**
   - **Photo Sharing:** Camera / gallery picker → client-side compression → upload to `storage/chat_photos/{timestamp}.jpg` → render rounded photo bubble with tap-to-lightbox zoom and optional **"View Once" (disappearing photo)** toggle.
   - **Audio / Voice Notes:** Hold-or-tap mic button using browser `MediaRecorder` API (`audio/webm` with Safari `audio/mp4` fallback) → live recording timer & animated pink equalizer bars → upload to `storage/voice_notes/{timestamp}.webm` → custom glassmorphic audio player bubble with play/pause, progress bar, and `1x / 1.5x / 2x` speed toggle.
2. **Fun IG DM Interactions:**
   - **Double-tap any message** to react with a floating 💖 burst (or long-press / hover to pick `❤️ 😂 🥺 🔥 🌸`).
   - **Swipe/click to Reply** (quoted preview inside bubble).
   - **Live Typing Indicator** (`presence/{partner}/typing: true` → animated pink 3-dot bubble).
   - **IG-Style 24h Status Note** at the top of DMs (e.g., *"Currently craving ice cream 🍦"*).
   - **Header Call Buttons:** Phone icon (Audio Call) and Video icon (Video Call) right beside the partner's online status.

---

### Phase 3: Real-Time Voice & Video Calling (`src/components/Call/`)
Use **native WebRTC (`RTCPeerConnection`)** with **Firebase RTDB as the signaling server** (zero extra backend cost):
1. **STUN Servers:** Use Google's free public STUN servers (`stun:stun.l.google.com:19302`, `stun:stun1.l.google.com:19302`). *(Optional: add a free Metered.ca / Cloudflare TURN credential if either user is behind strict symmetric mobile carrier NAT).*
2. **Call Flow:**
   - **Caller** clicks Audio or Video button → requests `navigator.mediaDevices.getUserMedia({ audio: true, video: mode === 'video' })` → creates SDP `offer` → writes to `calls/activeCall` (`status: 'ringing'`) and streams ICE candidates to `calls/iceCandidates/caller`.
   - **Callee** listens to `calls/activeCall` globally in `App.jsx` → displays a full-screen frosted pink **Incoming Call Overlay** with pulsing avatar ring, custom chime sound, **Accept** & **Decline** buttons.
   - **On Accept:** Callee sets remote description, creates SDP `answer`, writes to `calls/activeCall` (`status: 'connected'`), exchanges ICE candidates.
3. **In-Call UI (Matching Theme):**
   - Full-screen glassmorphic overlay (`--pink-emotional` gradient for audio calls; picture-in-picture rounded self-view for video calls).
   - Controls: **Mute Mic**, **Toggle Camera**, **Switch Front/Back Camera**, **Send Floating Heart** (triggers live heart confetti on partner's screen during the call!), and **End Call** (cleans up tracks & removes `calls/activeCall`).
   - Automatic cleanup on `onDisconnect()` so stale ringing states never get stuck.

---

### Phase 4: Private Instagram Feed, Stories & Fun Touches (`src/components/Feed/`)
1. **24-Hour Stories Bar:**
   - Circular avatars for **Sharan** and **Bhavika** with animated pink gradient ring (`linear-gradient(135deg, #ff4d88, #ffb3c6, #feca57)`) when an unseen story (< 24h old) exists.
   - Tap to open full-screen Story Viewer with progress bar, sticker reactions, and quick reply straight to DM.
2. **Private Feed:**
   - Clean Instagram-style glass cards for shared **Photos**, **Audio Memories** (voice note with a cute pastel cover card & waveform), and **Handwritten Post-It Notes** (integrating the `Caveat` handwritten note concept from `write.html` directly inside the app!).
   - **Double-tap photo** → animated pink heart + cherry blossom burst (`canvas-confetti` or CSS keyframes) + like toggle.
   - **Fun Photo Frames:** Let users choose a Polaroid frame (with handwritten `Caveat` caption underneath), Blossom Border, or Clean Full-Bleed when posting.
   - Inline comments drawer under each post.
3. **Playful "For Two" Mini-Features:**
   - **Daily Vibe / Mood Tag** shown on the Feed header.
   - **"Send a Petal Burst" / Poke Button:** Sends a real-time ping that showers the partner's screen with extra pink petals & hearts.

---

## 4. Suggested Folder Structure

```text
bhavika-birthday-app/
├── public/
│   └── manifest.json          # PWA manifest so both users can "Add to Home Screen" like a real app
├── src/
│   ├── main.jsx
│   ├── App.jsx                # Auth/PIN gate, global incoming call listener, Petals, Tab Shell
│   ├── firebase.js            # Firebase RTDB + Storage exports
│   ├── styles/
│   │   └── theme.css          # CSS custom properties & glassmorphism tokens
│   ├── hooks/
│   │   ├── usePresence.js     # Online status, typing indicator, 24h notes
│   │   ├── useWebRTC.js       # Audio/Video call state machine + Firebase signaling
│   │   └── useAudioRecorder.js# MediaRecorder wrapper with waveform peaks
│   └── components/
│       ├── Petals.jsx         # Preserved cherry blossom canvas
│       ├── PinGate.jsx        # 2-person private access lock
│       ├── NavBar.jsx         # Bottom/top frosted glass navigation
│       ├── Feed/
│       │   ├── FeedView.jsx
│       │   ├── StoriesBar.jsx
│       │   ├── StoryViewer.jsx
│       │   ├── PostCard.jsx
│       │   └── CreatePostModal.jsx
│       ├── Chat/
│       │   ├── ChatView.jsx   # Upgraded Thoughts.jsx
│       │   ├── MessageBubble.jsx
│       │   ├── AudioBubble.jsx
│       │   └── ChatInput.jsx
│       ├── Call/
│       │   ├── IncomingCallModal.jsx
│       │   └── ActiveCallOverlay.jsx
│       └── Profile/
│           └── UsProfileView.jsx
├── vite.config.js
└── package.json
```

---

## 5. Testing & Verification Checklist

Before pushing to GitHub, verify in two side-by-side browser windows (Window A = Sharan, Window B = Bhavika):
- [ ] **Theme parity:** Blush `#fff5f8` background, floating cherry blossom petals, frosted glass cards, `Outfit` font, mobile 16px input no-zoom rule.
- [ ] **Real-time DMs:** Text, compressed photo upload, voice note record/playback, double-tap emoji reaction, reply quote, edit message, seen receipts, typing indicator.
- [ ] **Calling:** Audio call & Video call ring on Window B, connect both ways, mute/camera toggle works, floating heart reaction appears live, hanging up cleans `calls/activeCall`.
- [ ] **Feed & Stories:** Posting a photo with Polaroid frame appears live; 24h story ring lights up; double-tap heart burst works; comments sync live.
- [ ] **Mobile Responsiveness:** Test at `390x844` (iPhone viewport) — bottom nav, safe-area padding, no horizontal overflow.
- [ ] **Production Build:** `npm run build` succeeds with zero console errors and correct `/bhavika-birthday/` asset paths.

---

## 6. GitHub Push & Live Deployment (GitHub Pages)

1. **Initialize Git & Connect Remote:**
   ```bash
   git init
   git branch -M main
   git remote add origin https://github.com/<YOUR_GITHUB_USERNAME>/bhavika-birthday.git
   git add .
   git commit -m "feat: transform into private 2-person Instagram with calls, photos, audio & blossom theme"
   git push -u origin main
   ```
2. **Configure `package.json` for GitHub Pages:**
   ```json
   {
     "homepage": "https://<YOUR_GITHUB_USERNAME>.github.io/bhavika-birthday",
     "scripts": {
       "dev": "vite",
       "build": "vite build",
       "predeploy": "npm run build",
       "deploy": "gh-pages -d dist"
     }
   }
   ```
3. **Deploy Live:**
   ```bash
   npm run deploy
   ```
   *(Alternatively, add `.github/workflows/deploy.yml` to auto-deploy `dist/` to `gh-pages` on every push to `main`.)*
4. **Verify Live Site:**
   - Open `https://<YOUR_GITHUB_USERNAME>.github.io/bhavika-birthday/` on HTTPS (required by browsers for WebRTC microphone/camera access!).
   - Confirm in GitHub Repo → **Settings → Pages** that Source is set to `gh-pages` branch `/ (root)`.

---

## 7. Prompt to Paste Directly into Antigravity

> "Read `ANTIGRAVITY_IMPLEMENTATION_PLAN.md` in this workspace and execute Phases 0 through 6 step by step. First recover the original React source and CSS from `static/js/main.f481e355.js.map` and `static/css/main.b2cfb919.css.map` into a clean Vite + React project, strictly preserving the `#fff5f8` cherry blossom glassmorphism theme and `Petals.jsx`. Implement the private 2-person Instagram experience (Feed, 24h Stories, upgraded DMs with photos, voice notes, reactions, and WebRTC audio/video calling via Firebase RTDB + Storage), verify with `npm run build`, and prepare the GitHub push and `gh-pages` deployment."
