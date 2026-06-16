# MyDietaLight - Agents Map

Questo documento mappa i diversi agenti (componenti, servizi) della applicazione MyDietaLight e le loro responsabilità, aggiornato allo stato attuale del progetto.

## 🏗️ Architettura Generale

```
┌─────────────────────────────────────────────────────────┐
│                     APP (Angular 17)                     │
│       MealPlanService / AuthService / Firestore          │
└─────────────────────────────────────────────────────────┘
            ↑                   ↑                   ↑
    ┌───────────────┐   ┌─────────────┐   ┌───────────────┐
    │  Components   │   │  Services   │   │    Models     │
    └───────────────┘   └─────────────┘   └───────────────┘
            ↑                   ↑
    ┌───────────────┐   ┌─────────────┐
    │   Firebase    │   │ Open Food    │
    │ Auth + DB     │   │ Facts API    │
    └───────────────┘   └─────────────┘
```

### Tech Stack
- **Angular 17.3.x** con standalone components
- **TypeScript 5.4.x** strict mode
- **SCSS** per styling (con CSS variables per dark mode automatico)
- **RxJS 7.8.x** per state management reattivo
- **HttpClient** per chiamate API
- **localStorage** per persistenza locale
- **Firebase Auth** per autenticazione utenti ✅
- **AngularFire** per integrazione Firebase ✅
- **Firebase Firestore** per persistenza cloud (da implementare)
- **Open Food Facts API** per dati nutrizionali
- **Groq AI API** per assistente nutrizionale (fallback)
- **OpenRouter API** per assistente nutrizionale (provider aggiuntivo)
- **Netlify** per hosting e deploy ✅

### Deploy Netlify
- **Build command**: `node scripts/set-env.js && ng build`
- **Publish directory**: `dist/dietalight/browser`
- **Environment variables**: `FIREBASE_API_KEY`, `FIREBASE_AUTH_DOMAIN`, `FIREBASE_PROJECT_ID`, `FIREBASE_STORAGE_BUCKET`, `FIREBASE_MESSAGING_SENDER_ID`, `FIREBASE_APP_ID`
- Lo script `scripts/set-env.js` genera `environment.ts` e `environment.prod.ts` dalle env vars prima del build

---

## 📊 MODELS (TypeScript)

**File**: `src/app/models/meal-plan.model.ts`

```typescript
type Day = 'Lunedì' | 'Martedì' | 'Mercoledì' | 'Giovedì' | 'Venerdì' | 'Sabato' | 'Domenica';

interface FoodItem {
  id: string;
  name: string;
  energy_kcal: number;
  carbohydrates_g: number;
  proteins_g: number;
  fat_g: number;
  fiber_g?: number;
  salt_g?: number;
  barcode?: string;
}

interface Meal {
  id: string;
  category: string;
  foodItem: FoodItem;
  quantity: number;
  unit: 'g' | 'ml';
  timestamp?: Date;
}

interface NutritionTotals {
  calories: number;
  carbs: number;
  proteins: number;
  fat: number;
}

interface DayPlan {
  meals: Meal[];
  totals: NutritionTotals;
}

type MealPlan = Record<Day, DayPlan>;
```

**Modello Progressi**:
```typescript
interface ProgressEntry {
  id: string;
  date: string;
  weight_kg: number;
  body_fat_pct?: number;
  muscle_mass_kg?: number;
  waist_cm?: number;
  chest_cm?: number;
  arms_cm?: number;
  thighs_cm?: number;
  neck_cm?: number;
  hydration_ml?: number;
  calories_consumed?: number;
  notes?: string;
}

interface ProgressGoal {
  target_weight_kg: number;
  target_body_fat_pct?: number;
  target_date: string;
}
```

**Modello Ricette** ✅:
```typescript
interface Recipe {
  id: string;
  name: string;
  description: string;
  category: 'Colazione' | 'Pranzo' | 'Cena' | 'Spuntino';
  ingredients: RecipeIngredient[];
  instructions: string[];
  isAI: boolean;
  isPublic: boolean;
  userId: string;
  createdAt: string;
}

interface RecipeIngredient {
  foodItem: FoodItem;
  quantity: number;
}

interface MealTemplate {
  id: string;
  name: string;
  category: 'Colazione' | 'Pranzo' | 'Cena' | 'Spuntino';
  meals: Meal[];
  userId: string;
  isPublic: boolean;
}
```

