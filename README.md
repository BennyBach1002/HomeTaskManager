# HomeTaskManager

A mobile-first web app for running a shared household: assign tasks, store important documents, track finances and utilities, and keep every member in the loop, in English, Vietnamese or Simplified Chinese.

![HomeTaskManager screen](src/assets/design/screen-1.png)

## Features

- **Accounts:** register, log in and reset your password (Firebase Auth)
- **Home dashboard:** an overview of what needs attention in the household
- **Tasks:** a task list with filters, plus a detail page for each task
- **Documents:** upload, browse and view household documents; iPhone HEIC photos are converted automatically and images open in a lightbox
- **Finance:** track household spending
- **Profile & household:** edit your profile and photo, and manage household members
- **Notifications:** in-app notifications, including reminders for tasks that are due soon
- **Languages:** English, Tiếng Việt and 简体中文
- **Installable:** PWA manifest and icons for adding the app to a home screen
- **Electricity and Water:** usage from cloud IoT meter readings (monthly and daily views), also summarised on the Home dashboard
- **AI chat:** a chat page with a stub assistant (the Claude API is not connected yet)

## Tech Stack

| Area | Tools |
|---|---|
| UI | React 19 with the React Compiler |
| Build | Vite 8 |
| Routing | React Router 7 |
| State | Redux Toolkit, React Redux |
| Styling | Tailwind CSS 4, FlyonUI, Tabler icons (Iconify), AutoAnimate |
| Backend | Firebase 12: Authentication, Cloud Firestore, Cloud Storage, Analytics |
| Localization | i18next, react-i18next |
| Media | heic2any, Yet Another React Lightbox |
| Linting | ESLint 10 |

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) (LTS) and npm
- A [Firebase](https://console.firebase.google.com/) project with **Authentication** (email/password), **Cloud Firestore** and **Cloud Storage** enabled

### 1. Install

```bash
git clone https://github.com/BennyBach1002/HomeTaskManager.git
cd HomeTaskManager
npm install
```

### 2. Configure Firebase

Create a `.env` file in the project root and fill it in with your Firebase web app config (Firebase console → Project settings → Your apps):

```env
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_DATABASE_URL=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_STORAGE_BUCKET=
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_FIREBASE_APP_ID=
VITE_FIREBASE_MEASUREMENT_ID=
```

`.env` is git-ignored, so never commit real keys.

### 3. Apply security rules

In the Firebase console (or with the Firebase CLI), publish:

`src/firebase.rule` holds both. Publish the block under `//// firestore` as the **Firestore** rules and the block under `//// storage` as the **Storage** rules.

Before publishing, create these in Firestore, or adding and deleting will fail:

- `usage/{householdId}` with number fields `tasks` and `documents` set to the current counts.
- `households/{householdId}.memberIds` listing the id of every current member.

`npm run test:rules` runs the rule tests in the Firebase emulators (needs the Firebase CLI and Java).

### 4. Run

```bash
npm run dev
```

Then open http://localhost:5173.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server with hot reload |
| `npm run build` | Build for production into `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run lint` | Run ESLint |

## Project Structure

```
HomeTaskManager/
├── public/              # PWA manifest and icons
└── src/
    ├── App.jsx          # Routes and app bootstrap
    ├── i18n.js          # i18next setup
    ├── components/      # Shared UI (layout, nav, forms, icons)
    ├── pages/           # One folder per feature: auth, home, task, document, financial, profile, electricity, water
    ├── store/           # Redux slices and store
    ├── services/firebase/  # Auth, Firestore and Storage access
    ├── locales/         # en, vi, zh-CN translation files
    ├── conventions/     # Code style and workflow guides
    └── firebase.rule    # Firestore security rules
```

## Contributing

See [CLAUDE.md](CLAUDE.md) and [src/conventions/](src/conventions/) for the code style and workflow this project follows.
