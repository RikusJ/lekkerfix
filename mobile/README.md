# LekkerFix app (Android and iOS)

The LekkerFix app for customers and businesses, built with [Expo](https://expo.dev) SDK 58 (React Native 0.88, Expo Router, TypeScript, lucide-react-native). Customers search for what they need, where and when, compare businesses by their prices, photos and reviews, request a job from the one they choose (a listed service, or "Something else" they describe), and talk to it directly; businesses log in to accept requests with an estimated day or turn them down, message customers, set the appointment they agreed, and manage their services, photos and profile. The admin area stays on the website, and so does choosing and paying for a business's LekkerFix plan: the app only shows the plan's status, with no prices, buy buttons or links to where plans are sold, because of Apple's and Google's payment rules (see `../docs/subscriptions.md`, "The apps"). How booking works (waiting, accepted, appointment confirmed, completed) is in the main README ("Booking: how it works").

The app is meant for **Android and iOS**. Today only Android is set up and documented: `app.json` has no iOS bundle identifier yet, and `eas.json` only has Android build settings. See [iOS](#ios) below.

The app has no database of its own. It talks to the website's JSON API (`/api/v1`, described in `../src/lib/api/contract.ts`) and signs customers and businesses in with the same Supabase project. Customers don't need an account, as on the website: the app remembers the requests made on the phone.

## Commands

In `mobile/`:

| Command | What it does |
| --- | --- |
| `npm run start` (or `npx expo start`) | Starts the Expo dev server; scan the QR code with Expo Go |
| `npm run android` | The same, opening Android straight away |
| `npm run web` | The app in a browser, for a quick look |
| `npm run typecheck` | `tsc --noEmit` for the app |

Add packages only with `npx expo install` (see `AGENTS.md`). There are no automated tests or CI in the repository.

## Try it on your phone (Windows PowerShell)

You need Node.js 20 or newer, the website set up as in the main README, and the **Expo Go** app from the Play Store on an Android phone. The phone and the PC must be on the same Wi-Fi.

1. Start the website in the main folder, in its own PowerShell window:

   ```powershell
   npm run dev
   ```

2. In a second window, set up the app:

   ```powershell
   cd mobile
   Copy-Item .env.example .env
   notepad .env
   ```

   Fill in the three values and save:

   - `EXPO_PUBLIC_API_URL`: the website's address. Expo Go on a phone can't reach `localhost`, so use your PC's network address with the website's port, like `http://192.168.1.20:3000`. Run `ipconfig` and look for **IPv4 Address** under your Wi-Fi adapter. Or use the live site's address.
   - `EXPO_PUBLIC_SUPABASE_URL`: the same Supabase project as the website (**Project Settings > Data API > Project URL**).
   - `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: **Project Settings > API Keys > Publishable key** (starts with `sb_publishable_`). Never the secret key: anything in the app can be read by anyone who has it. The app refuses to start with a secret key.

   `.env` is never committed. Until all three are filled in, the app shows a setup screen saying what's missing.

3. Install and start:

   ```powershell
   npm install
   npx expo start
   ```

4. Open Expo Go on the phone and scan the QR code in the PowerShell window.

If the phone can't connect, allow Node.js through Windows Firewall on private networks when Windows asks, or run `npx expo start --tunnel`. After changing `.env`, stop Expo (Ctrl+C) and run `npx expo start --clear`, so the new values are picked up.

**Sign in with Google** opens Google in a browser tab and comes back to the app. Turn Google on in Supabase first (main README, "Sign in with Google"), and add the app's return addresses under **Authentication > URL Configuration > Redirect URLs**: `lekkerfix://auth-callback` for an installed build, and `exp://**` for Expo Go. A new Google login is asked once whether it's a customer or a business.

"Forgot your password?" in the app opens the website's page for it in a browser tab, and the emailed link opens the website, where they choose a new password. For that to work with your PC's address, add it (like `http://192.168.1.20:3000/**`) under **Authentication > URL Configuration > Redirect URLs** in Supabase.

### In a browser

`npx expo start --web` (or press `w` once Expo is running) opens the app in a browser. It's handy for a quick look, but it isn't a phone: check layout, the keyboard and touch on a real device too. With the website on the same PC, `EXPO_PUBLIC_API_URL` can be `http://localhost:3000`.

## Build an installable app (EAS)

Builds are made in the cloud by Expo's EAS service; you don't need Android Studio. You need a free account at [expo.dev](https://expo.dev).

1. Log in, once:

   ```powershell
   cd mobile
   npx eas-cli login
   ```

2. Give the builds their settings. `.env` stays on your PC, so add the three `EXPO_PUBLIC_...` values on expo.dev under your project's **Environment variables**, for the **preview** and **production** environments (or with `npx eas-cli env:set --environment production --visibility plaintext --name EXPO_PUBLIC_API_URL --value https://your-site`). Builds must use the live site's `https://` address: Android blocks plain `http://` in installed apps.

3. Build:

   ```powershell
   npx eas-cli build -p android --profile preview
   ```

   gives an **APK** you can install straight on a phone (EAS shows a link and QR code when it's done; allow installing from your browser when Android asks). The first build asks to create the project on expo.dev and an Android signing key: say yes to both and let EAS keep the key.

   ```powershell
   npx eas-cli build -p android --profile production
   ```

   gives the **app bundle (.aab)** for the Google Play Store. Its version code goes up by one with every production build. Upload it in the Play Console, or run `npx eas-cli submit -p android`.

The `development` profile is for a custom development build, only needed if the app ever uses native code that Expo Go doesn't include. It needs `npx expo install expo-dev-client` first (after that, `npx expo start` opens the development build instead of Expo Go).

**The package name can't change.** The app is `com.lekkerfix.app` (`android.package` in `app.json`), the domain lekkerfix.com reversed. Once the first build is uploaded to Google Play, that name is the app's identity for good: change it before the first upload if it should be different, never after.

### iOS

iOS is a target but isn't set up yet. Before the first iOS build: add `ios.bundleIdentifier` to `app.json` (like the Android package, it can't change after the first App Store upload), add iOS settings to `eas.json` if needed, and have an Apple Developer account. The app hasn't been tried on an iPhone yet.

### Android details

- **Target API level:** Expo SDK 58 (React Native 0.88) builds with `targetSdk` 36 and `compileSdk` 37 (minimum Android 7, API 24), as Google Play asks, so no extra build settings are needed (no `expo-build-properties`).
- **Permissions:** only the camera (to take photos of the job) and location while the app is open (to find pros near you), plus storage on Android 9 and older, where the camera needs it to save the photo. They ask with a short explanation, and the app works without them: photos can come from the gallery and the suburb can be typed.
- **Backup is off** (`android.allowBackup: false`), so the saved login, request links and contact details aren't copied to Google Drive and restored on another phone.
- **Privacy policy:** the website's `/privacy` page, linked from For pros, sign-up, the request form's last step and Account. Give its full address (`https://your-site/privacy`) in the Play Console, for the store listing and the Data safety form.
- **Keyboard:** Android apps now draw edge to edge, so Android no longer shrinks the screen for the keyboard. `<Screen>` adds space for it itself, on Android as on iOS. After changing it, check the request form, the accept form, messages and sign-up on a real phone.
- **Icon and splash screen:** the Premium Marketplace mark, a yellow wrench (`#facc15`) on navy (`#0b1f44`), the same as the website's logo and favicon. The sources are in `assets/source/*.svg`; the PNGs are drawn from them at the sizes `app.json` names (Android's monochrome icon is `monochrome-icon.png`).
- **Fonts:** Plus Jakarta Sans (regular, semibold, bold and extra bold; titles use extra bold) is bundled in `assets/fonts/` (SIL Open Font License, `OFL.txt`) and loaded with `expo-font` in `app/_layout.tsx`, which keeps the splash screen up until it's ready. This works in Expo Go. Pick a face through the `Text` component's `weight` (see `fontFor` in `src/lib/theme.ts`), not `fontWeight`.

## Code map

- `app/`: the screens. Each file is a screen, and its path is its link ([Expo Router](https://docs.expo.dev/router/introduction/)).
  - `_layout.tsx`: providers, the setup screen and the stack every screen opens in.
  - `(tabs)/`: the tabs: Home (`index`), Find a pro (`find`), My requests (`requests`) and the business tab (`business`, "For pros" until a business logs in, then "My business").
  - `pros/[slug].tsx`, `request.tsx`, `jobs/[id].tsx`: a pro's profile (photos and reviews), booking a business (the service, the day and time of day, then the details to confirm) and a customer's request (messages, review, complaint).
  - `welcome.tsx`, `auth-callback.tsx`: choosing customer or business after a first Google sign-in, and where Google comes back to.
  - `business/`: log in, sign up, forgot password, a lead (`leads/[id]`: accept with an estimate, turn down, change the estimate, set the appointment, hand back, messages), photos, services (`services/index`, `services/[id]` where the id is `new` or a service's id), the business profile and the account.
- `src/lib/`: everything that isn't a screen.
  - `api.ts`: one typed function per API endpoint, `ApiError` and the error helpers.
  - `auth.tsx`: the signed-in customer or business (`useAuth()`), using `supabase.ts`.
  - `catalog.tsx`: services, businesses and listings (`useCatalog()`), kept on the phone so the app opens offline.
  - `my-requests.ts`: the requests made on this phone.
  - `routes.ts`: links between screens.
  - `env.ts`: the `.env` settings. `theme.ts`: the design tokens (colours, spacing, type), the same values as the website's `src/app/globals.css`. Change both together. The approved look is Premium Marketplace: see the root `CLAUDE.md` ("Design") before restyling.
- `src/components/ui/`: the UI kit (buttons, fields, cards, notices, the "What do you need?" and "Where?" boxes...), all exported from `@/components/ui`.
- `src/components/customer/`, `src/components/business/`: parts used by the customer and business screens.

### Code shared with the website

The app uses the website's own logic instead of copies: `../src/lib/types.ts`, `data.ts`, `search.ts`, `fuzzy.ts`, `places.ts`, `prices.ts`, `jobs.ts`, `appointments.ts`, `complaints.ts`, `phone.ts`, `config.ts`, `urls.ts` and `api/contract.ts`, imported as `@shared/...` (for example `import { searchCatalog } from "@shared/search"`). A change there changes both. These files must only import each other (relative imports, no packages). `metro.config.js` lets the app bundle them and never bundles the website's server code, which uses the Supabase secret key.

## Working on the screens

- Who owns what: the **customer** screens are `app/(tabs)/index.tsx`, `find.tsx`, `requests.tsx`, `app/pros/`, `app/request.tsx`, `app/jobs/` and `src/components/customer/`. The **business** screens are `app/(tabs)/business.tsx`, `app/business/` and `src/components/business/`. The layouts, `src/lib/` and `src/components/ui/` are shared: add to them sparingly and don't change how existing parts behave.
- Only add packages Expo Go includes (the `expo-*` SDK packages, with `npx expo install`): everything must run in Expo Go. Don't create `src/app/` (Expo Router would use it instead of `app/`).
- Imports: `@/...` is `mobile/src/...`, `@shared/...` is the website's `src/lib/...`.
- Every screen is wrapped in `<Screen>` and built from the UI kit; text uses `<Text>` from the kit, so it follows the website's type and the phone's font size.
- Load data with the functions in `api`, show `LoadingView` while loading and `ErrorView` with `onRetry` when it fails, and put `errorMessage(e)` in a `<Notice tone="error">` above a form's button and `fieldErrors(e)` on the fields.
- Navigate with `router.push(...)` or `<Link>` from `expo-router` and the helpers in `src/lib/routes.ts`. Set a screen's header title with `<Stack.Screen options={{ title }} />`.
- Copy is plain, short and friendly, using the website's wording where a screen mirrors a page. No dashes as punctuation in the app's text.
- Check with `npm run typecheck` (or `npx tsc --noEmit`), and `npx expo export --platform android` and `--platform web` (to a folder outside the repo, with `--output-dir`).