**Modello Profilo Dieta** ✅:
```typescript
interface DietProfile {
  id: string;
  userId: string;
  age: number;
  gender: 'maschio' | 'femmina' | 'altro';
  weight_kg: number;
  height_cm: number;
  activity_level: 'sedentario' | 'leggero' | 'moderato' | 'attivo' | 'molto_attivo';
  goal: 'dimagrire' | 'mantenere' | 'aumentare_muscolo' | 'ricomposizione';
  diet_type: 'onnivora' | 'vegetariana' | 'vegana' | 'cheto' | 'paleo' | 'mediterranea';
  allergies: string[];
  meals_per_day: 3 | 4 | 5;
  target_calories?: number;
  target_weight_kg?: number;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}
```

---

## 🔧 SERVICES (Business Logic Layer)

### MealPlanService
- **File**: `src/app/services/meal-plan.service.ts`
- **Scopo**: Stato globale del piano settimanale (singleton)
- **Provided in**: root
- **State**:
  ```typescript
  private mealPlan$: BehaviorSubject<MealPlan>
  selectedDay$: BehaviorSubject<Day | null>
  ```
- **Metodi**:
  - `getPlan()`: Observable<MealPlan>
  - `getDayMeals(day)`: Observable<Meal[]>
  - `getDayTotals(day)`: Observable<NutritionTotals>
  - `addMeal(day, meal)`: aggiungere pasto e salvare
  - `removeMeal(day, mealId)`: rimuovere pasto e salvare
  - `updateMealQuantity(day, mealId, quantity)`: modificare quantità e salvare
  - `toggleMealUnit(day, mealId)`: toggle unità g/ml
  - `selectDay(day)`: cambiare giorno selezionato
  - `resetPlan()`: azzerare piano
  - `update()`: aggiorna BehaviorSubject + salva
- **Nota**: Carica da localStorage o Firestore se l'utente è autenticato

### NutritionService
- **File**: `src/app/services/nutrition.service.ts`
- **Scopo**: Calcoli di macro e calorie
- **Metodi**:
  - `calculateTotals(meals: Meal[]): NutritionTotals`

### MealPlanPersistenceService
- **File**: `src/app/services/meal-plan-persistence.service.ts`
- **Scopo**: Gestire persistenza localStorage e Firestore
- **Key localStorage**: `'dietalight_mealplan'`
- **Metodi**:
  - `saveMealPlan(plan)`: void — salva su localStorage (e Firestore se autenticato)
  - `loadMealPlan()`: MealPlan | null — carica da Firestore se autenticato, fallback localStorage
  - `clearMealPlan()`: void
  - `syncToCloud(uid)`: Promise<void> — sincronizza localStorage → Firestore
  - `syncFromCloud(uid)`: Promise<MealPlan | null> — carica da Firestore

### FoodSearchService
- **File**: `src/app/services/food-search.service.ts`
- **Scopo**: Gestire ricerca cibi con debounce tramite RxJS

### AiService
- **File**: `src/app/services/ai.service.ts`
- **Scopo**: Wrapper multi-provider AI (Groq + OpenRouter) con fallback automatico e retry su 429
- **Config**: providers salvati in localStorage (`dietalight_ai_providers`)
- **Configurazione**: accessibile dalla pagina Impostazioni (/settings)
- **Metodi**:
  - `chat(messages, foodContext?)`: Observable<string>
  - `generateNutritionAdvice(query, foods)`: Observable<string>
  - `buildFoodContext(foods)`: string
  - `getProviders()`: ProviderConfig[]
  - `updateProvider(id, config)`: aggiorna singolo provider
  - `isConfigured()`: boolean
  - `generateMealPlan(profile, macros)`: Observable<string>
