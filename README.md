# Sonic Weaver 🎵

A cinematic, personalized music streaming PWA built with **TanStack Start**, **React 19**, and **Tailwind CSS v4**. Sonic Weaver combines AI-assisted "auto mix" playback, a 10-band equalizer, real-time lyrics, and immersive audio-reactive visuals into a free, installable progressive web app.

**Live app:** [listenadfree.qzz.io](https://listenadfree.qzz.io)

## Features

- **AI DJ / Auto Mix** — smooth, seamless transitions between tracks based on listening history and affinity scoring
- **10-Band Equalizer & Sound FX** — real-time audio processing with presets and custom EQ curves
- **3D / Spatial Audio** — immersive sound powered by the Web Audio API
- **Live Lyrics** — synced lyrics panel for the currently playing track
- **Trending & Discovery** — trending tracks, trending artists, and "based on this artist" recommendations
- **Offline-ready PWA** — installable on Android, iOS, and desktop with service-worker caching for audio and assets
- **Firebase Auth** — optional Google / Apple sign-in
- **Premium tier** — ad-free experience with persisted purchase state

## Tech Stack

- [TanStack Start](https://tanstack.com/start) (SSR framework) + [TanStack Router](https://tanstack.com/router)
- [React 19](https://react.dev/) + TypeScript
- [Tailwind CSS v4](https://tailwindcss.com/) + [shadcn/ui](https://ui.shadcn.com/) (Radix primitives)
- [TanStack Query](https://tanstack.com/query) for data fetching/caching
- [Firebase Auth](https://firebase.google.com/docs/auth)
- Deployed on **Cloudflare Pages** via Nitro's `cloudflare-pages` preset

## Getting Started

```bash
# Install dependencies
npm install

# Start the dev server
npm run dev

# Build for production
npm run build
```

### Environment Variables

Copy `.env.example` to `.env` and fill in your Firebase project credentials if you want authentication enabled. The app runs fine without them — sign-in is simply disabled.

```bash
cp .env.example .env
```

## Deployment

This project deploys to Cloudflare Pages as a single project (static landing page at `/` + SSR app at `/app`). See [`DEPLOY-CLOUDFLARE.md`](./DEPLOY-CLOUDFLARE.md) for full setup steps.

## Project Structure

```
src/
├── components/      # UI components (player, equalizer, visualizer, etc.)
├── lib/              # Core logic: player engine, prefs, providers, ads
├── routes/           # TanStack Router file-based routes
│   └── api/          # Server API routes (search, trending, lyrics, etc.)
├── server.ts         # SSR error-handling wrapper
└── start.ts          # TanStack Start server middleware
```

## License

This project is provided as-is for portfolio/demonstration purposes.

## Author

**Samaksh Kori**

- GitHub: [@KoriSamaksh](https://github.com/KoriSamaksh)
- LinkedIn: [samakshkori](https://in.linkedin.com/in/samakshkori)

