# AI Use Log

## Session log 10/29

### 1. Code review of the user's files (several rounds)
- **After pulling `main`:** Compared the merge against the earlier commit. Found `OrderRepository` took a `Connection` while `App` passed a `DataSource`. Noted `Database`, `pom.xml` (Jackson and Hikari added), a new `Order` record, and the new CRUD controller, service and repository. Listed follow-ups: client-supplied `orderTotal`, no exception mapper, and the untouched old models. Dropped the CORS suggestion when told there is no frontend yet.
- **`OrderRepository`:** Found it never closed pooled connections, which would exhaust the pool after about 10 requests. Proposed try-with-resources, then a smaller change that keeps the existing structure (wrap each method body in `try (Connection conn = pool.getConnection())`). Verified the user's applied version.
- **Controller and `App` refactor:** Proposed moving route registration into `OrderController.registerRoutes`. Reviewed the user's version and found `delete("/orders{orderID}")` missing a slash and an unused import.
- **`pool == null` check:** Explained it can never be true because `Database` creates the pool in a static initializer, so a failure surfaces as `ExceptionInInitializerError`. Offered two fixes. The user applied the catch-based one. A second review found the message would print `null` (fixed by using `getCause()`) and the dead null check, which the user removed. Final `App` was verified.

### 2. Documentation
- **Prompt:** Add compile instructions and example Postman requests to the README, and record the assistant's output in `AI-USE.md`.
- **Output:** Appended "Back-End: Compile and Run" and "Example Postman Requests" sections to `README.md`, and wrote this file.

## Session log 11/12 – 11/19

### 1. Order flow redesign
- **Design:** Kept `Order` as the database row and response type. Added request types (`PlaceOrderRequest`, `OrderLine`) and the `PaymentType` and `OrderChannel` enums. Reduced `ComboType` to validation rules only.
- **`placeOrder`:** One transaction that inserts the order, details, combo details, total and ingredient stock.
- **Validation (service):** Payment method, non-empty lines, combo exists, item counts per combo, items active, a la carte rule, and customer, cashier and channel rules. Invalid input returns 400 through `IllegalArgumentException`.
- **Customer, cashier and channel:** Added `customer_id`, `cashier_id` and `order_channel` to `orders`.

### 2. Firebase authentication
- **Implemented (as code the user added):** `FirebaseSetup` (emulator or real credentials), `FirebaseAuthHelper` (token verification), `AccessControl` (a `beforeMatched` handler: public, token-only, profile lookup, role check, deny by default), `Access` and `UserRole` as route roles, role lists on every route, ownership rules (user routes and order reads), and `placeOrder` deriving customer, cashier and channel from the signed-in user.
- **Registration and sign-in flow:** The client signs up with Firebase, then `POST /users` creates the profile with `firebase_id` and `email` taken from the verified token. Sign-in is Firebase only, followed by `GET /users/me`.


## Session log 11/23

### 1. Frontend login and navigation
- **Prompts:**
    - Generate a login page to use as the homescreen for the frontend
    - Add an "I am a:" role dropdown on account creation
    - Add a top bar on every page showing the user's name with a sign-out that returns to the login page
- **Output:**
    - A login page at `/` handling sign in, register, and "finish your profile". It checks `GET /users/me`, sends each role to its screen, and shows the profile form on a 404.
    - A role dropdown whose value is sent as `userRole` in `POST /users`.
    - A shared layout (`UserLayout`) with the user's name and a sign-out button, wrapping the four role pages as one layout route, with height fixes so the bar does not cause scrolling.

### 2. Debugging a 403 on checkout
- **Prompt:** Checking out from /customer returns "403 Must be logged in" even though the profile exists
- **Output:**
    - The assistant traced the message to `AccessControl.java:39`, where `getUserByFirebaseId` finds no active row, and suggested comparing the uid and the `active` flag. It also confirmed which database the backend was connected to.
    - Decoding the token showed the real cause, which the user found: the dev shortcut in `getToken` signs out any account whose email differs from `VITE_DEV_CUSTOMER_EMAIL` and signs in as the dev account.
    - The fix was to sign in as a dev account only when nobody is signed in.

## Session log 11/29

### 1. User survey
- **Prompt:**
    - Lets say I designed a point of sales system that had customer, manager, kitchen, and cashier views. In the customer and cashier views, users can order meals. In the manager view, users can view reports and change prices. In kitchen view, users can see a list of inventory items. Write me a short survey that includes both Likert scale and open ended questions that each participant of the survey can do, using the following questions: \[attach large, overarching questions I want to ask\].

- **Output:**
    - The user survey

## Session log 12/3

### Reports Endpoint in Backend
- **Prompts:**
  - Port the sales, product usage, restock and X reports from Project 2 into the current framework
- **Output:**
  - Recommended a new `/reports` endpoint group, manager-only, where the backend calculates each report in SQL and query parameters filter it (date range, storage type).
  - Read the Project 2 report controllers and ported their queries into a `ReportsRepository`, `ReportsService` and `ReportsController`.