- **Retry**: Su errore 429, ritenta fino a 2 volte con backoff (5s, 15s) prima di passare al provider successivo

### AuthService ✅
- **File**: `src/app/services/auth.service.ts`
- **Scopo**: Gestire autenticazione Firebase
- **Dipendenze**: @angular/fire/auth
- **State**:
  ```typescript
  currentUser$: Observable<AppUser | null>
  isLoggedIn$: Observable<boolean>
  ```
- **Metodi**:
  - `login(email, password)`: Promise<AppUser>
  - `register(email, password, displayName?)`: Promise<AppUser>
  - `loginWithGoogle()`: Promise<AppUser>
  - `logout()`: Promise<void>
  - `currentUser`: AppUser | null

### ProgressService ✅
- **File**: `src/app/services/progress.service.ts`
- **Scopo**: Gestire tracking progressi (peso, massa grassa, muscolare, obiettivi)
- **Keys localStorage**: `dietalight_progress_entries`, `dietalight_progress_goal`
- **Metodi**:
  - `addEntry(entry)`: aggiungere misurazione
  - `updateEntry(id, updates)`: modificare misurazione
  - `deleteEntry(id)`: eliminare misurazione
  - `setGoal(goal)`: impostare obiettivo peso
  - `clearGoal()`: rimuovere obiettivo
  - `getWeightProgress()`: array peso per grafico
  - `getBodyFatProgress()`: array grasso corporeo per grafico
  - `getLatestEntry()`: ultima misurazione
  - `getWeightChange()`: variazione peso tra ultima e penultima
  - `getDaysRemaining()`: giorni rimanenti all'obiettivo
  - `getGoalWeightDiff()`: differenza peso attuale vs obiettivo

### RecipeService ✅
- **File**: `src/app/services/recipe.service.ts`
- **Scopo**: Gestire CRUD ricette e template pasti con persistenza localStorage
- **Keys localStorage**: `dietalight_recipes`, `dietalight_meal_templates`
- **Metodi**:
  - `getRecipes()`: Observable<Recipe[]>
  - `getRecipesByCategory(category)`: Observable<Recipe[]>
  - `getRecipeById(id)`: Recipe | undefined
  - `addRecipe(recipe)`: aggiungere ricetta e salvare
  - `updateRecipe(id, updates)`: modificare ricetta e salvare
  - `deleteRecipe(id)`: eliminare ricetta
  - `getTemplates()`: Observable<MealTemplate[]>
  - `addTemplate(template)`: aggiungere template e salvare
  - `deleteTemplate(id)`: eliminare template
  - `recipeToMeals(recipe, day, category)`: convertire ricetta in Meal[] per il piano

---

## 📦 COMPONENTS (UI Layer)

### AppComponent
- **File**: `src/app/app.component.ts/html/scss`
- **Responsabilità**: Root component, layout condizionale (auth vs app), hamburger menu mobile
- **State**: `isLoggedIn: boolean`, `authReady: boolean`, `isMobileMenuOpen: boolean`
- **Logica**:
  - Subscribe a `AuthService.isLoggedIn$` per mostrare/nascondere layout
  - Subscribe a `AuthService.authReady$` per prevenire flash UI su logout
  - Se autenticato: sidebar + topbar + router-outlet (pagine app)
  - Se non autenticato: solo router-outlet (pagine auth)
  - Chatbot visibile solo se autenticato e authReady
  - Dark mode toggle da TopBar
  - Hamburger menu: `toggleMobileMenu()`, `closeMobileMenu()`, `@HostListener('window:resize')` chiude menu su desktop
  - Overlay scuro che chiude sidebar su mobile click

### SidebarComponent
- **File**: `src/app/components/sidebar/sidebar.component.ts/html/scss`
- **Responsabilità**: Navigazione laterale, supporto mobile overlay
- **Nav items**: Dashboard (/), I Miei Pasti (/meals), Progressi (/progress), Ricette (/recipes), Impostazioni (/settings)
- **Output**: `newPlan` → reset piano, `navClick` → chiude menu mobile su navigazione
- **Mobile**: `transform: translateX(-100%)` di default su ≤768px, `.mobile-open` mostra con slide-in
- **Bottone "+ Nuovo Piano"** → emette `newPlan` + `navClick`

