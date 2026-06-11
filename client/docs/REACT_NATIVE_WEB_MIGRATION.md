# React Native CLI → Web (React Native Web + Webpack 5)

Generic guide and AI prompt for converting a React Native CLI app to run in the browser while keeping Android/iOS builds unchanged.

---

## Quick prompt (copy-paste for AI)

```
Convert this React Native CLI app to support the browser using React Native Web + Webpack 5.

Requirements:
- Single shared codebase; do not break Metro / Android / iOS
- Add index.web.js, webpack.config.js, public/index.html, npm scripts "web" and "build:web"
- Webpack: alias react-native → react-native-web, output.globalObject: 'this', transpile @react-navigation and RN-related node_modules via babel-loader, ProvidePlugin(process/browser), DefinePlugin for process.env
- RootNavigator.web.tsx with @react-navigation/stack (not native-stack); linking on NavigationContainer when Platform.OS === 'web'
- web/shims/ with Webpack aliases for native-only modules (Firebase, image picker, blur, keyboard-controller, vector icons, etc.)
- Platform.OS === 'web' and .web.tsx overrides where needed
- Goal: npm run web serves the app at http://localhost:3000
```

---

## Objective

Enable an existing **React Native CLI** app to run in the browser using **React Native Web**, with a **single shared codebase**. Do **not** break Android/iOS Metro builds.

## Tech stack

| Layer | Packages |
|--------|----------|
| UI | `react-native-web`, `react-dom` (match React version) |
| Bundler | `webpack`, `webpack-cli`, `webpack-dev-server`, `babel-loader`, `html-webpack-plugin` |
| Babel | Existing RN preset (`@react-native/babel-preset` or `metro-react-native-babel-preset`) |
| Navigation (web) | `@react-navigation/stack` (native-stack is not web-compatible) |
| Extras | `style-loader`, `css-loader`, `copy-webpack-plugin`, `process` (polyfill) |

## Constraints

- Web tooling lives in the RN app root (`index.web.js`, `webpack.config.js`, `public/index.html`)
- **Do not** change Metro for web; `.web.*` files are ignored on native unless imported
- **Do not** refactor the whole app; minimal, isolated changes
- Prefer `Platform.OS === 'web'` and `.web.tsx` / `.web.js` overrides
- Use **Webpack-only aliases/shims** for native modules; Metro keeps real packages

---

## Implementation checklist

### 1. Dependencies

**Runtime**

- `react-native-web`
- `react-dom`
- `@react-navigation/stack`
- `firebase` (only if using Firebase JS SDK on web)

**Dev**

- `webpack`, `webpack-cli`, `webpack-dev-server`
- `babel-loader`, `html-webpack-plugin`
- `style-loader`, `css-loader`
- `copy-webpack-plugin`
- `process`

### 2. Web entry (`index.web.js`)

```javascript
import 'react-native-reanimated'; // if the app uses Reanimated
import { AppRegistry } from 'react-native';
import App from './App';
import { name as appName } from './app.json';

AppRegistry.registerComponent(appName, () => App);
AppRegistry.runApplication(appName, {
  rootTag: document.getElementById('root'),
});
```

### 3. Webpack (`webpack.config.js`)

| Setting | Purpose |
|---------|---------|
| `entry: index.web.js` | Web bootstrap |
| `output.globalObject: 'this'` | Fixes `exports is not defined` |
| `alias: { 'react-native$': 'react-native-web' }` | RN primitives in DOM |
| `mainFields: ['browser', 'module', 'main']` | Correct package entry |
| `fallback: { fs: false, path: false }` | Browser safety |
| `fullySpecified: false` for `.m?js` | ESM interop in node_modules |
| Babel allowlist for `node_modules` | Transpile `@react-navigation`, `react-native-web`, Reanimated, worklets, screens, safe-area, etc. |
| `ProvidePlugin({ process: 'process/browser' })` | Fixes `process is not defined` |
| `DefinePlugin` | `__DEV__`, `process.env.NODE_ENV`, `process.env.JEST_WORKER_ID` |
| `devServer` port 3000, `historyApiFallback: true` | SPA routing |

