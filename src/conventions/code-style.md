# Code Style

- Function components with hooks; `.jsx` for components, `.js` for logic.
- PascalCase for components/pages (`TaskDetailPage.jsx`), camelCase for hooks, utils and slices (`tasksSlice.js`).
- Style with Tailwind utility classes and FlyonUI components; avoid new custom CSS.
- Icons via the `TablerIcon` component.
- No hard-coded UI strings — use `useTranslation` and add keys to every locale (en, vi, zh-CN).
- Keep Firebase calls in `src/services/`, not in components.
- Shared state goes in a Redux slice; keep local UI state in `useState`.
- Use named exports, not default exports