### TopBarComponent
- **File**: `src/app/components/top-bar/top-bar.component.ts/html/scss`
- **Responsabilità**: Header con dropdown account, hamburger menu mobile, ricerca alimenti
- **Output**: `darkModeToggle`, `menuToggle` → apre sidebar mobile
- **Logica**:
  - Hamburger button visibile solo su mobile (≤768px)
  - Ricerca alimenti con dropdown, confronto alimenti
  - Mostra avatar con iniziali utente se autenticato, altrimenti "Accedi"
  - Dropdown con info utente, profilo/impostazioni (→ /settings), dark mode toggle, logout
  - Logout naviga a /login
  - Mobile: search dropdown full-width, responsive dropdown menu

### DashboardComponent
- **File**: `src/app/components/dashboard/dashboard.component.ts/html/scss`
- **Stili**: CSS variables per dark mode automatico

### MyMealsComponent
- **File**: `src/app/components/my-meals/my-meals.component.ts/html/scss`
- **Stili**: CSS variables per dark mode automatico
- **Funzionalità**: Export PDF con jsPDF, toggle unità g/ml

### AiChatbotComponent
- **File**: `src/app/components/ai-chatbot/ai-chatbot.component.ts/html/scss`
- **Responsabilità**: Chatbot assistente nutrizionale
- **Nota**: Il pulsante ⚙️ ora naviga alla pagina Impostazioni (/settings) invece del pannello inline
- **Mobile**: Su schermi ≤480px espande a larghezza piena e 70vh altezza
- **Stili**: CSS variables per dark mode automatico

### SettingsPageComponent ✅
- **File**: `src/app/pages/settings/settings-page.component.ts/html/scss`
- **Responsabilità**: Pagina impostazioni completa
- **Contenuto**:
  - Account: avatar, nome, email, logout
  - Aspetto: toggle dark mode con switch
  - Assistente AI: configurazione provider Groq e OpenRouter con toggle mostra/nascondi API key
  - Spiegazione funzionamento provider, link per ottenere le key
  - Gestione dati: esporta piano (JSON), reset piano
- **Routing**: /settings (protetto da authGuard)

### LoginPageComponent ✅
- **File**: `src/app/pages/auth/login-page.component.ts/html/scss`
- **Responsabilità**: Login con email/password e Google
- **Routing**: /login (protetto da publicGuard)
- **Gestione errori**: messaggi in italiano per tutti i codici Firebase Auth

### RegisterPageComponent ✅
- **File**: `src/app/pages/auth/register-page.component.ts/html/scss`
- **Responsabilità**: Registrazione con nome, email, password, conferma password
- **Routing**: /register (protetto da publicGuard)

### ProgressPageComponent ✅
- **File**: `src/app/pages/progress/progress-page.component.ts/html/scss`
- **Responsabilità**: Pagina progressi completa con tracking peso, composizione corporea e obiettivi
- **Contenuto**:
  - Stats cards: peso attuale, variazione, obiettivo, giorni rimanenti
  - Grafico andamento peso SVG con linea obiettivo tratteggiata
  - Tabella storico misurazioni con edit/elimina
  - Form aggiunta misurazione (peso, grasso corporeo, massa muscolare, note, data)
  - Impostazione obiettivo (peso target, grasso corporeo target, data)
  - Persistenza localStorage
- **Routing**: /progress (protetto da authGuard)

### RecipesPageComponent ✅
- **File**: `src/app/pages/recipes/recipes-page.component.ts/html/scss`
- **Responsabilità**: Pagina ricette completa con creazione, generazione AI e template
- **Contenuto**:
  - Tab "Le Mie Ricette": CRUD ricette con ingredienti Open Food Facts e istruzioni
  - Tab "Genera con AI": generazione ricette bilanciate tramite AiService con prompt strutturato JSON
  - Tab "Template Pasti": salvataggio e riuso di template da ricette esistenti
  - Modale "Applica al Piano": selezione giorno e categoria per aggiungere ricetta/template al piano settimanale
  - Form creazione ricetta con ricerca ingredienti in tempo reale (Open Food Facts)
  - Calcolo automatico calorie e macronutrienti per ricetta
  - Persistenza localStorage tramite RecipeService