### 4. HTML (`public/index.html`)

- `<meta name="viewport" content="width=device-width, initial-scale=1" />`
- `<div id="root"></div>`
- `html, body, #root { height: 100%; margin: 0; }`
- Optional `@font-face` for vector icon fonts at `/fonts`

### 5. Babel (`babel.config.js`)

- Keep existing RN preset for Metro
- Add `.web.js`, `.web.tsx`, etc. to `module-resolver` extensions if used
- Webpack `babel-loader`: `caller: { name: 'webpack', platform: 'web' }`

### 6. NPM scripts

```json
{
  "web": "webpack serve --mode development --config webpack.config.js",
  "build:web": "webpack --mode production --config webpack.config.js"
}
```

### 7. Platform shims (`web/shims/`)

Webpack aliases only (Metro unchanged). Examples:

| Native module | Web approach |
|---------------|--------------|
| `@react-native-firebase/*` | Thin wrappers → Firebase JS SDK; stub messaging |
| `react-native-keyboard-controller` | Pass-through `ScrollView` / `KeyboardAvoidingView` |
| `react-native-linear-gradient` | CSS `linear-gradient` on `View` |
| `@react-native-community/blur` | Semi-transparent `View` |
| `react-native-vector-icons/*` | TTF + glyph maps + `CopyWebpackPlugin` |
| `react-native-image-picker` | `<input type="file" accept="image/*">` |
| Document picker | `<input type="file" accept="application/pdf">` |
| `react-native-blob-util` | `fetch` + `Blob` + object URLs |
| `react-native-webview` | `iframe` or `Screen.web.tsx` |
| `react-native-restart` | `window.location.reload()` on web |

### 8. Navigation

- **`RootNavigator.web.tsx`**: `createStackNavigator` from `@react-navigation/stack`
- Use **`cardStyle`**, not `contentStyle` (native-stack only)
- **`linking.ts`**: browser prefixes via `globalThis.location?.origin` (avoid bare `window` without DOM types)
- **`NavigationContainer`**: `linking={Platform.OS === 'web' ? webLinking : undefined}`

### 9. App shell

- Keep `SafeAreaProvider`
- Shim or omit `KeyboardProvider` on web
- FCM / push: early-return when `Platform.OS === 'web'`

### 10. Folder structure

```
app-root/
├── index.js                 # Metro (unchanged)
├── index.web.js             # Web entry
├── webpack.config.js
├── public/
│   └── index.html
├── web/
│   └── shims/              # Webpack aliases only
└── src/
    ├── navigation/
    │   ├── RootNavigator.tsx
    │   ├── RootNavigator.web.tsx
    │   └── linking.ts
    ├── platform/
    │   └── isWeb.ts
    └── config/
        └── firebase.web.ts  # optional
```

---

## Common errors and fixes

| Error | Cause | Fix |
|-------|--------|-----|
| `process is not defined` | Node globals in browser | `ProvidePlugin('process/browser')` + `DefinePlugin` for `process.env.*` |
| `exports is not defined` | CJS/ESM mismatch | `output.globalObject: 'this'` + Babel-transpile `@react-navigation` |
| Native stack on web | `native-stack` unsupported | `RootNavigator.web.tsx` + `@react-navigation/stack` |
| `contentStyle` TS error | Native-stack option | Use `cardStyle` on stack navigator |
| `window` TS error | No DOM lib in RN TS | Use `globalThis.location` in shared files |
| `Cannot find name 'window'` | Same | Same |

---

## Testing checklist

1. [ ] `npm run web` — bundle completes, no red screen
2. [ ] Auth and main user flows
3. [ ] Tabs and stack; browser back/forward with linking
4. [ ] API calls work (check CORS for browser origin)
5. [ ] `npm run android` / `npm run ios` — unchanged

---

## Production notes

- Add `dist/` to `.gitignore`
- Production webpack: `mode: 'production'`, `splitChunks`, minimize
- Register a **Web app** in Firebase Console if using Firebase Auth on web
- Bundle size will be large initially; lazy-load screens later if needed

---

## Commands

```bash
npm install
npm run web          # http://localhost:3000
npm run build:web    # output in dist/
```
