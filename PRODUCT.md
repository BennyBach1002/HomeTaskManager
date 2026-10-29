# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Family members sharing one home (partners, parents, other people living together). They open the app on their phones in short moments through the day to see what needs doing, check a bill, or find a document. Members read different languages (English, Vietnamese, Simplified Chinese), so the same household can be using the app in different languages at once.

## Product Purpose

Home Task Manager is a mobile-first web app for running a shared household in one place: assigning and tracking tasks, storing important documents, tracking finances and utilities, managing smart-home devices, and keeping every member informed through notifications. Success is that everyone in the household can see what needs attention without asking each other.

## Positioning

One shared home hub rather than a generic to-do or notes app: tasks, documents, finance, utilities and smart home live in a single household space, and the whole product works in three languages so a mixed-language family can use it together.

## Operating Context

- Used mainly on phones, in short sessions; installable from the browser as a PWA (manifest and icons in `public/`).
- Accounts and data live in Firebase (Authentication, Firestore, Storage). Each user belongs to a household; members share its tasks, documents, expenses and notifications.
- Routes today: Home, Tasks (list and detail), Documents (list and detail), Finance, Electricity, Water, Smart Home, Profile, Household Members, Notifications, and login / register / reset password. An AI Chat page (`/chat`) and an AI activity section on Home were added in October 2026.
- UI text is translated through i18next in `src/locales/{en,vi,zh-CN}`; no hard-coded UI strings.

## Capabilities and Constraints

- Web only, mobile-first. No native iOS or Android app is planned. Mobile web stays `web`.
- Stack is fixed: React 19, Vite, Redux Toolkit, Tailwind 4 with FlyonUI, Tabler icons through the `TablerIcon` component.
- Every page that loads data must handle loading (`SkeletonScreen`), error (message plus retry) and empty (explanation plus next action) states.
- Electricity and Water show real usage from cloud IoT meter readings stored in Firestore (`meterReadings`), written by an external gateway. When a meter has no readings, say so; never show invented figures.
- The Smart Home page uses mock device state (labelled "Demo" on Home); do not present it as live device control.
- The AI chat uses a stub service that returns a placeholder reply; the Claude API is not connected yet. Do not imply a live AI connection until it is.
- Open product decisions: what the AI chat should be able to answer about the household, and when Smart Home moves from mock devices to real ones.

## Brand Commitments

Product name appears as "Home Task Manager" (page title) and "HomeTaskManager" (README). No separate brand voice, logo system or identity rules have been set by the owner.

## Evidence on Hand

- A README describing the features, and a product screenshot at `src/assets/design/screen-1.png` (referenced by the README).
- PWA icons and manifest in `public/`.
- No testimonials, customer counts, pricing or press exist. Do not invent them.

## Product Principles

1. One household, one place: a feature earns its spot by helping members see or share something about the home, not by being another standalone tool.
2. Phone first: the common job is a quick check in a short moment, so the main answer should be visible without hunting.
3. Every member, every language: text, layouts and examples must work equally in English, Vietnamese and Simplified Chinese.
4. Honest about unfinished work: sample data and stubs are labelled or avoided, never presented as live.
5. Never leave a blank screen: loading, error and empty states are part of every data page, not an afterthought.