- **Routing**: /recipes (protetto da authGuard)

---

## 🔐 GUARDS

### authGuard ✅
- **File**: `src/app/guards/auth.guard.ts`
- **Scopo**: Proteggere rotte che richiedono autenticazione
- **Comportamento**: Se non autenticato → redirect a /login

### publicGuard ✅
- **File**: `src/app/guards/auth.guard.ts`
- **Scopo**: Proteggere rotte pubbliche (login, register)
- **Comportamento**: Se autenticato → redirect a /

---

## 🎨 STYLING

### Dark Mode ✅
- **Approccio**: CSS variables in `:root` con override in `body.dark-mode`
- **Tutte le variabili** sono definite in `styles.scss` e usate nei componenti
- I componenti usano `var(--primary)`, `var(--bg-card)`, `var(--text-primary)`, etc.
- Il toggle dark mode persiste in localStorage (`dietalight_dark`)
- **Stili dark mode dedicati rimossi**: ridotto da ~530 righe a ~60 righe di override speciali

### Responsive Mobile ✅
- **Approccio**: Breakpoint a 768px e 480px con mobile-first overlay
- **Sidebar**: Slide-in overlay su mobile (≤768px) con sfondo scuro, chiusura su navigazione
- **TopBar**: Hamburger button visibile solo su mobile, search dropdown full-width
- **AppComponent**: `isMobileMenuOpen` state + overlay che chiude sidebar al click
- **Chatbot**: Full-width e 70vh su schermi ≤480px
- **Tutte le pagine**: Grid responsive, scrollable tabs, stacked forms, full-width buttons
- **Autenticazione**: Card centrata con padding ridotto su piccoli schermi

### Autenticazione UI ✅
- Login/Register: card centrata con variabili CSS per dark mode automatico
- TopBar: avatar con iniziali, dropdown con info utente e logout
- AppComponent: layout condizionale (sidebar+topbar vs auth)
- Hamburger menu mobile con overlay sidebar

---

## 🔄 Flusso Dati

```
User searches for food
    ↓
FoodSearchService.search(query$) [debounce + switchMap]
    ↓
FoodFactsApiService.search() [HTTP diretto, no CORS proxy]
    ↓
User clicks on food item → MealPlanService.addMeal()
    ↓
MealPlanService aggiorna mealPlan$ BehaviorSubject
    ↓
MealPlanPersistenceService.saveMealPlan() [localStorage + Firestore]
    ↓
Re-render con nuovi dati

---

AI Chatbot Flow:
User types query → FoodFactsApiService.search(terms)
    ↓ switchMap →
AiService.chat() → Groq API (fallback → OpenRouter API)
    ↓
 Risposta AI mostrata nella chat

---

Auth Flow:
User → /login o /register → AuthService.login/register/loginWithGoogle
    ↓
AuthService.isLoggedIn$ → true → AppComponent mostra layout app
    ↓
authGuard protegge /, /meals, /settings
publicGuard protegge /login, /register
```

---

## 📁 Struttura Progetto

