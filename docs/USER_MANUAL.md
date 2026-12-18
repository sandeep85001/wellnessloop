# WellnessLoop — Complete User Manual

> **General Wellness Notice:** WellnessLoop is a personal planning, habit-tracking, and wellness-education web application. It is **not** a medical device, clinical nutrition prescription, or diagnostic tool. Consult a qualified clinician or registered dietitian before making major dietary or exercise changes.

---

## 1. Welcome to WellnessLoop

WellnessLoop brings **meal planning**, **instant food logging**, **3D anime movement coaching**, **progress & BMI tracking**, and a **profile-aware AI wellness coach** together into one calm, colorful liquid-glass interface.

You can use it at your own pace—every suggestion is editable, and nothing treats a missed day as failure.

---

## 2. Step-by-Step User Journey

### 2.1 Public Home Page (Landing Screen)
Before signing in, visitors see an interactive preview of the entire platform:
- **Hero Stage**: Animated liquid-glass showcase with interactive pillar tabs (**Nourish**, **Move**, **Hydrate**, **Reset**).
- **Interactive Spotlight Showcase (`#spotlight`)**: Auto-cycling feature preview showing how meals, 3D movement, hydration, and coaching work together.
- **Everyday Moments Gallery (`#moments`)**: Visual bento gallery illustrating daily wellness habits.
- **Interactive Daily Loop Simulator (`#simulator`)**: Pick a goal (*Strength*, *Weight goal*, *Balanced meals*, *Stamina*), food preference (*Vegetarian*, *Vegan*, *Open menu*), and weekly movement days (`2–5`) to preview sample dishes, protein estimates, and 3D coach tracks before even creating an account.
- **Six Tools Inside WellnessLoop (`#capabilities`)** & **How It Works (`#how`)**: Clear overview of every module.

### 2.2 Sign Up & Sign In
- Click **Get started** or **Build my free plan** to create an account with your **Name** (1–40 chars), **Email**, and **Password** (8–128 chars).
- Existing users click **Sign in** to resume their saved profile, meal plan, progress history, and coach chat.
- Sessions use secure `HttpOnly` cookies (`wl_session`) valid for 7 days, and passwords are salted and hashed with `scrypt` before storage.

### 2.3 4-Step Onboarding Check-In
New accounts walk through a calm 4-step profile builder (and returning users can click **Fitness check-in** or **Update my check-in** anytime to edit):

1. **Step 1 — About You**:
   - Display name, optional **Age** (`18–100` years), **Height** (`100–250` cm), **Weight** (`30–300` kg), **Goal Weight** (`30–300` kg), optional **Sex formula** (`Female` / `Male` for Mifflin–St Jeor energy math), and **Main Focus** (*Build consistent habits*, *Improve stamina*, *Build strength*, *Find balanced meal ideas*, or *Support gradual weight loss*).
2. **Step 2 — Food Rhythm**:
   - **Food Preference**: *No preference*, *Vegetarian*, *Vegan*, or *Pescatarian*.
   - **Daily Protein Goal** (optional, `20–250` g).
   - **Foods to Avoid / Allergies** (comma-separated, e.g., `peanuts, dairy, soy, gluten`).
   - **Preferred Ingredients / Cuisines** (e.g., `chickpeas, oats, South Indian`).
3. **Step 3 — Movement**:
   - Optional baseline walk/run **Distance** (`0–100` km) and **Time** (`0–1440` min) — must be entered together as positive values to compute speed and pace.
   - Optional **Push-ups** and **Sit-to-stands** (`0–1000`).
   - **Activity Level** (*Mostly sitting*, *Lightly active*, *Moderately active*, *Very active*), **Training Days/Week** (`2–5`), and **Training Place** (*At home*, *At a gym*, *Mix of both*, *Outdoors*).
4. **Step 4 — Review & Save**:
   - Review all details, save, and enter your personal dashboard.

---

## 3. Inside Your Dashboard

### Top Bar & User Avatar Picker
- In the top-right corner, click your **avatar pill** to open the liquid-glass **Avatar Picker** and choose from 6 avatars (**Sunny Avo 🥑**, **Kai Striker ⚡**, **Hana Aura 🌸**, **Ren Zen 🍃**, **Trail Pace 🏃**, **Loop Star ✨**).
- Your choice saves automatically in your browser alongside quick access to **Edit wellness profile** and **Sign out**.

