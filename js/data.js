/* NutriTrack Pro — food, exercise and nutrient reference data.
   Composition rows are per 100 g (or 100 ml for liquids), drawn from public
   food-composition tables and rounded to nutrition-label precision.

   Per100 column order:
   [kcal, protein, carbs, fat, fiber, sugar, satFat, sodium(mg),
    potassium(mg), cholesterol(mg), calcium(mg), iron(mg), vitC(mg), vitA(µg)]
   Row: [name, category, per100, [[servingLabel, grams], …], brand?, barcode?]
*/

/* ---------- Nutrient definitions ---------- */
const NUTRIENTS = [
  { key: 'calories',    label: 'Calories',       unit: 'kcal', dv: 2000 },
  { key: 'protein',     label: 'Protein',        unit: 'g',    dv: 50 },
  { key: 'carbs',       label: 'Carbohydrates',  unit: 'g',    dv: 275 },
  { key: 'fiber',       label: 'Fibre',          unit: 'g',    dv: 28 },
  { key: 'sugar',       label: 'Sugar',          unit: 'g',    dv: 50,   limit: true },
  { key: 'fat',         label: 'Fat',            unit: 'g',    dv: 78 },
  { key: 'satFat',      label: 'Saturated Fat',  unit: 'g',    dv: 20,   limit: true },
  { key: 'transFat',    label: 'Trans Fat',      unit: 'g',    dv: 0,    limit: true },
  { key: 'cholesterol', label: 'Cholesterol',    unit: 'mg',   dv: 300,  limit: true },
  { key: 'sodium',      label: 'Sodium',         unit: 'mg',   dv: 2300, limit: true },
  { key: 'potassium',   label: 'Potassium',      unit: 'mg',   dv: 4700 },
  { key: 'calcium',     label: 'Calcium',        unit: 'mg',   dv: 1300 },
  { key: 'iron',        label: 'Iron',           unit: 'mg',   dv: 18 },
  { key: 'vitaminA',    label: 'Vitamin A',      unit: 'µg',   dv: 900 },
  { key: 'vitaminC',    label: 'Vitamin C',      unit: 'mg',   dv: 90 },
  { key: 'vitaminD',    label: 'Vitamin D',      unit: 'µg',   dv: 20 },
];
const NUTRIENT_KEYS = NUTRIENTS.map(n => n.key);
const MACRO_KEYS = ['protein', 'carbs', 'fat'];
const MEAL_SLOTS = ['breakfast', 'lunch', 'dinner', 'snacks'];
const MEAL_LABELS = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner', snacks: 'Snacks' };