```
dietalight/
├── src/
│   ├── app/
│   │   ├── components/
│   │   │   ├── ai-chatbot/
│   │   │   │   ├── ai-chatbot.component.ts
│   │   │   │   ├── ai-chatbot.component.html
│   │   │   │   └── ai-chatbot.component.scss
│   │   │   ├── dashboard/
│   │   │   │   ├── dashboard.component.ts
│   │   │   │   ├── dashboard.component.html
│   │   │   │   └── dashboard.component.scss
│   │   │   ├── food-search/
│   │   │   │   └── food-search.component.ts/scss
│   │   │   ├── meal-card/
│   │   │   │   └── meal-card.component.ts
│   │   │   ├── my-meals/
│   │   │   │   ├── my-meals.component.ts
│   │   │   │   ├── my-meals.component.html
│   │   │   │   └── my-meals.component.scss
│   │   │   ├── nutrition-summary/
│   │   │   │   └── nutrition-summary.component.ts
│   │   │   ├── sidebar/
│   │   │   │   ├── sidebar.component.ts/html/scss
│   │   │   ├── top-bar/
│   │   │   │   ├── top-bar.component.ts/html/scss
│   │   │   └── weekly-planner/
│   │   │       └── weekly-planner.component.ts
│   │   ├── guards/
│   │   │   └── auth.guard.ts ✅
│   │   ├── models/
│   │   │   └── meal-plan.model.ts
│   │   ├── pages/
│   │   │   ├── auth/
│   │   │   │   ├── login-page.component.ts/html/scss ✅
│   │   │   │   └── register-page.component.ts/html/scss ✅
│   │   │   ├── progress/
│   │   │   │   └── progress-page.component.ts/html/scss ✅
│   │   │   ├── recipes/
│   │   │   │   └── recipes-page.component.ts/html/scss ✅
│   │   │   └── settings/
│   │   │       └── settings-page.component.ts/html/scss ✅
│   │   ├── services/
│   │   │   ├── ai.service.ts
│   │   │   ├── auth.service.ts ✅
│   │   │   ├── food-facts-api.service.ts
│   │   │   ├── food-search.service.ts
│   │   │   ├── meal-plan.service.ts
│   │   │   ├── meal-plan-persistence.service.ts
│   │   │   ├── nutrition.service.ts
│   │   │   ├── progress.service.ts ✅
│   │   │   └── recipe.service.ts ✅
│   │   ├── app.component.ts/html/scss
│   │   ├── app.config.ts ✅ (Firebase providers + routes)
│   │   └── app.component.spec.ts
│   ├── environments/
│   │   ├── environment.ts ✅
│   │   ├── environment.prod.ts ✅
│   │   └── environment.example.ts ✅ (template senza chiavi)
│   ├── assets/
│   │   ├── favicon.svg
│   │   └── .gitkeep
│   ├── index.html
│   ├── main.ts
│   └── styles.scss ✅ (CSS variables dark mode)
├── angular.json ✅ (fileReplacements per environment)
├── netlify.toml ✅ (build config + SPA redirect + env injection)
├── scripts/
│   └── set-env.js ✅ (genera environment.ts/prod da env vars)
├── package.json
├── tsconfig.json
└── .gitignore ✅ (environments esclusi)
```

---

## ✅ Cosa è Implementato

1. **Modelli dati completi** per pianificazione pasti (con unità g/ml)
2. **Layer servizi completo**:
- API wrapper per Open Food Facts (chiamata diretta, senza CORS proxy)
   - Ricerca con debounce RxJS
   - State management con BehaviorSubject
   - Persistenza localStorage
   - Calcoli nutrizionali
   - Servizio AI multi-provider (Gemini + Groq) con fallback automatico
3. **Piano settimanale vuoto** — l'utente costruisce il proprio piano da zero
4. **Componenti UI**:
   - Sidebar con navigazione (Dashboard, I Miei Pasti, Progressi, Ricette, Impostazioni)
   - TopBar con dropdown account, hamburger menu mobile, ricerca alimenti con confronto
   - Dashboard con summary cards, tab pasti, widget
   - I Miei Pasti con griglia per categoria, export PDF
   - MealCard con quantità editabile e toggle unità g/ml
   - FoodSearch in TopBar con dropdown e confronto alimenti
