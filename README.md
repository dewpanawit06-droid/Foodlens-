# Food Lens

Snap a meal and get its calories, protein, carbs and fat. Food Lens is built for Thai food first, and for Japanese, Chinese, Korean, Vietnamese, Indian, Italian and everyday Western food too. It plans tomorrow's meals around your budget, and it turns tracking into a habit with a daily streak and a food passport.

The app is an Expo (React Native) app for iPhone and Android, and it also runs in a web browser. Claude analyses the photos.

## What it does

| Screen | What you can do |
| --- | --- |
| **Today** | Calorie ring, protein/carb/fat bars, today's meals, photos waiting for review, a live buffet |
| **Snap** | Four modes: **Meal**, **Buffet** (one photo per round), **Snack** (read the pack label) and **Barcode** (Open Food Facts). Pick a saved plate so Claude can judge portion size |
| **Analyse in your chat app** | Free mode: copy the instructions, share the photo to Claude or Gemini, paste the answer back |
| **Review** | Items with a `−`/`+` gram stepper, a calorie range, the hidden oil/sugar that photos can't show, a meal-slot picker, and Log |
| **Logged** | A passport stamp, your streak this week and the cuisines you've eaten this week |
| **Snack pack** | A slider or quick picks (a few / half / most / all). Calories follow the amount you ate |
| **Buffet** | Rounds, leftovers per round (¼, ⅓, ½), a sushi counter, a cook-at-table pot shared by N people, and an honest −12 % / +15 % range |
| **Tomorrow** | A plan that fits your budget and protein target: shuffle, swap one meal, eat out / cook / mix. It goes lighter after a big day |
| **Get it nearby** | Opens your maps app or delivery app with the dish already searched |
| **Shopping list** | Ingredients for the cook-at-home meals in the plan, grouped by aisle. Tick them off or share the list |
| **My menu** | Your own dishes, built from ingredients and servings. Log one serving in a tap; they also appear in plans |
| **Plates** | Measure a plate once with a bank card in the photo, or type its size. Claude uses it as a ruler |
| **History** | 7-day chart, any day's meals, photos to review |
| **Streak & passport** | Current and best streak (a weekly freeze forgives one missed day), plus 20 cuisine stamps |
| **Settings** | Targets, API key or server mode, monthly spending cap and usage, reminders, CSV export, delete my data |

Photos are never lost. If the phone is offline or the API fails, the photo stays in a queue and is retried after 1 min, then 5 min, 30 min and 2 h. You can also retry by hand.

## Design

All screens follow the **Food Lens claude-design canvas**: <https://claude.ai/artifact/XPizqknYwqxdoTzm8Fj4pv>. It has 17 boards, and a copy of each is in [`design/`](design/). The colours, type (Plus Jakarta Sans), spacing and copy in `app/src/theme.ts` and the screens come from those boards.

## Android app without a computer (APK)

Every push that changes `app/` builds an APK on GitHub and publishes it as a release.
On the phone, open **https://github.com/dewpanawit06-droid/Foodlens-/releases/latest**,
tap `food-lens.apk`, then open it and allow "Install unknown apps" for your browser.
A newer APK installs over the old one and keeps your meals.

## Use it on a phone, no computer needed

Every push to `main` builds the web version and publishes it to GitHub Pages:
**https://dewpanawit06-droid.github.io/Foodlens-/**

Open it in Chrome (Android) or Safari (iPhone), then "Add to Home screen". It uses the
free chat-app mode. Meals are saved in that browser on that phone. Use the same browser
every time, and don't clear its site data.

## Run it

You need Node 20+ and the Expo Go app on your phone, or a simulator.

```bash
cd app
npm install
npx expo start          # scan the QR code with Expo Go, or press w for web
```

On first run you set your targets. Photos work straight away in **Chat app** mode (free, see below). For automatic analysis, open **Settings → Photo analysis → My API key** and paste a key from <https://console.anthropic.com> and save it. On the phone the key is kept in the secure keychain (on web, in the browser's storage). It is only ever sent to Anthropic.

Checks:

```bash
npm test            # 49 unit tests (nutrition, planner, buffet, streak, AI mapping, queue, Open Food Facts…)
npm run typecheck
npm run lint
```

## Three ways to analyse photos

1. **Chat app** (free, the default). No API key. After you snap, Food Lens copies a set of instructions. You send the photo to the Claude or Gemini app (covered by the plan you already pay for), paste the instructions, copy the reply and paste it back into Food Lens. It takes about 10–15 seconds more per meal, and the result is the same review screen. Reading snack labels and measuring plates need an API key; use Barcode, or type the plate size, instead.
2. **My API key** is for personal use. The app calls the Claude API directly with the key saved on the device.
3. **My server** is for sharing the app or publishing it. The key lives on your server, not in the app. The server is the API route in `app/src/app/api/analyze+api.ts`. To deploy it on EAS Hosting:

   ```bash
   cd app
   npx eas-cli@latest env:create --name ANTHROPIC_API_KEY --value sk-ant-… --environment production --visibility secret
   npx expo export --platform web
   npx eas-cli@latest deploy --prod
   ```

   Optionally set `FOODLENS_APP_TOKEN` on the server too; the route then requires that value in the `x-foodlens-token` header. In the app, open **Settings → My server** and enter the deployed URL, plus the token if you set one.

Each photo costs about **$0.01–0.02**. The monthly cap in Settings (default $5) stops new analyses once it's reached; photos then wait in the queue until you raise the cap or the month changes.

## Build for your phone / the stores

`app/eas.json` has three build profiles: `development`, `preview` and `production`.

```bash
cd app
npx eas-cli@latest build --profile preview --platform ios       # install on your own iPhone
npx eas-cli@latest build --profile production --platform ios
npx eas-cli@latest submit --platform ios                         # TestFlight / App Store
```

App Store releases need an Apple Developer account ($99/year). Before you publish, switch to **My server** mode so no API key ships inside the app.

## How it works

```
app/src
├── app/            screens (Expo Router): (tabs)/ today, tomorrow, plates, history; snap, review, logged, snack,
│                   buffet, meal/[id], add-food, my-menu, plate/[id], get-it, shopping, passport, settings, onboarding;
│                   api/analyze+api.ts (server route)
├── components/     UI kit (ui.tsx), icons, ring, tab bar, item editor, drafts list, targets editor
├── domain/         pure logic + tests: nutrition, targets (Mifflin–St Jeor), foods table matching, planner,
│                   buffet, snack, streak & passport, recipes, CSV
├── data/           ~180 reference foods (Thai and international, with local names) and ~28 plan dishes
├── services/       Claude call (structured output with a zod schema), photo storage, offline queue,
│                   Open Food Facts, secure key storage, reminders
└── store/          zustand store saved on the device (AsyncStorage)
```

- **Accuracy.** Claude returns each item with grams and nutrition per 100 g, plus a confidence score. If an item matches the built-in USDA-based reference table, and Claude's calories per 100 g are within 40 % of the table's, the app uses the table values so the same food always counts the same. Hidden extras (cooking oil, coconut milk, sugar) are added as separate items, and you can remove them. The calorie range widens when confidence is low.
- **Privacy.** Everything stays on the device. Photos are sent only to Claude for analysis. **Delete my data** removes meals, photos, plates, dishes and the API key.

## Known limits

- Portion size is estimated from the photo and the saved plate size. Depth sensing (LiDAR) would need a custom native module and isn't built in.
- "Get it nearby" opens your maps or delivery app rather than showing a list inside Food Lens. A list inside the app would need a paid places API.
- Sign-in and sync across devices are not built yet, because the data lives on one device. Export CSV makes a backup.
