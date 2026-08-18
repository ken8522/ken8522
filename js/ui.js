/* NutriTrack Pro — screens and wiring. */
(function () {
  'use strict';

  let currentDate = today();
  let currentTab = 'dashboard';
  let sheetContext = { meal: 'breakfast', mode: 'diary', recipeId: null, mealId: null };
  let selectedFood = null;
  let multiSelect = [];
  let searchSeq = 0;
  let progressRange = 90;
  let nutritionMode = 'day';

  const $ = id => document.getElementById(id);
  const el = (tag, cls, html) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const DATE_TABS = ['dashboard', 'diary', 'nutrition', 'exercise'];

  function toast(msg) {
    const t = $('toast');
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(t._timer);
    t._timer = setTimeout(() => { t.hidden = true; }, 2600);
  }

  /* ================= Shell ================= */
  function render() {
    $('dateBar').hidden = DATE_TABS.indexOf(currentTab) === -1;
    $('dateLabel').textContent = formatDate(currentDate);
    const main = $('main');
    main.innerHTML = '';
    const fn = {
      dashboard: screenDashboard, diary: screenDiary, nutrition: screenNutrition,
      exercise: screenExercise, progress: screenProgress, insights: screenInsights,
      foods: screenFoods, fasting: screenFasting, goals: screenGoals,
      settings: screenSettings, instructions: screenInstructions,
    }[currentTab];
    main.appendChild(fn());
    Charts.bindTips(main);
  }

  function switchTab(name) {
    currentTab = name;
    document.querySelectorAll('.tab').forEach(b => b.classList.toggle('active', b.dataset.tab === name));
    window.scrollTo(0, 0);
    render();
  }

  function card(title, bodyNode, actionHTML) {
    const c = el('section', 'card');
    if (title) {
      const h = el('div', 'card-head');
      h.appendChild(el('h2', 'card-title', esc(title)));
      if (actionHTML) h.appendChild(el('div', 'card-action', actionHTML));
      c.appendChild(h);
    }
    if (bodyNode) c.appendChild(bodyNode);
    return c;
  }

  /* ================= Dashboard ================= */
  function screenDashboard() {
    const wrap = el('div');
    const d = daySummary(currentDate);
    const p = state.profile;
    const eaten = Math.round(d.totals.calories || 0);

    // Calorie ring
    const ringBody = el('div', 'ring-row');
    ringBody.innerHTML =
      Charts.ring({
        value: eaten, max: d.goal, centerValue: fmtNum(Math.abs(d.remaining)),
        centerLabel: d.remaining >= 0 ? 'remaining' : 'over',
        subLabel: fmtNum(eaten) + ' / ' + fmtNum(d.goal) + ' kcal',
        aria: 'Calories remaining',
      }) +
      '<div class="ring-side">' +
        equationRow('Base goal', fmtNum(d.baseGoal)) +
        equationRow('Food', '−' + fmtNum(eaten)) +
        (p.exerciseAdjustsGoal ? equationRow('Exercise', '+' + fmtNum(d.exerciseCalories)) : '') +
        '<div class="eq-total"><span>Remaining</span><strong class="' + (d.remaining < 0 ? 'over' : '') + '">' + fmtNum(d.remaining) + '</strong></div>' +
        '<div class="score-line">Nutrition score <strong>' + d.score + '</strong>/100</div>' +
      '</div>';
    wrap.appendChild(card('Calories', ringBody));

    // Macros
    const t = d.totals, tg = d.macroTargets;
    const macroBody = el('div', 'macro-panel');
    macroBody.innerHTML =
      '<div class="donut-col">' +
        Charts.donut({
          parts: [
            { label: 'Carbs', value: (t.carbs || 0) * 4, color: 'var(--series-1)' },
            { label: 'Fat', value: (t.fat || 0) * 9, color: 'var(--series-2)' },
            { label: 'Protein', value: (t.protein || 0) * 4, color: 'var(--series-3)' },
          ],
          centerValue: fmtNum(eaten), centerLabel: 'kcal', aria: 'Macro split',
        }) + '</div>' +
      '<div class="macro-col">' +
        macroBar('Carbs', p.netCarbMode ? netCarbs(t) : t.carbs, tg.carbs, 'var(--series-1)', p.netCarbMode ? 'net carbs' : '') +
        macroBar('Fat', t.fat, tg.fat, 'var(--series-2)') +
        macroBar('Protein', t.protein, tg.protein, 'var(--series-3)') +
      '</div>';
    wrap.appendChild(card(p.netCarbMode ? 'Macros (net carb mode)' : 'Macros', macroBody));

    // Meal budget
    const mealBody = el('div');
    MEAL_SLOTS.forEach(m => {
      const cal = Math.round(d.mealTotals[m].calories || 0);
      const goal = mealCalorieGoal(m, d.baseGoal);
      const row = el('div', 'meal-mini');
      row.innerHTML =
        '<span class="mm-name">' + MEAL_LABELS[m] + '</span>' +
        '<div class="mm-track"><div class="mm-fill" style="width:' + Math.min(100, goal ? cal / goal * 100 : 0) + '%;background:' +
          (goal && cal > goal ? 'var(--critical)' : 'var(--accent)') + '"></div></div>' +
        '<span class="mm-val">' + fmtNum(cal) + (goal ? ' / ' + fmtNum(goal) : '') + '</span>';
      row.addEventListener('click', () => { switchTab('diary'); });
      mealBody.appendChild(row);
    });
    wrap.appendChild(card('Calories by meal', mealBody));

    // Water
    wrap.appendChild(waterCard(d));

    // Week strip + streak
    const dates = rangeEnding(currentDate, 14);
    const strip = el('div');
    strip.innerHTML = Charts.bars({
      data: dates.map(ds => {
        const s = daySummary(ds);
        return { label: formatDate(ds), tick: fromISO(ds).getDate(), value: Math.round(s.totals.calories || 0), sub: fmtNum(s.totals.calories || 0) + ' kcal' };
      }),
      goal: d.baseGoal, height: 170, aria: 'Calories over the last 14 days',
    });
    wrap.appendChild(card('Last 14 days', strip));

    const stats = el('div', 'tile-grid');
    const cs = currentStreak();
    stats.innerHTML =
      tile(cs + (cs === 1 ? ' day' : ' days'), 'Current streak') +
      tile(formatWeight(currentWeight(), p.units), 'Current weight') +
      tile(bmiOf(currentWeight(), p.heightCm).toFixed(1), 'BMI — ' + bmiCategory(bmiOf(currentWeight(), p.heightCm)).label) +
      tile(fmtNum(d.exerciseCalories), 'Burned today');
    wrap.appendChild(card('At a glance', stats));

    const done = el('div', 'row-between');
    done.innerHTML = '<span class="muted">Marking a day complete builds your streak.</span>';
    const btn = el('button', d.complete ? 'secondary-btn' : 'primary-btn', d.complete ? '✓ Day complete' : 'Mark day complete');
    btn.addEventListener('click', () => {
      const i = state.completedDays.indexOf(currentDate);
      if (i === -1) state.completedDays.push(currentDate); else state.completedDays.splice(i, 1);
      save(); render();
    });
    done.appendChild(btn);
    wrap.appendChild(card(null, done));
    return wrap;
  }

  const equationRow = (label, val) => '<div class="eq-row"><span>' + label + '</span><span>' + val + '</span></div>';
  const tile = (num, lbl) => '<div class="tile"><div class="tile-num">' + esc(num) + '</div><div class="tile-lbl">' + esc(lbl) + '</div></div>';

  function macroBar(name, val, goal, color, note) {
    const v = Math.round(val || 0);
    const pct = goal ? Math.min(100, v / goal * 100) : 0;
    return '<div class="macro-row">' +
      '<span class="macro-name">' + name + (note ? ' <em>' + note + '</em>' : '') + '</span>' +
      '<div class="macro-track"><div class="macro-fill" style="width:' + pct + '%;background:' + color + '"></div></div>' +
      '<span class="macro-val">' + v + ' / ' + goal + ' g</span></div>';
  }

  function waterCard(d) {
    const p = state.profile;
    const cup = p.waterCupMl || 250;
    const cups = Math.round(d.waterMl / cup);
    const goalCups = Math.round(p.waterGoalMl / cup);
    const body = el('div', 'water-row');
    const minus = el('button', 'water-btn', '−');
    const plus = el('button', 'water-btn', '+');
    const cupsWrap = el('div', 'water-cups');
    for (let i = 0; i < Math.max(goalCups, cups); i++) {
      const s = el('span', 'water-cup' + (i < cups ? ' filled' : ''), '💧');
      cupsWrap.appendChild(s);
    }
    const setWater = ml => {
      const rec = state.water.find(w => w.date === currentDate);
      if (rec) rec.ml = Math.max(0, ml); else state.water.push({ date: currentDate, ml: Math.max(0, ml) });
      save(); render();
    };
    minus.addEventListener('click', () => setWater(d.waterMl - cup));
    plus.addEventListener('click', () => setWater(d.waterMl + cup));
    body.appendChild(minus); body.appendChild(cupsWrap); body.appendChild(plus);
    return card('Water — ' + cups + ' / ' + goalCups + ' cups (' + d.waterMl + ' / ' + p.waterGoalMl + ' ml)', body);
  }

  /* ================= Diary ================= */
  function screenDiary() {
    const wrap = el('div');
    const d = daySummary(currentDate);

    MEAL_SLOTS.forEach(meal => {
      const entries = d.byMeal[meal];
      const totals = d.mealTotals[meal];
      const goal = mealCalorieGoal(meal, d.baseGoal);
      const body = el('div');

      const head = el('div', 'meal-head');
      head.innerHTML = '<h3>' + MEAL_LABELS[meal] + '</h3>' +
        '<span class="meal-total">' + fmtNum(totals.calories || 0) + (goal ? ' <span class="muted">/ ' + fmtNum(goal) + '</span>' : '') + '</span>';
      body.appendChild(head);
      body.insertAdjacentHTML('beforeend', Charts.stackedBar([
        { label: 'Carbs', value: (totals.carbs || 0) * 4, color: 'var(--series-1)' },
        { label: 'Fat', value: (totals.fat || 0) * 9, color: 'var(--series-2)' },
        { label: 'Protein', value: (totals.protein || 0) * 4, color: 'var(--series-3)' },
      ]));

      entries.forEach(e => body.appendChild(entryRow(e)));

      const actions = el('div', 'meal-actions');
      const addBtn = el('button', 'add-btn', '+ Add food');
      addBtn.addEventListener('click', () => openFoodSheet(meal));
      actions.appendChild(addBtn);
      const copyBtn = el('button', 'link-btn', 'Copy from date');
      copyBtn.addEventListener('click', () => copyMealFrom(meal));
      actions.appendChild(copyBtn);
      if (entries.length) {
        const saveBtn = el('button', 'link-btn', 'Save as meal');
        saveBtn.addEventListener('click', () => saveAsMeal(meal, entries));
        actions.appendChild(saveBtn);
        const clearBtn = el('button', 'link-btn danger', 'Clear');
        clearBtn.addEventListener('click', () => {
          if (!confirm('Remove all ' + entries.length + ' items from ' + MEAL_LABELS[meal] + '?')) return;
          entries.forEach(e => removeEntry(e.id));
          render();
        });
        actions.appendChild(clearBtn);
      }
      body.appendChild(actions);
      wrap.appendChild(card(null, body));
    });

    // Day totals row
    const tot = el('div', 'totals-grid');
    const t = d.totals;
    tot.innerHTML =
      totalCell('Calories', fmtNum(t.calories || 0), fmtNum(d.goal)) +
      totalCell('Carbs', r1(state.profile.netCarbMode ? netCarbs(t) : t.carbs) + ' g', d.macroTargets.carbs + ' g') +
      totalCell('Fat', r1(t.fat) + ' g', d.macroTargets.fat + ' g') +
      totalCell('Protein', r1(t.protein) + ' g', d.macroTargets.protein + ' g') +
      totalCell('Fibre', r1(t.fiber) + ' g', state.profile.nutrientGoals.fiber + ' g') +
      totalCell('Sodium', fmtNum(t.sodium) + ' mg', fmtNum(state.profile.nutrientGoals.sodium) + ' mg');
    wrap.appendChild(card('Day totals', tot));

    // Notes
    const noteBody = el('div');
    const ta = el('textarea', 'note-area');
    ta.value = state.notes[currentDate] || '';
    ta.placeholder = 'Notes for the day — how you felt, what you noticed, anything worth remembering.';
    ta.addEventListener('input', () => { state.notes[currentDate] = ta.value; save(); });
    noteBody.appendChild(ta);
    wrap.appendChild(card('Notes', noteBody));
    return wrap;
  }

  const totalCell = (label, val, goal) =>
    '<div class="tot-cell"><div class="tot-lbl">' + label + '</div><div class="tot-val">' + val + '</div><div class="tot-goal">of ' + goal + '</div></div>';

  function entryRow(e) {
    const n = diaryEntryNutrients(e);
    const serving = (e.food.servings || [])[e.servingIndex];
    const row = el('div', 'entry-row');
    const sub = (e.quantity === 1 ? '' : e.quantity + ' × ') + (serving ? serving.label : '1 serving');
    row.innerHTML =
      '<div class="entry-info">' +
        '<div class="entry-name">' + esc(e.food.name) +
          (e.food.brand ? ' <span class="brand">' + esc(e.food.brand) + '</span>' : '') +
          (e.food.source === 'off' ? '<span class="tag off">OFF</span>' : '') +
          (e.food.source === 'recipe' ? '<span class="tag">RECIPE</span>' : '') +
          (e.food.source === 'custom' ? '<span class="tag">MINE</span>' : '') +
        '</div>' +
        '<div class="entry-sub">' + esc(sub) +
          ' · C ' + r1(n.carbs) + ' · F ' + r1(n.fat) + ' · P ' + r1(n.protein) +
          (state.profile.showTimestamps ? ' · <span class="ts">' + formatClock(e.loggedAt) + '</span>' : '') +
        '</div>' +
      '</div>' +
      '<span class="entry-cal">' + fmtNum(n.calories) + '</span>';
    const del = el('button', 'del-btn', '✕');
    del.title = 'Remove';
    del.addEventListener('click', ev => { ev.stopPropagation(); removeEntry(e.id); render(); });
    row.appendChild(del);
    row.addEventListener('click', () => showFacts(e.food.name, n));
    return row;
  }

  function copyMealFrom(meal) {
    openForm('Copy ' + MEAL_LABELS[meal] + ' from another day',
      '<label>Date<input type="date" id="copyDate" value="' + addDays(currentDate, -1) + '"></label>' +
      '<p class="muted">Every item logged to ' + MEAL_LABELS[meal] + ' on that date is copied here.</p>' +
      '<button class="primary-btn" id="copyGo">Copy items</button>');
    $('copyGo').addEventListener('click', () => {
      const src = $('copyDate').value;
      const items = state.diary.filter(e => e.date === src && e.meal === meal);
      if (!items.length) { toast('Nothing logged to that meal on ' + src + '.'); return; }
      items.forEach(e => logFood(currentDate, meal, e.food, e.quantity, e.servingIndex));
      closeSheet('formSheet');
      toast('Copied ' + items.length + ' item' + (items.length === 1 ? '' : 's') + '.');
      render();
    });
  }

  function saveAsMeal(meal, entries) {
    openForm('Save ' + MEAL_LABELS[meal] + ' as a reusable meal',
      '<label>Name<input type="text" id="mealName" placeholder="e.g. Usual breakfast"></label>' +
      '<p class="muted">' + entries.length + ' item' + (entries.length === 1 ? '' : 's') + ' will be saved together and can be logged in one tap.</p>' +
      '<button class="primary-btn" id="mealSave">Save meal</button>');
    $('mealSave').addEventListener('click', () => {
      const name = $('mealName').value.trim();
      if (!name) { toast('Give the meal a name.'); return; }
      state.savedMeals.push({
        id: uid(), name, createdAt: Date.now(),
        items: entries.map(e => ({ food: e.food, quantity: e.quantity, servingIndex: e.servingIndex })),
      });
      save(); closeSheet('formSheet'); toast('Saved “' + name + '”.'); render();
    });
  }

  /* ================= Nutrition ================= */
  function screenNutrition() {
    const wrap = el('div');
    const dates = nutritionMode === 'day' ? [currentDate] : rangeEnding(currentDate, 7);
    const summaries = dates.map(daySummary);
    const logged = summaries.filter(s => s.logged);
    const divisor = nutritionMode === 'day' ? 1 : Math.max(1, logged.length);
    const totals = sumNutrients(summaries.map(s => s.totals));
    const avg = scaleNutrients(totals, 1 / divisor);
    const dayGoal = summaries.reduce((s, x) => s + x.baseGoal, 0) / summaries.length;

    const toggle = '<div class="seg"><button class="seg-btn' + (nutritionMode === 'day' ? ' active' : '') + '" data-mode="day">This day</button>' +
      '<button class="seg-btn' + (nutritionMode === 'week' ? ' active' : '') + '" data-mode="week">7-day average</button></div>';

    const tableBody = el('div');
    tableBody.innerHTML = '<table class="nutri-table"><thead><tr><th>Nutrient</th><th>Amount</th><th>Goal</th><th>%</th><th></th></tr></thead><tbody>' +
      NUTRIENTS.map(n => {
        const val = avg[n.key];
        const goal = goalForNutrient(n.key, dayGoal);
        if (val === undefined && !goal) return '';
        const has = typeof val === 'number';
        const pct = has && goal ? Math.round(val / goal * 100) : null;
        const bad = n.limit ? (pct != null && pct > 100) : (pct != null && pct > 115);
        const good = !n.limit && pct != null && pct >= 90 && pct <= 115;
        return '<tr><td>' + n.label + (n.limit ? ' <span class="limit-flag">limit</span>' : '') + '</td>' +
          '<td class="num">' + (has ? fmtVal(val, n.unit) : '<span class="muted">—</span>') + '</td>' +
          '<td class="num">' + (goal ? fmtVal(goal, n.unit) : '—') + '</td>' +
          '<td class="num">' + (pct != null ? pct + '%' : '—') + '</td>' +
          '<td class="barcell"><div class="nbar"><div class="nbar-fill ' + (bad ? 'bad' : good ? 'good' : '') + '" style="width:' + Math.min(100, pct || 0) + '%"></div></div></td></tr>';
      }).join('') + '</tbody></table>' +
      '<p class="muted note-line">A dash means none of the foods logged carry a value for that nutrient — it is not counted as zero. Rows marked <em>limit</em> are ceilings, not targets.</p>';
    wrap.appendChild(card('Nutrients', tableBody, toggle));
    wrap.querySelectorAll('.seg-btn').forEach(b => b.addEventListener('click', () => { nutritionMode = b.dataset.mode; render(); }));

    // Macro donut + calories by meal
    const split = el('div', 'macro-panel');
    split.innerHTML = '<div class="donut-col">' + Charts.donut({
      parts: [
        { label: 'Carbs', value: (avg.carbs || 0) * 4, color: 'var(--series-1)' },
        { label: 'Fat', value: (avg.fat || 0) * 9, color: 'var(--series-2)' },
        { label: 'Protein', value: (avg.protein || 0) * 4, color: 'var(--series-3)' },
      ], centerValue: fmtNum(avg.calories), centerLabel: 'kcal', aria: 'Macro split',
    }) + '</div><div class="macro-col">' +
      legend('Carbs', 'var(--series-1)', r1(avg.carbs) + ' g') +
      legend('Fat', 'var(--series-2)', r1(avg.fat) + ' g') +
      legend('Protein', 'var(--series-3)', r1(avg.protein) + ' g') +
      '</div>';
    wrap.appendChild(card('Macro split', split));

    const byMeal = el('div');
    byMeal.innerHTML = Charts.bars({
      data: MEAL_SLOTS.map(m => {
        const v = summaries.reduce((s, x) => s + (x.mealTotals[m].calories || 0), 0) / divisor;
        return { label: MEAL_LABELS[m], tick: MEAL_LABELS[m], value: Math.round(v), sub: fmtNum(v) + ' kcal' };
      }), height: 170, barWidth: 46, aria: 'Calories by meal',
    });
    wrap.appendChild(card('Calories by meal', byMeal));

    const top = topContributors(dates, 8);
    const topBody = el('div');
    topBody.innerHTML = top.length
      ? top.map(c => '<div class="contrib"><span class="c-name">' + esc(c.name) + '</span>' +
          '<div class="c-track"><div class="c-fill" style="width:' + (c.calories / top[0].calories * 100) + '%"></div></div>' +
          '<span class="c-val">' + fmtNum(c.calories / divisor) + '</span></div>').join('')
      : '<p class="muted">Nothing logged in this period.</p>';
    wrap.appendChild(card('Top calorie contributors', topBody));
    return wrap;
  }

  const legend = (name, color, val) =>
    '<div class="legend-row"><span class="dot" style="background:' + color + '"></span><span class="l-name">' + name + '</span><span class="l-val">' + val + '</span></div>';

  function fmtVal(v, unit) {
    if (unit === 'kcal' || unit === 'mg' || unit === 'µg') return fmtNum(v) + ' ' + unit;
    return r1(v) + ' ' + unit;
  }

  /** FDA-style panel for any nutrient vector. */
  function showFacts(title, n) {
    openForm(title, '<div class="facts">' +
      '<div class="facts-head">Nutrition Facts</div>' +
      '<div class="facts-cal"><span>Calories</span><strong>' + fmtNum(n.calories) + '</strong></div>' +
      NUTRIENTS.filter(x => x.key !== 'calories').map(x => {
        const v = n[x.key];
        if (typeof v !== 'number') return '';
        const dv = x.dv ? Math.round(v / x.dv * 100) + '%' : '';
        return '<div class="facts-row"><span>' + x.label + '</span><span>' + fmtVal(v, x.unit) + ' <em>' + dv + '</em></span></div>';
      }).join('') +
      '<p class="muted facts-note">% Daily Value is based on a 2,000 calorie diet. Blank rows mean the food record has no value for that nutrient.</p>' +
      '</div>');
  }

  /* ================= Exercise ================= */
  function screenExercise() {
    const wrap = el('div');
    const list = state.exercises.filter(e => e.date === currentDate);
    const burned = list.reduce((s, e) => s + e.caloriesBurned, 0);

    const body = el('div');
    if (!list.length) body.innerHTML = '<p class="muted">Nothing logged for this day.</p>';
    list.forEach(e => {
      const row = el('div', 'entry-row');
      const detail = e.type === 'cardio'
        ? e.minutes + ' minutes'
        : (e.sets || 0) + ' × ' + (e.reps || 0) + (e.weight ? ' @ ' + e.weight + (state.profile.units === 'metric' ? ' kg' : ' lb') : '');
      row.innerHTML = '<div class="entry-info"><div class="entry-name">' + esc(e.name) +
        '<span class="tag">' + e.type.toUpperCase() + '</span></div><div class="entry-sub">' + esc(detail) + '</div></div>' +
        '<span class="entry-cal">' + fmtNum(e.caloriesBurned) + '</span>';
      const del = el('button', 'del-btn', '✕');
      del.addEventListener('click', () => { state.exercises = state.exercises.filter(x => x.id !== e.id); save(); render(); });
      row.appendChild(del);
      body.appendChild(row);
    });
    const actions = el('div', 'meal-actions');
    const c = el('button', 'add-btn', '+ Add cardio');
    c.addEventListener('click', () => addExercise('cardio'));
    const s = el('button', 'add-btn', '+ Add strength');
    s.addEventListener('click', () => addExercise('strength'));
    actions.appendChild(c); actions.appendChild(s);
    body.appendChild(actions);
    wrap.appendChild(card('Exercise — ' + fmtNum(burned) + ' kcal burned', body));

    const dates = rangeEnding(currentDate, 14);
    const hist = el('div');
    hist.innerHTML = Charts.bars({
      data: dates.map(ds => {
        const v = state.exercises.filter(e => e.date === ds).reduce((a, e) => a + e.caloriesBurned, 0);
        return { label: formatDate(ds), tick: fromISO(ds).getDate(), value: v, sub: fmtNum(v) + ' kcal', color: 'var(--series-2)' };
      }), height: 170, aria: 'Calories burned per day',
    });
    wrap.appendChild(card('Burn — last 14 days', hist));
    return wrap;
  }

  function addExercise(type) {
    const listing = type === 'cardio' ? CARDIO_EXERCISES : STRENGTH_EXERCISES;
    const cats = [...new Set(listing.map(e => e.category))];
    openForm('Add ' + type,
      '<input type="search" id="exQ" placeholder="Search ' + listing.length + ' exercises…">' +
      '<div id="exList" class="result-list"></div>' +
      '<div id="exForm" hidden></div>');
    const draw = q => {
      const box = $('exList');
      box.innerHTML = '';
      cats.forEach(cat => {
        const items = listing.filter(e => e.category === cat && e.name.toLowerCase().includes(q));
        if (!items.length) return;
        box.appendChild(el('div', 'group-head', esc(cat)));
        items.forEach(x => {
          const r = el('div', 'result');
          r.innerHTML = '<div><div class="r-name">' + esc(x.name) + '</div>' +
            (x.met ? '<div class="r-sub">' + fmtNum(cardioCalories(x.met, currentWeight(), 30)) + ' kcal / 30 min · MET ' + x.met + '</div>' : '') + '</div>';
          r.addEventListener('click', () => exerciseForm(x, type));
          box.appendChild(r);
        });
      });
      if (!box.children.length) box.innerHTML = '<p class="muted">No match.</p>';
    };
    draw('');
    $('exQ').addEventListener('input', e => draw(e.target.value.trim().toLowerCase()));
  }

  function exerciseForm(x, type) {
    $('exList').hidden = true;
    $('exQ').hidden = true;
    const f = $('exForm');
    f.hidden = false;
    const w = currentWeight();
    f.innerHTML = '<h4>' + esc(x.name) + '</h4>' +
      (type === 'cardio'
        ? '<label>Minutes<input type="number" id="exMin" value="30" min="1"></label>'
        : '<div class="form-grid"><label>Sets<input type="number" id="exSets" value="3" min="1"></label>' +
          '<label>Reps<input type="number" id="exReps" value="10" min="1"></label>' +
          '<label>Weight<input type="number" id="exWt" value="0" min="0" step="0.5"></label>' +
          '<label>Minutes<input type="number" id="exMin" value="20" min="1"></label></div>') +
      '<label>Calories burned <span class="muted">(override if your tracker says otherwise)</span>' +
      '<input type="number" id="exCal" min="0"></label>' +
      '<button class="primary-btn" id="exSave">Add to ' + formatDate(currentDate) + '</button>';
    const recalc = () => {
      const min = parseFloat(($('exMin') || {}).value) || 0;
      $('exCal').value = type === 'cardio' ? cardioCalories(x.met, w, min) : strengthCalories(w, min);
    };
    recalc();
    if ($('exMin')) $('exMin').addEventListener('input', recalc);
    $('exSave').addEventListener('click', () => {
      const entry = {
        id: uid(), date: currentDate, type, name: x.name,
        caloriesBurned: Math.max(0, parseFloat($('exCal').value) || 0), loggedAt: Date.now(),
      };
      if (type === 'cardio') entry.minutes = parseFloat($('exMin').value) || 0;
      else {
        entry.sets = parseInt($('exSets').value) || 0;
        entry.reps = parseInt($('exReps').value) || 0;
        entry.weight = parseFloat($('exWt').value) || 0;
        entry.minutes = parseFloat($('exMin').value) || 0;
      }
      state.exercises.push(entry);
      save(); closeSheet('formSheet'); render();
    });
  }

  /* ================= Progress ================= */
  function screenProgress() {
    const wrap = el('div');
    const p = state.profile;

    const ranges = [30, 90, 180, 365].map(r =>
      '<button class="seg-btn' + (progressRange === r ? ' active' : '') + '" data-range="' + r + '">' + r + 'd</button>').join('');
    const dates = rangeEnding(today(), progressRange);
    const series = weightSeries(dates);
    const trend = movingAverage(series, 7);

    const wBody = el('div');
    wBody.innerHTML = Charts.line({
      data: dates.map((ds, i) => ({
        label: formatDate(ds), tick: fromISO(ds).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
        value: series[i] == null ? null : weightDisplay(series[i], p.units),
        display: series[i] == null ? null : formatWeight(series[i], p.units),
      })),
      overlay: trend.map(v => v == null ? null : weightDisplay(v, p.units)),
      goalLine: weightDisplay(p.goalWeightKg, p.units), goalLabel: 'goal',
      height: 230, emptyText: 'Log at least two weigh-ins to see your trend.',
      aria: 'Weight over time',
    }) + '<p class="muted note-line">The lighter line is each weigh-in; the green line is the 7-day average, which is what actually tells you the direction.</p>';
    const addW = '<div class="inline-form"><input type="number" id="wVal" step="0.1" placeholder="Weight (' + (p.units === 'metric' ? 'kg' : 'lb') + ')">' +
      '<input type="date" id="wDate" value="' + today() + '"><button class="primary-btn" id="wAdd">Log</button></div>';
    const cardW = card('Weight', wBody, '<div class="seg">' + ranges + '</div>');
    cardW.insertBefore(el('div', '', addW), cardW.children[1]);
    wrap.appendChild(cardW);
    cardW.querySelectorAll('[data-range]').forEach(b => b.addEventListener('click', () => { progressRange = +b.dataset.range; render(); }));
    // Scoped to the card — this node is not in the document yet.
    cardW.querySelector('#wAdd').addEventListener('click', () => {
      const v = parseFloat(cardW.querySelector('#wVal').value);
      if (!v || v <= 0) { toast('Enter a valid weight.'); return; }
      const date = cardW.querySelector('#wDate').value || today();
      state.weights = state.weights.filter(w => w.date !== date);
      state.weights.push({ date, weightKg: weightToKg(v, p.units) });
      save(); render();
    });

    const rate = weeklyRateOfChange(28);
    const bmiV = bmiOf(currentWeight(), p.heightCm);
    const stats = el('div', 'tile-grid');
    stats.innerHTML =
      tile(formatWeight(currentWeight(), p.units), 'Current') +
      tile(formatWeight(p.goalWeightKg, p.units), 'Goal') +
      tile(rate == null ? '—' : (rate >= 0 ? '+' : '−') + formatWeight(Math.abs(rate), p.units, 2), 'Per week (28 d)') +
      tile(bmiV.toFixed(1), 'BMI — ' + bmiCategory(bmiV).label) +
      tile(currentStreak(), 'Current streak') +
      tile(longestStreak(), 'Longest streak');
    wrap.appendChild(card('Body', stats));

    // Calorie history
    const calDates = rangeEnding(today(), Math.min(progressRange, 60));
    const calBody = el('div');
    calBody.innerHTML = Charts.bars({
      data: calDates.map(ds => {
        const s = daySummary(ds);
        return { label: formatDate(ds), tick: fromISO(ds).getDate(), value: Math.round(s.totals.calories || 0), sub: fmtNum(s.totals.calories || 0) + ' kcal' };
      }), goal: daySummary(today()).baseGoal, height: 180, barWidth: 14, aria: 'Calorie history',
    });
    wrap.appendChild(card('Calorie history', calBody));

    // Heat strip
    const hDates = rangeEnding(today(), 28);
    const heat = el('div');
    heat.innerHTML = Charts.heatStrip(hDates.map(ds => {
      const s = daySummary(ds);
      const cal = s.totals.calories || 0;
      let level = 0;
      if (s.logged) level = 1;
      if (cal > 0) level = 2;
      if (s.complete) level = 3;
      return { date: ds, level, label: formatDate(ds), sub: cal ? fmtNum(cal) + ' kcal' : 'not logged' };
    })) + '<div class="heat-key"><span class="hk"><i style="background:var(--track)"></i>none</span>' +
      '<span class="hk"><i style="background:var(--heat-1)"></i>partial</span>' +
      '<span class="hk"><i style="background:var(--heat-2)"></i>food logged</span>' +
      '<span class="hk"><i style="background:var(--heat-3)"></i>marked complete</span></div>';
    wrap.appendChild(card('Consistency — last 28 days', heat));

    // Measurements
    const mBody = el('div');
    MEASUREMENT_KEYS.forEach(m => {
      const hist = state.measurements.filter(x => x.key === m.key).sort((a, b) => a.date.localeCompare(b.date));
      const latest = hist[hist.length - 1];
      const first = hist[0];
      const row = el('div', 'meas-row');
      const delta = latest && first && hist.length > 1 ? (latest.cm - first.cm) : null;
      row.innerHTML = '<span class="meas-name">' + m.label + '</span>' +
        '<span class="meas-val">' + (latest ? formatLength(latest.cm, p.units) : '<span class="muted">—</span>') + '</span>' +
        '<span class="meas-delta">' + (delta != null ? (delta >= 0 ? '+' : '') + formatLength(delta, p.units) : '') + '</span>' +
        Charts.sparkline(hist.map(h => h.cm), 80, 22);
      const b = el('button', 'link-btn', 'Log');
      b.addEventListener('click', () => logMeasurement(m));
      row.appendChild(b);
      mBody.appendChild(row);
    });
    wrap.appendChild(card('Measurements', mBody));

    // Photos
    const pBody = el('div');
    const grid = el('div', 'photo-grid');
    state.photos.slice().sort((a, b) => b.date.localeCompare(a.date)).forEach(ph => {
      const fig = el('figure', 'photo');
      fig.innerHTML = '<img src="' + ph.dataUrl + '" alt="Progress photo ' + ph.date + '"><figcaption>' + formatDate(ph.date) + '</figcaption>';
      const del = el('button', 'del-btn', '✕');
      del.addEventListener('click', () => {
        if (!confirm('Delete this photo?')) return;
        state.photos = state.photos.filter(x => x !== ph); save(); render();
      });
      fig.appendChild(del);
      grid.appendChild(fig);
    });
    if (!state.photos.length) grid.innerHTML = '<p class="muted">No photos yet. They stay on this computer.</p>';
    pBody.appendChild(grid);
    const fileIn = el('input');
    fileIn.type = 'file'; fileIn.accept = 'image/*'; fileIn.hidden = true;
    fileIn.addEventListener('change', e => { if (e.target.files[0]) addPhoto(e.target.files[0]); e.target.value = ''; });
    const addP = el('button', 'secondary-btn', 'Add photo');
    addP.addEventListener('click', () => fileIn.click());
    pBody.appendChild(addP); pBody.appendChild(fileIn);
    wrap.appendChild(card('Progress photos', pBody));
    return wrap;
  }

  function logMeasurement(m) {
    openForm('Log ' + m.label,
      '<div class="form-grid"><label>Measurement (' + (state.profile.units === 'metric' ? 'cm' : 'in') + ')' +
      '<input type="number" id="mVal" step="0.1"></label><label>Date<input type="date" id="mDate" value="' + today() + '"></label></div>' +
      '<button class="primary-btn" id="mSave">Save</button>');
    $('mSave').addEventListener('click', () => {
      const v = parseFloat($('mVal').value);
      if (!v) { toast('Enter a value.'); return; }
      const date = $('mDate').value || today();
      const cm = state.profile.units === 'metric' ? v : toCm(v);
      state.measurements = state.measurements.filter(x => !(x.key === m.key && x.date === date));
      state.measurements.push({ date, key: m.key, cm });
      save(); closeSheet('formSheet'); render();
    });
  }

  /** Photos are downscaled before storing — localStorage is small. */
  function addPhoto(file) {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const max = 640;
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * scale);
        c.height = Math.round(img.height * scale);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        try {
          state.photos.push({ date: today(), dataUrl: c.toDataURL('image/jpeg', 0.7) });
          saveNow(); render();
        } catch (e) { toast('Could not save the photo — storage may be full.'); }
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  /* ================= Insights ================= */
  function screenInsights() {
    const wrap = el('div');
    const items = weeklyInsights();
    const intro = el('div');
    intro.innerHTML = '<p class="muted">Every line below is computed from what you logged over the last seven days. Nothing here is generic advice.</p>';
    wrap.appendChild(card('Weekly digest — ' + formatDateLong(today()), intro));
    const list = el('div');
    items.forEach(i => {
      const n = el('div', 'insight ' + i.tone);
      n.innerHTML = '<div class="i-head"><span class="i-title">' + esc(i.title) + '</span><span class="i-value">' + esc(i.value) + '</span></div>' +
        '<p class="i-body">' + esc(i.body) + '</p>';
      list.appendChild(n);
    });
    wrap.appendChild(card(null, list));

    const dates = rangeEnding(today(), 7);
    const top = topContributors(dates, 8);
    const tBody = el('div');
    tBody.innerHTML = top.length
      ? top.map(c => '<div class="contrib"><span class="c-name">' + esc(c.name) + ' <em>×' + c.count + '</em></span>' +
          '<div class="c-track"><div class="c-fill" style="width:' + (c.calories / top[0].calories * 100) + '%"></div></div>' +
          '<span class="c-val">' + fmtNum(c.calories) + '</span></div>').join('')
      : '<p class="muted">Nothing logged this week.</p>';
    wrap.appendChild(card('Where your calories came from', tBody));
    return wrap;
  }

  /* ================= Foods ================= */
  function screenFoods() {
    const wrap = el('div');

    // My foods
    const mine = el('div');
    if (!state.customFoods.length) mine.innerHTML = '<p class="muted">No custom foods yet.</p>';
    state.customFoods.forEach(f => {
      const row = el('div', 'entry-row');
      row.innerHTML = '<div class="entry-info"><div class="entry-name">' + esc(f.name) + '</div>' +
        '<div class="entry-sub">' + esc((f.servings[0] || {}).label || '') + ' · ' + fmtNum(f.nutrients.calories) + ' kcal</div></div>';
      const del = el('button', 'del-btn', '✕');
      del.addEventListener('click', () => {
        state.customFoods = state.customFoods.filter(x => x.id !== f.id); save(); render();
      });
      row.appendChild(del);
      mine.appendChild(row);
    });
    const addF = el('button', 'add-btn', '+ Create food');
    addF.addEventListener('click', () => createFoodForm());
    mine.appendChild(addF);
    wrap.appendChild(card('My Foods', mine));

    // Recipes
    const rec = el('div');
    if (!state.recipes.length) rec.innerHTML = '<p class="muted">No recipes yet. A recipe becomes a loggable food with correct per-serving nutrition.</p>';
    state.recipes.forEach(r => {
      const totals = sumNutrients(r.ingredients.map(i => entryNutrients(i.food, i.quantity, i.servingIndex)));
      const per = scaleNutrients(totals, 1 / Math.max(1, r.servings));
      const row = el('div', 'entry-row');
      row.innerHTML = '<div class="entry-info"><div class="entry-name">' + esc(r.name) + '</div>' +
        '<div class="entry-sub">' + r.ingredients.length + ' ingredients · ' + r.servings + ' servings · ' +
        fmtNum(per.calories) + ' kcal per serving</div></div>';
      const edit = el('button', 'link-btn', 'Edit');
      edit.addEventListener('click', () => recipeForm(r));
      const del = el('button', 'del-btn', '✕');
      del.addEventListener('click', () => {
        if (!confirm('Delete recipe “' + r.name + '”?')) return;
        state.recipes = state.recipes.filter(x => x.id !== r.id); save(); render();
      });
      row.appendChild(edit); row.appendChild(del);
      rec.appendChild(row);
    });
    const addR = el('button', 'add-btn', '+ Create recipe');
    addR.addEventListener('click', () => recipeForm(null));
    rec.appendChild(addR);
    wrap.appendChild(card('Recipes', rec));

    // Saved meals
    const meals = el('div');
    if (!state.savedMeals.length) meals.innerHTML = '<p class="muted">No saved meals. Save one from the Diary to log a whole combination in a single tap.</p>';
    state.savedMeals.forEach(m => {
      const totals = sumNutrients(m.items.map(i => entryNutrients(i.food, i.quantity, i.servingIndex)));
      const row = el('div', 'entry-row');
      row.innerHTML = '<div class="entry-info"><div class="entry-name">' + esc(m.name) + '</div>' +
        '<div class="entry-sub">' + m.items.length + ' items · ' + fmtNum(totals.calories) + ' kcal</div></div>';
      const del = el('button', 'del-btn', '✕');
      del.addEventListener('click', () => { state.savedMeals = state.savedMeals.filter(x => x.id !== m.id); save(); render(); });
      row.appendChild(del);
      meals.appendChild(row);
    });
    wrap.appendChild(card('Saved Meals', meals));
    return wrap;
  }

  function createFoodForm(prefill) {
    const f = prefill || {};
    openForm('Create a food',
      '<div class="form-grid">' +
      '<label>Name<input type="text" id="cfName" value="' + esc(f.name || '') + '"></label>' +
      '<label>Brand <span class="muted">optional</span><input type="text" id="cfBrand" value="' + esc(f.brand || '') + '"></label>' +
      '<label>Serving description<input type="text" id="cfServ" value="' + esc(f.serving || '1 serving') + '"></label>' +
      '<label>Barcode <span class="muted">optional</span><input type="text" id="cfCode" value="' + esc(f.barcode || '') + '"></label>' +
      '</div>' +
      '<h4>Per serving</h4>' +
      '<div class="form-grid">' +
      '<label>Calories<input type="number" id="cfCal" min="0"></label>' +
      '<label>Protein (g)<input type="number" id="cfP" min="0" step="0.1"></label>' +
      '<label>Carbs (g)<input type="number" id="cfC" min="0" step="0.1"></label>' +
      '<label>Fat (g)<input type="number" id="cfF" min="0" step="0.1"></label>' +
      '</div>' +
      '<details><summary>Micronutrients (optional)</summary><div class="form-grid">' +
      '<label>Fibre (g)<input type="number" id="cfFib" min="0" step="0.1"></label>' +
      '<label>Sugar (g)<input type="number" id="cfSug" min="0" step="0.1"></label>' +
      '<label>Sat fat (g)<input type="number" id="cfSat" min="0" step="0.1"></label>' +
      '<label>Sodium (mg)<input type="number" id="cfNa" min="0"></label>' +
      '<label>Cholesterol (mg)<input type="number" id="cfChol" min="0"></label>' +
      '<label>Potassium (mg)<input type="number" id="cfK" min="0"></label>' +
      '</div></details>' +
      '<button class="primary-btn" id="cfSave">Save food</button>');
    $('cfSave').addEventListener('click', () => {
      const name = $('cfName').value.trim();
      if (!name) { toast('Give the food a name.'); return; }
      const num = id => { const v = parseFloat($(id).value); return isFinite(v) ? v : undefined; };
      const nutrients = { calories: num('cfCal') || 0, protein: num('cfP') || 0, carbs: num('cfC') || 0, fat: num('cfF') || 0 };
      const opt = { fiber: num('cfFib'), sugar: num('cfSug'), satFat: num('cfSat'), sodium: num('cfNa'), cholesterol: num('cfChol'), potassium: num('cfK') };
      Object.keys(opt).forEach(k => { if (opt[k] !== undefined) nutrients[k] = opt[k]; });
      const food = {
        id: uid(), name, brand: $('cfBrand').value.trim() || undefined, source: 'custom',
        barcode: $('cfCode').value.trim() || undefined, createdAt: Date.now(),
        nutrients, defaultServing: 0,
        servings: [{ label: $('cfServ').value.trim() || '1 serving', factor: 1 }],
      };
      state.customFoods.unshift(food);
      save(); closeSheet('formSheet'); toast('Saved “' + name + '”.');
      if (currentTab === 'foods') render(); else openDetail(food);
    });
  }

  function recipeForm(existing) {
    const draft = existing
      ? JSON.parse(JSON.stringify(existing))
      : { id: uid(), name: '', servings: 4, ingredients: [], createdAt: Date.now() };
    const redraw = () => {
      const totals = sumNutrients(draft.ingredients.map(i => entryNutrients(i.food, i.quantity, i.servingIndex)));
      const per = scaleNutrients(totals, 1 / Math.max(1, draft.servings));
      $('rIng').innerHTML = draft.ingredients.length
        ? draft.ingredients.map((i, idx) => {
            const n = entryNutrients(i.food, i.quantity, i.servingIndex);
            return '<div class="entry-row"><div class="entry-info"><div class="entry-name">' + esc(i.food.name) + '</div>' +
              '<div class="entry-sub">' + i.quantity + ' × ' + esc((i.food.servings[i.servingIndex] || {}).label || '') + '</div></div>' +
              '<span class="entry-cal">' + fmtNum(n.calories) + '</span>' +
              '<button class="del-btn" data-i="' + idx + '">✕</button></div>';
          }).join('')
        : '<p class="muted">No ingredients yet.</p>';
      $('rSum').innerHTML = 'Whole recipe <strong>' + fmtNum(totals.calories) + ' kcal</strong> · ' +
        'per serving <strong>' + fmtNum(per.calories) + ' kcal</strong> ' +
        '(C ' + r1(per.carbs) + ' / F ' + r1(per.fat) + ' / P ' + r1(per.protein) + ')';
      $('rIng').querySelectorAll('.del-btn').forEach(b => b.addEventListener('click', () => {
        draft.ingredients.splice(+b.dataset.i, 1); redraw();
      }));
    };
    openForm(existing ? 'Edit recipe' : 'Create recipe',
      '<div class="form-grid"><label>Name<input type="text" id="rName" value="' + esc(draft.name) + '"></label>' +
      '<label>Servings it makes<input type="number" id="rServ" min="1" value="' + draft.servings + '"></label></div>' +
      '<h4>Ingredients</h4><div id="rIng"></div>' +
      '<button class="add-btn" id="rAdd">+ Add ingredient</button>' +
      '<p id="rSum" class="recipe-sum"></p>' +
      '<button class="primary-btn" id="rSave">Save recipe</button>');
    redraw();
    $('rServ').addEventListener('input', () => { draft.servings = Math.max(1, parseInt($('rServ').value) || 1); redraw(); });
    $('rAdd').addEventListener('click', () => {
      sheetContext = { mode: 'recipe', draft, onPick: (food, qty, si) => {
        draft.ingredients.push({ id: uid(), foodId: food.id, food, quantity: qty, servingIndex: si });
        closeSheet('detailSheet'); closeSheet('foodSheet');
        openSheet('formSheet'); redraw();
      } };
      openSheet('foodSheet');
      resetFoodSheet('Pick an ingredient');
    });
    $('rSave').addEventListener('click', () => {
      draft.name = $('rName').value.trim();
      if (!draft.name) { toast('Give the recipe a name.'); return; }
      if (!draft.ingredients.length) { toast('Add at least one ingredient.'); return; }
      state.recipes = state.recipes.filter(r => r.id !== draft.id);
      state.recipes.push(draft);
      save(); closeSheet('formSheet'); toast('Saved “' + draft.name + '”.'); render();
    });
  }

  /* ================= Fasting ================= */
  function screenFasting() {
    const wrap = el('div');
    const active = state.fasting.find(f => !f.endedAt);
    const body = el('div');

    if (active) {
      const elapsed = (Date.now() - active.startedAt) / 3600000;
      const pct = Math.min(1, elapsed / active.targetHours);
      const endAt = active.startedAt + active.targetHours * 3600000;
      body.innerHTML = '<div class="fast-live">' +
        Charts.ring({
          value: elapsed, max: active.targetHours, size: 190,
          centerValue: fmtHours(elapsed), centerLabel: 'elapsed',
          subLabel: Math.round(pct * 100) + '% of ' + active.targetHours + ' h', aria: 'Fast progress',
        }) +
        '<div class="fast-side"><div>Started <strong>' + formatClock(active.startedAt) + '</strong></div>' +
        '<div>Target end <strong>' + formatClock(endAt) + '</strong></div>' +
        '<div>' + (elapsed >= active.targetHours ? '<span class="good-text">Target reached ✓</span>' : fmtHours(active.targetHours - elapsed) + ' to go') + '</div></div></div>';
      const stop = el('button', 'primary-btn', 'End fast');
      stop.addEventListener('click', () => { active.endedAt = Date.now(); save(); render(); });
      body.appendChild(stop);
    } else {
      body.innerHTML = '<p class="muted">Pick a protocol and start the timer. It keeps running while the app is closed.</p>' +
        '<div class="proto-grid">' + FASTING_PROTOCOLS.map(p =>
          '<button class="proto' + (p.hours === state.profile.fastingTargetHours ? ' active' : '') + '" data-h="' + p.hours + '">' +
          '<strong>' + p.hours + ' h</strong><span>' + esc(p.label.split('—')[1] || '') + '</span></button>').join('') + '</div>';
      const start = el('button', 'primary-btn', 'Start fasting now');
      start.addEventListener('click', () => {
        state.fasting.push({ id: uid(), startedAt: Date.now(), targetHours: state.profile.fastingTargetHours });
        save(); render();
      });
      body.appendChild(start);
    }
    const c = card('Intermittent Fasting', body);
    wrap.appendChild(c);
    c.querySelectorAll('.proto').forEach(b => b.addEventListener('click', () => {
      state.profile.fastingTargetHours = +b.dataset.h; save(); render();
    }));

    const done = state.fasting.filter(f => f.endedAt).sort((a, b) => b.startedAt - a.startedAt);
    const hist = el('div');
    if (!done.length) hist.innerHTML = '<p class="muted">No completed fasts yet.</p>';
    else {
      const hours = done.map(f => (f.endedAt - f.startedAt) / 3600000);
      const hit = done.filter((f, i) => hours[i] >= f.targetHours).length;
      hist.innerHTML = '<div class="tile-grid">' +
        tile(done.length, 'Completed') +
        tile(hit, 'Targets met') +
        tile(fmtHours(hours.reduce((a, b) => a + b, 0) / hours.length), 'Average length') +
        tile(fmtHours(Math.max(...hours)), 'Longest') + '</div>' +
        done.slice(0, 12).map((f, i) => {
          const h = (f.endedAt - f.startedAt) / 3600000;
          return '<div class="entry-row"><div class="entry-info"><div class="entry-name">' +
            fmtHours(h) + ' <span class="muted">of ' + f.targetHours + ' h target</span></div>' +
            '<div class="entry-sub">' + new Date(f.startedAt).toLocaleDateString() + ' · ' + formatClock(f.startedAt) + ' → ' + formatClock(f.endedAt) + '</div></div>' +
            '<span class="entry-cal">' + (h >= f.targetHours ? '✓' : '') + '</span></div>';
        }).join('');
    }
    wrap.appendChild(card('History', hist));
    return wrap;
  }
  const fmtHours = h => Math.floor(h) + 'h ' + Math.round((h % 1) * 60) + 'm';

  /* ================= Goals ================= */
  function screenGoals() {
    const wrap = el('div');
    const p = state.profile;
    const w = currentWeight();

    const body = el('div');
    body.innerHTML =
      '<div class="form-grid">' +
      sel('gSex', 'Sex', [['male', 'Male'], ['female', 'Female']], p.sex) +
      '<label>Age<input type="number" id="gAge" value="' + ageOf(p) + '" min="13" max="100"></label>' +
      '<label>Height (' + (p.units === 'metric' ? 'cm' : 'in') + ')<input type="number" id="gHt" step="0.1" value="' +
        (p.units === 'metric' ? p.heightCm : toInch(p.heightCm).toFixed(1)) + '"></label>' +
      '<label>Goal weight (' + (p.units === 'metric' ? 'kg' : 'lb') + ')<input type="number" id="gGoalW" step="0.1" value="' +
        weightDisplay(p.goalWeightKg, p.units).toFixed(1) + '"></label>' +
      sel('gAct', 'Activity level', Object.keys(ACTIVITY_LABELS).map(k => [k, ACTIVITY_LABELS[k]]), p.activity) +
      sel('gGoal', 'Goal', [['lose', 'Lose weight'], ['maintain', 'Maintain'], ['gain', 'Gain weight']], p.goal) +
      sel('gRate', 'Rate per week', [[0.25, '0.25 kg (0.5 lb)'], [0.5, '0.5 kg (1 lb)'], [0.75, '0.75 kg (1.5 lb)'], [1, '1 kg (2 lb)']], p.rateKgPerWeek) +
      '</div>' +
      '<div class="readout"><div>BMR <strong>' + fmtNum(bmrOf(p.sex, w, p.heightCm, ageOf(p))) + '</strong></div>' +
      '<div>Maintenance <strong>' + fmtNum(tdeeOf(p, w)) + '</strong></div>' +
      '<div class="big">Daily goal <strong>' + fmtNum(calorieGoal(p, w)) + '</strong> kcal</div></div>' +
      '<label class="inline-label">Manual calorie override <span class="muted">(0 = use the calculation)</span>' +
      '<input type="number" id="gOverride" min="0" value="' + (p.calorieGoalOverride || 0) + '"></label>';
    wrap.appendChild(card('Calorie goal', body));

    // Macros
    const mBody = el('div');
    const mt = macroTargets(p.macroGoals, calorieGoal(p, w));
    mBody.innerHTML =
      '<div class="seg"><button class="seg-btn' + (p.macroGoals.mode === 'percent' ? ' active' : '') + '" data-mm="percent">By percentage</button>' +
      '<button class="seg-btn' + (p.macroGoals.mode === 'grams' ? ' active' : '') + '" data-mm="grams">By grams</button></div>' +
      (p.macroGoals.mode === 'percent'
        ? '<div class="form-grid three"><label>Protein %<input type="number" id="mP" value="' + p.macroGoals.proteinPct + '"></label>' +
          '<label>Carbs %<input type="number" id="mC" value="' + p.macroGoals.carbsPct + '"></label>' +
          '<label>Fat %<input type="number" id="mF" value="' + p.macroGoals.fatPct + '"></label></div>' +
          '<p id="pctWarn" class="warn-text"' + (p.macroGoals.proteinPct + p.macroGoals.carbsPct + p.macroGoals.fatPct === 100 ? ' hidden' : '') + '>Percentages should total 100.</p>' +
          '<p class="muted">That works out to ' + mt.protein + ' g protein, ' + mt.carbs + ' g carbs, ' + mt.fat + ' g fat.</p>'
        : '<div class="form-grid three"><label>Protein g<input type="number" id="mPg" value="' + p.macroGoals.proteinG + '"></label>' +
          '<label>Carbs g<input type="number" id="mCg" value="' + p.macroGoals.carbsG + '"></label>' +
          '<label>Fat g<input type="number" id="mFg" value="' + p.macroGoals.fatG + '"></label></div>' +
          '<p class="muted">Those grams add up to ' + fmtNum(caloriesFromMacros(p.macroGoals.proteinG, p.macroGoals.carbsG, p.macroGoals.fatG)) + ' kcal.</p>');
    const mc = card('Macro targets', mBody);
    wrap.appendChild(mc);
    mc.querySelectorAll('[data-mm]').forEach(b => b.addEventListener('click', () => {
      p.macroGoals.mode = b.dataset.mm; save(); render();
    }));

    // Per-meal split
    const mealBody = el('div');
    const sum = MEAL_SLOTS.reduce((s, m) => s + (p.mealGoals[m] || 0), 0);
    mealBody.innerHTML = '<p class="muted">Split the daily budget across meals. The diary then shows each meal against its own target.</p>' +
      '<div class="form-grid">' + MEAL_SLOTS.map(m =>
        '<label>' + MEAL_LABELS[m] + ' %<input type="number" id="mg-' + m + '" value="' + (p.mealGoals[m] || 0) + '" min="0" max="100"></label>').join('') + '</div>' +
      '<p class="' + (sum === 100 ? 'muted' : 'warn-text') + '">Currently totalling ' + sum + '%' + (sum === 100 ? '.' : ' — should be 100.') + '</p>';
    wrap.appendChild(card('Per-meal calorie targets', mealBody));

    // Calorie cycling
    const cycBody = el('div');
    const names = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    cycBody.innerHTML = '<p class="muted">Set an independent goal for any weekday — useful for eating more on training days. Leave 0 to use the standard goal.</p>' +
      '<div class="form-grid">' + names.map((n, i) =>
        '<label>' + n + '<input type="number" id="wk-' + i + '" min="0" value="' + ((p.weeklyCalorieGoals || [])[i] || 0) + '"></label>').join('') + '</div>';
    wrap.appendChild(card('Calorie cycling', cycBody));

    // Nutrient goals
    const nBody = el('div');
    nBody.innerHTML = '<div class="form-grid">' + Object.keys(p.nutrientGoals).map(k => {
      const def = NUTRIENTS.find(n => n.key === k);
      return '<label>' + (def ? def.label : k) + ' (' + (def ? def.unit : '') + ')<input type="number" id="ng-' + k + '" value="' + p.nutrientGoals[k] + '" min="0"></label>';
    }).join('') + '</div>';
    wrap.appendChild(card('Nutrient targets', nBody));

    const saveBtn = el('button', 'primary-btn', 'Save goals');
    saveBtn.addEventListener('click', saveGoals);
    const foot = el('div', 'row-between');
    foot.appendChild(el('span', 'muted', 'Changes apply to every day, including days already logged.'));
    foot.appendChild(saveBtn);
    wrap.appendChild(card(null, foot));
    return wrap;
  }

  function sel(id, label, options, current) {
    return '<label>' + label + '<select id="' + id + '">' + options.map(o =>
      '<option value="' + o[0] + '"' + (String(o[0]) === String(current) ? ' selected' : '') + '>' + esc(o[1]) + '</option>').join('') + '</select></label>';
  }

  function saveGoals() {
    const p = state.profile;
    const v = id => parseFloat(($(id) || {}).value);
    p.sex = $('gSex').value;
    p.birthYear = new Date().getFullYear() - (v('gAge') || 35);
    const h = v('gHt');
    if (h) p.heightCm = p.units === 'metric' ? h : toCm(h);
    const gw = v('gGoalW');
    if (gw) p.goalWeightKg = weightToKg(gw, p.units);
    p.activity = $('gAct').value;
    p.goal = $('gGoal').value;
    p.rateKgPerWeek = v('gRate') || 0.5;
    p.calorieGoalOverride = Math.max(0, v('gOverride') || 0);
    if (p.macroGoals.mode === 'percent') {
      p.macroGoals.proteinPct = v('mP') || 0;
      p.macroGoals.carbsPct = v('mC') || 0;
      p.macroGoals.fatPct = v('mF') || 0;
    } else {
      p.macroGoals.proteinG = v('mPg') || 0;
      p.macroGoals.carbsG = v('mCg') || 0;
      p.macroGoals.fatG = v('mFg') || 0;
    }
    MEAL_SLOTS.forEach(m => { p.mealGoals[m] = v('mg-' + m) || 0; });
    p.weeklyCalorieGoals = [0, 1, 2, 3, 4, 5, 6].map(i => Math.max(0, v('wk-' + i) || 0));
    Object.keys(p.nutrientGoals).forEach(k => {
      const val = v('ng-' + k);
      if (isFinite(val)) p.nutrientGoals[k] = val;
    });
    saveNow(); toast('Goals saved.'); render();
  }

  /* ================= Settings ================= */
  function screenSettings() {
    const wrap = el('div');
    const p = state.profile;

    const prefs = el('div');
    prefs.innerHTML =
      '<div class="form-grid">' +
      sel('sUnits', 'Units', [['metric', 'Metric (kg, cm)'], ['imperial', 'Imperial (lb, in)']], p.units) +
      '<label>Water goal (ml)<input type="number" id="sWater" value="' + p.waterGoalMl + '" min="250" step="250"></label>' +
      '<label>Cup size (ml)<input type="number" id="sCup" value="' + p.waterCupMl + '" min="50" step="50"></label>' +
      '</div>' +
      toggleRow('sExercise', 'Add exercise calories back to the day\'s budget', p.exerciseAdjustsGoal,
        'When off, your goal stays fixed no matter how much you train.') +
      toggleRow('sNet', 'Net carb mode (carbs minus fibre)', p.netCarbMode, 'Used by low-carb and keto approaches.') +
      toggleRow('sStamps', 'Show the time each food was logged', p.showTimestamps) +
      toggleRow('sOnline', 'Search Open Food Facts by default', p.onlineSearch,
        'Adds millions of packaged products. Requires an internet connection.');
    const pc = card('Preferences', prefs);
    wrap.appendChild(pc);
    pc.querySelectorAll('input,select').forEach(i => i.addEventListener('change', () => {
      p.units = $('sUnits').value;
      p.waterGoalMl = parseInt($('sWater').value) || 2000;
      p.waterCupMl = parseInt($('sCup').value) || 250;
      p.exerciseAdjustsGoal = $('sExercise').checked;
      p.netCarbMode = $('sNet').checked;
      p.showTimestamps = $('sStamps').checked;
      p.onlineSearch = $('sOnline').checked;
      saveNow(); render();
    }));

    const data = el('div');
    data.innerHTML = '<p class="muted">Everything is stored in this browser on this computer. Nothing is uploaded. Export regularly — clearing browser data erases it.</p>';
    const row = el('div', 'btn-row');
    [['Export backup (JSON)', () => download('nutritrack-backup-' + today() + '.json', JSON.stringify(state, null, 2), 'application/json')],
     ['Diary CSV', () => download('diary-' + today() + '.csv', diaryCSV(), 'text/csv')],
     ['Measurements CSV', () => download('measurements-' + today() + '.csv', measurementsCSV(), 'text/csv')],
     ['Workouts CSV', () => download('workouts-' + today() + '.csv', workoutsCSV(), 'text/csv')],
    ].forEach(([label, fn]) => {
      const b = el('button', 'secondary-btn', label);
      b.addEventListener('click', fn);
      row.appendChild(b);
    });
    const imp = el('button', 'secondary-btn', 'Import backup');
    const file = el('input'); file.type = 'file'; file.accept = '.json'; file.hidden = true;
    imp.addEventListener('click', () => file.click());
    file.addEventListener('change', e => { if (e.target.files[0]) importBackup(e.target.files[0]); e.target.value = ''; });
    row.appendChild(imp); row.appendChild(file);
    const reset = el('button', 'danger-btn', 'Delete all data');
    reset.addEventListener('click', () => {
      if (!confirm('Delete everything — diary, weights, recipes, photos and goals? This cannot be undone.')) return;
      localStorage.removeItem(STORAGE_KEY);
      location.reload();
    });
    row.appendChild(reset);
    data.appendChild(row);
    wrap.appendChild(card('Your data', data));

    const about = el('div');
    about.innerHTML = '<p class="muted">Food data comes from a built-in composition table of ' + FOOD_DATABASE.length +
      ' whole and prepared foods, plus <strong>Open Food Facts</strong> — a free, crowd-sourced database of packaged products ' +
      'made available under the Open Database Licence. Product records are community-entered, so completeness varies.</p>' +
      '<p class="muted">Barcode scanning uses the browser\'s BarcodeDetector API where available' +
      (Scanner.supported() ? ' — <strong>supported here</strong>.' : ' — <strong>not available in this browser</strong>, so barcodes are typed in manually.') + '</p>';
    wrap.appendChild(card('About the data', about));
    return wrap;
  }

  const toggleRow = (id, label, checked, hint) =>
    '<label class="toggle"><input type="checkbox" id="' + id + '"' + (checked ? ' checked' : '') + '>' +
    '<span><strong>' + label + '</strong>' + (hint ? '<em>' + hint + '</em>' : '') + '</span></label>';

  function download(name, content, type) {
    const blob = new Blob([content], { type });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  function importBackup(file) {
    const r = new FileReader();
    r.onload = () => {
      try {
        const s = JSON.parse(r.result);
        if (!s.profile) throw new Error('bad');
        localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
        location.reload();
      } catch (e) { toast('That file is not a NutriTrack backup.'); }
    };
    r.readAsText(file);
  }

  /* ================= Food sheet ================= */
  function openFoodSheet(meal) {
    sheetContext = { mode: 'diary', meal };
    multiSelect = [];
    openSheet('foodSheet');
    resetFoodSheet('Add food to ' + MEAL_LABELS[meal]);
  }

  function resetFoodSheet(title) {
    $('foodSheetTitle').textContent = title;
    $('foodSearch').value = '';
    $('onlineToggle').checked = !!state.profile.onlineSearch;
    $('offStatus').hidden = true;
    $('multiAddBtn').hidden = true;
    document.querySelectorAll('#sourceTabs .chip').forEach((c, i) => c.classList.toggle('active', i === 0));
    drawResults('all', '');
    setTimeout(() => $('foodSearch').focus(), 50);
  }

  function activeSource() {
    const c = document.querySelector('#sourceTabs .chip.active');
    return c ? c.dataset.src : 'all';
  }

  function drawResults(src, query) {
    const box = $('foodResults');
    box.innerHTML = '';
    let list = [];
    if (src === 'recent') list = recentFoods();
    else if (src === 'frequent') list = frequentFoods();
    else if (src === 'mine') list = state.customFoods;
    else if (src === 'recipes') list = recipeFoods();
    else if (src === 'meals') { drawSavedMeals(box, query); return; }
    else list = searchFoods(query, 60);

    if (query && src !== 'all') {
      const q = query.toLowerCase();
      list = list.filter(f => f.name.toLowerCase().includes(q));
    }
    if (!list.length) box.innerHTML = '<p class="muted pad">Nothing here yet.</p>';
    list.forEach(f => box.appendChild(resultRow(f)));

    // Layer Open Food Facts results underneath the local ones
    if (src === 'all' && query.length >= 2 && $('onlineToggle').checked) {
      const seq = ++searchSeq;
      const status = $('offStatus');
      status.hidden = false;
      status.textContent = 'Searching Open Food Facts…';
      OFF.search(query, 25).then(foods => {
        if (seq !== searchSeq) return;
        if (!foods.length) {
          status.innerHTML = '';
          status.appendChild(el('span', '', esc(OFF.lastErrorText() || 'No packaged products matched.')));
          if (OFF.searchBlocked()) {
            const b = el('button', 'link-btn', 'Look it up by barcode instead →');
            b.addEventListener('click', openBarcode);
            status.appendChild(b);
          }
          return;
        }
        status.hidden = true;
        box.appendChild(el('div', 'group-head', 'Open Food Facts — packaged products'));
        foods.forEach(f => box.appendChild(resultRow(f)));
      });
    }
  }

  function drawSavedMeals(box, query) {
    const list = state.savedMeals.filter(m => !query || m.name.toLowerCase().includes(query.toLowerCase()));
    if (!list.length) { box.innerHTML = '<p class="muted pad">No saved meals yet. Save one from the Diary.</p>'; return; }
    list.forEach(m => {
      const totals = sumNutrients(m.items.map(i => entryNutrients(i.food, i.quantity, i.servingIndex)));
      const r = el('div', 'result');
      r.innerHTML = '<div><div class="r-name">' + esc(m.name) + '</div><div class="r-sub">' + m.items.length + ' items</div></div>' +
        '<span class="r-cal">' + fmtNum(totals.calories) + '</span>';
      r.addEventListener('click', () => {
        m.items.forEach(i => logFood(currentDate, sheetContext.meal, i.food, i.quantity, i.servingIndex));
        closeSheet('foodSheet'); toast('Logged “' + m.name + '”.'); render();
      });
      box.appendChild(r);
    });
  }

  function resultRow(f) {
    const r = el('div', 'result');
    const serving = f.servings[f.defaultServing] || f.servings[0];
    const n = entryNutrients(f, 1, f.defaultServing || 0);
    r.innerHTML =
      '<div class="r-main"><div class="r-name">' + esc(f.name) +
        (f.source === 'off' ? '<span class="tag off">OFF</span>' : '') +
        (f.source === 'custom' ? '<span class="tag">MINE</span>' : '') +
        (f.source === 'recipe' ? '<span class="tag">RECIPE</span>' : '') +
        (f.verified ? '<span class="tag verified">✓</span>' : '') +
      '</div>' +
      '<div class="r-sub">' + (f.brand ? esc(f.brand) + ' · ' : '') + esc(serving ? serving.label : '') + '</div></div>' +
      '<span class="r-cal">' + fmtNum(n.calories) + '</span>';
    if (sheetContext.mode === 'diary') {
      const chk = el('input', 'r-check');
      chk.type = 'checkbox';
      chk.addEventListener('click', ev => {
        ev.stopPropagation();
        if (chk.checked) multiSelect.push(f);
        else multiSelect = multiSelect.filter(x => x !== f);
        $('multiCount').textContent = multiSelect.length;
        $('multiAddBtn').hidden = multiSelect.length === 0;
      });
      r.appendChild(chk);
    }
    r.addEventListener('click', () => openDetail(f));
    return r;
  }

  function openDetail(food) {
    selectedFood = food;
    openSheet('detailSheet');
    $('detailName').textContent = food.name;
    $('detailBrand').textContent = [food.brand, food.category, food.nutriscore ? 'Nutri-Score ' + food.nutriscore.toUpperCase() : '']
      .filter(Boolean).join(' · ');
    const sv = $('detailServing');
    sv.innerHTML = food.servings.map((s, i) => '<option value="' + i + '">' + esc(s.label) + '</option>').join('');
    sv.value = food.defaultServing || 0;
    const ml = $('detailMeal');
    ml.innerHTML = MEAL_SLOTS.map(m => '<option value="' + m + '">' + MEAL_LABELS[m] + '</option>').join('');
    ml.value = sheetContext.meal || 'breakfast';
    ml.parentElement.style.display = sheetContext.mode === 'diary' ? '' : 'none';
    $('detailQty').value = 1;
    updateFacts();
  }

  function updateFacts() {
    if (!selectedFood) return;
    const qty = Math.max(0.01, parseFloat($('detailQty').value) || 1);
    const si = parseInt($('detailServing').value) || 0;
    const n = entryNutrients(selectedFood, qty, si);
    $('detailFacts').innerHTML =
      '<div class="facts">' +
      '<div class="facts-cal"><span>Calories</span><strong>' + fmtNum(n.calories) + '</strong></div>' +
      NUTRIENTS.filter(x => x.key !== 'calories').map(x => {
        const v = n[x.key];
        if (typeof v !== 'number') return '';
        return '<div class="facts-row"><span>' + x.label + '</span><span>' + fmtVal(v, x.unit) +
          (x.dv ? ' <em>' + Math.round(v / x.dv * 100) + '%</em>' : '') + '</span></div>';
      }).join('') +
      '<p class="muted facts-note">Only nutrients present in this food\'s record are shown.</p></div>';
  }

  function commitDetail() {
    if (!selectedFood) return;
    const qty = Math.max(0.01, parseFloat($('detailQty').value) || 1);
    const si = parseInt($('detailServing').value) || 0;
    if (sheetContext.mode === 'recipe' && sheetContext.onPick) {
      sheetContext.onPick(selectedFood, qty, si);
      return;
    }
    const meal = $('detailMeal').value || sheetContext.meal;
    // An Open Food Facts product is kept locally once logged, so history survives offline.
    if (selectedFood.source === 'off' && !state.customFoods.some(f => f.id === selectedFood.id)) {
      state.customFoods.unshift(Object.assign({}, selectedFood, { createdAt: Date.now() }));
    }
    logFood(currentDate, meal, selectedFood, qty, si);
    closeSheet('detailSheet');
    closeSheet('foodSheet');
    toast('Added to ' + MEAL_LABELS[meal] + '.');
    render();
  }

  function quickAdd() {
    openForm('Quick add calories',
      '<p class="muted">For when you know the numbers but not the food.</p>' +
      '<div class="form-grid"><label>Description<input type="text" id="qName" placeholder="e.g. Restaurant dinner"></label>' +
      '<label>Calories<input type="number" id="qCal" min="0"></label></div>' +
      '<div class="form-grid three"><label>Protein g<input type="number" id="qP" min="0" step="0.1"></label>' +
      '<label>Carbs g<input type="number" id="qC" min="0" step="0.1"></label>' +
      '<label>Fat g<input type="number" id="qF" min="0" step="0.1"></label></div>' +
      sel('qMeal', 'Meal', MEAL_SLOTS.map(m => [m, MEAL_LABELS[m]]), sheetContext.meal) +
      '<button class="primary-btn" id="qSave">Add</button>');
    $('qSave').addEventListener('click', () => {
      const cal = parseFloat($('qCal').value);
      if (!cal || cal <= 0) { toast('Enter the calories.'); return; }
      const food = {
        id: uid(), name: $('qName').value.trim() || 'Quick add', source: 'quick-add',
        servings: [{ label: '1 serving', factor: 1 }], defaultServing: 0,
        nutrients: {
          calories: cal, protein: parseFloat($('qP').value) || 0,
          carbs: parseFloat($('qC').value) || 0, fat: parseFloat($('qF').value) || 0,
        },
      };
      logFood(currentDate, $('qMeal').value, food, 1, 0);
      closeSheet('formSheet'); closeSheet('foodSheet'); render();
    });
  }

  /* ================= Barcode ================= */
  function openBarcode() {
    openSheet('barcodeSheet');
    $('barcodeResult').innerHTML = '';
    $('barcodeInput').value = '';
    const note = $('scanNote');
    if (Scanner.supported()) {
      $('scanArea').hidden = false;
      note.textContent = 'Point your camera at the barcode, or type the number below.';
      Scanner.start($('scanVideo'), code => { $('barcodeInput').value = code; lookupBarcode(code); },
        msg => { $('scanArea').hidden = true; note.textContent = msg; });
    } else {
      $('scanArea').hidden = true;
      note.textContent = 'This browser has no barcode camera API, so type the number printed under the barcode. Every lookup still works.';
    }
    setTimeout(() => $('barcodeInput').focus(), 50);
  }

  function lookupBarcode(code) {
    const box = $('barcodeResult');
    box.innerHTML = '<p class="muted pad">Looking up ' + esc(code) + '…</p>';
    const localId = BARCODE_INDEX[code];
    const localFood = localId ? FOOD_DATABASE.find(f => f.id === localId) : state.customFoods.find(f => f.barcode === code);
    if (localFood) {
      box.innerHTML = '';
      box.appendChild(resultRow(localFood));
      return;
    }
    OFF.byBarcode(code).then(food => {
      box.innerHTML = '';
      if (!food) {
        box.innerHTML = '<p class="muted pad">' + esc(OFF.lastError() || 'Not found.') + '</p>';
        const b = el('button', 'primary-btn', 'Create this food myself');
        b.addEventListener('click', () => { closeSheet('barcodeSheet'); createFoodForm({ barcode: code }); });
        box.appendChild(b);
        return;
      }
      box.appendChild(resultRow(food));
    });
  }

  /* ================= Sheets ================= */
  function openSheet(id) { $(id).hidden = false; document.body.classList.add('sheet-open'); }
  function closeSheet(id) {
    $(id).hidden = true;
    if (id === 'barcodeSheet') Scanner.stop();
    if (!document.querySelector('.sheet-overlay:not([hidden])')) document.body.classList.remove('sheet-open');
  }
  function openForm(title, html) {
    $('formTitle').textContent = title;
    $('formBody').innerHTML = html;
    openSheet('formSheet');
  }

  /* ================= Instructions ================= */
  function screenInstructions() {
    const wrap = el('div');
    wrap.innerHTML = INSTRUCTIONS_HTML;
    return wrap;
  }

  /* ================= Wiring ================= */
  document.querySelectorAll('.tab').forEach(b => b.addEventListener('click', () => switchTab(b.dataset.tab)));
  $('prevDay').addEventListener('click', () => { currentDate = addDays(currentDate, -1); render(); });
  $('nextDay').addEventListener('click', () => { currentDate = addDays(currentDate, 1); render(); });
  $('todayBtn').addEventListener('click', () => { currentDate = today(); render(); });

  let searchTimer;
  $('foodSearch').addEventListener('input', e => {
    clearTimeout(searchTimer);
    const q = e.target.value.trim();
    searchTimer = setTimeout(() => drawResults(activeSource(), q), 220);
  });
  document.querySelectorAll('#sourceTabs .chip').forEach(c => c.addEventListener('click', () => {
    document.querySelectorAll('#sourceTabs .chip').forEach(x => x.classList.remove('active'));
    c.classList.add('active');
    drawResults(c.dataset.src, $('foodSearch').value.trim());
  }));
  $('onlineToggle').addEventListener('change', () => drawResults(activeSource(), $('foodSearch').value.trim()));
  $('scanBtn').addEventListener('click', openBarcode);
  $('quickAddBtn').addEventListener('click', quickAdd);
  $('createFoodBtn').addEventListener('click', () => createFoodForm());
  $('multiAddBtn').addEventListener('click', () => {
    multiSelect.forEach(f => logFood(currentDate, sheetContext.meal, f, 1, f.defaultServing || 0));
    toast('Added ' + multiSelect.length + ' items.');
    multiSelect = [];
    closeSheet('foodSheet');
    render();
  });
  $('detailQty').addEventListener('input', updateFacts);
  $('detailServing').addEventListener('change', updateFacts);
  $('detailAdd').addEventListener('click', commitDetail);
  $('detailBack').addEventListener('click', () => closeSheet('detailSheet'));
  document.querySelectorAll('.mult').forEach(b => b.addEventListener('click', () => {
    $('detailQty').value = b.dataset.mult; updateFacts();
  }));
  $('barcodeGo').addEventListener('click', () => {
    const c = $('barcodeInput').value.trim();
    if (c) lookupBarcode(c);
  });
  $('barcodeInput').addEventListener('keydown', e => { if (e.key === 'Enter') $('barcodeGo').click(); });

  document.querySelectorAll('.sheet-close').forEach(b => b.addEventListener('click', () => closeSheet(b.dataset.close)));
  document.querySelectorAll('.sheet-overlay').forEach(ov => ov.addEventListener('click', e => {
    if (e.target === ov) closeSheet(ov.id);
  }));
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    const open = [...document.querySelectorAll('.sheet-overlay:not([hidden])')];
    if (open.length) closeSheet(open[open.length - 1].id);
  });
  window.addEventListener('resize', () => {
    clearTimeout(window._rz);
    window._rz = setTimeout(render, 250);
  });
  window.addEventListener('beforeunload', saveNow);

  /* ================= Init ================= */
  if (state.migratedFromFitTrack) {
    saveNow();
    setTimeout(() => toast('Your earlier FitTrack data was imported.'), 600);
  }
  render();
})();