5. **Persistenza localStorage** (piani e widget sopravvivono al reload)
6. **Export piano** come PDF (jsPDF) e JSON
7. **Reset piano** con conferma
8. **Widget dinamici**: idratazione, consiglio nutrizionale, workout
9. **AI Chatbot** con multi-provider e fallback
10. **Dark mode** completo con CSS variables — automatico, ~60 override vs ~530 prima
11. **Firebase Auth** ✅ — login, register, Google auth, logout
12. **AuthGuard e PublicGuard** ✅ — protezione rotte
13. **LoginPage e RegisterPage** ✅ — form completi con gestione errori in italiano
14. **SettingsPage** ✅ — account, dark mode, API key AI, esporta/reset dati
15. **Layout condizionale** ✅ — sidebar+topbar solo se autenticato
16. **UI completamente in italiano**
17. **Nome app**: MyDietaLight
18. **Variabili SCSS globali** e tema coerente con dark mode automatico
19. **Pagina Progressi** ✅ — tracking peso, composizione corporea, obiettivi, grafico SVG
20. **Pagina Ricette** ✅ — CRUD ricette, generazione AI, template pasti, applica al piano
21. **Design responsive mobile** ✅ — hamburger menu, sidebar overlay, chatbot full-width, tabelle scrollabili, form stacked

---

## 🚧 Cosa Non è Ancora Implementato

1. **Persistenza cloud** — Firestore per salvataggio piani utente
2. **Sincronizzazione localStorage ↔ Firestore** dopo login
3. **Profilo Dieta e Generazione Automatica** — form profilazione utente, generazione piano AI
4. **Test** — test unitari e componenti
5. **Export PDF migliorato** — jsPDF già presente ma migliorabile

---

## 🔧 DIET PROFILE SERVICE ✅

### DietProfileService
- **File**: `src/app/services/diet-profile.service.ts`
- **Scopo**: Gestire CRUD profilo dieta con persistenza localStorage e calcolo TDEE
- **Key localStorage**: `dietalight_diet_profile`
- **Metodi**:
  - `getProfile()`: Observable<DietProfile | null>
  - `getCurrentProfile()`: DietProfile | null
  - `saveProfile(profile)`: salva su localStorage
  - `deleteProfile()`: rimuove da localStorage
  - `calculateTDEE(profile)`: calcola BMR (Mifflin-St Jeor), TDEE, calorie obiettivo e macronutrienti

### DietProfilePageComponent ✅
- **File**: `src/app/pages/diet-profile/diet-profile-page.component.ts/html/scss`
- **Responsabilità**: Pagina profilo dieta completa con form e generazione piano AI
- **Contenuto**:
  - Visualizzazione profilo salvato con dati personali, attività, obiettivi, allergie
  - Form creazione/modifica profilo con radio cards per attività, obiettivo, tipo dieta
  - Selettore pasti/giorno (3, 4, 5)
  - Checkboxes per allergie e intolleranze alimentari
  - Calcolo automatico TDEE e macronutrienti (Mifflin-St Jeor)
  - Card riepilogativa con BMR, TDEE, calorie obiettivo e macro
  - Bottone "Genera Piano Alimentare" che usa AiService per creare un piano settimanale
  - Parsing JSON della risposta AI e inserimento automatico nel MealPlanService
  - Link a "I Miei Pasti" dopo generazione riuscita
- **Routing**: /diet-profile (protetto da authGuard)

### AiService - generateMealPlan ✅
- **Metodo**: `generateMealPlan(profile, macros)`: Observable<string>
- **Funzionamento**: Invia profilo utente + obiettivi calorici/macro ad AiService con prompt strutturato JSON
- **Output**: Piano settimanale con pasti per ogni giorno e categoria, rispettando allergie e tipo dieta
- **Provider**: Groq (prioritario) → OpenRouter (fallback automatico)

---

## 📝 Prossimi Passi (Roadmap)

### Fase 1 - Fondamenta ✅
- [x] Chatbot AI funzionante con Gemini + Open Food Facts
- [x] TopBar pulita
- [x] Dark mode toggle
- [x] Sidebar con routing

### Fase 2 - Autenticazione Firebase ✅
- [x] Installare AngularFire e dipendenze Firebase
- [x] Creare progetto Firebase e configurare (environment.ts)
- [x] Implementare AuthService (login, register, Google auth)
- [x] Creare LoginComponent e RegisterComponent
- [x] Aggiungere AuthGuard e PublicGuard
- [x] Configurare routing con redirect per non autenticati
- [x] Layout condizionale (auth vs app)
- [x] TopBar con info utente e logout
- [x] Pagina Impostazioni con API key AI

