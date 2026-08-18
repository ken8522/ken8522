/* The in-app guide. Plain language, no nutrition jargon left unexplained. */
const INSTRUCTIONS_HTML = `
<section class="card guide">
  <h2 class="guide-h1">How to Use NutriTrack Pro</h2>
  <p class="lead">This app keeps track of what you eat, how much you move, and how your body
  changes over time. You write things down, and it does all the maths for you.</p>
  <p>There is no account and no subscription, and it works without the internet (except when you
  search Open Food Facts). Everything you type stays on this computer.</p>
</section>

<section class="card guide">
  <h2 class="guide-h2">Start here: three steps</h2>
  <ol class="steps">
    <li><span class="step-n">1</span><div><strong>Set your goals.</strong> Open the
      <span class="pill">Goals</span> tab and fill in your sex, age, height, activity level and what
      you want to do — lose, maintain or gain. The app works out how many calories that means.</div></li>
    <li><span class="step-n">2</span><div><strong>Log your food.</strong> Go to
      <span class="pill">Diary</span> and add what you eat as you eat it.</div></li>
    <li><span class="step-n">3</span><div><strong>Check back in a week.</strong> Open
      <span class="pill">Insights</span> for a plain-English summary of how the week actually went.</div></li>
  </ol>
</section>

<section class="card guide">
  <h2 class="guide-h2">What a calorie is</h2>
  <p>A calorie is a unit of energy, the way a kilometre is a unit of distance. Food supplies energy,
  and your body spends it all day, even while you sleep.</p>
  <ul class="plain-list">
    <li>Eat <strong>fewer</strong> calories than you burn and you generally lose weight.</li>
    <li>Eat <strong>more</strong> and you generally gain.</li>
    <li>Eat <strong>about the same</strong> and your weight holds steady.</li>
  </ul>
  <p>The app does not decide anything for you. It keeps score so you can see what is really
  happening instead of guessing.</p>
</section>

<section class="card guide">
  <h2 class="guide-h2">Finding food</h2>
  <p>Press <span class="pill">+ Add food</span> under any meal. You then have several ways to find
  what you ate:</p>
  <ul class="plain-list">
    <li><strong>Search</strong> — type part of a name. The built-in table has whole foods, meals and
      restaurant items, with full nutrition for each.</li>
    <li><strong>Open Food Facts</strong> — tick the box to also search a free, public database of
      millions of packaged products from around the world. This one needs the internet.</li>
    <li><strong>Barcode</strong> — press the 🔎 button. If your browser can use the camera it will
      scan; otherwise just type the number printed under the barcode. Either way it looks the product up.</li>
    <li><strong>Recent</strong> and <strong>Frequent</strong> — the things you log most, one tap away.</li>
    <li><strong>Meals</strong> — a whole saved combination, such as your usual breakfast, logged at once.</li>
    <li><strong>Quick add</strong> — when you only know the calories, enter that number and move on.</li>
  </ul>
  <p>You can also tick several foods and add them together with the <em>Add selected</em> button.</p>
  <p class="note">A word on Open Food Facts: it is filled in by volunteers, so some products are
  missing nutrients. When a value is missing the app shows a dash rather than pretending it is zero.
  That is why some days show "—" in the nutrient table.</p>
</section>

<section class="card guide">
  <h2 class="guide-h2">The Dashboard</h2>
  <p>The ring at the top shows calories left for the day. Underneath it the sum is spelled out:</p>
  <p class="equation">Goal − Food + Exercise = Remaining</p>
  <p>Exercise is <em>added back</em>, because moving more earns you a little more food. If you would
  rather your goal stayed fixed no matter how much you train, turn that off in
  <span class="pill">Settings</span>.</p>
  <p>The <strong>nutrition score</strong> out of 100 is a rough quality rating. It goes up with
  enough protein and fibre, and down with a lot of saturated fat, sugar, salt, or eating far over
  your goal. It is a nudge, not a grade.</p>
</section>

<section class="card guide">
  <h2 class="guide-h2">Macros and micros</h2>
  <p><strong>Macronutrients</strong> — "macros" — are the three things food is mostly made of:</p>
  <ul class="plain-list">
    <li><strong>Carbohydrates</strong> are the body's quickest fuel. Bread, rice, pasta, fruit.</li>
    <li><strong>Fat</strong> stores energy and helps absorb some vitamins. Oil, butter, nuts, cheese.</li>
    <li><strong>Protein</strong> builds and repairs muscle. Meat, fish, eggs, beans, tofu.</li>
  </ul>
  <p><strong>Micronutrients</strong> are the vitamins and minerals you need in much smaller amounts —
  iron, calcium, potassium and so on. The <span class="pill">Nutrition</span> tab shows all of them
  against your targets, either for one day or as a seven-day average, which is the more useful view.</p>
  <p>Some rows are marked <em>limit</em>. Those are ceilings you want to stay under, such as sodium
  and saturated fat, rather than targets to hit.</p>
</section>

<section class="card guide">
  <h2 class="guide-h2">The premium features, explained simply</h2>
  <ul class="plain-list">
    <li><strong>Per-meal targets</strong> — split your daily calories across breakfast, lunch, dinner
      and snacks so you know mid-morning whether you are on track.</li>
    <li><strong>Calorie cycling</strong> — a different goal for each day of the week. Useful if you
      train hard on some days and rest on others.</li>
    <li><strong>Macros by grams</strong> — instead of percentages, pin exact gram targets. Handy if a
      coach gave you numbers.</li>
    <li><strong>Net carbs</strong> — carbohydrates minus fibre. Low-carb and keto plans count this way
      because fibre is not digested for energy.</li>
    <li><strong>Recipes</strong> — enter a dish once with all its ingredients and how many servings it
      makes. The app works out the nutrition of one serving, and it becomes a food you can log.</li>
    <li><strong>Fasting timer</strong> — if you eat within a set window each day, this times it and
      keeps your history.</li>
    <li><strong>Insights</strong> — a weekly report written from your own numbers.</li>
    <li><strong>CSV export</strong> — your diary, measurements and workouts as spreadsheet files.</li>
  </ul>
</section>

<section class="card guide">
  <h2 class="guide-h2">Progress</h2>
  <p>Log your weight and, after two entries, a chart appears. The lighter line is each weigh-in; the
  green line is a <strong>seven-day average</strong>.</p>
  <p class="note">Watch the green line, not the dots. Your weight swings up and down by a kilogram or
  more from day to day because of water, salt and food still being digested. None of that is fat.
  The average smooths the noise out so you can see the real direction. Weigh yourself at the same
  time of day, ideally first thing in the morning.</p>
  <p>The same tab tracks body measurements, a 28-day consistency map, your logging streak, and
  progress photos. Photos are shrunk and stored on this computer only.</p>
</section>

<section class="card guide">
  <h2 class="guide-h2">Understanding your calorie goal</h2>
  <ul class="plain-list">
    <li><strong>BMR</strong> (Basal Metabolic Rate) is roughly what you would burn lying in bed all
      day. Breathing, thinking and keeping your heart beating all cost energy.</li>
    <li><strong>Maintenance</strong> is your BMR plus everything else you do. Eat this much and your
      weight tends to hold.</li>
    <li><strong>Daily goal</strong> is maintenance adjusted for the result you asked for.</li>
  </ul>
  <p>Losing a kilogram of body fat takes roughly 7,700 calories, so half a kilo a week works out to
  about 550 fewer calories a day. The app will not set a goal below a safe floor, however aggressive
  a rate you pick.</p>
  <p class="note">These are estimates from a standard formula and carry about ±10% individual
  variation. If the scale is not doing what the maths predicted after three or four weeks, adjust
  your goal — real people differ from formulas.</p>
</section>

<section class="card guide">
  <h2 class="guide-h2">Keeping your data safe</h2>
  <p>Everything lives in this browser on this computer. That is private, but it also means it can be
  lost:</p>
  <ul class="plain-list">
    <li>Clearing your browser history or site data erases it.</li>
    <li>A different browser shows a separate, empty copy. Chrome and Edge do not share.</li>
    <li>Moving the app folder also starts a fresh copy.</li>
  </ul>
  <p>So export a backup now and then from <span class="pill">Settings</span>. That file restores
  everything, and moves it to another computer.</p>
</section>

<section class="card guide">
  <h2 class="guide-h2">Tips that make this stick</h2>
  <ul class="plain-list">
    <li><strong>Log as you eat.</strong> Reconstructing the day at bedtime is how people quit.</li>
    <li><strong>Log the bad days too.</strong> Skipping the pizza makes the charts useless, and nobody
      else can see this.</li>
    <li><strong>Close enough is fine.</strong> Roughly right every day beats perfect for three days
      and then abandoned.</li>
    <li><strong>Judge by weeks.</strong> One day tells you nothing. Four weeks tells you almost everything.</li>
  </ul>
</section>

<section class="card guide">
  <h2 class="guide-h2">Common questions</h2>
  <div class="faq"><strong>I logged food but nothing changed.</strong> Check the date at the top —
  you may be on a different day. Press <span class="pill">Jump to today</span>.</div>
  <div class="faq"><strong>The barcode scanner will not open the camera.</strong> Most desktop
  browsers do not offer the scanning API. Type the number under the barcode instead; the lookup is
  identical.</div>
  <div class="faq"><strong>Open Food Facts found nothing.</strong> You may be offline, or the product
  is not in the database yet. You can create the food yourself with the label numbers, and it is
  saved for next time.</div>
  <div class="faq"><strong>Everything disappeared.</strong> You are probably in a different browser
  or opening the app from a different folder. Restore from a backup file if you have one.</div>
  <div class="faq"><strong>Should I eat back exercise calories?</strong> Your call. Burn estimates
  from any tracker tend to run high, so many people eat back only about half.</div>
</section>

<section class="card guide">
  <p class="disclaimer"><strong>Please read.</strong> This is a tracking tool, not a doctor or a
  dietitian. Nutrition values are estimates — check the package for exact numbers. If you are under
  18, pregnant, managing a condition such as diabetes, or have ever struggled with disordered eating,
  talk to a qualified professional before setting calorie targets for yourself.</p>
</section>
`;