const FOOD_ROWS = [
  // ── Fruits ────────────────────────────────────────────────────────────────
  ['Apple, raw with skin', 'Fruits', [52, 0.3, 13.8, 0.2, 2.4, 10.4, 0.03, 1, 107, 0, 6, 0.1, 4.6, 3], [['1 medium (182 g)', 182], ['1 small (149 g)', 149], ['1 cup, sliced', 109]]],
  ['Banana, raw', 'Fruits', [89, 1.1, 22.8, 0.3, 2.6, 12.2, 0.11, 1, 358, 0, 5, 0.3, 8.7, 3], [['1 medium (118 g)', 118], ['1 large (136 g)', 136], ['1 cup, sliced', 150]]],
  ['Orange, raw', 'Fruits', [47, 0.9, 11.8, 0.1, 2.4, 9.4, 0.02, 0, 181, 0, 40, 0.1, 53.2, 11], [['1 medium (131 g)', 131], ['1 cup sections', 180]]],
  ['Strawberries, raw', 'Fruits', [32, 0.7, 7.7, 0.3, 2, 4.9, 0.02, 1, 153, 0, 16, 0.4, 58.8, 1], [['1 cup, halves', 152], ['1 medium berry', 12]]],
  ['Blueberries, raw', 'Fruits', [57, 0.7, 14.5, 0.3, 2.4, 10, 0.03, 1, 77, 0, 6, 0.3, 9.7, 3], [['1 cup', 148], ['1/2 cup', 74]]],
  ['Grapes, red or green', 'Fruits', [69, 0.7, 18.1, 0.2, 0.9, 15.5, 0.05, 2, 191, 0, 10, 0.4, 3.2, 3], [['1 cup', 151], ['10 grapes', 49]]],
  ['Avocado, raw', 'Fruits', [160, 2, 8.5, 14.7, 6.7, 0.7, 2.13, 7, 485, 0, 12, 0.6, 10, 7], [['1/2 medium (68 g)', 68], ['1 whole (136 g)', 136], ['1 cup, cubed', 150]]],
  ['Watermelon, raw', 'Fruits', [30, 0.6, 7.6, 0.2, 0.4, 6.2, 0.02, 1, 112, 0, 7, 0.2, 8.1, 28], [['1 cup, diced', 152], ['1 wedge', 286]]],
  ['Pineapple, raw', 'Fruits', [50, 0.5, 13.1, 0.1, 1.4, 9.9, 0.01, 1, 109, 0, 13, 0.3, 47.8, 3], [['1 cup, chunks', 165]]],
  ['Mango, raw', 'Fruits', [60, 0.8, 15, 0.4, 1.6, 13.7, 0.09, 1, 168, 0, 11, 0.2, 36.4, 54], [['1 cup, sliced', 165], ['1 whole', 336]]],
  ['Peach, raw', 'Fruits', [39, 0.9, 9.5, 0.3, 1.5, 8.4, 0.02, 0, 190, 0, 6, 0.3, 6.6, 16], [['1 medium (150 g)', 150]]],
  ['Pear, raw', 'Fruits', [57, 0.4, 15.2, 0.1, 3.1, 9.8, 0.02, 1, 116, 0, 9, 0.2, 4.3, 1], [['1 medium (178 g)', 178]]],
  ['Raspberries, raw', 'Fruits', [52, 1.2, 11.9, 0.7, 6.5, 4.4, 0.02, 1, 151, 0, 25, 0.7, 26.2, 2], [['1 cup', 123]]],
  ['Cherries, sweet, raw', 'Fruits', [63, 1.1, 16, 0.2, 2.1, 12.8, 0.04, 0, 222, 0, 13, 0.4, 7, 3], [['1 cup, pitted', 154]]],
  ['Kiwifruit, raw', 'Fruits', [61, 1.1, 14.7, 0.5, 3, 9, 0.03, 3, 312, 0, 34, 0.3, 92.7, 4], [['1 medium (69 g)', 69]]],
  ['Dates, Medjool', 'Fruits', [277, 1.8, 75, 0.2, 6.7, 66.5, 0.03, 1, 696, 0, 64, 0.9, 0, 0], [['1 date (24 g)', 24], ['3 dates', 72]]],
  ['Raisins, seedless', 'Fruits', [299, 3.1, 79.2, 0.5, 3.7, 59.2, 0.06, 11, 749, 0, 50, 1.9, 2.3, 0], [['1/4 cup', 41], ['1 small box (43 g)', 43]]],

  // ── Vegetables ────────────────────────────────────────────────────────────
  ['Broccoli, raw', 'Vegetables', [34, 2.8, 6.6, 0.4, 2.6, 1.7, 0.04, 33, 316, 0, 47, 0.7, 89.2, 31], [['1 cup, chopped', 91], ['1 spear', 31]]],
  ['Broccoli, steamed', 'Vegetables', [35, 2.4, 7.2, 0.4, 3.3, 1.4, 0.05, 41, 293, 0, 40, 0.7, 64.9, 77], [['1 cup, chopped', 156]]],
  ['Spinach, raw', 'Vegetables', [23, 2.9, 3.6, 0.4, 2.2, 0.4, 0.06, 79, 558, 0, 99, 2.7, 28.1, 469], [['1 cup', 30], ['3 cups', 90]]],
  ['Kale, raw', 'Vegetables', [49, 4.3, 8.8, 0.9, 3.6, 2.3, 0.09, 38, 491, 0, 150, 1.5, 120, 500], [['1 cup, chopped', 67]]],
  ['Carrots, raw', 'Vegetables', [41, 0.9, 9.6, 0.2, 2.8, 4.7, 0.04, 69, 320, 0, 33, 0.3, 5.9, 835], [['1 medium (61 g)', 61], ['1 cup, chopped', 128]]],
  ['Sweet potato, baked', 'Vegetables', [90, 2, 20.7, 0.2, 3.3, 6.5, 0.05, 36, 475, 0, 38, 0.7, 19.6, 961], [['1 medium (114 g)', 114], ['1 cup, cubed', 200]]],
  ['Potato, baked with skin', 'Vegetables', [93, 2.5, 21.2, 0.1, 2.2, 1.2, 0.03, 10, 535, 0, 15, 1.1, 9.6, 0], [['1 medium (173 g)', 173]]],
  ['Tomato, raw', 'Vegetables', [18, 0.9, 3.9, 0.2, 1.2, 2.6, 0.03, 5, 237, 0, 10, 0.3, 13.7, 42], [['1 medium (123 g)', 123], ['1 cup, chopped', 180]]],
  ['Cucumber, with peel', 'Vegetables', [15, 0.7, 3.6, 0.1, 0.5, 1.7, 0.04, 2, 147, 0, 16, 0.3, 2.8, 5], [['1 cup, sliced', 104], ['1/2 medium', 150]]],
  ['Bell pepper, red, raw', 'Vegetables', [31, 1, 6, 0.3, 2.1, 4.2, 0.03, 4, 211, 0, 7, 0.4, 127.7, 157], [['1 medium (119 g)', 119], ['1 cup, chopped', 149]]],
  ['Onion, raw', 'Vegetables', [40, 1.1, 9.3, 0.1, 1.7, 4.2, 0.04, 4, 146, 0, 23, 0.2, 7.4, 0], [['1 medium (110 g)', 110], ['1/2 cup, chopped', 80]]],
  ['Lettuce, romaine', 'Vegetables', [17, 1.2, 3.3, 0.3, 2.1, 1.2, 0.04, 8, 247, 0, 33, 1, 4, 436], [['1 cup, shredded', 47], ['2 cups', 94]]],
  ['Zucchini, raw', 'Vegetables', [17, 1.2, 3.1, 0.3, 1, 2.5, 0.09, 8, 261, 0, 16, 0.4, 17.9, 5], [['1 medium (196 g)', 196], ['1 cup, sliced', 113]]],
  ['Cauliflower, raw', 'Vegetables', [25, 1.9, 5, 0.3, 2, 1.9, 0.13, 30, 299, 0, 22, 0.4, 48.2, 0], [['1 cup, chopped', 107]]],
  ['Green beans, cooked', 'Vegetables', [35, 1.9, 7.9, 0.3, 3.2, 1.6, 0.06, 1, 146, 0, 44, 0.7, 9.7, 35], [['1 cup', 125]]],
  ['Asparagus, cooked', 'Vegetables', [22, 2.4, 4.1, 0.2, 2, 1.3, 0.05, 14, 224, 0, 23, 0.9, 7.7, 50], [['1 cup', 180], ['6 spears', 90]]],
  ['Mushrooms, white, raw', 'Vegetables', [22, 3.1, 3.3, 0.3, 1, 2, 0.05, 5, 318, 0, 3, 0.5, 2.1, 0], [['1 cup, sliced', 70]]],
  ['Corn, sweet, cooked', 'Vegetables', [96, 3.4, 21, 1.5, 2.4, 4.5, 0.2, 1, 218, 0, 3, 0.5, 5.5, 9], [['1 ear (90 g)', 90], ['1 cup kernels', 164]]],
  ['Peas, green, cooked', 'Vegetables', [84, 5.4, 15.6, 0.2, 5.5, 5.9, 0.04, 3, 271, 0, 27, 1.5, 14.2, 40], [['1 cup', 160]]],
  ['Brussels sprouts, cooked', 'Vegetables', [36, 2.6, 7.1, 0.5, 2.6, 1.7, 0.1, 21, 317, 0, 36, 1.2, 62, 38], [['1 cup', 156]]],

  // ── Grains, Cereal & Pasta ────────────────────────────────────────────────
  ['Oats, rolled, dry', 'Grains', [389, 16.9, 66.3, 6.9, 10.6, 0, 1.22, 2, 429, 0, 54, 4.7, 0, 0], [['1/2 cup dry (40 g)', 40], ['1 cup dry', 81]]],
  ['Oatmeal, cooked with water', 'Grains', [71, 2.5, 12, 1.5, 1.7, 0.3, 0.25, 4, 70, 0, 9, 0.9, 0, 0], [['1 cup', 234]]],
  ['White rice, cooked', 'Grains', [130, 2.7, 28.2, 0.3, 0.4, 0.1, 0.07, 1, 35, 0, 10, 0.2, 0, 0], [['1 cup', 158], ['1/2 cup', 79]]],
  ['Brown rice, cooked', 'Grains', [123, 2.7, 25.6, 1, 1.6, 0.2, 0.24, 4, 86, 0, 3, 0.6, 0, 0], [['1 cup', 195], ['1/2 cup', 98]]],
  ['Quinoa, cooked', 'Grains', [120, 4.4, 21.3, 1.9, 2.8, 0.9, 0.23, 7, 172, 0, 17, 1.5, 0, 0], [['1 cup', 185]]],
  ['Pasta, whole wheat, cooked', 'Grains', [124, 5.3, 26.5, 0.5, 3.9, 1.1, 0.09, 4, 62, 0, 15, 1.1, 0, 0], [['1 cup', 140], ['2 oz dry', 57]]],
  ['Pasta, white, cooked', 'Grains', [158, 5.8, 30.9, 0.9, 1.8, 0.6, 0.17, 1, 44, 0, 7, 1.3, 0, 0], [['1 cup', 140]]],
  ['Couscous, cooked', 'Grains', [112, 3.8, 23.2, 0.2, 1.4, 0.1, 0.03, 5, 58, 0, 8, 0.4, 0, 0], [['1 cup', 157]]],
  ['Granola, oats & honey', 'Grains', [471, 10.1, 64.4, 20, 7, 21.5, 2.8, 26, 336, 0, 76, 3.4, 0, 0], [['1/2 cup', 55], ['1/4 cup', 28]]],
  ['Corn flakes cereal', 'Grains', [357, 7.5, 84.1, 0.4, 3.3, 8.5, 0.08, 729, 129, 0, 4, 28.9, 21.4, 500], [['1 cup', 28]]],

  // ── Bread & Bakery ────────────────────────────────────────────────────────
  ['Whole wheat bread', 'Bread & Bakery', [247, 13, 41, 3.4, 6, 5.6, 0.7, 450, 250, 0, 107, 2.5, 0, 0], [['1 slice (43 g)', 43], ['2 slices', 86]]],
  ['White bread', 'Bread & Bakery', [266, 7.6, 50.6, 3.3, 2.4, 5.7, 0.72, 490, 100, 0, 151, 3.6, 0, 0], [['1 slice (29 g)', 29], ['2 slices', 58]]],
  ['Sourdough bread', 'Bread & Bakery', [289, 11.7, 56.3, 1.9, 2.4, 2.5, 0.4, 596, 116, 0, 46, 3.6, 0, 0], [['1 slice (48 g)', 48]]],
  ['Bagel, plain', 'Bread & Bakery', [257, 10, 50.5, 1.5, 2.2, 5.5, 0.24, 480, 105, 0, 63, 3.5, 0, 0], [['1 medium (98 g)', 98], ['1 large', 131]]],
  ['Tortilla, flour, 8 inch', 'Bread & Bakery', [306, 8.2, 51.4, 7.1, 3, 2.5, 1.8, 632, 130, 0, 128, 3.2, 0, 0], [['1 tortilla (49 g)', 49]]],
  ['Tortilla, corn, 6 inch', 'Bread & Bakery', [218, 5.7, 44.6, 2.9, 6.3, 0.9, 0.4, 45, 186, 0, 81, 1.6, 0, 0], [['1 tortilla (26 g)', 26], ['2 tortillas', 52]]],
  ['English muffin, whole wheat', 'Bread & Bakery', [208, 8.6, 40.9, 1.8, 6.6, 5, 0.28, 421, 178, 0, 202, 2.5, 0, 0], [['1 muffin (61 g)', 61]]],
  ['Croissant, butter', 'Bread & Bakery', [406, 8.2, 45.8, 21, 2.6, 11.3, 11.7, 458, 118, 67, 37, 2.0, 0, 176], [['1 medium (57 g)', 57]]],
  ['Pancakes, plain', 'Bread & Bakery', [227, 6.4, 28.3, 9.7, 0.9, 6.4, 2.1, 439, 132, 45, 219, 1.7, 0, 40], [['1 pancake (38 g)', 38], ['3 pancakes', 114]]],

  // ── Meat & Poultry ────────────────────────────────────────────────────────
  ['Chicken breast, skinless, cooked', 'Meat & Poultry', [165, 31, 0, 3.6, 0, 0, 1.01, 74, 256, 85, 15, 1, 0, 6], [['4 oz (113 g)', 113], ['3 oz (85 g)', 85], ['1 breast (172 g)', 172]]],
  ['Chicken thigh, skinless, cooked', 'Meat & Poultry', [209, 26, 0, 10.9, 0, 0, 3.03, 88, 240, 135, 12, 1.3, 0, 20], [['1 thigh (52 g)', 52], ['4 oz (113 g)', 113]]],
  ['Ground beef, 93% lean, cooked', 'Meat & Poultry', [172, 25.6, 0, 7.1, 0, 0, 3.09, 76, 361, 79, 17, 2.7, 0, 0], [['4 oz (113 g)', 113], ['3 oz (85 g)', 85]]],
  ['Ground beef, 80% lean, cooked', 'Meat & Poultry', [254, 25.8, 0, 16, 0, 0, 6.2, 76, 313, 88, 24, 2.6, 0, 0], [['4 oz (113 g)', 113]]],
  ['Beef steak, sirloin, cooked', 'Meat & Poultry', [201, 30.6, 0, 7.8, 0, 0, 3, 55, 373, 82, 20, 1.8, 0, 0], [['6 oz (170 g)', 170], ['4 oz (113 g)', 113]]],
  ['Pork chop, loin, cooked', 'Meat & Poultry', [231, 27.3, 0, 12.8, 0, 0, 4.5, 62, 423, 81, 27, 0.8, 0, 2], [['1 chop (131 g)', 131], ['4 oz (113 g)', 113]]],
  ['Bacon, pan-fried', 'Meat & Poultry', [541, 37, 1.4, 41.8, 0, 0, 13.7, 1717, 565, 110, 11, 1.4, 0, 11], [['2 slices (16 g)', 16], ['3 slices', 24]]],
  ['Turkey breast, roasted', 'Meat & Poultry', [135, 30.1, 0, 0.7, 0, 0, 0.23, 1015, 302, 83, 12, 1.3, 0, 0], [['4 oz (113 g)', 113], ['3 oz (85 g)', 85]]],
  ['Ground turkey, 93% lean, cooked', 'Meat & Poultry', [203, 27, 0, 10.4, 0, 0, 2.7, 90, 291, 100, 26, 1.6, 0, 0], [['4 oz (113 g)', 113]]],
  ['Ham, sliced deli', 'Meat & Poultry', [145, 16.6, 3.8, 6.6, 1.2, 2.2, 2.2, 1203, 287, 53, 8, 0.9, 0, 0], [['2 slices (56 g)', 56]]],
  ['Lamb, leg, roasted', 'Meat & Poultry', [258, 25.6, 0, 16.5, 0, 0, 6.9, 68, 314, 94, 10, 1.9, 0, 0], [['4 oz (113 g)', 113]]],

  // ── Seafood ───────────────────────────────────────────────────────────────
  ['Salmon, Atlantic, cooked', 'Seafood', [206, 22.1, 0, 12.4, 0, 0, 3.05, 61, 384, 63, 15, 0.3, 0, 12], [['6 oz fillet (170 g)', 170], ['4 oz (113 g)', 113]]],
  ['Tuna, canned in water', 'Seafood', [116, 25.5, 0, 0.8, 0, 0, 0.23, 247, 237, 30, 11, 1.3, 0, 5], [['1 can (142 g)', 142], ['3 oz (85 g)', 85]]],
  ['Shrimp, cooked', 'Seafood', [99, 24, 0.2, 0.3, 0, 0, 0.05, 111, 259, 189, 70, 0.5, 0, 54], [['4 oz (113 g)', 113], ['6 large shrimp', 66]]],
  ['Cod, cooked', 'Seafood', [105, 22.8, 0, 0.9, 0, 0, 0.17, 78, 244, 55, 14, 0.5, 1, 12], [['6 oz fillet (170 g)', 170]]],
  ['Tilapia, cooked', 'Seafood', [129, 26.2, 0, 2.7, 0, 0, 0.95, 56, 380, 57, 14, 0.7, 0, 0], [['1 fillet (113 g)', 113]]],
  ['Sardines, canned in oil', 'Seafood', [208, 24.6, 0, 11.5, 0, 0, 1.53, 505, 397, 142, 382, 2.9, 0, 32], [['1 can (92 g)', 92]]],

  // ── Eggs & Dairy ──────────────────────────────────────────────────────────
  ['Egg, whole, large', 'Eggs & Dairy', [143, 12.6, 0.7, 9.5, 0, 0.4, 3.1, 142, 138, 372, 56, 1.8, 0, 160], [['1 large (50 g)', 50], ['2 large', 100], ['3 large', 150]]],
  ['Egg white', 'Eggs & Dairy', [52, 10.9, 0.7, 0.2, 0, 0.7, 0, 166, 163, 0, 7, 0.1, 0, 0], [['1 large white (33 g)', 33], ['1 cup', 243]]],
  ['Milk, whole 3.25%', 'Eggs & Dairy', [61, 3.2, 4.8, 3.3, 0, 5.1, 1.86, 43, 150, 10, 113, 0, 0, 46], [['1 cup (244 g)', 244], ['1/2 cup', 122]]],
  ['Milk, skim', 'Eggs & Dairy', [34, 3.4, 5, 0.1, 0, 5.1, 0.06, 42, 156, 2, 122, 0, 0, 61], [['1 cup (245 g)', 245]]],
  ['Greek yogurt, plain, nonfat', 'Eggs & Dairy', [59, 10.2, 3.6, 0.4, 0, 3.2, 0.12, 36, 141, 5, 110, 0.1, 0, 1], [['1 container (170 g)', 170], ['1 cup', 245]]],
  ['Greek yogurt, plain, 2%', 'Eggs & Dairy', [73, 9.9, 4.1, 1.9, 0, 4.1, 1.2, 34, 141, 8, 115, 0.1, 0, 17], [['1 container (170 g)', 170]]],
  ['Cottage cheese, 2%', 'Eggs & Dairy', [84, 11, 4.3, 2.3, 0, 4.1, 0.98, 321, 92, 12, 91, 0.1, 0, 21], [['1/2 cup (113 g)', 113], ['1 cup', 226]]],
  ['Cheddar cheese', 'Eggs & Dairy', [403, 22.9, 3.1, 33.1, 0, 0.5, 21, 621, 98, 105, 721, 0.7, 0, 265], [['1 oz (28 g)', 28], ['1 slice (21 g)', 21]]],
  ['Mozzarella, part skim', 'Eggs & Dairy', [254, 24.3, 2.8, 15.9, 0, 1.2, 10.1, 619, 84, 54, 782, 0.2, 0, 130], [['1 oz (28 g)', 28], ['1/2 cup shredded', 56]]],
  ['Parmesan, grated', 'Eggs & Dairy', [420, 28.4, 13.9, 27.8, 0, 0.8, 17.8, 1529, 125, 72, 853, 0.8, 0, 207], [['1 tbsp (5 g)', 5], ['1/4 cup', 20]]],
  ['Butter, salted', 'Eggs & Dairy', [717, 0.9, 0.1, 81.1, 0, 0.1, 51.4, 643, 24, 215, 24, 0, 0, 684], [['1 tbsp (14 g)', 14], ['1 tsp', 5]]],
  ['Cream cheese', 'Eggs & Dairy', [350, 6.2, 5.5, 34.4, 0, 3.8, 20.2, 314, 138, 101, 97, 0.1, 0, 308], [['1 tbsp (15 g)', 15], ['2 tbsp', 30]]],

  // ── Legumes, Soy & Plant Protein ─────────────────────────────────────────
  ['Black beans, cooked', 'Legumes & Soy', [132, 8.9, 23.7, 0.5, 8.7, 0.3, 0.14, 1, 355, 0, 27, 2.1, 0, 0], [['1 cup', 172], ['1/2 cup', 86]]],
  ['Chickpeas, cooked', 'Legumes & Soy', [164, 8.9, 27.4, 2.6, 7.6, 4.8, 0.27, 7, 291, 0, 49, 2.9, 1.3, 1], [['1 cup', 164], ['1/2 cup', 82]]],
  ['Lentils, cooked', 'Legumes & Soy', [116, 9, 20.1, 0.4, 7.9, 1.8, 0.05, 2, 369, 0, 19, 3.3, 1.5, 0], [['1 cup', 198], ['1/2 cup', 99]]],
  ['Kidney beans, cooked', 'Legumes & Soy', [127, 8.7, 22.8, 0.5, 6.4, 0.3, 0.07, 1, 403, 0, 28, 2.9, 1.2, 0], [['1 cup', 177]]],
  ['Edamame, shelled, cooked', 'Legumes & Soy', [122, 11.9, 9.9, 5.2, 5.2, 2.2, 0.6, 6, 436, 0, 63, 2.3, 6.1, 0], [['1 cup', 155], ['1/2 cup', 78]]],
  ['Tofu, firm', 'Legumes & Soy', [144, 17.3, 2.8, 8.7, 2.3, 0.6, 1.26, 14, 237, 0, 683, 2.7, 0.2, 0], [['1/2 block (126 g)', 126], ['3 oz (85 g)', 85]]],
  ['Tempeh', 'Legumes & Soy', [192, 20.3, 7.6, 10.8, 0, 0, 2.2, 9, 412, 0, 111, 2.7, 0, 0], [['3 oz (85 g)', 85]]],
  ['Hummus', 'Legumes & Soy', [166, 7.9, 14.3, 9.6, 6, 0.3, 1.44, 379, 228, 0, 38, 2.4, 0, 1], [['2 tbsp (30 g)', 30], ['1/4 cup', 60]]],

  // ── Nuts, Seeds & Nut Butters ────────────────────────────────────────────
  ['Almonds, raw', 'Nuts & Seeds', [579, 21.2, 21.6, 49.9, 12.5, 4.4, 3.8, 1, 733, 0, 269, 3.7, 0, 0], [['1 oz (28 g)', 28], ['23 almonds', 28], ['1/4 cup', 36]]],
  ['Walnuts', 'Nuts & Seeds', [654, 15.2, 13.7, 65.2, 6.7, 2.6, 6.1, 2, 441, 0, 98, 2.9, 1.3, 0], [['1 oz (28 g)', 28], ['1/4 cup', 30]]],
  ['Cashews, raw', 'Nuts & Seeds', [553, 18.2, 30.2, 43.9, 3.3, 5.9, 7.8, 12, 660, 0, 37, 6.7, 0.5, 0], [['1 oz (28 g)', 28]]],
  ['Peanut butter, smooth', 'Nuts & Seeds', [588, 25.1, 19.6, 50.4, 6, 9.2, 10.3, 459, 649, 0, 43, 1.9, 0, 0], [['2 tbsp (32 g)', 32], ['1 tbsp (16 g)', 16]]],
  ['Almond butter', 'Nuts & Seeds', [614, 20.9, 18.8, 55.5, 10.3, 4.4, 4.2, 7, 748, 0, 347, 3.5, 0, 0], [['2 tbsp (32 g)', 32]]],
  ['Chia seeds', 'Nuts & Seeds', [486, 16.5, 42.1, 30.7, 34.4, 0, 3.3, 16, 407, 0, 631, 7.7, 1.6, 0], [['1 tbsp (12 g)', 12], ['2 tbsp', 24]]],
  ['Flaxseed, ground', 'Nuts & Seeds', [534, 18.3, 28.9, 42.2, 27.3, 1.6, 3.7, 30, 813, 0, 255, 5.7, 0.6, 0], [['1 tbsp (7 g)', 7]]],
  ['Pumpkin seeds, roasted', 'Nuts & Seeds', [574, 29.8, 14.7, 49, 6.5, 1.4, 8.7, 18, 809, 0, 52, 8.8, 1.8, 1], [['1 oz (28 g)', 28]]],
  ['Peanuts, dry roasted', 'Nuts & Seeds', [587, 24.4, 21.5, 49.7, 8, 4.2, 6.9, 6, 634, 0, 54, 2.3, 0, 0], [['1 oz (28 g)', 28]]],

  // ── Fats & Oils ───────────────────────────────────────────────────────────
  ['Olive oil, extra virgin', 'Fats & Oils', [884, 0, 0, 100, 0, 0, 13.8, 2, 1, 0, 1, 0.6, 0, 0], [['1 tbsp (14 g)', 14], ['1 tsp (5 g)', 5]]],
  ['Coconut oil', 'Fats & Oils', [892, 0, 0, 99.1, 0, 0, 82.5, 0, 0, 0, 1, 0.1, 0, 0], [['1 tbsp (14 g)', 14]]],
  ['Mayonnaise, regular', 'Fats & Oils', [680, 1, 0.6, 74.9, 0, 0.6, 11.7, 635, 20, 42, 8, 0.2, 0, 39], [['1 tbsp (14 g)', 14]]],

  // ── Beverages ─────────────────────────────────────────────────────────────
  ['Coffee, brewed, black', 'Beverages', [1, 0.1, 0, 0, 0, 0, 0.002, 2, 49, 0, 2, 0, 0, 0], [['1 cup (237 g)', 237], ['16 oz (473 g)', 473]]],
  ['Orange juice, not from concentrate', 'Beverages', [45, 0.7, 10.4, 0.2, 0.2, 8.4, 0.02, 1, 200, 0, 11, 0.2, 50, 10], [['1 cup (248 g)', 248], ['8 oz', 248]]],
  ['Cola, regular', 'Beverages', [42, 0.1, 10.6, 0, 0, 8.8, 0, 4, 2, 0, 2, 0.1, 0, 0], [['1 can (368 g)', 368], ['1 bottle (591 g)', 591]]],
  ['Beer, regular 5% ABV', 'Beverages', [43, 0.5, 3.6, 0, 0, 0, 0, 4, 27, 0, 4, 0, 0, 0], [['1 can (356 g)', 356], ['1 pint', 473]]],
  ['Red wine', 'Beverages', [85, 0.1, 2.6, 0, 0, 0.6, 0, 4, 127, 0, 8, 0.5, 0, 0], [['5 oz glass (147 g)', 147]]],
  ['Almond milk, unsweetened', 'Beverages', [15, 0.6, 0.6, 1.2, 0.3, 0, 0.1, 72, 67, 0, 184, 0.3, 0, 0], [['1 cup (240 g)', 240]]],
  ['Oat milk, original', 'Beverages', [50, 1.3, 7.9, 1.5, 0.8, 3.3, 0.2, 42, 158, 0, 146, 0.2, 0, 0], [['1 cup (240 g)', 240]]],
  ['Sports drink', 'Beverages', [26, 0, 6.5, 0, 0, 6, 0, 41, 12, 0, 0, 0, 0, 0], [['20 oz bottle (591 g)', 591], ['1 cup', 240]]],

  // ── Snacks & Sweets ──────────────────────────────────────────────────────
  ['Potato chips, salted', 'Snacks & Sweets', [536, 7, 53, 34.6, 4.4, 0.2, 3.1, 525, 1275, 0, 24, 1.6, 31, 0], [['1 oz (28 g)', 28], ['1 small bag', 43]]],
  ['Tortilla chips', 'Snacks & Sweets', [489, 7, 63.4, 23.4, 5.3, 1.2, 3, 400, 205, 0, 145, 1.5, 0, 0], [['1 oz (28 g)', 28]]],
  ['Popcorn, air-popped', 'Snacks & Sweets', [387, 12.9, 77.8, 4.5, 14.5, 0.9, 0.6, 8, 329, 0, 7, 3.2, 0, 0], [['3 cups (24 g)', 24], ['1 cup', 8]]],
  ['Dark chocolate, 70-85%', 'Snacks & Sweets', [598, 7.8, 45.9, 42.6, 10.9, 24, 24.5, 20, 715, 3, 73, 11.9, 0, 2], [['1 oz (28 g)', 28], ['1 square (10 g)', 10]]],
  ['Milk chocolate bar', 'Snacks & Sweets', [535, 7.6, 59.4, 29.7, 3.4, 51.5, 18.5, 79, 372, 23, 189, 2.4, 0, 69], [['1 bar (43 g)', 43]]],
  ['Ice cream, vanilla', 'Snacks & Sweets', [207, 3.5, 23.6, 11, 0.7, 21.2, 6.8, 80, 199, 44, 128, 0.1, 0.6, 118], [['1/2 cup (66 g)', 66], ['1 cup', 132]]],
  ['Chocolate chip cookie', 'Snacks & Sweets', [488, 5.1, 63.9, 24.3, 2.4, 35.6, 8.4, 313, 168, 22, 30, 2.5, 0, 30], [['1 cookie (16 g)', 16], ['2 cookies', 32]]],
  ['Donut, glazed', 'Snacks & Sweets', [452, 4.9, 50.8, 25.3, 1.3, 24.4, 12.3, 373, 87, 4, 21, 1.5, 0, 3], [['1 donut (60 g)', 60]]],
  ['Pretzels, hard', 'Snacks & Sweets', [384, 10, 80.4, 2.9, 3.4, 2.2, 0.6, 1240, 148, 0, 27, 4.6, 0, 0], [['1 oz (28 g)', 28]]],

  // ── Bars, Shakes & Supplements ───────────────────────────────────────────
  ['Whey protein powder, vanilla', 'Supplements', [400, 76.7, 10, 3.3, 1.7, 3.3, 1.7, 500, 500, 33, 500, 1.2, 0, 0], [['1 scoop (30 g)', 30], ['2 scoops', 60]]],
  ['Plant protein powder, chocolate', 'Supplements', [370, 66.7, 14.8, 5.6, 7.4, 3.7, 1.1, 481, 741, 0, 296, 8.9, 0, 0], [['1 scoop (27 g)', 27]]],
  ['Protein bar, chocolate chip', 'Supplements', [340, 32, 42, 12, 16, 2, 5, 300, 300, 10, 200, 3.6, 0, 0], [['1 bar (60 g)', 60]]],
  ['Granola bar, oats & honey', 'Supplements', [471, 8.2, 64.7, 19.4, 5.9, 23.5, 2.4, 288, 259, 0, 47, 2.1, 0, 0], [['1 bar (42 g)', 42], ['2 bars', 84]]],
  ['Meal replacement shake', 'Supplements', [67, 4.2, 7.5, 2.5, 1.3, 1.7, 0.4, 88, 158, 4, 125, 1.5, 6.3, 63], [['1 bottle (330 g)', 330]]],

  // ── Restaurant & Fast Food ───────────────────────────────────────────────
  ['Cheeseburger, quarter pound', 'Restaurant', [254, 14.1, 19.7, 12.9, 1.1, 4.4, 5.9, 508, 219, 45, 106, 2.3, 0.8, 42], [['1 burger (199 g)', 199]]],
  ['French fries, medium', 'Restaurant', [312, 3.4, 41.4, 14.9, 3.8, 0.3, 2.3, 210, 579, 0, 15, 0.7, 6.2, 0], [['1 medium (117 g)', 117], ['1 small', 71], ['1 large', 154]]],
  ['Cheese pizza, thin crust', 'Restaurant', [266, 11.4, 33, 9.7, 2.3, 3.6, 4.3, 598, 172, 22, 226, 2.5, 0.4, 65], [['1 slice (107 g)', 107], ['2 slices', 214]]],
  ['Pepperoni pizza', 'Restaurant', [298, 12.3, 32.5, 12.8, 2.2, 3.4, 5.3, 730, 195, 27, 216, 2.6, 0.3, 71], [['1 slice (111 g)', 111]]],
  ['Chicken burrito bowl', 'Restaurant', [128, 9.4, 12.1, 4.4, 3, 1.3, 1.3, 297, 244, 24, 42, 1, 3.4, 22], [['1 bowl (510 g)', 510]]],
  ['Caesar salad with chicken', 'Restaurant', [148, 10.7, 4.3, 9.8, 1.2, 1.4, 2.3, 372, 197, 33, 78, 0.8, 4.6, 128], [['1 entrée salad (330 g)', 330]]],
  ['Sushi roll, California', 'Restaurant', [155, 5.1, 27.5, 2.8, 2.1, 4.1, 0.5, 428, 96, 9, 21, 0.6, 0.9, 12], [['1 roll, 6 pieces (170 g)', 170]]],
  ['Pad Thai with chicken', 'Restaurant', [181, 9.1, 23.4, 6.1, 1.5, 6.3, 1.2, 495, 197, 31, 43, 1.3, 5.1, 21], [['1 order (400 g)', 400]]],
  ['Chicken noodle soup', 'Restaurant', [30, 1.6, 3.7, 0.9, 0.3, 0.4, 0.24, 343, 22, 3, 7, 0.3, 0, 10], [['1 cup (241 g)', 241], ['1 bowl', 400]]],

  // ── Condiments & Sauces ──────────────────────────────────────────────────
  ['Ketchup', 'Condiments', [101, 1.0, 25.8, 0.1, 0.3, 21.8, 0.03, 907, 380, 0, 15, 0.4, 4.1, 21], [['1 tbsp (17 g)', 17]]],
  ['Mustard, yellow', 'Condiments', [67, 4.4, 5.8, 3.3, 3.3, 1.1, 0.2, 1104, 152, 0, 63, 1.6, 0.3, 4], [['1 tsp (5 g)', 5]]],
  ['Soy sauce', 'Condiments', [53, 8.1, 4.9, 0.6, 0.8, 0.4, 0.08, 5493, 435, 0, 33, 1.4, 0, 0], [['1 tbsp (16 g)', 16]]],
  ['Ranch dressing', 'Condiments', [430, 1.3, 6.4, 44.7, 0, 4.5, 6.9, 1029, 78, 26, 45, 0.1, 0.6, 30], [['2 tbsp (29 g)', 29]]],
  ['Salsa', 'Condiments', [29, 1.5, 6.6, 0.2, 1.9, 3.3, 0.02, 711, 275, 0, 33, 0.7, 3.2, 27], [['2 tbsp (32 g)', 32], ['1/4 cup', 64]]],
  ['Marinara sauce', 'Condiments', [55, 1.6, 8.1, 1.9, 1.8, 5.3, 0.28, 388, 356, 0, 24, 0.9, 6.1, 21], [['1/2 cup (125 g)', 125]]],
  ['Honey', 'Condiments', [304, 0.3, 82.4, 0, 0.2, 82.1, 0, 4, 52, 0, 6, 0.4, 0.5, 0], [['1 tbsp (21 g)', 21], ['1 tsp', 7]]],
  ['Maple syrup, pure', 'Condiments', [260, 0, 67, 0.1, 0, 60.4, 0.01, 12, 212, 0, 102, 0.1, 0, 0], [['1 tbsp (20 g)', 20], ['1/4 cup', 80]]],
]
const CARDIO_ROWS = [
  ['Walking, 2.0 mph (slow)', 2.8, 'Walking'],
  ['Walking, 3.0 mph (moderate)', 3.5, 'Walking'],
  ['Walking, 3.5 mph (brisk)', 4.3, 'Walking'],
  ['Walking, 4.0 mph (very brisk)', 5.0, 'Walking'],
  ['Hiking, general', 6.0, 'Walking'],
  ['Hiking, uphill with pack', 7.8, 'Walking'],
  ['Running, 5 mph (12 min/mile)', 8.3, 'Running'],
  ['Running, 6 mph (10 min/mile)', 9.8, 'Running'],
  ['Running, 7 mph (8.5 min/mile)', 11.0, 'Running'],
  ['Running, 8 mph (7.5 min/mile)', 11.8, 'Running'],
  ['Running, 10 mph (6 min/mile)', 14.5, 'Running'],
  ['Treadmill, jogging', 7.0, 'Running'],
  ['Cycling, 10-12 mph (light)', 6.8, 'Cycling'],
  ['Cycling, 12-14 mph (moderate)', 8.0, 'Cycling'],
  ['Cycling, 14-16 mph (vigorous)', 10.0, 'Cycling'],
  ['Cycling, 16-19 mph (racing)', 12.0, 'Cycling'],
  ['Stationary bike, moderate', 7.0, 'Cycling'],
  ['Spin class', 8.5, 'Cycling'],
  ['Swimming, freestyle, light', 5.8, 'Swimming'],
  ['Swimming, freestyle, vigorous', 9.8, 'Swimming'],
  ['Swimming laps, breaststroke', 10.3, 'Swimming'],
  ['Water aerobics', 5.5, 'Swimming'],
  ['Elliptical trainer, moderate', 5.0, 'Gym Cardio'],
  ['Rowing machine, moderate', 7.0, 'Gym Cardio'],
  ['Rowing machine, vigorous', 8.5, 'Gym Cardio'],
  ['Stair climber', 9.0, 'Gym Cardio'],
  ['Jump rope, moderate', 11.8, 'Gym Cardio'],
  ['HIIT, general', 8.0, 'Gym Cardio'],
  ['Circuit training', 7.2, 'Gym Cardio'],
  ['Rowing, outdoor', 7.0, 'Gym Cardio'],
  ['Basketball, game', 8.0, 'Sports'],
  ['Soccer, casual', 7.0, 'Sports'],
  ['Soccer, competitive', 10.0, 'Sports'],
  ['Tennis, singles', 8.0, 'Sports'],
  ['Tennis, doubles', 6.0, 'Sports'],
  ['Golf, walking with clubs', 4.8, 'Sports'],
  ['Volleyball, recreational', 4.0, 'Sports'],
  ['Boxing, sparring', 7.8, 'Sports'],
  ['Martial arts', 10.3, 'Sports'],
  ['Rock climbing', 8.0, 'Sports'],
  ['Skiing, downhill, moderate', 5.3, 'Sports'],
  ['Snowboarding', 5.3, 'Sports'],
  ['Yoga, hatha', 2.5, 'Mind & Body'],
  ['Yoga, power / vinyasa', 4.0, 'Mind & Body'],
  ['Pilates', 3.0, 'Mind & Body'],
  ['Stretching', 2.3, 'Mind & Body'],
  ['Tai chi', 3.0, 'Mind & Body'],
  ['Dancing, general', 4.5, 'Mind & Body'],
  ['Gardening', 3.8, 'Daily Life'],
  ['House cleaning, general', 3.3, 'Daily Life'],
  ['Mowing the lawn', 5.0, 'Daily Life'],
  ['Shovelling snow', 6.0, 'Daily Life'],
  ['Playing with children, vigorous', 5.8, 'Daily Life'],
]