### Tab 1: Overview & 3D Anime Training Coach
- **Greeting Hero**: Quick buttons to **Update my check-in** or **Ask AI coach**, paired with a floating wellness photo collage.
- **Interactive 3D Anime Studio**:
  - **3 Selectable Anime Coaches**: **Kai** (Cyber Striker), **Hana** (Aura Trainer), and **Ren** (Zen Sensei), rendered with cel-shaded lighting and animated outlines.
  - **3 Environments**: **Gym studio**, **Home space**, and **Nature**.
  - **6 Exercises & Equipment**: **Push-up** (mat & parallettes), **Barbell squat** (4-post power rack & moving barbell), **Dumbbell curl** (rack & handheld dumbbells), **Lat pulldown** (cable tower & moving weight stack), **Bench press** (flat bench & Olympic bar), and **Kettlebell squat** (kettlebell stand & handheld bell).
  - Drag to orbit 360°, scroll to zoom, pause/play continuous motion, or step through each form cue one phase at a time.

### Tab 2: Meal Plan & Recipe Explorer
- **Daily Calorie & Protein Summary**: Shows estimated day calories, estimated maintenance calories, weight goal, and daily protein goal vs. menu estimate.
- **4 Dish Cards** (*Breakfast*, *Lunch*, *Dinner*, *Snack*) with dish photography, portion scaling (`0.75×`–`1.35×`), and macro chips (`Protein`, `Carbs`, `Fat`).
- **Optional Protein Top-Up Card**: Appears when your daily protein target exceeds the starter menu estimate, automatically respecting vegan and allergy filters.
- **Your Week of Movement**: Day-by-day activity cards tailored to your training place (*Home*, *Gym*, or *Outdoors*) and chosen training days (`2–5`).
- **Fresh Inspiration (TheMealDB)**: Search or browse recipe photos matched to your diet and preferred ingredients; click any card to view full ingredients and instructions.
- **Print / Save A4 PDF**: Click **Print meal sheet / Save PDF** for a clean formatted A4 sheet.

### Tab 3: Food Log (Instant Hybrid Search)
- Tap one of the **Quick Staple Chips** (*Banana*, *Boiled egg*, *Oats*, *Cooked rice*, *Paneer*, *Chicken breast*, *Lentils*, *Avocado*) or type any food name (`2+` characters).
- Results pull instantaneously from the **Quick Reference Index** (42 everyday staples) and fall back/merge with **Open Food Facts** and **USDA FoodData Central** for packaged or specialty items.
- Select a food, enter the **Amount eaten (grams)** (`1–5000` g), preview live macros, and click **Add to today** to update today's energy & macro progress bars.

### Tab 4: Move & Habits
- Log today's **Water glasses** (`0–30`), whether you did movement, and whether you followed part of your plan.
- Displays your **7-Day Consistency Count** without pass/fail penalties.

### Tab 5: Progress & BMI Insights
- **BMI Snapshot**: Displays your calculated BMI and adult reference spectrum (when age $\ge 20$), plus estimated BMI at your target weight.
- **Weight Journey Card**: Shows an animated progress ring (`%` toward goal), current vs. goal weight, change since start, and a **Print** button for a formatted progress report.
- **Weight Trend Chart**: Interactive SVG line chart of your logged weight entries (`30–300` kg).

### Tab 6: AI Wellness Coach
- Accessible from the sidebar or the floating **Ask your coach** button.
- Understands questions about **today's meals**, **protein targets**, **workouts & 3D avatars**, **hydration**, **BMI & Mifflin–St Jeor math**, **allergies**, **cravings/snacks**, **pre/post-workout fuel**, and **motivation**, providing one-tap action buttons to jump straight to the relevant tab.
- Automatically escalates urgent red-flag symptoms (e.g. chest pain, fainting, severe shortness of breath) to seek urgent medical care and refers medical conditions to a clinician or registered dietitian.

---

## 4. How All Calculations & Formulas Work

### 4.1 Daily Energy Estimate (Mifflin–St Jeor)
Calculated **only** when all 4 inputs are provided (`age` 19–78, `height_cm`, `weight_kg`, and `formula_sex`):

$$\text{BMR (kcal/day)} = 10 \times \text{weight}_{\text{kg}} + 6.25 \times \text{height}_{\text{cm}} - 5 \times \text{age}_{\text{years}} + s$$