## Session log 12/4
- **Prompts:** 
    - Edit the cashier and customer order screens to match the database schema logically: a la carte allows adding only one of app entree or side, drink is only drink. Also make sure to handle adding more than one item of each entree to combos that support it.
- **Output:**
    - page updated with corrections.

## Session log 12/5
- **Prompts:** 
    - To the cashier view, can you add a cart that basically takes the items the users purchase and stores it in a menu that's like on top of the rest of the view, which can be collapsed. Also allow users to edit or remove the orders already in cart. Then, move the check out to the cart and add a add to cart to the ordering screen.
    - (This is kinda generalizing the whole conversation) Fix the manager view and debug the reports, restructure the UI, and change payment methods. Fix points based ordering in customer view to be dynamically done based on the price, and add a cart; also, change the drink animation to not include a plate.
- **Output:**
    - page updated with corrections.

## Session log 12/03 – 12/06
- **Prompts:**
  - Go over what translation needs to cover and the options for it
  - Go through setup step by step, then write the `t()` conversions into each page
  - Add a menu item from the manager view, with selection of the ingredients it is made of
  - Add the ability to restock inventory where adding quantity resets the expiry date
  - Create a step by step plan to redo translation to meet the spec "interfaces support translation into other languages via a third-party service"
- **Output:**
  - Compared static i18n, the Google Translate API, a hybrid approach and the website widget. The team chose static translation files with `react-i18next`.
  - **Setup:** installed `i18next`, `react-i18next` and the language detector, added `resolveJsonModule`, created `src/lib/i18n.ts` and `src/locales/en.json` / `es.json`, and added a `LanguageSwitcher` to the header and login page, with `<html lang>` kept in sync.
  - **Page conversions:** `UserLayout`, `Login`, `OrderScreen`, `CashierOrderScreen`, `Kitchen`, `Manager`, `ManagerReports`, `Profile`, `KeyboardShortcutsDialog`, `RequireRole`, `App` (browser tab titles) and `MealPreview` (screen-reader description).
  - **Database values:** menu items, ingredients and units are translated only when displayed, through `useMenuText` helpers that look up the English database name in `es.json` and fall back to the English name. Code logic (selections, cart, combo IDs, 3D models) still uses the English values.
  - **Other patterns:** plurals (`_one` / `_other`), interpolation for sentences with names or counts, Firebase errors translated by error code, and `i18n.t` instead of `t` inside data-loading effects so switching language doesn't refetch data.
  - **Other decisions:** no currency or time conversion, unit names stay singular, and keyboard key names stay in English.
  - A `CreateMenuItemRequest` and `RecipeIngredient` request model.
  - A transactional `insertMenuItem` that saves the item and its `menu_item_details` together and rolls back on any failure.
  - Validation in `MenuService`: required name, a 50-character limit, type, a non-negative charge, at least one ingredient listed once with a positive quantity, and no duplicate names.
  - an `AddMenuItemForm` component on the manager page with name, type and premium charge fields, plus an ingredient checklist with a quantity for each selected ingredient. All text is translated, including ingredient names and units, and new `menuTypes` / `addItem` keys were added to both JSON files.
  - `POST /ingredients/{id}/restock` (manager only) with a `RestockRequest`. A single `UPDATE` adds to the stock and sets `expiry_date = now() + shelf_life_days` (14 days if it isn't set), so an order placed at the same time isn't overwritten. It returns 400 for a quantity that isn't positive and 404 for an unknown ingredient.
  - a `RestockInventory` card on the manager page listing each ingredient with its storage type, stock, low-stock badge, minimum and expiry, and an amount field and Restock button per row. The row updates from the server's response, messages appear inside the card, and new `restockInventory` keys were added to both JSON files.
  - the API key is read with `Database.setting` (env variable `GOOGLE_TRANSLATE_API_KEY` or `translateApiKey` in `db.properties`). A `translations` cache table has a composite primary key `(source_text, target_lang)`. `TranslationRepository` does batched lookups and inserts. `TranslationService` sends only uncached text to Google in chunks, validates the language against Google's list, and caps each request at 1,000 texts and 50,000 characters. `TranslationController` adds public `GET /translate/languages` and `POST /translate`, returning 400 for bad input, 502 when Google fails, and 503 when no key is configured.
  - a custom i18next plugin translates `en.json` through the backend and caches it in localStorage, invalidated when `en.json` changes. Placeholders and `<strong>` tags are protected, extra periods added by the service are removed, and `_other` plurals are copied to the extra plural forms other languages use. Deleted `es.json`. The language switcher lists every supported language by its own name, removes duplicate codes, waits for the choice to settle before translating, and shows loading and error states. Database names (menu items, ingredients, units) are translated on demand in batches, so new menu items no longer stay in English. Added `<html dir>` for right-to-left languages and a `Suspense` loading screen.