const STRENGTH_ROWS = [
  ['Barbell Back Squat', 'Legs'],
  ['Front Squat', 'Legs'],
  ['Leg Press', 'Legs'],
  ['Romanian Deadlift', 'Legs'],
  ['Walking Lunge', 'Legs'],
  ['Leg Extension', 'Legs'],
  ['Leg Curl', 'Legs'],
  ['Calf Raise', 'Legs'],
  ['Conventional Deadlift', 'Back'],
  ['Barbell Row', 'Back'],
  ['Pull-Up', 'Back'],
  ['Chin-Up', 'Back'],
  ['Lat Pulldown', 'Back'],
  ['Seated Cable Row', 'Back'],
  ['Face Pull', 'Back'],
  ['Barbell Bench Press', 'Chest'],
  ['Incline Dumbbell Press', 'Chest'],
  ['Dumbbell Fly', 'Chest'],
  ['Push-Up', 'Chest'],
  ['Cable Crossover', 'Chest'],
  ['Chest Dip', 'Chest'],
  ['Overhead Press', 'Shoulders'],
  ['Dumbbell Shoulder Press', 'Shoulders'],
  ['Lateral Raise', 'Shoulders'],
  ['Rear Delt Fly', 'Shoulders'],
  ['Upright Row', 'Shoulders'],
  ['Barbell Curl', 'Arms'],
  ['Dumbbell Hammer Curl', 'Arms'],
  ['Preacher Curl', 'Arms'],
  ['Triceps Pushdown', 'Arms'],
  ['Skull Crusher', 'Arms'],
  ['Close-Grip Bench Press', 'Arms'],
  ['Plank', 'Core'],
  ['Hanging Leg Raise', 'Core'],
  ['Cable Crunch', 'Core'],
  ['Russian Twist', 'Core'],
  ['Ab Wheel Rollout', 'Core'],
  ['Kettlebell Swing', 'Full Body'],
  ['Clean and Press', 'Full Body'],
  ['Burpee', 'Full Body'],
  ['Thruster', 'Full Body'],
  ['Farmer’s Carry', 'Full Body'],
]


