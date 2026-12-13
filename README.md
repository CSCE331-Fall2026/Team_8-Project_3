# Team 8 — Panda Express POS Web App

Team 8's website project for Panda Express targeted towards the public. Using our previous service, we will be making a website for costumers to purchase items on their own.

## Live Links
- **Deployed app:** https://team-8-project-3-1.onrender.com
- **Documentation:** [Javadocs](https://csce331-fall2026.github.io/Team_8-Project_3/)
- **Project board (backlog + burn-up):** [GitHub Projects URL](https://github.com/orgs/CSCE331-Fall2026/projects/14)

## Roles
| Name | Role |
|------|------|
| Vish | Project Manager & Full-stack |
| Brandon | Front-end Lead |
| Will | Front-end Lead |
| Tyler | Back-end Lead |
| Arnav | Back-end Lead |

## Novel Feature
**What it is:** Customers earn 1 point per dollar spent, rounding up to the next dollar. Every 10 points provide a $1 discount on menu items.

**Motivation:** It serves both the user and the manager because it allows users who buy from our store more often to get what they need

## Tech Stack
- **Front-end:** Software used for implementation:  React + Typescript, software used for design: Figma, Claude Design
- **Back-end:** Java/JDBC, Javalin
- **Database:** PostgreSQL on GCP CloudSQL
- **Hosting service:** Render (backend Web Service + frontend Static Site)
- **Authentication:** Firebase
- **Translation:** Google Cloud Translation API, called through the backend

## Screenshots

### Customer ordering flow

The full customer journey — pick a size, pick a side, pick an entree, review, and check out — with the 3D meal preview building the meal as you go.

![Customer ordering flow: choosing a bowl, adding chow mein and Beijing Beef, reviewing the order, and placing it](docs/screenshots/customer-order-flow.gif)

### 3D meal preview

Every ingredient is procedurally generated in three.js and dropped into the container with simulated gravity, so the preview shows exactly what the customer built. Drag to rotate.

![Chow mein noodles pouring into a bowl, then Beijing Beef dropping on top of them](docs/screenshots/meal-preview-3d.gif)

| Chow mein pouring in | Beijing Beef landing on top |
|---|---|
| ![Noodles falling into an empty bowl](docs/screenshots/meal-preview-pour.png) | ![Beef pieces dropping onto a bowl of noodles](docs/screenshots/meal-preview-entree.png) |

### Screens

| Screen | Preview |
|--------|---------|
| Sign in | ![Sign-in screen](docs/screenshots/01-login.png) |
| Choose a size | ![Size selection listing Bowl, Plate, Bigger Plate, Single Item and Drink/App with prices](docs/screenshots/04-customer-choose-size.png) |
| Choose a side | ![Side selection with the empty bowl in the preview](docs/screenshots/05-customer-choose-side.png) |
| Choose an entree | ![Entree selection with chow mein already in the bowl](docs/screenshots/06-customer-choose-entree.png) |
| Review & checkout | ![Order review showing the finished meal, rewards balance and total](docs/screenshots/07-customer-review.png) |
| Order placed | ![Order Placed confirmation toast and a reset order screen](docs/screenshots/order-placed.png) |
| Profile & rewards | ![Profile page showing the rewards points balance and its dollar value](docs/screenshots/08-profile.png) |

Additional stills: [create account](docs/screenshots/02-register.png).

## Style Guide

| Language | Guidelines |
|------|------|
| Python | <ul><li>Snake case and capitalized global variables</li><li>Key value pairs on separate lines when block defined</li><li>Two lines between every function, one between variables</li><li>Global variables all stay at the top</li><li>Four spaces of indent to divide groups (i.e. if statements, while statements, functions)</li></ul> |
| Java | <ul><li>Two space indent when using a new group (i.e. if statements, while statements, functions)</li><li>One line between every function</li><li>Comments in important spots or inline comments only.</li></ul> |
| SQL | <ul><li>All lower case and snake case for fields and entity names</li><li>Line break, indentation, and trailing comma for select statements with > 2 values</li></ul> |
| FXML | <ul><li>Two space indent before in every group (i.e. \<menus\>, \<items\>)</li><li>No lines of space between lines of code.</li><li>One line of space between imports, as well as another line for fxml version </li></ul>|

# User Guide

## Frontend: Compile and run

``cd src/frontend``

``npm install``

Create `src/frontend/.env.local` with the Firebase web app configuration. The first three Firebase values are required by the frontend; the remaining values are only needed when developing with the local Auth emulator.

```dotenv
VITE_API_URL=http://localhost:8080
VITE_FIREBASE_API_KEY=<firebase-web-api-key>
VITE_FIREBASE_AUTH_DOMAIN=<firebase-project-id>.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=<firebase-project-id>

VITE_USE_AUTH_EMULATOR=true
VITE_DEV_PASSWORD=password123
VITE_DEV_CUSTOMER_EMAIL=customer@example.com
VITE_DEV_CASHIER_EMAIL=cashier@example.com
VITE_DEV_MANAGER_EMAIL=manager@example.com
VITE_DEV_KITCHEN_EMAIL=kitchen@example.com
```

For a deployed build, set `VITE_FIREBASE_*` and the deployed backend URL in the frontend hosting environment. Set `VITE_USE_AUTH_EMULATOR` to `false` (or omit it) and do not set the `VITE_DEV_*` variables in production.

``npm run dev``

The frontend calls the backend at `http://localhost:8080` unless `VITE_API_URL` is set when building.


## Back-End: Compile and Run
The back end lives in `src/backend` (Java 25, Maven, Javalin on port 8080).

### Setup
1. Install JDK 25.
2. Copy `src/backend/db.properties.example` to `src/backend/db.properties` and fill in the credentials. The URL must be a JDBC URL (`jdbc:postgresql://<host>:5432/<db>`). `db.properties` is gitignored, so do not commit it.
3. Create `src/backend/.env` (also gitignored) with the local Firebase settings:
   FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099
   FIREBASE_PROJECT_ID=team8project3-2f2ac

Instead of `db.properties`, you can set the `DB_URL`, `DB_USER` and `DB_PASSWORD` environment variables, which take priority. The backend also reads `PORT` (default `8080`) and `CORS_ORIGINS`, a comma-separated list of frontend origins allowed in addition to `http://localhost:5173`. `IMAGE_BASE_URL` sets where menu and combo images are served from and defaults to `https://storage.googleapis.com/team8project3`. `GOOGLE_TRANSLATE_API_KEY` (or `translateApiKey` in `db.properties`) is the translation service key; see [Translation](#translation). The backend starts without it, but every language except English fails to load.

### Translation
Interfaces are translated by a third-party service, Google Cloud Translation. `src/frontend/src/locales/en.json` is the only hand-written language file; every other language is translated from it at runtime.

**How it works:**
- The language switcher lists every language the service supports (`GET /translate/languages`), each shown in its own language.
- Choosing a language sends all of `en.json` to `POST /translate` in one request. The frontend keeps the result in localStorage and reuses it until `en.json` changes.
- Text from the database (menu item, ingredient and unit names) is translated the same way, in batches, when it is first shown. New menu items need no extra work.
- The backend checks the `translations` table first and sends only text it hasn't seen before to Google, then saves the results. Each English string is paid for once per language. To fix a bad translation, `UPDATE` its row; Google is never asked about that text again.
- `{{placeholders}}` and `<strong>` tags are protected so the service doesn't translate them. Code logic (cart, combo IDs, 3D recipes) always uses the English names.

**Setup:**
1. In the Google Cloud console, enable **Cloud Translation API** (APIs & Services > Library).
2. Create an API key (APIs & Services > Credentials > Create credentials > API key). Under API restrictions, restrict it to Cloud Translation API.
3. Add `translateApiKey=<key>` to `src/backend/db.properties`, or set `GOOGLE_TRANSLATE_API_KEY`.
4. For an existing database, create the cache table once (it is also in `scripts/create_tables.sql`). It starts empty and fills itself:
   ```sql
   CREATE TABLE translations (
       source_text TEXT NOT NULL,
       target_lang VARCHAR(10) NOT NULL,
       translated TEXT NOT NULL,
       PRIMARY KEY (source_text, target_lang)
   );
   ```

**Cost:** the first 500,000 characters a month are free. All of `en.json` is about 11,000 characters per language, and the cache means each string is only sent once. To make sure nothing is ever charged, lower the **v2 and v3 general model characters per day** quota (Cloud Translation API > Quotas & system limits), for example to 50,000. Because the translation routes are public (the login page needs them), each request is also capped at 1,000 texts and 50,000 characters.

### Running the Firebase emulator
**Terminal 1: Firebase Auth emulator.** Leave it running.
```bash
firebase emulators:start --project team8project3-2f2ac
```
(Install the CLI with npm install -g firebase-tools)

**The emulator keeps accounts in memory only. Restarting it deletes every test account.
This also causes it to desync from the database. Use the school database instead of CloudSQL database for testing.

### Run from the terminal
**Terminal 2: Backend App
Requires JDK 25 and Maven. Then from `src/backend`:
```bash
mvn compile
mvn exec:java "-Dexec.mainClass=App"
```
Install Maven with:
- **macOS:** `brew install maven`
- **Windows:** `choco install maven` or `scoop install maven`. Apache Maven is not currently available through `winget`. Open a new terminal after installation so `mvn` is on your `PATH`.
- **Any OS:** download from https://maven.apache.org/download.cgi and add its `bin` folder to `PATH`

On Windows, check your setup with `java -version` and `mvn -version`. If `mvn` is not recognized, `JAVA_HOME` must point to the JDK 25 folder and Maven's `bin` folder must be on `PATH`.

A successful start prints Javalin's startup output. If the database connection fails, the app prints `Error connecting to database: ...` and exits.

## Deploying to Render
Before deploying the rewards update to an existing database, run `src/backend/scripts/rewards_points_v2.sql` once. It resets existing rewards balances, updates redemption costs, and sets the A la carte price used by order checkout. Do not rerun it after customers start earning new points.

**Backend:** New > Web Service, Language **Docker**, Root Directory `src/backend` (it contains the `Dockerfile`). In Environment, set `DB_URL` (add `?sslmode=require` if the database requires SSL), `DB_USER`, `DB_PASSWORD`, `GOOGLE_TRANSLATE_API_KEY`, and `CORS_ORIGINS` set to the frontend's `https://….onrender.com` URL. Render supplies `PORT`.

**Frontend:** New > Static Site, Root Directory `src/frontend`, Build Command `npm install && npm run build`, Publish Directory `dist`. Set the environment variable `VITE_API_URL` to the backend's `https://….onrender.com` URL. Under Redirects/Rewrites, add a rewrite from `/*` to `/index.html` so routes like `/cashier` work on refresh.

## Testing the Back End with Postman

Base URL: http://localhost:8080. For requests with a body, choose Body > raw > JSON.

1. Get a token (emulator)

POST http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake
```json
{ 
    "email": "testuser@example.com", 
    "password": "password123", 
    "returnSecureToken": true 
}
```

Copy idToken from the response. To sign in again later, use accounts:signInWithPassword with the same body. Tokens expire after one hour.

For every backend request below, open the Authorization tab, choose Bearer Token and paste the token.

2. Create the profile

POST /users (token required):
```json
{
  "firstName": "Test", 
  "lastName": "Customer", 
  "phoneNumber": "9795551234", 
  "userRole": "customer"
}
```

The email and Firebase id come from the token, not the body. Expected: 201. Repeating it returns 409. GET /users/me returns the signed-in user's profile, or 404 if no profile exists yet.

For testing, create one account per role (customer, cashier, manager, kitchen). Each needs its own email and its own token. The role in the body is currently trusted, to make testing easier.

3. Place an order

POST /orders (token required, role: cashier, manager or customer):
```json
{
  "paymentMethod": "credit_card",
  "lines": [
    { "comboId": 1, "quantity": 1, "menuItemIds": [13, 1] }
  ]
}
```

This orders a Bowl with Chow Mein and Orange Chicken (IDs from the seed data). Who is ordering comes from the token, not the body: a customer token creates an `online` order for that customer, and a cashier or manager token creates an `in_store` order with that user as the cashier. Any `cashierId` or `channel` in the body is ignored. A cashier or manager may also add `"customerId": 3` to attach the customer being served, or leave it out for a guest order.

Bad order (a Plate with only one entree), expected 400 `Plate requires 2 entree(s)`:
```json
{
  "paymentMethod": "cash",
  "lines": [
    { "comboId": 2, "menuItemIds": [13, 1] }
  ]
}
```

4. Get the order

GET /orders/{orderId}, using the `orderId` from the response above:
- With the same token (or any cashier, manager or kitchen token): 200 with the order.
- With a different customer's token: 404, so customers cannot see other people's orders.
- With no token: 401.

GET /orders?n=5 returns the five most recent orders. Expected: 200 with a cashier, manager or kitchen token, and 403 with a customer token.

5. Add a menu item

POST /menu (token required, role: manager):
```json
{
  "menuItemName": "Mango Chicken",
  "menuItemType": "ENTREE",
  "premiumCharge": 0,
  "ingredients": [
    { "ingredientId": 3, "quantity": 1 },
    { "ingredientId": 12, "quantity": 0.5 }
  ]
}
```

The item and its recipe (`menu_item_details`) are saved together in one transaction, so an ingredient that does not exist fails the whole request and nothing is created. `menuItemType` is one of `ENTREE`, `SIDE`, `APPETIZER` or `DRINK`. `ingredients` must list at least one ingredient, each once, with a quantity per serving greater than 0. The premium reward cost is calculated by the server (10 points per dollar of premium charge). Expected: 201 with the new item. 400 for a missing name, a name already on the menu (case-insensitive, since the frontend matches items and translations by name), a negative premium charge, an empty or duplicated ingredient list, or an unknown ingredient id.

New items have no image (`imageUrl: null`). Their names are translated automatically by the translation service like the rest of the menu.

6. Restock an ingredient

POST /ingredients/{ingredientId}/restock (token required, role: manager):
```json
{ "quantity": 25 }
```

Adds `quantity` to the current stock and sets the expiry date to today plus the ingredient's `shelf_life_days` (14 if it is not set). The update happens in one statement, so an order placed at the same time is not overwritten. Expected: 200 with the updated ingredient, 400 if `quantity` is missing or not greater than 0, and 404 for an unknown ingredient.

7. Get your own order history

GET /orders/mine?n=20 (token required, role: customer)

Returns the signed-in customer's orders, newest first. `n` defaults to 20 and must be between 1 and 100. Each order includes its lines, with the items in each line repeated once per serving:
```json
[
    {
        "orderId": 1234,
        "createdAt": "2026-12-05 14:03:22.123-06",
        "orderStatus": "paid",
        "orderTotal": 12.5,
        "rewardsEarned": 13,
        "rewardsSpent": 0,
        "lines": [
            { "comboName": "Plate", "quantity": 1, "paidWithRewards": false, "items": ["Orange Chicken", "Beijing Beef", "Chow Mein"] }
        ]
    }
]
```

Expected: 200 (an empty list if the customer has no orders), 400 if `n` is out of range, and 403 for any role other than customer.

8. Translate text

POST /translate (no token):
```json
{ "target": "es", "texts": ["Add to cart", "Order #<span translate=\"no\">{{id}}</span>"] }
```

Texts are HTML, and the translations come back in the same order: `{ "translations": ["Añadir a la cesta", "Pedido n.º <span translate=\"no\">{{id}}</span>"] }`. Text inside `<span translate="no">` is left unchanged. `target` must be a code from `GET /translate/languages`, which returns `[{ "code": "es", "name": "Spanish" }, …]`. Expected: 200, 400 for an unsupported language or more than 1,000 texts or 50,000 characters, 502 if Google returns an error, and 503 if the API key is not configured.

## Current Route RBAC Scheme:
| Area | Allowed |
|------|---------|
| `GET /menu` | everyone, no token |
| Menu `POST` (item with recipe), `PUT`, `DELETE` | manager |
| `GET /combos`, `GET /combos/{id}` | everyone, no token |
| `PATCH /combos/{id}` | manager |
| Ingredients, read | manager, cashier, kitchen |
| Ingredients, write | manager |
| `POST /ingredients/{id}/restock` | manager |
| `GET /reports/sales`, `/reports/product-usage`, `/reports/restock`, `/reports/x` | manager |
| `POST /orders` | manager, cashier, customer |
| `GET /orders?n=10` | manager, cashier, kitchen |
| `GET /orders/mine` | customer (their own orders only) |
| `GET /orders/{id}` | any role (a customer only their own) |
| Order `PUT`, `DELETE` | manager |
| `GET`, `PUT`, `DELETE /users/{id}` | any role on yourself, a manager on anyone |
| `GET /translate/languages`, `POST /translate` | everyone, no token |

## Accessibility Summary (WCAG 2.2 Level AA)

The frontend (`src/frontend`) was audited and updated to meet **WCAG 2.2 Level AA** and the **WebAIM WCAG 2 Checklist** (see [`docs/accessibility-report.md`](docs/accessibility-report.md) for the full breakdown):

- **High-Contrast Colors & Non-Color Cues (`index.css`, `button.tsx`, `Navbar.tsx`)**: Preserved the Panda Express warm theme while tuning text (`#1c1714`, `#4d453d`), primary red (`#b81d13`, 6.52:1 on white), destructive (`#b91c1c`), input borders (`#6b635a`, 5.90:1), and keyboard focus rings (`3px` `#1d4ed8`, 6.70:1) to meet ≥ 4.5:1 text and ≥ 3:1 control contrast. Added permanent link underlines, solid button hover states, and icon + text indicators (`Selected`, `Editing`, `Low stock`, `(Low)`, `Error:`, progress text) so no state relies on color alone.
- **Accessible Typography & Target Sizes (`package.json`, `index.css`, `button.tsx`, `checkbox.tsx`)**: Switched to bundled **Roboto** (`@fontsource/roboto`, weights 400–700) with `Verdana, Arial, sans-serif` fallbacks, `16px` base body text (`leading-relaxed`), minimum `14px` (`text-sm`) secondary/chart labels, and enlarged touch/click targets (`min-h-10`/`min-h-11`).
- **Non-Text Content, 3D Preview & Charts (`MealPreview.tsx`, `ManagerReports.tsx`)**: Added dynamic screen-reader descriptions (`role="img"`, `aria-label`) and keyboard/button rotation & pause controls (`←`/`→`/`Space`/`P`) to the Three.js 3D meal preview (respecting `prefers-reduced-motion`, including the drink-pouring animation). Added visible bar counts, `14px` axis labels, dynamic `aria-label` summaries, and screen-reader `<table>` alternatives for the Manager Sales Report and X-Report SVG charts, plus `aria-hidden="true"` on decorative icons/swatches.
- **Semantic Structure, Landmarks & Forms (`App.tsx`, `UserLayout.tsx`, `CollapsibleCard.tsx`, `card.tsx`, `RequireRole.tsx`, `Login.tsx`, `Kitchen.tsx`, `Manager.tsx`, `Profile.tsx`)**: Added skip-to-main-content links, single `<main id="main-content">` landmarks, `<nav aria-label="Primary navigation">`, dynamic route-specific page titles, strict `h1` → `h2` → `h3` → `h4` heading hierarchies (including WAI-ARIA disclosure headings in `CollapsibleCard`), explicit `<label htmlFor>` / `autoComplete` / `aria-invalid` form semantics, table `<caption>` and `<th scope="col">`, and `role="alert"` / `role="status"` live regions.
- **Mouse-Free Keyboard Navigation (`KeyboardShortcutsDialog.tsx`, `shortcuts.ts`, `OrderScreen.tsx`, `CashierOrderScreen.tsx`)**: Added WCAG 2.1.4-compliant `Alt`-modifier shortcuts across all screens (global `Alt+H`/`Alt+P`/`Alt+M`/`Alt+/` or `?`, Customer `Alt+1..9` & `Alt+Shift+1..9`, `Alt+N`/`Alt+B`/`Alt+O`/`Alt+A`/`Alt+C`, Cashier `Alt+1..5`/`Alt+A`/`Alt+C`/`Alt+X`, Kitchen/Manager `Alt+R`, Profile `Alt+E`, and `Esc`), step-heading focus management, valid `aria-pressed` option toggles (`MenuOptionButton`) replacing nested checkbox-in-button controls, and a focus-trapped Keyboard Shortcuts help modal.

