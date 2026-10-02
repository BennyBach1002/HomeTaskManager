# Capacitor iOS wrapper

Capacitor packages this Vite/React app in an iOS WebView. The app's web UI
remains the same; native iOS project generation, signing, and device builds
require macOS with Xcode.

## Windows development

Continue using the normal Vite workflow:

```sh
npm run dev
npm run build
```

Commit or otherwise transfer the source code and `package-lock.json` to the Mac.
Do not transfer `node_modules` or the generated `dist` directory.

## One-time setup on the Mac

From the project directory:

```sh
npm ci
npm run ios:add
npm run ios:sync
npm run ios:open
```

`ios:add` creates the native `ios/` project once. `ios:sync` builds the React
app and copies the resulting `dist/` files and Capacitor configuration into
the native project. `ios:open` opens the project in Xcode, where you select a
simulator or connected iPhone and configure signing.

After changing the web app, run `npm run ios:sync` again before testing the
updated UI in the iOS app.

## App identifier

`capacitor.config.json` uses `com.bennybach.hometaskmanager` as the iOS bundle
identifier. Choose the final unique identifier before distributing the app;
changing it later affects the native app identity.