/* ---------- Builders ---------- */
function buildFoods(rows) {
  return rows.map((row, i) => {
    const [name, category, p, servings, brand, barcode] = row;
    const list = servings.map(([label, grams]) => ({ label, grams, factor: grams / 100 }));
    if (!list.some(s => s.grams === 100)) list.push({ label: '100 g', grams: 100, factor: 1 });
    list.push({ label: '1 g', grams: 1, factor: 0.01 });
    const food = {
      id: 'db-' + i + '-' + name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      name, category, source: 'database', verified: true,
      servings: list, defaultServing: 0,
      nutrients: {
        calories: p[0], protein: p[1], carbs: p[2], fat: p[3],
        fiber: p[4], sugar: p[5], satFat: p[6], sodium: p[7],
        potassium: p[8], cholesterol: p[9], calcium: p[10], iron: p[11],
        vitaminC: p[12], vitaminA: p[13],
      },
    };
    // Stored nutrients are per 100 g; the default serving scales from there.
    food.per100 = true;
    if (brand) food.brand = brand;
    if (barcode) food.barcode = barcode;
    return food;
  });
}

const FOOD_DATABASE = buildFoods(FOOD_ROWS);

const BARCODE_INDEX = {};
FOOD_DATABASE.forEach(f => { if (f.barcode) BARCODE_INDEX[f.barcode] = f.id; });