where $s = +5$ for the male formula and $s = -161$ for the female formula.

Next, **Maintenance Calories** multiply BMR by your self-selected activity factor:
| Activity Level | Multiplier |
| :--- | :---: |
| Mostly sitting (`sedentary`) | `1.2` |
| Lightly active (`light`) | `1.375` |
| Moderately active (`moderate`) | `1.55` |
| Very active (`high`) | `1.725` |

- If your goal is **Support a weight goal** (`support_weight_goal`), the planning target applies a conservative **10% reduction capped at 500 kcal/day**:
  $$\text{Target kcal} = \text{Maintenance} - \min(500,\; 0.10 \times \text{Maintenance})$$
- For all other goals, $\text{Target kcal} = \text{Maintenance}$.

### 4.2 Daily Meal Scaling & Protein Top-Up
- Target calories are distributed across 4 meal slots: **Breakfast (25%)**, **Lunch (35%)**, **Dinner (30%)**, and **Snack (10%)** (defaulting to `[400, 550, 500, 250]` kcal if no personal calorie estimate is available).
- Eligible dishes are filtered by `diet_style` (`vegan` excludes non-vegan dishes) and `allergies` (expanded across keyword groups like `dairy/milk/lactose`, `soy`, `peanut`, `gluten/wheat`), then sorted by matches against `preferred_foods`.
- Each chosen dish is scaled using $\text{factor} = \text{clamp}(\text{slotTarget} / \text{baseKcal},\; 0.75,\; 1.35)$ rounded to 2 decimal places.
- **Protein Goal**: Uses your custom `protein_target_g` if set; otherwise uses the general adult reference of $0.8\text{ g/kg} \times \text{weight}_{\text{kg}}$. If `estimatedMenuG < proteinTargetG`, the planner picks the lowest-calorie compatible protein add-on (e.g., *Soy chunks*, *Firm tofu*, *Roasted chana*, *Plain Greek yogurt*, or *Eggs*).

### 4.3 Walk / Run Speed & Pace
Computed by the Python planner service when positive `distance_km` ($> 0, \le 100$) and `duration_minutes` ($> 0, \le 1440$) are submitted:

$$\text{Average Speed (km/h)} = \frac{\text{distance}_{\text{km}}}{\text{duration}_{\text{minutes}} / 60}, \qquad \text{Pace (min/km)} = \frac{\text{duration}_{\text{minutes}}}{\text{distance}_{\text{km}}}$$

Both are rounded to 1 decimal place.

### 4.4 Body Mass Index (BMI) & Weight Goal Progress
- **BMI**: $\text{BMI} = \frac{\text{weight}_{\text{kg}}}{(\text{height}_{\text{cm}} / 100)^2}$ (screening measure only; adult category spectrum shown for age $\ge 20$).
- **Weight Goal %**:
  $$\text{Progress \%} = \text{clamp}\left(\frac{|\text{current} - \text{start}| \text{ toward target}}{|\text{start} - \text{target}|} \times 100,\; 0,\; 100\right)$$
- **Food Log Scaling**: Logged entries multiply per-100g nutrients by $\frac{\text{amount}_{\text{g}}}{100}$, rounded to 1 decimal place.

---

## 5. Quick Client Demo Walkthrough
1. **Home Page**: Show the animated liquid-glass hero, click through **Spotlight** tabs, and adjust the **Daily Loop Simulator** sliders/pills to demonstrate instant visual feedback.
2. **Sign Up & Onboarding**: Create a demo user (e.g., *Vegetarian*, *Support weight goal*, *1.5 km in 15 min*), showing step-by-step validation and the check-in completion modal with calculated pace.
3. **Overview & 3D Anime Coach**: Switch between **Kai**, **Hana**, and **Ren**, toggle **Gym / Home / Nature**, and test **Lat Pulldown** or **Barbell Squat** while orbiting the 3D scene. Switch your top-right **User Avatar**.
4. **Meal Plan & Food Log**: Show dish-matched meal photos, print preview layout, and instant search for `"Banana"` or `"Paneer"` in Food Log (logging `150 g`).
5. **AI Wellness Coach**: Ask *"How do I reach my protein goal?"*, *"What should I eat before a workout?"*, and *"How much water should I drink?"*, then click the coach's quick-action buttons to navigate directly.