### Fase 3 - Persistenza Cloud (Corrente)
- [x] Creare Firestore database per piani utente
- [x] Implementare sincronizzazione piano locale → cloud
- [x] Aggiungere a MealPlanPersistenceService supporto Firestore
- [x] Offire modalità offline-first con merge al login

### Fase 3.5 - Ricerca Alimenti nella TopBar ✅
- [x] Integrare la ricerca dei cibi/pasti nella barra di ricerca
- [x] Possibilità di selezionare i pasti cercati e aggiungerli direttamente
- [x] Permettere confronto tra più pasti ricercati

### Fase 4 - Pagina Progressi ✅
- [x] Creare ProgressPageComponent con form inserimento dati
- [x] Implementare ProgressService per CRUD misurazioni
- [x] Aggiungere grafici storico progressi
- [x] Obiettivo raggiungibile e tracking distanza
- [x] Routing /progress nella sidebar
- [x] Sezione guida nutrizionale (dimagrimento, proteine, creatina, aminoacidi)
- [x] Campi misurazioni aggiuntivi (vita, petto, braccia, cosce, collo, idratazione, calorie)
- [x] Fix bug form inserimento peso
- [x] Fix CORS proxy → API diretta Open Food Facts

### Fase 5 - Pagina Ricette ✅
- [x] Creare RecipesPageComponent
- [x] Implementare RecipeService per CRUD ricette
- [x] Creazione standard di pasti con alimenti Open Food Facts
- [x] Generazione ricette AI con AiService
- [x] Salvataggio "Miei Pasti" come template riutilizzabili
- [x] Routing /recipes nella sidebar

### Fase 6 - UX e Deploy ✅
- [x] Netlify deploy configuration
- [x] Responsive design mobile — hamburger menu, sidebar overlay, chatbot full-width
- [x] Breakpoint 768px e 480px per tutte le pagine
- [x] Sidebar slide-in con overlay e chiusura su navigazione
- [x] TopBar hamburger button, search dropdown full-width
- [x] Auth pages padding ridotto su piccoli schermi

### Fase 7 - Qualità e Test
- [ ] Aggiungere test unitari per servizi
- [ ] Error handling migliorato per API
- [ ] Drag & drop per riordinare pasti

### Fase 8 - Profilo Dieta e Generazione Automatica Piano AI ✅
- [x] Creare DietProfile model (già definito in meal-plan.model.ts)
- [x] Creare DietProfileService per CRUD profilo con persistenza localStorage
- [x] Creare DietProfilePageComponent con form completo:
  - Dati personali: età, sesso, peso, altezza
  - Livello attività fisica (sedentario, leggero, moderato, attivo, molto attivo)
  - Obiettivo (dimagrire, mantenere, aumentare muscolo, ricomposizione)
  - Tipo dieta (onnivora, vegetariana, vegana, cheto, paleo, mediterranea)
  - Allergie e intolleranze alimentari
  - Numero pasti giornalieri (3, 4, 5)
  - Calorie target (calcolate automaticamente o manuali)
  - Peso obiettivo e note
- [x] Routing /diet-profile nella sidebar con authGuard
- [x] Calcolo automatico TDEE (Total Daily Energy Expenditure) da profilo
  - Formula Mifflin-St Jeor per BMR
  - Moltiplicatore per livello attività
  - Aggiustamento per obiettivo (deficit/surplus)
  - Distribuzione macronutrienti in base a tipo dieta
- [x] Integrazione AI per generazione automatica piano settimanale:
  - Invio profilo utente + obiettivi calorici/macro ad AiService
  - Prompt strutturato per generare piano pasti completo (7 giorni)
  - Parsing risposta JSON con Meal[] per ogni giorno e categoria
  - Inserimento automatico nel MealPlanService
- [ ] Generazione automatica lista spesa dal piano
- [ ] Possibilità di modificare il piano generato manualmente
- [ ] Collegamento profilo con pagina Progressi per tracking coerente