const FOOD_CATEGORIES = [...new Set(FOOD_DATABASE.map(f => f.category))].sort();

const CARDIO_EXERCISES = CARDIO_ROWS.map(([name, met, category]) => ({
  id: 'cardio-' + name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
  name, met, category, type: 'cardio',
}));

const STRENGTH_EXERCISES = STRENGTH_ROWS.map(([name, category]) => ({
  id: 'str-' + name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
  name, category, type: 'strength',
}));

const EXERCISE_DATABASE = CARDIO_EXERCISES.concat(STRENGTH_EXERCISES);

/* ---------- Activity levels & fasting protocols ---------- */
const ACTIVITY_FACTORS = {
  'sedentary': 1.25, 'lightly-active': 1.425, 'active': 1.55, 'very-active': 1.725,
};
const ACTIVITY_LABELS = {
  'sedentary': 'Not Very Active — desk job, little walking',
  'lightly-active': 'Lightly Active — on your feet a good part of the day',
  'active': 'Active — walking / manual work most of the day',
  'very-active': 'Very Active — hard physical labour or heavy training',
};
const FASTING_PROTOCOLS = [
  { hours: 12, label: '12:12 — Beginner' },
  { hours: 14, label: '14:10 — Easing in' },
  { hours: 16, label: '16:8 — Most popular' },
  { hours: 18, label: '18:6 — Intermediate' },
  { hours: 20, label: '20:4 — Warrior' },
  { hours: 24, label: '24 h — Full-day fast' },
];
const MEASUREMENT_KEYS = [
  { key: 'neck', label: 'Neck' }, { key: 'chest', label: 'Chest' },
  { key: 'waist', label: 'Waist' }, { key: 'hips', label: 'Hips' },
  { key: 'thigh', label: 'Thigh' }, { key: 'arm', label: 'Arm' },
  { key: 'calf', label: 'Calf' },
];
